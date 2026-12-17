import Phaser from 'phaser';
import '@fontsource/press-start-2p/400.css';
import './styles.css';
import { initTouchControls } from './engine/controls';
import { RoomScene } from './engine/RoomScene';
import { Boot } from './scenes/Boot';
import { Title } from './scenes/Title';
import { Intro } from './scenes/Intro';
import { ROOMS } from './content/rooms';
import { settings } from './state';

async function start() {
  document.documentElement.lang = settings.lang;
  // Phaser draws text onto canvases, so the pixel font must be ready first.
  // Give up after 3 s on a bad connection and use the fallback font.
  await Promise.race([
    document.fonts.load('16px "Press Start 2P"', 'AÇÃÉ').catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 3000)),
  ]);

  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent: 'game',
    width: 800,
    height: 800,
    backgroundColor: '#000000',
    pixelArt: true,
    dom: { createContainer: true },
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    input: { activePointers: 3 },
    scene: [Boot, Title, Intro, ...ROOMS.map((def) => new RoomScene(def))],
  });

  // handy for poking at it from the browser console
  (window as unknown as { __game: Phaser.Game }).__game = game;

  initTouchControls(() => game.scale.refresh());
  window.addEventListener('resize', () => game.scale.refresh());
}

void start();
