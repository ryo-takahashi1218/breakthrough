export const TICKS_PER_SECOND = 60;
export const FIELD = { w: 360, h: 600 };
export const HERO = { x: 180, y: 520, r: 14 };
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
    hp: 10, speed: 75, bite: 3, shardsPerKill: 1,
    bossHp: 220, bossBite: 8, bossShards: 60,
  },
  {
    name: 'ステージ 2',
    enemies: 150, groupSize: 7, groupGrowth: 0.5, groupIntervalTicks: 120,
    hp: 60, speed: 82, bite: 3, shardsPerKill: 2,
    bossHp: 1080, bossBite: 8, bossShards: 120,
  },
  {
    name: 'ステージ 3',
    enemies: 180, groupSize: 8, groupGrowth: 0.6, groupIntervalTicks: 120,
    hp: 150, speed: 88, bite: 3, shardsPerKill: 4,
    bossHp: 2700, bossBite: 9, bossShards: 240,
  },
  {
    name: 'ステージ 4',
    enemies: 210, groupSize: 9, groupGrowth: 0.8, groupIntervalTicks: 120,
    hp: 330, speed: 94, bite: 3, shardsPerKill: 9,
    bossHp: 5940, bossBite: 9, bossShards: 540,
  },
  {
    name: 'ステージ 5',
    enemies: 240, groupSize: 10, groupGrowth: 1, groupIntervalTicks: 120,
    hp: 620, speed: 100, bite: 4, shardsPerKill: 20,
    bossHp: 11160, bossBite: 10, bossShards: 1200,
  },
  {
    name: 'ステージ 6',
    enemies: 270, groupSize: 11, groupGrowth: 1.2, groupIntervalTicks: 120,
    hp: 1300, speed: 106, bite: 4, shardsPerKill: 45,
    bossHp: 23400, bossBite: 10, bossShards: 2700,
  },
  {
    name: 'ステージ 7',
    enemies: 310, groupSize: 12, groupGrowth: 1.5, groupIntervalTicks: 120,
    hp: 2400, speed: 112, bite: 4, shardsPerKill: 95,
    bossHp: 43200, bossBite: 11, bossShards: 5700,
  },
  {
    name: 'ステージ 8',
    enemies: 360, groupSize: 14, groupGrowth: 2, groupIntervalTicks: 120,
    hp: 4000, speed: 120, bite: 4, shardsPerKill: 200,
    bossHp: 72000, bossBite: 12, bossShards: 12000,
  },
];

export const UPGRADES = [
  { id: 'reach', name: '刃の長さ', maxLevel: 7, costGrowth: 4 },
  { id: 'arc', name: '刃の広さ', maxLevel: 7, costGrowth: 4 },
  { id: 'power', name: '威力', maxLevel: 12, costGrowth: 2.15 },
  { id: 'speed', name: '速さ', maxLevel: 7, costGrowth: 4 },
];
export const COST_BASE = 12;

export const BLADE = {
  reach: 70, reachGrowth: 1.35,
  arcDegrees: 70, arcGrowth: 1.27,
  power: 10, powerGrowth: 1.45,
  knockback: 18, knockbackGrowth: 1.25,
  intervalTicks: 30, speedGrowth: 1.25,
  trailWidth: 6, trailWidthGrowth: 1.25,
  shake: 1, shakePerPower: 0.8,
  particles: 4, particlesPerPower: 2,
  afterimages: 1,
};
