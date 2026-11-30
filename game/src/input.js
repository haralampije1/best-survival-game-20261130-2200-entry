// Keyboard and mouse input with action bitmasks

import { ACTION } from './config.js';

const KEY_MAP = {
  'KeyW': ACTION.UP,
  'ArrowUp': ACTION.UP,
  'KeyS': ACTION.DOWN,
  'ArrowDown': ACTION.DOWN,
  'KeyA': ACTION.LEFT,
  'ArrowLeft': ACTION.LEFT,
  'KeyD': ACTION.RIGHT,
  'ArrowRight': ACTION.RIGHT,
  'ShiftLeft': ACTION.SPRINT,
  'ShiftRight': ACTION.SPRINT,
  'Space': ACTION.INTERACT,
  'KeyE': ACTION.INTERACT,
  'KeyC': ACTION.CRAFT,
  'KeyB': ACTION.BUILD,
  'KeyI': ACTION.INVENTORY,
  'Tab': ACTION.INVENTORY,
  'Digit1': ACTION.HOTBAR_1,
  'Digit2': ACTION.HOTBAR_2,
  'Digit3': ACTION.HOTBAR_3,
  'Digit4': ACTION.HOTBAR_4,
  'Digit5': ACTION.HOTBAR_5,
  'Digit6': ACTION.HOTBAR_6,
  'Digit7': ACTION.HOTBAR_7,
  'Digit8': ACTION.HOTBAR_8,
};

const MOUSE_MAP = {
  0: ACTION.INTERACT, // left click
  2: ACTION.BUILD,    // right click
};

export function createInput(canvas) {
  const held = new Set();
  const pressed = new Set();
  const released = new Set();
  let mouseX = 0;
  let mouseY = 0;
  let canvasRect = canvas.getBoundingClientRect();

  function updateRect() {
    canvasRect = canvas.getBoundingClientRect();
  }

  window.addEventListener('keydown', (e) => {
    const action = KEY_MAP[e.code];
    if (action) {
      if (!held.has(action)) pressed.add(action);
      held.add(action);
      e.preventDefault();
    }
    if (e.code === 'F11') return; // allow fullscreen
  });

  window.addEventListener('keyup', (e) => {
    const action = KEY_MAP[e.code];
    if (action) {
      held.delete(action);
      released.add(action);
    }
  });

  canvas.addEventListener('mousemove', (e) => {
    mouseX = e.clientX - canvasRect.left;
    mouseY = e.clientY - canvasRect.top;
  });

  canvas.addEventListener('mousedown', (e) => {
    const action = MOUSE_MAP[e.button];
    if (action) {
      if (!held.has(action)) pressed.add(action);
      held.add(action);
    }
    updateRect();
  });

  canvas.addEventListener('mouseup', (e) => {
    const action = MOUSE_MAP[e.button];
    if (action) {
      held.delete(action);
      released.add(action);
    }
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
    released.clear();
  });

  window.addEventListener('resize', updateRect);

  return {
    isHeld(action) { return held.has(action); },
    wasPressed(action) { return pressed.has(action); },
    wasReleased(action) { return released.has(action); },
    getMouse() { return { x: mouseX, y: mouseY }; },
    clear() {
      pressed.clear();
      released.clear();
    },
    getMovement() {
      let dx = 0, dy = 0;
      if (held.has(ACTION.LEFT)) dx -= 1;
      if (held.has(ACTION.RIGHT)) dx += 1;
      if (held.has(ACTION.UP)) dy -= 1;
      if (held.has(ACTION.DOWN)) dy += 1;
      if (dx !== 0 || dy !== 0) {
        const len = Math.hypot(dx, dy);
        dx /= len;
        dy /= len;
      }
      return { dx, dy };
    },
    isSprinting() { return held.has(ACTION.SPRINT); },
  };
}