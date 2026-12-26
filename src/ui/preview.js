import { bladeStats } from '../sim/meta.js';
import { createRun } from '../sim/run.js';
import { bladeLook } from './draw/blade.js';
import { createScene } from './draw/scene.js';
import { celebrate, createEffects, playEvents, updateEffects } from './effects.js';

const MAX_PIXEL_RATIO = 2;
// 段が上がって大きくなるのが分かるように、倍率は固定する（フィールドの 1 単位あたりの CSS px）
const SCALE = 0.6;
const HERO_HEIGHT_RATIO = 0.72;
const SWING_ANGLE = -Math.PI / 2;
const SEED = 1;

// 強化の今の見た目で、主人公が刀を振り続ける見本。敵を出さないので run は step しない
export function createPreview(canvas) {
  const view = { canvas, ctx: canvas.getContext('2d', { alpha: false }), scale: SCALE, k: SCALE, originX: 0, originY: 0, pixelRatio: 1 };
  const scene = createScene(view);
  let run = null;
  let effects = null;
  let look = null;
  let swingWait = 0;
  let ready = false;

  function fit() {
    const { width, height } = canvas.getBoundingClientRect();
    ready = width > 0 && height > 0;
    if (!ready || run === null) return;
    view.pixelRatio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    view.k = SCALE * view.pixelRatio;
    view.originX = width / 2 - run.hero.x * SCALE;
    view.originY = height * HERO_HEIGHT_RATIO - run.hero.y * SCALE;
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
      swingWait = 0;
      fit();
      draw(calm);
    },
    upgrade(levels, calm) {
      run.blade = bladeStats(levels);
      look = bladeLook(levels);
      swingWait = 0;
      celebrate(effects, run.hero.x, run.hero.y);
      draw(calm);
    },
    // 位置は canvas に対する割合
    burst(atX, atY) {
      if (!ready) return;
      const x = ((canvas.width / view.pixelRatio) * atX - view.originX) / SCALE;
      const y = ((canvas.height / view.pixelRatio) * atY - view.originY) / SCALE;
      celebrate(effects, x, y);
    },
    advance(ticks, calm) {
      for (let i = 0; i < ticks; i += 1) {
        updateEffects(effects, run, 1);
        if (swingWait === 0) {
          playEvents(effects, run, [{ type: 'swing', angle: SWING_ANGLE }]);
          swingWait = run.blade.interval;
        }
        swingWait -= 1;
      }
      draw(calm);
    },
  };
}
