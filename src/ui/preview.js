import { bladeStats } from '../sim/meta.js';
import { createRun } from '../sim/run.js';
import { bladeLook } from './draw/blade.js';
import { createScene } from './draw/scene.js';
import { celebrate, createEffects, updateEffects } from './effects.js';

const MAX_PIXEL_RATIO = 2;
const SEED = 1;

// 強化の今の見た目で剣が回り続ける見本。敵を出さないので run は step せず、剣の向きだけ進める。
// scale は段が上がって大きくなるのが分かるように固定する（フィールドの 1 単位あたりの CSS px）
export function createPreview(canvas, scale) {
  const view = { canvas, ctx: canvas.getContext('2d', { alpha: false }), scale, k: scale, originX: 0, originY: 0, pixelRatio: 1 };
  const scene = createScene(view);
  let run = null;
  let effects = null;
  let look = null;
  let ready = false;

  function fit() {
    const { width, height } = canvas.getBoundingClientRect();
    ready = width > 0 && height > 0;
    if (!ready || run === null) return;
    view.pixelRatio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    view.k = scale * view.pixelRatio;
    view.originX = width / 2 - run.hero.x * scale;
    view.originY = height / 2 - run.hero.y * scale;
    canvas.width = Math.round(width * view.pixelRatio);
    canvas.height = Math.round(height * view.pixelRatio);
    scene.prepare(run.stageIndex);
  }

  function draw(calm) {
    if (ready) scene.draw(effects, run, look, calm);
  }

  return {
    fit,
    draw,
    show(stageIndex, levels, calm) {
      run = createRun(stageIndex, levels, SEED);
      effects = createEffects(SEED, { x: 0, y: 0 });
      look = bladeLook(levels);
      fit();
      draw(calm);
    },
    upgrade(levels, calm) {
      run.blade = bladeStats(levels);
      look = bladeLook(levels);
      celebrate(effects, run.hero.x, run.hero.y);
      draw(calm);
    },
    // 位置は canvas に対する割合
    burst(atX, atY) {
      if (!ready) return;
      const x = ((canvas.width / view.pixelRatio) * atX - view.originX) / scale;
      const y = ((canvas.height / view.pixelRatio) * atY - view.originY) / scale;
      celebrate(effects, x, y);
    },
    advance(ticks, calm) {
      for (let i = 0; i < ticks; i += 1) {
        updateEffects(effects, run, 1);
        run.angle += run.blade.spin;
      }
      draw(calm);
    },
  };
}
