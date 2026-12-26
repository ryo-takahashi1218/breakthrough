import {
  STAGES, UPGRADES, ALL_UPGRADES, WEAPON, OLD_UPGRADES, OLD_COST_BASE, OLD_COST_GROWTH, HERO_HP, TICKS_PER_SECOND,
  V2_MAX,
} from './data.js';

const noLevels = () => Object.fromEntries(ALL_UPGRADES.map(({ id }) => [id, 0]));

export function newSave() {
  return { version: 3, shards: 0, levels: noLevels(), stage: 0, cleared: false, attempts: 0 };
}

const isCount = (value) => Number.isInteger(value) && value >= 0;

// 12 種の版の保存データには、この id 以外が無い
const FIRST_IDS = new Set([
  'reach', 'width', 'spin', 'blades', 'power', 'critChance', 'critPower', 'knockback', 'hp', 'heal', 'shards', 'bossShards',
]);

const MAX_LEVELS = { 1: OLD_UPGRADES, 2: V2_MAX, 3: Object.fromEntries(ALL_UPGRADES.map((u) => [u.id, u.maxLevel])) };

// version 3 は、技を足しても読めるように、足りない id と知らない id を許す
export function isValidSave(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    Object.keys(MAX_LEVELS).some((version) => value.version === Number(version)) &&
    isCount(value.shards) &&
    typeof value.levels === 'object' &&
    value.levels !== null &&
    Object.entries(MAX_LEVELS[value.version]).every(([id, max]) => {
      const level = value.levels[id];
      if (level === undefined && (value.version === 3 || (value.version === 2 && !FIRST_IDS.has(id)))) return true;
      return isCount(level) && level <= max;
    }) &&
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

const halve = (levels) => Object.fromEntries(
  Object.entries(levels).map(([id, level]) => [id, id === 'blades' ? level : Math.ceil(level / 2)]),
);

export function upgradeOldSave(save) {
  let levels = save.levels;
  let { shards } = save;
  if (save.version === 1) {
    shards += oldSpent(levels);
    levels = {};
  } else if (save.version === 2) levels = halve(levels);
  const next = { ...save, version: 3, shards, levels: { ...noLevels(), ...levels } };
  // ステージが少なかった版でクリア済みの保存データは、増えたステージから続ける
  if (!next.cleared || next.stage >= STAGES.length - 1) return next;
  return { ...next, stage: next.stage + 1, cleared: false };
}

// 最大の段か、requires の強化を持っていなければ null
export function upgradeCost(save, id) {
  const level = save.levels[id];
  const { maxLevel, costBase, costGrowth, requires } = ALL_UPGRADES.find((u) => u.id === id);
  if (level >= maxLevel || (requires && save.levels[requires] === 0)) return null;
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

// 1 段は公開版の 2 段分。鉄球の数は元のまま
const effective = (levels) => Object.fromEntries(Object.entries(V2_MAX).map(([id, max]) => {
  const level = levels[id] ?? 0;
  return [id, id === 'blades' ? level : Math.min(level * 2, max)];
}));

export function weaponStats(levels) {
  const {
    reach, width, spin, blades, power, critChance, critPower, knockback, hp, heal, shards, bossShards, wave, doubleHit,
    bossPower, finisher, bump, burst, burstSize, armor, lastStand, goldChance, goldValue, combo,
  } = effective(levels);
  return {
    reach: WEAPON.reach * WEAPON.reachGrowth ** reach,
    count: 1 + blades,
    ballRadius: WEAPON.ballRadius * WEAPON.ballRadiusGrowth ** width,
    spin: (Math.PI * 2 * WEAPON.turnsPerSecond * WEAPON.spinGrowth ** spin) / TICKS_PER_SECOND,
    power: Math.round(WEAPON.power * WEAPON.powerGrowth ** power * (1 + WEAPON.widthPower * width)),
    knockback: WEAPON.knockback * WEAPON.knockbackGrowth ** knockback * (1 + WEAPON.widthKnockback * width),
    bigDamageRatio: 1 + WEAPON.bigDamagePerKnockback * knockback,
    critChance: WEAPON.critChance + WEAPON.critChancePerLevel * critChance,
    critMultiplier: WEAPON.critMultiplier + WEAPON.critMultiplierPerLevel * critPower,
    maxHp: HERO_HP + WEAPON.hpPerLevel * hp,
    healPerKill: WEAPON.healPerLevel * heal,
    shardRatio: 1 + WEAPON.shardsPerLevel * shards,
    bossShardRatio: 1 + WEAPON.bossShardsPerLevel * bossShards,
    waveRatio: wave && WEAPON.waveDamage + WEAPON.waveDamagePerLevel * wave,
    waveRange: WEAPON.waveRange + WEAPON.waveRangePerLevel * wave,
    doubleChance: WEAPON.doubleChancePerLevel * doubleHit,
    bossDamageRatio: 1 + WEAPON.bossPowerPerLevel * bossPower,
    finishRatio: WEAPON.finishPerLevel * finisher,
    bumpRatio: WEAPON.bumpPerLevel * bump,
    burstChance: WEAPON.burstChancePerLevel * burst,
    burstRadius: WEAPON.burstRadius * (1 + WEAPON.burstSizePerLevel * burstSize),
    biteRatio: 1 - WEAPON.armorPerLevel * armor,
    lastStands: lastStand,
    goldChance: WEAPON.goldChancePerLevel * goldChance,
    goldMultiplier: WEAPON.goldMultiplier + WEAPON.goldMultiplierPerLevel * goldValue,
    comboRatio: WEAPON.comboPerLevel * combo,
    visual: {
      trailWidth: WEAPON.trailWidth * WEAPON.trailWidthGrowth ** width,
      shake: WEAPON.shake + WEAPON.shakePerPower * power,
      particles: WEAPON.particles + WEAPON.particlesPerPower * power,
      afterimages: WEAPON.afterimages + spin,
    },
  };
}
