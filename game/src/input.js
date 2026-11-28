// Input module: turns raw mouse / keyboard / touch events into the four
// commands the game understands — a move target, DASH, GOBBLE (turbo) and
// PAUSE — plus a list of clicks for menu buttons. Sampling is never affected
// by slow motion; only physics and timers are.

export function createInput(canvas) {
  const input = {
    x: 640,
    y: 400,
    down: false,
    dashQueued: false,
    gobbleQueued: false,
    pauseQueued: false,
    clicks: [],        // {x, y} in canvas coordinates, consumed by the UI
    lastMoveAt: -10,   // real seconds; the turkey watches this for COLD TURKEY
    lastTapAt: -10,
    now: 0,            // real seconds since boot, advanced by the game loop
  };

  function toCanvas(evt) {
    const r = canvas.getBoundingClientRect();
    const sx = canvas.width / r.width;
    const sy = canvas.height / r.height;
    return { x: (evt.clientX - r.left) * sx, y: (evt.clientY - r.top) * sy };
  }

  canvas.addEventListener('mousemove', (evt) => {
    const p = toCanvas(evt);
    input.x = p.x;
    input.y = p.y;
    input.lastMoveAt = input.now;
  });

  canvas.addEventListener('mousedown', (evt) => {
    const p = toCanvas(evt);
    input.x = p.x;
    input.y = p.y;
    input.lastMoveAt = input.now;
    if (evt.button === 0) {
      input.down = true;
      input.dashQueued = true;
      input.clicks.push({ x: p.x, y: p.y });
    } else if (evt.button === 2) {
      input.gobbleQueued = true;
    }
  });

  window.addEventListener('mouseup', (evt) => {
    if (evt.button === 0) input.down = false;
  });

  // Right click is the GOBBLE button, never the browser menu.
  canvas.addEventListener('contextmenu', (evt) => evt.preventDefault());

  canvas.addEventListener('touchstart', (evt) => {
    evt.preventDefault();
    const t = evt.changedTouches[0];
    const p = toCanvas(t);
    input.x = p.x;
    input.y = p.y;
    input.lastMoveAt = input.now;
    if (input.now - input.lastTapAt < 0.32) {
      input.dashQueued = true;
    }
    input.lastTapAt = input.now;
    input.clicks.push({ x: p.x, y: p.y });
  }, { passive: false });

  canvas.addEventListener('touchmove', (evt) => {
    evt.preventDefault();
    const t = evt.changedTouches[0];
    const p = toCanvas(t);
    input.x = p.x;
    input.y = p.y;
    input.lastMoveAt = input.now;
  }, { passive: false });

  window.addEventListener('keydown', (evt) => {
    if (evt.repeat) return;
    if (evt.code === 'Space') {
      input.dashQueued = true;
      evt.preventDefault();
    } else if (evt.code === 'ShiftLeft' || evt.code === 'ShiftRight') {
      input.gobbleQueued = true;
    } else if (evt.code === 'KeyP' || evt.code === 'Escape') {
      input.pauseQueued = true;
    } else if (evt.code === 'Enter') {
      input.clicks.push({ x: input.x, y: input.y, key: 'enter' });
    }
  });

  input.clearQueues = function clearQueues() {
    input.dashQueued = false;
    input.gobbleQueued = false;
    input.pauseQueued = false;
    input.clicks.length = 0;
  };

  return input;
}
