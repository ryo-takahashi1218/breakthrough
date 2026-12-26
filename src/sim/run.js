import {
  FIELD, HERO, STAGES, ENEMY_CAP, MONSTER_RADIUS, BOSS_RADIUS, WALL_RADIUS, BITE_INTERVAL_TICKS, KNOCKBACK_DECAY,
  RUSH_START_TICKS, RUSH_DOUBLE_TICKS, KNOCKBACK_POWER_RATIO, MONSTER_KNOCKBACK_CAP, WEAPON, BURSTS_PER_TICK,
  BUMP_CELL, BUMP_MIN_SPEED, BUMP_CARRY, BUMP_BIG_RATIO, LIGHTNINGS_PER_TICK, LIGHTNING_RANGE, BURST_SHARD_RANGE,
  BURST_MONSTER_RANGE, CHARGE_BLOW_IMPACT_TICK, CHARGE_BLOW_RADIUS, STOMP_INTERVAL_TICKS, WALK_SPEED, HIT_TOP,
  DESPAWN_Y, SPAWN_Y, ROAD_HALF_WIDTH, DASH_MARGIN, DASH_SPEED_RATIO, DEPTH_GROWTH, WALL_HP_RATIO,
  WALL_SHARD_RATIO, WALL_BITE_RATIO,
} from './data.js';
import { weaponStats } from './meta.js';
import { createRng } from './rng.js';

// 敵ごとの切り捨てで端数が消えないように細かくする。割合は 0.1 と 0.25 の刻みなので、倒し切った分は整数で足せる
const SHARD_UNITS = 1000;
// 小数の誤差で、0 になるはずの HP が残らないようにする
const toCents = (value) => Math.round(value * 100) / 100;
const START_ANGLE = -Math.PI / 2;
const TURN = Math.PI * 2;
// 最初の群れの高さ。強化 0 の鎖がすぐ届く
const FIRST_Y = HERO.y - 70;
const GROUP_SPREAD = 32;
// 接している判定の、小数の誤差の許容
const TOUCH_SLACK = 1e-6;
const GRID_W = Math.floor(FIELD.w / BUMP_CELL) + 1;
const GRID_H = Math.floor(FIELD.h / BUMP_CELL) + 1;

// 道の先から順に並べる。y は歩き始める前の画面の座標
function layout(stage, weapon, rng) {
  const plan = [];
  const add = (kind, x, depth) => {
    const scale = 1 + (DEPTH_GROWTH * Math.min(depth, stage.length)) / stage.length;
    plan.push({ kind, x, y: FIRST_Y - depth, scale, gold: false });
  };
  const groups = Math.ceil(stage.enemies / stage.groupSize);
  let left = stage.enemies;
  for (let g = 0; g < groups; g++) {
    const depth = (g * stage.length) / groups;
    // 道と、左右の脇を順に使う
    let center = HERO.x;
    if (g % 3 === 1) center = 30 + rng() * 90;
    if (g % 3 === 2) center = FIELD.w - 30 - rng() * 90;
    const spread = center === HERO.x ? ROAD_HALF_WIDTH : GROUP_SPREAD;
    const size = Math.min(stage.groupSize, left);
    left -= size;
    for (let i = 0; i < size; i++) {
      const x = Math.min(FIELD.w - MONSTER_RADIUS, Math.max(MONSTER_RADIUS, center + (rng() * 2 - 1) * spread));
      add('monster', x, i === 0 && g === 0 ? 0 : Math.max(0, depth + (rng() * 2 - 1) * GROUP_SPREAD));
    }
  }
  for (let k = 1; k <= stage.walls; k++) add('wall', HERO.x, (k * stage.length) / (stage.walls + 1));
  if (weapon.goldChance > 0) {
    for (const item of plan) item.gold = item.kind === 'monster' && rng() < weapon.goldChance;
  }
  add('boss', HERO.x, stage.length + 80);
  return plan.sort((a, b) => b.y - a.y);
}

export function createRun(stageIndex, levels, seed) {
  const stage = STAGES[stageIndex];
  const weapon = weaponStats(levels);
  const rng = createRng(seed);
  const plan = layout(stage, weapon, rng);
  const run = {
    stageIndex,
    stage,
    rng,
    tick: 0,
    hero: { x: HERO.x, y: HERO.y, hp: weapon.maxHp, maxHp: weapon.maxHp },
    enemies: Array.from({ length: ENEMY_CAP }, () => ({
      x: 0, y: 0, angle: 0, seen: null, r: 0, hp: 0, maxHp: 0, kind: 'monster', alive: false, vx: 0, vy: 0, biteWait: 0,
      scale: 1, paid: 0, gold: false, flying: false, chain: 0,
    })),
    plan,
    next: 0,
    pace: WALK_SPEED,
    walked: 0,
    length: HERO.y - BOSS_RADIUS - HERO.r - plan[plan.length - 1].y,
    walking: false,
    dashing: false,
    boss: null,
    bossSeen: false,
    weapon,
    angle: START_ANGLE,
    waves: 0,
    charge: 0,
    blow: null,
    stoppedTicks: 0,
    lastStandTicks: 0,
    lastStandUsed: false,
    lightnings: 0,
    healed: 0,
    bigHealed: 0,
    bursts: { count: 0, x: new Float64Array(BURSTS_PER_TICK), y: new Float64Array(BURSTS_PER_TICK) },
    grid: { head: new Int16Array(GRID_W * GRID_H), next: new Int16Array(ENEMY_CAP) },
    aliveCount: 0,
    shards: 0,
    earned: 0,
    killed: 0,
    total: plan.length,
    ended: false,
    won: false,
    events: [],
  };
  appear(run);
  return run;
}

export function step(run) {
  const { events, stage, hero, weapon, enemies } = run;
  events.length = 0;
  if (run.ended) return events;

  for (const enemy of enemies) {
    if (!enemy.alive || (enemy.vx === 0 && enemy.vy === 0)) continue;
    enemy.x = Math.min(FIELD.w, Math.max(0, enemy.x + enemy.vx));
    enemy.y = Math.max(SPAWN_Y, enemy.y + enemy.vy);
    enemy.vx *= KNOCKBACK_DECAY;
    enemy.vy *= KNOCKBACK_DECAY;
  }
  walk(run);
  appear(run);
  if (!run.bossSeen && run.boss && run.boss.y + run.boss.r >= 0) {
    run.bossSeen = true;
    events.push({ type: 'boss' });
  }

  const rush = 1 + Math.max(0, run.tick - RUSH_START_TICKS) / RUSH_DOUBLE_TICKS;
  let hurt = 0;
  const standing = run.lastStandTicks > 0;
  for (const enemy of enemies) {
    if (!enemy.alive || standing) continue;
    if (enemy.biteWait > 0) enemy.biteWait -= 1;
    if (enemy.biteWait > 0 || Math.hypot(enemy.x - hero.x, enemy.y - hero.y) > enemy.r + HERO.r + TOUCH_SLACK) continue;
    enemy.biteWait = BITE_INTERVAL_TICKS;
    let bite = enemy.kind === 'boss' ? stage.bossBite : stage.bite;
    if (enemy.kind === 'wall') bite *= WALL_BITE_RATIO;
    const damage = Math.min(hero.hp, toCents(bite * rush));
    hero.hp = toCents(hero.hp - damage);
    hurt += damage;
  }
  if (hurt > 0) events.push({ type: 'hurt', damage: hurt });

  if (hero.hp === 0 && weapon.lastStandTicks > 0 && !run.lastStandUsed) {
    run.lastStandUsed = true;
    run.lastStandTicks = weapon.lastStandTicks;
    events.push({ type: 'lastStand', x: hero.x, y: hero.y });
  }
  if (hero.hp > 0 || run.lastStandTicks > 0) attack(run, rush);
  if (run.lastStandTicks > 0) {
    run.lastStandTicks -= 1;
    // 暴れている間に回復した分では立ち直らない
    if (run.lastStandTicks === 0) hero.hp = 0;
  }

  run.tick += 1;
  if ((hero.hp === 0 && run.lastStandTicks === 0) || run.won) {
    run.ended = true;
    events.push({ type: 'end', won: run.won });
  }
  return events;
}

// 進む先で最初に触れる所まで歩き、歩いた分だけモンスターを下へ流す
function walk(run) {
  const { hero, enemies } = run;
  const dashing = !enemyNear(run);
  let move = dashing ? run.pace * DASH_SPEED_RATIO : run.pace;
  for (const enemy of enemies) {
    if (!enemy.alive || enemy.y >= hero.y) continue;
    const near = enemy.r + HERO.r;
    const dx = enemy.x - hero.x;
    if (Math.abs(dx) >= near) continue;
    const room = hero.y - Math.sqrt(near * near - dx * dx) - enemy.y;
    if (room < move) move = room > TOUCH_SLACK ? room : 0;
  }
  // 止まっていても、吹っ飛んで下へ出た敵を消すために最後まで通す
  run.walking = move > 0;
  run.dashing = dashing && run.walking;
  run.walked += move;
  if (run.blow) run.blow.y += move;
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.y += move;
    if (enemy.y > DESPAWN_Y) {
      enemy.alive = false;
      run.aliveCount -= 1;
    }
  }
}

function enemyNear({ hero, weapon, enemies }) {
  const range = weapon.reach + weapon.ballRadius + DASH_MARGIN;
  return enemies.some((e) => e.alive && Math.hypot(e.x - hero.x, e.y - hero.y) - e.r <= range);
}

// 見える範囲の上に来たものを、空いている枠に出す
function appear(run) {
  const { plan, enemies, stage } = run;
  let slot = 0;
  while (run.next < plan.length && plan[run.next].y + run.walked >= SPAWN_Y) {
    while (slot < enemies.length && enemies[slot].alive) slot += 1;
    if (slot === enemies.length) return;
    const item = plan[run.next++];
    const enemy = enemies[slot];
    enemy.x = item.x;
    enemy.y = item.y + run.walked;
    enemy.kind = item.kind;
    enemy.scale = item.scale;
    enemy.gold = item.gold;
    if (item.kind === 'boss') {
      enemy.r = BOSS_RADIUS;
      enemy.hp = stage.bossHp;
      run.boss = enemy;
    } else {
      const wall = item.kind === 'wall';
      enemy.r = wall ? WALL_RADIUS : MONSTER_RADIUS;
      enemy.hp = Math.round(stage.hp * item.scale * (wall ? WALL_HP_RATIO : 1));
    }
    enemy.maxHp = enemy.hp;
    enemy.angle = Math.atan2(enemy.y - run.hero.y, enemy.x - run.hero.x);
    enemy.seen = run.angle - enemy.angle;
    enemy.vx = enemy.vy = 0;
    enemy.biteWait = 0;
    enemy.paid = 0;
    enemy.flying = false;
    enemy.chain = 0;
    enemy.alive = true;
    run.aliveCount += 1;
  }
}

export function resultOf(run) {
  return {
    stage: run.stageIndex, won: run.won, shards: run.shards, killed: run.killed, total: run.total, ticks: run.tick,
    progress: run.won ? 1 : Math.min(1, run.walked / run.length),
  };
}

// 壊し切ったときの価値（1/SHARD_UNITS 個の単位）
function unitsFor({ stage, weapon }, { kind, gold, scale }) {
  if (kind === 'boss') return Math.round(SHARD_UNITS * stage.bossShards * weapon.bossShardRatio);
  const wall = kind === 'wall';
  // かべは前のステージほど壊し切れるので、ボスと同じ割合にすると前のステージのほうが稼げる
  const ratio = weapon.shardRatio + (wall ? (weapon.bossShardRatio - 1) * WEAPON.wallTreasureShare : 0);
  const value = Math.round(SHARD_UNITS * stage.shardsPerKill * ratio * scale * (wall ? WALL_SHARD_RATIO : 1));
  return gold ? value * weapon.goldMultiplier : value;
}

// 増えた整数のかけらの数を返す
function pay(run, units) {
  run.earned += units;
  const gained = Math.floor(run.earned / SHARD_UNITS) - run.shards;
  run.shards += gained;
  return gained;
}

function attack(run, rush) {
  const { weapon } = run;
  run.healed = 0;
  run.bursts.count = 0;
  run.lightnings = 0;
  chargeBlow(run);
  sweep(run, rush);
  if (weapon.waveRatio > 0) wave(run);
  if (weapon.stompRatio > 0) stomp(run);
  if (weapon.bumpRatio > 0) bump(run);
  explode(run);
  if (run.healed > 0) run.events.push({ type: 'heal', amount: run.healed });
}

function sweep(run, rush) {
  const { hero, weapon } = run;
  const spacing = TURN / weapon.count;
  const before = run.angle;
  run.angle += run.lastStandTicks > 0 ? weapon.spin * weapon.lastStandSpin : weapon.spin;
  for (const enemy of run.enemies) {
    if (!enemy.alive) continue;
    const ox = enemy.x - hero.x;
    const oy = enemy.y - hero.y;
    // 前の角度から近い方へつなげて、±π の境目で飛ばないようにする
    const turned = Math.atan2(oy, ox) - enemy.angle;
    enemy.angle += turned - TURN * Math.round(turned / TURN);
    if (enemy.seen === null) enemy.seen = before - enemy.angle;
    const phase = run.angle - enemy.angle;
    // 向きが戻っても同じ通過を数え直さないように、進んだ最大の位置と比べる
    if (phase <= enemy.seen) continue;
    const passes = Math.floor(phase / spacing) - Math.floor(enemy.seen / spacing);
    enemy.seen = phase;
    if (passes === 0 || enemy.y < HIT_TOP) continue;
    const distance = Math.hypot(ox, oy);
    if (distance - enemy.r > weapon.reach + weapon.ballRadius) continue;
    // かべとボスは接して止まるので、鎖の長さを伸ばすと弱くならないように鎖でも鉄球の強さにする
    const ball = enemy.kind !== 'monster' || distance + enemy.r >= weapon.reach - weapon.ballRadius;
    const dx = distance > 0 ? ox / distance : 0;
    const dy = distance > 0 ? oy / distance : -1;
    for (let i = 0; i < passes && enemy.alive; i++) hit(run, enemy, dx, dy, rush, ball);
  }
}

function hit(run, enemy, dx, dy, rush, ball) {
  const { weapon, rng } = run;
  const crit = rng() < weapon.critChance;
  const base = ball ? weapon.power * WEAPON.ballDamage : weapon.power;
  const amount = crit ? Math.round(base * weapon.critMultiplier) : base;
  const extra = ball ? { ball: true } : {};
  if (crit) extra.crit = true;
  if (run.lastStandTicks > 0) extra.by = 'lastStand';
  damage(run, enemy, amount, dx, dy, extra);
  if (crit && weapon.lightningJumps > 0) lightning(run, enemy);
  if (!enemy.alive || enemy.kind !== 'monster') return;
  const weight = Math.min(MONSTER_KNOCKBACK_CAP, (KNOCKBACK_POWER_RATIO * weapon.power) / enemy.maxHp);
  const push = (weapon.knockback * weight * (1 - KNOCKBACK_DECAY)) / rush;
  enemy.vx = dx * push;
  enemy.vy = dy * push;
  enemy.flying = true;
  enemy.chain = 0;
}

// 外向きの向き。主人公に重なる敵は上へ
function outward(run, enemy) {
  const ox = enemy.x - run.hero.x;
  const oy = enemy.y - run.hero.y;
  const distance = Math.hypot(ox, oy);
  return distance > 0 ? { distance, dx: ox / distance, dy: oy / distance } : { distance, dx: 0, dy: -1 };
}

function damage(run, enemy, amount, dx, dy, extra) {
  if (enemy.y < HIT_TOP) return;
  const { weapon } = run;
  const dealt = Math.round(amount * (enemy.kind === 'monster' ? 1 : weapon.bigDamageRatio));
  if (enemy.kind !== 'monster') healByBigHit(run);
  enemy.hp = Math.max(0, enemy.hp - dealt);
  const killed = enemy.hp === 0;
  const event = { type: 'hit', x: enemy.x, y: enemy.y, killed, kind: enemy.kind, dx, dy, gained: 0, ...extra };
  run.events.push(event);
  if (killed) {
    kill(run, enemy, event);
    return;
  }
  const paid = Math.floor((unitsFor(run, enemy) * (enemy.maxHp - enemy.hp)) / enemy.maxHp);
  event.gained = pay(run, paid - enemy.paid);
  enemy.paid = paid;
}

function kill(run, enemy, event) {
  const { hero, weapon, bursts } = run;
  const boss = enemy.kind === 'boss';
  enemy.alive = false;
  run.aliveCount -= 1;
  run.killed += 1;
  if (weapon.chargeKills > 0) run.charge = Math.min(1, run.charge + 1 / weapon.chargeKills);
  const units = unitsFor(run, enemy);
  if (enemy.gold) event.gold = true;
  event.gained = pay(run, units - enemy.paid);
  if (boss) run.won = true;
  else if (weapon.burstChance > 0 && bursts.count < BURSTS_PER_TICK && run.rng() < weapon.burstChance) {
    bursts.x[bursts.count] = enemy.x;
    bursts.y[bursts.count] = enemy.y;
    bursts.count += 1;
  }
  if (enemy.kind === 'wall') run.events.push({ type: 'wall', x: enemy.x, y: enemy.y, r: enemy.r });
  const amount = Math.min(weapon.healPerKill, hero.maxHp - hero.hp);
  hero.hp = toCents(hero.hp + amount);
  run.healed += amount;
}

// かべ・ボスの前で止まっている間も回復する。上限が無いと耐え続けられる
function healByBigHit(run) {
  const { hero, weapon } = run;
  const room = hero.maxHp * WEAPON.bigHitHealCap - run.bigHealed;
  const amount = Math.max(0, Math.min(weapon.healPerKill * WEAPON.bigHitHealRatio, hero.maxHp - hero.hp, room));
  if (amount === 0) return;
  hero.hp = toCents(hero.hp + amount);
  run.bigHealed += amount;
  run.healed += amount;
}

const share = (run, ratio) => Math.max(1, Math.round(run.weapon.power * ratio));

// 鉄球が 1 回転するごとに 1 回
function wave(run) {
  const turns = Math.floor((run.angle - START_ANGLE) / TURN);
  if (turns === run.waves) return;
  run.waves = turns;
  const { hero, weapon } = run;
  const r = weapon.reach + weapon.ballRadius + weapon.waveRange;
  run.events.push({ type: 'wave', x: hero.x, y: hero.y, r });
  ring(run, r, share(run, weapon.waveRatio), 'wave');
}

// 主人公を中心にした輪の中の敵すべて
function ring(run, radius, amount, by) {
  for (const enemy of run.enemies) {
    if (!enemy.alive) continue;
    const { distance, dx, dy } = outward(run, enemy);
    if (distance - enemy.r <= radius) damage(run, enemy, amount, dx, dy, { by });
  }
}

function stomp(run) {
  if (run.walking) {
    run.stoppedTicks = 0;
    return;
  }
  run.stoppedTicks += 1;
  if (run.stoppedTicks % STOMP_INTERVAL_TICKS !== 0) return;
  const { hero, weapon } = run;
  run.events.push({ type: 'stomp', x: hero.x, y: hero.y, r: weapon.stompRadius });
  ring(run, weapon.stompRadius, share(run, weapon.stompRatio), 'stomp');
}

function chargeBlow(run) {
  const { blow, hero, weapon, enemies } = run;
  if (blow) {
    if (run.tick < blow.tick) return;
    run.blow = null;
    area(run, blow.x, blow.y, CHARGE_BLOW_RADIUS, share(run, weapon.chargeRatio), 'chargeBlow');
    return;
  }
  if (run.charge < 1) return;
  const target = enemies.find((e) => e.alive && e.kind !== 'monster'
    && Math.hypot(e.x - hero.x, e.y - hero.y) <= e.r + HERO.r + TOUCH_SLACK);
  if (!target) return;
  run.charge = 0;
  run.blow = { x: target.x, y: target.y, tick: run.tick + CHARGE_BLOW_IMPACT_TICK };
  run.events.push({ type: 'chargeBlow', x: target.x, y: target.y });
}

function area(run, x, y, radius, amount, by) {
  for (const enemy of run.enemies) {
    if (!enemy.alive) continue;
    const near = radius + enemy.r;
    if ((enemy.x - x) ** 2 + (enemy.y - y) ** 2 > near * near) continue;
    const { dx, dy } = outward(run, enemy);
    damage(run, enemy, amount, dx, dy, { by });
  }
}

// かべとボスを先に、次に近いモンスターを選ぶ
function nearest(run, x, y, bigRange, monsterRange, skip) {
  let best = null;
  let bestScore = Infinity;
  for (const enemy of run.enemies) {
    if (!enemy.alive || enemy.y < HIT_TOP) continue;
    const big = enemy.kind !== 'monster';
    const limit = (big ? bigRange : monsterRange) + enemy.r;
    const ex = enemy.x - x;
    const ey = enemy.y - y;
    const squared = ex * ex + ey * ey;
    if (squared > limit * limit || skip.includes(enemy)) continue;
    // 今の候補より遠いモンスターは、平方根を取らずに外す
    const reach = bestScore + enemy.r;
    if (!big && (reach <= 0 || squared >= reach * reach)) continue;
    const distance = Math.sqrt(squared) - enemy.r;
    const score = big ? distance - FIELD.h * 2 : distance;
    if (score < bestScore) {
      best = enemy;
      bestScore = score;
    }
  }
  return best;
}

function lightning(run, from) {
  if (run.lightnings >= LIGHTNINGS_PER_TICK) return;
  const { weapon } = run;
  const visited = [from];
  let at = from;
  for (let i = 0; i < weapon.lightningJumps; i++) {
    at = nearest(run, at.x, at.y, LIGHTNING_RANGE, LIGHTNING_RANGE, visited);
    if (!at) break;
    visited.push(at);
  }
  const targets = visited.slice(1);
  const points = visited.map(({ x, y }) => ({ x, y }));
  // 移る先が無いかべとボスには、体の上へもう一度落とす
  if (targets.length === 0) {
    if (!from.alive || from.kind === 'monster') return;
    targets.push(from);
    points.push({ x: from.x, y: from.y - from.r * 0.7 });
  }
  run.lightnings += 1;
  run.events.push({ type: 'lightning', points });
  const amount = share(run, weapon.lightningRatio);
  for (const enemy of targets) {
    if (!enemy.alive) continue;
    const { dx, dy } = outward(run, enemy);
    damage(run, enemy, amount, dx, dy, { by: 'critPower' });
  }
}

const cellOf = (value, size) => Math.min(size - 1, Math.max(0, Math.floor(value / BUMP_CELL)));

// 総当たりを避けるため、升目に分けて近くの敵だけを調べる。1 回吹っ飛ぶごとに当たるのは 1 体
function bump(run) {
  const { enemies, grid: { head, next } } = run;
  const amount = share(run, run.weapon.bumpRatio);
  head.fill(-1);
  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (!enemy.alive || enemy.y < HIT_TOP) continue;
    const cell = cellOf(enemy.y, GRID_H) * GRID_W + cellOf(enemy.x, GRID_W);
    next[i] = head[cell];
    head[cell] = i;
  }
  for (const enemy of enemies) {
    if (!enemy.alive || !enemy.flying) continue;
    if (Math.hypot(enemy.vx, enemy.vy) < BUMP_MIN_SPEED) {
      enemy.flying = false;
      continue;
    }
    const other = touching(run, enemy);
    if (!other) continue;
    enemy.flying = false;
    run.events.push({ type: 'chain', from: { x: enemy.x, y: enemy.y }, to: { x: other.x, y: other.y } });
    const big = other.kind !== 'monster';
    const { dx, dy } = outward(run, other);
    damage(run, other, big ? amount * BUMP_BIG_RATIO : amount, dx, dy, { by: 'bump' });
    if (big || !other.alive || enemy.chain + 1 >= run.weapon.bumpChain) continue;
    other.vx = enemy.vx * BUMP_CARRY;
    other.vy = enemy.vy * BUMP_CARRY;
    other.flying = true;
    other.chain = enemy.chain + 1;
  }
}

function touching(run, enemy) {
  const { enemies, grid: { head, next } } = run;
  const cx = cellOf(enemy.x, GRID_W);
  const cy = cellOf(enemy.y, GRID_H);
  for (let y = Math.max(0, cy - 1); y <= Math.min(GRID_H - 1, cy + 1); y++) {
    for (let x = Math.max(0, cx - 1); x <= Math.min(GRID_W - 1, cx + 1); x++) {
      for (let i = head[y * GRID_W + x]; i >= 0; i = next[i]) {
        const other = enemies[i];
        if (other === enemy || !other.alive) continue;
        // 飛んで来た元へは当てない
        if ((other.x - enemy.x) * enemy.vx + (other.y - enemy.y) * enemy.vy < 0) continue;
        const near = enemy.r + other.r;
        if ((other.x - enemy.x) ** 2 + (other.y - enemy.y) ** 2 <= near * near) return other;
      }
    }
  }
  return null;
}

// 弾けて倒れた敵も列に足されるので、count は処理の途中で増える
function explode(run) {
  const { bursts, weapon } = run;
  const r = weapon.burstRadius;
  for (let k = 0; k < bursts.count; k++) {
    const x = bursts.x[k];
    const y = bursts.y[k];
    const targets = [];
    for (let i = 0; i < weapon.burstTargets; i++) {
      const target = nearest(run, x, y, BURST_SHARD_RANGE, BURST_MONSTER_RANGE, targets);
      if (!target) break;
      targets.push(target);
      // かべかボスがいれば、破片はそこだけへ飛ぶ
      if (target.kind !== 'monster') break;
    }
    run.events.push({ type: 'burst', x, y, r, shards: targets.map((t) => ({ x: t.x, y: t.y })) });
    const shard = share(run, weapon.shardRatioBurst);
    for (const enemy of targets) {
      if (!enemy.alive) continue;
      const { dx, dy } = outward(run, enemy);
      damage(run, enemy, shard, dx, dy, { by: 'burst' });
    }
    area(run, x, y, r, share(run, WEAPON.burstDamage), 'burst');
  }
}
