import { HERO, TICKS_PER_SECOND } from '../sim/data.js';
import {
  BURST_TICKS, CHAIN_HIT_TICKS, CHARGE_BLOW_IMPACT_TICK, CHARGE_BLOW_TICKS, LIGHTNING_TICKS, STOMP_TICKS, WAVE_TICKS,
  drawBurst, drawChainHit, drawChargeBlow, drawChargeGlow, drawGoldAura, drawLastStand, drawLightning, drawStomp, drawWave,
} from './draw/skills.js';
import { placeAt } from './draw/base.js';
import {
  HANE_SPARK_TICKS, SHELL_TICKS, STAR_IMPACT_TICK, STAR_TICKS, drawHaneBall, drawHaneSpark, drawShellBreak, drawStar,
} from './draw/skills2.js';
import {
  BIND_TICKS, BOOM_TICKS, BOULDER_TICKS, FIRE_BLAST_TICKS, FIRE_JUMP_TICKS, FREEZE_TICKS, ICE_SHARD_TICKS, LIFE_ORB_TICKS,
  REVIVE_TICKS, VORTEX_TICKS, drawBind, drawBoom, drawBoulder, drawBoulderBreak, drawFireBlast, drawFireJump, drawFlame,
  drawFreeze, drawIce, drawIceShard, drawLifeOrb, drawOrbs, drawRevive, drawVortex, drawWraps,
} from './draw/skills3.js';

export const BURST_COLOR = '#ff5fc4';
const STORM_RADIUS = 90;
const STORM_END_TICKS = TICKS_PER_SECOND / 2;
const STORM_TINT = '#ff9f3a';
const STORM_TINT_ALPHA = 0.16;
const GOLD_AURA_CAP = 16;
const FLYING_CAP = 24;
// カメラが引いても小さくなりすぎないための、画面上の半径の下限
const MIN_STAR_R = 24;
const MIN_HANE_R = 7;
const MIN_SHELL_R = 18;
const MIN_SPARK_SCALE = 0.7;
const MIN_BLAST_R = 26;
const MIN_ROCK_R = 14;
const ICE_CAP = 40;
const FLAME_CAP = 24;
const STATE_SIZE = 30;

// (x, y) を中心に k 倍して、原点に描く
function zoomAt(ctx, x, y, k, draw) {
  ctx.translate(x, y);
  ctx.scale(k, k);
  draw();
  ctx.scale(1 / k, 1 / k);
  ctx.translate(-x, -y);
}

const floored = (item, min, s) => ({ x: item.x, y: item.y, age: item.age, r: Math.max(item.r, min / s) });
const floorScale = (r, min, s) => Math.max(1, min / (r * s));

// 上限を超えた分は古いものから上書きする
const KINDS = {
  stomp: { cap: 2, ticks: STOMP_TICKS, draw: drawStomp },
  chargeBlow: { cap: 2, ticks: CHARGE_BLOW_TICKS, draw: drawChargeBlow },
  burst: { cap: 6, ticks: BURST_TICKS, draw: drawBurst },
  wave: { cap: 3, ticks: WAVE_TICKS, draw: drawWave },
  chain: { cap: 6, ticks: CHAIN_HIT_TICKS, draw: drawChainHit },
  lightning: { cap: 4, ticks: LIGHTNING_TICKS, draw: drawLightning },
  shellBreak: {
    cap: 4,
    ticks: SHELL_TICKS,
    draw: (ctx, item, s) => zoomAt(ctx, item.x, item.y, floorScale(item.r, MIN_SHELL_R, s),
      () => drawShellBreak(ctx, { x: 0, y: 0, r: item.r, age: item.age, stage: item.stage })),
  },
  star: {
    cap: 12,
    ticks: STAR_TICKS - STAR_IMPACT_TICK,
    draw: (ctx, item, s) => zoomAt(ctx, item.x, item.y, floorScale(item.r, MIN_STAR_R, s),
      () => drawStar(ctx, { x: 0, y: 0, r: item.r, age: STAR_IMPACT_TICK + item.age })),
  },
  haneHit: {
    cap: 12,
    ticks: HANE_SPARK_TICKS,
    draw: (ctx, item, s) => zoomAt(ctx, item.x, item.y, Math.max(1, MIN_SPARK_SCALE / s),
      () => drawHaneSpark(ctx, { x: 0, y: 0, age: item.age })),
  },
  waveBack: { cap: 2, ticks: WAVE_TICKS, draw: (ctx, item) => drawWave(ctx, { ...item, age: WAVE_TICKS - item.age }) },
  vortex: { cap: 2, ticks: VORTEX_TICKS, draw: drawVortex },
  freeze: { cap: 2, ticks: FREEZE_TICKS, draw: drawFreeze },
  bind: { cap: 3, ticks: BIND_TICKS, draw: drawBind },
  lifeOrb: { cap: 4, ticks: LIFE_ORB_TICKS, draw: drawLifeOrb },
  boulder: { cap: 4, ticks: BOULDER_TICKS, draw: drawBoulderBreak },
  iceShard: { cap: 8, ticks: ICE_SHARD_TICKS, draw: (ctx, item, s) => drawIceShard(ctx, floored(item, MIN_BLAST_R, s)) },
  burn: { cap: 8, ticks: FIRE_JUMP_TICKS, draw: drawFireJump },
  burnBlast: { cap: 8, ticks: FIRE_BLAST_TICKS, draw: (ctx, item, s) => drawFireBlast(ctx, floored(item, MIN_BLAST_R, s)) },
  boom: { cap: 2, ticks: BOOM_TICKS, draw: drawBoom },
  revive: { cap: 1, ticks: REVIVE_TICKS, draw: drawRevive },
};
export const SKILL_TYPES = Object.keys(KINDS);
// 地面に寝かせる輪は、モンスターの下に描く
const GROUND = ['stomp', 'vortex', 'freeze'];
const AIR = Object.keys(KINDS).filter((type) => !GROUND.includes(type));

export function createSkillState() {
  return {
    lists: Object.fromEntries(Object.entries(KINDS).map(([type, { cap }]) => [type, { items: Array(cap).fill(null), next: 0 }])),
    stormLength: 0,
    seed: 0,
    rageAge: Infinity,
  };
}

export function addSkill(skills, event, look) {
  const list = skills.lists[event.type];
  if (!list) return;
  const item = { ...event, age: 0 };
  if (event.type === 'burst') Object.assign(item, { rim: BURST_COLOR, shards: event.shards.map(({ x, y }) => ({ x, y })) });
  if (event.type === 'lightning') Object.assign(item, { seed: (skills.seed += 1), points: event.points.map(({ x, y }) => ({ x, y })) });
  if (event.type === 'chain') Object.assign(item, { from: { ...event.from }, to: { ...event.to } });
  if (look) item.look = look;
  list.items[list.next] = item;
  list.next = (list.next + 1) % list.items.length;
}

// 毎 tick 通るので、配列を作らずに動かす
function scrollItem(item, scroll) {
  if (item.y !== undefined) item.y += scroll;
  if (item.shards) for (const point of item.shards) point.y += scroll;
  if (item.points) for (const point of item.points) point.y += scroll;
  if (item.from) item.from.y += scroll;
  if (item.to) item.to.y += scroll;
}

// 返り値は、この回にためた一撃が着弾したか
export function updateSkills(skills, run, pace, scroll) {
  const left = run.lastStandTicks ?? 0;
  skills.stormLength = left > 0 ? Math.max(skills.stormLength, left) : 0;
  let landed = false;
  skills.rageAge += pace;
  for (const type in KINDS) {
    const { items } = skills.lists[type];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item) continue;
      const before = item.age;
      item.age += pace;
      if (type === 'chargeBlow' && before < CHARGE_BLOW_IMPACT_TICK && item.age >= CHARGE_BLOW_IMPACT_TICK) landed = true;
      if (item.age >= (item.ticks ?? KINDS[type].ticks)) items[i] = null;
      else if (scroll) scrollItem(item, scroll);
    }
  }
  return landed;
}

function drawKinds(ctx, base, skills, types, s) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  placeAt(ctx, base, 0, 0);
  for (const type of types) {
    const { items, next } = skills.lists[type];
    // 古いものから描いて、新しいものを上に重ねる
    for (let i = 0; i < items.length; i += 1) {
      const item = items[(next + i) % items.length];
      if (item) KINDS[type].draw(ctx, item, s);
    }
  }
  ctx.globalAlpha = 1;
}

export const drawGroundSkills = (ctx, base, fx, s) => drawKinds(ctx, base, fx.skills, GROUND, s);

export const drawAirSkills = (ctx, base, fx, s) => drawKinds(ctx, base, fx.skills, AIR, s);

// 凍った敵の氷、燃えている敵の火、大物に巻いた鎖。敵の数だけ重ならないように数を抑える
// liftOf を渡すと、上へずらして描いたボスに合わせて、ボスの状態だけを描く。渡さなければボスのほかを描く
export function drawStates(ctx, base, fx, run, boost, liftOf = null) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  placeAt(ctx, base, 0, 0);
  let ice = 0;
  let flames = 0;
  const { clock } = fx;
  const most = run.stats?.['burn.stack'] ?? 1;
  for (let i = 0; i < run.enemies.length; i += 1) {
    const enemy = run.enemies[i];
    if (!enemy.alive || fx.enemyViews[i].swept || (enemy.kind === 'boss') !== (liftOf !== null)) continue;
    if (liftOf) placeAt(ctx, base, 0, -liftOf(enemy));
    const big = enemy.kind !== 'monster';
    const size = big ? enemy.r * 2.6 : STATE_SIZE * boost;
    if (enemy.wraps > 0) drawWraps(ctx, { x: enemy.x, y: enemy.y, r: enemy.r, wraps: enemy.wraps, clock });
    if (enemy.burn > 0 && (big || flames < FLAME_CAP)) {
      if (!big) flames += 1;
      drawFlame(ctx, enemy.x, enemy.y, big ? enemy.r * 1.1 : size * 0.8, clock, big ? enemy.burn / most : 0);
    }
    if (enemy.frozen > 0 && (big || ice < ICE_CAP)) {
      if (!big) ice += 1;
      drawIce(ctx, enemy.x, enemy.y, size);
    }
  }
}

// 落ちている途中の星、はね玉、転がる岩
export function drawFlying(ctx, base, run, s) {
  const { stars = [], hane = [], boulders = [] } = run;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  placeAt(ctx, base, 0, 0);
  for (const { x, y, r, turn } of boulders) drawBoulder(ctx, { x, y, r: Math.max(r, MIN_ROCK_R / s), turn });
  for (let i = 0; i < Math.min(FLYING_CAP, stars.length); i += 1) {
    const { tx, ty, r, ticks, total } = stars[i];
    const age = Math.min(1, ticks / total) * (STAR_IMPACT_TICK - 0.01);
    zoomAt(ctx, tx, ty, floorScale(r, MIN_STAR_R, s), () => drawStar(ctx, { x: 0, y: 0, r, age }));
  }
  for (let i = 0; i < Math.min(FLYING_CAP, hane.length); i += 1) {
    const { x, y, r, vx, vy } = hane[i];
    zoomAt(ctx, x, y, floorScale(r, MIN_HANE_R, s), () => drawHaneBall(ctx, { x: 0, y: 0, r, vx, vy }));
  }
  ctx.globalAlpha = 1;
}

const stormAge = (skills, run) => skills.stormLength - run.lastStandTicks;

export function drawStormTint(ctx, canvas, fx, run) {
  const left = run.lastStandTicks ?? 0;
  if (left <= 0) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalAlpha = STORM_TINT_ALPHA * Math.min(1, left / STORM_END_TICKS);
  ctx.fillStyle = STORM_TINT;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalAlpha = 1;
}

export function drawHeroSkills(ctx, base, fx, run) {
  if (fx.defeatAge >= 0) return;
  placeAt(ctx, base, 0, 0);
  const { hero, weapon, angle, charge = 0, lastStandTicks = 0, orbs = [] } = run;
  if (orbs.length > 0) drawOrbs(ctx, { x: hero.x, y: hero.y, count: orbs.length, clock: fx.clock });
  if (charge > 0) {
    drawChargeGlow(ctx, {
      x: hero.x + Math.cos(angle) * weapon.reach, y: hero.y + Math.sin(angle) * weapon.reach,
      r: weapon.ballRadius, ratio: charge, clock: fx.clock,
    });
  }
  if (lastStandTicks > 0) {
    drawLastStand(ctx, {
      x: HERO.x, y: HERO.y, r: STORM_RADIUS, age: stormAge(fx.skills, run), duration: fx.skills.stormLength, fadeOut: STORM_END_TICKS,
    });
  }
  ctx.globalAlpha = 1;
}

// モンスターより先に描く。多いと画面が金色で埋まるので、数を抑える
export function drawGoldAuras(ctx, base, fx, run) {
  let count = 0;
  placeAt(ctx, base, 0, 0);
  for (let i = run.enemies.length - 1; i >= 0 && count < GOLD_AURA_CAP; i -= 1) {
    const enemy = run.enemies[i];
    if (!enemy.alive || !enemy.gold || fx.enemyViews[i].swept || enemy.y < 0) continue;
    count += 1;
    drawGoldAura(ctx, { x: enemy.x, y: enemy.y, r: enemy.r, clock: fx.clock });
  }
  ctx.globalAlpha = 1;
}
