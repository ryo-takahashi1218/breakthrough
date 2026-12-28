import { HERO } from '../../sim/data.js';
import { DEFEAT_TICKS, HURT_TICKS } from '../effects.js';
import { BLADE_CYAN, HURT, INK } from '../palette.js';
import { sprites } from '../sprites.js';
import { placeAt, stamp } from './base.js';
import { drawCape, drawHeadgear, drawShoulders, drawWearBehind } from './outfit.js';
import { GRIP, shownAngle } from './weapon.js';

const WHITE = '#f6faff';
const SHADE = '#b9c8ec';
const GRIP_WOOD = '#c08a52';
const HELMET = { fill: '#c9d6e8' };
const HP_WIDTH = 40;
const HP_TOP = 21;
const REACH_ALPHA = 0.08;
const TAIL_LENGTH = 14;
const TAIL_HALF = 1.8;
// 回るのが速いほど、はちまきが回転の後ろへ大きく流れる
const TAIL_LAG_PER_SPIN = 4;
const TAIL_MAX_LAG = 1.2;
const STEP_RATE = 0.2;
const DASH_STEP_RATE = 0.36;
const DASH_LEAN = 5;
const DASH_SQUASH = 0.86;
// [左右の位置, 出る高さ, 長さ, ずらし]
const WIND_LINES = [[-23, 4, 20, 0], [23, 6, 24, 0.4], [-31, -4, 16, 0.7], [31, -6, 18, 0.15], [-10, 24, 18, 0.55], [11, 26, 14, 0.85]];
const WIND_RUN = 34;
const SIDES = [-1, 1];
const VANISH_TICKS = DEFEAT_TICKS * 0.6;

export function drawReach(ctx, base, run) {
  placeAt(ctx, base, HERO.x, HERO.y);
  ctx.fillStyle = BLADE_CYAN;
  ctx.strokeStyle = BLADE_CYAN;
  ctx.lineWidth = 1;
  ctx.globalAlpha = REACH_ALPHA;
  ctx.beginPath();
  ctx.arc(0, 0, run.weapon.reach + run.weapon.ballRadius, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = REACH_ALPHA * 2;
  ctx.stroke();
  ctx.globalAlpha = 1;
}

function drawTail(ctx, fx, tail, knotX, knotY, spread) {
  const wave = Math.sin(fx.clock * 0.17 + spread * 4) * 0.22;
  const angle = tail + spread * 0.3 + wave;
  const midX = knotX + Math.cos(angle - wave * 2.5) * TAIL_LENGTH * 0.5;
  const midY = knotY + Math.sin(angle - wave * 2.5) * TAIL_LENGTH * 0.5;
  const endX = knotX + Math.cos(angle) * TAIL_LENGTH;
  const endY = knotY + Math.sin(angle) * TAIL_LENGTH;
  const sideX = -Math.sin(angle) * TAIL_HALF;
  const sideY = Math.cos(angle) * TAIL_HALF;
  ctx.beginPath();
  ctx.moveTo(knotX, knotY);
  ctx.quadraticCurveTo(midX + sideX, midY + sideY, endX + sideX, endY + sideY);
  ctx.lineTo(endX - Math.cos(angle) * 4, endY - Math.sin(angle) * 4);
  ctx.lineTo(endX - sideX, endY - sideY);
  ctx.quadraticCurveTo(midX - sideX, midY - sideY, knotX, knotY);
  ctx.stroke();
  ctx.fill();
}

// 進む向きは画面の上。歩くときは足が交互に出て、止まると足を開いて腰を落とす
function drawFeet(ctx, walking, step) {
  ctx.fillStyle = SHADE;
  for (const side of SIDES) {
    const stride = walking ? Math.sin(step) * side : 0;
    const x = side * (walking ? 4.5 : 9);
    const y = (walking ? 14 : 14.5) - stride * 4;
    ctx.beginPath();
    ctx.ellipse(x, y, 3.2, 4.4 - Math.max(0, stride), walking ? 0 : side * 0.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  }
}

function drawDust(ctx, step) {
  ctx.fillStyle = SHADE;
  const alpha = ctx.globalAlpha;
  for (let i = 0; i < 4; i += 1) {
    const age = (step / Math.PI + i / 4) % 1;
    ctx.globalAlpha = alpha * (1 - age) * 0.35;
    ctx.beginPath();
    ctx.arc((i % 2 ? 1 : -1) * (5 + age * 4), 17 + age * 12, 1.5 + age * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = alpha;
}

function strokeArms(ctx, handX, handY) {
  ctx.beginPath();
  for (const side of SIDES) {
    ctx.moveTo(side * 5.5, -0.5);
    ctx.quadraticCurveTo((side * 7 + handX) / 2, (2 + handY) / 2, handX, handY);
  }
  ctx.stroke();
}

// 両手で鎖の持ち手を握る。鎖は手の先（GRIP）から伸びる
function drawArms(ctx, facing, handX, handY) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6.5;
  strokeArms(ctx, handX, handY);
  ctx.strokeStyle = WHITE;
  ctx.lineWidth = 3.5;
  strokeArms(ctx, handX, handY);

  const gripX = Math.cos(facing) * GRIP;
  const gripY = Math.sin(facing) * GRIP;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.5;
  ctx.beginPath();
  ctx.moveTo(handX, handY);
  ctx.lineTo(gripX, gripY);
  ctx.stroke();
  ctx.strokeStyle = GRIP_WOOD;
  ctx.lineWidth = 2.6;
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = WHITE;
  ctx.beginPath();
  ctx.arc(handX, handY, 3.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 2;
}

// 走る間だけ、足元の風の線が後ろへ流れる
function drawWind(ctx, clock) {
  const alpha = ctx.globalAlpha;
  ctx.strokeStyle = SHADE;
  ctx.lineWidth = 2;
  for (const [x, y, length, shift] of WIND_LINES) {
    const age = (clock * 0.07 + shift) % 1;
    ctx.globalAlpha = alpha * (1 - age) * 0.85;
    ctx.beginPath();
    ctx.moveTo(x, y + age * WIND_RUN);
    ctx.lineTo(x, y + age * WIND_RUN + length);
    ctx.stroke();
  }
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = INK;
}

export function drawHero(ctx, base, fx, run, look) {
  const { hero, weapon, walking } = run;
  const vanish = fx.defeatAge < 0 ? 0 : Math.min(1, fx.defeatAge / VANISH_TICKS);
  if (vanish === 1) return;
  const facing = shownAngle(fx, run);
  const faceX = Math.cos(facing);
  const faceY = Math.sin(facing);
  const dashing = Boolean(run.dashing);
  const step = fx.clock * (dashing ? DASH_STEP_RATE : STEP_RATE);
  const bob = walking ? -Math.abs(Math.cos(step)) * 2.5 : 2;
  // 踏んばるときは、鉄球と反対へ体を倒して引っぱり合う
  const leanX = walking ? 0 : -faceX * 2.5;
  const leanY = dashing ? -DASH_LEAN : walking ? 0 : -faceY * 1.5;
  const tail = walking
    ? Math.PI / 2 + Math.sin(step) * 0.3
    : facing + Math.PI - Math.min(TAIL_MAX_LAG, weapon.spin * TAIL_LAG_PER_SPIN);

  placeAt(ctx, base, hero.x, hero.y);
  ctx.globalAlpha = 1 - vanish;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  if (dashing) drawWind(ctx, fx.clock);
  if (walking) drawDust(ctx, step);
  drawFeet(ctx, walking, step);

  placeAt(ctx, base, hero.x + leanX, hero.y + bob + leanY, 0, dashing ? 1.06 : 1, dashing ? DASH_SQUASH : 1);
  const handX = faceX * (GRIP - 6) - leanX;
  const handY = faceY * (GRIP - 6) - leanY - bob;
  const armsBehind = faceY < 0;
  const { wear } = look;
  const metal = wear?.armor;
  if (wear) drawWearBehind(ctx, wear, fx.clock, dashing ? -0.5 : 0);
  if (armsBehind) drawArms(ctx, facing, handX, handY);

  ctx.fillStyle = metal ? metal.fill : WHITE;
  ctx.beginPath();
  ctx.moveTo(-5.5, -3);
  ctx.quadraticCurveTo(-8, 4, -8, 11);
  ctx.quadraticCurveTo(0, 14.5, 8, 11);
  ctx.quadraticCurveTo(8, 4, 5.5, -3);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = SHADE;
  ctx.fillRect(-0.8, 0, 1.6, 6);
  ctx.fillStyle = INK;
  ctx.fillRect(-7.2, 5.6, 14.4, 2.4);
  if (wear) drawCape(ctx, wear, look.cloth, fx.clock, dashing ? 14 : walking ? 5 : 2);
  if (metal) drawShoulders(ctx, metal);

  ctx.fillStyle = wear?.horns ? (metal ?? HELMET).fill : WHITE;
  ctx.beginPath();
  ctx.arc(0, -8, 7.5, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fill();
  ctx.strokeStyle = look.cloth;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(-6.8, -9);
  ctx.quadraticCurveTo(0, -12.5, 6.8, -9);
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
  ctx.fillStyle = look.cloth;
  drawTail(ctx, fx, tail, 0, -10.5, 1);
  drawTail(ctx, fx, tail, 0, -10.5, -1);
  ctx.beginPath();
  ctx.arc(0, -10.5, 1.8, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fill();

  if (wear) drawHeadgear(ctx, wear);

  if (!armsBehind) drawArms(ctx, facing, handX, handY);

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
  ctx.fillRect(0, 0, HP_WIDTH * Math.max(0, Math.min(1, hero.hp / hero.maxHp)), 4);
  ctx.globalAlpha = 1;
}
