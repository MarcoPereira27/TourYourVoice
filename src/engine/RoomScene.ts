import Phaser from 'phaser';
import { addAnimated, hasAnim, preloadAudio, preloadVideo } from './assets';
import { Controls } from './controls';
import { ChoiceMenu, DialogueBox, FONT, Hud, UI_DEPTH } from './ui';
import { CHOICES, LINES, UI, tr, type ChoiceKey, type LineKey, type Option } from '../content/lines';
import { addVoice, flag, run, saveRun, setFlag, settings } from '../state';

// Coordinates are in the 800x800 world of the 2019 art. The old code placed
// everything in percentages of that square, so old value x 8 = world pixels.

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export type Facing = 'up' | 'down' | 'left' | 'right';

export interface PropDef {
  /** Image key (see src/assets-manifest.json). */
  key: string;
  x: number;
  y: number;
  /** What the feet bump into. Defaults to the whole image, as in 2019. false: walk through. */
  block?: Rect | false;
  /** Draw order. Defaults to the bottom of the image, so the player walks behind and in front. */
  depth?: number;
}

export interface HotspotDef {
  id: string;
  rect: Rect;
  /** Where the E bubble floats. Defaults to above the middle of rect. */
  bubble?: { x: number; y: number };
  /** Hidden and unusable while this returns false. */
  when?: () => boolean;
  use: (room: RoomScene) => Promise<void> | void;
}

export interface ExitDef {
  rect: Rect;
  to: string;
  /** The door stays shut while this returns false... */
  when?: () => boolean;
  /** ...and the singer says why. */
  refuse?: LineKey;
  /** Door sound. */
  sound?: string;
}

export interface RoomDef {
  key: string;
  /** Background image or GIF animation key. */
  bg: string;
  /** A looping video background instead (whole-frame GIFs). bg is its poster. */
  bgVideo?: string;
  music?: { key: string; volume?: number };
  /** Other sounds the room plays. */
  sounds?: string[];
  /** Where the feet can go. */
  walk: Rect;
  /** Start position, by the room the player came from. 'default' for a new game or resume. */
  spawn: Record<string, { x: number; y: number; facing: Facing }>;
  props: PropDef[];
  hotspots?: HotspotDef[];
  exits: ExitDef[];
  /** Runs when the room opens. */
  enter?: (room: RoomScene, from: string) => Promise<void> | void;
}

const SPEED = 190;
/** Half-width of the feet box: the old game used the whole sprite width (70 px). */
const FEET_HALF = 22;
const FEET_HALF_H = 4;
/** How close the feet must be to a hotspot to use it. */
const REACH = 56;

export class RoomScene extends Phaser.Scene {
  readonly def: RoomDef;
  player!: Phaser.GameObjects.Sprite;
  private controls!: Controls;
  private dialogue!: DialogueBox;
  private choice!: ChoiceMenu;
  hud!: Hud;
  private bubble!: Phaser.GameObjects.Image;
  private busyCount = 0;
  private leaving = false;
  private facing: Facing = 'down';
  private near: HotspotDef | null = null;
  private lastStick = { x: 0, y: 0 };
  private from = 'default';

  constructor(def: RoomDef) {
    super(def.key);
    this.def = def;
  }

  init(data: { from?: string }) {
    this.from = data.from ?? 'default';
    this.busyCount = 0;
    this.leaving = false;
    this.near = null;
  }

  preload() {
    const d = this.def;
    preloadAudio(this, [...(d.music ? [d.music.key] : []), ...(d.sounds ?? [])]);
    if (d.bgVideo) preloadVideo(this, [d.bgVideo]);
  }

  create() {
    const d = this.def;
    this.sound.mute = settings.muted;
    this.cameras.main.fadeIn(350, 0, 0, 0);

    run.room = d.key;
    run.from = this.from;
    saveRun();

    // background
    if (d.bgVideo) {
      this.add.image(0, 0, d.bg).setOrigin(0, 0).setDepth(-2);
      const v = this.add.video(0, 0, d.bgVideo).setOrigin(0, 0).setDepth(-1);
      v.play(true);
    } else if (hasAnim(d.bg)) {
      const { base, moving } = addAnimated(this, d.bg, 0, 0);
      base.setDepth(-2);
      moving?.setDepth(-1);
    } else {
      this.add.image(0, 0, d.bg).setOrigin(0, 0).setDepth(-2);
    }

    for (const p of d.props) {
      const img = this.add.image(p.x, p.y, p.key).setOrigin(0, 0);
      img.setDepth(p.depth ?? p.y + img.height);
    }

    // player: origin at the feet line the 2019 code used (0.894 of the height)
    const spawn = d.spawn[this.from] ?? d.spawn.default;
    this.player = this.add.sprite(spawn.x, spawn.y, 'player').setOrigin(0.5, 0.894);
    this.face(spawn.facing);

    this.bubble = this.add.image(0, 0, 'geral/interacao_e').setScale(0.75).setDepth(UI_DEPTH - 1).setVisible(false);
    this.tweens.add({ targets: this.bubble, scale: 0.85, duration: 420, yoyo: true, repeat: -1, ease: 'Sine.inOut' });

    this.hud = new Hud(this);
    this.dialogue = new DialogueBox(this);
    this.choice = new ChoiceMenu(this);
    this.controls = new Controls(this, () => this.action(), () => this.hud.toggle());

    // Arrow keys and WASD move the choice cursor too.
    const kb = this.input.keyboard!;
    const nav: [string, number, number][] = [
      ['UP', 0, -1], ['W', 0, -1], ['DOWN', 0, 1], ['S', 0, 1],
      ['LEFT', -1, 0], ['A', -1, 0], ['RIGHT', 1, 0], ['D', 1, 0],
    ];
    for (const [k, dx, dy] of nav) kb.on(`keydown-${k}`, () => this.choice.move(dx, dy));
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      for (const [k] of nav) kb.removeAllListeners(`keydown-${k}`);
    });

    // A tap or click: advance dialogue, or use a hotspot you tapped on (from anywhere, as in 2019).
    this.input.on('pointerdown', (pointer: Phaser.Input.Pointer) => {
      if (this.dialogue.open) {
        this.dialogue.action();
        return;
      }
      if (this.busy || this.choice.open) return;
      const hit = (d.hotspots ?? []).find((h) => (h.when?.() ?? true) && contains(h.rect, pointer.worldX, pointer.worldY));
      if (hit) void this.useHotspot(hit);
    });

    if (d.music) {
      this.sound.add(d.music.key, { loop: true, volume: d.music.volume ?? 0.6 }).play();
    }
    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.sound.stopAll());

    if (d.enter) void this.script(() => d.enter!(this, this.from));
  }

  get busy() {
    return this.busyCount > 0 || this.leaving;
  }

  /** Runs a scripted bit with the player frozen. */
  async script(fn: () => Promise<void> | void) {
    this.busyCount += 1;
    this.stopWalking();
    try {
      await fn();
    } finally {
      this.busyCount -= 1;
    }
  }

  // ---- what room scripts use ----

  say(key: LineKey): Promise<void> {
    const line = LINES[key];
    return this.dialogue.show(line.who, tr(line));
  }

  /** Shows a choice, moves the voice meter and remembers the pick. */
  async choose(key: ChoiceKey): Promise<Option> {
    const picked = await this.choice.show(CHOICES[key]);
    run.choices[key] = picked.id;
    const applied = addVoice(picked.voice);
    this.hud.update(applied);
    return picked;
  }

  wait(ms: number) {
    return new Promise<void>((resolve) => this.time.delayedCall(ms, resolve));
  }

  sfx(key: string, volume = 1) {
    if (this.cache.audio.exists(key)) this.sound.play(key, { volume });
  }

  flag = flag;
  setFlag = setFlag;

  go(to: string) {
    if (this.leaving) return;
    this.leaving = true;
    this.stopWalking();
    this.cameras.main.fadeOut(350, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      if (this.scene.manager.keys[to]) {
        this.scene.start(to, { from: this.def.key });
      } else {
        this.notYet();
      }
    });
  }

  /** Placeholder for rooms that are not built yet. */
  private notYet() {
    this.cameras.main.resetFX();
    this.children.removeAll(true);
    this.add.rectangle(0, 0, 800, 800, 0x000000).setOrigin(0, 0);
    this.add
      .text(400, 400, tr(UI.toBeContinued).toUpperCase(), { fontFamily: FONT, fontSize: '24px', color: '#ffffff', resolution: 2 })
      .setOrigin(0.5)
      .setDepth(1);
    this.add
      .text(400, 460, run.name ? `${tr(UI.voice).toUpperCase()} ${run.voice}` : '', { fontFamily: FONT, fontSize: '16px', color: '#888888', resolution: 2 })
      .setOrigin(0.5);
  }

  // ---- per frame ----

  update(_time: number, deltaMs: number) {
    const dir = this.controls.direction();

    if (this.choice.open) {
      // stick: move the cursor once per push
      if ((dir.x !== this.lastStick.x || dir.y !== this.lastStick.y) && (dir.x || dir.y)) this.choice.move(dir.x, dir.y);
      this.lastStick = dir;
      return;
    }
    this.lastStick = dir;

    if (this.busy) {
      this.bubble.setVisible(false);
      return;
    }

    if (dir.x || dir.y) {
      const len = Math.hypot(dir.x, dir.y);
      const step = (SPEED * deltaMs) / 1000;
      this.tryMove((dir.x / len) * step, 0);
      this.tryMove(0, (dir.y / len) * step);
      const facing: Facing = dir.x !== 0 ? (dir.x < 0 ? 'left' : 'right') : dir.y < 0 ? 'up' : 'down';
      if (!this.player.anims.isPlaying || this.facing !== facing) this.player.play(`walk.${facing}`);
      this.facing = facing;
    } else {
      this.stopWalking();
    }
    this.player.setDepth(this.player.y);

    this.checkExits();
    this.updateNearHotspot();
  }

  private tryMove(dx: number, dy: number) {
    const w = this.def.walk;
    const nx = Phaser.Math.Clamp(this.player.x + dx, w.x, w.x + w.w);
    const ny = Phaser.Math.Clamp(this.player.y + dy, w.y, w.y + w.h);
    const feet = { x: nx - FEET_HALF, y: ny - FEET_HALF_H, w: FEET_HALF * 2, h: FEET_HALF_H * 2 };
    for (const p of this.def.props) {
      if (p.block === false) continue;
      const tex = this.textures.getFrame(p.key);
      const box = p.block ?? { x: p.x, y: p.y, w: tex.width, h: tex.height };
      if (overlaps(feet, box)) return;
    }
    this.player.setPosition(nx, ny);
  }

  private face(f: Facing) {
    this.facing = f;
    this.player.anims.stop();
    const rows = ['up', 'down', 'left', 'right'];
    this.player.setFrame(rows.indexOf(f) * 4);
  }

  private stopWalking() {
    if (this.player?.anims.isPlaying) this.face(this.facing);
  }

  private checkExits() {
    for (const e of this.def.exits) {
      if (!contains(grow(e.rect, 4), this.player.x, this.player.y)) continue;
      if (e.when && !e.when()) {
        // step back out of the doorway and say why
        this.player.y += this.player.y < e.rect.y + e.rect.h / 2 ? -12 : 12;
        this.player.x = Phaser.Math.Clamp(this.player.x, this.def.walk.x, this.def.walk.x + this.def.walk.w);
        if (e.refuse) void this.script(() => this.say(e.refuse!));
        return;
      }
      if (e.sound) this.sfx(e.sound);
      this.go(e.to);
      return;
    }
  }

  private updateNearHotspot() {
    let best: HotspotDef | null = null;
    let bestDist = REACH;
    for (const h of this.def.hotspots ?? []) {
      if (h.when && !h.when()) continue;
      const d = distToRect(h.rect, this.player.x, this.player.y);
      if (d <= bestDist) {
        best = h;
        bestDist = d;
      }
    }
    this.near = best;
    if (best) {
      const b = best.bubble ?? { x: best.rect.x + best.rect.w / 2, y: best.rect.y - 30 };
      this.bubble.setPosition(b.x, b.y).setVisible(true);
    } else {
      this.bubble.setVisible(false);
    }
  }

  private action() {
    if (this.dialogue.action()) return;
    if (this.choice.action()) return;
    if (this.busy || !this.near) return;
    void this.useHotspot(this.near);
  }

  private async useHotspot(h: HotspotDef) {
    this.sfx('interacao', 0.5);
    await this.script(() => h.use(this));
  }
}

function contains(r: Rect, x: number, y: number) {
  return x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function overlaps(a: Rect, b: Rect) {
  return a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
}

function grow(r: Rect, by: number): Rect {
  return { x: r.x - by, y: r.y - by, w: r.w + by * 2, h: r.h + by * 2 };
}

function distToRect(r: Rect, x: number, y: number) {
  const dx = Math.max(r.x - x, 0, x - (r.x + r.w));
  const dy = Math.max(r.y - y, 0, y - (r.y + r.h));
  return Math.hypot(dx, dy);
}
