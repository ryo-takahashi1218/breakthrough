import { rebirthInfo } from '../sim/meta.js';
import { formatNumber } from './format.js';

const FLASH_MS = 2600;
const byId = (id) => document.getElementById(id);

export function createRebirth(confirm) {
  const dialog = byId('rebirth-dialog');
  const flash = byId('rebirth-flash');
  let info = null;

  const items = (id, texts) => byId(id).replaceChildren(...texts.map((text) => {
    const item = document.createElement('li');
    item.textContent = text;
    return item;
  }));
  // 歩く速さは、倍率（1.1）でも足した分（0.1）でも読めるようにする
  const gainTexts = ({ damage, shards, hp, walk }) => [
    `攻撃 ${formatNumber(damage)} 倍`, `かけら ${formatNumber(shards)} 倍`, `体力 ${hp < 10000 ? Math.round(hp * 100) / 100 : formatNumber(hp)} 倍`,
    `進む速さ ＋${Math.round((walk >= 1 ? walk - 1 : walk) * 100)}%`,
  ];

  byId('rebirth-cancel').addEventListener('click', () => { dialog.hidden = true; });
  byId('rebirth-confirm').addEventListener('click', () => {
    dialog.hidden = true;
    confirm();
  });
  flash.addEventListener('click', () => { flash.hidden = true; });
  let timer = 0;

  return {
    ask(save) {
      info = rebirthInfo(save);
      items('rebirth-lose', ['かけら', '強化の段', 'ステージ']);
      items('rebirth-keep', ['回数とボーナス', '開いた技', '自動と図鑑']);
      items('rebirth-get', gainTexts(info.gains));
      items('rebirth-open', info.opens.length ? info.opens : ['次の転生に向けた強さ']);
      dialog.hidden = false;
    },
    // 新しく開いたものと倍率を見せる。calm のときは全画面の光を出さない
    celebrate(save, calm) {
      byId('rebirth-flash-count').textContent = `転生 ${save.rebirths} 回`;
      items('rebirth-flash-gains', [...gainTexts(info.gains), ...info.opens.map((name) => `解放：${name}`)]);
      flash.classList.toggle('calm', calm);
      flash.hidden = false;
      clearTimeout(timer);
      timer = setTimeout(() => { flash.hidden = true; }, FLASH_MS);
    },
  };
}
