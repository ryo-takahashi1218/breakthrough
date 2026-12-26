import { STAGES, TICKS_PER_SECOND } from '../sim/data.js';
import { createPreview } from './preview.js';

const BURST_INTERVAL_TICKS = TICKS_PER_SECOND;
// canvas に対する割合。1 回に 2 か所ずつ順に弾けさせる
const BURST_SPOTS = [[0.2, 0.2], [0.8, 0.55], [0.75, 0.15], [0.18, 0.6], [0.5, 0.3], [0.85, 0.85]];
const BURSTS_AT_ONCE = 2;
const SCALE = 0.54;

export function createEnding(root) {
  const preview = createPreview(root.querySelector('canvas'), SCALE);
  const summary = root.querySelector('#ending-summary');
  let wait = 0;
  let spot = 0;

  return {
    show(save, calm) {
      summary.textContent = `${STAGES.length} ステージ制覇 ／ 挑戦 ${save.attempts} 回`;
      wait = 0;
      preview.show(save.stage, save.levels, calm);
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
