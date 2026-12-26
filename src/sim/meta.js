import {
  STAGES, UPGRADES, UNLOCKS, WEAPON, OLD_UPGRADES, OLD_COST_BASE, OLD_COST_GROWTH, HERO_HP, TICKS_PER_SECOND,
  V2_MAX,
} from './data.js';

const noLevels = () => Object.fromEntries(UPGRADES.map(({ id }) => [id, 0]));

export function newSave() {
  return { version: 3, shards: 0, levels: noLevels(), stage: 0, cleared: false, attempts: 0 };
}

const featuredUpTo = (stage) => UNLOCKS.filter((u) => u.stage <= stage).flatMap((u) => u.featured);

// 目玉は開いた時点で 1 段目を持っている
function grantFeatured(levels, stage) {
  for (const id of featuredUpTo(stage)) levels[id] = Math.max(1, levels[id] ?? 0);
}

const isUnlocked = (save, id) =>
  save.levels[id] > 0 || UNLOCKS.some((u) => u.stage <= save.stage && [...u.featured, ...u.others].includes(id));

export const visibleUpgrades = (save) => UPGRADES.filter(({ id }) => isUnlocked(save, id));

export const nextUnlock = (save) => UNLOCKS.find((u) => u.stage > save.stage) ?? null;

export function newlyUnlocked(stageBefore, stageAfter) {
  const opened = UNLOCKS.filter((u) => u.stage > stageBefore && u.stage <= stageAfter);
  return [...opened.flatMap((u) => u.featured), ...opened.flatMap((u) => u.others)];
}

const isCount = (value) => Number.isInteger(value) && value >= 0;

// 12 種の版の保存データには、この id 以外が無い
const FIRST_IDS = new Set([
  'reach', 'width', 'spin', 'blades', 'power', 'critChance', 'critPower', 'knockback', 'hp', 'heal', 'shards', 'bossShards',
]);

const MAX_LEVELS = { 1: OLD_UPGRADES, 2: V2_MAX, 3: Object.fromEntries(UPGRADES.map((u) => [u.id, u.maxLevel])) };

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
  if (next.cleared && next.stage < STAGES.length - 1) Object.assign(next, { stage: next.stage + 1, cleared: false });
  grantFeatured(next.levels, next.stage);
  return next;
}

// 最大の段か、まだ開いていなければ null
export function upgradeCost(save, id) {
  const level = save.levels[id];
  const { maxLevel, costBase, costGrowth } = UPGRADES.find((u) => u.id === id);
  if (level >= maxLevel || !isUnlocked(save, id)) return null;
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
    save.shards = Math.max(save.shards, Math.min(...visibleUpgrades(save).map((u) => u.costBase)));
  }
  const earned = save.shards - before;
  if (!result.won || result.stage !== save.stage) return earned;
  if (save.stage === STAGES.length - 1) save.cleared = true;
  else {
    save.stage += 1;
    grantFeatured(save.levels, save.stage);
  }
  return earned;
}

// 1 段は公開版の 2 段分。鉄球の数は元のまま
const effective = (levels) => Object.fromEntries(Object.entries(V2_MAX).map(([id, max]) => {
  const level = levels[id] ?? 0;
  return [id, id === 'blades' ? level : Math.min(level * 2, max)];
}));

export function weaponStats(levels) {
  const { reach, width, spin, blades, power, critChance, critPower, knockback, hp, heal, shards, bossShards } =
    effective(levels);
  const { wave = 0, chargeBlow = 0, stomp = 0, bump = 0, burst = 0, lastStand = 0, goldChance = 0 } = levels;
  const lightning = levels.critPower ?? 0;
  const perLevel = (level, base, step) => (level ? base + step * level : 0);
  return {
    reach: WEAPON.reach * WEAPON.reachGrowth ** reach,
    count: 1 + blades,
    ballRadius: WEAPON.ballRadius * WEAPON.ballRadiusGrowth ** width,
    spin: (Math.PI * 2 * WEAPON.turnsPerSecond * WEAPON.spinGrowth ** spin) / TICKS_PER_SECOND,
    power: Math.round(WEAPON.power * WEAPON.powerGrowth ** power * (1 + WEAPON.widthPower * width)),
    knockback: WEAPON.knockback * WEAPON.knockbackGrowth ** knockback * (1 + WEAPON.widthKnockback * width),
    bigDamageRatio: 1 + WEAPON.bigDamagePerKnockback * knockback,
    critChance: WEAPON.critChance + WEAPON.critChancePerLevel * critChance + (lightning ? WEAPON.lightningUnlockCrit : 0),
    critMultiplier: WEAPON.critMultiplier + WEAPON.critMultiplierPerLevel * critPower,
    maxHp: HERO_HP + WEAPON.hpPerLevel * hp,
    healPerKill: WEAPON.healPerLevel * heal,
    shardRatio: 1 + WEAPON.shardsPerLevel * shards,
    bossShardRatio: 1 + WEAPON.bossShardsPerLevel * bossShards,
    lightningJumps: lightning && lightning + 1,
    lightningRatio: perLevel(lightning, WEAPON.lightningDamage, WEAPON.lightningDamagePerLevel),
    waveRatio: perLevel(wave, WEAPON.waveDamage, WEAPON.waveDamagePerLevel),
    waveRange: WEAPON.waveRange + WEAPON.waveRangePerLevel * wave,
    bumpRatio: WEAPON.bumpPerLevel * bump,
    bumpChain: bump && bump + 1,
    burstChance: perLevel(burst, WEAPON.burstChance, WEAPON.burstChancePerLevel),
    burstRadius: WEAPON.burstRadius * (1 + WEAPON.burstSizePerLevel * burst),
    shardRatioBurst: perLevel(burst, WEAPON.shardDamage, WEAPON.shardDamagePerLevel),
    burstTargets: burst,
    chargeKills: perLevel(chargeBlow, WEAPON.chargeKills, -WEAPON.chargeKillsPerLevel),
    chargeRatio: WEAPON.chargeDamagePerLevel * chargeBlow,
    stompRatio: WEAPON.stompDamagePerLevel * stomp,
    stompRadius: WEAPON.stompRadius + WEAPON.stompRadiusPerLevel * stomp,
    lastStandTicks: perLevel(lastStand, WEAPON.lastStandTicks, WEAPON.lastStandTicksPerLevel),
    lastStandSpin: perLevel(lastStand, WEAPON.lastStandSpin, WEAPON.lastStandSpinPerLevel),
    goldChance: WEAPON.goldChancePerLevel * goldChance,
    goldMultiplier: WEAPON.goldMultiplier + WEAPON.goldMultiplierPerLevel * goldChance,
    visual: {
      trailWidth: WEAPON.trailWidth * WEAPON.trailWidthGrowth ** width,
      shake: WEAPON.shake + WEAPON.shakePerPower * power,
      particles: WEAPON.particles + WEAPON.particlesPerPower * power,
      afterimages: WEAPON.afterimages + spin,
    },
  };
}
