import {
  TICKS_PER_SECOND, FIELD, HERO, STAGES, ENEMY_CAP, TSUBU_RADIUS, BOSS_RADIUS, BOSS_SPEED_RATIO,
  BOSS_KNOCKBACK_RATIO, SPEED_JITTER, BITE_INTERVAL_TICKS, KNOCKBACK_DECAY, NEXT_GROUP_WHEN_ALIVE_AT_MOST,
  RUSH_START_TICKS, RUSH_DOUBLE_TICKS, KNOCKBACK_POWER_RATIO, TSUBU_KNOCKBACK_CAP,
} from './data.js';
import { bladeStats } from './meta.js';
import { createRng } from './rng.js';

// かけらの割合は 0.1 と 0.25 の刻みなので、1/20 個を単位にすると整数で足せる
const SHARD_UNITS = 20;
// 小数の誤差で、0 になるはずの HP が残らないようにする
const toCents = (value) => Math.round(value * 100) / 100;

export function createRun(stageIndex, levels, seed) {
  const stage = STAGES[stageIndex];
  const blade = bladeStats(levels);
  return {
    stageIndex,
    stage,
    rng: createRng(seed),
    tick: 0,
    hero: { x: HERO.x, y: HERO.y, hp: blade.maxHp, maxHp: blade.maxHp },
    enemies: Array.from({ length: ENEMY_CAP }, () => ({
      x: 0, y: 0, angle: 0, r: 0, hp: 0, maxHp: 0, kind: 'tsubu', alive: false, speed: 0, vx: 0, vy: 0, biteWait: 0,
    })),
    blade,
    angle: -Math.PI / 2,
    queued: 0,
    groups: 0,
    unspawned: stage.enemies,
    nextGroupTick: 0,
    aliveCount: 0,
    bossSpawned: false,
    shards: 0,
    earned: 0,
    killed: 0,
    total: stage.enemies + 1,
    ended: false,
    won: false,
    events: [],
  };
}

export function step(run) {
  const { events, stage, hero, blade, enemies } = run;
  events.length = 0;
  if (run.ended) return events;

  const groupDue = run.tick >= run.nextGroupTick || run.aliveCount <= NEXT_GROUP_WHEN_ALIVE_AT_MOST;
  if (run.queued === 0 && groupDue && run.unspawned > 0) {
    run.queued = Math.min(Math.floor(stage.groupSize + stage.groupGrowth * run.groups), run.unspawned);
    run.groups += 1;
    run.unspawned -= run.queued;
    run.nextGroupTick = run.tick + stage.groupIntervalTicks;
  }
  while (run.queued > 0 && spawn(run, 'tsubu')) run.queued -= 1;
  if (!run.bossSpawned && run.unspawned === 0 && run.queued === 0 &&
      (run.tick >= run.nextGroupTick || run.aliveCount <= NEXT_GROUP_WHEN_ALIVE_AT_MOST) && spawn(run, 'boss')) {
    run.bossSpawned = true;
    events.push({ type: 'boss' });
  }

  const rush = 1 + Math.max(0, run.tick - RUSH_START_TICKS) / RUSH_DOUBLE_TICKS;
  let hurt = 0;
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.x += enemy.vx;
    enemy.y += enemy.vy;
    keepInField(enemy, hero);
    enemy.vx *= KNOCKBACK_DECAY;
    enemy.vy *= KNOCKBACK_DECAY;
    if (enemy.biteWait > 0) enemy.biteWait -= 1;
    const dx = hero.x - enemy.x;
    const dy = hero.y - enemy.y;
    const distance = Math.hypot(dx, dy);
    const gap = distance - enemy.r - HERO.r;
    const reach = enemy.speed * rush;
    if (gap > 0) {
      const move = Math.min(gap, reach);
      enemy.x += (dx / distance) * move;
      enemy.y += (dy / distance) * move;
    }
    // 毎 tick 押し戻される敵も噛めるように、進んだ先で触れるかで判定する
    if (gap <= reach && enemy.biteWait === 0) {
      enemy.biteWait = BITE_INTERVAL_TICKS;
      const damage = Math.min(hero.hp, enemy.kind === 'boss' ? stage.bossBite : stage.bite);
      hero.hp = toCents(hero.hp - damage);
      hurt += damage;
    }
  }
  if (hurt > 0) events.push({ type: 'hurt', damage: hurt });

  if (hero.hp > 0) sweep(run, rush);

  run.tick += 1;
  if (hero.hp === 0 || run.won) {
    run.ended = true;
    if (!run.won) run.shards = lostRunShards(run);
    events.push({ type: 'end', won: run.won });
  }
  return events;
}

export function resultOf(run) {
  return { stage: run.stageIndex, won: run.won, shards: run.shards, killed: run.killed, total: run.total, ticks: run.tick };
}

const unitsFor = ({ stage, blade }, kind) => Math.round(SHARD_UNITS * (kind === 'boss'
  ? stage.bossShards * blade.bossShardRatio
  : stage.shardsPerKill * blade.shardRatio));

// 1 体ごとに切り捨てると削った分が消えるので、足してから切り捨てる。最大の HP は種類ごとに同じ
function lostRunShards(run) {
  const tsubu = { lost: 0, maxHp: 1 };
  const boss = { lost: 0, maxHp: 1 };
  for (const enemy of run.enemies) {
    if (!enemy.alive) continue;
    const sum = enemy.kind === 'boss' ? boss : tsubu;
    sum.lost += enemy.maxHp - enemy.hp;
    sum.maxHp = enemy.maxHp;
  }
  let units = run.earned;
  const [rest, bossRest] = [[tsubu, 'tsubu'], [boss, 'boss']].map(([{ lost, maxHp }, kind]) => {
    const scaled = lost * unitsFor(run, kind);
    units += Math.floor(scaled / maxHp);
    return scaled % maxHp;
  });
  // 端数の和が 1 単位に届くかは、割らずに比べる
  if (rest * boss.maxHp + bossRest * tsubu.maxHp >= tsubu.maxHp * boss.maxHp) units += 1;
  return Math.floor(units / SHARD_UNITS);
}

// 向きが変わると刃の通過の数え方がずれるので、主人公との直線の上で端に戻す
function keepInField(enemy, hero) {
  const ox = enemy.x - hero.x;
  const oy = enemy.y - hero.y;
  const scale = Math.min(
    1,
    ox === 0 ? 1 : (ox > 0 ? FIELD.w - hero.x : hero.x) / Math.abs(ox),
    oy === 0 ? 1 : (oy > 0 ? FIELD.h - hero.y : hero.y) / Math.abs(oy),
  );
  if (scale === 1) return;
  enemy.x = hero.x + ox * scale;
  enemy.y = hero.y + oy * scale;
}

// 空きが無ければ false
function spawn(run, kind) {
  const enemy = run.enemies.find((e) => !e.alive);
  if (!enemy) return false;
  const { stage, rng } = run;
  const boss = kind === 'boss';
  if (boss) {
    enemy.x = FIELD.w / 2;
    enemy.y = 0;
  } else {
    // 四辺を長さに比例して選ぶ
    const along = rng() * (FIELD.w + FIELD.h) * 2;
    if (along < FIELD.w * 2) {
      enemy.x = along % FIELD.w;
      enemy.y = along < FIELD.w ? 0 : FIELD.h;
    } else {
      const side = along - FIELD.w * 2;
      enemy.x = side < FIELD.h ? 0 : FIELD.w;
      enemy.y = side % FIELD.h;
    }
  }
  enemy.angle = Math.atan2(enemy.y - run.hero.y, enemy.x - run.hero.x);
  enemy.kind = kind;
  enemy.r = boss ? BOSS_RADIUS : TSUBU_RADIUS;
  enemy.hp = enemy.maxHp = boss ? stage.bossHp : stage.hp;
  const jitter = 1 + (rng() * 2 - 1) * SPEED_JITTER;
  enemy.speed = ((boss ? stage.speed * BOSS_SPEED_RATIO : stage.speed * jitter) / TICKS_PER_SECOND);
  enemy.vx = enemy.vy = 0;
  enemy.biteWait = 0;
  enemy.alive = true;
  run.aliveCount += 1;
  return true;
}

function sweep(run, rush) {
  const { hero, blade } = run;
  const spacing = (Math.PI * 2) / blade.count;
  const before = run.angle;
  run.angle += blade.spin;
  let healed = 0;
  for (const enemy of run.enemies) {
    if (!enemy.alive) continue;
    // 前の tick と同じ値どうしで数えるので、境目で二重にも抜けにもならない
    const passes = Math.floor((run.angle - enemy.angle) / spacing) - Math.floor((before - enemy.angle) / spacing);
    if (passes === 0) continue;
    const ox = enemy.x - hero.x;
    const oy = enemy.y - hero.y;
    const distance = Math.hypot(ox, oy);
    if (distance - enemy.r > blade.reach) continue;
    const dx = distance > 0 ? ox / distance : 0;
    const dy = distance > 0 ? oy / distance : -1;
    for (let i = 0; i < passes && enemy.alive; i++) healed += hit(run, enemy, dx, dy, rush);
  }
  if (healed > 0) run.events.push({ type: 'heal', amount: healed });
}

// 回復した量を返す
function hit(run, enemy, dx, dy, rush) {
  const { events, hero, blade } = run;
  const boss = enemy.kind === 'boss';
  const crit = run.rng() < blade.critChance;
  enemy.hp = Math.max(0, enemy.hp - (crit ? Math.round(blade.power * blade.critMultiplier) : blade.power));
  const killed = enemy.hp === 0;
  const event = { type: 'hit', x: enemy.x, y: enemy.y, killed, kind: enemy.kind, dx, dy };
  if (crit) event.crit = true;
  events.push(event);
  if (!killed) {
    const cap = boss ? BOSS_KNOCKBACK_RATIO : TSUBU_KNOCKBACK_CAP;
    const weight = Math.min(cap, (KNOCKBACK_POWER_RATIO * blade.power) / enemy.maxHp);
    const push = (blade.knockback * weight * (1 - KNOCKBACK_DECAY)) / rush;
    enemy.vx = dx * push;
    enemy.vy = dy * push;
    return 0;
  }
  enemy.alive = false;
  run.aliveCount -= 1;
  run.killed += 1;
  run.earned += unitsFor(run, enemy.kind);
  run.shards = Math.floor(run.earned / SHARD_UNITS);
  if (boss) run.won = true;
  const amount = Math.min(blade.healPerKill, hero.maxHp - hero.hp);
  hero.hp = toCents(hero.hp + amount);
  return amount;
}
