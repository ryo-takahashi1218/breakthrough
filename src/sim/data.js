export const TICKS_PER_SECOND = 60;
export const FIELD = { w: 360, h: 600 };
export const HERO = { x: 180, y: 310, r: 14 };
export const HERO_HP = 100;

export const ENEMY_CAP = 300;
export const TSUBU_RADIUS = 8;
export const BOSS_RADIUS = 26;
export const BOSS_SPEED_RATIO = 0.6;
export const BOSS_KNOCKBACK_RATIO = 0.25;
// つぶの吹っ飛ぶ割合は「威力 ÷ 敵の最大の HP」にこれを掛けた値（上限 1）
export const KNOCKBACK_POWER_RATIO = 1.5;
export const TSUBU_KNOCKBACK_CAP = 1;
export const SPEED_JITTER = 0.2;
export const BITE_INTERVAL_TICKS = 30;
// 吹っ飛びの速さが毎 tick この割合で残る。合計の移動距離は knockback になる
export const KNOCKBACK_DECAY = 0.85;
export const NEXT_GROUP_WHEN_ALIVE_AT_MOST = 3;
// この tick を過ぎると敵が速くなり続ける（長引いた挑戦を必ず決着させる）
export const RUSH_START_TICKS = 40 * TICKS_PER_SECOND;
export const RUSH_DOUBLE_TICKS = 20 * TICKS_PER_SECOND;

export const STAGES = [
  {
    name: 'ステージ 1',
    enemies: 110, groupSize: 6, groupGrowth: 0.5, groupIntervalTicks: 120,
    hp: 6, speed: 75, bite: 3, shardsPerKill: 1,
    bossHp: 160, bossBite: 8, bossShards: 71,
  },
  {
    name: 'ステージ 2',
    enemies: 150, groupSize: 7, groupGrowth: 0.5, groupIntervalTicks: 120,
    hp: 33, speed: 82, bite: 3, shardsPerKill: 3,
    bossHp: 580, bossBite: 8, bossShards: 120,
  },
  {
    name: 'ステージ 3',
    enemies: 182, groupSize: 8, groupGrowth: 0.6, groupIntervalTicks: 120,
    hp: 70, speed: 88, bite: 3, shardsPerKill: 5,
    bossHp: 2500, bossBite: 9, bossShards: 210,
  },
  {
    name: 'ステージ 4',
    enemies: 210, groupSize: 9, groupGrowth: 0.8, groupIntervalTicks: 120,
    hp: 268, speed: 94, bite: 3, shardsPerKill: 8,
    bossHp: 7600, bossBite: 9, bossShards: 480,
  },
  {
    name: 'ステージ 5',
    enemies: 240, groupSize: 10, groupGrowth: 1, groupIntervalTicks: 120,
    hp: 841, speed: 100, bite: 4, shardsPerKill: 26,
    bossHp: 16410, bossBite: 10, bossShards: 1633,
  },
  {
    name: 'ステージ 6',
    enemies: 270, groupSize: 11, groupGrowth: 1.2, groupIntervalTicks: 120,
    hp: 2233, speed: 106, bite: 4, shardsPerKill: 45,
    bossHp: 50650, bossBite: 10, bossShards: 3152,
  },
  {
    name: 'ステージ 7',
    enemies: 310, groupSize: 12, groupGrowth: 1.5, groupIntervalTicks: 120,
    hp: 4920, speed: 112, bite: 4, shardsPerKill: 78,
    bossHp: 120630, bossBite: 11, bossShards: 4680,
  },
  {
    name: 'ステージ 8',
    enemies: 360, groupSize: 14, groupGrowth: 2, groupIntervalTicks: 120,
    hp: 11070, speed: 120, bite: 4, shardsPerKill: 198,
    bossHp: 165000, bossBite: 12, bossShards: 11850,
  },
];

// 画面側は表の順に並べる。強化を足すときは 1 行足し、効き目を meta.js の bladeStats に書く
export const UPGRADES = [
  { id: 'reach', name: '剣の長さ', group: '剣', desc: '遠くの敵まで届く', maxLevel: 12, costBase: 11, costGrowth: 1.99 },
  { id: 'width', name: '剣の太さ', group: '剣', desc: '重くなり、威力と吹っ飛びが少し増える', maxLevel: 10, costBase: 11, costGrowth: 2.33 },
  { id: 'spin', name: '回る速さ', group: '剣', desc: '剣が速く回る', maxLevel: 10, costBase: 13, costGrowth: 2.33 },
  { id: 'blades', name: '剣の本数', group: '剣', desc: '剣が 1 本増える', maxLevel: 3, costBase: 139, costGrowth: 12.93 },
  { id: 'power', name: '威力', group: '威力', desc: '1 回のダメージが増える', maxLevel: 20, costBase: 9, costGrowth: 1.55 },
  { id: 'critChance', name: '会心の出やすさ', group: '威力', desc: '会心が出やすくなる', maxLevel: 10, costBase: 14, costGrowth: 2.33 },
  { id: 'critPower', name: '会心の威力', group: '威力', desc: '会心のダメージが増える', maxLevel: 10, costBase: 14, costGrowth: 2.33 },
  { id: 'knockback', name: '吹っ飛ばし', group: 'まもり', desc: '敵を遠くへ飛ばす', maxLevel: 8, costBase: 9, costGrowth: 2.66 },
  { id: 'hp', name: '体力', group: 'まもり', desc: '体力の最大が増える', maxLevel: 10, costBase: 11, costGrowth: 2.33 },
  { id: 'heal', name: '倒すと回復', group: 'まもり', desc: '敵を倒すたびに体力が戻る', maxLevel: 8, costBase: 19, costGrowth: 2.66 },
  { id: 'shards', name: 'かけらの量', group: 'かせぎ', desc: 'つぶのかけらが増える', maxLevel: 10, costBase: 19, costGrowth: 2.33 },
  { id: 'bossShards', name: 'ボスのかけら', group: 'かせぎ', desc: 'ボスのかけらが増える', maxLevel: 8, costBase: 14, costGrowth: 2.66 },
];

export const BLADE = {
  reach: 70, reachGrowth: 1.147,
  turnsPerSecond: 1, spinGrowth: 1.149,
  power: 10, powerGrowth: 1.2,
  widthPower: 0.05, widthKnockback: 0.05,
  knockback: 18, knockbackGrowth: 1.15,
  critChance: 0.05, critChancePerLevel: 0.04,
  critMultiplier: 1.5, critMultiplierPerLevel: 0.25,
  healPerLevel: 0.12,
  hpPerLevel: 20,
  shardsPerLevel: 0.1,
  bossShardsPerLevel: 0.25,
  trailWidth: 6, trailWidthGrowth: 1.2,
  shake: 1, shakePerPower: 0.5,
  particles: 4, particlesPerPower: 1,
  afterimages: 1,
};

// version 1 の強化に使った分を返金するための値段
export const OLD_UPGRADES = { reach: 7, arc: 7, power: 12, speed: 7 };
export const OLD_COST_BASE = 12;
export const OLD_COST_GROWTH = 1.8;
