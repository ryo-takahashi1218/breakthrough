export const TICKS_PER_SECOND = 60;
export const FIELD = { w: 360, h: 600 };
export const HERO = { x: 180, y: 520, r: 14 };
export const HERO_HP = 100;

export const ENEMY_CAP = 300;
export const TSUBU_RADIUS = 8;
export const BOSS_RADIUS = 26;
export const BOSS_SPEED_RATIO = 0.6;
export const BOSS_KNOCKBACK_RATIO = 0.25;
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
    enemies: 120, groupSize: 8, groupIntervalTicks: 120,
    hp: 14, speed: 75, bite: 3, shardsPerKill: 1,
    bossHp: 500, bossBite: 25, bossShards: 20,
  },
  {
    name: 'ステージ 2',
    enemies: 260, groupSize: 10, groupIntervalTicks: 150,
    hp: 350, speed: 110, bite: 4, shardsPerKill: 12,
    bossHp: 1000, bossBite: 50, bossShards: 100,
  },
];

export const UPGRADES = [
  { id: 'reach', name: '刃の長さ', maxLevel: 7 },
  { id: 'arc', name: '刃の広さ', maxLevel: 7 },
  { id: 'power', name: '威力', maxLevel: 7 },
  { id: 'speed', name: '速さ', maxLevel: 7 },
];
export const COST_BASE = 12;
export const COST_GROWTH = 1.8;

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
