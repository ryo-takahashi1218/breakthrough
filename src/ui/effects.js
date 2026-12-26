import { ENEMY_CAP, FIELD, HERO, TICKS_PER_SECOND } from '../sim/data.js';
import { createRng } from '../sim/rng.js';
import { sprites, stageSprites } from './sprites.js';

export const TRAIL_TICKS = 8;
export const HURT_TICKS = 6;
export const HIT_FLASH_TICKS = 3;
export const CORPSE_TICKS = 20;
export const BANNER_TICKS = TICKS_PER_SECOND;
export const DEFEAT_TICKS = TICKS_PER_SECOND / 2;
export const WHITEOUT_TICKS = 16;
export const SHOCKWAVES = 3;
export const SHOCKWAVE_GAP_TICKS = 9;
export const SHOCKWAVE_TICKS = 40;
export const SHOCKWAVE_RADIUS = 620;
export const POP_TICKS = 10;
export const CRACKS = 11;
export const CRACK_POINTS = 6;
export const FINALE_CENTER = { x: FIELD.w / 2, y: 250 };

const PARTICLE_CAP = 1200;
const CORPSE_CAP = 64;
const SHARD_CAP = 260;
const SWING_CAP = 10;

const MAX_SHAKE = 8;
const SHAKE_DECAY = 0.86;
const BITE_SHAKE = 2;
const BIG_SWING_KILLS = 5;
const BIG_SWING_SHAKE = 1.6;
const HIT_STOP_TICKS = 2;
// 最大の速さでは毎回 5 体以上倒すので、止まり続けて遅くならないように間をあける
const HIT_STOP_GAP_TICKS = 20;
// 赤い光は 1 秒に 2 回まで。ボスの白い閃光 1 回と合わせて、全画面の光を 1 秒 3 回以内にする
const HURT_GLOW_GAP_TICKS = TICKS_PER_SECOND / 2;

const SPARKS_PER_SWING = 160;
const FLASHES_PER_SWING = 20;
const SPARK_SPREAD = 0.9;
// 閃光がこれより大きいと、重なって群れが見えなくなる
const FLASH_MAX_SIZE = 0.75;
const CORPSE_DRAG = 0.9;
const CORPSE_SPEED_PER_KNOCKBACK = 0.17;
const CORPSE_MIN_SPEED = 3;
const SHARD_SCATTER_TICKS = 18;
const SHARD_FLIGHT_TICKS = 28;
const BOSS_SHARD_PIECES = 30;

const pool = (length, make) => Array.from({ length }, make);

export function createEffects(seed, shardTarget) {
  return {
    rng: createRng(seed ^ 0x5bd1e995),
    clock: 0,
    wallTicks: 0,
    particles: pool(PARTICLE_CAP, () => ({
      sprite: null, additive: true, streak: false, x: 0, y: 0, vx: 0, vy: 0, drag: 1, life: 0, maxLife: 1, size: 1,
    })),
    nextParticle: 0,
    corpses: pool(CORPSE_CAP, () => ({ x: 0, y: 0, vx: 0, vy: 0, life: 0 })),
    nextCorpse: 0,
    shards: pool(SHARD_CAP, () => ({
      active: false, age: 0, value: 0, x: 0, y: 0, vx: 0, vy: 0, fromX: 0, fromY: 0, bendX: 0, bendY: 0, spin: 0,
    })),
    nextShard: 0,
    shardTarget,
    shardsInFlight: 0,
    popTicks: 0,
    swings: pool(SWING_CAP, () => ({ angle: 0, side: 1, age: Infinity })),
    newestSwing: 0,
    enemyViews: pool(ENEMY_CAP, () => ({ alive: false, hp: 0, age: 0, flash: 0, swept: false })),
    hero: { facing: -Math.PI / 2, side: 1, tail: Math.PI / 2, tailSpeed: 0 },
    shake: 0,
    hitStop: 0,
    lastHitStopAt: -Infinity,
    hurtTicks: 0,
    hurtGlowTicks: 0,
    lastHurtGlowAt: -Infinity,
    bannerTicks: 0,
    defeatAge: -1,
    finale: { age: -1, x: 0, y: 0, cracks: new Float32Array(CRACKS * CRACK_POINTS * 2) },
  };
}

function emit(fx, sprite, x, y, angle, speed, life, size, streak = false, additive = true) {
  const particle = fx.particles[fx.nextParticle];
  fx.nextParticle = (fx.nextParticle + 1) % PARTICLE_CAP;
  particle.sprite = sprite;
  particle.additive = additive;
  particle.streak = streak;
  particle.x = x;
  particle.y = y;
  particle.vx = Math.cos(angle) * speed;
  particle.vy = Math.sin(angle) * speed;
  particle.drag = 0.9;
  particle.life = life;
  particle.maxLife = life;
  particle.size = size;
}

function emitCorpse(fx, x, y, dx, dy, speed) {
  const corpse = fx.corpses[fx.nextCorpse];
  fx.nextCorpse = (fx.nextCorpse + 1) % CORPSE_CAP;
  corpse.x = x;
  corpse.y = y;
  corpse.vx = dx * speed;
  corpse.vy = dy * speed;
  corpse.life = CORPSE_TICKS;
}

function emitShards(fx, x, y, pieces, value, speed) {
  let left = value;
  for (let i = 0; i < pieces; i += 1) {
    const shard = fx.shards[fx.nextShard];
    fx.nextShard = (fx.nextShard + 1) % SHARD_CAP;
    if (shard.active) fx.shardsInFlight -= shard.value;
    const angle = fx.rng() * Math.PI * 2;
    const push = speed * (0.4 + fx.rng() * 0.6);
    shard.active = true;
    shard.age = 0;
    shard.value = i === pieces - 1 ? left : Math.floor(value / pieces);
    left -= shard.value;
    shard.x = x;
    shard.y = y;
    shard.vx = Math.cos(angle) * push;
    shard.vy = Math.sin(angle) * push;
    shard.spin = fx.rng() * Math.PI * 2;
    fx.shardsInFlight += shard.value;
  }
}

function burst(fx, x, y, rimDot, count, speed) {
  for (let i = 0; i < count; i += 1) {
    const rim = i % 3 !== 0;
    emit(fx, rim ? rimDot : sprites.chunk, x, y, fx.rng() * Math.PI * 2, speed * (0.3 + fx.rng()), 16 + fx.rng() * 14,
      0.7 + fx.rng() * 0.7, false, rim);
  }
}

export function playEvents(fx, run, events) {
  const { visual, knockback } = run.blade;
  const rimDot = stageSprites(run.stageIndex).dot;
  let hits = 0;
  let kills = 0;
  for (const event of events) if (event.type === 'hit') hits += 1;
  let flashes = 0;
  const sparks = Math.min(visual.particles, Math.ceil(SPARKS_PER_SWING / Math.max(1, hits)));

  for (const event of events) {
    if (event.type === 'swing') {
      fx.newestSwing = (fx.newestSwing + 1) % SWING_CAP;
      const swing = fx.swings[fx.newestSwing];
      fx.hero.side = -fx.hero.side;
      fx.hero.facing = event.angle;
      fx.hero.tailSpeed -= fx.hero.side * 0.55;
      swing.angle = event.angle;
      swing.side = fx.hero.side;
      swing.age = 0;
    } else if (event.type === 'hit') {
      const { x, y, dx, dy } = event;
      const bladeWay = Math.atan2(dy, dx) + fx.hero.side * (Math.PI / 2 - 0.5);
      for (let i = 0; i < sparks; i += 1) {
        const sprite = i % 3 === 2 && visual.particles > 6 ? sprites.sparkGold : sprites.sparkCyan;
        emit(fx, sprite, x, y, bladeWay + (fx.rng() - 0.5) * SPARK_SPREAD, 3 + fx.rng() * (4 + visual.particles * 0.35),
          9 + fx.rng() * 9, 0.55 + visual.particles * 0.03, true);
      }
      if (flashes < FLASHES_PER_SWING) emit(fx, sprites.flash, x, y, 0, 0, 5, Math.min(FLASH_MAX_SIZE, 0.36 + visual.particles * 0.035));
      flashes += 1;
      if (!event.killed) continue;
      kills += 1;
      if (event.kind === 'boss') {
        startFinale(fx, x, y);
        burst(fx, x, y, rimDot, 90, 11);
        emitShards(fx, x, y, BOSS_SHARD_PIECES, run.stage.bossShards, 13);
      } else {
        emitCorpse(fx, x, y, dx, dy, CORPSE_MIN_SPEED + knockback * CORPSE_SPEED_PER_KNOCKBACK);
        emitShards(fx, x, y, 1 + Math.floor(fx.rng() * 3), run.stage.shardsPerKill, 5);
      }
    } else if (event.type === 'boss') {
      fx.bannerTicks = BANNER_TICKS;
    } else if (event.type === 'hurt') {
      fx.hurtTicks = HURT_TICKS;
      fx.shake = Math.max(fx.shake, BITE_SHAKE);
      if (fx.wallTicks - fx.lastHurtGlowAt >= HURT_GLOW_GAP_TICKS) {
        fx.hurtGlowTicks = HURT_TICKS;
        fx.lastHurtGlowAt = fx.wallTicks;
      }
    } else if (event.type === 'end' && !event.won) {
      fx.defeatAge = 0;
      for (let i = 0; i < 40; i += 1) {
        emit(fx, i % 2 ? sprites.dotWhite : sprites.dotCyan, HERO.x, HERO.y, fx.rng() * Math.PI * 2, 1 + fx.rng() * 6, 26 + fx.rng() * 16, 1.3);
      }
    }
  }

  if (hits > 0) {
    const size = visual.shake * (1 + Math.min(1, hits / 10) * 0.4) * (kills >= BIG_SWING_KILLS ? BIG_SWING_SHAKE : 1);
    fx.shake = Math.min(MAX_SHAKE, Math.max(fx.shake, size));
  }
  if (kills >= BIG_SWING_KILLS && fx.wallTicks - fx.lastHitStopAt >= HIT_STOP_GAP_TICKS) {
    fx.hitStop = HIT_STOP_TICKS;
    fx.lastHitStopAt = fx.wallTicks;
  }
}

function startFinale(fx, x, y) {
  const { finale, rng } = fx;
  finale.age = 0;
  finale.x = x;
  finale.y = y;
  fx.shake = MAX_SHAKE;
  for (let crack = 0; crack < CRACKS; crack += 1) {
    const angle = ((crack + rng() * 0.7) / CRACKS) * Math.PI * 2;
    let distance = 14;
    for (let point = 0; point < CRACK_POINTS; point += 1) {
      const bent = angle + (rng() - 0.5) * 0.4;
      const at = (crack * CRACK_POINTS + point) * 2;
      finale.cracks[at] = FINALE_CENTER.x + Math.cos(bent) * distance;
      finale.cracks[at + 1] = FINALE_CENTER.y + Math.sin(bent) * distance;
      distance += 22 + rng() * 42;
    }
  }
}

export function shockwaveRadius(finale, index) {
  const progress = (finale.age - index * SHOCKWAVE_GAP_TICKS) / SHOCKWAVE_TICKS;
  if (finale.age < 0 || progress < 0) return 0;
  return SHOCKWAVE_RADIUS * (1 - (1 - Math.min(1, progress)) ** 2);
}

// pace は物の動く速さ（ヒットストップは 0、撃破の直後は 0.3）。揺れと文字は、いつも元の速さで進む
export function updateEffects(fx, run, pace) {
  const { finale, hero, rng } = fx;
  const rimDot = stageSprites(run.stageIndex).dot;
  fx.wallTicks += 1;
  fx.clock += pace;
  fx.shake = fx.shake < 0.1 ? 0 : fx.shake * SHAKE_DECAY;
  fx.hurtTicks = Math.max(0, fx.hurtTicks - 1);
  fx.hurtGlowTicks = Math.max(0, fx.hurtGlowTicks - 1);
  fx.bannerTicks = Math.max(0, fx.bannerTicks - 1);
  fx.popTicks = Math.max(0, fx.popTicks - 1);
  if (fx.defeatAge >= 0) fx.defeatAge += 1;
  if (finale.age >= 0) finale.age += 1;
  if (pace === 0) return;

  for (const swing of fx.swings) swing.age += pace;

  const rest = hero.facing + Math.PI;
  const pull = Math.atan2(Math.sin(rest - hero.tail), Math.cos(rest - hero.tail));
  hero.tailSpeed = (hero.tailSpeed + pull * 0.05 * pace) * (1 - 0.14 * pace);
  hero.tail += hero.tailSpeed * pace;

  const sweep = shockwaveRadius(finale, 0);
  for (let i = 0; i < ENEMY_CAP; i += 1) {
    const enemy = run.enemies[i];
    const seen = fx.enemyViews[i];
    if (enemy.alive && !seen.alive) {
      seen.age = 0;
      seen.flash = 0;
      seen.hp = enemy.maxHp;
      seen.swept = false;
    }
    seen.alive = enemy.alive;
    if (!enemy.alive) continue;
    seen.age += pace;
    seen.flash = enemy.hp < seen.hp ? HIT_FLASH_TICKS : Math.max(0, seen.flash - pace);
    seen.hp = enemy.hp;
    if (sweep > 0 && !seen.swept) {
      const dx = enemy.x - finale.x;
      const dy = enemy.y - finale.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance > sweep) continue;
      seen.swept = true;
      emitCorpse(fx, enemy.x, enemy.y, dx / distance, dy / distance, 10);
    }
  }

  for (const particle of fx.particles) {
    if (particle.life <= 0) continue;
    particle.life -= pace;
    particle.x += particle.vx * pace;
    particle.y += particle.vy * pace;
    const keep = 1 - (1 - particle.drag) * pace;
    particle.vx *= keep;
    particle.vy *= keep;
  }

  for (const corpse of fx.corpses) {
    if (corpse.life <= 0) continue;
    corpse.life -= pace;
    corpse.x += corpse.vx * pace;
    corpse.y += corpse.vy * pace;
    // 端で倒した敵が画面の外へ消えないように、はね返す
    if (corpse.x < 0 || corpse.x > FIELD.w) corpse.vx = Math.abs(corpse.vx) * (corpse.x < 0 ? 1 : -1);
    if (corpse.y < 0 || corpse.y > FIELD.h) corpse.vy = Math.abs(corpse.vy) * (corpse.y < 0 ? 1 : -1);
    const keep = 1 - (1 - CORPSE_DRAG) * pace;
    corpse.vx *= keep;
    corpse.vy *= keep;
    if (corpse.life <= 0) burst(fx, corpse.x, corpse.y, rimDot, 6 + Math.floor(rng() * 5), 4 + run.blade.visual.particles * 0.2);
    else if (rng() < 0.5 * pace) emit(fx, rimDot, corpse.x, corpse.y, rng() * Math.PI * 2, 0.5, 14, 0.9);
  }

  for (const shard of fx.shards) {
    if (!shard.active) continue;
    shard.age += pace;
    shard.spin += 0.28 * pace;
    if (shard.age < SHARD_SCATTER_TICKS) {
      shard.x += shard.vx * pace;
      shard.y += shard.vy * pace;
      if (shard.x < 0 || shard.x > FIELD.w) shard.vx = Math.abs(shard.vx) * (shard.x < 0 ? 1 : -1);
      shard.vx *= 1 - 0.13 * pace;
      shard.vy *= 1 - 0.13 * pace;
      shard.fromX = shard.x;
      shard.fromY = shard.y;
      shard.bendX = shard.x + (shard.x < fx.shardTarget.x ? -70 : 70);
      shard.bendY = shard.y + 30;
      continue;
    }
    const progress = Math.min(1, (shard.age - SHARD_SCATTER_TICKS) / SHARD_FLIGHT_TICKS);
    const t = progress * progress;
    const u = 1 - t;
    shard.x = u * u * shard.fromX + 2 * u * t * shard.bendX + t * t * fx.shardTarget.x;
    shard.y = u * u * shard.fromY + 2 * u * t * shard.bendY + t * t * fx.shardTarget.y;
    if (rng() < 0.4 * pace) emit(fx, sprites.dotGold, shard.x, shard.y, 0, 0, 10, 0.6);
    if (progress === 1) {
      shard.active = false;
      fx.shardsInFlight -= shard.value;
      fx.popTicks = POP_TICKS;
    }
  }
}

const CELEBRATE_SPARKS = 48;
const CELEBRATE_SPEED = 9;
const CELEBRATE_TICKS = 30;
const CELEBRATE_SHAKE = 4;

// 強化を買った瞬間の光の粒と揺れ
export function celebrate(fx, x, y) {
  for (let i = 0; i < CELEBRATE_SPARKS; i += 1) {
    emit(fx, i % 2 ? sprites.sparkGold : sprites.sparkCyan, x, y, (i / CELEBRATE_SPARKS) * Math.PI * 2,
      CELEBRATE_SPEED * (0.5 + fx.rng()), CELEBRATE_TICKS * (0.6 + fx.rng() * 0.4), 1.3, true);
  }
  emit(fx, sprites.flash, x, y, 0, 0, CELEBRATE_TICKS / 2, 2);
  fx.shake = Math.max(fx.shake, CELEBRATE_SHAKE);
}
