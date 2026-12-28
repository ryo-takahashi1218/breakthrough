import { FIELD, UPGRADES } from '../sim/data.js';
import { createAttempt } from './attempt.js';
import { createScene } from './draw/scene.js';
import { weaponLook } from './draw/weapon.js';
import { playEvents } from './effects.js';
import { SKILL_TYPES } from './skill-effects.js';

const FRAMES = 60;
// 塗る広さで重くならないように、縮めた画面に描く
const SCALE = 1 / 8;
// すぐ始めた人を、これより長くは待たせない
const WAIT_MS = 250;
const STAGE = 7;
const LEVEL = 5;
const FOES = 60;
const UNBEATABLE = 1e300;

// 初めて動くコードは遅く、技が一度に出た瞬間に画面が止まる。挑戦の前に、見えない画面で全部の技を短く動かしておく
export function createRehearsal() {
  let left = FRAMES;
  let scene = null;
  let attempt = null;
  let look = null;

  function begin() {
    const canvas = document.createElement('canvas');
    canvas.width = Math.ceil(FIELD.w * SCALE);
    canvas.height = Math.ceil(FIELD.h * SCALE);
    const view = { canvas, ctx: canvas.getContext('2d', { alpha: false }), scale: SCALE, k: SCALE, originX: 0, originY: 0, pixelRatio: 1 };
    const levels = Object.fromEntries(UPGRADES.map(({ id, max }) => [id, Math.min(max, LEVEL)]));
    look = weaponLook(levels, 1);
    attempt = createAttempt({ stageIndex: STAGE, levels, rebirths: 1, seed: 1, shardTarget: { x: 0, y: 0 }, calm: false, look });
    scene = createScene(view);
    scene.prepare(attempt.run);
    const { run } = attempt;
    run.hero.hp = run.hero.maxHp = UNBEATABLE;
    for (let i = 0; i < FOES; i += 1) {
      const angle = i * 2.4;
      const far = 40 + (i % 20) * 6;
      Object.assign(run.enemies[i], {
        alive: true, kind: 'monster', r: 8, hp: UNBEATABLE, maxHp: UNBEATABLE, vx: 0, vy: 0, biteWait: 0,
        gold: i % 8 === 0, fromShell: i % 4 === 1, x: run.hero.x + Math.cos(angle) * far, y: run.hero.y + Math.sin(angle) * far,
      });
    }
  }

  function frame() {
    if (!attempt) begin();
    const { run, effects } = attempt;
    const at = (i) => ({ x: 60 + ((i * 71) % 240), y: 220 + ((i * 43) % 240) });
    const points = [1, 2, 3].map((k) => at(left + k));
    // どの技の絵も読める形の出来事を、全部の種類で 1 つずつ出す
    const events = SKILL_TYPES.map((type) => ({
      type, ...at(left), r: 40, points: points.map((p) => ({ ...p })), shards: points.map((p) => ({ ...p })), from: at(left), to: at(left + 3), boss: false,
    }));
    playEvents(effects, run, events, look);
    if (!run.ended) attempt.playTick();
    scene.draw(effects, run, look, false);
    left -= 1;
  }

  return {
    step() {
      if (left > 0) frame();
      else scene = attempt = null;
    },
    finish() {
      const until = performance.now() + WAIT_MS;
      while (left > 0 && performance.now() < until) frame();
      left = 0;
      scene = attempt = null;
    },
  };
}
