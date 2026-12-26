import { isValidSave, newSave, upgradeOldSave } from '../sim/meta.js';

const SAVE_KEY = 'breakthrough-save-v1';

// refunded は、強化を持っていた version 1 の保存データを変換したとき
export function loadSave() {
  try {
    const stored = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (isValidSave(stored)) {
      const refunded = stored.version === 1 && Object.values(stored.levels).some((level) => level > 0);
      return { save: upgradeOldSave(stored), refunded };
    }
  } catch {
    // 壊れた保存データは最初からにする
  }
  return { save: newSave(), refunded: false };
}

export function storeSave(save) {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(save));
  } catch {
    // 保存の禁止や容量超過でも遊べるようにする
  }
}

export function eraseSave() {
  try {
    localStorage.removeItem(SAVE_KEY);
  } catch {
    // 保存の禁止でも最初からにできる
  }
}
