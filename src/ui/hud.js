import { POP_TICKS } from './effects.js';
import { formatCount } from './format.js';

const POP_SCALE = 0.3;
const LOW_HP = 0.35;

export function createHud(root) {
  const stage = root.querySelector('#hud-stage');
  const hp = root.querySelector('#hud-hp i');
  const foes = root.querySelector('#hud-foes i');
  const wallet = root.querySelector('#hud-shards');
  const count = root.querySelector('#hud-shard-count');
  const shown = { stage: null, hp: null, foes: null, shards: null, pop: null };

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
  const applyFoes = (value) => { foes.style.transform = `scaleX(${value})`; };
  const applyShards = (value) => {
    count.textContent = formatCount(value);
    count.setAttribute('aria-label', value);
  };
  const applyPop = (value) => { wallet.style.transform = value === 0 ? '' : `scale(${1 + POP_SCALE * (value / POP_TICKS)})`; };

  return {
    gem: root.querySelector('.gem'),
    // 飛んでいる途中のかけらは、着くまで数字に足さない
    show(run, fx, shardsBefore) {
      change('stage', run.stage.name, applyStage);
      change('hp', run.hero.hp / run.hero.maxHp, applyHp);
      change('foes', (run.total - run.killed) / run.total, applyFoes);
      change('shards', shardsBefore + run.shards - fx.shardsInFlight, applyShards);
      change('pop', fx.popTicks, applyPop);
    },
  };
}
