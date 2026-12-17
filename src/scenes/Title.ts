import Phaser from 'phaser';
import { preloadVideo } from '../engine/assets';
import { FONT } from '../engine/ui';
import { button, link } from '../engine/widgets';
import { UI, tr } from '../content/lines';
import { hasSavedRun, newRun, run, saveSettings, settings } from '../state';

// 2019: intro.html (title animation, then "ESCOLHE O TEU NOME").

export class Title extends Phaser.Scene {
  private input_?: Phaser.GameObjects.DOMElement;

  constructor() {
    super('title');
  }

  preload() {
    preloadVideo(this, ['intro/video_intro']);
  }

  create(data: { skipAnimation?: boolean }) {
    this.cameras.main.fadeIn(300, 0, 0, 0);
    if (data.skipAnimation) {
      this.nameScreen();
      return;
    }
    const v = this.add.video(0, 0, 'intro/video_intro').setOrigin(0, 0);
    let done = false;
    const next = () => {
      if (done) return;
      done = true;
      v.stop();
      this.nameScreen();
    };
    v.once(Phaser.GameObjects.Events.VIDEO_COMPLETE, next);
    v.play(false);
    // the 2019 page also moved on after 7.2 s
    this.time.delayedCall(7600, next);
    this.input.once('pointerdown', next);
    this.input.keyboard!.once('keydown', next);
  }

  private nameScreen() {
    this.children.removeAll(true);
    this.add.image(0, 0, 'intro/bg').setOrigin(0, 0);
    this.add.rectangle(80, 64, 636, 548, 0xffffff, 0.53).setOrigin(0, 0);
    this.add
      .text(400, 150, tr(UI.chooseName).toLocaleUpperCase('pt-PT'), {
        fontFamily: FONT,
        fontSize: '32px',
        color: '#9b1010',
        align: 'center',
        lineSpacing: 14,
        resolution: 2,
      })
      .setOrigin(0.5);
    this.add.image(264, 236, 'intro/card').setOrigin(0, 0);

    this.input_ = this.add
      .dom(378, 536)
      .createFromHTML(`<input class="name-input" maxlength="12" autocomplete="off" spellcheck="false" aria-label="${tr(UI.chooseName).replace('\n', ' ')}" />`);
    const field = this.input_.node.querySelector('input') as HTMLInputElement;
    field.value = run.name;
    field.addEventListener('keydown', (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') this.start(field.value);
    });
    // On desktop, type straight away. On phones, wait for a tap so the keyboard doesn't cover the card.
    if (!document.body.classList.contains('touch')) setTimeout(() => field.focus(), 50);

    const saved = hasSavedRun();
    button(this, saved ? 290 : 400, 690, tr(UI.go), () => this.start(field.value), { width: 200 });
    if (saved) {
      button(this, 520, 690, tr(UI.continue), () => this.resume(), { width: 220, quiet: true });
    }

    const other = settings.lang === 'pt' ? 'EN' : 'PT';
    link(this, 800 - 12, 12, other, () => {
      settings.lang = settings.lang === 'pt' ? 'en' : 'pt';
      saveSettings();
      document.documentElement.lang = settings.lang;
      run.name = field.value;
      this.scene.restart({ skipAnimation: true });
    }).setOrigin(1, 0);
  }

  private start(name: string) {
    const clean = name.trim();
    const field = this.input_?.node.querySelector('input') as HTMLInputElement | null;
    if (!clean) {
      field?.focus();
      this.tweens.add({ targets: this.input_, x: '+=8', duration: 50, yoyo: true, repeat: 3 });
      return;
    }
    field?.blur();
    newRun(clean);
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => this.scene.start('intro'));
  }

  private resume() {
    const field = this.input_?.node.querySelector('input') as HTMLInputElement | null;
    field?.blur();
    this.cameras.main.fadeOut(300, 0, 0, 0);
    this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
      const room = run.room && this.scene.manager.keys[run.room] ? run.room : 'van';
      this.scene.start(room, { from: run.from ?? 'default' });
    });
  }
}
