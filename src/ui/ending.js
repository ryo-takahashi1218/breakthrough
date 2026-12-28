import { STAGES, TICKS_PER_SECOND } from '../sim/data.js';
import { STAGE_LIMIT, rebirthInfo } from '../sim/meta.js';
import { formatNumber } from './format.js';
import { createPreview } from './preview.js';

const BURST_INTERVAL_TICKS = TICKS_PER_SECOND;
// canvas に対する割合。1 回に 2 か所ずつ順に弾けさせる
const BURST_SPOTS = [[0.2, 0.2], [0.8, 0.55], [0.75, 0.15], [0.18, 0.6], [0.5, 0.3], [0.85, 0.85]];
const BURSTS_AT_ONCE = 2;
// 見本の鉄球は、中心から 118 の所まで届く（preview.js の fitted）。飾りの刃の分を足して、枠の短いほうに合わせる
const REACH = 145;
const placeOf = (width, height) => [0.5, 0.5, Math.min(width, height) / 2 / REACH];

export function createEnding(root) {
  const preview = createPreview(root.querySelector('canvas'), 1, placeOf);
  const heading = root.querySelector('h2');
  const rebirth = root.querySelector('#ending-rebirth');
  const summary = root.querySelector('#ending-summary');
  let wait = 0;
  let spot = 0;

  return {
    // conquered は、最後のステージを越えたとき。そうでなければ、転生前の最後のステージを初めて越えたとき
    show(save, conquered, calm) {
      heading.replaceChildren(...(conquered ? [`全 ${STAGE_LIMIT} ステージ`, document.createElement('br'), '制覇！'] : ['この先は', document.createElement('br'), '無限に続く']));
      summary.textContent = conquered
        ? `転生 ${save.rebirths} 回 ／ 挑戦 ${formatNumber(save.attempts)} 回 ／ ${formatNumber(save.kills)} 体`
        : `ステージ ${STAGES.length} 突破 ／ 挑戦 ${save.attempts} 回`;
      rebirth.hidden = !rebirthInfo(save).ready;
      wait = 0;
      preview.show(save.stage, save, calm);
    },
    advance(ticks, calm) {
      wait -= ticks;
      if (wait <= 0) {
        wait += BURST_INTERVAL_TICKS;
        for (let i = 0; i < BURSTS_AT_ONCE; i += 1) {
          preview.burst(...BURST_SPOTS[spot]);
          spot = (spot + 1) % BURST_SPOTS.length;
        }
      }
      preview.advance(ticks, calm);
    },
    refit(calm) {
      preview.fit();
      preview.draw(calm);
    },
  };
}
