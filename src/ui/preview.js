import { weaponStats } from '../sim/meta.js';
import { createRun } from '../sim/run.js';
import { warmKin, weaponLook } from './draw/weapon.js';
import { createScene } from './draw/scene.js';
import { celebrate, createEffects, updateEffects } from './effects.js';

const MAX_PIXEL_RATIO = 2;
const SEED = 1;
// 背景が流れる速さ。歩くより遅くして、鉄球を目で追えるようにする
const DRIFT = 0.4;

// 強化の今の見た目で鉄球が回り続ける見本。モンスターを出さないので run は step せず、角度と道のりだけ進める。
// scale は段が上がって大きくなるのが分かるように固定する（フィールドの 1 単位あたりの CSS px）
// place は、主人公を置く所（canvas に対する割合）と、縮める割合
export function createPreview(canvas, baseScale, place = () => [0.5, 0.5, 1]) {
  let scale = baseScale;
  const view = { canvas, fixed: true, ctx: canvas.getContext('2d', { alpha: false }), scale, k: scale, originX: 0, originY: 0, pixelRatio: 1 };
  const scene = createScene(view);
  let run = null;
  let effects = null;
  let look = null;
  let rebirths = 0;
  let ready = false;

  function fit() {
    // 出るときに拡大する画面でも正しく測れるように、変形の前の大きさを使う
    const { clientWidth: width, clientHeight: height } = canvas;
    ready = width > 0 && height > 0;
    if (!ready || run === null) return;
    const [atX, atY, shrink] = place(width, height);
    scale = view.scale = baseScale * shrink;
    view.pixelRatio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
    view.k = scale * view.pixelRatio;
    view.originX = width * atX - run.hero.x * scale;
    view.originY = height * atY - run.hero.y * scale;
    canvas.width = Math.round(width * view.pixelRatio);
    canvas.height = Math.round(height * view.pixelRatio);
    scene.prepare(run);
  }

  // 段に上限が無いので、見本の枠に収まる大きさで止める
  const fitted = (weapon) => ({ ...weapon, reach: Math.min(weapon.reach, 88), ballRadius: Math.min(weapon.ballRadius, 30) });

  function draw(calm) {
    if (ready) scene.draw(effects, run, look, calm);
  }

  return {
    fit,
    draw,
    show(stageIndex, save, calm) {
      const { levels } = save;
      rebirths = save.rebirths;
      run = createRun(stageIndex, levels, SEED, rebirths);
      for (const enemy of run.enemies) enemy.alive = false;
      run.walking = true;
      // 怒りの赤い光は、鉄球の姿を隠すので見本では出さない
      run.rage = 0;
      run.weapon = fitted(run.weapon);
      effects = createEffects(SEED, { x: 0, y: 0 });
      look = weaponLook(levels, rebirths);
      warmKin(rebirths);
      fit();
      draw(calm);
    },
    upgrade(levels, calm) {
      run.weapon = fitted(weaponStats(levels, rebirths));
      look = weaponLook(levels, rebirths);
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
        run.angle += run.weapon.spin;
        run.walked += DRIFT;
        updateEffects(effects, run, 1);
      }
      draw(calm);
    },
  };
}
