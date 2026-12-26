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
    bossHp: 169, bossBite: 7, bossShards: 100,
  },
  {
    name: 'ステージ 2', monster: 'トゲきのこ', length: 1600, walls: 3,
    enemies: 150, groupSize: 9, hp: 99, bite: 3, shardsPerKill: 22,
    bossHp: 778, bossBite: 8, bossShards: 538,
  },
  {
    name: 'ステージ 3', monster: 'ランタンムシ', length: 1700, walls: 3,
    enemies: 182, groupSize: 10, hp: 915, bite: 2.7, shardsPerKill: 90,
    bossHp: 8485, bossBite: 9, bossShards: 1700,
  },
  {
    name: 'ステージ 4', monster: 'いわガニ', length: 1800, walls: 4,
    enemies: 210, groupSize: 11, hp: 9918, bite: 2.9, shardsPerKill: 268,
    bossHp: 17606, bossBite: 9, bossShards: 5269,
  },
  {
    name: 'ステージ 5', monster: 'ツボのぞき', length: 1900, walls: 4,
    enemies: 240, groupSize: 12, hp: 22000, bite: 3.7, shardsPerKill: 280,
    bossHp: 30000, bossBite: 10, bossShards: 5460,
  },
  {
    name: 'ステージ 6', monster: 'はりカブト', length: 2000, walls: 4,
    enemies: 270, groupSize: 13, hp: 44000, bite: 4, shardsPerKill: 530,
    bossHp: 60000, bossBite: 10, bossShards: 10350,
  },
  {
    name: 'ステージ 7', monster: 'かまどん', length: 2100, walls: 5,
    enemies: 310, groupSize: 14, hp: 60000, bite: 4, shardsPerKill: 330,
    bossHp: 80000, bossBite: 11, bossShards: 6500,
  },
  {
    name: 'ステージ 8', monster: 'ほしクイ', length: 2200, walls: 5,
    enemies: 360, groupSize: 15, hp: 50000, bite: 4, shardsPerKill: 1669,
    bossHp: 50000, bossBite: 12, bossShards: 33642,
  },
];

// version 2（公開版）の最大の段。保存データの検査と変換に使うので変えない
export const V2_MAX = {
  reach: 12, width: 10, spin: 10, blades: 3, wave: 8, power: 20, critChance: 10, critPower: 10, doubleHit: 8,
  bossPower: 8, finisher: 5, bump: 6, burst: 8, burstSize: 6, knockback: 8, hp: 10, heal: 8, armor: 8, lastStand: 3,
  shards: 10, bossShards: 8, goldChance: 8, goldValue: 6, combo: 8,
};

// 画面側は表の順に並べる。強化を足すときは 1 行足し、UNLOCKS と meta.js の weaponStats に書く
export const UPGRADES = [
  { id: 'reach', name: '鎖の長さ', group: '鉄球', desc: '遠くの敵まで届く', maxLevel: 6, costBase: 34, costGrowth: 8.08 },
  { id: 'width', name: '鉄球の大きさ', group: '鉄球', desc: '鉄球が大きく重くなり、威力と吹っ飛びも少し増える', maxLevel: 5, costBase: 36, costGrowth: 11.54 },
  { id: 'spin', name: '回る速さ', group: '鉄球', desc: '鉄球が速く回る', maxLevel: 5, costBase: 42, costGrowth: 11.54 },
  { id: 'blades', name: '鉄球の数', group: '鉄球', desc: '鉄球が 1 つ増える', maxLevel: 3, costBase: 79, costGrowth: 24.16 },
  { id: 'wave', name: '鉄球の衝撃波', group: '鉄球', desc: '回るたびに、鉄球の外まで衝撃波が広がる', maxLevel: 4, costBase: 65784, costGrowth: 1.21 },
  { id: 'chargeBlow', name: 'ためた一撃', group: '鉄球', desc: '倒してためて、かべとボスに巨大な鉄球を落とす', maxLevel: 4, costBase: 4607, costGrowth: 3.27 },
  { id: 'power', name: '威力', group: '威力', desc: '1 回のダメージが増える', maxLevel: 10, costBase: 22, costGrowth: 4.56 },
  { id: 'critChance', name: '会心の出やすさ', group: '威力', desc: '会心が出やすくなる', maxLevel: 5, costBase: 46, costGrowth: 11.54 },
  { id: 'critPower', name: '会心の稲妻', group: '威力', desc: '会心が強くなり、稲妻が近くの敵へ飛び移る', maxLevel: 5, costBase: 1170, costGrowth: 3.4 },
  { id: 'stomp', name: '足ぶみ', group: '威力', desc: '止められている間、足元から輪が広がる', maxLevel: 4, costBase: 4607, costGrowth: 3.27 },
  { id: 'bump', name: 'ぶつかり連鎖', group: '威力', desc: '飛んだモンスターが当たった相手も飛ぶ', maxLevel: 3, costBase: 20270, costGrowth: 2.61 },
  { id: 'burst', name: '倒すと弾ける', group: '威力', desc: '倒したモンスターが弾け、破片がかべやボスに刺さる', maxLevel: 4, costBase: 137, costGrowth: 4.64 },
  { id: 'knockback', name: '吹っ飛ばし', group: 'まもり', desc: '敵を遠くへ飛ばす。飛ばない相手にはダメージ', maxLevel: 4, costBase: 25, costGrowth: 7.04 },
  { id: 'hp', name: '体力', group: 'まもり', desc: '体力の最大が増える', maxLevel: 5, costBase: 29, costGrowth: 11.54 },
  { id: 'heal', name: '倒すと回復', group: 'まもり', desc: '敵を倒すたびに体力が戻る', maxLevel: 4, costBase: 54, costGrowth: 15.71 },
  { id: 'lastStand', name: '最後のひと暴れ', group: 'まもり', desc: '倒れる前に、鉄球が超高速で回る', maxLevel: 2, costBase: 11057, costGrowth: 10.93 },
  { id: 'shards', name: 'かけらの量', group: 'かせぎ', desc: 'モンスターのかけらが増える', maxLevel: 5, costBase: 62, costGrowth: 11.54 },
  { id: 'bossShards', name: 'かべとボスのお宝', group: 'かせぎ', desc: 'かべとボスのかけらが増える', maxLevel: 4, costBase: 51, costGrowth: 15.71 },
  { id: 'goldChance', name: '金のモンスター', group: 'かせぎ', desc: 'かけらの多い金のモンスターが出る', maxLevel: 4, costBase: 11057, costGrowth: 2.35 },
];

// stage はそのステージに着いたとき（0 始まり）。featured の 1 段目は無料
export const UNLOCKS = [
  { stage: 0, featured: [], others: ['reach', 'width', 'spin', 'power', 'hp', 'shards'] },
  { stage: 1, featured: ['burst'], others: ['heal'] },
  { stage: 2, featured: ['blades'], others: ['knockback'] },
  { stage: 3, featured: ['critPower'], others: ['critChance'] },
  { stage: 4, featured: ['chargeBlow', 'stomp'], others: [] },
  { stage: 5, featured: ['lastStand'], others: ['goldChance'] },
  { stage: 6, featured: ['bump'], others: ['bossShards'] },
  { stage: 7, featured: ['wave'], others: [] },
];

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
  waveDamage: 0.5, waveDamagePerLevel: 1,
  waveRange: 24, waveRangePerLevel: 8,
  bumpPerLevel: 0.4,
  burstChance: 0.15, burstChancePerLevel: 0.1, burstDamage: 0.8,
  burstRadius: 34, burstSizePerLevel: 0.2,
  shardDamage: 2.5, shardDamagePerLevel: 2.5,
  lightningUnlockCrit: 0.1,
  lightningDamage: 1.4, lightningDamagePerLevel: 0.5,
  chargeKills: 45, chargeKillsPerLevel: 5, chargeDamagePerLevel: 180,
  stompDamagePerLevel: 9, stompRadius: 70, stompRadiusPerLevel: 15,
  lastStandTicks: 150, lastStandTicksPerLevel: 30, lastStandSpin: 2, lastStandSpinPerLevel: 1,
  goldChancePerLevel: 0.04, goldMultiplier: 4, goldMultiplierPerLevel: 1,
  trailWidth: 6, trailWidthGrowth: 1.2,
  shake: 1, shakePerPower: 0.5,
  particles: 4, particlesPerPower: 1,
  afterimages: 1,
};

// 連鎖で 1 tick が重くならないようにする上限
export const BURSTS_PER_TICK = 20;
export const LIGHTNINGS_PER_TICK = 8;
export const BURST_SHARD_RANGE = 220;
export const BURST_MONSTER_RANGE = 100;
export const LIGHTNING_RANGE = 120;
export const CHARGE_BLOW_IMPACT_TICK = 14;
export const CHARGE_BLOW_RADIUS = 60;
export const STOMP_INTERVAL_TICKS = TICKS_PER_SECOND;
// モンスターとかべの半径の和より大きくする
export const BUMP_CELL = 50;
export const BUMP_MIN_SPEED = 0.6;
// 玉突きで次の敵が飛ぶ速さの割合
export const BUMP_CARRY = 0.85;
// かべとボスは飛んでこないと当たらないので、当たったときは大きくする
export const BUMP_BIG_RATIO = 4;

// version 1 の強化に使った分を返金するための値段
export const OLD_UPGRADES = { reach: 7, arc: 7, power: 12, speed: 7 };
export const OLD_COST_BASE = 12;
export const OLD_COST_GROWTH = 1.8;
