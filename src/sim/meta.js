import {
  STAGES, UPGRADES, BLADE, OLD_UPGRADES, OLD_COST_BASE, OLD_COST_GROWTH, HERO_HP, TICKS_PER_SECOND,
} from './data.js';

const noLevels = () => Object.fromEntries(UPGRADES.map(({ id }) => [id, 0]));

export function newSave() {
  return { version: 2, shards: 0, levels: noLevels(), stage: 0, cleared: false, attempts: 0 };
}

const isCount = (value) => Number.isInteger(value) && value >= 0;

const MAX_LEVELS = { 1: OLD_UPGRADES, 2: Object.fromEntries(UPGRADES.map((u) => [u.id, u.maxLevel])) };

export function isValidSave(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    (value.version === 1 || value.version === 2) &&
    isCount(value.shards) &&
    typeof value.levels === 'object' &&
    value.levels !== null &&
    Object.entries(MAX_LEVELS[value.version]).every(([id, max]) => isCount(value.levels[id]) && value.levels[id] <= max) &&
    isCount(value.stage) &&
    value.stage < STAGES.length &&
    typeof value.cleared === 'boolean' &&
    isCount(value.attempts)
  );
}

function oldSpent(levels) {
  let sum = 0;
  for (const id of Object.keys(OLD_UPGRADES)) {
    for (let level = 0; level < levels[id]; level++) sum += Math.round(OLD_COST_BASE * OLD_COST_GROWTH ** level);
  }
  return sum;
}

export function upgradeOldSave(save) {
  const next = save.version === 1
    ? { ...save, version: 2, shards: save.shards + oldSpent(save.levels), levels: noLevels() }
    : save;
  // ステージが少なかった版でクリア済みの保存データは、増えたステージから続ける
  if (!next.cleared || next.stage >= STAGES.length - 1) return next;
  return { ...next, stage: next.stage + 1, cleared: false };
}

export function upgradeCost(save, id) {
  const level = save.levels[id];
  const { maxLevel, costBase, costGrowth } = UPGRADES.find((u) => u.id === id);
  if (level >= maxLevel) return null;
  return Math.round(costBase * costGrowth ** level);
}

export function buyUpgrade(save, id) {
  const cost = upgradeCost(save, id);
  if (cost === null || save.shards < cost) return false;
  save.shards -= cost;
  save.levels[id] += 1;
  return true;
}

// 実際に増えたかけらの数を返す
export function applyResult(save, result) {
  const before = save.shards;
  save.shards += result.shards;
  save.attempts += 1;
  // 初めての負けで何も買えないと、強くなる遊びに入れない
  if (!result.won && Object.values(save.levels).every((level) => level === 0)) {
    save.shards = Math.max(save.shards, Math.min(...UPGRADES.map((u) => u.costBase)));
  }
  const earned = save.shards - before;
  if (!result.won || result.stage !== save.stage) return earned;
  if (save.stage === STAGES.length - 1) save.cleared = true;
  else save.stage += 1;
  return earned;
}

export function bladeStats(levels) {
  const { reach, width, spin, blades, power, critChance, critPower, knockback, hp, heal, shards, bossShards } = levels;
  return {
    reach: BLADE.reach * BLADE.reachGrowth ** reach,
    count: 1 + blades,
    spin: (Math.PI * 2 * BLADE.turnsPerSecond * BLADE.spinGrowth ** spin) / TICKS_PER_SECOND,
    power: Math.round(BLADE.power * BLADE.powerGrowth ** power * (1 + BLADE.widthPower * width)),
    knockback: BLADE.knockback * BLADE.knockbackGrowth ** knockback * (1 + BLADE.widthKnockback * width),
    critChance: BLADE.critChance + BLADE.critChancePerLevel * critChance,
    critMultiplier: BLADE.critMultiplier + BLADE.critMultiplierPerLevel * critPower,
    maxHp: HERO_HP + BLADE.hpPerLevel * hp,
    healPerKill: BLADE.healPerLevel * heal,
    shardRatio: 1 + BLADE.shardsPerLevel * shards,
    bossShardRatio: 1 + BLADE.bossShardsPerLevel * bossShards,
    visual: {
      trailWidth: BLADE.trailWidth * BLADE.trailWidthGrowth ** width,
      shake: BLADE.shake + BLADE.shakePerPower * power,
      particles: BLADE.particles + BLADE.particlesPerPower * power,
      afterimages: BLADE.afterimages + spin,
    },
  };
}
