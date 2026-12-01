// Tuning constants for Emberlight Keep: one place for every number the
// game balances on, so a wave or a weapon can be retuned without touching
// the rules in world.js or the drawing in render.js.
export const VIEW = { width: 960, height: 640 };
export const CENTER = { x: 480, y: 320 };
export const KEEP_RADIUS = 30;
export const PLAYER = { lives: 3, maxLives: 5 };
export const STEP = 1 / 60;

export const AMMO = {
  bolt: {
    key: '1', name: 'BOLT', cooldown: 0.14, speed: 560, damage: 1,
    spread: 0, pellets: 1, color: '#7df9ff', size: 4, pierce: false,
  },
  scatter: {
    key: '2', name: 'SCATTER', cooldown: 0.55, speed: 470, damage: 1,
    spread: 0.46, pellets: 5, color: '#ffb347', size: 3, pierce: false,
  },
  lance: {
    key: '3', name: 'LANCE', cooldown: 0.9, speed: 780, damage: 3,
    spread: 0, pellets: 1, color: '#ff6bff', size: 6, pierce: true,
  },
};
export const AMMO_ORDER = ['bolt', 'scatter', 'lance'];

export const ENEMY_TYPES = {
  wisp: { hp: 1, speed: 74, radius: 11, score: 50, color: '#8ef7ff', glow: '#37c8e8' },
  shade: { hp: 2, speed: 50, radius: 16, score: 100, color: '#b78cff', glow: '#7a4de8' },
  brute: { hp: 5, speed: 30, radius: 24, score: 250, color: '#ff5d7a', glow: '#d92644' },
};

export const WAVE = {
  baseCount: 9, perWave: 4, spawnInterval: 0.72, minInterval: 0.24,
  breatherSeconds: 3,
};
export const COMBO_WINDOW = 2.5;
export const COMBO_PER_STEP = 4;
export const MAX_MULTIPLIER = 5;
export const FLARE_COOLDOWN = 6;
export const FLARE_DAMAGE = 1;
export const EMBER_SCORE = 150;
export const EMBER_DROP_CHANCE = 0.06;
