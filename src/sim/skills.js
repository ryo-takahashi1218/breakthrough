import { HERO } from './data.js';
import { area, around, cut, damage, lengthOf, nearest, outward, ring, share, steady } from './run.js';

// 止められてから、うずと霜が始まるまでの tick と、霜の間隔
const VORTEX_DELAY = 30;
const FREEZE_DELAY = 60;
const FREEZE_INTERVAL = 240;
// うずが敵を集める、主人公からの距離
const VORTEX_INNER = 120;
export const WRAPS_FULL = 5;
const WHIP_TARGETS = 5;
const WHIP_RANGE = 260;
const WHIP_SHARE = 0.5;
const ORB_GAP_TICKS = 60;
const BOULDERS_MAX = 6;
const BOULDER_SPEED = 5;
const BOULDER_TOP = 60;
const BOULDER_SIDE = 40;
const BOULDER_BIG = 10;
const BLAST_RADIUS = 40;
// 1 tick の数の上限。超えた範囲ダメージは、最後の 1 つの威力に足す
const BLASTS_PER_TICK = 12;
const SPREADS_PER_TICK = 8;
const SPREAD_RANGE = 60;
const START_BOOM_TICK = 30;

const BY_BIND = { by: 'bind' };
const BY_ORB = { by: 'lifeOrb' };
const BY_BOULDER = { by: 'boulder' };
const BY_BURN = { by: 'burn' };

export const skillState = () => ({
  haltTicks: 0,
  orbs: [],
  orbCharge: 0,
  orbTick: -ORB_GAP_TICKS,
  orbTargets: [],
  boulders: [],
  blasts: [],
  spreads: 0,
  revived: 0,
  rushing: false,
});

export const enemySkillState = () => ({ frozen: 0, burn: 0, wraps: 0, bindHits: 0, rolled: 0 });

export function clearEnemy(enemy) {
  enemy.frozen = 0;
  enemy.burn = 0;
  enemy.wraps = 0;
  enemy.bindHits = 0;
  enemy.rolled = 0;
}

const reachOfView = ({ view }) => lengthOf(view.w, view.h);

// 威力がこの値の爆発は、モンスターの HP をすべて削る。威力だけでは、先のステージで桁が足りない
const BOOM_FULL = 600;

// 見える範囲の敵すべてに当てる
export function boom(run, ratio, by) {
  run.events.push({ type: 'boom', x: run.hero.x, y: run.hero.y, r: reachOfView(run) });
  ring(run, reachOfView(run), steady(run, ratio), by);
  for (const enemy of run.enemies) {
    if (!enemy.alive || enemy.kind !== 'monster') continue;
    const { dx, dy } = outward(run, enemy);
    cut(run, enemy, ratio / BOOM_FULL, dx, dy);
  }
}

export function useSkills(run) {
  const { stats } = run;
  run.spreads = 0;
  if (run.tick === START_BOOM_TICK && stats['start.boom'] > 0) boom(run, stats['start.boom'], 'startBoom');
  run.haltTicks = run.walking ? 0 : run.haltTicks + 1;
  if (run.orbTargets.length > 0) strikeByOrbs(run);
  if (stats['vortex.pull'] > 0) vortex(run);
  if (stats['freeze.ticks'] > 0) freeze(run);
  if (run.boulders.length > 0) roll(run);
  if (stats['burn.damage'] > 0) burn(run);
}

/* 巻きつく鎖 */

export function wrap(run, enemy, passes) {
  const { stats } = run;
  const full = stats['bind.hits'] * WRAPS_FULL;
  enemy.bindHits += passes;
  const times = Math.floor(enemy.bindHits / full);
  // 引き算で余りを出すと、当たりが 1e16 回を超えたときの丸めの誤差が、とほうもない本数になる
  enemy.bindHits %= full;
  enemy.wraps = Math.floor(enemy.bindHits / stats['bind.hits']);
  if (times === 0) return;
  const { x, y, r } = enemy;
  const amount = share(run, stats['bind.damage']) * times;
  const whips = [];
  if (stats['bind.whip'] >= 1) {
    const targets = [enemy];
    for (let i = 0; i < WHIP_TARGETS; i++) {
      const target = nearest(run, x, y, WHIP_RANGE, WHIP_RANGE, targets);
      if (!target) break;
      targets.push(target);
      whips.push({ x: target.x, y: target.y });
    }
    for (const target of targets.slice(1)) strike(run, target, Math.round(amount * WHIP_SHARE), BY_BIND);
  }
  run.events.push({ type: 'bind', x, y, r, points: whips });
  strike(run, enemy, amount, BY_BIND);
}

function strike(run, enemy, amount, extra) {
  if (!enemy.alive) return;
  const { dx, dy } = outward(run, enemy);
  damage(run, enemy, amount, dx, dy, extra);
}

/* うずまき */

function vortex(run) {
  const { stats, hero, view, enemies } = run;
  const since = run.haltTicks - VORTEX_DELAY;
  if (since < 0) return;
  const interval = Math.round(stats['vortex.interval']);
  const phase = since % interval;
  if (phase >= stats['vortex.time']) return;
  const inner = Math.min(stats.reach, VORTEX_INNER / view.scale);
  const outer = inner + stats['vortex.radius'] / view.scale;
  if (phase === 0) run.events.push({ type: 'vortex', x: hero.x, y: hero.y, r: outer, ticks: Math.min(interval, stats['vortex.time']) });
  const pull = stats['vortex.pull'] / view.scale;
  for (const enemy of enemies) {
    if (!enemy.alive || enemy.kind !== 'monster' || enemy.flying) continue;
    const dx = enemy.x - hero.x;
    const dy = enemy.y - hero.y;
    const distance = lengthOf(dx, dy);
    if (distance <= inner || distance > outer) continue;
    const to = Math.max(inner, distance - pull) / distance;
    enemy.x = hero.x + dx * to;
    enemy.y = hero.y + dy * to;
  }
}

/* 命の玉 */

// かべ・ボスに当てた回復では増やさない。止まっている間に補えると、耐え続けられる
export function overflow(run, amount) {
  const { stats, hero, orbs } = run;
  if (hero.hp < hero.maxHp || amount <= 0) return;
  run.orbCharge = Math.min(stats['orb.need'], run.orbCharge + amount / hero.maxHp);
  if (run.orbCharge < stats['orb.need'] || orbs.length >= Math.round(stats['orb.count']) || run.tick - run.orbTick < ORB_GAP_TICKS) return;
  run.orbCharge = 0;
  run.orbTick = run.tick;
  orbs.push(Math.round(stats['orb.guard']));
}

// 噛みつきを 1 回防いだら true
export function guard(run, enemy) {
  const { orbs } = run;
  if (orbs.length === 0) return false;
  orbs[orbs.length - 1] -= 1;
  if (orbs[orbs.length - 1] <= 0) orbs.pop();
  run.orbTargets.push(enemy);
  run.events.push({ type: 'lifeOrb', from: { x: run.hero.x, y: run.hero.y }, to: { x: enemy.x, y: enemy.y } });
  return true;
}

function strikeByOrbs(run) {
  const amount = steady(run, run.stats['orb.damage']);
  for (const enemy of run.orbTargets) strike(run, enemy, amount, BY_ORB);
  run.orbTargets.length = 0;
}

/* 転がる大岩 */

export function dropBoulders(run, { x, y }) {
  const count = Math.round(run.stats['boulder.count']);
  for (let i = 0; i < count && run.boulders.length < BOULDERS_MAX; i++) {
    run.boulders.push({ id: run.nextId++, x: x + (count > 1 ? (i * 2 - 1) * BOULDER_SIDE : 0), y, r: run.stats['boulder.radius'], turn: 0 });
  }
}

function roll(run) {
  const { view, stats, boulders } = run;
  const amount = steady(run, stats['boulder.damage']);
  const top = view.y0 + BOULDER_TOP / view.scale;
  let kept = 0;
  for (const rock of boulders) {
    const speed = BOULDER_SPEED / view.scale;
    rock.y = Math.max(top, rock.y - speed);
    rock.turn += speed / rock.r;
    // 大物の体は大きいので、升目では拾わずに直接比べる
    const big = run.bigs.find((e) => e.alive && lengthOf(e.x - rock.x, e.y - rock.y) <= e.r + rock.r);
    if (big) {
      run.events.push({ type: 'boulder', x: rock.x, y: rock.y, r: rock.r });
      strike(run, big, amount * BOULDER_BIG, BY_BOULDER);
      continue;
    }
    around(run, rock.x, rock.y, rock.r, (enemy) => {
      if (enemy.rolled === rock.id) return;
      enemy.rolled = rock.id;
      strike(run, enemy, amount, BY_BOULDER);
    });
    boulders[kept++] = rock;
  }
  boulders.length = kept;
}

/* 凍る輪 */

function freeze(run) {
  const { stats, hero, view } = run;
  const since = run.haltTicks - FREEZE_DELAY;
  if (since < 0 || since % FREEZE_INTERVAL !== 0) return;
  const r = stats['freeze.radius'] / view.scale;
  run.events.push({ type: 'freeze', x: hero.x, y: hero.y, r });
  for (const enemy of run.enemies) {
    if (enemy.alive && lengthOf(enemy.x - hero.x, enemy.y - hero.y) - enemy.r <= r) enemy.frozen = Math.round(stats['freeze.ticks']);
  }
}

/* 燃えうつり */

export function ignite(run, enemy) {
  const limit = enemy.kind === 'monster' ? 1 : Math.round(run.stats['burn.stack']);
  if (enemy.burn < limit) enemy.burn += 1;
}

// 同じ tick に全部が燃えないように、敵の番号でずらす
function burn(run) {
  const { enemies, stats } = run;
  const interval = Math.round(stats['burn.interval']);
  const amount = steady(run, stats['burn.damage']);
  for (let i = interval - 1 - (run.tick % interval); i < enemies.length; i += interval) {
    const enemy = enemies[i];
    if (enemy.alive && enemy.burn > 0) strike(run, enemy, amount * enemy.burn, BY_BURN);
  }
}

function spread(run, from) {
  if (run.spreads >= SPREADS_PER_TICK) return;
  run.spreads += 1;
  let left = Math.round(run.stats['burn.spread']);
  around(run, from.x, from.y, SPREAD_RANGE / run.view.scale, (enemy) => {
    if (enemy === from || enemy.burn > 0) return false;
    ignite(run, enemy);
    run.events.push({ type: 'burn', from: { x: from.x, y: from.y }, to: { x: enemy.x, y: enemy.y } });
    left -= 1;
    return left <= 0;
  });
}

/* 倒れたときの範囲ダメージ */

export function whenKilled(run, enemy) {
  const { stats } = run;
  if (enemy.kind === 'wall' && stats['boulder.damage'] > 0) dropBoulders(run, enemy);
  if (enemy.frozen > 0 && stats['freeze.shatter'] > 0) blast(run, enemy, stats['freeze.shatter'], 'iceShard');
  if (enemy.burn === 0) return;
  if (stats['burn.blast'] > 0) blast(run, enemy, stats['burn.blast'], 'burnBlast');
  spread(run, enemy);
}

function blast({ blasts }, { x, y }, ratio, type) {
  if (blasts.length < BLASTS_PER_TICK) blasts.push({ x, y, ratio, type });
  else blasts[blasts.length - 1].ratio += ratio;
}

// 巻き込まれて倒れた敵の分は、次の tick に回す
export function explodeBlasts(run) {
  const blasts = run.blasts;
  if (blasts.length === 0) return;
  run.blasts = [];
  for (const { x, y, ratio, type } of blasts) {
    const r = BLAST_RADIUS / run.view.scale;
    run.events.push({ type, x, y, r });
    area(run, x, y, r, steady(run, ratio), type);
  }
}

/* 挑戦の始めと、倒れたとき */

export function revive(run) {
  const { hero, stats } = run;
  if (run.revived >= Math.round(stats['revive.count'])) return false;
  run.revived += 1;
  hero.hp = Math.round(hero.maxHp * stats['revive.hp']);
  run.events.push({ type: 'revive', x: hero.x, y: hero.y });
  return true;
}

// 最初のかべまで駆けぬける間、ぶつかった敵を横へはね飛ばす
export function trample(run) {
  const { hero } = run;
  const push = 14 / run.view.scale;
  for (const enemy of run.enemies) {
    if (!enemy.alive || enemy.kind !== 'monster') continue;
    const dx = enemy.x - hero.x;
    if (lengthOf(dx, enemy.y - hero.y) > enemy.r + HERO.r + 12) continue;
    enemy.vx = dx < 0 ? -push : push;
    enemy.vy = push * 0.4;
  }
}
