import { ENEMY_CAP, FIELD, HERO, TICKS_PER_SECOND } from '../sim/data.js';
import { createRng } from '../sim/rng.js';
import { scaleOf, toScreen, viewBounds } from './draw/camera.js';
import { NUMBER_RISE, NUMBER_TICKS } from './draw/numbers.js';
import { addSkill, createSkillState, updateSkills } from './skill-effects.js';
import { sprites, stageSprites } from './sprites.js';

export const HURT_TICKS = 6;
export const HIT_FLASH_TICKS = 5;
export const BANNER_TICKS = TICKS_PER_SECOND;
export const DEFEAT_TICKS = TICKS_PER_SECOND / 2;
export const WHITEOUT_TICKS = 16;
export const SHOCKWAVES = 3;
export const SHOCKWAVE_GAP_TICKS = 9;
export const SHOCKWAVE_TICKS = 40;
export const SHOCKWAVE_RADIUS = 620;
export const POP_TICKS = 10;
export const BREAK_TICKS = Math.round(0.7 * TICKS_PER_SECOND);
export const CRACKS = 11;
export const CRACK_POINTS = 6;
// 初めて当たってからこの間に倒したら「一撃！」を出す。同じ強さのボスは 7 秒より長くかかる
const BLOW_TICKS = 18;
export const FINALE_CENTER = { x: FIELD.w / 2, y: 250 };
// 一掃の段：直近 1 秒に倒した数がこれ以上で 1・2・3 段目
export const SWEEP_TIERS = [10, 21, 33];
export const TIER_BURST_TICKS = 40;
const BOSS_CRACKS_AT = [0.75, 0.5, 0.25];
export const crackStage = (rest) => BOSS_CRACKS_AT.filter((at) => rest <= at).length;

const PARTICLE_CAP = 1200;
const SHARD_CAP = 80;
// 当たるたびに飛ばすと画面がかけらで埋まるので、間隔と同時の数を抑える
const SHARD_GAP_TICKS = 4;
const SHARD_LIVE = 30;
const SHARDS_PER_KILL = 2;
const WALL_SHARD_PIECES = 12;
// HUD の数字が 1 tick で差を詰める割合
const COUNT_EASE = 0.12;

const MAX_SHAKE = 8;
const SHAKE_DECAY = 0.86;
const BITE_SHAKE = 2;
const CHARGE_STOP_TICKS = 5;
// 揺れは威力の段の割合で伸ばし、威力が最大の頃に上限へ届かせる
const BALL_SHAKE = [1.5, 4.5];
const SWEEP_SHAKE = [2.4, MAX_SHAKE];
const CRACK_SHAKE = 6;
const CRACK_STOP_TICKS = 6;
const CRACK_PIECES = 40;
const TIER_STOP_TICKS = 3;
const TIER_FADE_IN = 0.07;
const TIER_FADE_OUT = 0.025;
const WALL_HIT_STOP_TICKS = 4;
const BALL_FX_PER_TICK = 2;
// 密な群れに当て続けると、閃光が重なって画面の一部が白くつぶれる
const BALL_FLASH_GAP_TICKS = 5;
const SHATTERS_PER_TICK = 10;
const CHAIN_SPARKS = 3;
const MAX_SPARKS_PER_HIT = 9;
// 短い間にまとめて倒したら大きく揺らして一瞬止める
const BIG_SWEEP_KILLS = 5;
const KILL_MEMORY = 0.8;
const HIT_STOP_TICKS = 2;
// 最大の速さではまとめて倒し続けるので、止まり続けて遅くならないように間をあける
const HIT_STOP_GAP_TICKS = 20;
// 赤い光は 1 秒に 2 回まで。ボスの白い閃光 1 回と合わせて、全画面の光を 1 秒 3 回以内にする
const HURT_GLOW_GAP_TICKS = TICKS_PER_SECOND / 2;

const SPARKS_PER_TICK = 24;
const FLASHES_PER_TICK = 1;
const CRIT_FLASHES_PER_TICK = 1;
const CRIT_SPARKS = 2;
const CRIT_EXTRA_SPARKS = 5;
const CRIT_FLASH_SIZE = 1.15;
// 当たりが続くので、火花がこれより大きいと重なって白くつぶれる
const SPARK_MAX_SIZE = 0.9;
const SPARK_SPREAD = 0.9;
// 閃光がこれより大きいと、重なって群れが見えなくなる
const FLASH_MAX_SIZE = 0.75;
const HEAL_GAP_TICKS = 12;
const HEAL_DOTS = 6;
const SHARD_SCATTER_TICKS = 18;
const SHARD_FLIGHT_TICKS = 28;
const BOSS_SHARD_PIECES = 30;

const NUMBER_CAP = 12;
// この間の当たりを 1 つの数字にまとめる
const NUMBER_GAP_TICKS = 16;
const MAX_HIT_PARTICLES = 20;
// 数字 1 つが占める幅と高さ（画面の論理 px）
const NUMBER_WIDTH = 130;
const NUMBER_ROW = 38;
const NUMBER_TOP = 70;

const pool = (length, make) => Array.from({ length }, make);

export function createEffects(seed, shardTarget, { calm = false, powerRatio = 0 } = {}) {
  return {
    calm,
    powerRatio,
    killRing: new Uint16Array(TICKS_PER_SECOND),
    killAt: 0,
    killSum: 0,
    tier: 0,
    tierReached: 0,
    tierGlow: SWEEP_TIERS.map(() => 0),
    tierBurst: { tier: 0, age: -1 },
    skills: createSkillState(),
    bossCracks: 0,
    rng: createRng(seed ^ 0x5bd1e995),
    clock: 0,
    wallTicks: 0,
    particles: pool(PARTICLE_CAP, () => ({
      sprite: null, additive: true, streak: false, ground: true, x: 0, y: 0, vx: 0, vy: 0, drag: 1, life: 0, maxLife: 1, size: 1,
    })),
    nextParticle: 0,
    shards: pool(SHARD_CAP, () => ({
      active: false, age: 0, x: 0, y: 0, vx: 0, vy: 0, fromX: 0, fromY: 0, bendX: 0, bendY: 0, spin: 0,
    })),
    nextShard: 0,
    shardTarget,
    numbers: pool(NUMBER_CAP, () => ({ life: 0, x: 0, y: 0, value: 0 })),
    nextNumber: 0,
    dropSum: 0,
    peak: { x: 0, y: 0, drop: 0 },
    rateRing: new Float64Array(TICKS_PER_SECOND),
    rateAt: 0,
    rate: 0,
    seenShards: 0,
    shardsLive: 0,
    pendingGain: 0,
    lastShardAt: -Infinity,
    lastBallFlashAt: -Infinity,
    shownShards: 0,
    walked: 0,
    popTicks: 0,
    breakAge: -1,
    breakY: 0,
    enemyViews: pool(ENEMY_CAP, () => ({ alive: false, hp: 0, flash: 0, swept: false, born: -Infinity })),
    recentKills: 0,
    lastHealAt: -Infinity,
    shake: 0,
    hitStop: 0,
    lastHitStopAt: -Infinity,
    hurtTicks: 0,
    hurtGlowTicks: 0,
    lastHurtGlowAt: -Infinity,
    bannerTicks: 0,
    defeatAge: -1,
    bossHitAt: -1,
    finale: { age: -1, blow: false, x: 0, y: 0, cracks: new Float32Array(CRACKS * CRACK_POINTS * 2) },
  };
}

function emit(fx, sprite, x, y, angle, speed, life, size, streak = false, additive = true) {
  const particle = fx.particles[fx.nextParticle];
  fx.nextParticle = (fx.nextParticle + 1) % PARTICLE_CAP;
  particle.sprite = sprite;
  particle.additive = additive;
  particle.streak = streak;
  particle.ground = true;
  particle.x = x;
  particle.y = y;
  particle.vx = Math.cos(angle) * speed;
  particle.vy = Math.sin(angle) * speed;
  particle.drag = 0.9;
  particle.life = life;
  particle.maxLife = life;
  particle.size = size;
  return particle;
}

function emitShards(fx, x, y, pieces, screenSpeed, s) {
  const speed = screenSpeed / s;
  for (let i = 0; i < pieces; i += 1) {
    const shard = fx.shards[fx.nextShard];
    fx.nextShard = (fx.nextShard + 1) % SHARD_CAP;
    if (!shard.active) fx.shardsLive += 1;
    const angle = fx.rng() * Math.PI * 2;
    const push = speed * (0.4 + fx.rng() * 0.6);
    shard.active = true;
    shard.age = 0;
    shard.x = x;
    shard.y = y;
    shard.vx = Math.cos(angle) * push;
    shard.vy = Math.sin(angle) * push;
    shard.spin = fx.rng() * Math.PI * 2;
  }
}

// 体の色の破片と、縁の色の光に砕ける。dx・dy は壊した向き
function shatter(fx, x, y, art, count, speed, dx = 0, dy = 0, spread = 0) {
  for (let i = 0; i < count; i += 1) {
    const chunk = i % 2 === 0;
    const particle = emit(fx, chunk ? art.chunk : art.rim, x + (fx.rng() - 0.5) * spread, y + (fx.rng() - 0.5) * spread * 0.6,
      fx.rng() * Math.PI * 2, speed * (0.3 + fx.rng()), 18 + fx.rng() * 14, (chunk ? 0.9 : 0.6) + fx.rng() * 0.6, false, !chunk);
    particle.vx += dx * speed * 0.7;
    particle.vy += dy * speed * 0.7;
  }
}

function emitHit(fx, event, sparks, visual, flash, art) {
  const particles = Math.min(MAX_HIT_PARTICLES, visual.particles);
  const { x, y, dx, dy, crit, ball } = event;
  // 鉄球は角度が増える向きに回る
  const way = Math.atan2(dy, dx) + Math.PI / 2 - 0.5;
  const base = ball ? sparks + 3 : Math.min(CHAIN_SPARKS, sparks);
  const count = Math.min(MAX_SPARKS_PER_HIT, crit ? base * CRIT_SPARKS + CRIT_EXTRA_SPARKS : base);
  for (let i = 0; i < count; i += 1) {
    const gold = crit || (ball && i % 3 === 2);
    emit(fx, gold ? sprites.sparkGold : sprites.sparkCyan, x, y, way + (fx.rng() - 0.5) * SPARK_SPREAD * (crit || ball ? 2.4 : 1),
      (3 + fx.rng() * (4 + particles * 0.35)) * (ball ? 1.4 : 1), 9 + fx.rng() * 9,
      Math.min(SPARK_MAX_SIZE, 0.55 + particles * 0.03) * (ball ? 1.35 : 0.8), true);
  }
  if (ball) shatter(fx, x, y, art, 2, 4, dx, dy);
  if (!flash) return;
  const size = crit ? CRIT_FLASH_SIZE : Math.min(FLASH_MAX_SIZE, 0.36 + particles * 0.035) * (ball ? 1.2 : 0.7);
  emit(fx, sprites.flash, x, y, 0, 0, crit || ball ? 8 : 5, size);
}

function healGlow(fx) {
  if (fx.wallTicks - fx.lastHealAt < HEAL_GAP_TICKS) return;
  fx.lastHealAt = fx.wallTicks;
  for (let i = 0; i < HEAL_DOTS; i += 1) {
    const angle = fx.rng() * Math.PI * 2;
    emit(fx, sprites.dotHeal, HERO.x + Math.cos(angle) * HERO.r, HERO.y + Math.sin(angle) * HERO.r,
      -Math.PI / 2, 0.6 + fx.rng(), 18 + fx.rng() * 10, 0.8).ground = false;
  }
}

function stop(fx, ticks) {
  if (!fx.calm) fx.hitStop = Math.max(fx.hitStop, ticks);
}

function countSweep(fx, kills) {
  fx.killSum += kills - fx.killRing[fx.killAt];
  fx.killRing[fx.killAt] = kills;
  fx.killAt = (fx.killAt + 1) % fx.killRing.length;
  fx.tier = SWEEP_TIERS.filter((count) => fx.killSum >= count).length;
  if (fx.tier <= fx.tierReached) return;
  fx.tierReached = fx.tier;
  fx.tierBurst.tier = fx.tier;
  fx.tierBurst.age = 0;
  fx.shake = Math.max(fx.shake, SWEEP_SHAKE[0] + (SWEEP_SHAKE[1] - SWEEP_SHAKE[0]) * fx.powerRatio);
  stop(fx, TIER_STOP_TICKS);
}

function crackBoss(fx, run, art) {
  const { boss } = run;
  if (!boss?.alive) return;
  const stage = crackStage(boss.hp / boss.maxHp);
  if (stage <= fx.bossCracks) return;
  fx.bossCracks = stage;
  shatter(fx, boss.x, boss.y, art, CRACK_PIECES, 7, 0, 0, boss.r * 2);
  emit(fx, sprites.flash, boss.x, boss.y, 0, 0, 12, 1.6);
  fx.shake = Math.max(fx.shake, CRACK_SHAKE);
  stop(fx, CRACK_STOP_TICKS);
}

export function playEvents(fx, run, events, look) {
  const { visual } = run.weapon;
  const art = stageSprites[run.stage.monsterIndex];
  const s = scaleOf(run);
  let hits = 0;
  let kills = 0;
  let balls = 0;
  let flashes = 0;
  let critFlashes = 0;
  let shattered = 0;
  let gainedAt = null;
  for (const event of events) {
    if (event.type !== 'hit') continue;
    hits += 1;
    if (event.killed) kills += 1;
  }
  const sparks = Math.min(visual.particles, Math.ceil(SPARKS_PER_TICK / Math.max(1, hits)));

  for (const event of events) {
    if (event.type === 'hit') {
      const { x, y, dx, dy } = event;
      countDrop(fx, event);
      if (event.kind === 'boss' && fx.bossHitAt < 0) fx.bossHitAt = fx.wallTicks;
      if (event.gained > 0) {
        fx.pendingGain += event.gained;
        gainedAt = event;
      }
      if (event.ball) {
        balls += 1;
        if (balls <= BALL_FX_PER_TICK) {
          const flash = fx.wallTicks - fx.lastBallFlashAt >= BALL_FLASH_GAP_TICKS;
          if (flash) fx.lastBallFlashAt = fx.wallTicks;
          emitHit(fx, event, sparks, visual, flash, art);
        }
      } else {
        const flash = event.crit ? critFlashes++ < CRIT_FLASHES_PER_TICK : flashes++ < FLASHES_PER_TICK;
        if (flash || !event.crit) emitHit(fx, event, sparks, visual, flash, art);
      }
      if (!event.killed || event.kind === 'wall') continue;
      if (event.kind === 'boss') {
        startFinale(fx, x, y);
        shatter(fx, x, y, art, 110, 11, 0, 0, 40);
        emitShards(fx, x, y, BOSS_SHARD_PIECES, 13, s);
      } else {
        if (shattered++ < SHATTERS_PER_TICK) shatter(fx, x, y, art, 9, 3.5, dx, dy);
        emitShards(fx, x, y, Math.max(0, Math.min(SHARDS_PER_KILL, SHARD_LIVE - fx.shardsLive)), 5, s);
      }
    } else if (event.type === 'wall') {
      fx.breakAge = 0;
      fx.breakY = event.y;
      fx.shake = MAX_SHAKE;
      stop(fx, WALL_HIT_STOP_TICKS);
      shatter(fx, event.x, event.y, art, 90, 9, 0, -0.4, event.r * 2);
      emit(fx, sprites.flash, event.x, event.y, 0, 0, 12, 2.4);
      emitShards(fx, event.x, event.y, WALL_SHARD_PIECES, 8, s);
    } else if (event.type === 'rage') {
      fx.skills.rageAge = 0;
    } else if (event.type in fx.skills.lists) {
      addSkill(fx.skills, event.r ? { ...event, r: Math.min(event.r, 700 / s), stage: run.stage.monsterIndex } : event, event.type === 'chargeBlow' ? look : undefined);
    } else if (event.type === 'heal') {
      healGlow(fx);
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

  const unit = Math.max(run.stage.purse ? 0 : 1, run.stage.shardsPerKill * run.stage.shardCut * 0.5);
  if (gainedAt && fx.pendingGain >= unit && fx.shardsLive < SHARD_LIVE && fx.wallTicks - fx.lastShardAt >= SHARD_GAP_TICKS) {
    emitShards(fx, gainedAt.x, gainedAt.y, 1, 4, s);
    fx.pendingGain %= unit;
    fx.lastShardAt = fx.wallTicks;
  }

  fx.recentKills += kills;
  const big = fx.recentKills >= BIG_SWEEP_KILLS;
  if (balls > 0 || (big && kills > 0)) {
    const [low, high] = big ? SWEEP_SHAKE : BALL_SHAKE;
    fx.shake = Math.max(fx.shake, low + (high - low) * fx.powerRatio);
  }
  if (big && kills > 0 && fx.wallTicks - fx.lastHitStopAt >= HIT_STOP_GAP_TICKS) {
    stop(fx, HIT_STOP_TICKS);
    fx.lastHitStopAt = fx.wallTicks;
  }

  countSweep(fx, kills);
  crackBoss(fx, run, art);
  showNumber(fx, run, s);
}

// 組み合ったボスの顔に数字が重ならないように、ここより上に出す
const BOSS_FACE = 84;
const BOSS_CLOSE = 110;
function numberFloor(run, s) {
  const { boss } = run;
  const lowest = FIELD.h - 60;
  if (!boss?.alive || HERO.y - boss.y > BOSS_CLOSE) return lowest;
  return Math.max(NUMBER_TOP + NUMBER_ROW * 3, toScreen(s, boss.x, boss.y).y - BOSS_FACE);
}

function showNumber(fx, run, s) {
  if (fx.wallTicks % NUMBER_GAP_TICKS !== 0) return;
  const value = fx.dropSum;
  fx.dropSum = 0;
  fx.peak.drop = 0;
  if (value < 1) return;
  const number = fx.numbers[fx.nextNumber];
  fx.nextNumber = (fx.nextNumber + 1) % NUMBER_CAP;
  const at = toScreen(s, fx.peak.x, fx.peak.y);
  number.life = NUMBER_TICKS;
  number.value = value;
  number.x = Math.max(70, Math.min(FIELD.w - 70, at.x));
  const floor = numberFloor(run, s);
  number.y = freeRow(fx.numbers, number, Math.max(NUMBER_TOP, Math.min(floor, at.y - 18)), floor + 20);
}

// 出ている数字と重ならない高さを、元の位置に近い順に探す
function freeRow(numbers, own, y, lowest) {
  for (let step = 0; step <= NUMBER_CAP; step += 1) {
    for (const at of [y - step * NUMBER_ROW, y + step * NUMBER_ROW]) {
      if (at < NUMBER_TOP || at > lowest) continue;
      if (numbers.every((other) => other === own || other.life <= 0
        || Math.abs(other.x - own.x) >= NUMBER_WIDTH || Math.abs(rowOf(other) - at) >= NUMBER_ROW)) return at;
    }
  }
  return y;
}

// 数字は出てから上へ流れるので、今の高さで比べる
const rowOf = (number) => number.y - (NUMBER_TICKS - number.life) * NUMBER_RISE;

function countDrop(fx, { x, y, damage }) {
  fx.dropSum += damage;
  if (damage < fx.peak.drop) return;
  fx.peak.drop = damage;
  fx.peak.x = x;
  fx.peak.y = y;
}

function startFinale(fx, x, y) {
  const { finale, rng } = fx;
  finale.age = 0;
  finale.blow = fx.wallTicks - fx.bossHitAt <= BLOW_TICKS;
  // 出てすぐに倒すと、ボスの名前の帯が「ブレイクスルー！」に重なる
  fx.bannerTicks = 0;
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
  const { finale, rng } = fx;
  const art = stageSprites[run.stage.monsterIndex];
  const s = scaleOf(run);
  const bounds = viewBounds(run);
  fx.wallTicks += 1;
  for (const number of fx.numbers) if (number.life > 0) number.life -= 1;
  // 直近 1 秒に増えたかけら
  const gained = run.shards - fx.seenShards;
  fx.seenShards = run.shards;
  fx.rate = Math.max(0, fx.rate + gained - fx.rateRing[fx.rateAt]);
  fx.rateRing[fx.rateAt] = gained;
  fx.rateAt = (fx.rateAt + 1) % fx.rateRing.length;
  fx.clock += pace;
  fx.shake = fx.shake < 0.1 ? 0 : fx.shake * SHAKE_DECAY;
  fx.hurtTicks = Math.max(0, fx.hurtTicks - 1);
  fx.hurtGlowTicks = Math.max(0, fx.hurtGlowTicks - 1);
  fx.bannerTicks = Math.max(0, fx.bannerTicks - 1);
  fx.popTicks = Math.max(0, fx.popTicks - 1);
  if (fx.breakAge >= 0) fx.breakAge = fx.breakAge + 1 < BREAK_TICKS ? fx.breakAge + 1 : -1;
  if (fx.defeatAge >= 0) fx.defeatAge += 1;
  if (finale.age >= 0) finale.age += 1;
  for (let i = 0; i < SWEEP_TIERS.length; i += 1) {
    const on = !run.ended && fx.tier > i;
    fx.tierGlow[i] = on ? Math.min(1, fx.tierGlow[i] + TIER_FADE_IN) : Math.max(0, fx.tierGlow[i] - TIER_FADE_OUT);
  }
  const burst = fx.tierBurst;
  if (burst.age >= 0) burst.age = burst.age + 1 < TIER_BURST_TICKS ? burst.age + 1 : -1;
  const gap = run.shards - fx.shownShards;
  fx.shownShards += Math.max(gap * COUNT_EASE, Math.min(gap, 0.5));
  // 地面にあるものは、歩いた分だけ下へ流す
  const scroll = run.walked - fx.walked;
  fx.walked = run.walked;
  fx.breakY += scroll;
  if (updateSkills(fx.skills, run, pace, scroll)) {
    fx.shake = MAX_SHAKE;
    stop(fx, CHARGE_STOP_TICKS);
  }
  if (pace === 0) return;

  fx.recentKills *= 1 - (1 - KILL_MEMORY) * pace;

  const sweep = shockwaveRadius(finale, 0);
  for (let i = 0; i < ENEMY_CAP; i += 1) {
    const enemy = run.enemies[i];
    const seen = fx.enemyViews[i];
    if (enemy.alive && (!seen.alive || enemy.hp > seen.hp)) {
      seen.flash = 0;
      seen.hp = enemy.maxHp;
      seen.swept = false;
      seen.born = fx.wallTicks;
    }
    seen.alive = enemy.alive;
    if (!enemy.alive) continue;
    seen.flash = enemy.hp < seen.hp ? HIT_FLASH_TICKS : Math.max(0, seen.flash - pace);
    seen.hp = enemy.hp;
    if (sweep > 0 && !seen.swept) {
      const dx = enemy.x - finale.x;
      const dy = enemy.y - finale.y;
      const distance = Math.hypot(dx, dy) || 1;
      if (distance > sweep) continue;
      seen.swept = true;
      shatter(fx, enemy.x, enemy.y, art, 6, 5, dx / distance, dy / distance);
    }
  }

  for (const particle of fx.particles) {
    if (particle.life <= 0) continue;
    particle.life -= pace;
    particle.x += particle.vx * pace;
    particle.y += particle.vy * pace + (particle.ground ? scroll : 0);
    const keep = 1 - (1 - particle.drag) * pace;
    particle.vx *= keep;
    particle.vy *= keep;
  }

  for (const shard of fx.shards) {
    if (!shard.active) continue;
    shard.age += pace;
    shard.spin += 0.28 * pace;
    if (shard.age < SHARD_SCATTER_TICKS) {
      shard.x += shard.vx * pace;
      shard.y += shard.vy * pace + scroll;
      if (shard.x < bounds.x0 || shard.x > bounds.x0 + bounds.w) shard.vx = Math.abs(shard.vx) * (shard.x < bounds.x0 ? 1 : -1);
      shard.vx *= 1 - 0.13 * pace;
      shard.vy *= 1 - 0.13 * pace;
      shard.fromX = shard.x;
      shard.fromY = shard.y;
      shard.bendX = shard.x + (shard.x < fx.shardTarget.x ? -70 : 70) / s;
      shard.bendY = shard.y + 30 / s;
      continue;
    }
    const progress = Math.min(1, (shard.age - SHARD_SCATTER_TICKS) / SHARD_FLIGHT_TICKS);
    const t = progress * progress;
    const u = 1 - t;
    shard.x = u * u * shard.fromX + 2 * u * t * shard.bendX + t * t * fx.shardTarget.x;
    shard.y = u * u * shard.fromY + 2 * u * t * shard.bendY + t * t * fx.shardTarget.y;
    if (rng() < 0.4 * pace) emit(fx, sprites.dotGold, shard.x, shard.y, 0, 0, 10, 0.6).ground = false;
    if (progress === 1) {
      shard.active = false;
      fx.shardsLive -= 1;
      if (fx.popTicks === 0) fx.popTicks = POP_TICKS;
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
