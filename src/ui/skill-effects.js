import { HERO, TICKS_PER_SECOND } from '../sim/data.js';
import {
  BURST_TICKS, CHAIN_HIT_TICKS, CHARGE_BLOW_IMPACT_TICK, CHARGE_BLOW_TICKS, LIGHTNING_TICKS, STOMP_TICKS, WAVE_TICKS,
  drawBurst, drawChainHit, drawChargeBlow, drawChargeGlow, drawGoldAura, drawLastStand, drawLightning, drawStomp, drawWave,
} from './draw/skills.js';
import { placeAt } from './draw/base.js';

export const BURST_COLOR = '#ff5fc4';
const STORM_RADIUS = 90;
const STORM_END_TICKS = TICKS_PER_SECOND / 2;
const STORM_TINT = '#ff9f3a';
const STORM_TINT_ALPHA = 0.16;
const GOLD_AURA_CAP = 16;

// 上限を超えた分は古いものから上書きする
const KINDS = {
  stomp: { cap: 2, ticks: STOMP_TICKS, draw: drawStomp },
  chargeBlow: { cap: 2, ticks: CHARGE_BLOW_TICKS, draw: drawChargeBlow },
  burst: { cap: 6, ticks: BURST_TICKS, draw: drawBurst },
  wave: { cap: 3, ticks: WAVE_TICKS, draw: drawWave },
  chain: { cap: 6, ticks: CHAIN_HIT_TICKS, draw: drawChainHit },
  lightning: { cap: 4, ticks: LIGHTNING_TICKS, draw: drawLightning },
};
// 地面に寝かせる輪は、モンスターの下に描く
const GROUND = ['stomp'];
const AIR = Object.keys(KINDS).filter((type) => !GROUND.includes(type));

export function createSkillState() {
  return {
    lists: Object.fromEntries(Object.entries(KINDS).map(([type, { cap }]) => [type, { items: Array(cap).fill(null), next: 0 }])),
    stormLength: 0,
    seed: 0,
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
  for (const type in KINDS) {
    const { items } = skills.lists[type];
    for (let i = 0; i < items.length; i += 1) {
      const item = items[i];
      if (!item) continue;
      const before = item.age;
      item.age += pace;
      if (type === 'chargeBlow' && before < CHARGE_BLOW_IMPACT_TICK && item.age >= CHARGE_BLOW_IMPACT_TICK) landed = true;
      if (item.age >= KINDS[type].ticks) items[i] = null;
      else if (scroll) scrollItem(item, scroll);
    }
  }
  return landed;
}

function drawKinds(ctx, base, skills, types) {
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  placeAt(ctx, base, 0, 0);
  for (const type of types) {
    const { items, next } = skills.lists[type];
    // 古いものから描いて、新しいものを上に重ねる
    for (let i = 0; i < items.length; i += 1) {
      const item = items[(next + i) % items.length];
      if (item) KINDS[type].draw(ctx, item);
    }
  }
  ctx.globalAlpha = 1;
}

export const drawGroundSkills = (ctx, base, fx) => drawKinds(ctx, base, fx.skills, GROUND);

export const drawAirSkills = (ctx, base, fx) => drawKinds(ctx, base, fx.skills, AIR);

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
  const { hero, weapon, angle, charge = 0, lastStandTicks = 0 } = run;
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
