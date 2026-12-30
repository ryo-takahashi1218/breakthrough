import { collectFeats } from './feats.js';
import { createRng } from './rng.js';
import {
  STAGES, UPGRADES, UNLOCKS, WEAPON, OLD_UPGRADES, OLD_COST_BASE, OLD_COST_GROWTH, TICKS_PER_SECOND,
  V2_MAX, V3_MAX, DASH_TICKS, SHARDS_MAX, CATCH_UP, REBIRTH_BONUS, RESONANCE, REBIRTH_STAGE, REBIRTH_STEP, BALL_NAMES, OUTFITS, stageAt,
} from './data.js';
import { STATS, WHEN_STATE } from './stats.js';

const noLevels = () => Object.fromEntries(UPGRADES.map(({ id }) => [id, 0]));
const byId = new Map(UPGRADES.map((u) => [u.id, u]));

export function newSave() {
  return { version: 4, shards: 0, levels: noLevels(), stage: 0, cleared: false, attempts: 0, rebirths: 0, best: 0, seen: [], feats: [], kills: 0 };
}

// 転生しても、一度開いた技は開いたまま
const openStage = (save) => Math.max(save.stage, save.best ?? 0);

// 目玉は開いた時点で 1 段目を持っている
function grantFeatured(levels, stage) {
  for (const u of UPGRADES) {
    if (u.free && u.needs.stage <= stage) levels[u.id] = Math.max(1, levels[u.id] ?? 0);
  }
}

// 初めて負けたら、もらえる技。最初の数分で、見た目がすぐ変わるようにする
export const FIRST_SKILL = 'burst';
const getsFirstSkill = (save, { won }) => !won && save.rebirths === 0 && save.stage === 0 && !save.levels[FIRST_SKILL];

const meets = (save, { stage = 0, id, level = 1, rebirths = 0 }) =>
  stage <= openStage(save) && rebirths <= (save.rebirths ?? 0) && (!id || (save.levels[id] ?? 0) >= level);

const isUnlocked = (save, u) => save.levels[u.id] > 0 || meets(save, u.needs);

export const visibleUpgrades = (save) => UPGRADES.filter((u) => isUnlocked(save, u));

export function markSeen(save, ids) {
  save.seen = [...new Set([...save.seen, ...ids])];
}

// 前の版の保存データに足りないものを補う。seen が無ければ、開いているものを全部見たことにする
function fillSeen(save) {
  if (!Array.isArray(save.feats)) save.feats = [];
  if (!isCount(save.kills)) save.kills = 0;
  for (const name of ['golds', 'crowd']) if (save[name] !== undefined && !isCount(save[name])) delete save[name];
  save.seen ??= visibleUpgrades(save).map((u) => u.id);
  return save;
}

// 次に開く強化（暗く見せる分）。早く開くものから
export const nextUpgrades = (save, count = 6) => UPGRADES.filter((u) => !isUnlocked(save, u))
  .sort((a, b) => (a.needs.rebirths ?? 0) - (b.needs.rebirths ?? 0)
    || (a.needs.stage ?? 0) - (b.needs.stage ?? 0) || a.cost - b.cost)
  .slice(0, count);

export const nextUnlock = (save) => UNLOCKS.find((u) => u.stage > openStage(save)) ?? null;

export function newlyUnlocked(stageBefore, stageAfter) {
  const opened = UNLOCKS.filter((u) => u.stage > stageBefore && u.stage <= stageAfter);
  return [...opened.flatMap((u) => u.featured), ...opened.flatMap((u) => u.others)];
}

const isCount = (value) => Number.isInteger(value) && value >= 0;

// 12 種の版の保存データには、この id 以外が無い
const FIRST_IDS = new Set([
  'reach', 'width', 'spin', 'blades', 'power', 'critChance', 'critPower', 'knockback', 'hp', 'heal', 'shards', 'bossShards',
]);

const MAX_LEVELS = { 1: OLD_UPGRADES, 2: V2_MAX, 3: V3_MAX, 4: Object.fromEntries(UPGRADES.map((u) => [u.id, u.max])) };
// 値段や威力が Infinity にならない範囲
const LEVEL_LIMIT = 10000;
const PURSE_LIMIT = 10000;
export const STAGE_LIMIT = 500;
const REBIRTH_LIMIT = 500;

// version 3 からは、技を足しても読めるように、足りない id と知らない id を許す
export function isValidSave(value) {
  return (
    value !== null &&
    typeof value === 'object' &&
    Object.keys(MAX_LEVELS).some((version) => value.version === Number(version)) &&
    isCount(value.shards) &&
    (value.purse === undefined || (isCount(value.purse) && value.purse < PURSE_LIMIT)) &&
    typeof value.levels === 'object' &&
    value.levels !== null &&
    Object.entries(MAX_LEVELS[value.version]).every(([id, max]) => {
      const level = value.levels[id];
      if (level === undefined && (value.version >= 3 || (value.version === 2 && !FIRST_IDS.has(id)))) return true;
      return isCount(level) && level <= Math.min(max, LEVEL_LIMIT);
    }) &&
    (value.conquests === undefined || isCount(value.conquests)) &&
    (value.topHit === undefined || (Number.isFinite(value.topHit) && value.topHit >= 0)) &&
    isCount(value.stage) &&
    value.stage < (value.version === 4 ? STAGE_LIMIT : STAGES.length) &&
    typeof value.cleared === 'boolean' &&
    isCount(value.attempts) &&
    (value.version !== 4 || (isCount(value.rebirths) && value.rebirths < REBIRTH_LIMIT
      && isCount(value.best) && value.best < STAGE_LIMIT
      && (value.seen === undefined || (Array.isArray(value.seen) && value.seen.every((id) => typeof id === 'string')))))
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

// 1.23.0 までの、HP が伸びる最後のステージ
const OLD_HP_LAST = 140;

export function upgradeOldSave(save) {
  if (save.version === 4) {
    const next = { ...save, levels: { ...noLevels(), ...save.levels } };
    // HP が伸びなかった所まで進んでいると強さが足りないので、ここへ戻す（best は残るので、すぐ追い付く）
    if (next.purse === undefined) next.stage = Math.min(next.stage, OLD_HP_LAST);
    grantFeatured(next.levels, openStage(next));
    return fillSeen(next);
  }
  let levels = save.levels;
  let { shards } = save;
  if (save.version === 1) {
    shards += oldSpent(levels);
    levels = {};
  } else if (save.version === 2) levels = halve(levels);
  const next = { ...save, version: 4, shards, levels: { ...noLevels(), ...levels }, rebirths: 0 };
  // ステージが少なかった版でクリア済みの保存データは、増えたステージから続ける。8 を越えていれば、すぐ転生できる
  if (next.cleared && next.stage < REBIRTH_STAGE - 1) Object.assign(next, { stage: next.stage + 1, cleared: false });
  next.best = next.stage;
  grantFeatured(next.levels, next.stage);
  delete next.seen;
  return fillSeen(next);
}

// 段の値段。purse は外す桁
const priceAt = (u, level, purse = 0) => (purse > 0
  ? 10 ** (Math.log10(u.cost) + level * Math.log10(u.growth) - purse) : Math.round(u.cost * u.growth ** level));

// 持っているかけらがこれを超えたら、PURSE_STEP 桁を外す
const PURSE_FULL = 1e200;
const PURSE_STEP = 100;

function setPurse(save, purse) {
  save.shards = Math.round(save.shards * 10 ** ((save.purse ?? 0) - purse));
  save.purse = purse;
}

// amount は、purse 桁を外してある数。桁を外すのは増えるときだけで、転生すると 0 に戻る
function addShards(save, amount, purse = 0) {
  if (purse > (save.purse ?? 0)) setPurse(save, purse);
  save.shards = Math.min(SHARDS_MAX, save.shards + Math.round(amount * 10 ** (purse - (save.purse ?? 0))));
  if (save.shards > PURSE_FULL) setPurse(save, (save.purse ?? 0) + PURSE_STEP);
}

// 最大の段か、まだ開いていなければ null。save.shards と同じ桁を外してある
export function upgradeCost(save, id) {
  const u = byId.get(id);
  const level = save.levels[id] ?? 0;
  if (level >= u.max || !(level > 0 || meets(save, u.needs))) return null;
  return priceAt(u, level, save.purse);
}

export function buyUpgrade(save, id) {
  const cost = upgradeCost(save, id);
  if (cost === null || save.shards < cost) return false;
  save.shards = Math.round(save.shards - cost);
  save.levels[id] = (save.levels[id] ?? 0) + 1;
  return true;
}

export function buyMax(save, id) {
  let bought = 0;
  while (buyUpgrade(save, id)) bought += 1;
  return bought;
}

// 安い順に買えるだけ買う。kinds は買った種類の数、levels は段の合計
export function buyCheapest(save) {
  const kinds = new Set();
  let levels = 0;
  for (;;) {
    let best = null;
    let cost = Infinity;
    for (const u of UPGRADES) {
      const price = upgradeCost(save, u.id);
      if (price !== null && price < cost) {
        best = u.id;
        cost = price;
      }
    }
    if (best === null || !buyUpgrade(save, best)) return { kinds: kinds.size, levels };
    kinds.add(best);
    levels += 1;
  }
}

// 持っている強化の値段の合計
function spent(save) {
  let sum = 0;
  for (const u of UPGRADES) {
    const level = save.levels[u.id] ?? 0;
    for (let i = 0; i < level; i += 1) sum += priceAt(u, i, save.purse);
  }
  return sum;
}

// 転生したあと、一番先のステージで負けたときと、前の転生までに越えたステージへ戻る途中では、これだけは入る。
// 強さが桁で伸びるので、買い方が悪いと何も倒せず、かけらが入らないまま抜け出せなくなるため
const consolation = (save, { stage, won, ticks }) => {
  if (stage !== save.stage) return 0;
  if (save.rebirths === 0) return save.losses >= CATCH_UP.after ? Math.round(spent(save) * CATCH_UP.first) : 0;
  if (stage < save.best) return Math.round(spent(save) * (won && ticks <= DASH_TICKS ? CATCH_UP.loss : CATCH_UP.back));
  return won ? 0 : Math.round(spent(save) * CATCH_UP.loss);
};

// 記録を 1 つ達成するともらえるかけら。持っている強化の値段の合計に掛ける。転生する前は達成が続くので小さくする。
// 一度に数えるのは FEAT_MAX 個まで
const FEAT_REWARD = { first: 0.05, later: 0.5 };
const FEAT_MAX = 5;

// save.purse の桁を外してある数
export const featReward = (save, count) => spent(save) * (save.rebirths ? FEAT_REWARD.later : FEAT_REWARD.first) * Math.min(FEAT_MAX, count);

// 実際に増えたかけらの数（save.purse の桁を外してある）を返す。新しい記録は save.feats の後ろに足す
export function applyResult(save, result) {
  const { shards, purse = 0 } = save;
  settle(save, result);
  countKills(save, result);
  if (result.topHit > (save.topHit ?? 0)) save.topHit = result.topHit;
  const fresh = collectFeats(save).length;
  if (fresh > 0) addShards(save, featReward(save, fresh), save.purse);
  return save.shards - Math.round(shards * 10 ** (purse - (save.purse ?? 0)));
}

// 閉じていた間のかけら。AWAY.full 分で満ち、持っている強化の値段の合計に掛ける。満ちても、進むのは 1〜2 ステージほど
export const AWAY = { least: 10, full: 480, first: 1.5, later: 12 };

// 増えたかけらの数（save.purse の桁を外してある）を返す。短い間と、何も買っていないときは 0
export function welcomeBack(save, minutes) {
  if (!(minutes >= AWAY.least)) return 0;
  const gain = Math.floor(spent(save) * (save.rebirths ? AWAY.later : AWAY.first) * Math.min(1, minutes / AWAY.full));
  if (gain < 1) return 0;
  const { shards, purse = 0 } = save;
  addShards(save, gain, purse);
  return save.shards - shards * 10 ** (purse - (save.purse ?? 0));
}

// 決着する前に閉じた挑戦で集めた分を足し、増えたかけらの数（save.purse の桁を外してある）を返す。挑戦の回数には数えない
export function addRest(save, { shards: amount, purse: scale, killed, golds, topHit }) {
  const { shards, purse = 0 } = save;
  addShards(save, amount, scale);
  countKills(save, { killed, golds });
  if (topHit > (save.topHit ?? 0)) save.topHit = topHit;
  return save.shards - Math.round(shards * 10 ** (purse - (save.purse ?? 0)));
}

// 倒した数、金の敵の数、1 回の挑戦で一番多く倒した数。前の版の保存データには、あとの 2 つが無い
function countKills(save, { killed = 0, golds = 0 }) {
  save.kills += killed;
  save.golds = (save.golds ?? 0) + golds;
  save.crowd = Math.max(save.crowd ?? 0, killed);
}

function settle(save, result) {
  // 一番先のステージで続けて負けた回数。無い保存データは 0 から数える
  if (result.stage === save.stage) save.losses = result.won ? 0 : (save.losses ?? 0) + 1;
  // 桁をそろえてから比べる
  const purse = Math.max(save.purse ?? 0, result.purse ?? 0);
  if (purse > (save.purse ?? 0)) setPurse(save, purse);
  addShards(save, Math.max(result.shards * 10 ** ((result.purse ?? 0) - purse), consolation(save, result)), purse);
  save.attempts += 1;
  if (getsFirstSkill(save, result)) save.levels[FIRST_SKILL] = 1;
  // 負けて何も買えないと、強くなる遊びに入れない
  if (!result.won) {
    const costs = visibleUpgrades(save).map((u) => upgradeCost(save, u.id)).filter((cost) => cost !== null);
    if (costs.length > 0) save.shards = Math.max(save.shards, Math.ceil(Math.min(...costs)));
  }
  if (!result.won || result.stage !== save.stage) return;
  if (save.stage === REBIRTH_STAGE - 1) save.cleared = true;
  // 転生するまでは、ステージ 8 が最後
  if (save.rebirths === 0 && save.stage === REBIRTH_STAGE - 1) return;
  // 保存データとして読める数を超えると、次に開いたときに最初からになる
  if (save.stage + 1 >= STAGE_LIMIT) {
    // 最後のステージを越えた回数。まだの保存データには無い
    save.conquests = (save.conquests ?? 0) + 1;
    return;
  }
  save.stage += 1;
  save.best = Math.max(save.best, save.stage);
  grantFeatured(save.levels, save.stage);
}

// 転生に必要な、越えるステージの数
const needStage = (rebirths) => (rebirths ? REBIRTH_STAGE + 1 + REBIRTH_STEP * rebirths : REBIRTH_STAGE);

function bonusOf(rebirths) {
  const b = REBIRTH_BONUS;
  return {
    damage: b.damage ** rebirths,
    shards: b.shards ** rebirths,
    hp: b.hp ** rebirths,
    walk: Math.min(b.walkMax, 1 + b.walk * rebirths),
  };
}

// お宝ラッシュ。chance の割合で起き、かけらが shards 倍になる
export const TREASURE = { chance: 0.2, shards: 5 };
// 挑戦の中の乱数と同じ並びにならないように、種をずらす
const TREASURE_SALT = 0x7ea68;

// 巨大鉄球。お宝ラッシュと同じ抽選の、反対の端で当てるので、重ならない
export const GIANT = { chance: 0.15, damage: 3, size: 1.7 };

// 大行進。モンスターが spawn 倍湧き、かけらが shards 倍になる。抽選は巨大鉄球の隣で当てる
export const MARCH = { chance: 0.12, spawn: 4, shards: 2 };

// その回だけの特別なこと。'treasure'・'giant'・'march'、無ければ null
export function specialOf(save, stage, seed) {
  if (save.rebirths === 0 || stage !== save.stage || save.stage < save.best) return null;
  const drawn = createRng((seed ^ TREASURE_SALT) >>> 0)();
  if (drawn < TREASURE.chance) return 'treasure';
  if (drawn >= 1 - GIANT.chance) return 'giant';
  return drawn >= 1 - GIANT.chance - MARCH.chance ? 'march' : null;
}

// 転生したあとの戻り道で、強化の画面を挟まずに次へ進むか。一番先のステージの前では止まり、強化を選べるようにする
export const canDash = (save, { won }) => save.rebirths > 0 && won && save.stage < save.best;

// 続けて passed ステージ駆け抜けたあと、一度にまとめて越えてよいステージの数。一番先の手前の 1 つは、必ず見せる
export const leapSize = (save, passed) => Math.max(0, Math.min(passed < 5 ? 0 : passed < 20 ? 2 : passed < 80 ? 5 : passed < 200 ? 10 : 20, save.best - 1 - save.stage));

const FEATURES = { 1: ['星の城', '駆け抜け'], 2: ['自動でまとめ買い'], 3: ['自動でもう一度'], 4: ['2 倍速'], 6: ['自動で転生'], 8: ['3 倍速'] };

// 今転生したらどうなるか。gains は転生したあとの倍率
export function rebirthInfo(save) {
  const count = save.rebirths;
  const need = needStage(count);
  const next = count + 1;
  const looks = [...BALL_NAMES.slice(count, next), ...OUTFITS.filter((o) => o.rebirths === next).map((o) => o.name)];
  return {
    ready: count === 0 ? save.cleared : save.stage >= need,
    count,
    needStage: need,
    gains: bonusOf(next),
    looks,
    opens: [...looks, ...(FEATURES[next] ?? []), ...UPGRADES.filter((u) => u.needs.rebirths === next).map((u) => u.name)],
  };
}

export function rebirth(save) {
  if (!rebirthInfo(save).ready) return save;
  const next = {
    ...newSave(), rebirths: save.rebirths + 1, best: save.best, attempts: save.attempts, cleared: save.cleared, seen: save.seen,
    feats: save.feats, kills: save.kills,
  };
  if (save.unit !== undefined) next.unit = save.unit;
  if (save.topHit !== undefined) next.topHit = save.topHit;
  if (save.conquests !== undefined) next.conquests = save.conquests;
  if (save.golds !== undefined) next.golds = save.golds;
  if (save.crowd !== undefined) next.crowd = save.crowd;
  grantFeatured(next.levels, next.best);
  return next;
}

// 外す shift 桁を、技の量と倍率に分ける。片方だけだと、数の上限か下限に当たる。
// ステージ 300 を越えると、技ごとの威力や怒り・から割りの倍率も上限に近づくので、CUT_BEND を超えた分は、
// それぞれの伸びに合わせて、技の量・技ごとの威力（TECHS）・倍率を掛け終わったあと（ratio）から外す。
// 稲妻などは 1 発の強さに回数（回る速さで伸びる）を掛けるので、1 発の強さが下限の 1 に届くと、逆に強くなりすぎる
const CUT_BEND = 835;
const TECHS = [...Object.keys(RESONANCE.weights), 'burst.damage'];
function cutsOf(shift) {
  const near = Math.min(shift, CUT_BEND);
  const far = shift - near;
  const power = Math.round(near * 0.65);
  const more = Math.round(far * 0.3);
  const tech = Math.round(far * 0.28);
  const cuts = { power: power + more, damage: near - power };
  if (tech > 0) for (const name of TECHS) cuts[name] = tech;
  return { cuts, tech, ratio: far - more - tech };
}
// 掛け始める前に外すのはここまで。これより小さい数は 0 になる。残りは掛け終わってから外す
const EARLY_CUT = 300;

// 表を回して、条件ごとの足し算と掛け算にまとめる
function collect(levels, cuts) {
  const base = {};
  for (const name of Object.keys(cuts)) base[name] = { add: 0, mul: 10 ** -Math.min(EARLY_CUT, cuts[name]) };
  const cond = {};
  for (const u of UPGRADES) {
    const level = levels[u.id] ?? 0;
    if (!level) continue;
    for (const e of u.effects) {
      const k = e.per ? Math.floor((levels[e.per.id] ?? 0) / e.per.every) : 1;
      const bucket = e.when ? (cond[e.when] ??= {}) : base;
      const sum = (bucket[e.stat] ??= { add: 0, mul: 1 });
      if (e.first !== undefined) sum.add += e.mul ? e.first * e.mul ** (level - 1) : e.first + (e.add ?? 0) * (level - 1);
      else if (e.mul) sum.mul *= e.mul ** (level * k);
      else sum.add += e.add * level * k;
    }
  }
  return { base, cond };
}

const RESONANT = Object.entries(RESONANCE.weights);

// 傾きは 0 から 1 の間なので、どの技の段を足しても、ほかの技は弱くならない
function narrow(gap) {
  const { gapFrom, gapMost } = RESONANCE;
  const wide = Math.abs(gap) - gapFrom;
  if (wide <= 0) return gap;
  const room = gapMost - gapFrom;
  return Math.sign(gap) * (gapFrom + room * (1 - Math.exp(-wide / room)));
}

function resonate(stats) {
  let sum = 0;
  for (const [name, weight] of RESONANT) sum += (stats[name] * weight * RESONANCE.voices[name]) ** RESONANCE.power;
  const chord = sum ** (1 / RESONANCE.power);
  const bolt = stats['bolt.damage'] * RESONANCE.weights['bolt.damage'];
  for (const [name, weight] of RESONANT) {
    const own = stats[name] * weight;
    if (own === 0) continue;
    let lift = (chord / own) ** RESONANCE.share;
    if (bolt > 0) {
      const gap = (1 - RESONANCE.share) * (Math.log10(own) - Math.log10(bolt));
      lift *= 10 ** (narrow(gap) - gap);
    }
    stats[name] *= lift;
    if (name === 'burst.shard') stats['burst.damage'] *= lift;
  }
}

function statsOf(buckets, bonus, resonant, cuts, special) {
  const stats = {};
  for (const [name, { init, min = -Infinity, max = Infinity }] of Object.entries(STATS)) {
    let add = 0;
    let mul = 1;
    for (const bucket of buckets) {
      const sum = bucket[name];
      if (!sum) continue;
      add += sum.add;
      mul *= sum.mul;
    }
    stats[name] = Math.min(max, Math.max(min, (init + add) * mul));
  }
  stats.damage *= bonus.damage;
  if (special === 'giant') {
    stats.damage *= GIANT.damage;
    stats['ball.radius'] *= GIANT.size;
  }
  stats.shards *= bonus.shards;
  if (special === 'treasure') stats.shards *= TREASURE.shards;
  if (special === 'march') {
    stats.spawn *= MARCH.spawn;
    stats.shards *= MARCH.shards;
  }
  stats.hp *= bonus.hp;
  stats['walk.speed'] *= bonus.walk;
  if (resonant) resonate(stats);
  // 一度に掛けると、掛ける数のほうが 0 になる
  for (const name of Object.keys(cuts)) {
    for (let rest = cuts[name] - EARLY_CUT; rest > 0; rest -= EARLY_CUT) stats[name] *= 10 ** -Math.min(EARLY_CUT, rest);
  }
  return stats;
}

// shift は、敵の HP から外した桁（stageAt）
export function weaponStats(levels, rebirths = 0, shift = 0, special = null) {
  const { cuts, tech, ratio } = cutsOf(shift);
  const { base, cond } = collect(levels, cuts);
  const bonus = bonusOf(rebirths);
  const resonant = rebirths > 0;
  const stats = statsOf([base], bonus, resonant, cuts, special);
  const variants = [stats];
  // mask は WHEN_STATE の順のビット
  const variant = (mask) => (variants[mask] ??=
    statsOf([base, ...WHEN_STATE.filter((_, i) => mask & (1 << i)).map((when) => cond[when] ?? {})], bonus, resonant, cuts, special));
  const level = (id) => levels[id] ?? 0;
  return {
    stats,
    cond,
    variant: WHEN_STATE.some((when) => cond[when]) ? variant : null,
    // 鉄球の一撃は技の威力を掛けないので、技の威力から外した桁をここで合わせる
    ballCut: 10 ** -tech,
    ratioCut: 10 ** -ratio,
    reach: stats.reach,
    count: stats['ball.count'],
    ballRadius: stats['ball.radius'],
    spin: (Math.PI * 2 * stats['ball.spin']) / TICKS_PER_SECOND,
    maxHp: Math.round(stats.hp),
    // 描画が重くならないように、見た目の値は頭打ちにする
    visual: {
      trailWidth: Math.min(40, WEAPON.trailWidth * WEAPON.trailWidthGrowth ** level('width')),
      shake: Math.min(12, WEAPON.shake + WEAPON.shakePerPower * level('power')),
      particles: Math.min(30, WEAPON.particles + WEAPON.particlesPerPower * level('power')),
      afterimages: Math.min(12, WEAPON.afterimages + level('spin')),
    },
  };
}

// 一番強い攻撃（鉄球か稲妻）1 回分の威力が、10 の何乗か。積にすると数の上限を超えるので、桁で足す。
// 何倍になったかを見せるためのもので、外した桁は含まない
export function mightOf(save) {
  const { stats } = weaponStats(save.levels, save.rebirths, stageAt(save.stage).shift);
  const bolt = stats['bolt.damage'] > 0 ? Math.log10(stats['tech.damage']) + Math.log10(stats['bolt.damage']) : 0;
  return Math.log10(stats.power) + Math.log10(stats.damage) + Math.max(0, bolt);
}
