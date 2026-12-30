import { isValidSave, newSave, upgradeOldSave } from '../sim/meta.js';

const SAVE_KEY = 'breakthrough-save-v4';
// 最後に保存した時刻（ミリ秒）
const TIME_KEY = 'breakthrough-saved-at';
// 決着する前に離れた挑戦で集めた分。保存データとは分けて置き、保存データを書いたら消す
const REST_KEY = 'breakthrough-rest';
// お年玉を最後に渡した年
const GIFT_KEY = 'breakthrough-new-year';
// 版を戻せるように、古いキーは残す
const OLD_KEYS = ['breakthrough-save-v3', 'breakthrough-save-v1'];

// refunded は、強化を持っていた version 1 の保存データを変換したとき
export function loadSave() {
  for (const key of [SAVE_KEY, ...OLD_KEYS]) {
    try {
      const stored = JSON.parse(localStorage.getItem(key));
      // 1.9.1 までは、遠いステージでかけらが数でなくなることがあり、null で保存された
      if (stored?.shards === null) stored.shards = 0;
      if (isValidSave(stored)) {
        const refunded = stored.version === 1 && Object.values(stored.levels).some((level) => level > 0);
        return { save: upgradeOldSave(stored), refunded };
      }
    } catch {
      // 壊れた保存データは最初からにする
    }
  }
  return { save: newSave(), refunded: false };
}

// 最後に保存してからの分。時刻が無いときと、時計が戻ったときは 0
export function minutesAway() {
  try {
    const at = Number(localStorage.getItem(TIME_KEY));
    return at > 0 ? Math.max(0, (Date.now() - at) / 60000) : 0;
  } catch {
    return 0;
  }
}

export function storeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
    localStorage.setItem(TIME_KEY, String(Date.now()));
    localStorage.removeItem(REST_KEY);
  } catch {
    // 保存の禁止や容量超過でも遊べるようにする
  }
}

// 読めないときは、何度も渡さないように、渡した扱いにする
export function giftYear() {
  try {
    return Number(localStorage.getItem(GIFT_KEY));
  } catch {
    return new Date().getFullYear();
  }
}

export function storeGiftYear(year) {
  try {
    localStorage.setItem(GIFT_KEY, String(year));
  } catch {
    // 保存の禁止や容量超過でも遊べるようにする
  }
}

export function storeRest({ attempts, rebirths }, { shards, purse, killed, golds, topHit }) {
  try {
    localStorage.setItem(REST_KEY, JSON.stringify({ attempts, rebirths, shards, purse, killed, golds, topHit }));
  } catch {
    // 保存の禁止や容量超過でも遊べるようにする
  }
}

// 別のタブで先へ進んだときなど、save の続きでないものは使わない。無ければ null
export function loadRest(save) {
  try {
    const rest = JSON.parse(localStorage.getItem(REST_KEY));
    const usable = rest && ['shards', 'purse', 'killed', 'topHit'].every((name) => Number.isFinite(rest[name]) && rest[name] >= 0)
      && rest.attempts === save.attempts && rest.rebirths === save.rebirths;
    return usable ? { ...rest, golds: Number.isFinite(rest.golds) && rest.golds > 0 ? rest.golds : 0 } : null;
  } catch {
    return null;
  }
}

export function eraseSave() {
  try {
    for (const key of [SAVE_KEY, TIME_KEY, REST_KEY, ...OLD_KEYS]) localStorage.removeItem(key);
  } catch {
    // 保存の禁止でも最初からにできる
  }
}
