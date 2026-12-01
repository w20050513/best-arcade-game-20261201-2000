// The rules of Emberlight Keep: waves of shadow creatures drift in from
// the dark toward the lighthouse at the centre. The player aims a turret
// with the mouse, fires with click or hold, switches ammo with 1/2/3 and
// spends Space on a flare that hurts everything on screen. A creature that
// reaches the light costs one life; three breaches end the game. Kills
// chained inside the combo window raise the score multiplier, and golden
// embers drifting across the field are worth shooting: they pay points and
// mend one life.
import {
  AMMO, AMMO_ORDER, CENTER, COMBO_PER_STEP, COMBO_WINDOW, EMBER_DROP_CHANCE,
  EMBER_SCORE, ENEMY_TYPES, FLARE_COOLDOWN, FLARE_DAMAGE, KEEP_RADIUS,
  MAX_MULTIPLIER, PLAYER, VIEW, WAVE,
} from './config.js';
import { makeRng, randInt, weightedPick } from './random.js';

export const EVENT_OVER = 1;
export const EVENT_WAVE_CLEAR = 2;
export const EVENT_BREACH = 4;
export const EVENT_FLARE = 8;

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';

let nextId = 1;

export function createWorld(seed) {
  const world = {
    rng: makeRng(seed || 1),
    seed: seed || 1,
    screen: SCREEN_TITLE,
    time: 0,
    score: 0,
    best: 0,
    lives: PLAYER.lives,
    wave: 0,
    chain: 0,
    chainTimer: 0,
    multiplier: 1,
    bestChain: 0,
    kills: 0,
    shotsFired: 0,
    ammo: 'bolt',
    aim: { x: CENTER.x, y: CENTER.y - 120 },
    cooldown: 0,
    flareCooldown: 0,
    enemies: [],
    bullets: [],
    particles: [],
    embers: [],
    spawnQueue: 0,
    spawnTimer: 0,
    spawnInterval: WAVE.spawnInterval,
    waveState: 'breather',
    breatherTimer: 2,
    emberTimer: 6,
    shake: 0,
    flash: 0,
    flashColor: '#ff3355',
    message: '',
    messageTimer: 0,
    cause: '',
    beamAngle: 0,
  };
  return world;
}

export function resetWorld(world, seed) {
  const fresh = createWorld(seed === undefined ? world.seed : seed);
  fresh.best = world.best;
  Object.keys(fresh).forEach((key) => { world[key] = fresh[key]; });
}

function waveEnemyWeights(wave) {
  if (wave < 2) return { kinds: ['wisp'], weights: [1] };
  if (wave < 3) return { kinds: ['wisp', 'shade'], weights: [3, 1] };
  return { kinds: ['wisp', 'shade', 'brute'], weights: [5, 3, 2] };
}

function pickSpawnPoint(rng) {
  const side = randInt(rng, 0, 3);
  const margin = 30;
  if (side === 0) return { x: randInt(rng, 0, VIEW.width), y: -margin };
  if (side === 1) return { x: VIEW.width + margin, y: randInt(rng, 0, VIEW.height) };
  if (side === 2) return { x: randInt(rng, 0, VIEW.width), y: VIEW.height + margin };
  return { x: -margin, y: randInt(rng, 0, VIEW.height) };
}

function spawnEnemy(world) {
  const pick = waveEnemyWeights(world.wave);
  const kind = weightedPick(world.rng, pick.kinds, pick.weights);
  const base = ENEMY_TYPES[kind];
  const point = pickSpawnPoint(world.rng);
  const bonusHp = kind === 'wisp' ? 0 : Math.floor((world.wave - 1) / 4);
  const speedScale = 1 + 0.05 * (world.wave - 1);
  world.enemies.push({
    id: nextId += 1,
    kind,
    x: point.x,
    y: point.y,
    hp: base.hp + bonusHp,
    maxHp: base.hp + bonusHp,
    speed: base.speed * speedScale * (0.9 + world.rng() * 0.2),
    radius: base.radius,
    score: base.score,
    wobblePhase: world.rng() * Math.PI * 2,
    wobbleFreq: 0.7 + world.rng() * 0.9,
    wobbleAmp: kind === 'wisp' ? 26 : 10,
    flash: 0,
  });
}

function startWave(world, wave) {
  world.wave = wave;
  world.spawnQueue = WAVE.baseCount + WAVE.perWave * wave;
  world.spawnInterval = Math.max(WAVE.minInterval, WAVE.spawnInterval - 0.06 * (wave - 1));
  world.spawnTimer = 0.4;
  world.waveState = 'spawning';
  world.emberTimer = 4 + world.rng() * 4;
  setMessage(world, `WAVE ${wave}`, 1.6);
}

function setMessage(world, text, seconds) {
  world.message = text;
  world.messageTimer = seconds;
}

function burst(world, x, y, color, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const angle = world.rng() * Math.PI * 2;
    const vel = speed * (0.4 + world.rng() * 0.8);
    world.particles.push({
      x, y, color,
      vx: Math.cos(angle) * vel, vy: Math.sin(angle) * vel,
      life: 0.5 + world.rng() * 0.3, maxLife: 0.8,
      size: 2 + world.rng() * 3,
    });
  }
}

function killEnemy(world, enemy) {
  enemy.dead = true;
  world.kills += 1;
  world.chain += 1;
  world.chainTimer = COMBO_WINDOW;
  world.bestChain = Math.max(world.bestChain, world.chain);
  world.multiplier = Math.min(MAX_MULTIPLIER, 1 + Math.floor(world.chain / COMBO_PER_STEP));
  const gained = enemy.score * world.multiplier;
  world.score += gained;
  const base = ENEMY_TYPES[enemy.kind];
  burst(world, enemy.x, enemy.y, base.color, enemy.kind === 'brute' ? 22 : 12, 190);
  if (world.rng() < EMBER_DROP_CHANCE) spawnEmber(world, enemy.x, enemy.y);
  return gained;
}

function spawnEmber(world, x, y) {
  const angle = world.rng() * Math.PI * 2;
  world.embers.push({
    x, y,
    vx: Math.cos(angle) * 34, vy: Math.sin(angle) * 34,
    radius: 10, life: 7, pulse: world.rng() * Math.PI * 2,
  });
}

function fireBullet(world) {
  const ammo = AMMO[world.ammo];
  const angle = Math.atan2(world.aim.y - CENTER.y, world.aim.x - CENTER.x);
  for (let i = 0; i < ammo.pellets; i += 1) {
    const spread = ammo.pellets > 1
      ? (i - (ammo.pellets - 1) / 2) * (ammo.spread / (ammo.pellets - 1))
      : 0;
    const a = angle + spread;
    world.bullets.push({
      x: CENTER.x + Math.cos(a) * (KEEP_RADIUS + 6),
      y: CENTER.y + Math.sin(a) * (KEEP_RADIUS + 6),
      vx: Math.cos(a) * ammo.speed,
      vy: Math.sin(a) * ammo.speed,
      damage: ammo.damage,
      pierce: ammo.pierce,
      color: ammo.color,
      size: ammo.size,
      life: 1.4,
      hitIds: [],
    });
  }
  world.shotsFired += 1;
  world.cooldown = ammo.cooldown;
  return ammo;
}

function triggerFlare(world) {
  if (world.flareCooldown > 0) return false;
  world.flareCooldown = FLARE_COOLDOWN;
  world.flash = 0.35;
  world.flashColor = '#fff6c9';
  for (const enemy of world.enemies) {
    enemy.hp -= FLARE_DAMAGE;
    enemy.flash = 0.2;
    if (enemy.hp <= 0) killEnemy(world, enemy);
  }
  world.enemies = world.enemies.filter((e) => !e.dead);
  return true;
}

function breach(world, enemy) {
  enemy.dead = true;
  world.lives -= 1;
  world.chain = 0;
  world.chainTimer = 0;
  world.multiplier = 1;
  world.shake = 0.45;
  world.flash = 0.4;
  world.flashColor = '#ff3355';
  const label = enemy.kind === 'wisp' ? 'A wisp' : enemy.kind === 'shade' ? 'A shade' : 'A brute';
  world.cause = `${label} slipped past your fire and struck the light.`;
  setMessage(world, 'THE LIGHT IS BREACHED!', 1.4);
  burst(world, CENTER.x, CENTER.y, '#ff3355', 26, 260);
  if (world.lives <= 0) {
    world.lives = 0;
    world.screen = SCREEN_OVER;
    world.best = Math.max(world.best, world.score);
    return EVENT_OVER | EVENT_BREACH;
  }
  return EVENT_BREACH;
}

function stepEnemies(world, dt) {
  for (const enemy of world.enemies) {
    const dx = CENTER.x - enemy.x;
    const dy = CENTER.y - enemy.y;
    const dist = Math.hypot(dx, dy) || 1;
    const nx = dx / dist;
    const ny = dy / dist;
    const wob = Math.sin(world.time * enemy.wobbleFreq + enemy.wobblePhase) * enemy.wobbleAmp;
    enemy.x += (nx * enemy.speed + -ny * wob * 0.4) * dt;
    enemy.y += (ny * enemy.speed + nx * wob * 0.4) * dt;
    if (enemy.flash > 0) enemy.flash -= dt;
  }
}

function stepBullets(world, dt) {
  for (const bullet of world.bullets) {
    bullet.x += bullet.vx * dt;
    bullet.y += bullet.vy * dt;
    bullet.life -= dt;
    if (bullet.life <= 0) { bullet.dead = true; continue; }
    if (bullet.x < -20 || bullet.x > VIEW.width + 20 || bullet.y < -20 || bullet.y > VIEW.height + 20) {
      bullet.dead = true;
      continue;
    }
    for (const enemy of world.enemies) {
      if (enemy.dead || bullet.hitIds.includes(enemy.id)) continue;
      const dist = Math.hypot(enemy.x - bullet.x, enemy.y - bullet.y);
      if (dist < enemy.radius + bullet.size) {
        enemy.hp -= bullet.damage;
        enemy.flash = 0.12;
        bullet.hitIds.push(enemy.id);
        if (!bullet.pierce) bullet.dead = true;
        if (enemy.hp <= 0) killEnemy(world, enemy);
        break;
      }
    }
    for (const ember of world.embers) {
      if (ember.dead) continue;
      const dist = Math.hypot(ember.x - bullet.x, ember.y - bullet.y);
      if (dist < ember.radius + bullet.size) {
        ember.dead = true;
        bullet.dead = true;
        world.score += EMBER_SCORE * world.multiplier;
        if (world.lives < PLAYER.maxLives) world.lives += 1;
        burst(world, ember.x, ember.y, '#ffd94d', 18, 220);
        setMessage(world, `EMBER +${EMBER_SCORE * world.multiplier}  ·  LIGHT MENDED`, 1.4);
        break;
      }
    }
  }
  world.bullets = world.bullets.filter((b) => !b.dead);
  world.enemies = world.enemies.filter((e) => !e.dead);
  world.embers = world.embers.filter((e) => !e.dead);
}

function stepParticles(world, dt) {
  for (const p of world.particles) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= 0.94;
    p.vy *= 0.94;
    p.life -= dt;
  }
  world.particles = world.particles.filter((p) => p.life > 0);
}

function stepEmbers(world, dt) {
  for (const ember of world.embers) {
    ember.x += ember.vx * dt;
    ember.y += ember.vy * dt;
    ember.life -= dt;
    ember.pulse += dt * 5;
    if (ember.x < 20 || ember.x > VIEW.width - 20) ember.vx *= -1;
    if (ember.y < 20 || ember.y > VIEW.height - 20) ember.vy *= -1;
    if (ember.life <= 0) ember.dead = true;
  }
  world.embers = world.embers.filter((e) => !e.dead);
}

/**
 * Advance the world one fixed step. `input` is { aimX, aimY, firing,
 * ammo, flare, restart } as collected by input.js (or staged by shots.js).
 * Returns a bitmask of events for sound and screen changes.
 */
export function stepWorld(world, dt, input) {
  world.time += dt;
  world.beamAngle += dt * 0.9;
  if (world.messageTimer > 0) world.messageTimer -= dt;
  if (world.shake > 0) world.shake -= dt;
  if (world.flash > 0) world.flash -= dt;
  stepParticles(world, dt);

  if (world.screen !== SCREEN_PLAY) return 0;

  world.aim.x = input.aimX;
  world.aim.y = input.aimY;
  if (input.ammo && AMMO[input.ammo]) world.ammo = input.ammo;
  if (world.cooldown > 0) world.cooldown -= dt;
  if (world.flareCooldown > 0) world.flareCooldown -= dt;
  if (world.chainTimer > 0) {
    world.chainTimer -= dt;
    if (world.chainTimer <= 0) {
      world.chain = 0;
      world.multiplier = 1;
    }
  }

  let events = 0;
  if (input.flare) {
    if (triggerFlare(world)) events |= EVENT_FLARE;
  }
  if (input.firing && world.cooldown <= 0) fireBullet(world);

  if (world.waveState === 'breather') {
    world.breatherTimer -= dt;
    if (world.breatherTimer <= 0) startWave(world, world.wave + 1);
  } else if (world.waveState === 'spawning') {
    if (world.spawnQueue > 0) {
      world.spawnTimer -= dt;
      if (world.spawnTimer <= 0) {
        spawnEnemy(world);
        world.spawnQueue -= 1;
        // A third of the time a second creature slips in with the first,
        // so the field stays crowded instead of trickling one by one.
        if (world.spawnQueue > 0 && world.rng() < 0.33) {
          spawnEnemy(world);
          world.spawnQueue -= 1;
        }
        world.spawnTimer = world.spawnInterval;
      }
    } else if (world.enemies.length === 0) {
      const bonus = 100 + 50 * world.wave;
      world.score += bonus;
      setMessage(world, `WAVE ${world.wave} CLEARED  ·  BONUS +${bonus}`, 2.2);
      world.waveState = 'breather';
      world.breatherTimer = WAVE.breatherSeconds;
      events |= EVENT_WAVE_CLEAR;
    }
  }

  world.emberTimer -= dt;
  if (world.emberTimer <= 0) {
    spawnEmber(world, 60 + world.rng() * (VIEW.width - 120), 60 + world.rng() * (VIEW.height - 120));
    world.emberTimer = 9 + world.rng() * 6;
  }

  stepEnemies(world, dt);
  stepBullets(world, dt);
  stepEmbers(world, dt);

  for (const enemy of world.enemies) {
    const dist = Math.hypot(CENTER.x - enemy.x, CENTER.y - enemy.y);
    if (dist < KEEP_RADIUS + enemy.radius * 0.5) {
      events |= breach(world, enemy);
      world.enemies = world.enemies.filter((e) => !e.dead);
      if (world.screen === SCREEN_OVER) break;
    }
  }
  return events;
}

/** Begin a fresh run from the title screen. */
export function startGame(world) {
  resetWorld(world, world.seed);
  world.screen = SCREEN_PLAY;
  world.waveState = 'breather';
  world.breatherTimer = 1.2;
  setMessage(world, 'DEFEND THE LIGHT', 1.6);
}

export { AMMO_ORDER };
