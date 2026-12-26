import { STAGES, UPGRADES } from './data.js';
import { newSave, upgradeCost, buyUpgrade, applyResult } from './meta.js';
import { createRun, step, resultOf } from './run.js';

const MAX_ATTEMPTS = STAGES.length * 6;
const SEEDS_PER_GAME = 1000;

export function botInput(run) {
  let target = null;
  let nearest = Infinity;
  for (const enemy of run.enemies) {
    if (!enemy.alive) continue;
    const distance = Math.hypot(enemy.x - run.hero.x, enemy.y - run.hero.y);
    if (distance < nearest) {
      nearest = distance;
      target = enemy;
    }
  }
  return target ? { pressed: true, x: target.x, y: target.y } : { pressed: true, x: run.hero.x, y: 0 };
}

export function playRun(stageIndex, levels, seed) {
  const run = createRun(stageIndex, levels, seed);
  while (!run.ended) step(run, botInput(run));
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

export function playThrough(seed, buy = buyCheapestWhileAffordable) {
  const save = newSave();
  const attempts = [];
  while (!save.cleared && attempts.length < MAX_ATTEMPTS) {
    const result = playRun(save.stage, save.levels, seed * SEEDS_PER_GAME + attempts.length);
    attempts.push({ stage: result.stage, won: result.won, shards: result.shards, ticks: result.ticks });
    applyResult(save, result);
    buy(save);
  }
  return { attempts, cleared: save.cleared };
}
