import { isValidSave } from '../sim/meta.js';
import { storeSave } from './storage.js';

// 形を変えるときは、この番号を上げて、古いコードも読めるようにする
const PREFIX = 'BT1-';
const byId = (id) => document.getElementById(id);

export const codeOf = (save) => PREFIX + btoa(JSON.stringify(save));

// 途中の改行や空白は無視する。読めなければ null
export function saveOf(code) {
  const text = code.replace(/\s+/g, '');
  if (!text.startsWith(PREFIX)) return null;
  try {
    const save = JSON.parse(atob(text.slice(PREFIX.length)));
    return isValidSave(save) ? save : null;
  } catch {
    return null;
  }
}

const progressOf = ({ stage, rebirths = 0 }) => `${rebirths ? `転生 ${rebirths} 回・` : ''}ステージ ${stage + 1}`;

// 保存データをコードにして控え、別の端末や消えたあとに戻す
export function createBackup(currentSave, copied) {
  const dialog = byId('backup-dialog');
  const own = byId('backup-own');
  const input = byId('backup-input');
  const note = byId('backup-note');

  const open = () => {
    const save = currentSave();
    byId('backup-own-section').hidden = save.attempts === 0;
    own.value = codeOf(save);
    input.value = '';
    note.textContent = '';
    dialog.hidden = false;
  };
  for (const id of ['backup-button', 'keep-button']) byId(id).addEventListener('click', open);
  byId('backup-close').addEventListener('click', () => { dialog.hidden = true; });
  byId('backup-copy').addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(own.value);
      note.textContent = 'コピーした。メモなどに貼って残そう';
      copied();
    } catch {
      own.focus();
      own.setSelectionRange(0, own.value.length);
      note.textContent = 'コピーできなかった。上のコードを長押しでコピーして';
    }
  });
  byId('backup-restore').addEventListener('click', () => {
    const save = saveOf(input.value);
    if (!save) {
      note.textContent = 'コードが読めない。全部貼れているか確かめて';
      return;
    }
    const now = currentSave();
    const from = now.attempts > 0 ? `いまの進行（${progressOf(now)}）は消えます。` : '';
    if (!window.confirm(`${from}コードの進行（${progressOf(save)}）にしますか？`)) return;
    storeSave(save);
    window.location.reload();
  });
}
