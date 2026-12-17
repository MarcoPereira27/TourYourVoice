import Phaser from 'phaser';
import manifest from '../assets-manifest.json';

// src/assets-manifest.json is written by scripts/build_assets.py.

interface AnimEntry {
  sheet: string;
  x: number;
  y: number;
  frameWidth: number;
  frameHeight: number;
  frames: number;
  durations: number[];
  width: number;
  height: number;
}

interface SheetEntry {
  path: string;
  frameWidth: number;
  frameHeight: number;
  rows: string[];
  frames: number;
}

interface Manifest {
  images: Record<string, string>;
  anims: Record<string, AnimEntry>;
  sheets: Record<string, SheetEntry>;
  audio: Record<string, string>;
  video: Record<string, string>;
}

export const M = manifest as Manifest;

const BASE = 'assets/';

/** Every image, spritesheet and GIF sheet. Small (under 1 MB), so all of it loads at boot. */
export function preloadImages(load: Phaser.Loader.LoaderPlugin) {
  for (const [key, path] of Object.entries(M.images)) load.image(key, BASE + path);
  for (const [key, a] of Object.entries(M.anims)) {
    load.spritesheet(`${key}.anim`, BASE + a.sheet, { frameWidth: a.frameWidth, frameHeight: a.frameHeight });
  }
  for (const [key, s] of Object.entries(M.sheets)) {
    load.spritesheet(key, BASE + s.path, { frameWidth: s.frameWidth, frameHeight: s.frameHeight });
  }
}

/** Sounds and videos load per scene, the first time a scene needs them. */
export function preloadAudio(scene: Phaser.Scene, keys: string[]) {
  for (const key of keys) {
    if (!scene.cache.audio.exists(key) && M.audio[key]) scene.load.audio(key, BASE + M.audio[key]);
  }
}

export function preloadVideo(scene: Phaser.Scene, keys: string[]) {
  for (const key of keys) {
    if (!scene.cache.video.exists(key) && M.video[key]) scene.load.video(key, BASE + M.video[key], true);
  }
}

/** Animations for the GIF sheets and the walk cycle. Call once, after boot loading. */
export function createAnimations(anims: Phaser.Animations.AnimationManager) {
  for (const [key, a] of Object.entries(M.anims)) {
    anims.create({
      key,
      frames: a.durations.map((duration, frame) => ({ key: `${key}.anim`, frame, duration })),
      repeat: -1,
    });
  }
  const player = M.sheets.player;
  player.rows.forEach((dir, row) => {
    anims.create({
      key: `walk.${dir}`,
      frames: anims.generateFrameNumbers('player', { start: row * player.frames, end: row * player.frames + player.frames - 1 }),
      frameRate: 8,
      repeat: -1,
    });
  });
}

/**
 * Puts a GIF background (or prop) in the scene: the still frame, with the
 * moving part playing on top of it in the right place.
 */
export function addAnimated(scene: Phaser.Scene, key: string, x: number, y: number) {
  const base = scene.add.image(x, y, key).setOrigin(0, 0);
  const a = M.anims[key];
  if (!a) return { base, moving: null };
  const moving = scene.add.sprite(x + a.x, y + a.y, `${key}.anim`).setOrigin(0, 0);
  moving.play(key);
  return { base, moving };
}

export function hasAnim(key: string) {
  return key in M.anims;
}
