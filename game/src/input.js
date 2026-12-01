// Mouse and keyboard input, collected into one snapshot the world steps
// from. A snapshot is plain data, so the screenshot autopilot in shots.js
// can drive the same rules without a browser.
import { CENTER, VIEW } from './config.js';
import { unlockAudio } from './audio.js';

export function createInput(canvas) {
  const input = {
    aimX: CENTER.x,
    aimY: CENTER.y - 120,
    firing: false,
    ammo: null,
    flare: false,
    restart: false,
    pause: false,
    start: false,
    mute: false,
  };

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * VIEW.width,
      y: ((event.clientY - rect.top) / rect.height) * VIEW.height,
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const point = canvasPoint(event);
    input.aimX = point.x;
    input.aimY = point.y;
  });
  canvas.addEventListener('mousedown', (event) => {
    unlockAudio();
    const point = canvasPoint(event);
    input.aimX = point.x;
    input.aimY = point.y;
    input.firing = true;
    input.start = true;
  });
  window.addEventListener('mouseup', () => { input.firing = false; });
  window.addEventListener('blur', () => { input.firing = false; });

  window.addEventListener('keydown', (event) => {
    unlockAudio();
    if (event.repeat) return;
    if (event.key === '1') input.ammo = 'bolt';
    else if (event.key === '2') input.ammo = 'scatter';
    else if (event.key === '3') input.ammo = 'lance';
    else if (event.key === ' ') { input.flare = true; event.preventDefault(); }
    else if (event.key === 'r' || event.key === 'R') input.restart = true;
    else if (event.key === 'Enter') input.start = true;
    else if (event.key === 'p' || event.key === 'P') input.pause = true;
    else if (event.key === 'm' || event.key === 'M') input.mute = true;
  });

  return input;
}

/** Flags the world consumes once per frame; aim and firing stay live. */
export function consumeEdges(input) {
  const edges = {
    flare: input.flare, restart: input.restart, pause: input.pause,
    start: input.start, mute: input.mute,
  };
  input.flare = false;
  input.restart = false;
  input.pause = false;
  input.start = false;
  input.mute = false;
  return edges;
}
