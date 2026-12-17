import type { RoomDef } from '../../engine/RoomScene';

// 2019: index.html, index.js, funcoes.js ("index" cases), estilos.css #cama, #radio...

export const van: RoomDef = {
  key: 'van',
  bg: 'carrinha/cenas_sem_cena',
  sounds: ['carrinha/guitarra', 'carrinha/radio', 'carrinha/portacarrinha'],
  walk: { x: 141, y: 387, w: 540, h: 216 },
  spawn: {
    default: { x: 536, y: 494, facing: 'left' },
  },
  props: [
    { key: 'carrinha/cama', x: 104, y: 480 },
    { key: 'carrinha/caixote', x: 640, y: 520 },
    { key: 'carrinha/caixa', x: 112, y: 328 },
    { key: 'carrinha/guitarra', x: 216, y: 304 },
    { key: 'carrinha/mesa', x: 264, y: 344 },
    // sits on the table
    { key: 'carrinha/radio', x: 296, y: 320, block: false, depth: 420 },
  ],
  hotspots: [
    {
      id: 'guitar',
      rect: { x: 216, y: 304, w: 49, h: 101 },
      use: (room) => room.sfx('carrinha/guitarra'),
    },
    {
      id: 'radio',
      rect: { x: 300, y: 320, w: 100, h: 60 },
      bubble: { x: 350, y: 296 },
      use: (room) => {
        const radio = room.sound.get('carrinha/radio');
        if (radio?.isPlaying) radio.stop();
        else (radio ?? room.sound.add('carrinha/radio', { volume: 0.7, loop: true })).play();
      },
    },
    {
      id: 'crate',
      rect: { x: 640, y: 520, w: 58, h: 78 },
      use: (room) => room.say('van.crate'),
    },
    {
      id: 'bed',
      rect: { x: 104, y: 480, w: 384, h: 115 },
      bubble: { x: 450, y: 462 },
      use: (room) => room.say('van.bed'),
    },
  ],
  exits: [{ rect: { x: 456, y: 380, w: 64, h: 16 }, to: 'carpark', sound: 'carrinha/portacarrinha' }],
  enter: async (room) => {
    if (room.flag('van.intro')) return;
    await room.wait(1200);
    await room.say('van.hungry');
    await room.say('van.diner');
    room.setFlag('van.intro');
  },
};
