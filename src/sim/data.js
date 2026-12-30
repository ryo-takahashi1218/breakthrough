import { UPGRADES, CORE_IDS } from './upgrades.js';

export { UPGRADES };

export const TICKS_PER_SECOND = 60;
export const FIELD = { w: 360, h: 600 };
export const HERO = { x: 180, y: 430, r: 14 };
export const HERO_HP = 100;

export const ENEMY_CAP = 400;
// かべとボスの枠を空けておく
export const MONSTER_CAP = ENEMY_CAP - 6;
export const MONSTER_RADIUS = 8;
export const BOSS_RADIUS = 26;
export const WALL_RADIUS = 40;
// モンスターの吹っ飛ぶ割合は「威力 ÷ 敵の最大の HP」にこれを掛けた値（上限 1）
export const KNOCKBACK_POWER_RATIO = 1.5;
export const MONSTER_KNOCKBACK_CAP = 1;
// 囲まれて即死しないように、同時に噛むモンスターの数を絞る
export const MAX_BITERS = 6;
// 吹っ飛びの速さが毎 tick この割合で残る。合計の移動距離は knockback になる
export const KNOCKBACK_DECAY = 0.85;
// 1 tick に歩く距離
export const WALK_SPEED = 1;
export const MONSTER_SPEED = 0.6;
// 鉄球の届く範囲にこれを足した中に敵がいない間は走る
export const DASH_MARGIN = 30;
// 見える範囲の外でも、これだけ外側までは当たる
export const HIT_MARGIN = 20;
// 画面側の描画が使う、scale が 1 のときの上下の端
export const DESPAWN_Y = 620;
export const SPAWN_Y = -WALL_RADIUS;
// 後ろへこれだけ離れたモンスターは消す
export const DESPAWN_MARGIN = 200;
export const VIEW_REACH = 70;
export const VIEW_EXPONENT = 0.55;
export const VIEW_MIN_SCALE = 0.3;
// 道の終わりの HP とかけらは、始めの (1 + これ) 倍
export const DEPTH_GROWTH = 0.6;
export const WALL_SHARD_RATIO = 8;
export const WALL_BITE_RATIO = 2.5;
// 噛む力は、stats の rush.start を過ぎるとこの間隔で倍になる（長引いた挑戦を必ず決着させる）
export const RUSH_DOUBLE_TICKS = 10 * TICKS_PER_SECOND;
// 敵が届かないまま続く挑戦も終わらせる
export const FATIGUE_START_TICKS = 90 * TICKS_PER_SECOND;
export const FATIGUE_RATIO = 0.2;
// 守りで疲れ始めが遅れる tick。armor は守り 1（100%）あたり、calm は rush.start が延びた分に掛ける
export const FATIGUE_WAIT = { armor: 600, calm: 0.3 };

// 転生したあとは、技どうしが共鳴して、すべての技の強さが 1 つの和に近づく。どの技を伸ばしても和が上がり、全部の技が強くなる。強化どうしの掛け算の伸び方が技ごとに違い、
// 放っておくと 1〜2 種だけが何万倍も強くなって、残りが飾りになるため。重みは、同じ値のときに入るダメージの比。ボットで遊ばせて測った
export const RESONANCE = {
  share: 0.93,
  // 稲妻との差（10 の何乗か）は gapFrom から先を縮め、gapMost より広げない。転生を重ねると、残した 7% だけでも何兆倍もの差になるため
  gapFrom: 0.8,
  gapMost: 1.1,
  // 小さいほど、弱い技の段も和によく効く
  power: 0.15,
  weights: {
    'bolt.damage': 1, 'stomp.damage': 1e-3, 'bind.damage': 2e-3, 'burn.damage': 1.2e-2, 'boulder.damage': 2.5e-4, 'orb.damage': 6e-6,
    'hane.damage': 1.6e-3, 'wave.damage': 6e-3, 'blow.damage': 1e-3, 'star.damage': 3e-4, 'burst.shard': 1e-4, 'bump.damage': 1e-3,
  },
  // 段の伸びが小さい技の、和への効きを足す倍率
  voices: {
    'bolt.damage': 1, 'stomp.damage': 1, 'bind.damage': 100, 'burn.damage': 1e4, 'boulder.damage': 1e4, 'orb.damage': 1e6,
    'hane.damage': 30, 'wave.damage': 1e3, 'blow.damage': 1, 'star.damage': 1e3, 'burst.shard': 100, 'bump.damage': 30,
  },
};

// これより大きい数は、足し引きで数でなくなることがある
export const SHARDS_MAX = 1e300;

// 前に越えたステージをこの時間以内に越えたら、すぐ越えたとみなす（CATCH_UP）
export const DASH_TICKS = 10 * TICKS_PER_SECOND;

// 転生 1 回ぶんの倍率。速さは足し算
export const REBIRTH_BONUS = { damage: 3, shards: 3, hp: 1.5, walk: 0.1, walkMax: 2 };
// 転生する前の最後のステージの数と、2 回目からの間隔
export const REBIRTH_STAGE = 8;
export const REBIRTH_STEP = 5;
// 転生したあとに必ず入るかけら。持っている強化の値段の合計に掛ける。
// back は、越えたステージへ戻る途中で、負けたときと DASH_TICKS より長くかかったとき。すぐ越えたときも back にすると、雪だるま式に増える
export const CATCH_UP = { first: 3, after: 4, loss: 3, back: 300 };

// ステージの式の係数
export const STAGE_CURVE = {
  length: 1500, lengthStep: 0, lengthCap: 2600,
  spawn: 3, spawnStep: 0.4, spawnCapStage: 20, spawnRampTicks: 25 * TICKS_PER_SECOND, spawnCap: 40,
  hp: 18, hpGrowth: 10, hpCurve: 1.75,
  // 星の城から先で HP に掛ける 10 の累乗（lateExponent）。技どうしの掛け算で、強さは初めに急に、あとはゆっくり伸びるため
  late: 10, lateBend: 0.5, lateBendStages: 17, lateStep: 0.3,
  // 転生 6 回目あたり（この番号）から先は、伸びをこれだけ足す。強化が安く感じられて、負けなくなるため
  farFrom: 30, farStep: 0.15,
  // 転生 28 回目あたりから先も、同じ理由で足す。0.025 にすると、負ける回数が 2〜3 倍になる
  deepFrom: 140, deepStep: 0.015,
  bite: 1.3, biteGrowth: 1.3,
  // 星の城から先で、噛む力が上がり始めるまでと、疲れ始めるまでの時間に掛ける。届かない挑戦を長く待たせないため
  lateHurry: 0.35,
  shards: 1, shardsGrowth: 7,
  // 星の城から先の、1 枚目と最後のかべの重さ（wallHp の何倍か。間は等しい幅で重くなる）
  wallFirst: 0.1, wallLast: 3,
  wallHp: 14, bossHp: 40, castleHp: 3, bossShards: 10, bossBite: 3,
};

// 転生 1 回目から順に変わる、鉄球の姿の名前。12 種を一巡するごとに「真」「極」が付く。最後まで来たらそのまま
const BALL_KINDS = ['星', '氷', '溶岩', '雷', '金', '毒', '月', '花', '闇', '歯車', '太陽', '虹'];
export const BALL_NAMES = ['', '真・', '極・', '天・', '神・', '覇・', '創・', '無・'].flatMap((rank) => BALL_KINDS.map((kind) => `${rank}${kind}の鉄球`));

// 前の 8 種は初めのステージから、FAR_MONSTERS は PLACES の場所ごとに 1 種ずつ出る
const FAR_MONSTERS = ['わたドリ', 'きらムシ', 'ゆらクラゲ', 'ぜんまい', 'こおりペン', 'ぷるぷる', 'ちょうちん', 'ひかりだね'];
const MONSTERS = ['こだま', 'トゲきのこ', 'ランタンムシ', 'いわガニ', 'ツボのぞき', 'はりカブト', 'かまどん', 'ほしクイ'];

// 星の城の先の場所。PLACE_STAGES ごとに変わる（転生できるようになる区切りと同じ）
export const PLACES = ['雲の上', '水晶の谷', '海の底', '歯車の都', '氷の原', 'お菓子の森', '千の鳥居', '光の庭'];
const PLACE_STAGES = REBIRTH_STEP;
// PLACES の 2 周目から、名前の前に付ける。ステージの上限までの周の数だけある
export const ROUND_NAMES = ['裏', '霧', '幻', '夢', '嵐', '焔', '影', '虹', '星', '刻', '無限', '果て'];

// scene は背景の番号（モンスター 8 種の道、星の城、PLACES の順）。
// lord は、場所の最後のステージで待つ主の番号（星の城、PLACES の順）で、いなければ null。
// round は PLACES を何周したか（1 から ROUND_NAMES が付く）
function placeOf(index) {
  const far = index - REBIRTH_STAGE - 1;
  if (far < 0) return index === REBIRTH_STAGE ? { place: '星の城', scene: REBIRTH_STAGE, lord: 0, round: 0 } : { scene: index, lord: null, round: 0 };
  const at = Math.floor(far / PLACE_STAGES);
  const round = Math.floor(at / PLACES.length);
  const lord = far % PLACE_STAGES === PLACE_STAGES - 1 ? 1 + (at % PLACES.length) : null;
  return { lord, round, place: `${round ? `${ROUND_NAMES[Math.min(round, ROUND_NAMES.length) - 1]}・` : ''}${PLACES[at % PLACES.length]}`, scene: REBIRTH_STAGE + 1 + (at % PLACES.length) };
}

// tint は、同じモンスターが何周目か。場所の 1・3・5 番目のステージには、その場所のモンスターが出る
function monsterOf(index) {
  const far = index - REBIRTH_STAGE - 1;
  if (far >= 0 && (far % PLACE_STAGES) % 2 === 0) {
    const at = Math.floor(far / PLACE_STAGES);
    const kind = at % PLACES.length;
    return { monster: FAR_MONSTERS[kind], monsterIndex: MONSTERS.length + kind, tint: Math.floor(at / PLACES.length) };
  }
  const kind = index % MONSTERS.length;
  return { monster: MONSTERS[kind], monsterIndex: kind, tint: Math.floor(index / MONSTERS.length) };
}

// n は、星の城を 1 とした番号
function lateExponent(n) {
  if (n <= 0) return 0;
  const c = STAGE_CURVE;
  return c.late * Math.min(n, c.lateBendStages) ** c.lateBend + c.lateStep * Math.max(0, n - c.lateBendStages) + c.farStep * Math.max(0, n - c.farFrom) + c.deepStep * Math.max(0, n - c.deepFrom);
}

// HP の桁がこれを超えるステージでは、超えた桁（shift）を HP と攻撃の両方から外して計算する。
// そのまま計算すると、数の上限（約 1e308）に当たる
const HP_DIGITS = 200;

function hpOf(index) {
  const c = STAGE_CURVE;
  const at = index;
  // 伸び率は段々大きくなるが、ステージ 9 から先は一定にする（二乗で伸び続けると詰むため）
  const m = Math.min(at, REBIRTH_STAGE);
  const curve = (m * (m - 1)) / 2 + (at - m) * m;
  const late = lateExponent(at - REBIRTH_STAGE + 1);
  const digits = Math.log10(c.hp) + at * Math.log10(c.hpGrowth) + curve * Math.log10(c.hpCurve) + late;
  const shift = Math.max(0, Math.floor(digits) - HP_DIGITS);
  if (shift > 0) return { hp: 10 ** (digits - shift), shift };
  return { hp: Math.round(c.hp * c.hpGrowth ** at * c.hpCurve ** curve * 10 ** late), shift };
}

// 遠いステージで、もらえるかけらから外す桁（purse）。save.purse は、持っているかけらから外してある桁。
// 強化の倍率も同じくらいの桁で伸びるので、式の桁の 2 倍を外す
const SHARD_DIGITS = 60;
// ステージ 300 から先は、強化の倍率からも外す（shardCut）。1 体ぶんの式からこれ以上外すと、小さすぎて 0 になる
const SHARD_CUT = { from: 299, step: 0.4 };

export function stageAt(index) {
  const c = STAGE_CURVE;
  const shardDigits = Math.log10(c.shards) + index * Math.log10(c.shardsGrowth);
  const purse = Math.max(0, Math.floor((shardDigits - SHARD_DIGITS) * 2));
  const spare = Math.floor(Math.max(0, index - SHARD_CUT.from) * SHARD_CUT.step);
  const { hp, shift } = hpOf(index);
  const shardsPerKill = purse > 0 ? 10 ** (shardDigits - purse) : Math.round(c.shards * c.shardsGrowth ** index);
  const bite = c.bite * c.biteGrowth ** index;
  // ステージ 9 は、1 回目の転生で開く「星の城」
  const castle = index === REBIRTH_STAGE;
  return {
    index,
    name: `ステージ ${index + 1}`,
    ...placeOf(index),
    castle,
    ...monsterOf(index),
    length: Math.min(c.lengthCap, c.length + c.lengthStep * index),
    walls: 3 + Math.min(2, Math.floor(index / 3)),
    spawn: c.spawn + c.spawnStep * Math.min(index, c.spawnCapStage),
    hp,
    shift,
    bite,
    hurry: index < REBIRTH_STAGE ? 1 : c.lateHurry,
    shardsPerKill,
    purse: purse + spare,
    shardCut: 10 ** -spare,
    wallHp: hp * c.wallHp,
    bossHp: hp * c.bossHp * (castle ? c.castleHp : 1),
    bossBite: bite * c.bossBite,
    bossShards: shardsPerKill * c.bossShards,
  };
}

export const STAGES = MONSTERS.map((_, index) => stageAt(index));

// version 2（公開版）の最大の段。保存データの検査と変換に使うので変えない
export const V2_MAX = {
  reach: 12, width: 10, spin: 10, blades: 3, wave: 8, power: 20, critChance: 10, critPower: 10, doubleHit: 8,
  bossPower: 8, finisher: 5, bump: 6, burst: 8, burstSize: 6, knockback: 8, hp: 10, heal: 8, armor: 8, lastStand: 3,
  shards: 10, bossShards: 8, goldChance: 8, goldValue: 6, combo: 8,
};

// version 3 の最大の段。保存データの検査に使う
export const V3_MAX = {
  reach: 6, width: 5, spin: 5, blades: 3, wave: 4, chargeBlow: 4, power: 10, critChance: 5, critPower: 5, stomp: 4,
  bump: 3, burst: 4, knockback: 4, hp: 5, heal: 4, lastStand: 2, shards: 5, bossShards: 4, goldChance: 4,
};

// 基本の 19 種が開くステージ。featured の 1 段目は無料
const core = CORE_IDS.map((id) => UPGRADES.find((u) => u.id === id));
export const UNLOCKS = [...new Set(core.map((u) => u.needs.stage))].sort((a, b) => a - b).map((stage) => ({
  stage,
  featured: core.filter((u) => u.needs.stage === stage && u.free).map((u) => u.id),
  others: core.filter((u) => u.needs.stage === stage && !u.free).map((u) => u.id),
}));

// 描画が使う定数
export const WEAPON = {
  ballRadius: 9, ballDamage: 2,
  wallTreasureShare: 0.8,
  trailWidth: 6, trailWidthGrowth: 1.2,
  shake: 1, shakePerPower: 0.5,
  particles: 4, particlesPerPower: 1,
  afterimages: 1,
};

// 1 tick が重くならないようにする上限
export const BURSTS_PER_TICK = 20;
export const BUMP_CANDIDATES = 24;
export const BURST_MONSTER_RANGE = 100;
export const CHARGE_BLOW_IMPACT_TICK = 14;
// モンスターとかべの半径の和より大きくする
export const BUMP_CELL = 50;
export const BUMP_MIN_SPEED = 0.6;
// 玉突きで次の敵が飛ぶ速さの割合
export const BUMP_CARRY = 0.85;

// version 1 の強化に使った分を返金するための値段
export const OLD_UPGRADES = { reach: 7, arc: 7, power: 12, speed: 7 };
export const OLD_COST_BASE = 12;
export const OLD_COST_GROWTH = 1.8;

// 転生の回数で増えていく主人公の装い。最後の転生の近くまで続く
export const OUTFITS = [
  { rebirths: 1, name: '旅のマント' },
  { rebirths: 3, name: '角のかぶと' },
  { rebirths: 6, name: '鋼のよろい' },
  { rebirths: 10, name: '白いつばさ' },
  { rebirths: 15, name: '黄金のよろい' },
  { rebirths: 20, name: '光の輪' },
  { rebirths: 25, name: '炎のつばさ' },
  { rebirths: 30, name: '王のかんむり' },
  { rebirths: 37, name: '星空のマント' },
  { rebirths: 42, name: '六枚のつばさ' },
  { rebirths: 47, name: '光のよろい' },
  { rebirths: 52, name: '竜のつばさ' },
  { rebirths: 57, name: '太陽の輪' },
  { rebirths: 64, name: '漆黒のよろい' },
  { rebirths: 72, name: '水晶の竜翼' },
  { rebirths: 80, name: '二重の光輪' },
  { rebirths: 88, name: '七つの星' },
  { rebirths: 96, name: '覇王の竜翼' },
];
