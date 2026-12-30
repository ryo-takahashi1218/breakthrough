import {
  SHARDS_MAX, FIELD, HERO, ENEMY_CAP, MONSTER_CAP, MONSTER_RADIUS, BOSS_RADIUS, WALL_RADIUS, MAX_BITERS, KNOCKBACK_DECAY,
  RUSH_DOUBLE_TICKS, FATIGUE_START_TICKS, FATIGUE_RATIO, FATIGUE_WAIT, KNOCKBACK_POWER_RATIO,
  MONSTER_KNOCKBACK_CAP, WEAPON, BURSTS_PER_TICK, BUMP_CELL, BUMP_MIN_SPEED, BUMP_CARRY, BUMP_CANDIDATES,
  BURST_MONSTER_RANGE, CHARGE_BLOW_IMPACT_TICK, WALK_SPEED, MONSTER_SPEED, HIT_MARGIN, DESPAWN_MARGIN, VIEW_REACH,
  VIEW_EXPONENT, VIEW_MIN_SCALE, DASH_MARGIN, DEPTH_GROWTH, WALL_SHARD_RATIO, WALL_BITE_RATIO, STAGE_CURVE,
  TICKS_PER_SECOND, REBIRTH_STAGE, stageAt,
} from './data.js';
import { LOW_HP, STATS } from './stats.js';
import { weaponStats } from './meta.js';
import { createRng } from './rng.js';
import {
  boom, clearEnemy, enemySkillState, explodeBlasts, guard, ignite, overflow, revive, skillState, trample, useSkills, whenKilled, wrap,
} from './skills.js';

// 小数の誤差で、0 になるはずの HP が残らないようにする
const toCents = (value) => Math.round(value * 100) / 100;
const START_ANGLE = -Math.PI / 2;
const TURN = Math.PI * 2;
// 始めの群れの数と、主人公からの距離
const FIRST_GROUP = 12;
const FIRST_NEAR = 90;
const FIRST_FAR = 220;
// かべとボスの道の距離は、ここから数える
const FIRST_Y = HERO.y - 70;
// 湧く位置は、敵の体が見える範囲のすぐ外になる所
const SPAWN_GAP = 4;
// 接している判定の、小数の誤差の許容
const TOUCH_SLACK = 1e-6;
const GRID_PAD = 100;
// 星とはね玉の同時の数の上限。超えた分は威力に足す
const STARS_MAX = 24;
const HANE_MAX = 24;
const STAR_TICKS = 45;
const STAR_CHILD_TICKS = 20;
// 星が落ち始める高さ（見える範囲の高さの何倍か）
const STAR_DROP = 0.6;
const HANE_RADIUS = 6;
const NEAR_RANGE = 40;
const RUSHING_SPEED = 2;
// 技の威力が回る速さについて上がり始める回転数
const TEMPO_SPIN = 6;
// 星を落とすときに、ボスを群れ何体分と数えるか
const BOSS_UNITS = 80;
// ダメージの出どころ。鉄球そのものは ball、ほかは強化の id
const SOURCES = [
  'ball', 'lastStand', 'critPower', 'bump', 'burst', 'hane', 'star', 'chargeBlow', 'stomp', 'wave', 'bind', 'lifeOrb', 'boulder', 'burn', 'burnBlast',
  'iceShard', 'startBoom', 'revive',
];
const ECHO_TICKS = 30;
const BACK_SHIFT = 7;

// 相手や当たり方の条件つきの倍率
function bonus(run, when, stat) {
  const sum = run.weapon.cond[when]?.[stat];
  return sum ? (1 + sum.add) * sum.mul : 1;
}

function viewFor(reach) {
  const scale = Math.max(VIEW_MIN_SCALE, Math.min(1, (VIEW_REACH / reach) ** VIEW_EXPONENT));
  return { scale, w: FIELD.w / scale, h: FIELD.h / scale, x0: HERO.x - HERO.x / scale, y0: HERO.y - HERO.y / scale };
}

// 強くなると、攻撃が奥のかべまで同時に届く。同じ重さで並べると 1 枚目の前で止まり続けるので、手前を軽く、奥を重くする
function wallWeight(stage, k) {
  if (stage.index < REBIRTH_STAGE) return 1 + (DEPTH_GROWTH * k) / (stage.walls + 1);
  const { wallFirst, wallLast } = STAGE_CURVE;
  return wallFirst + ((wallLast - wallFirst) * (k - 1)) / (stage.walls - 1);
}

// special は、その回だけの特別なこと（specialOf）
export function createRun(stageIndex, levels, seed, rebirths = 0, special = null) {
  const stage = stageAt(stageIndex);
  const weapon = weaponStats(levels, rebirths, stage.shift, special);
  const rng = createRng(seed);
  const view = viewFor(weapon.reach);
  // 道の先から順に並べる。y は歩き始める前の座標
  const plan = [];
  for (let k = 1; k <= stage.walls; k++) plan.push({ kind: 'wall', depth: (k * stage.length) / (stage.walls + 1), weight: wallWeight(stage, k) });
  plan.push({ kind: 'boss', depth: stage.length + 80 });
  for (const item of plan) item.y = FIRST_Y - item.depth;
  const gridW = Math.ceil((view.w + GRID_PAD * 2) / BUMP_CELL);
  const gridH = Math.ceil((view.h + GRID_PAD * 2) / BUMP_CELL);
  const run = {
    stageIndex,
    stage,
    view,
    rng,
    tick: 0,
    hero: { x: HERO.x, y: HERO.y, hp: weapon.maxHp, maxHp: weapon.maxHp },
    enemies: Array.from({ length: ENEMY_CAP }, () => ({
      x: 0, y: 0, angle: 0, seen: null, r: 0, hp: 0, maxHp: 0, kind: 'monster', alive: false, vx: 0, vy: 0, biteWait: 0,
      stack: 1, worth: 0, units: 0, gold: false, flying: false, chain: 0, event: null, eventTick: -1, cracks: 0, fromShell: false,
      ...enemySkillState(),
    })),
    plan,
    next: 0,
    pace: WALK_SPEED,
    spawnDue: 0,
    walked: 0,
    length: HERO.y - BOSS_RADIUS - HERO.r - plan[plan.length - 1].y,
    walking: false,
    dashing: false,
    boss: null,
    bossSeen: false,
    bigs: [],
    weapon,
    stats: weapon.stats,
    special,
    angle: START_ANGLE,
    waves: 0,
    charge: 0,
    blow: null,
    stoppedTicks: 0,
    lastStandTicks: 0,
    lastStandUsed: false,
    lightnings: 0,
    healed: 0,
    healRoom: 0,
    bigHealed: 0,
    swarmWait: 0,
    bursts: { count: 0, extra: 0, x: new Float64Array(BURSTS_PER_TICK), y: new Float64Array(BURSTS_PER_TICK), last: new Uint8Array(BURSTS_PER_TICK) },
    grid: {
      w: gridW, h: gridH, x0: view.x0 - GRID_PAD, y0: view.y0 - GRID_PAD, tick: -1,
      head: new Int16Array(gridW * gridH), next: new Int16Array(ENEMY_CAP),
    },
    cursor: 0,
    monsterCount: 0,
    aliveCount: 0,
    shards: 0,
    earned: 0,
    dealt: Object.fromEntries(SOURCES.map((id) => [id, 0])),
    topHit: 0,
    killed: 0,
    golds: 0,
    tired: 0,
    // この挑戦で、大物に入った一番多いひびの数
    cracked: 0,
    // 主人公に触れているモンスターの数
    touching: 0,
    // この tick に大物が割れた
    blast: false,
    total: 0,
    ended: false,
    won: false,
    events: [],
    rage: 0,
    rageMax: Math.round(weapon.stats['rage.max']),
    rageTicks: 0,
    shellQueue: [],
    stars: [],
    starUnits: 0,
    hane: [],
    haneCharge: 0,
    nextId: 1,
    echo: null,
    ...skillState(),
  };
  run.rushing = weapon.stats['start.dash'] >= 1;
  if (weapon.stats['rage.damage'] > 0) run.rage = Math.min(run.rageMax, Math.round(weapon.stats['rage.start']));
  for (let i = 0; i < FIRST_GROUP; i++) {
    const angle = -Math.PI * (0.15 + 0.7 * rng());
    const distance = i === 0 ? FIRST_NEAR : FIRST_NEAR + (FIRST_FAR - FIRST_NEAR) * rng();
    spawnMonster(run, HERO.x + Math.cos(angle) * distance, HERO.y + Math.sin(angle) * distance);
  }
  appear(run);
  return run;
}

const depthScale = (run) => 1 + (DEPTH_GROWTH * Math.min(run.walked, run.stage.length)) / run.stage.length;

function freeSlot(run) {
  const { enemies } = run;
  for (let n = 0; n < enemies.length; n++) {
    const i = (run.cursor + n) % enemies.length;
    if (!enemies[i].alive) {
      run.cursor = i + 1;
      return enemies[i];
    }
  }
  return null;
}

function put(run, enemy, x, y) {
  enemy.x = x;
  enemy.y = y;
  enemy.angle = Math.atan2(y - run.hero.y, x - run.hero.x);
  enemy.seen = run.angle - enemy.angle;
  enemy.vx = enemy.vy = 0;
  enemy.biteWait = 0;
  enemy.stack = 1;
  enemy.flying = false;
  enemy.chain = 0;
  enemy.eventTick = -1;
  enemy.cracks = 0;
  enemy.fromShell = false;
  clearEnemy(enemy);
  enemy.alive = true;
  run.aliveCount += 1;
}

// かべ 1 つ（重さ 1）のかけら
function wallWorth(run, weight) {
  const { stage, stats } = run;
  return stats.shards * stage.shardCut * bonus(run, 'wall', 'shards') * (stage.shardsPerKill * WALL_SHARD_RATIO * weight * stats['shards.wall']
    * (1 + (stats['shards.boss'] - 1) * WEAPON.wallTreasureShare));
}

// 金の敵 1 体は、かべ何個分か（gold.value を掛ける前）。増やすと、負けた回の稼ぎがほとんど金の敵になる
const GOLD_SHARE = 4e-8;
// ボスは、少なくともかべ何個分か。4 にすると早く進みすぎる
const BOSS_WALLS = 2;

function spawnMonster(run, x, y, size = 1) {
  const { stage, stats, rng, enemies } = run;
  const scale = depthScale(run);
  const hp = Math.max(1, Math.round(stage.hp * scale * size));
  const gold = stats['gold.chance'] > 0 && rng() < stats['gold.chance'];
  let worth = stage.shardsPerKill * stats.shards * stage.shardCut * scale * size;
  // かべへの倍率は桁で伸びる。金の敵にも通さないと、先のステージで稼ぎの 0% になる
  if (gold) worth = Math.max(worth, wallWorth(run, size) * GOLD_SHARE) * stats['gold.value'] * bonus(run, 'gold', 'shards');
  worth = Math.min(SHARDS_MAX, worth);
  run.total += 1;
  const slot = run.monsterCount < MONSTER_CAP ? freeSlot(run) : null;
  if (slot) {
    put(run, slot, x, y);
    slot.kind = 'monster';
    slot.r = MONSTER_RADIUS;
    slot.hp = slot.maxHp = hp;
    slot.worth = worth;
    slot.units = size;
    slot.gold = gold;
    run.monsterCount += 1;
    return slot;
  }
  // 上限のときは、生きている 1 体にまとめる
  const from = Math.floor(rng() * enemies.length);
  for (let n = 0; n < enemies.length; n++) {
    const enemy = enemies[(from + n) % enemies.length];
    if (!enemy.alive || enemy.kind !== 'monster') continue;
    enemy.stack += 1;
    enemy.hp += hp;
    enemy.maxHp += hp;
    enemy.worth += worth;
    enemy.units += size;
    enemy.gold ||= gold;
    return null;
  }
  return null;
}

// かべ・ボスの周りに中身を出す。上限のときは、ほかの敵にまとまる
function spawnShell(run, { x, y, r }) {
  const count = Math.round(run.stats['shell.spawn']);
  for (let i = 0; i < count; i++) {
    const angle = run.rng() * TURN;
    const distance = r + MONSTER_RADIUS + SPAWN_GAP;
    const enemy = spawnMonster(run, x + Math.cos(angle) * distance, y + Math.sin(angle) * distance, run.stats['shell.hp']);
    if (!enemy) continue;
    enemy.fromShell = true;
    enemy.vx = Math.cos(angle) * 3;
    enemy.vy = Math.sin(angle) * 3;
  }
}

// 前 6 割、左右 3 割、後ろ 1 割
function spawnOutside(run) {
  const { view, rng } = run;
  const side = rng();
  const along = rng();
  const gap = MONSTER_RADIUS + SPAWN_GAP;
  if (side < 0.6) return spawnMonster(run, view.x0 + along * view.w, view.y0 - gap);
  if (side < 0.9) return spawnMonster(run, side < 0.75 ? view.x0 - gap : view.x0 + view.w + gap, view.y0 + along * view.h);
  return spawnMonster(run, view.x0 + along * view.w, view.y0 + view.h + gap);
}

function spawn(run) {
  const ramp = 1 + run.tick / STAGE_CURVE.spawnRampTicks;
  run.spawnDue += (Math.min(STAGE_CURVE.spawnCap, run.stage.spawn * ramp) * run.stats.spawn) / TICKS_PER_SECOND;
  while (run.spawnDue >= 1) {
    run.spawnDue -= 1;
    spawnOutside(run);
  }
}

// 見える範囲に入るかべとボスを出す
function appear(run) {
  const { plan, stage, stats, view } = run;
  while (run.next < plan.length && plan[run.next].y + run.walked >= view.y0 - WALL_RADIUS) {
    const enemy = freeSlot(run);
    if (!enemy) return;
    const item = plan[run.next++];
    const boss = item.kind === 'boss';
    put(run, enemy, HERO.x, item.y + run.walked);
    enemy.kind = item.kind;
    enemy.gold = false;
    enemy.r = boss ? BOSS_RADIUS : WALL_RADIUS;
    enemy.hp = enemy.maxHp = boss ? stage.bossHp : Math.round(stage.wallHp * item.weight);
    // かべは前のステージほど壊し切れるので、ボスと同じ割合にすると前のステージのほうが稼げる
    enemy.worth = Math.min(SHARDS_MAX, boss
      ? Math.max(stats.shards * stage.shardCut * bonus(run, 'boss', 'shards') * stage.bossShards * stats['shards.boss'], wallWorth(run, BOSS_WALLS))
      : wallWorth(run, item.weight));
    enemy.units = boss ? BOSS_UNITS : WALL_SHARD_RATIO;
    run.bigs.push(enemy);
    run.total += 1;
    if (boss) run.boss = enemy;
  }
}

// 主人公の状態に合わせた stats を選ぶ
function refresh(run) {
  const { weapon, hero } = run;
  if (!weapon.variant) {
    run.stats = weapon.stats;
    return;
  }
  const stopped = run.tick > 0 && !run.walking;
  run.stats = weapon.variant((stopped ? 1 : 0) | (hero.hp < hero.maxHp * LOW_HP ? 2 : 0) | (run.dashing ? 4 : 0));
}

export function step(run) {
  const { events, hero, enemies, view } = run;
  events.length = 0;
  if (run.ended) return events;
  refresh(run);

  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    if (enemy.frozen > 0) enemy.frozen -= 1;
    if (enemy.vx === 0 && enemy.vy === 0) continue;
    enemy.x = Math.min(view.x0 + view.w + WALL_RADIUS, Math.max(view.x0 - WALL_RADIUS, enemy.x + enemy.vx));
    enemy.y = Math.max(view.y0 - WALL_RADIUS, enemy.y + enemy.vy);
    enemy.vx *= KNOCKBACK_DECAY;
    enemy.vy *= KNOCKBACK_DECAY;
    if (Math.abs(enemy.vx) + Math.abs(enemy.vy) < 0.01) enemy.vx = enemy.vy = 0;
  }
  walk(run);
  cool(run);
  appear(run);
  spawn(run);
  approach(run);
  if (!run.bossSeen && run.boss && run.boss.y + run.boss.r >= view.y0) {
    run.bossSeen = true;
    events.push({ type: 'boss' });
  }

  const rush = 2 ** (Math.max(0, run.tick - run.stats['rush.start'] * run.stage.hurry) / RUSH_DOUBLE_TICKS);
  if (run.lastStandTicks === 0 && !run.rushing) bite(run, rush);

  if (hero.hp === 0 && run.stats['lastStand.ticks'] > 0 && !run.lastStandUsed) {
    run.lastStandUsed = true;
    run.lastStandTicks = Math.round(run.stats['lastStand.ticks']);
    events.push({ type: 'lastStand', x: hero.x, y: hero.y });
  }
  if (hero.hp > 0 || run.lastStandTicks > 0) attack(run, rush);
  if (run.blast) {
    run.blast = false;
    blast(run);
  }
  if (run.lastStandTicks > 0) {
    run.lastStandTicks -= 1;
    // 暴れている間に回復した分では立ち直らない
    if (run.lastStandTicks === 0) {
      hero.hp = 0;
      if (run.stats['lastStand.boom'] > 0) boom(run, run.stats['lastStand.boom'], 'lastStand');
    }
  }
  if (hero.hp === 0 && run.lastStandTicks === 0 && !run.won) revive(run);

  run.tick += 1;
  if ((hero.hp === 0 && run.lastStandTicks === 0) || run.won) {
    run.ended = true;
    events.push({ type: 'end', won: run.won });
  }
  return events;
}

// Math.hypot と ** は、使い捨てのメモリを多く作って画面が止まる回を生むので使わない
// 噛める数（MAX_BITERS）の倍まで触れさせる。群れの 1 体ぶんの幅は CROWD_GAP（画面の px）
const MAX_TOUCHING = MAX_BITERS * 2;
const CROWD_GAP = 4;
// 吹き飛ぶ距離と、届く範囲（画面の px）
const BLAST = { base: 20, perKnockback: 0.25, range: 170, bulletEvery: 250, cut: 0.34 };
const square = (x) => x * x;
export const lengthOf = (x, y) => Math.sqrt(x * x + y * y);
const touches = (enemy, hero) => lengthOf(enemy.x - hero.x, enemy.y - hero.y) <= enemy.r + HERO.r + TOUCH_SLACK;

// 先のステージの負けは、噛まれた数でなく疲れで決まる。守りを育てた分だけ、始まりを遅らせる。
// 疲れの量を減らすと、回復が上回って 1 回が何分も続く
const fatigueStart = ({ stage, stats }) => (FATIGUE_START_TICKS + stats.armor * FATIGUE_WAIT.armor
  + (stats['rush.start'] - STATS['rush.start'].init) * FATIGUE_WAIT.calm) * stage.hurry;

function bite(run, rush) {
  const { hero, stage, stats, enemies } = run;
  const interval = Math.round(stats['bite.interval']);
  let hurt = 0;
  let swarm = 0;
  let bites = 0;
  let first = null;
  for (const enemy of enemies) {
    if (!enemy.alive || enemy.frozen > 0) continue;
    if (enemy.kind === 'monster') {
      if (swarm < MAX_BITERS && touches(enemy, hero)) {
        swarm += 1;
        first ??= enemy;
      }
      continue;
    }
    if (enemy.biteWait > 0) enemy.biteWait -= 1;
    if (enemy.biteWait > 0 || !touches(enemy, hero)) continue;
    enemy.biteWait = interval;
    bites += 1;
    if (guard(run, enemy)) continue;
    hurt += (enemy.kind === 'boss' ? stage.bossBite : stage.bite * WALL_BITE_RATIO) * rush;
  }
  if (run.swarmWait > 0) run.swarmWait -= 1;
  if (swarm > 0 && run.swarmWait === 0) {
    run.swarmWait = interval;
    bites += 1;
    if (!guard(run, first)) hurt += stage.bite * swarm * rush;
  }
  if (bites > 0) anger(run, bites);
  hurt *= 1 - stats.armor;
  // 1 秒の区切りを疲れ始めに合わせる。挑戦の始めに合わせると、1 秒より短い遅れが消える
  if (run.tick >= fatigueStart(run)) {
    if (run.tired % TICKS_PER_SECOND === 0) hurt += hero.maxHp * FATIGUE_RATIO;
    run.tired += 1;
  }
  if (hurt === 0) return;
  const damage = Math.min(hero.hp, toCents(hurt));
  hero.hp = toCents(hero.hp - damage);
  if (damage > 0) run.events.push({ type: 'hurt', damage });
}

function anger(run, bites) {
  if (!(run.stats['rage.damage'] > 0)) return;
  run.rageMax = Math.round(run.stats['rage.max']);
  const rage = Math.min(run.rageMax, run.rage + bites * Math.round(run.stats['rage.gain']));
  if (rage <= run.rage) return;
  run.rage = rage;
  run.events.push({ type: 'rage', n: rage });
}

// 怒りは歩いている間に冷める
function cool(run) {
  if (run.rage === 0 || !run.walking) return;
  run.rageTicks += 1;
  if (run.rageTicks < run.stats['rage.decay']) return;
  run.rageTicks = 0;
  run.rage -= 1;
}

// モンスターは主人公へ歩き、体が触れる所で止まる。
// 噛める数より多く触れたら、残りはまわりに群れて待つ。全員が進むと、1 点に重なって主人公の下に隠れる
function approach(run) {
  const { hero, view, enemies } = run;
  const speed = (MONSTER_SPEED / view.scale) * (1 - run.stats['enemy.slow']);
  const full = run.touching >= MAX_TOUCHING;
  const gap = square(CROWD_GAP / view.scale);
  let touching = 0;
  let waiting = 0;
  for (const enemy of enemies) {
    if (!enemy.alive || enemy.kind !== 'monster' || enemy.frozen > 0) continue;
    const dx = enemy.x - hero.x;
    const dy = enemy.y - hero.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    const near = enemy.r + HERO.r;
    let stop = near;
    if (distance <= near + TOUCH_SLACK) touching += 1;
    else if (full) {
      waiting += 1;
      stop = Math.min(distance, near + Math.sqrt(waiting * gap));
    }
    const to = Math.max(stop, distance - speed);
    if (distance === 0) {
      enemy.y = hero.y - near;
    } else if (to !== distance) {
      enemy.x = hero.x + (dx / distance) * to;
      enemy.y = hero.y + (dy / distance) * to;
    }
  }
  run.touching = touching;
}

// かべとボスに触れるまで歩き、歩いた分だけ敵を下へ流す
function walk(run) {
  const { hero, enemies, view, stats } = run;
  if (run.rushing) trample(run);
  const dashing = run.rushing || !enemyNear(run);
  let move = run.pace * stats['walk.speed'] * (dashing ? stats['dash.speed'] : 1) * (run.rushing ? RUSHING_SPEED : 1);
  for (const enemy of run.bigs) {
    if (!enemy.alive || enemy.y >= hero.y) continue;
    const near = enemy.r + HERO.r;
    const dx = enemy.x - hero.x;
    if (Math.abs(dx) >= near) continue;
    const room = hero.y - Math.sqrt(near * near - dx * dx) - enemy.y;
    if (room < move) move = room > TOUCH_SLACK ? room : 0;
  }
  run.walking = move > 0;
  if (!run.walking) run.rushing = false;
  run.dashing = dashing && run.walking;
  run.walked += move;
  if (run.blow) run.blow.y += move;
  for (const star of run.stars) {
    star.y += move;
    star.ty += move;
  }
  for (const ball of run.hane) ball.y += move;
  for (const rock of run.boulders) rock.y += move;
  for (const blast of run.blasts) blast.y += move;
  const bottom = view.y0 + view.h + DESPAWN_MARGIN;
  // 歩く速さの強化で寄ってくる敵に早くぶつかると弱くなるので、増えた分はモンスターを流さない
  const drift = dashing ? move : Math.min(move, run.pace);
  for (const enemy of enemies) {
    if (!enemy.alive) continue;
    enemy.y += enemy.kind === 'monster' ? drift : move;
    if (enemy.y > bottom) remove(run, enemy);
  }
}

function remove(run, enemy) {
  enemy.alive = false;
  run.aliveCount -= 1;
  if (enemy.kind === 'monster') run.monsterCount -= 1;
}

function enemyNear({ hero, stats, enemies }) {
  const range = stats.reach + stats['ball.radius'] + DASH_MARGIN;
  for (const e of enemies) {
    if (!e.alive) continue;
    const near = range + e.r;
    if (square(e.x - hero.x) + square(e.y - hero.y) <= near * near) return true;
  }
  return false;
}

// 画面に出さずに挑戦する。ticks 以内に越えられなければ null
export function quickWin(stageIndex, levels, seed, rebirths, ticks) {
  const run = createRun(stageIndex, levels, seed, rebirths);
  while (!run.ended && run.tick < ticks) step(run);
  return run.won ? resultOf(run) : null;
}

export function resultOf(run) {
  return {
    stage: run.stageIndex, won: run.won, shards: run.shards, purse: run.stage.purse, killed: run.killed, golds: run.golds, total: run.total, ticks: run.tick,
    dealt: run.dealt,
    // 一番大きいダメージが、10 の何乗か。桁を外す数がステージで違うので、この形で比べる
    topHit: Math.log10(Math.max(1, Math.min(Number.MAX_VALUE, run.topHit))) + run.stage.shift,
    progress: run.won ? 1 : Math.min(1, run.walked / run.length),
  };
}

const hittable = (run, enemy) => {
  const { view } = run;
  return enemy.y >= view.y0 - HIT_MARGIN && enemy.y <= view.y0 + view.h + HIT_MARGIN
    && enemy.x >= view.x0 - HIT_MARGIN && enemy.x <= view.x0 + view.w + HIT_MARGIN;
};

// 増えた整数のかけらの数を返す
function pay(run, amount) {
  run.earned = Math.min(SHARDS_MAX, run.earned + amount);
  const gained = Math.floor(run.earned + 1e-6) - run.shards;
  run.shards += gained;
  return gained;
}

function attack(run, rush) {
  const { stats, hero } = run;
  run.healed = 0;
  run.bursts.count = 0;
  run.bursts.extra = 0;
  run.lightnings = 0;
  const limit = hero.maxHp * stats['heal.cap'];
  run.healRoom = Math.min(limit, run.healRoom + limit / TICKS_PER_SECOND);
  if (stats.regen > 0 && run.tick % TICKS_PER_SECOND === 0) heal(run, hero.maxHp * stats.regen);
  chargeBlow(run);
  sweep(run, rush);
  if (stats['wave.damage'] > 0) wave(run);
  if (run.echo) echo(run);
  if (stats['stomp.damage'] > 0) stomp(run);
  if (stats['bump.damage'] > 0) bump(run);
  if (stats['hane.damage'] > 0) bounce(run);
  if (stats['star.damage'] > 0) starfall(run);
  useSkills(run);
  explode(run);
  explodeBlasts(run);
  for (const shell of run.shellQueue) spawnShell(run, shell);
  run.shellQueue.length = 0;
  if (run.healed > 0) run.events.push({ type: 'heal', amount: run.healed });
}

function sweep(run, rush) {
  const { hero, stats } = run;
  const spacing = TURN / stats['ball.count'];
  const before = run.angle;
  const spin = (TURN * stats['ball.spin']) / TICKS_PER_SECOND;
  run.angle += run.lastStandTicks > 0 ? spin * stats['lastStand.spin'] : spin;
  const radius = stats['ball.radius'] * (1 + run.rage * stats['rage.size']);
  const range = stats.reach + radius;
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
    if (passes === 0 || !hittable(run, enemy)) continue;
    const distance = Math.sqrt(ox * ox + oy * oy);
    if (distance - enemy.r > range) continue;
    const ball = enemy.kind !== 'monster' || distance + enemy.r >= stats.reach - radius;
    const dx = distance > 0 ? ox / distance : 0;
    const dy = distance > 0 ? oy / distance : -1;
    if (ball && stats['hane.damage'] > 0) run.haneCharge += passes;
    hit(run, enemy, dx, dy, rush, ball, passes);
  }
}

// 敵の数だけ毎 tick 作り直さないように、使い回す
const hitExtra = { ball: false, crit: false, by: undefined };

// 鎖で当たっても鉄球の強さ。鎖が画面の外まで伸びたときに弱くならないようにする
function hit(run, enemy, dx, dy, rush, ball, passes) {
  const { stats, rng } = run;
  const chance = enemy.frozen > 0 ? Math.min(1, stats['crit.chance'] * stats['freeze.crit']) : stats['crit.chance'];
  const critical = stats['crit.damage'] * bonus(run, 'crit', 'damage');
  const base = stats.power * WEAPON.ballDamage * run.weapon.ballCut;
  let crit;
  let amount;
  if (passes === 1) {
    crit = rng() < chance;
    amount = crit ? base * critical : base;
  } else {
    // 何周もするときは、会心を期待値でまとめる
    crit = rng() < 1 - (1 - chance) ** passes;
    amount = passes * base * (1 + chance * (critical - 1));
  }
  hitExtra.ball = ball;
  hitExtra.crit = crit;
  hitExtra.by = run.lastStandTicks > 0 ? 'lastStand' : undefined;
  const bolts = crit && stats['bolt.damage'] > 0 ? Math.max(1, Math.round(passes * chance)) : 0;
  // 稲妻の数の上限を超えた分は、そのままダメージに足す
  const spare = bolts > 0 && run.lightnings >= stats['bolt.perTick'];
  if (spare) amount += share(run, stats['bolt.damage']) * bolts;
  if (stats['burn.damage'] > 0) ignite(run, enemy);
  damage(run, enemy, amount, dx, dy, hitExtra, passes);
  if (enemy.kind !== 'monster' && enemy.alive && stats['bind.damage'] > 0) wrap(run, enemy, passes);
  if (bolts > 0 && !spare) lightning(run, enemy, bolts);
  if (!enemy.alive || enemy.kind !== 'monster') return;
  const weight = Math.min(MONSTER_KNOCKBACK_CAP, (KNOCKBACK_POWER_RATIO * stats.power * stats.damage) / enemy.maxHp);
  const push = (stats.knockback * weight * (1 - KNOCKBACK_DECAY)) / rush;
  // 弾になって飛んでいる間は、弱い当たりで止めない
  if (enemy.flying && push < lengthOf(enemy.vx, enemy.vy)) return;
  enemy.vx = dx * push;
  enemy.vy = dy * push;
  enemy.flying = push > BUMP_MIN_SPEED;
  enemy.chain = 0;
}

const BY_BOLT = { by: 'critPower' };
const BY_BUMP = { by: 'bump' };
const BY_BLAST = {};
const BY_BURST = { by: 'burst' };
const BY_HANE = { by: 'hane' };
const away = { distance: 0, dx: 0, dy: 0 };

// 外向きの向き。主人公に重なる敵は上へ。返す物は使い回すので、その場で値を取り出す
export function outward(run, enemy) {
  const ox = enemy.x - run.hero.x;
  const oy = enemy.y - run.hero.y;
  const distance = lengthOf(ox, oy);
  away.distance = distance;
  away.dx = distance > 0 ? ox / distance : 0;
  away.dy = distance > 0 ? oy / distance : -1;
  return away;
}

const AMOUNT_MAX = 1e300;

// hit の出来事は 1 tick・1 体に 1 つ。2 回目からは hits に足す
export function damage(run, enemy, amount, dx, dy, extra, hits = 1) {
  if (!hittable(run, enemy)) return;
  const { stats } = run;
  const big = enemy.kind !== 'monster';
  if (big) healByBigHit(run);
  let ratio = stats.damage * (1 + run.rage * stats['rage.damage']) * (1 + enemy.cracks * stats['shell.weaken']);
  if (big) ratio *= stats['big.damage'] * bonus(run, enemy.kind, 'damage');
  else {
    // 星の城より前は、大物への倍率をモンスターにも通す。通さないと、ステージ 7・8 でほとんど倒れない
    if (run.stageIndex < REBIRTH_STAGE) ratio *= Math.max(1, stats['big.damage'] * bonus(run, 'boss', 'damage') * (1 + run.cracked * stats['shell.weaken']));
    if (enemy.gold) ratio *= bonus(run, 'gold', 'damage');
  }
  if (run.lastStandTicks > 0) ratio *= stats['lastStand.damage'];
  if (enemy.frozen > 0) ratio *= stats['freeze.damage'];
  const before = enemy.hp;
  // 技の倍率が重なると数の上限を超え、0 と掛けて数でなくなることがある。
  // 桁（ratioCut）は量と掛ける前に外す。あとで外すと、その前に上限を超える
  const raw = Math.max(1, Math.round(Math.min(AMOUNT_MAX, amount) * (Math.min(AMOUNT_MAX, ratio) * run.weapon.ratioCut)));
  const dealt = Math.min(before, raw);
  const single = Math.max(1, Math.round(raw / hits));
  if (single > run.topHit) run.topHit = single;
  run.dealt[extra.by ?? 'ball'] += dealt;
  lose(run, enemy, dealt, single, dx, dy, extra, hits);
  if (big && stats['shell.weaken'] > 0) crack(run, enemy);
}

// HP を減らし、その割合のかけらを払い、出来事を残す
function lose(run, enemy, dealt, single, dx, dy, extra, hits) {
  const before = enemy.hp;
  let left = before - dealt;
  if (left < enemy.maxHp * 1e-12) left = 0;
  enemy.hp = left;
  const killed = left === 0;
  // 先に割る。掛けてから割ると、遠いステージで無限大になり、かけらが壊れる
  const lost = dealt / before;
  const part = killed ? enemy.worth : enemy.worth * lost;
  enemy.worth -= part;
  const units = killed ? enemy.units : enemy.units * lost;
  enemy.units -= units;
  run.starUnits += units;
  const gained = pay(run, extra.crit ? part * bonus(run, 'crit', 'shards') : part);
  let event = enemy.event;
  if (enemy.eventTick !== run.tick) {
    event = { type: 'hit', x: enemy.x, y: enemy.y, killed, kind: enemy.kind, dx, dy, gained, hits, damage: single, ball: extra.ball, crit: extra.crit, by: extra.by, gold: undefined };
    enemy.event = event;
    enemy.eventTick = run.tick;
    run.events.push(event);
  } else {
    event.hits += hits;
    event.damage = Math.max(event.damage, single);
    event.gained += gained;
    event.killed = killed;
    if (extra.crit) event.crit = true;
    if (extra.by && !event.by) event.by = extra.by;
  }
  if (killed) kill(run, enemy, event);
}

// 最大の HP の part 倍だけ削る。モンスターの HP が桁で重くなっても、同じように効く
export function cut(run, enemy, part, dx, dy) {
  if (!enemy.alive || !hittable(run, enemy)) return;
  const amount = Math.min(enemy.hp, enemy.maxHp * part);
  lose(run, enemy, amount, amount, dx, dy, BY_BLAST, 1);
}

// 大物が割れた勢いで、取り囲んだモンスターの HP を決まった割合だけ削り、外へ飛ばす。
// 先のステージのモンスターは、ふつうの攻撃では桁が足りず倒れない。割合なら、どの深さでも 3 回割れると倒れる。
// 飛ぶ距離は「吹っ飛ばし」で伸びる。
// 鉄球が当たるたびに飛ばすと、近づけなくなって噛まれない
function blast(run) {
  let nth = run.tick % BLAST.bulletEvery;
  const speed = ((BLAST.base + BLAST.perKnockback * run.stats.knockback) / run.view.scale) * (1 - KNOCKBACK_DECAY);
  for (const enemy of run.enemies) {
    if (!enemy.alive || enemy.kind !== 'monster') continue;
    const { distance, dx, dy } = outward(run, enemy);
    if (distance > BLAST.range / run.view.scale) continue;
    enemy.vx = dx * speed;
    enemy.vy = dy * speed;
    cut(run, enemy, BLAST.cut, dx, dy);
    if (!enemy.alive) continue;
    // 一部だけ、ほかの敵にぶつかる弾にする（ぶつかり連鎖）。増やすと、早く進みすぎて倒す数も減る
    nth += 1;
    if (nth % BLAST.bulletEvery === 0) {
      enemy.flying = true;
      enemy.chain = 0;
    }
  }
}

// 残りの HP が区切りを下回るたびに割れる
function crack(run, enemy) {
  const count = Math.round(run.stats['shell.count']);
  const first = run.stats['shell.first'] >= 1;
  const lost = 1 - enemy.hp / enemy.maxHp;
  while (enemy.cracks < count && lost >= (first ? enemy.cracks / count : (enemy.cracks + 1) / (count + 1))) {
    enemy.cracks += 1;
    if (enemy.cracks > run.cracked) run.cracked = enemy.cracks;
    run.blast = true;
    const { x, y, r } = enemy;
    run.events.push({ type: 'shellBreak', x, y, r, boss: enemy.kind === 'boss' });
    run.shellQueue.push({ x, y, r });
  }
}

function heal(run, amount) {
  const { hero } = run;
  const value = Math.max(0, Math.min(amount, hero.maxHp - hero.hp, run.healRoom));
  if (value === 0) return 0;
  hero.hp = toCents(hero.hp + value);
  run.healRoom -= value;
  run.healed += value;
  return value;
}

function kill(run, enemy, event) {
  const { stats } = run;
  const boss = enemy.kind === 'boss';
  remove(run, enemy);
  run.killed += enemy.stack;
  if (enemy.gold) run.golds += 1;
  if (stats['blow.damage'] > 0) run.charge = Math.min(1, run.charge + enemy.stack / stats['blow.kills']);
  if (enemy.gold) event.gold = true;
  if (enemy.kind !== 'monster') run.blast = true;
  if (boss) run.won = true;
  else if (stats['burst.chance'] > 0 && run.rng() < stats['burst.chance']) {
    addBurst(run, enemy, 0);
  }
  if (enemy.kind === 'wall') run.events.push({ type: 'wall', x: enemy.x, y: enemy.y, r: enemy.r });
  whenKilled(run, enemy);
  const amount = stats['heal.kill'] * enemy.stack * (enemy.fromShell ? stats['shell.heal'] : 1);
  const healed = heal(run, amount);
  if (stats['orb.damage'] > 0) overflow(run, amount - healed);
}

// last が 1 の弾けからは、もう一度の弾けは続かない
function addBurst({ bursts }, { x, y }, last) {
  if (bursts.count >= BURSTS_PER_TICK) {
    bursts.extra += 1;
    return;
  }
  bursts.x[bursts.count] = x;
  bursts.y[bursts.count] = y;
  bursts.last[bursts.count] = last;
  bursts.count += 1;
}

// かべ・ボスの前で止まっている間も回復する。上限が無いと耐え続けられる
function healByBigHit(run) {
  const { hero, stats } = run;
  const room = hero.maxHp * stats['heal.hitCap'] - run.bigHealed;
  run.bigHealed += heal(run, Math.min(stats['heal.kill'] * stats['heal.hit'], room));
}

// times は威力のほうに先に掛ける。倍率どうしを先に掛けると、遠いステージで数の上限を超える
export const share = (run, ratio, times = 1) => Math.max(1, Math.min(AMOUNT_MAX, Math.round(run.stats.power * times * ratio * run.stats['tech.damage'])));

// 回る速さで回数が増えない技の威力。稲妻・衝撃波・はね玉・巻きつく鎖だけが回る速さで何千倍にもなり、ほかの技が効かなくなるのを防ぐ
export const steady = (run, ratio) => share(run, ratio, Math.max(1, run.stats['ball.spin'] / TEMPO_SPIN));

// 鉄球が 1 回転するごとに 1 回。1 tick に何回転もしたら、その回数ぶんをまとめる
function wave(run) {
  const turns = Math.floor((run.angle - START_ANGLE) / TURN);
  const count = turns - run.waves;
  if (count <= 0) return;
  run.waves = turns;
  const { hero, stats } = run;
  const r = Math.min(stats.reach + stats['ball.radius'], run.view.h) + stats['wave.range'];
  run.events.push({ type: 'wave', x: hero.x, y: hero.y, r });
  const amount = share(run, stats['wave.damage']) * count;
  ring(run, r, amount, 'wave', count);
  if (stats['wave.echo'] < 1) return;
  // 速く回ると毎 tick 出るので、戻る波は 1 つにまとめる
  run.echo ??= { tick: run.tick + ECHO_TICKS, r, amount: 0, count: 0 };
  run.echo.amount += amount;
  run.echo.count += count;
}

function echo(run) {
  const { tick, r, amount, count } = run.echo;
  if (run.tick < tick) return;
  run.echo = null;
  run.events.push({ type: 'waveBack', x: run.hero.x, y: run.hero.y, r });
  ring(run, r, amount, 'wave', count);
}

// 主人公を中心にした輪の中の敵すべて
export function ring(run, radius, amount, by, hits = 1) {
  const extra = { by };
  for (const enemy of run.enemies) {
    if (!enemy.alive) continue;
    const { distance, dx, dy } = outward(run, enemy);
    if (distance - enemy.r <= radius) damage(run, enemy, amount, dx, dy, extra, hits);
  }
}

function stomp(run) {
  if (run.walking && run.stats['stomp.march'] < 1) {
    run.stoppedTicks = 0;
    return;
  }
  run.stoppedTicks += 1;
  const { hero, stats } = run;
  if (run.stoppedTicks < stats['stomp.interval']) return;
  run.stoppedTicks = 0;
  run.events.push({ type: 'stomp', x: hero.x, y: hero.y, r: stats['stomp.radius'] });
  ring(run, stats['stomp.radius'], steady(run, stats['stomp.damage']), 'stomp');
}

function chargeBlow(run) {
  const { blow, hero, stats } = run;
  if (blow) {
    if (run.tick < blow.tick) return;
    run.blow = null;
    area(run, blow.x, blow.y, stats['blow.radius'], steady(run, stats['blow.damage']), 'chargeBlow');
    if (stats['blow.again'] >= 1 && !blow.again) dropBlow(run, blow, true);
    return;
  }
  if (run.charge < 1) return;
  const target = run.bigs.find((e) => e.alive && touches(e, hero));
  if (!target) return;
  run.charge = 0;
  dropBlow(run, target, false);
}

function dropBlow(run, { x, y }, again) {
  run.blow = { x, y, tick: run.tick + CHARGE_BLOW_IMPACT_TICK, again };
  run.events.push({ type: 'chargeBlow', x, y });
}

// 総当たりを避けるため、升目に分ける。1 tick に 1 回、使うときに作る
function gridOf(run) {
  const { grid, enemies } = run;
  if (grid.tick === run.tick) return grid;
  grid.tick = run.tick;
  grid.head.fill(-1);
  for (let i = 0; i < enemies.length; i++) {
    const enemy = enemies[i];
    if (!enemy.alive || !hittable(run, enemy)) continue;
    const cell = cellY(grid, enemy.y) * grid.w + cellX(grid, enemy.x);
    grid.next[i] = grid.head[cell];
    grid.head[cell] = i;
  }
  return grid;
}

const cellX = (grid, x) => Math.min(grid.w - 1, Math.max(0, Math.floor((x - grid.x0) / BUMP_CELL)));
const cellY = (grid, y) => Math.min(grid.h - 1, Math.max(0, Math.floor((y - grid.y0) / BUMP_CELL)));

// (x, y) から range 以内に体がかかる敵。visit が true を返したら打ち切る
export function around(run, x, y, range, visit) {
  const grid = gridOf(run);
  const pad = range + WALL_RADIUS;
  const right = cellX(grid, x + pad);
  const bottom = cellY(grid, y + pad);
  for (let cy = cellY(grid, y - pad); cy <= bottom; cy++) {
    for (let cx = cellX(grid, x - pad); cx <= right; cx++) {
      for (let i = grid.head[cy * grid.w + cx]; i >= 0; i = grid.next[i]) {
        const enemy = run.enemies[i];
        if (!enemy.alive) continue;
        const near = range + enemy.r;
        if (square(enemy.x - x) + square(enemy.y - y) <= near * near && visit(enemy)) return;
      }
    }
  }
}

export function area(run, x, y, radius, amount, by) {
  const extra = { by };
  around(run, x, y, radius, (enemy) => {
    const { dx, dy } = outward(run, enemy);
    damage(run, enemy, amount, dx, dy, extra);
  });
}

// かべとボスを先に、次に近いモンスターを選ぶ
export function nearest(run, x, y, bigRange, monsterRange, skip) {
  let best = null;
  let bestScore = Infinity;
  for (const enemy of run.bigs) {
    if (!enemy.alive || !hittable(run, enemy) || skip.includes(enemy)) continue;
    const distance = lengthOf(enemy.x - x, enemy.y - y) - enemy.r;
    if (distance <= bigRange && distance < bestScore) {
      best = enemy;
      bestScore = distance;
    }
  }
  if (best) return best;
  // 近くから探し、いなければ広げる。範囲の中に 1 体でもいれば、それより近い敵は外にいない
  const grid = gridOf(run);
  for (let range = Math.min(NEAR_RANGE, monsterRange); ; range = Math.min(range * 3, monsterRange)) {
    const pad = range + WALL_RADIUS;
    const right = cellX(grid, x + pad);
    const bottom = cellY(grid, y + pad);
    bestScore = range;
    for (let cy = cellY(grid, y - pad); cy <= bottom; cy++) {
      for (let cx = cellX(grid, x - pad); cx <= right; cx++) {
        for (let i = grid.head[cy * grid.w + cx]; i >= 0; i = grid.next[i]) {
          const enemy = run.enemies[i];
          const near = bestScore + enemy.r;
          const gap = square(enemy.x - x) + square(enemy.y - y);
          if (!enemy.alive || (best ? gap >= near * near : gap > near * near) || skip.includes(enemy)) continue;
          best = enemy;
          bestScore = Math.sqrt(gap) - enemy.r;
        }
      }
    }
    if (best || range >= monsterRange) return best;
  }
}

function lightning(run, from, bolts) {
  const { stats } = run;
  const visited = [from];
  let at = from;
  for (let i = 0; i < stats['bolt.jumps']; i++) {
    at = nearest(run, at.x, at.y, stats['bolt.range'], stats['bolt.range'], visited);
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
  const amount = share(run, stats['bolt.damage']) * bolts;
  if (stats['bolt.back'] >= 1) {
    for (let i = targets.length - 1; i >= 0; i--) {
      points.push({ x: points[i].x + BACK_SHIFT, y: points[i].y + BACK_SHIFT });
      targets.push(targets[i]);
    }
  }
  run.events.push({ type: 'lightning', points });
  for (const enemy of targets) {
    if (!enemy.alive) continue;
    const { dx, dy } = outward(run, enemy);
    damage(run, enemy, amount, dx, dy, BY_BOLT);
  }
}

// 1 回吹っ飛ぶごとに当たるのは 1 体
function bump(run) {
  const { stats } = run;
  const amount = steady(run, stats['bump.damage']);
  for (const enemy of run.enemies) {
    if (!enemy.alive || !enemy.flying) continue;
    if (lengthOf(enemy.vx, enemy.vy) < BUMP_MIN_SPEED) {
      enemy.flying = false;
      continue;
    }
    const other = touching(run, enemy);
    if (!other) continue;
    enemy.flying = false;
    run.events.push({ type: 'chain', from: { x: enemy.x, y: enemy.y }, to: { x: other.x, y: other.y } });
    const big = other.kind !== 'monster';
    const { dx, dy } = outward(run, other);
    damage(run, other, big ? amount * stats['bump.big'] : amount, dx, dy, BY_BUMP);
    if (stats['bump.burst'] > 0 && run.rng() < stats['bump.burst']) addBurst(run, other, 0);
    if (big || !other.alive || enemy.chain + 1 >= stats['bump.chain']) continue;
    other.vx = enemy.vx * BUMP_CARRY;
    other.vy = enemy.vy * BUMP_CARRY;
    other.flying = true;
    other.chain = enemy.chain + 1;
  }
}

function touching(run, enemy) {
  let found = null;
  let seen = 0;
  around(run, enemy.x, enemy.y, enemy.r, (other) => {
    seen += 1;
    // 飛んで来た元へは当てない
    if (other !== enemy && (other.x - enemy.x) * enemy.vx + (other.y - enemy.y) * enemy.vy >= 0) found = other;
    return found !== null || seen >= BUMP_CANDIDATES;
  });
  return found;
}

// 弾けて倒れた敵も列に足されるので、count は処理の途中で増える
function explode(run) {
  const { bursts, stats } = run;
  const r = stats['burst.radius'];
  for (let k = 0; k < bursts.count; k++) {
    const x = bursts.x[k];
    const y = bursts.y[k];
    const targets = [];
    for (let i = 0; i < stats['burst.count']; i++) {
      const target = nearest(run, x, y, stats['burst.range'], BURST_MONSTER_RANGE, targets);
      if (!target) break;
      targets.push(target);
      // かべかボスがいれば、破片はそこだけへ飛ぶ
      if (target.kind !== 'monster') break;
    }
    run.events.push({ type: 'burst', x, y, r, shards: targets.map((t) => ({ x: t.x, y: t.y })) });
    // 上限を超えて弾けた分は、威力に足す
    const over = 1 + bursts.extra / BURSTS_PER_TICK;
    const shard = steady(run, stats['burst.shard'] * over);
    for (const enemy of targets) {
      if (!enemy.alive) continue;
      const { dx, dy } = outward(run, enemy);
      damage(run, enemy, shard, dx, dy, BY_BURST);
      if (stats['burst.again'] > 0 && !bursts.last[k] && run.rng() < stats['burst.again']) addBurst(run, enemy, 1);
    }
    area(run, x, y, r, steady(run, stats['burst.damage'] * over), 'burst');
  }
}

function launch(run, x, y, angle, life, power) {
  const speed = run.stats['hane.speed'] / run.view.scale;
  run.hane.push({
    id: run.nextId++, x, y, r: HANE_RADIUS, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed, life, power, last: null,
  });
}

// 鉄球の当たりがたまると小さい玉が飛び出し、見える範囲と敵で跳ね回る
function bounce(run) {
  const { stats, hero, view, hane } = run;
  const limit = Math.min(HANE_MAX, Math.round(stats['hane.count']));
  const every = stats['hane.every'];
  if (run.haneCharge >= every) {
    let n = Math.floor(run.haneCharge / every);
    run.haneCharge -= n * every;
    for (; n > 0 && hane.length < limit; n--) launch(run, hero.x, hero.y, run.rng() * TURN, stats['hane.life'], 1);
    if (n > 0) hane[hane.length - 1].power += n / limit;
  }
  const amount = share(run, stats['hane.damage']);
  const moving = hane.length;
  for (let i = 0; i < moving; i++) {
    const ball = hane[i];
    ball.life -= 1;
    ball.x += ball.vx;
    ball.y += ball.vy;
    let bounced = false;
    if ((ball.x < view.x0 && ball.vx < 0) || (ball.x > view.x0 + view.w && ball.vx > 0)) {
      ball.vx = -ball.vx;
      bounced = true;
    }
    if ((ball.y < view.y0 && ball.vy < 0) || (ball.y > view.y0 + view.h && ball.vy > 0)) {
      ball.vy = -ball.vy;
      bounced = true;
    }
    let target = null;
    around(run, ball.x, ball.y, ball.r, (enemy) => {
      if (enemy !== ball.last) target = enemy;
      return target !== null;
    });
    if (target) {
      ball.last = target;
      const nx = ball.x - target.x;
      const ny = ball.y - target.y;
      const length = lengthOf(nx, ny) || 1;
      const toward = (ball.vx * nx + ball.vy * ny) / length;
      if (toward < 0) {
        ball.vx -= (2 * toward * nx) / length;
        ball.vy -= (2 * toward * ny) / length;
      }
      const { dx, dy } = outward(run, target);
      damage(run, target, amount * ball.power, dx, dy, BY_HANE);
      bounced = true;
      if (hane.length < limit && run.rng() < stats['hane.split']) {
        launch(run, ball.x, ball.y, Math.atan2(ball.vy, ball.vx) + Math.PI / 3, ball.life, ball.power);
      }
    }
    if (bounced) run.events.push({ type: 'haneHit', x: ball.x, y: ball.y });
  }
  run.hane = hane.filter((ball) => ball.life > 0);
}

// 落ちる先は、かべかボス。いなければ敵のどれか
function aim(run) {
  const big = run.bigs.find((e) => e.alive && hittable(run, e));
  if (big) return { x: big.x, y: big.y };
  const from = Math.floor(run.rng() * run.enemies.length);
  for (let n = 0; n < run.enemies.length; n++) {
    const enemy = run.enemies[(from + n) % run.enemies.length];
    if (enemy.alive && hittable(run, enemy)) return { x: enemy.x, y: enemy.y };
  }
  return { x: run.hero.x, y: run.hero.y - run.stats.reach };
}

function drop(run, tx, ty, total, power, child) {
  const limit = child ? STARS_MAX : Math.min(STARS_MAX, Math.round(run.stats['star.max']));
  if (run.stars.length >= limit) {
    run.stars[run.stars.length - 1].power += power;
    return;
  }
  run.stars.push({
    id: run.nextId++, x: tx, y: ty - run.view.h * STAR_DROP, r: run.stats['star.radius'], tx, ty, ticks: 0, total, power, child,
  });
}

// かけらがたまるたびに星が落ちる。ticks は落ち始めてからの tick で、total で着く
function starfall(run) {
  const { stats } = run;
  const falling = run.stars;
  run.stars = [];
  const landed = [];
  for (const star of falling) {
    star.ticks += 1;
    if (star.ticks >= star.total) landed.push(star);
    else {
      star.y = star.ty - run.view.h * STAR_DROP * (1 - star.ticks / star.total);
      run.stars.push(star);
    }
  }
  for (const star of landed) {
    run.events.push({ type: 'star', x: star.tx, y: star.ty, r: star.r });
    area(run, star.tx, star.ty, star.r, steady(run, stats['star.damage']) * star.power, 'star');
    if (star.child || stats['star.split'] < 1) continue;
    for (const side of [-1, 1]) {
      drop(run, star.tx + side * star.r * 1.5, star.ty, STAR_CHILD_TICKS, star.power * stats['star.splitDamage'], true);
    }
  }
  const every = stats['star.every'];
  let n = Math.floor(run.starUnits / every);
  if (n <= 0) return;
  run.starUnits -= n * every;
  const limit = Math.min(STARS_MAX, Math.round(stats['star.max']));
  for (; n > 0 && run.stars.length < limit; n--) {
    const { x, y } = aim(run);
    drop(run, x, y, STAR_TICKS, 1, false);
  }
  if (n > 0) run.stars[run.stars.length - 1].power += n;
}
