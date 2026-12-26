import { STAGES, UPGRADES, COST_BASE, COST_GROWTH, BLADE } from './data.js';

export function newSave() {
  return { version: 1, shards: 0, levels: { reach: 0, arc: 0, power: 0, speed: 0 }, stage: 0, cleared: false, attempts: 0 };
}

const isCount = (value) => Number.isInteger(value) && value >= 0;

export function isValidSave(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    value.version === 1 &&
    isCount(value.shards) &&
    typeof value.levels === 'object' &&
    value.levels !== null &&
    UPGRADES.every(({ id, maxLevel }) => isCount(value.levels[id]) && value.levels[id] <= maxLevel) &&
    isCount(value.stage) &&
    value.stage < STAGES.length &&
    typeof value.cleared === 'boolean' &&
    isCount(value.attempts)
  );
}

export function upgradeCost(save, id) {
  const level = save.levels[id];
  if (level >= UPGRADES.find((u) => u.id === id).maxLevel) return null;
  return Math.round(COST_BASE * COST_GROWTH ** level);
}

export function buyUpgrade(save, id) {
  const cost = upgradeCost(save, id);
  if (cost === null || save.shards < cost) return false;
  save.shards -= cost;
  save.levels[id] += 1;
  return true;
}

export function applyResult(save, result) {
  save.shards += result.shards;
  save.attempts += 1;
  if (!result.won || result.stage !== save.stage) return;
  if (save.stage === STAGES.length - 1) save.cleared = true;
  else save.stage += 1;
}

export function bladeStats({ reach, arc, power, speed }) {
  return {
    reach: BLADE.reach * BLADE.reachGrowth ** reach,
    arc: (Math.min(360, BLADE.arcDegrees * BLADE.arcGrowth ** arc) * Math.PI) / 180,
    power: Math.round(BLADE.power * BLADE.powerGrowth ** power),
    knockback: BLADE.knockback * BLADE.knockbackGrowth ** power,
    interval: Math.round(BLADE.intervalTicks / BLADE.speedGrowth ** speed),
    visual: {
      trailWidth: BLADE.trailWidth * BLADE.trailWidthGrowth ** power,
      shake: BLADE.shake + BLADE.shakePerPower * power,
      particles: BLADE.particles + BLADE.particlesPerPower * power,
      afterimages: BLADE.afterimages + speed,
    },
  };
}
