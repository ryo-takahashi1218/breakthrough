import { TICKS_PER_SECOND, UPGRADES } from '../sim/data.js';
import { createRun, step } from '../sim/run.js';
import { createEffects, updateEffects, playEvents, DEFEAT_TICKS } from './effects.js';

const SLOW_TICKS = Math.round(0.7 * TICKS_PER_SECOND);
const SLOW_PACE = 0.3;
const VICTORY_TICKS = Math.round(1.8 * TICKS_PER_SECOND);
const MAX_POWER = UPGRADES.find(({ id }) => id === 'power').maxLevel;

// 1 回の挑戦。ルールの 1 tick と、決着のあとの演出を進める
export function createAttempt({ stageIndex, levels, seed, shardTarget, calm, look }) {
  const run = createRun(stageIndex, levels, seed);
  const effects = createEffects(seed, shardTarget, { calm, powerRatio: levels.power / MAX_POWER });
  let endingTicks = 0;

  function playTick() {
    const events = step(run);
    updateEffects(effects, run, 1);
    playEvents(effects, run, events, look);
  }

  return {
    run,
    effects,
    playTick,
    // ヒットストップと決着の演出を含めた 1 tick。演出まで終わったら true
    showTick() {
      if (run.ended) {
        updateEffects(effects, run, run.won && endingTicks < SLOW_TICKS ? SLOW_PACE : 1);
        endingTicks += 1;
        return endingTicks >= (run.won ? VICTORY_TICKS : DEFEAT_TICKS);
      }
      if (effects.hitStop > 0) {
        effects.hitStop -= 1;
        updateEffects(effects, run, 0);
      } else {
        playTick();
      }
      return false;
    },
  };
}
