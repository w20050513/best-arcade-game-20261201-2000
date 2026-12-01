// Emberlight Keep: the frame loop and the screens. The loop runs the
// world on a fixed 60 Hz step, plays a sound for each event the step
// reports, and hands every frame to render.js. With ?shot=start|play|
// action|end in the URL it stages one screenshot scene instead and draws
// a single frozen frame, so the cover and the game-over shot are renders
// of the real rules.
import { STEP, VIEW } from './config.js';
import {
  SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, createWorld, EVENT_BREACH,
  EVENT_FLARE, EVENT_OVER, EVENT_WAVE_CLEAR, startGame, stepWorld,
} from './world.js';
import { render } from './render.js';
import { consumeEdges, createInput } from './input.js';
import { setMuted, sfx } from './audio.js';
import { stageShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.width;
canvas.height = VIEW.height;

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') || 1) || 1;
const world = createWorld(seed);
const input = createInput(canvas);

let paused = false;
let muted = false;
let lastTime = 0;

function playEventSounds(events) {
  if (events & EVENT_BREACH) sfx.breach();
  if (events & EVENT_WAVE_CLEAR) sfx.waveClear();
  if (events & EVENT_FLARE) sfx.flare();
  if (events & EVENT_OVER) sfx.gameOver();
}

function playShotSound(ammo) {
  if (ammo === 'scatter') sfx.scatter();
  else if (ammo === 'lance') sfx.lance();
  else sfx.shoot();
}

function frame(now) {
  const edges = consumeEdges(input);
  if (edges.mute) {
    muted = !muted;
    setMuted(muted);
  }
  if (edges.pause && world.screen === SCREEN_PLAY) paused = !paused;
  if (edges.restart && world.screen !== SCREEN_TITLE) {
    startGame(world);
    paused = false;
  }
  if (edges.start && world.screen !== SCREEN_PLAY) startGame(world);

  if (!paused && world.screen === SCREEN_PLAY) {
    const dt = Math.min(0.1, lastTime ? (now - lastTime) / 1000 : STEP);
    let acc = dt;
    while (acc >= STEP) {
      const shotsBefore = world.shotsFired;
      const events = stepWorld(world, STEP, {
        aimX: input.aimX, aimY: input.aimY, firing: input.firing,
        ammo: input.ammo, flare: edges.flare,
      });
      input.ammo = null;
      edges.flare = false;
      playEventSounds(events);
      if (world.shotsFired > shotsBefore) playShotSound(world.ammo);
      acc -= STEP;
    }
  } else if (world.screen === SCREEN_TITLE) {
    world.time += STEP;
    world.beamAngle += STEP * 0.9;
  } else if (world.screen === SCREEN_OVER) {
    world.time += STEP;
  }
  lastTime = now;
  render(ctx, world);
  requestAnimationFrame(frame);
}

const shot = params.get('shot');
if (shot) {
  stageShot(shot, world);
  render(ctx, world);
  document.title = `Emberlight Keep — ${shot}`;
} else {
  requestAnimationFrame(frame);
}
