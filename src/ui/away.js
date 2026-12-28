import { AWAY, welcomeBack } from '../sim/meta.js';
import { formatNumber } from './format.js';
import { minutesAway, storeSave } from './storage.js';

const byId = (id) => document.getElementById(id);

function spanText(minutes) {
  const whole = Math.floor(minutes);
  if (whole < 60) return `${whole} 分`;
  return whole < 60 * 48 ? `${Math.floor(whole / 60)} 時間` : `${Math.floor(whole / 60 / 24)} 日`;
}

// 閉じていた間も主人公が戦っていたことにして、戻ってきたらかけらを渡す
export function createAway(received) {
  const dialog = byId('away-dialog');
  byId('away-close').addEventListener('click', () => { dialog.hidden = true; });

  return {
    greet(save, minutes = minutesAway()) {
      const gain = welcomeBack(save, minutes);
      if (gain <= 0) return;
      // 開いたまま閉じても、もう一度はもらえないように、先に保存する
      storeSave(save);
      byId('away-span').textContent = `${spanText(minutes)}のあいだも戦っていた`;
      byId('away-gain').textContent = `＋${formatNumber(gain, 4, Math.floor, save.purse ?? 0)}`;
      byId('away-full').textContent = minutes >= AWAY.full ? 'これで満タン' : `${AWAY.full / 60} 時間で満タン`;
      dialog.hidden = false;
      received();
    },
  };
}
