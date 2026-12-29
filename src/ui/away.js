import { AWAY, addRest, welcomeBack } from '../sim/meta.js';
import { formatNumber } from './format.js';
import { giftYear, minutesAway, storeGiftYear, storeSave } from './storage.js';

const byId = (id) => document.getElementById(id);

function spanText(minutes) {
  const whole = Math.floor(minutes);
  if (whole < 60) return `${whole} 分`;
  return whole < 60 * 48 ? `${Math.floor(whole / 60)} 時間` : `${Math.floor(whole / 60 / 24)} 日`;
}

// お正月（1 月 1〜7 日）なら、その年。ほかの日は 0
export const newYearOf = (date) => (date.getMonth() === 0 && date.getDate() <= 7 ? date.getFullYear() : 0);

// 閉じていた間も主人公が戦っていたことにして、戻ってきたらかけらを渡す
export function createAway(received) {
  const dialog = byId('away-dialog');
  byId('away-close').addEventListener('click', () => { dialog.hidden = true; });

  return {
    // rest は、決着する前に閉じた挑戦で集めた分
    greet(save, minutes = minutesAway(), rest = null) {
      let gain = 0;
      // 足すと save.purse が動くことがあるので、前に足した分の桁を合わせ直す
      const add = (receive) => {
        const scale = save.purse ?? 0;
        const got = receive();
        gain = gain * 10 ** (scale - (save.purse ?? 0)) + got;
        return got;
      };
      if (rest) add(() => addRest(save, rest));
      const away = add(() => welcomeBack(save, minutes));
      // お年玉は年に 1 度。大きさは、満タンのおかえりと同じ
      const year = newYearOf(new Date());
      const gifted = year > 0 && giftYear() !== year && add(() => welcomeBack(save, AWAY.full)) > 0;
      if (gain <= 0) return;
      // 開いたまま閉じても、もう一度はもらえないように、先に保存する
      storeSave(save);
      if (gifted) storeGiftYear(year);
      byId('away-title').textContent = gifted ? 'あけまして\nおめでとう！' : 'おかえり！';
      const reason = away > 0 ? `${spanText(minutes)}のあいだも戦っていた` : '途中で閉じた挑戦で集めた';
      byId('away-span').textContent = !gifted ? reason : away > 0 || rest ? 'お年玉と、留守のあいだの分' : 'お年玉をどうぞ';
      byId('away-gain').textContent = `＋${formatNumber(gain, 4, Math.floor, save.purse ?? 0)}`;
      byId('away-full').textContent = gifted || away <= 0 ? '' : minutes >= AWAY.full ? 'これで満タン' : `${AWAY.full / 60} 時間で満タン`;
      dialog.hidden = false;
      received();
    },
  };
}
