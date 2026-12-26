import { isValidSave, newSave, upgradeOldSave } from '../sim/meta.js';

const SAVE_KEY = 'breakthrough-save-v1';

export function loadSave() {
  try {
    const save = JSON.parse(localStorage.getItem(SAVE_KEY));
    if (isValidSave(save)) return upgradeOldSave(save);
  } catch {
    // 壊れた保存データは最初からにする
  }
  return newSave();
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
