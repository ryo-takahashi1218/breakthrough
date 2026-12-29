import { UPGRADES, REBIRTH_STAGE } from './data.js';
import { newSave, upgradeCost, buyUpgrade, buyCheapest, applyResult } from './meta.js';
import { createRun, step, resultOf } from './run.js';
import { createRng } from './rng.js';

const MAX_ATTEMPTS = 200;
const SEEDS_PER_GAME = 1000;

export function playRun(stageIndex, levels, seed, rebirths = 0) {
  const run = createRun(stageIndex, levels, seed, rebirths);
  while (!run.ended) step(run);
  return resultOf(run);
}

export const buyCheapestWhileAffordable = buyCheapest;

const affordable = (save) => UPGRADES.filter(({ id }) => {
  const cost = upgradeCost(save, id);
  return cost !== null && cost <= save.shards;
});

// favorite は 10 分の 1 の値段に見えているつもりで選ぶ
export function buyBiased(favorite) {
  return (save) => {
    for (let list = affordable(save); list.length; list = affordable(save)) {
      const score = ({ id }) => upgradeCost(save, id) * (id === favorite ? 0.1 : 1);
      buyUpgrade(save, list.reduce((a, b) => (score(b) < score(a) ? b : a)).id);
    }
  };
}

export function buyRandom(seed) {
  const rng = createRng(seed);
  return (save) => {
    for (let list = affordable(save); list.length; list = affordable(save)) {
      buyUpgrade(save, list[Math.floor(rng() * list.length)].id);
    }
  };
}

export function buyByPriority(order) {
  return (save) => {
    while (order.some((id) => buyUpgrade(save, id)));
  };
}

export function shuffledIds(seed) {
  const rng = createRng(seed);
  const ids = UPGRADES.map((u) => u.id);
  for (let i = ids.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  return ids;
}

const boughtLevels = (save) => Object.values(save.levels).reduce((a, b) => a + b, 0);

// 越えたステージの数
export const passed = (save) =>
  (save.rebirths === 0 && save.cleared ? REBIRTH_STAGE : save.stage);

// ステージを until 個越えるまで遊ぶ。save は書き換える
export function playThrough(seed, buy = buyCheapestWhileAffordable, save = newSave(), until = REBIRTH_STAGE) {
  buy(save);
  const attempts = [];
  while (passed(save) < until && attempts.length < MAX_ATTEMPTS) {
    const result = playRun(save.stage, save.levels, seed * SEEDS_PER_GAME + save.attempts, save.rebirths);
    // bought は、この挑戦を始めたときに持っていた段の合計
    attempts.push({
      stage: result.stage, won: result.won, shards: result.shards, ticks: result.ticks, progress: result.progress, dealt: result.dealt, killed: result.killed,
      bought: boughtLevels(save),
    });
    applyResult(save, result);
    buy(save);
  }
  return { attempts, cleared: passed(save) >= until, save };
}
