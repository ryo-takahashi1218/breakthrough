import { HERO, stageAt } from '../sim/data.js';
import { placeAt } from './draw/base.js';
import { createMonsterSprites, drawMonster } from './draw/monsters.js';
import {
  drawBurst, drawChainHit, drawChargeBlow, drawGoldAura, drawLastStand, drawLightning, drawStomp, drawWave,
} from './draw/skills.js';
import { SKILL2_SAMPLES } from './draw/skills2.js';
import { SKILL3_SAMPLES } from './draw/skills3.js';
import { weaponLook } from './draw/weapon.js';
import { rimOf } from './palette.js';
import { BURST_COLOR } from './skill-effects.js';

const W = 108;
const H = 96;
const MAX_PIXEL_RATIO = 2;
const LONG_LOOP = 90;
const CENTER = { x: 54, y: 50 };
const ROUND = Math.PI * 2;

const FOES = [{ x: 24, y: 58 }, { x: 46, y: 28 }, { x: 84, y: 42 }];

function ball(ctx, base, look, x, y, size) {
  placeAt(ctx, base, x, y, 0, size / 80);
  for (const image of [look.spikes, look.body]) ctx.drawImage(image, -image.width / 2, -image.height / 2);
}

// still は、最初の 1 コマと「揺れを弱める」の止め絵にする tick
const SAMPLES = {
  ...SKILL2_SAMPLES,
  ...SKILL3_SAMPLES,
  burst: { loop: 48, still: 16, foes: [{ x: 26, y: 62 }], draw: (ctx, age) => drawBurst(ctx, { x: 26, y: 62, r: 9, shards: [{ x: 76, y: 26 }, { x: 88, y: 48 }, { x: 62, y: 16 }], age, rim: BURST_COLOR }) },
  blades: {
    loop: LONG_LOOP,
    still: 0,
    foes: [],
    draw(ctx, age, base, look) {
      for (let k = 0; k < 2; k += 1) {
        const angle = (age / LONG_LOOP) * ROUND * 2 + (k * ROUND) / 2;
        ball(ctx, base, look, CENTER.x + Math.cos(angle) * 30, CENTER.y + Math.sin(angle) * 30, 11);
      }
      placeAt(ctx, base, CENTER.x, CENTER.y);
      ctx.fillStyle = '#f6faff';
      ctx.beginPath();
      ctx.arc(0, 0, HERO.r * 0.6, 0, ROUND);
      ctx.fill();
    },
  },
  critPower: { loop: 42, still: 18, foes: FOES, draw: (ctx, age) => drawLightning(ctx, { points: FOES, age, seed: 5 }) },
  chargeBlow: { loop: 70, still: 20, foes: [{ x: 54, y: 66 }], draw: (ctx, age) => drawChargeBlow(ctx, { x: 54, y: 66, age, scale: 0.55 }) },
  stomp: { loop: 42, still: 14, foes: [CENTER], draw: (ctx, age) => drawStomp(ctx, { x: 54, y: 46, r: 48, age }) },
  lastStand: { loop: LONG_LOOP, still: 45, foes: [CENTER], draw: (ctx, age) => drawLastStand(ctx, { x: 54, y: 52, r: 36, age, duration: LONG_LOOP }) },
  bump: { loop: 30, still: 5, foes: [FOES[0], FOES[2]], draw: (ctx, age) => drawChainHit(ctx, { from: FOES[0], to: FOES[2], age }) },
  wave: { loop: 36, still: 12, foes: [{ x: 22, y: 30 }, { x: 88, y: 66 }], draw: (ctx, age) => drawWave(ctx, { x: 54, y: 48, r: 46, age }) },
  goldChance: { loop: LONG_LOOP, still: 20, foes: [], draw: (ctx, age) => drawGoldAura(ctx, { x: 54, y: 52, r: 10, clock: age }) },
};

export const hasSample = (id) => id in SAMPLES;

export function createSample(canvas, id, stage) {
  const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1);
  canvas.width = W * ratio;
  canvas.height = H * ratio;
  const ctx = canvas.getContext('2d');
  const base = { k: ratio, x: 0, y: 0 };
  const foe = stageAt(stage);
  const art = createMonsterSprites(foe.monsterIndex, rimOf(foe));
  art.stage = foe.monsterIndex;
  const look = weaponLook({ power: 2 });
  const { loop, still, foes, draw } = SAMPLES[id];
  let clock = still;

  function paint(age) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    for (const foe of id === 'goldChance' ? [{ x: 54, y: 52 }] : foes) {
      placeAt(ctx, base, foe.x, foe.y);
      drawMonster(ctx, art, 'monster');
    }
    placeAt(ctx, base, 0, 0);
    draw(ctx, age, base, look, art);
    ctx.globalAlpha = 1;
  }

  return {
    advance(ticks, calm) {
      if (calm) return;
      clock = (clock + ticks) % loop;
      paint(clock);
    },
    show(calm) {
      paint(calm ? still : clock);
    },
  };
}
