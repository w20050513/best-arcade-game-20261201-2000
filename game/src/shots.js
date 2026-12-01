// The screenshot scenes behind ?shot=start|play|action|end. Each one plays
// the real rules forward from a fresh world for a fixed number of steps,
// steered by a simple autopilot (aim at the most dangerous creature, fire,
// spend the flare when the field is crowded), so the frame is what a short
// game really looks like and the same seed always gives the same frame.
// The end scene's pilot never fires, so the dark wins the way it wins on
// a careless player.
import { CENTER, STEP } from './config.js';
import {
  EVENT_OVER, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, resetWorld, startGame, stepWorld,
} from './world.js';

const START_SECONDS = 4;
const PLAY_SECONDS = 18;
const ACTION_SECONDS = 34;
const END_PLAY_SECONDS = 30;
const END_LIMIT_SECONDS = 600;
const SETTLE_SECONDS = 1;
const SAMPLE = STEP;

/** The creature closest to the light is the one that kills you soonest. */
function mostDangerous(world) {
  let target = null;
  let bestDist = Infinity;
  for (const enemy of world.enemies) {
    const dist = Math.hypot(CENTER.x - enemy.x, CENTER.y - enemy.y);
    if (dist < bestDist) {
      bestDist = dist;
      target = enemy;
    }
  }
  return target;
}

/** Aim ahead of the target and fire; flare when the field is crowded. */
function autopilot(world, fire) {
  const input = {
    aimX: CENTER.x, aimY: CENTER.y - 140, firing: false, ammo: null, flare: false,
  };
  if (!fire) return input;
  const target = mostDangerous(world);
  if (!target) return input;
  const dist = Math.hypot(CENTER.x - target.x, CENTER.y - target.y);
  const travel = dist / 560;
  const dx = CENTER.x - target.x;
  const dy = CENTER.y - target.y;
  const len = Math.hypot(dx, dy) || 1;
  input.aimX = target.x + (dx / len) * target.speed * travel;
  input.aimY = target.y + (dy / len) * target.speed * travel;
  input.firing = true;
  input.ammo = target.kind === 'brute' ? 'lance' : 'bolt';
  if (world.enemies.length >= 6 && world.flareCooldown <= 0) input.flare = true;
  return input;
}

/**
 * Set `world` to the named scene (start, play, action or end; any other
 * name is start) and return the screen to draw over it.
 */
export function stageShot(name, world) {
  resetWorld(world, world.seed);
  if (name !== 'play' && name !== 'action' && name !== 'end') {
    for (let i = 0; i < START_SECONDS / SAMPLE; i += 1) stepWorld(world, SAMPLE, autopilot(world, false));
    world.screen = SCREEN_TITLE;
    return SCREEN_TITLE;
  }
  startGame(world);
  const limit = name === 'end' ? END_LIMIT_SECONDS : name === 'action' ? ACTION_SECONDS : PLAY_SECONDS;
  let fire = true;
  for (let i = 0; i < limit / SAMPLE; i += 1) {
    // The end scene plays well first, then stops firing: the game over it
    // shows is a real defeat after a real run, not a blank first wave.
    if (name === 'end' && i * SAMPLE >= END_PLAY_SECONDS) fire = false;
    const events = stepWorld(world, SAMPLE, autopilot(world, fire));
    if (events & EVENT_OVER) break;
  }
  // Let the breach flash and the shake settle so the final frame reads.
  for (let i = 0; i < SETTLE_SECONDS / SAMPLE; i += 1) {
    stepWorld(world, SAMPLE, autopilot(world, false));
  }
  if (world.screen === SCREEN_OVER) return SCREEN_OVER;
  return SCREEN_PLAY;
}
