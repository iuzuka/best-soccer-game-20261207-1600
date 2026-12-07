// Input only: keyboard movement and sprint, the mouse position in canvas
// pixels, and edge-triggered actions (pause, restart, confirm, switch) plus
// the shoot gesture (Space, or a click on the pitch). Nothing here knows
// about the match; the loop reads it every frame.
export const ACTION_PAUSE = 1;
export const ACTION_RESTART = 2;
export const ACTION_CONFIRM = 4;
export const ACTION_SWITCH = 8;

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 640, y: 360 };
  let actions = 0;
  let shootPoint = null;

  function toCanvas(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Tab') event.preventDefault();
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'KeyP') actions |= ACTION_PAUSE;
    if (event.code === 'KeyR') actions |= ACTION_RESTART;
    if (event.code === 'Space' || event.code === 'Enter') actions |= ACTION_CONFIRM;
    if (event.code === 'Tab' || event.code === 'KeyQ') actions |= ACTION_SWITCH;
    if (event.code === 'Space') shootPoint = { ...mouse };
  });

  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
  });

  window.addEventListener('blur', () => {
    keys.clear();
  });

  canvas.addEventListener('mousemove', (event) => {
    const point = toCanvas(event);
    mouse.x = point.x;
    mouse.y = point.y;
  });

  canvas.addEventListener('mousedown', (event) => {
    const point = toCanvas(event);
    mouse.x = point.x;
    mouse.y = point.y;
    shootPoint = point;
    actions |= ACTION_CONFIRM;
  });

  return {
    mouse,
    get sprint() {
      return keys.has('ShiftLeft') || keys.has('ShiftRight');
    },
    /** The held movement direction, normalised, or {x:0, y:0}. */
    moveVector() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const dir = MOVE_KEYS[code];
        if (dir) {
          x += dir[0];
          y += dir[1];
        }
      }
      if (x === 0 && y === 0) return { x: 0, y: 0 };
      const length = Math.hypot(x, y);
      return { x: x / length, y: y / length };
    },
    /** The queued actions since the last read; reading clears them. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
    /** A shoot gesture (Space or click) and where it was aimed, or null. */
    takeShoot() {
      const taken = shootPoint;
      shootPoint = null;
      return taken;
    },
  };
}
