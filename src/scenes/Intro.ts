import Phaser from 'phaser';
import { preloadAudio, preloadVideo } from '../engine/assets';
import { FONT } from '../engine/ui';
import { button, link } from '../engine/widgets';
import { UI, tr } from '../content/lines';
import { settings } from '../state';

// 2019: intro2.html (the story video with the intro music, then the controls card).

export class Intro extends Phaser.Scene {
  private music?: Phaser.Sound.BaseSound;

  constructor() {
    super('intro');
  }

  preload() {
    preloadVideo(this, ['narrative']);
    preloadAudio(this, ['musica_intro']);
  }

  create() {
    this.sound.mute = settings.muted;
    this.cameras.main.fadeIn(300, 0, 0, 0);
    this.music = this.sound.add('musica_intro', { volume: 0.7 });
    this.music.play();

    const v = this.add.video(0, 0, 'narrative').setOrigin(0, 0);
    let done = false;
    const next = () => {
      if (done) return;
      done = true;
      v.stop();
      this.controlsCard();
    };
    v.once(Phaser.GameObjects.Events.VIDEO_COMPLETE, next);
    v.play(false);
    link(this, 800 - 12, 800 - 12, tr(UI.skip), next).setOrigin(1, 1);
  }

  private controlsCard() {
    this.children.removeAll(true);
    this.add.image(0, 0, 'intro/bg').setOrigin(0, 0);
    this.add.rectangle(100, 90, 600, 500, 0xffffff, 0.8).setOrigin(0, 0);
    this.add
      .text(400, 150, tr(UI.controls).toLocaleUpperCase('pt-PT'), { fontFamily: FONT, fontSize: '32px', color: '#9b1010', resolution: 2 })
      .setOrigin(0.5);

    const touch = document.body.classList.contains('touch');
    const row = (y: number, keys: string[], label: string) => {
      let x = 150;
      for (const k of keys) {
        key(this, x, y, k);
        x += 58;
      }
      this.add
        .text(x + 14, y, label.toLocaleUpperCase('pt-PT'), {
          fontFamily: FONT,
          fontSize: '16px',
          color: '#5c0a0a',
          resolution: 2,
          wordWrap: { width: 640 - x, useAdvancedWrap: true },
          lineSpacing: 8,
        })
        .setOrigin(0, 0.5);
    };
    if (touch) {
      row(260, ['◉'], tr(UI.moveTouch));
      row(360, ['E'], tr(UI.interactTouch));
    } else {
      row(250, ['W', 'A', 'S', 'D'], tr(UI.move));
      row(340, ['E'], tr(UI.interact));
      row(430, ['I'], tr(UI.hud));
    }

    button(this, 400, 680, tr(UI.start), () => {
      if (this.music) this.tweens.add({ targets: this.music, volume: 0, duration: 600 });
      this.cameras.main.fadeOut(600, 0, 0, 0);
      this.cameras.main.once(Phaser.Cameras.Scene2D.Events.FADE_OUT_COMPLETE, () => {
        this.sound.stopAll();
        this.scene.start('van', { from: 'default' });
      });
    });
  }
}

function key(scene: Phaser.Scene, x: number, y: number, label: string) {
  const g = scene.add.graphics();
  g.fillStyle(0x000000, 1).fillRect(x - 24, y - 24, 48, 48);
  g.fillStyle(0x7f1717, 1).fillRect(x - 20, y - 20, 40, 40);
  g.fillStyle(0xc62d2d, 1).fillRect(x - 20, y - 20, 40, 34);
  scene.add.text(x, y - 3, label, { fontFamily: FONT, fontSize: '16px', color: '#ffffff', resolution: 2 }).setOrigin(0.5);
}
