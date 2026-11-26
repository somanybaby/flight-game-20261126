// Skyline Courier — keyboard and mouse. Arrows or WASD fly the plane,
// Shift boosts, Space starts, P pauses, M mutes, R restarts. The mouse
// steers too: where the pointer sits is where the plane wants to be, and a
// click boosts while it is held.

/** Confirm (start / restart), pause and mute, as bit flags. */
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;
export const ACTION_RESTART = 8;

/** Read the keys and the pointer of `canvas`; `takeInput` and `takeActions` drain them. */
export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let pointerX = 0.5;
  let pointerY = 0.5;
  let pointerDown = false;
  let pointerSeen = false;

  function down(event) {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(event.key)) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.key.toLowerCase());
    if (event.key === ' ' || event.key === 'Enter') actions |= ACTION_CONFIRM;
    if (event.key === 'p' || event.key === 'P' || event.key === 'Escape') actions |= ACTION_PAUSE;
    if (event.key === 'm' || event.key === 'M') actions |= ACTION_MUTE;
    if (event.key === 'r' || event.key === 'R') actions |= ACTION_RESTART;
  }

  function up(event) {
    keys.delete(event.key.toLowerCase());
  }

  function move(event) {
    const rect = canvas.getBoundingClientRect();
    pointerX = (event.clientX - rect.left) / Math.max(1, rect.width);
    pointerY = (event.clientY - rect.top) / Math.max(1, rect.height);
    pointerSeen = true;
  }

  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerdown', (event) => {
    move(event);
    pointerDown = true;
    actions |= ACTION_CONFIRM;
  });
  canvas.addEventListener('pointerup', () => {
    pointerDown = false;
  });

  const held = (names) => names.some((name) => keys.has(name));

  /**
   * The stick, this frame: bank and climb in [-1, 1], throttle in [-1, 1],
   * boost while Shift or the pointer is held. The pointer steers when it
   * has moved and no arrow key is held.
   */
  function takeInput() {
    const left = held(['arrowleft', 'a']);
    const right = held(['arrowright', 'd']);
    const upKey = held(['arrowup', 'w']);
    const downKey = held(['arrowdown', 's']);
    let bank = (right ? 1 : 0) - (left ? 1 : 0);
    let climb = (upKey ? 1 : 0) - (downKey ? 1 : 0);
    if (bank === 0 && climb === 0 && pointerSeen) {
      bank = Math.max(-1, Math.min(1, (pointerX - 0.5) * 2.4));
      climb = Math.max(-1, Math.min(1, (0.5 - pointerY) * 2.4));
    }
    return {
      bank,
      climb,
      throttle: held(['+', '=']) ? 1 : held(['-', '_']) ? -1 : 0,
      boost: held(['shift']) || pointerDown,
    };
  }

  /** The actions pressed since the last call, as bit flags. */
  function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  }

  return { takeInput, takeActions };
}
