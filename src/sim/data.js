export const TICKS_PER_SECOND = 60;
export const FIELD = { w: 360, h: 600 };
export const HERO = { x: 180, y: 430, r: 14 };
export const HERO_HP = 100;

export const ENEMY_CAP = 300;
export const MONSTER_RADIUS = 8;
export const BOSS_RADIUS = 26;
export const WALL_RADIUS = 40;
// モンスターの吹っ飛ぶ割合は「威力 ÷ 敵の最大の HP」にこれを掛けた値（上限 1）
export const KNOCKBACK_POWER_RATIO = 1.5;
export const MONSTER_KNOCKBACK_CAP = 1;
export const BITE_INTERVAL_TICKS = 30;
// 吹っ飛びの速さが毎 tick この割合で残る。合計の移動距離は knockback になる
export const KNOCKBACK_DECAY = 0.85;
// 1 tick に歩く距離
export const WALK_SPEED = 1;
// 鉄球の届く範囲にこれを足した中に敵がいない間は走る
export const DASH_MARGIN = 30;
export const DASH_SPEED_RATIO = 2.5;
// これより上は画面の外として、鉄球も効果も当たらない
export const HIT_TOP = -20;
// 下へ流れて画面を出たら消える
export const DESPAWN_Y = 620;
// 画面の上で、かべの全体が隠れる高さで出現させる
export const SPAWN_Y = -WALL_RADIUS;
export const ROAD_HALF_WIDTH = 35;
// 道の終わりの HP とかけらは、始めの (1 + これ) 倍
export const DEPTH_GROWTH = 0.6;
export const WALL_HP_RATIO = 8;
export const WALL_SHARD_RATIO = 8;
export const WALL_BITE_RATIO = 2.5;
// この tick を過ぎると噛む力が上がり続ける（長引いた挑戦を必ず決着させる）
export const RUSH_START_TICKS = 60 * TICKS_PER_SECOND;
export const RUSH_DOUBLE_TICKS = 20 * TICKS_PER_SECOND;

// length は道の長さ、groupSize は 1 つの群れの数。かべは monster の大きい仲間、ボスは「おお」＋ monster
export const STAGES = [
  {
    name: 'ステージ 1', monster: 'こだま', length: 1500, walls: 3,
    enemies: 110, groupSize: 8, hp: 7, bite: 2.6, shardsPerKill: 1,
    bossHp: 148, bossBite: 7, bossShards: 58,
  },
  {
    name: 'ステージ 2', monster: 'トゲきのこ', length: 1600, walls: 3,
    enemies: 150, groupSize: 9, hp: 70, bite: 3, shardsPerKill: 5,
    bossHp: 371, bossBite: 8, bossShards: 144,
  },
  {
    name: 'ステージ 3', monster: 'ランタンムシ', length: 1700, walls: 3,
    enemies: 182, groupSize: 10, hp: 273, bite: 2.7, shardsPerKill: 12,
    bossHp: 5323, bossBite: 9, bossShards: 475,
  },
  {
    name: 'ステージ 4', monster: 'いわガニ', length: 1800, walls: 4,
    enemies: 210, groupSize: 11, hp: 1067, bite: 2.9, shardsPerKill: 30,
    bossHp: 14519, bossBite: 9, bossShards: 1540,
  },
  {
    name: 'ステージ 5', monster: 'ツボのぞき', length: 1900, walls: 4,
    enemies: 240, groupSize: 12, hp: 3267, bite: 3.7, shardsPerKill: 72,
    bossHp: 31527, bossBite: 10, bossShards: 4340,
  },
  {
    name: 'ステージ 6', monster: 'はりカブト', length: 2000, walls: 4,
    enemies: 270, groupSize: 13, hp: 9264, bite: 4, shardsPerKill: 178,
    bossHp: 83898, bossBite: 10, bossShards: 12466,
  },
  {
    name: 'ステージ 7', monster: 'かまどん', length: 2100, walls: 5,
    enemies: 310, groupSize: 14, hp: 15274, bite: 4, shardsPerKill: 331,
    bossHp: 141844, bossBite: 11, bossShards: 19889,
  },
  {
    name: 'ステージ 8', monster: 'ほしクイ', length: 2200, walls: 5,
    enemies: 360, groupSize: 15, hp: 30203, bite: 4, shardsPerKill: 945,
    bossHp: 652668, bossBite: 12, bossShards: 56556,
  },
];

// version 2（公開版）の最大の段。保存データの検査と変換に使うので変えない
export const V2_MAX = {
  reach: 12, width: 10, spin: 10, blades: 3, wave: 8, power: 20, critChance: 10, critPower: 10, doubleHit: 8,
  bossPower: 8, finisher: 5, bump: 6, burst: 8, burstSize: 6, knockback: 8, hp: 10, heal: 8, armor: 8, lastStand: 3,
  shards: 10, bossShards: 8, goldChance: 8, goldValue: 6, combo: 8,
};

// 画面側は表の順に並べる。強化を足すときは 1 行足し、効き目を meta.js の weaponStats に書く
export const ALL_UPGRADES = [
  { id: 'reach', name: '鎖の長さ', group: '鉄球', desc: '遠くの敵まで届く', maxLevel: 6, costBase: 34, costGrowth: 6.15 },
  { id: 'width', name: '鉄球の大きさ', group: '鉄球', desc: '鉄球が大きく重くなり、威力と吹っ飛びも少し増える', maxLevel: 5, costBase: 36, costGrowth: 8.39 },
  { id: 'spin', name: '回る速さ', group: '鉄球', desc: '鉄球が速く回る', maxLevel: 5, costBase: 42, costGrowth: 8.39 },
  { id: 'blades', name: '鉄球の数', group: '鉄球', desc: '鉄球が 1 つ増える', maxLevel: 3, costBase: 79, costGrowth: 15.95 },
  { id: 'wave', name: '鉄球の衝撃波', group: '鉄球', desc: '回るたびに、鉄球の外まで衝撃波が広がる', maxLevel: 4, costBase: 424, costGrowth: 5.71 },
  { id: 'power', name: '威力', group: '威力', desc: '1 回のダメージが増える', maxLevel: 10, costBase: 22, costGrowth: 3.74 },
  { id: 'critChance', name: '会心の出やすさ', group: '威力', desc: '会心が出やすくなる', maxLevel: 5, costBase: 46, costGrowth: 8.39 },
  { id: 'critPower', name: '会心の威力', group: '威力', desc: '会心のダメージが増える', maxLevel: 5, costBase: 52, costGrowth: 8.39 },
  { id: 'doubleHit', name: '二度打ち', group: '威力', desc: 'ときどき、もう 1 回当たる', maxLevel: 4, costBase: 283, costGrowth: 5.71 },
  { id: 'bossPower', name: 'ボスへの威力', group: '威力', desc: 'ボスへのダメージが増える', maxLevel: 4, costBase: 849, costGrowth: 5.71 },
  { id: 'finisher', name: '弱った敵へのとどめ', group: '威力', desc: '残り体力の少ないモンスターを一撃で倒す', maxLevel: 3, costBase: 1664, costGrowth: 8.91 },
  { id: 'bump', name: 'ぶつかった敵にもダメージ', group: '威力', desc: '飛んだモンスターが、ほかのモンスターを傷つける', maxLevel: 3, costBase: 3695, costGrowth: 7.22 },
  { id: 'burst', name: '倒すと弾ける', group: '威力', desc: '倒したモンスターが、ときどき弾ける', maxLevel: 4, costBase: 5658, costGrowth: 5.71 },
  { id: 'burstSize', name: '弾ける大きさ', group: '威力', desc: '弾ける範囲が広がる', maxLevel: 3, costBase: 14562, costGrowth: 6.2, requires: 'burst' },
  { id: 'knockback', name: '吹っ飛ばし', group: 'まもり', desc: '敵を遠くへ飛ばす。飛ばない相手にはダメージ', maxLevel: 4, costBase: 25, costGrowth: 5.46 },
  { id: 'hp', name: '体力', group: 'まもり', desc: '体力の最大が増える', maxLevel: 5, costBase: 29, costGrowth: 8.39 },
  { id: 'heal', name: '倒すと回復', group: 'まもり', desc: '敵を倒すたびに体力が戻る', maxLevel: 4, costBase: 54, costGrowth: 10.97 },
  { id: 'armor', name: 'かたさ', group: 'まもり', desc: '噛まれたときのダメージが減る', maxLevel: 4, costBase: 339, costGrowth: 5.71 },
  { id: 'lastStand', name: 'ピンチの一掃', group: 'まもり', desc: '体力が少なくなると、まわりを吹っ飛ばす', maxLevel: 2, costBase: 4660, costGrowth: 35.4 },
  { id: 'shards', name: 'かけらの量', group: 'かせぎ', desc: 'モンスターのかけらが増える', maxLevel: 5, costBase: 62, costGrowth: 8.39 },
  { id: 'bossShards', name: 'かべとボスのお宝', group: 'かせぎ', desc: 'かべとボスのかけらが増える', maxLevel: 4, costBase: 51, costGrowth: 10.97 },
  { id: 'goldChance', name: '金のモンスターの出やすさ', group: 'かせぎ', desc: 'かけらの多い金のモンスターが出る', maxLevel: 4, costBase: 566, costGrowth: 5.71 },
  { id: 'goldValue', name: '金のモンスターの価値', group: 'かせぎ', desc: '金のモンスターのかけらが増える', maxLevel: 3, costBase: 2696, costGrowth: 6.7, requires: 'goldChance' },
  { id: 'combo', name: '連続で倒すボーナス', group: 'かせぎ', desc: '続けて倒すと、かけらが増える', maxLevel: 4, costBase: 1132, costGrowth: 5.71 },
];

// 今回の公開で売る強化。外すと 24 種になる
export const ON_SALE = [
  'reach', 'width', 'spin', 'blades', 'power', 'critChance', 'critPower', 'knockback', 'hp', 'heal', 'shards', 'bossShards',
];
export const UPGRADES = ALL_UPGRADES.filter((u) => ON_SALE.includes(u.id));

// 武器の当たりと伸びの定数。reach は主人公から鉄球の中心まで
export const WEAPON = {
  reach: 70, reachGrowth: 1.11,
  ballRadius: 9, ballRadiusGrowth: 1.09, ballDamage: 2,
  turnsPerSecond: 1, spinGrowth: 1.149,
  power: 10, powerGrowth: 1.2,
  widthPower: 0.05, widthKnockback: 0.05,
  knockback: 18, knockbackGrowth: 1.15,
  critChance: 0.05, critChancePerLevel: 0.04,
  critMultiplier: 2.5, critMultiplierPerLevel: 0.35,
  healPerLevel: 0.12,
  wallTreasureShare: 0.802,
  bigDamagePerKnockback: 0.05,
  bigHitHealRatio: 0.5, bigHitHealCap: 0.6,
  hpPerLevel: 20,
  shardsPerLevel: 0.1,
  bossShardsPerLevel: 0.391,
  waveDamage: 0.2, waveDamagePerLevel: 0.1,
  waveRange: 24, waveRangePerLevel: 4,
  doubleChancePerLevel: 0.06,
  bossPowerPerLevel: 0.1,
  finishPerLevel: 0.05,
  bumpPerLevel: 0.2,
  burstChancePerLevel: 0.06, burstDamage: 0.8,
  burstRadius: 34, burstSizePerLevel: 0.15,
  armorPerLevel: 0.05,
  goldChancePerLevel: 0.02, goldMultiplier: 4, goldMultiplierPerLevel: 1,
  comboPerLevel: 0.07,
  trailWidth: 6, trailWidthGrowth: 1.2,
  shake: 1, shakePerPower: 0.5,
  particles: 4, particlesPerPower: 1,
  afterimages: 1,
};

// 連鎖で 1 tick が重くならないようにする上限
export const BURSTS_PER_TICK = 20;
// モンスターとかべの半径の和より大きくする
export const BUMP_CELL = 50;
export const BUMP_MIN_SPEED = 0.6;
export const LAST_STAND_HP_RATIO = 0.3;
export const LAST_STAND_RADIUS = 160;
export const LAST_STAND_DISTANCE = 150;
export const LAST_STAND_COOLDOWN_TICKS = 5 * TICKS_PER_SECOND;
export const COMBO_WINDOW_TICKS = TICKS_PER_SECOND;
export const COMBO_MAX = 20;

// version 1 の強化に使った分を返金するための値段
export const OLD_UPGRADES = { reach: 7, arc: 7, power: 12, speed: 7 };
export const OLD_COST_BASE = 12;
export const OLD_COST_GROWTH = 1.8;
