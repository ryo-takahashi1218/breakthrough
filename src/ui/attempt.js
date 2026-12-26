import { TICKS_PER_SECOND } from '../sim/data.js';
import { createRun, step } from '../sim/run.js';
import { createEffects, updateEffects, playEvents, DEFEAT_TICKS } from './effects.js';

const SLOW_TICKS = Math.round(0.7 * TICKS_PER_SECOND);
const SLOW_PACE = 0.3;
const VICTORY_TICKS = Math.round(1.8 * TICKS_PER_SECOND);
const IDLE_INPUT = { pressed: false, x: 0, y: 0 };
// 案内で止めたあと、そのまま振れば必ず当たるように、刃の先より内側まで引きつける
const IN_REACH_MARGIN = 6;

// 1 回の挑戦。ルールの 1 tick と、決着のあとの演出を進める
export function createAttempt({ stageIndex, levels, seed, shardTarget }) {
  const run = createRun(stageIndex, levels, seed);
  const effects = createEffects(seed, shardTarget);
  let endingTicks = 0;

  function playTick(input) {
    const events = step(run, input);
    updateEffects(effects, run, 1);
    playEvents(effects, run, events);
  }

  const gap = (enemy) => Math.hypot(enemy.x - run.hero.x, enemy.y - run.hero.y) - enemy.r;
  const nearestEnemy = () => run.enemies.filter((enemy) => enemy.alive).sort((a, b) => gap(a) - gap(b))[0];

  return {
    run,
    effects,
    playTick,
    // 一番近い敵が刃の届く所に来るまで押さずに進め、その敵を返す
    playUntilInReach() {
      let target;
      do {
        playTick(IDLE_INPUT);
        target = nearestEnemy();
      } while (!run.ended && gap(target) > run.blade.reach - IN_REACH_MARGIN);
      return target;
    },
    // ルールは止めたまま、見た目だけを動かす
    idle(ticks) {
      for (let i = 0; i < ticks; i += 1) updateEffects(effects, run, 1);
    },
    // ヒットストップと決着の演出を含めた 1 tick。演出まで終わったら true
    showTick(input) {
      if (run.ended) {
        updateEffects(effects, run, run.won && endingTicks < SLOW_TICKS ? SLOW_PACE : 1);
        endingTicks += 1;
        return endingTicks >= (run.won ? VICTORY_TICKS : DEFEAT_TICKS);
      }
      if (effects.hitStop > 0) {
        effects.hitStop -= 1;
        updateEffects(effects, run, 0);
      } else {
        playTick(input);
      }
      return false;
    },
  };
}
