import { HERO } from '../../sim/data.js';
import { DEFEAT_TICKS, HURT_TICKS, TRAIL_TICKS } from '../effects.js';
import { BLADE_CYAN, HURT, INK } from '../palette.js';
import { sprites } from '../sprites.js';
import { placeAt, stamp } from './base.js';
import { headProgress, isRing } from './blade.js';

const WHITE = '#f6faff';
const SHADE = '#b9c8ec';
const HP_WIDTH = 40;
const HP_TOP = 21;
const REACH_ALPHA = 0.08;
const TAIL_LENGTH = 30;
const KATANA_LENGTH = 21;
const BACK_TURNED = -0.55;
const VANISH_TICKS = DEFEAT_TICKS * 0.6;

export function drawReach(ctx, base, run) {
  placeAt(ctx, base, HERO.x, HERO.y);
  ctx.fillStyle = BLADE_CYAN;
  ctx.strokeStyle = BLADE_CYAN;
  ctx.lineWidth = 1;
  ctx.globalAlpha = REACH_ALPHA;
  ctx.beginPath();
  ctx.arc(0, 0, run.blade.reach, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = REACH_ALPHA * 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawTail(ctx, fx, knotX, knotY, spread) {
  const { tail } = fx.hero;
  const wave = Math.sin(fx.clock * 0.17 + spread * 4) * 0.22;
  const angle = tail + spread * 0.3 + wave;
  const midX = knotX + Math.cos(angle - wave * 2.5) * TAIL_LENGTH * 0.5;
  const midY = knotY + Math.sin(angle - wave * 2.5) * TAIL_LENGTH * 0.5;
  const endX = knotX + Math.cos(angle) * TAIL_LENGTH;
  const endY = knotY + Math.sin(angle) * TAIL_LENGTH;
  const sideX = -Math.sin(angle) * 2.6;
  const sideY = Math.cos(angle) * 2.6;
  ctx.beginPath();
  ctx.moveTo(knotX, knotY);
  ctx.quadraticCurveTo(midX + sideX, midY + sideY, endX + sideX, endY + sideY);
  ctx.lineTo(endX - Math.cos(angle) * 4, endY - Math.sin(angle) * 4);
  ctx.lineTo(endX - sideX, endY - sideY);
  ctx.quadraticCurveTo(midX - sideX, midY - sideY, knotX, knotY);
  ctx.stroke();
  ctx.fill();
}

export function drawHero(ctx, base, fx, run, look) {
  const { hero, blade } = run;
  const vanish = fx.defeatAge < 0 ? 0 : Math.min(1, fx.defeatAge / VANISH_TICKS);
  if (vanish === 1) return;
  const { facing, side } = fx.hero;
  const swing = fx.swings[fx.newestSwing];
  const swinging = swing.age < TRAIL_TICKS;
  const lunge = swinging ? 3 * (1 - swing.age / TRAIL_TICKS) : 0;
  const swingSpan = isRing(blade) ? Math.PI * 2 : blade.arc;
  const katana = swinging
    ? facing + side * swingSpan * (headProgress(swing.age) - 0.5)
    : facing + side * Math.min(1, blade.arc / 2);
  const awayFromUs = Math.sin(facing) < BACK_TURNED;
  const faceX = Math.cos(facing);
  const faceY = Math.sin(facing);
  const knotX = awayFromUs ? 0 : -faceX * 7;
  const knotY = -9;

  placeAt(ctx, base, hero.x + faceX * lunge, hero.y + faceY * lunge + Math.sin(fx.clock * 0.08) * 0.5);
  ctx.globalAlpha = 1 - vanish;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;

  const drawTails = () => {
    ctx.fillStyle = look.cloth;
    drawTail(ctx, fx, knotX, knotY, 1);
    drawTail(ctx, fx, knotX, knotY, -1);
  };
  const drawKatana = () => {
    const handX = Math.cos(katana) * 9;
    const handY = 2 + Math.sin(katana) * 7;
    const tipX = handX + Math.cos(katana) * KATANA_LENGTH;
    const tipY = handY + Math.sin(katana) * KATANA_LENGTH;
    for (const [color, width] of [[INK, 6], [look.body, 3.6], ['#ffffff', 1.8]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.beginPath();
      ctx.moveTo(handX, handY);
      ctx.lineTo(tipX, tipY);
      ctx.stroke();
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillStyle = WHITE;
    ctx.beginPath();
    ctx.arc(handX, handY, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  };

  if (awayFromUs) drawKatana();
  else drawTails();

  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.moveTo(-4.5, -3);
  ctx.quadraticCurveTo(-7, 5, -8.5, 12);
  ctx.quadraticCurveTo(0, 16, 8.5, 12);
  ctx.quadraticCurveTo(7, 5, 4.5, -3);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = SHADE;
  ctx.beginPath();
  ctx.moveTo(-8, 10.5);
  ctx.quadraticCurveTo(0, 14, 8, 10.5);
  ctx.lineTo(8.5, 12);
  ctx.quadraticCurveTo(0, 16, -8.5, 12);
  ctx.fill();
  ctx.fillStyle = INK;
  ctx.fillRect(-6, 3.4, 12, 2.2);

  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.arc(0, -8, 7.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fill();
  ctx.strokeStyle = look.cloth;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6.8, -10);
  ctx.quadraticCurveTo(0, awayFromUs ? -11.5 : -8.5, 6.8, -10);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  if (awayFromUs) {
    drawTails();
  } else {
    ctx.fillStyle = INK;
    for (const eye of [-2.6, 2.6]) {
      ctx.beginPath();
      ctx.ellipse(faceX * 3 + eye, -5.4 + faceY, 1.2, 1.7, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    drawKatana();
  }

  if (vanish > 0) {
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 1 - vanish;
    placeAt(ctx, base, hero.x, hero.y, 0, 1.2 + vanish * 3);
    stamp(ctx, sprites.flash);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.globalAlpha = 1;
}

export function drawHeroHp(ctx, base, fx, run) {
  if (fx.defeatAge >= 0) return;
  const { hero } = run;
  const hurt = fx.hurtTicks > 0;
  placeAt(ctx, base, hero.x - HP_WIDTH / 2, hero.y + HP_TOP);
  ctx.fillStyle = INK;
  ctx.fillRect(-1.5, -1.5, HP_WIDTH + 3, 7);
  ctx.fillStyle = hurt ? HURT : '#7dffb0';
  ctx.globalAlpha = hurt ? 0.6 + 0.4 * (fx.hurtTicks / HURT_TICKS) : 1;
  ctx.fillRect(0, 0, HP_WIDTH * (hero.hp / hero.maxHp), 4);
  ctx.globalAlpha = 1;
}
