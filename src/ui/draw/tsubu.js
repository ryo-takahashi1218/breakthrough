import { BOSS_RADIUS, HERO, KNOCKBACK_DECAY, TSUBU_RADIUS } from '../../sim/data.js';
import { CORPSE_TICKS, HIT_FLASH_TICKS } from '../effects.js';
import { withAlpha } from '../palette.js';
import { placeAt, stamp } from './base.js';

const APPEAR_TICKS = 14;
const TSUBU_SIZE = 1.2;
const BOSS_HP_RING = BOSS_RADIUS + 13;
const STRETCH_PER_SPEED = 0.13;
const MAX_STRETCH = 0.95;
const KNOCKED_SPEED = 0.6;
const EYE_SHIFT = TSUBU_RADIUS * 0.28;
const BOSS_EYE_SHIFT = 7;

export function drawEnemies(ctx, base, fx, run, art) {
  const { enemies } = run;
  for (let i = 0; i < enemies.length; i += 1) {
    const enemy = enemies[i];
    const seen = fx.enemyViews[i];
    if (!enemy.alive || seen.swept) continue;
    if (enemy.kind === 'boss') {
      drawBoss(ctx, base, fx, enemy, seen, art);
      continue;
    }
    const look = Math.atan2(HERO.y - enemy.y, HERO.x - enemy.x);
    const speed = Math.hypot(enemy.vx, enemy.vy) / KNOCKBACK_DECAY;
    const knocked = speed > KNOCKED_SPEED;
    const wobble = Math.sin(fx.clock * 0.22 + i * 1.7) * 0.07;
    const stretch = knocked ? 1.1 + Math.min(MAX_STRETCH, speed * STRETCH_PER_SPEED) : 1.08 + wobble;
    const grown = TSUBU_SIZE * Math.min(1, (seen.age + 3) / APPEAR_TICKS);
    placeAt(ctx, base, enemy.x, enemy.y, knocked ? Math.atan2(enemy.vy, enemy.vx) : look, grown * stretch, grown / stretch);
    stamp(ctx, seen.flash > 0 ? art.tsubuHit : art.tsubu);
    drawEyes(ctx, base, enemy, look, grown, seen.flash > 0 ? art.tsubuHitEyes : art.tsubuEyes);
  }
}

function drawEyes(ctx, base, at, look, size, sprite) {
  placeAt(ctx, base, at.x + Math.cos(look) * EYE_SHIFT, at.y + Math.sin(look) * EYE_SHIFT, 0, size);
  stamp(ctx, sprite);
}

export function drawCorpses(ctx, base, fx, art) {
  for (const corpse of fx.corpses) {
    if (corpse.life <= 0) continue;
    const speed = Math.hypot(corpse.vx, corpse.vy);
    const stretch = 1.1 + Math.min(MAX_STRETCH, speed * STRETCH_PER_SPEED);
    const size = TSUBU_SIZE * (0.55 + 0.45 * Math.min(1, corpse.life / 10));
    placeAt(ctx, base, corpse.x, corpse.y, Math.atan2(corpse.vy, corpse.vx), size * stretch, size / stretch);
    const hit = corpse.life > CORPSE_TICKS - HIT_FLASH_TICKS;
    stamp(ctx, hit ? art.tsubuHit : art.tsubu);
    if (hit) drawEyes(ctx, base, corpse, Math.atan2(HERO.y - corpse.y, HERO.x - corpse.x), size, art.tsubuHitEyes);
  }
}

function drawBoss(ctx, base, fx, boss, seen, art) {
  const pulse = 1 + Math.sin(fx.clock * 0.16) * 0.09;
  const grown = Math.min(1, (seen.age + 3) / APPEAR_TICKS);
  const squash = 1 + Math.sin(fx.clock * 0.12) * 0.045 + (seen.flash > 0 ? 0.1 : 0);
  const look = Math.atan2(HERO.y - boss.y, HERO.x - boss.x);
  ctx.globalCompositeOperation = 'lighter';
  placeAt(ctx, base, boss.x, boss.y, 0, grown * pulse);
  stamp(ctx, art.bossAura);
  ctx.globalCompositeOperation = 'source-over';

  placeAt(ctx, base, boss.x, boss.y);
  ctx.lineCap = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = art.hpRingBack ??= withAlpha('#0a0a18', 0.75);
  ctx.beginPath();
  ctx.arc(0, 0, BOSS_HP_RING, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 3;
  ctx.strokeStyle = art.rim;
  ctx.beginPath();
  ctx.arc(0, 0, BOSS_HP_RING, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (boss.hp / boss.maxHp));
  ctx.stroke();

  placeAt(ctx, base, boss.x, boss.y, 0, grown * squash, grown / squash);
  stamp(ctx, seen.flash > 0 ? art.bossHit : art.boss);
  placeAt(ctx, base, boss.x + Math.cos(look) * BOSS_EYE_SHIFT, boss.y + Math.sin(look) * BOSS_EYE_SHIFT, 0, grown);
  stamp(ctx, seen.flash > 0 ? art.bossHitEyes : art.bossEyes);
}
