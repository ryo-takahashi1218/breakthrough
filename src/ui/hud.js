import { HERO, WALL_RADIUS } from '../sim/data.js';
import { SPECIALS } from './specials.js';
import { POP_TICKS } from './effects.js';
import { formatNumber } from './format.js';
import { bossNameOf } from './palette.js';

const POP_SCALE = 0.3;
const LOW_HP = 0.35;

export function createHud(root) {
  const stage = root.querySelector('#hud-stage');
  const hp = root.querySelector('#hud-hp i');
  const hpName = root.querySelector('#hud-hp b');
  const road = root.querySelector('#hud-road');
  const roadFill = road.querySelector(':scope > i');
  const marks = root.querySelector('#hud-marks');
  const bossBar = root.querySelector('#hud-boss');
  const bossFill = bossBar.querySelector('i');
  const bossName = bossBar.querySelector('b');
  const wallet = root.querySelector('#hud-shards');
  const count = root.querySelector('#hud-shard-count');
  const special = root.querySelector('#hud-special');
  const rate = root.querySelector('#hud-rate');
  const applyRate = (value) => { rate.textContent = value > 0 ? `+${formatNumber(value, 3, Math.floor, current.stage.purse)}/秒` : ''; };
  const shown = { tired: null, kills: null, rate: null, plan: null, stage: null, hp: null, road: null, passed: null, boss: null, roadHidden: null, bossHp: null, shards: null, pop: null };
  let walls = [];
  let current = null;
  // 表示するかけらから外してある桁
  let purse = 0;

  const change = (key, value, apply) => {
    if (shown[key] === value) return;
    shown[key] = value;
    apply(value);
  };
  const applyStage = (value) => { stage.textContent = value; };
  const applyHp = (value) => {
    hp.style.transform = `scaleX(${value})`;
    hp.classList.toggle('low', value <= LOW_HP);
  };
  const applyTired = (value) => {
    hp.classList.toggle('tired', value);
    hpName.textContent = value ? 'HP　疲れた！' : 'HP';
  };
  const applyRoad = (value) => { roadFill.style.transform = `scaleX(${value})`; };
  // かべの印は、主人公がそのかべの前に着くときの進み具合に置く
  const applyPlan = (plan) => {
    const run = current;
    walls = plan.filter((item) => item.kind === 'wall').map((item) => {
      const at = (HERO.y - WALL_RADIUS - HERO.r - item.y) / run.length;
      const mark = document.createElement('i');
      mark.style.left = `${at * 100}%`;
      return { at, mark };
    });
    const goal = document.createElement('i');
    goal.className = 'goal';
    marks.replaceChildren(...walls.map(({ mark }) => mark), goal);
    bossName.textContent = bossNameOf(run.stage);
    special.hidden = !run.special;
    special.textContent = SPECIALS[run.special]?.mark ?? '';
    shown.passed = null;
    shown.kills = null;
  };
  const applyKills = (value) => { if (value > 0) special.textContent = `${SPECIALS.march.mark}　${formatNumber(value)} 体`; };
  const applyPassed = (count) => walls.forEach(({ mark }, i) => mark.classList.toggle('passed', i < count));
  const applyBoss = (value) => { bossBar.hidden = !value; };
  const applyRoadHidden = (value) => { road.hidden = value; };
  const applyBossHp = (value) => { bossFill.style.transform = `scaleX(${value})`; };
  const applyShards = (value) => {
    count.textContent = formatNumber(value, 4, Math.floor, purse);
    wallet.classList.toggle('long', count.textContent.length > 6);
    count.setAttribute('aria-label', purse ? count.textContent : value);
  };
  const applyPop = (value) => { wallet.style.transform = value === 0 ? '' : `scale(${1 + POP_SCALE * (value / POP_TICKS)})`; };

  return {
    gem: root.querySelector('.gem'),
    show(run, fx, before) {
      current = run;
      change('plan', run.plan, applyPlan);
      change('stage', run.stage.name, applyStage);
      change('hp', run.hero.hp / run.hero.maxHp, applyHp);
      change('tired', run.tired > 0, applyTired);
      const progress = Math.min(1, run.walked / run.length);
      change('road', progress, applyRoad);
      // 印を過ぎた扱いにするのは、かべを壊して先へ進んでから
      const passed = walls.filter(({ at }) => progress > at + 0.01).length;
      change('passed', passed, applyPassed);
      const fighting = run.bossSeen && !run.won;
      change('boss', fighting, applyBoss);
      // 視界が広いと、かべがまだ残っているうちからボスが見える。進んでいるのが分かるように、抜けるまでは道のりも出す
      change('roadHidden', fighting && passed === walls.length, applyRoadHidden);
      if (fighting) change('bossHp', run.boss.hp / run.boss.maxHp, applyBossHp);
      const shared = Math.max(before.purse, run.stage.purse);
      if (shared !== purse) shown.shards = null;
      purse = shared;
      change('shards', before.shards * 10 ** (before.purse - purse) + Math.floor(fx.shownShards) * 10 ** (run.stage.purse - purse), applyShards);
      change('pop', fx.popTicks, applyPop);
      // 毎 tick 書き換えると読めないので、4 分の 1 秒ごとにする
      if (fx.wallTicks % 15 === 0 || fx.wallTicks < 2) change('rate', Math.floor(fx.rate), applyRate);
      if (run.special === 'march' && fx.wallTicks % 6 === 0) change('kills', run.killed, applyKills);
    },
  };
}
