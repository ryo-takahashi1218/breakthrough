import { STAGE_LIMIT, newSave } from '../sim/meta.js';
import { newYearOf } from './away.js';
import { createPreview } from './preview.js';

const SCALE = 1;
// 名前とボタンに重ならない所。縦の画面では上、横の画面では左
const placeOf = (width, height) => (width > height ? [0.17, 0.5, Math.min(1, width / 844)] : [0.5, 0.19, Math.min(1, height / 780)]);
// まだ何も持っていない人には、少し育った姿を見せる
const SHOWCASE = { power: 14, blades: 2, reach: 3, width: 4, spin: 2 };

// タイトルの後ろで、いまの姿の主人公が鉄球を回し続ける
export function createTitle(root) {
  const canvas = root.querySelector('#title-preview');
  const preview = createPreview(canvas, SCALE, placeOf);
  const crown = root.querySelector('#title-crown');
  const progress = root.querySelector('#title-progress');
  const english = root.querySelector('#title-en');
  const name = english.textContent;
  const folds = [...root.querySelectorAll('details')];
  // 開いた文字が長いので、読めるように絵を暗くする
  for (const fold of folds) fold.addEventListener('toggle', () => root.classList.toggle('reading', folds.some(({ open }) => open)));

  // 1 月 1〜7 日は、英字の名前の代わりに新年のあいさつを出す
  const season = () => {
    const year = newYearOf(new Date());
    english.textContent = year ? `${year} あけましておめでとう！` : name;
    english.classList.toggle('new-year', year > 0);
  };

  return {
    season,
    show(save, calm) {
      season();
      const played = save.attempts > 0 || save.rebirths > 0;
      crown.hidden = !save.conquests;
      crown.textContent = `★ 全 ${STAGE_LIMIT} ステージ制覇 ★`;
      progress.hidden = !played;
      root.classList.toggle('played', played);
      progress.textContent = `ステージ ${save.stage + 1}${save.rebirths ? `・転生 ${save.rebirths} 回` : ''}`;
      const first = newSave();
      preview.show(save.stage, played ? save : { ...first, levels: { ...first.levels, ...SHOWCASE } }, calm);
    },
    advance: preview.advance,
    refit(calm) {
      preview.fit();
      preview.draw(calm);
    },
    canvas,
  };
}
