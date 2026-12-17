import Phaser from 'phaser';
import { FONT } from './ui';

/** A chunky red pixel button, in the style of the 2019 controls card keys. */
export function button(scene: Phaser.Scene, x: number, y: number, label: string, onClick: () => void, opts: { width?: number; quiet?: boolean } = {}) {
  const w = opts.width ?? Math.max(200, label.length * 16 + 64);
  const h = 56;
  const face = opts.quiet ? 0x2c2c3a : 0xc62d2d;
  const shade = opts.quiet ? 0x15151d : 0x7f1717;
  const g = scene.add.graphics();
  const draw = (pressed: boolean) => {
    g.clear();
    g.fillStyle(0x000000, 1).fillRect(-w / 2 - 4, -h / 2 - 4, w + 8, h + 8);
    g.fillStyle(shade, 1).fillRect(-w / 2, -h / 2, w, h);
    g.fillStyle(face, 1).fillRect(-w / 2, -h / 2 + (pressed ? 6 : 0), w, h - 6);
  };
  draw(false);
  const text = scene.add
    .text(0, -3, label.toLocaleUpperCase('pt-PT'), { fontFamily: FONT, fontSize: '16px', color: '#ffffff', resolution: 2 })
    .setOrigin(0.5);
  const c = scene.add.container(x, y, [g, text]).setSize(w + 8, h + 8).setInteractive({ useHandCursor: true });
  c.on('pointerdown', () => {
    draw(true);
    text.y = 3;
  });
  c.on('pointerout', () => {
    draw(false);
    text.y = -3;
  });
  c.on('pointerup', () => {
    draw(false);
    text.y = -3;
    onClick();
  });
  return c;
}

/** A small text link, used for Skip and the language switch. */
export function link(scene: Phaser.Scene, x: number, y: number, label: string, onClick: () => void) {
  const t = scene.add
    .text(x, y, label.toLocaleUpperCase('pt-PT'), {
      fontFamily: FONT,
      fontSize: '16px',
      color: '#ffffff',
      stroke: '#000000',
      strokeThickness: 6,
      resolution: 2,
      padding: { x: 10, y: 10 },
    })
    .setInteractive({ useHandCursor: true });
  t.on('pointerover', () => t.setColor('#e7b3b0'));
  t.on('pointerout', () => t.setColor('#ffffff'));
  t.on('pointerup', onClick);
  return t;
}
