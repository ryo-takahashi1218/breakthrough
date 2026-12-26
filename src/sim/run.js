import {
  TICKS_PER_SECOND, FIELD, HERO, HERO_HP, STAGES, ENEMY_CAP, TSUBU_RADIUS, BOSS_RADIUS, BOSS_SPEED_RATIO,
  BOSS_KNOCKBACK_RATIO, SPEED_JITTER, BITE_INTERVAL_TICKS, KNOCKBACK_DECAY, NEXT_GROUP_WHEN_ALIVE_AT_MOST,
  RUSH_START_TICKS, RUSH_DOUBLE_TICKS, KNOCKBACK_POWER_RATIO, TSUBU_KNOCKBACK_CAP,
} from './data.js';
import { bladeStats } from './meta.js';
import { createRng } from './rng.js';

export function createRun(stageIndex, levels, seed) {
  const stage = STAGES[stageIndex];
  return {
    stageIndex,
    stage,
    rng: createRng(seed),
    tick: 0,
    hero: { x: HERO.x, y: HERO.y, hp: HERO_HP, maxHp: HERO_HP },
    enemies: Array.from({ length: ENEMY_CAP }, () => ({
      x: 0, y: 0, r: 0, hp: 0, maxHp: 0, kind: 'tsubu', alive: false, speed: 0, vx: 0, vy: 0, biteWait: 0,
    })),
    blade: bladeStats(levels),
    swingWait: 0,
    queued: 0,
    groups: 0,
    unspawned: stage.enemies,
    nextGroupTick: 0,
    aliveCount: 0,
    bossSpawned: false,
    shards: 0,
    killed: 0,
    total: stage.enemies + 1,
    ended: false,
    won: false,
    events: [],
  };
}

export function step(run, input) {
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
  let hurt = false;
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.x = Math.min(FIELD.w, Math.max(0, enemy.x + enemy.vx));
    enemy.y = Math.min(FIELD.h, Math.max(0, enemy.y + enemy.vy));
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
      hero.hp = Math.max(0, hero.hp - (enemy.kind === 'boss' ? stage.bossBite : stage.bite));
      hurt = true;
    }
  }
  if (hurt) events.push({ type: 'hurt' });

  if (run.swingWait > 0) run.swingWait -= 1;
  if (hero.hp > 0 && input.pressed && run.swingWait === 0) swing(run, input, rush);

  run.tick += 1;
  if (hero.hp === 0 || run.won) {
    run.ended = true;
    if (!run.won) run.shards += damageShards(run);
    events.push({ type: 'end', won: run.won });
  }
  return events;
}

export function resultOf(run) {
  return { stage: run.stageIndex, won: run.won, shards: run.shards, killed: run.killed, total: run.total, ticks: run.tick };
}

const shardsFor = (stage, kind) => kind === 'boss' ? stage.bossShards : stage.shardsPerKill;

// 1 体ごとに切り捨てると削った分が消えるので、足してから切り捨てる
function damageShards({ enemies, stage }) {
  let sum = 0;
  for (const enemy of enemies) {
    if (enemy.alive) sum += (1 - enemy.hp / enemy.maxHp) * shardsFor(stage, enemy.kind);
  }
  return Math.floor(sum);
}

// 空きが無ければ false
function spawn(run, kind) {
  const enemy = run.enemies.find((e) => !e.alive);
  if (!enemy) return false;
  const { stage, rng } = run;
  const boss = kind === 'boss';
  // 上の辺と、左右の辺の主人公より上の部分を、長さに比例して選ぶ
  const along = rng() * (FIELD.w + HERO.y * 2);
  if (boss) {
    enemy.x = FIELD.w / 2;
    enemy.y = 0;
  } else if (run.unspawned + run.queued === stage.enemies) {
    // 最初の 1 体は主人公の真横の端から出し、始めてすぐ刃が届くようにする
    enemy.x = along < FIELD.w / 2 ? 0 : FIELD.w;
    enemy.y = HERO.y;
  } else if (along < FIELD.w) {
    enemy.x = along;
    enemy.y = 0;
  } else {
    const side = along - FIELD.w;
    enemy.x = side < HERO.y ? 0 : FIELD.w;
    enemy.y = side % HERO.y;
  }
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

function swing(run, input, rush) {
  const { events, stage, hero, blade } = run;
  const angle = Math.atan2(input.y - hero.y, input.x - hero.x);
  run.swingWait = blade.interval;
  events.push({ type: 'swing', angle });
  for (const enemy of run.enemies) {
    if (!enemy.alive) continue;
    const ox = enemy.x - hero.x;
    const oy = enemy.y - hero.y;
    const distance = Math.hypot(ox, oy);
    if (distance - enemy.r > blade.reach) continue;
    const turn = Math.atan2(oy, ox) - angle;
    if (Math.abs(Math.atan2(Math.sin(turn), Math.cos(turn))) > blade.arc / 2) continue;

    const dx = distance > 0 ? ox / distance : 0;
    const dy = distance > 0 ? oy / distance : -1;
    const boss = enemy.kind === 'boss';
    enemy.hp = Math.max(0, enemy.hp - blade.power);
    const killed = enemy.hp === 0;
    events.push({ type: 'hit', x: enemy.x, y: enemy.y, killed, kind: enemy.kind, dx, dy });
    if (killed) {
      enemy.alive = false;
      run.aliveCount -= 1;
      run.killed += 1;
      run.shards += shardsFor(stage, enemy.kind);
      if (boss) run.won = true;
    } else {
      const cap = boss ? BOSS_KNOCKBACK_RATIO : TSUBU_KNOCKBACK_CAP;
      const weight = Math.min(cap, (KNOCKBACK_POWER_RATIO * blade.power) / enemy.maxHp);
      const push = (blade.knockback * weight * (1 - KNOCKBACK_DECAY)) / rush;
      enemy.vx = dx * push;
      enemy.vy = dy * push;
    }
  }
}
