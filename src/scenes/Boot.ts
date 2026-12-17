import Phaser from 'phaser';
import { createAnimations, preloadAudio, preloadImages } from '../engine/assets';

export class Boot extends Phaser.Scene {
  constructor() {
    super('boot');
  }

  preload() {
    const bar = this.add.rectangle(200, 400, 0, 16, 0xc62d2d).setOrigin(0, 0.5);
    this.add.rectangle(400, 400, 408, 24).setStrokeStyle(4, 0x2c2c3a);
    this.load.on('progress', (p: number) => bar.setSize(400 * p, 16));
    preloadImages(this.load);
    preloadAudio(this, ['interacao']);
  }

  create() {
    createAnimations(this.anims);
    this.scene.start('title');
  }
}
