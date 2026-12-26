import { STAGES, UPGRADES } from './data.js';
import { newSave, upgradeCost, buyUpgrade, applyResult } from './meta.js';
import { createRun, step, resultOf } from './run.js';
import { createRng } from './rng.js';

const MAX_ATTEMPTS = STAGES.length * 8;
const SEEDS_PER_GAME = 1000;

export function playRun(stageIndex, levels, seed) {
  const run = createRun(stageIndex, levels, seed);
  while (!run.ended) step(run);
  return resultOf(run);
}

function buyWhileAffordable(save, preference) {
  while (preference(save).some((id) => buyUpgrade(save, id)));
}

export function buyCheapestWhileAffordable(save) {
  const costOf = (id) => upgradeCost(save, id) ?? Infinity;
  buyWhileAffordable(save, () => UPGRADES.map((u) => u.id).sort((a, b) => costOf(a) - costOf(b)));
}

export function buyByPriority(order) {
  return (save) => buyWhileAffordable(save, () => order);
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

export function playThrough(seed, buy = buyCheapestWhileAffordable, save = newSave()) {
  buy(save);
  const attempts = [];
  while (!save.cleared && attempts.length < MAX_ATTEMPTS) {
    const result = playRun(save.stage, save.levels, seed * SEEDS_PER_GAME + attempts.length);
    attempts.push({ stage: result.stage, won: result.won, shards: result.shards, ticks: result.ticks });
    // bought は、この挑戦を始めたときに持っていた段の合計
    attempts[attempts.length - 1].bought = boughtLevels(save);
    applyResult(save, result);
    buy(save);
  }
  return { attempts, cleared: save.cleared };
}
