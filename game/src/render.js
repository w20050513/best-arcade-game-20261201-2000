// Every pixel of Emberlight Keep: the night field, the lighthouse and its
// sweeping beam, the creatures, the bullets, and the HUD — score across
// the top, lives in the top-left corner, wave in the top-right, ammo and
// flare along the bottom, and the title and game-over screens.
import {
  AMMO, AMMO_ORDER, CENTER, FLARE_COOLDOWN, KEEP_RADIUS, PLAYER, VIEW,
} from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './world.js';

let stars = null;

function getStars(rngSeed) {
  if (stars) return stars;
  let s = rngSeed || 7;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  stars = [];
  for (let i = 0; i < 110; i += 1) {
    stars.push({
      x: next() * VIEW.width, y: next() * VIEW.height,
      r: 0.6 + next() * 1.6, tw: next() * Math.PI * 2,
    });
  }
  return stars;
}

function drawBackground(ctx, world) {
  const grad = ctx.createRadialGradient(
    CENTER.x, CENTER.y, 60, CENTER.x, CENTER.y, 620,
  );
  grad.addColorStop(0, '#14264d');
  grad.addColorStop(0.55, '#0a1330');
  grad.addColorStop(1, '#04060f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);

  for (const star of getStars(world.seed)) {
    const alpha = 0.35 + 0.3 * Math.sin(world.time * 1.4 + star.tw);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = '#cfe6ff';
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  ctx.strokeStyle = 'rgba(90, 140, 255, 0.10)';
  ctx.lineWidth = 1;
  for (let r = 90; r <= 450; r += 90) {
    ctx.beginPath();
    ctx.arc(CENTER.x, CENTER.y, r, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawBeam(ctx, world) {
  const angle = world.beamAngle;
  ctx.save();
  ctx.translate(CENTER.x, CENTER.y);
  ctx.rotate(angle);
  const beam = ctx.createLinearGradient(0, 0, 430, 0);
  beam.addColorStop(0, 'rgba(255, 236, 150, 0.30)');
  beam.addColorStop(1, 'rgba(255, 236, 150, 0)');
  ctx.fillStyle = beam;
  ctx.beginPath();
  ctx.moveTo(0, -16);
  ctx.lineTo(430, -58);
  ctx.lineTo(430, 58);
  ctx.lineTo(0, 16);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawLighthouse(ctx, world) {
  ctx.save();
  ctx.translate(CENTER.x, CENTER.y);
  ctx.shadowColor = '#ffd94d';
  ctx.shadowBlur = 26;
  ctx.fillStyle = '#ffd94d';
  ctx.beginPath();
  ctx.arc(0, 0, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath();
  ctx.arc(-3, -3, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#8a6d1f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-KEEP_RADIUS + 8, 22);
  ctx.lineTo(-10, 8);
  ctx.lineTo(10, 8);
  ctx.lineTo(KEEP_RADIUS - 8, 22);
  ctx.closePath();
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 217, 77, 0.16)';
  ctx.fill();
  ctx.restore();

  // The turret the player aims: a short barrel tracking the mouse.
  const aimAngle = Math.atan2(world.aim.y - CENTER.y, world.aim.x - CENTER.x);
  ctx.save();
  ctx.translate(CENTER.x, CENTER.y);
  ctx.rotate(aimAngle);
  ctx.fillStyle = '#dfe9ff';
  ctx.fillRect(8, -4, 26, 8);
  ctx.fillStyle = AMMO[world.ammo].color;
  ctx.fillRect(30, -2, 8, 4);
  ctx.restore();
}

function drawEnemy(ctx, enemy, world) {
  const glow = enemy.kind === 'wisp' ? '#37c8e8' : enemy.kind === 'shade' ? '#7a4de8' : '#d92644';
  const color = enemy.kind === 'wisp' ? '#8ef7ff' : enemy.kind === 'shade' ? '#b78cff' : '#ff5d7a';
  ctx.save();
  ctx.translate(enemy.x, enemy.y);
  ctx.shadowColor = glow;
  ctx.shadowBlur = enemy.flash > 0 ? 26 : 14;
  ctx.fillStyle = enemy.flash > 0 ? '#ffffff' : color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  if (enemy.kind === 'wisp') {
    ctx.beginPath();
    ctx.arc(0, 0, enemy.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-enemy.radius, 0);
    ctx.quadraticCurveTo(-enemy.radius - 14, 6, -enemy.radius - 8, 14);
    ctx.quadraticCurveTo(-enemy.radius - 2, 8, -enemy.radius + 4, 4);
    ctx.closePath();
    ctx.globalAlpha = 0.55;
    ctx.fill();
    ctx.globalAlpha = 1;
  } else if (enemy.kind === 'shade') {
    ctx.beginPath();
    ctx.moveTo(0, -enemy.radius);
    ctx.lineTo(enemy.radius, 0);
    ctx.lineTo(0, enemy.radius);
    ctx.lineTo(-enemy.radius, 0);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2 + world.time * 0.6;
      const px = Math.cos(a) * enemy.radius;
      const py = Math.sin(a) * enemy.radius;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  }
  ctx.shadowBlur = 0;
  // Eyes, always facing the lighthouse: the nearest threat reads at a glance.
  const toLight = Math.atan2(CENTER.y - enemy.y, CENTER.x - enemy.x);
  const ex = Math.cos(toLight) * enemy.radius * 0.35;
  const ey = Math.sin(toLight) * enemy.radius * 0.35;
  ctx.fillStyle = '#fff';
  ctx.beginPath();
  ctx.arc(ex - 4, ey - 2, 2.6, 0, Math.PI * 2);
  ctx.arc(ex + 4, ey - 2, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#101018';
  ctx.beginPath();
  ctx.arc(ex - 4, ey - 2, 1.2, 0, Math.PI * 2);
  ctx.arc(ex + 4, ey - 2, 1.2, 0, Math.PI * 2);
  ctx.fill();
  if (enemy.maxHp > 1 && enemy.hp < enemy.maxHp) {
    ctx.fillStyle = 'rgba(255,255,255,0.25)';
    ctx.fillRect(-enemy.radius, -enemy.radius - 9, enemy.radius * 2, 4);
    ctx.fillStyle = '#ff5d7a';
    ctx.fillRect(-enemy.radius, -enemy.radius - 9, (enemy.radius * 2 * enemy.hp) / enemy.maxHp, 4);
  }
  ctx.restore();
}

function drawBullets(ctx, world) {
  for (const b of world.bullets) {
    ctx.save();
    ctx.shadowColor = b.color;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = b.color;
    ctx.lineWidth = b.size;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(b.x - b.vx * 0.02, b.y - b.vy * 0.02);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    ctx.restore();
  }
}

function drawParticles(ctx, world) {
  for (const p of world.particles) {
    ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawEmbers(ctx, world) {
  for (const ember of world.embers) {
    const pulse = 1 + 0.18 * Math.sin(ember.pulse);
    ctx.save();
    ctx.translate(ember.x, ember.y);
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.arc(0, 0, ember.radius * pulse, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(0, 0, ember.radius * 0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

function drawHearts(ctx, world) {
  const top = 46;
  for (let i = 0; i < PLAYER.maxLives; i += 1) {
    const x = 34 + i * 30;
    const y = top;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = i < world.lives ? '#ff5d7a' : 'rgba(255,255,255,0.14)';
    ctx.shadowColor = '#ff5d7a';
    ctx.shadowBlur = i < world.lives ? 10 : 0;
    ctx.beginPath();
    ctx.moveTo(0, 8);
    ctx.bezierCurveTo(-11, -2, -7, -11, 0, -5);
    ctx.bezierCurveTo(7, -11, 11, -2, 0, 8);
    ctx.fill();
    ctx.restore();
  }
  ctx.fillStyle = 'rgba(207, 230, 255, 0.75)';
  ctx.font = '600 11px Verdana, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('LIGHT', 24, 24);
}

function drawHud(ctx, world) {
  ctx.textAlign = 'center';
  ctx.fillStyle = 'rgba(207, 230, 255, 0.75)';
  ctx.font = '600 11px Verdana, sans-serif';
  ctx.fillText('SCORE', VIEW.width / 2, 24);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 30px Verdana, sans-serif';
  ctx.shadowColor = '#7df9ff';
  ctx.shadowBlur = 12;
  ctx.fillText(String(world.score), VIEW.width / 2, 54);
  ctx.shadowBlur = 0;

  drawHearts(ctx, world);

  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(207, 230, 255, 0.75)';
  ctx.font = '600 11px Verdana, sans-serif';
  ctx.fillText('WAVE', VIEW.width - 24, 24);
  ctx.fillStyle = '#ffb347';
  ctx.font = '700 30px Verdana, sans-serif';
  ctx.fillText(String(Math.max(1, world.wave)), VIEW.width - 24, 54);
  const remaining = world.enemies.length + world.spawnQueue;
  ctx.fillStyle = 'rgba(207, 230, 255, 0.75)';
  ctx.font = '600 11px Verdana, sans-serif';
  ctx.fillText(remaining > 0 ? `${remaining} SHADES LEFT` : 'CLEAR THE FIELD', VIEW.width - 24, 72);

  if (world.multiplier > 1) {
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 20px Verdana, sans-serif';
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 10;
    ctx.fillText(`COMBO x${world.multiplier}`, VIEW.width / 2, 84);
    ctx.shadowBlur = 0;
    const w = 120 * (world.chainTimer / 2.5);
    ctx.fillStyle = 'rgba(255, 217, 77, 0.35)';
    ctx.fillRect(VIEW.width / 2 - 60, 92, 120, 4);
    ctx.fillStyle = '#ffd94d';
    ctx.fillRect(VIEW.width / 2 - 60, 92, Math.max(0, w), 4);
  }

  // Bottom bar: ammo slots and the flare meter.
  const barY = VIEW.height - 34;
  ctx.textAlign = 'left';
  AMMO_ORDER.forEach((key, i) => {
    const ammo = AMMO[key];
    const x = 24 + i * 132;
    const active = world.ammo === key;
    ctx.fillStyle = active ? ammo.color : 'rgba(207, 230, 255, 0.4)';
    ctx.font = `700 ${active ? 14 : 12}px Verdana, sans-serif`;
    ctx.fillText(`[${ammo.key}] ${ammo.name}`, x, barY);
    if (active) {
      ctx.fillStyle = ammo.color;
      ctx.fillRect(x, barY + 6, 104, 3);
    }
  });
  ctx.textAlign = 'right';
  const flareReady = world.flareCooldown <= 0;
  ctx.fillStyle = flareReady ? '#fff6c9' : 'rgba(207, 230, 255, 0.45)';
  ctx.font = '700 12px Verdana, sans-serif';
  ctx.fillText(
    flareReady ? '[SPACE] FLARE READY' : `[SPACE] FLARE ${Math.ceil(world.flareCooldown)}s`,
    VIEW.width - 24, barY,
  );
  ctx.fillStyle = 'rgba(255, 246, 201, 0.3)';
  ctx.fillRect(VIEW.width - 154, barY + 6, 130, 3);
  ctx.fillStyle = '#fff6c9';
  ctx.fillRect(
    VIEW.width - 154, barY + 6,
    130 * (1 - Math.max(0, world.flareCooldown) / FLARE_COOLDOWN), 3,
  );

  if (world.messageTimer > 0 && world.message) {
    ctx.textAlign = 'center';
    ctx.globalAlpha = Math.min(1, world.messageTimer);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px Verdana, sans-serif';
    ctx.shadowColor = '#ffd94d';
    ctx.shadowBlur = 14;
    ctx.fillText(world.message, VIEW.width / 2, 128);
    ctx.shadowBlur = 0;
    ctx.globalAlpha = 1;
  }
}

function drawTitle(ctx, world) {
  ctx.fillStyle = 'rgba(4, 6, 15, 0.55)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd94d';
  ctx.font = '700 54px Verdana, sans-serif';
  ctx.shadowColor = '#ffd94d';
  ctx.shadowBlur = 24;
  ctx.fillText('EMBERLIGHT KEEP', VIEW.width / 2, 190);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe6ff';
  ctx.font = '400 17px Verdana, sans-serif';
  ctx.fillText('The last lighthouse burns. The dark sends its shades.', VIEW.width / 2, 228);
  ctx.fillText('Hold the light. Spend nothing but nerve.', VIEW.width / 2, 254);
  ctx.fillStyle = '#ffffff';
  ctx.font = '600 15px Verdana, sans-serif';
  ctx.fillText('MOUSE aim  ·  HOLD CLICK fire  ·  1 / 2 / 3 switch ammo  ·  SPACE flare', VIEW.width / 2, 330);
  ctx.fillStyle = '#8ef7ff';
  ctx.fillText('BOLT fast  ·  SCATTER close-range burst  ·  LANCE pierces brutes', VIEW.width / 2, 358);
  ctx.fillStyle = '#ffb347';
  ctx.fillText('Shoot golden embers to mend the light. Three breaches and the dark wins.', VIEW.width / 2, 386);
  const blink = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px Verdana, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO BEGIN', VIEW.width / 2, 470);
  ctx.globalAlpha = 1;
  if (world.best > 0) {
    ctx.fillStyle = 'rgba(207, 230, 255, 0.8)';
    ctx.font = '600 14px Verdana, sans-serif';
    ctx.fillText(`BEST SCORE  ${world.best}`, VIEW.width / 2, 510);
  }
}

function drawGameOver(ctx, world) {
  ctx.fillStyle = 'rgba(10, 2, 8, 0.72)';
  ctx.fillRect(0, 0, VIEW.width, VIEW.height);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5d7a';
  ctx.font = '700 48px Verdana, sans-serif';
  ctx.shadowColor = '#ff5d7a';
  ctx.shadowBlur = 22;
  ctx.fillText('THE LIGHT WENT OUT', VIEW.width / 2, 180);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe6ff';
  ctx.font = '400 15px Verdana, sans-serif';
  ctx.fillText(world.cause || 'The dark took the lighthouse.', VIEW.width / 2, 216);
  ctx.fillStyle = 'rgba(207, 230, 255, 0.75)';
  ctx.font = '600 12px Verdana, sans-serif';
  ctx.fillText('FINAL SCORE', VIEW.width / 2, 280);
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 56px Verdana, sans-serif';
  ctx.shadowColor = '#7df9ff';
  ctx.shadowBlur = 16;
  ctx.fillText(String(world.score), VIEW.width / 2, 340);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#cfe6ff';
  ctx.font = '600 16px Verdana, sans-serif';
  ctx.fillText(`WAVE ${Math.max(1, world.wave)}  ·  ${world.kills} SHADES DOWN  ·  BEST COMBO x${Math.min(5, 1 + Math.floor(world.bestChain / 4))}`, VIEW.width / 2, 384);
  if (world.score >= world.best && world.score > 0) {
    ctx.fillStyle = '#ffd94d';
    ctx.font = '700 16px Verdana, sans-serif';
    ctx.fillText('NEW BEST!', VIEW.width / 2, 416);
  }
  const blink = 0.6 + 0.4 * Math.sin(world.time * 3);
  ctx.globalAlpha = blink;
  ctx.fillStyle = '#ffffff';
  ctx.font = '700 20px Verdana, sans-serif';
  ctx.fillText('PRESS R OR CLICK TO PLAY AGAIN', VIEW.width / 2, 480);
  ctx.globalAlpha = 1;
}

/** Draw one frame of the game. */
export function render(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    const mag = world.shake * 14;
    ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
  }
  drawBackground(ctx, world);
  drawBeam(ctx, world);
  drawEmbers(ctx, world);
  for (const enemy of world.enemies) drawEnemy(ctx, enemy, world);
  drawBullets(ctx, world);
  drawParticles(ctx, world);
  if (world.screen !== SCREEN_TITLE) drawLighthouse(ctx, world);
  if (world.screen === SCREEN_PLAY) drawHud(ctx, world);
  if (world.screen === SCREEN_TITLE) drawTitle(ctx, world);
  if (world.screen === SCREEN_OVER) {
    drawHud(ctx, world);
    drawGameOver(ctx, world);
  }
  if (world.flash > 0) {
    ctx.globalAlpha = Math.min(0.55, world.flash);
    ctx.fillStyle = world.flashColor;
    ctx.fillRect(0, 0, VIEW.width, VIEW.height);
    ctx.globalAlpha = 1;
  }
  ctx.restore();
}
