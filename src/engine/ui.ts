import Phaser from 'phaser';
import { run } from '../state';
import { tr, type Option, type Speaker } from '../content/lines';

export const FONT = '"Press Start 2P", monospace';
export const UI_DEPTH = 10_000;
const TEXT_RES = 2;

const upper = (s: string) => s.toLocaleUpperCase('pt-PT');

/** The white box with the black border and soft shadow from the 2019 dialogue images. */
function drawBox(g: Phaser.GameObjects.Graphics, x: number, y: number, w: number, h: number) {
  g.fillStyle(0x000000, 0.28).fillRect(x + 6, y + 8, w, h);
  g.fillStyle(0x000000, 1).fillRect(x, y, w, h);
  g.fillStyle(0xbfbfbf, 1).fillRect(x + 4, y + 4, w - 8, h - 8);
  g.fillStyle(0xffffff, 1).fillRect(x + 5, y + 5, w - 10, h - 10);
}

const BOX = { x: 22, y: 640, w: 756, h: 144 };

export class DialogueBox {
  private container: Phaser.GameObjects.Container;
  private portrait: Phaser.GameObjects.Image;
  private text: Phaser.GameObjects.Text;
  private more: Phaser.GameObjects.Triangle;
  private full = '';
  private shown = 0;
  private typing?: Phaser.Time.TimerEvent;
  private resolve?: () => void;

  constructor(private scene: Phaser.Scene) {
    const g = scene.add.graphics();
    drawBox(g, BOX.x, BOX.y, BOX.w, BOX.h);
    this.portrait = scene.add.image(BOX.x + 20, BOX.y + 22, 'portraits/singer').setOrigin(0, 0).setScale(1.3);
    this.text = scene.add.text(BOX.x + 142, BOX.y + 26, '', {
      fontFamily: FONT,
      fontSize: '16px',
      color: '#000000',
      lineSpacing: 12,
      wordWrap: { width: BOX.w - 172, useAdvancedWrap: true },
      resolution: TEXT_RES,
    });
    this.more = scene.add.triangle(BOX.x + BOX.w - 30, BOX.y + BOX.h - 26, 0, 0, 14, 0, 7, 9, 0xc62d2d).setOrigin(0, 0);
    scene.tweens.add({ targets: this.more, y: '+=4', duration: 380, yoyo: true, repeat: -1 });
    this.container = scene.add.container(0, 0, [g, this.portrait, this.text, this.more]).setDepth(UI_DEPTH + 10).setVisible(false);
  }

  get open() {
    return this.container.visible;
  }

  show(who: Speaker, line: string): Promise<void> {
    this.portrait.setTexture(`portraits/${who}`);
    this.full = upper(line);
    this.shown = 0;
    this.text.setText('');
    this.more.setVisible(false);
    this.container.setVisible(true);
    this.typing?.remove();
    this.typing = this.scene.time.addEvent({
      delay: 24,
      loop: true,
      callback: () => {
        this.shown += 1;
        this.text.setText(this.full.slice(0, this.shown));
        if (this.shown >= this.full.length) this.finishTyping();
      },
    });
    return new Promise((resolve) => (this.resolve = resolve));
  }

  private finishTyping() {
    this.typing?.remove();
    this.typing = undefined;
    this.text.setText(this.full);
    this.more.setVisible(true);
  }

  /** E, Space, Enter, the touch button or a tap: finish the line, or close it. */
  action() {
    if (!this.open) return false;
    if (this.typing) {
      this.finishTyping();
      return true;
    }
    this.container.setVisible(false);
    const done = this.resolve;
    this.resolve = undefined;
    done?.();
    return true;
  }
}

export class ChoiceMenu {
  private container?: Phaser.GameObjects.Container;
  private items: Phaser.GameObjects.Text[] = [];
  private cursor?: Phaser.GameObjects.Triangle;
  private selected = 0;
  private options: Option[] = [];
  private grid = false;
  private resolve?: (o: Option) => void;

  constructor(private scene: Phaser.Scene) {}

  get open() {
    return !!this.container;
  }

  show(options: Option[]): Promise<Option> {
    this.options = options;
    const labels = options.map((o) => upper(tr(o)));
    this.grid = labels.every((l) => l.length <= 16) && options.length === 4;
    const g = this.scene.add.graphics();
    const h = this.grid ? 150 : 40 + options.length * 46;
    const y = BOX.y + BOX.h - h;
    drawBox(g, BOX.x, y, BOX.w, h);
    this.cursor = this.scene.add.triangle(0, 0, 0, 0, 0, 14, 9, 7, 0xc62d2d).setOrigin(0, 0);
    this.items = labels.map((label, i) => {
      const [cx, cy] = this.grid
        ? [BOX.x + 70 + (i % 2) * 360, y + 42 + Math.floor(i / 2) * 50]
        : [BOX.x + 50, y + 26 + i * 46];
      const t = this.scene.add
        .text(cx, cy, label, {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#000000',
          lineSpacing: 8,
          wordWrap: { width: BOX.w - 90, useAdvancedWrap: true },
          resolution: TEXT_RES,
        })
        .setInteractive({ useHandCursor: true });
      t.on('pointerover', () => this.select(i));
      t.on('pointerdown', () => {
        this.select(i);
        this.pick();
      });
      return t;
    });
    this.container = this.scene.add.container(0, 0, [g, ...this.items, this.cursor]).setDepth(UI_DEPTH + 10);
    this.select(0);
    return new Promise((resolve) => (this.resolve = resolve));
  }

  private select(i: number) {
    this.selected = (i + this.items.length) % this.items.length;
    this.items.forEach((t, j) => t.setColor(j === this.selected ? '#c62d2d' : '#000000'));
    const t = this.items[this.selected];
    this.cursor?.setPosition(t.x - 22, t.y + (this.grid ? 2 : 0));
  }

  /** Arrow keys, WASD or the stick. */
  move(dx: number, dy: number) {
    if (!this.open) return;
    if (this.grid) {
      const col = this.selected % 2;
      const row = Math.floor(this.selected / 2);
      const nc = dx ? (col + dx + 2) % 2 : col;
      const nr = dy ? (row + dy + 2) % 2 : row;
      this.select(nr * 2 + nc);
    } else if (dy) {
      this.select(this.selected + dy);
    }
  }

  action() {
    if (!this.open) return false;
    this.pick();
    return true;
  }

  private pick() {
    const chosen = this.options[this.selected];
    this.container?.destroy();
    this.container = undefined;
    const done = this.resolve;
    this.resolve = undefined;
    done?.(chosen);
  }
}

/** The 2019 HUD card: portrait, name, voice meter. */
export class Hud {
  private container: Phaser.GameObjects.Container;
  private segments: Phaser.GameObjects.Rectangle[] = [];
  private shown = run.voice;

  constructor(private scene: Phaser.Scene) {
    const s = 1.28;
    const x = 536;
    const y = 8;
    const card = scene.add.image(x, y, 'geral/hud_serio').setOrigin(0, 0).setScale(s);
    const name = scene.add
      .text(x + 62 * s, y + 30 * s, upper(run.name), { fontFamily: FONT, fontSize: '16px', color: '#000000', resolution: TEXT_RES })
      .setOrigin(0, 0.5);
    name.setScale(Math.min(1, (126 * s) / Math.max(1, name.width)));
    const parts: Phaser.GameObjects.GameObject[] = [card, name];
    // 20 segments of 5 voice points each, inside the bar of the card
    const bx = x + 15 * s;
    const by = y + 71 * s;
    const bw = 141 * s;
    const bh = 21 * s;
    const step = bw / 20;
    for (let i = 0; i < 20; i++) {
      const seg = scene.add.rectangle(bx + i * step + 1, by, step - 2, bh, 0x3fb34f).setOrigin(0, 0);
      this.segments.push(seg);
      parts.push(seg);
    }
    this.container = scene.add.container(0, 0, parts).setDepth(UI_DEPTH);
    this.draw(this.shown);
  }

  private draw(voice: number) {
    const lit = Math.round(voice / 5);
    const color = voice > 65 ? 0x3fb34f : voice > 35 ? 0xe0b528 : 0xc62d2d;
    this.segments.forEach((s, i) => s.setVisible(i < lit).setFillStyle(color));
  }

  toggle() {
    this.container.setVisible(!this.container.visible);
  }

  /** Animates the bar to the current voice and floats the change next to it. */
  update(delta: number) {
    const from = this.shown;
    this.shown = run.voice;
    this.scene.tweens.addCounter({
      from,
      to: run.voice,
      duration: 500,
      onUpdate: (tw) => this.draw(tw.getValue() ?? run.voice),
    });
    const label = delta > 0 ? `+${delta}` : `${delta}`;
    const pop = this.scene.add
      .text(600, 190, label, {
        fontFamily: FONT,
        fontSize: '32px',
        color: delta > 0 ? '#3fb34f' : delta < 0 ? '#e23b3b' : '#ffffff',
        stroke: '#000000',
        strokeThickness: 6,
        resolution: TEXT_RES,
      })
      .setOrigin(0.5)
      .setDepth(UI_DEPTH + 20);
    this.scene.tweens.add({ targets: pop, y: 150, alpha: 0, delay: 700, duration: 900, onComplete: () => pop.destroy() });
  }
}
