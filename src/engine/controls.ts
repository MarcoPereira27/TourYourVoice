import Phaser from 'phaser';

// One place that turns keyboard, the on-screen stick and taps into
// "which way am I walking" and "action pressed".

const stickState = { x: 0, y: 0 };
const actionListeners = new Set<() => void>();

export function isTouchDevice() {
  return matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
}

/** Wires the DOM stick and button. Call once at startup. */
export function initTouchControls(onLayoutChange: () => void) {
  if (isTouchDevice()) document.body.classList.add('touch');
  window.addEventListener(
    'touchstart',
    () => {
      if (!document.body.classList.contains('touch')) {
        document.body.classList.add('touch');
        onLayoutChange();
      }
    },
    { once: true, passive: true },
  );

  const stick = document.getElementById('stick')!;
  const knob = document.getElementById('stick-knob')!;
  let pointer: number | null = null;

  const move = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2);
    const dy = e.clientY - (r.top + r.height / 2);
    const max = r.width / 2;
    const len = Math.hypot(dx, dy);
    const k = len > max ? max / len : 1;
    knob.style.transform = `translate(${dx * k}px, ${dy * k}px)`;
    // dead zone, then 8 directions
    if (len < max * 0.25) {
      stickState.x = 0;
      stickState.y = 0;
      return;
    }
    const angle = Math.atan2(dy, dx);
    const octant = Math.round(angle / (Math.PI / 4));
    stickState.x = Math.round(Math.cos(octant * (Math.PI / 4)));
    stickState.y = Math.round(Math.sin(octant * (Math.PI / 4)));
  };
  const release = (e: PointerEvent) => {
    if (e.pointerId !== pointer) return;
    pointer = null;
    stickState.x = 0;
    stickState.y = 0;
    knob.style.transform = '';
  };
  stick.addEventListener('pointerdown', (e) => {
    pointer = e.pointerId;
    stick.setPointerCapture(e.pointerId);
    move(e);
  });
  stick.addEventListener('pointermove', (e) => {
    if (e.pointerId === pointer) move(e);
  });
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);

  const act = document.getElementById('act')!;
  act.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    act.classList.add('down');
    actionListeners.forEach((fn) => fn());
  });
  const up = () => act.classList.remove('down');
  act.addEventListener('pointerup', up);
  act.addEventListener('pointercancel', up);
  act.addEventListener('pointerleave', up);
}

export class Controls {
  private keys: Record<string, Phaser.Input.Keyboard.Key>;
  private unsubscribe: () => void;

  constructor(scene: Phaser.Scene, onAction: () => void, onToggleHud?: () => void) {
    const kb = scene.input.keyboard!;
    this.keys = kb.addKeys('W,A,S,D,UP,DOWN,LEFT,RIGHT', false) as Record<string, Phaser.Input.Keyboard.Key>;
    const press = (event: KeyboardEvent) => {
      if (event.repeat) return;
      onAction();
    };
    kb.on('keydown-E', press);
    kb.on('keydown-SPACE', press);
    kb.on('keydown-ENTER', press);
    if (onToggleHud) kb.on('keydown-I', onToggleHud);
    actionListeners.add(onAction);
    this.unsubscribe = () => actionListeners.delete(onAction);
    scene.events.once(Phaser.Scenes.Events.SHUTDOWN, () => this.destroy(scene));
  }

  /** Walking direction, each axis -1, 0 or 1. */
  direction(): { x: number; y: number } {
    const k = this.keys;
    let x = (k.D.isDown || k.RIGHT.isDown ? 1 : 0) - (k.A.isDown || k.LEFT.isDown ? 1 : 0);
    let y = (k.S.isDown || k.DOWN.isDown ? 1 : 0) - (k.W.isDown || k.UP.isDown ? 1 : 0);
    if (x === 0 && y === 0) {
      x = stickState.x;
      y = stickState.y;
    }
    return { x, y };
  }

  private destroy(scene: Phaser.Scene) {
    this.unsubscribe();
    const kb = scene.input.keyboard;
    if (!kb) return;
    for (const k of ['E', 'SPACE', 'ENTER', 'I']) kb.removeAllListeners(`keydown-${k}`);
  }
}
