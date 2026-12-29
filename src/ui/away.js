import { AWAY, addRest, welcomeBack } from '../sim/meta.js';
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
    // rest は、決着する前に閉じた挑戦で集めた分
    greet(save, minutes = minutesAway(), rest = null) {
      const left = rest ? addRest(save, rest) : 0;
      const scale = save.purse ?? 0;
      const away = welcomeBack(save, minutes);
      const gain = left * 10 ** (scale - (save.purse ?? 0)) + away;
      if (gain <= 0) return;
      // 開いたまま閉じても、もう一度はもらえないように、先に保存する
      storeSave(save);
      byId('away-span').textContent = away > 0 ? `${spanText(minutes)}のあいだも戦っていた` : '途中で閉じた挑戦で集めた';
      byId('away-gain').textContent = `＋${formatNumber(gain, 4, Math.floor, save.purse ?? 0)}`;
      byId('away-full').textContent = away <= 0 ? '' : minutes >= AWAY.full ? 'これで満タン' : `${AWAY.full / 60} 時間で満タン`;
      dialog.hidden = false;
      received();
    },
  };
}
