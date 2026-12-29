import { HERO, TICKS_PER_SECOND } from '../sim/data.js';
import { scaleOf } from './draw/camera.js';
import { FULL_POWER, warmKin } from './draw/weapon.js';
import { warmDiscs } from './draw/whirl.js';
import { createRun, step } from '../sim/run.js';
import { createEffects, updateEffects, playEvents, DEFEAT_TICKS } from './effects.js';

const SLOW_TICKS = Math.round(0.7 * TICKS_PER_SECOND);
const SLOW_PACE = 0.3;
// 駆け抜けるときは、倒した手ごたえだけ見せてすぐ次へ進む
const DASH_VICTORY_TICKS = Math.round(0.5 * TICKS_PER_SECOND);
const VICTORY_TICKS = Math.round(1.8 * TICKS_PER_SECOND);

// 1 回の挑戦。ルールの 1 tick と、決着のあとの演出を進める
export function createAttempt({ stageIndex, levels, rebirths, seed, shardTarget, calm, look, sound = null, special = null }) {
  const run = createRun(stageIndex, levels, seed, rebirths, special);
  const effects = createEffects(seed, shardTarget, { calm, powerRatio: Math.min(1, levels.power / FULL_POWER) });
  warmDiscs(look);
  warmKin(rebirths);
  let endingTicks = 0;
  let struck = false;
  // かけらの飛び先は画面の位置なので、引いた世界の座標に直す
  function aimShards(target) {
    const s = scaleOf(run);
    target.x = HERO.x + (target.x - HERO.x) / s;
    target.y = HERO.y + (target.y - HERO.y) / s;
  }

  function playTick() {
    const events = step(run);
    updateEffects(effects, run, 1);
    playEvents(effects, run, events, look);
    sound?.events(events);
    if (effects.finale.blow && !struck) {
      struck = true;
      sound?.play('blow');
    }
  }

  return {
    run,
    effects,
    playTick,
    aimShards,
    // ヒットストップと決着の演出を含めた 1 tick。演出まで終わったら true
    showTick(dashing) {
      if (run.ended) {
        updateEffects(effects, run, run.won && endingTicks < SLOW_TICKS ? SLOW_PACE : 1);
        endingTicks += 1;
        return endingTicks >= (!run.won ? DEFEAT_TICKS : dashing ? DASH_VICTORY_TICKS : VICTORY_TICKS);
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
