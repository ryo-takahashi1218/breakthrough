import { FIELD } from '../../sim/data.js';
import {
  BANNER_TICKS, BREAK_TICKS, CRACKS, CRACK_POINTS, DEFEAT_TICKS, FINALE_CENTER, HURT_TICKS, SHOCKWAVES, SHOCKWAVE_GAP_TICKS,
  SHOCKWAVE_RADIUS, SHOCKWAVE_TICKS, WHITEOUT_TICKS, shockwaveRadius,
} from '../effects.js';
import { BLADE_CYAN, BLADE_LIGHT, GOLD, INK } from '../palette.js';
import { placeAt } from './base.js';
import { toScreen } from './camera.js';

const FONT_FAMILY = '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif';
const BANNER_FONT = `900 30px ${FONT_FAMILY}`;
const FINALE_FONT = `900 41px ${FONT_FAMILY}`;
const FINALE_WIDTH = 340;
const BLOW_FONT = `900 84px ${FONT_FAMILY}`;
const BLOW_RISE = 82;
const BANNER_Y = FIELD.h / 3;
const BANNER_HALF = 27;
const BREAK_FONT = `900 54px ${FONT_FAMILY}`;
const BREAK_MIN_Y = 130;
const BREAK_MAX_Y = 320;
const HURT_ALPHA = 0.3;
const WHITEOUT_ALPHA = 0.6;
const DARK_ALPHA = 0.85;
const TEXT_IN_TICKS = 7;
const WIDE = 2000;
const WAVE_LAYERS = [2.9, 2.6, 2.3, 2.05, 1.8, 1.55, 1.3, 1.05, 0.8, 0.55].map((thickness) => [thickness, 0.12 - thickness * 0.03]).concat([[0.28, 0.9]]);

export function drawShockwaves(ctx, base, finale) {
  if (finale.age < 0) return;
  placeAt(ctx, base, finale.x, finale.y);
  for (let i = 0; i < SHOCKWAVES; i += 1) {
    const radius = shockwaveRadius(finale, i);
    const rest = 1 - Math.min(1, (finale.age - i * SHOCKWAVE_GAP_TICKS) / SHOCKWAVE_TICKS);
    if (radius <= 0 || rest <= 0) continue;
    const width = 10 + 46 * rest * (1 - radius / SHOCKWAVE_RADIUS / 2);
    for (const [thickness, alpha] of WAVE_LAYERS) {
      ctx.strokeStyle = thickness < 0.4 ? '#ffffff' : i === 1 ? GOLD : BLADE_CYAN;
      ctx.lineWidth = width * thickness;
      ctx.globalAlpha = alpha * rest;
      ctx.beginPath();
      ctx.arc(0, 0, radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  ctx.globalAlpha = 1;
}

export function drawBreakText(ctx, base, fx, s) {
  if (fx.breakAge < 0) return;
  const t = Math.min(1, fx.breakAge / 8);
  const y = Math.min(BREAK_MAX_Y, Math.max(BREAK_MIN_Y, toScreen(s, 0, fx.breakY).y));
  placeAt(ctx, base, FIELD.w / 2, y, -0.06, 1 + (1 - t) ** 2 * 1.2);
  ctx.globalAlpha = Math.min(1, t * 2, (BREAK_TICKS - fx.breakAge) / 8);
  ctx.font = BREAK_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.lineWidth = 10;
  ctx.strokeStyle = INK;
  ctx.strokeText('突破！', 0, 0);
  ctx.fillStyle = GOLD;
  ctx.fillText('突破！', 0, 0);
  ctx.globalAlpha = 1;
}

export function drawBanner(ctx, base, fx, rim, name) {
  if (fx.bannerTicks <= 0) return;
  const age = BANNER_TICKS - fx.bannerTicks;
  const open = Math.min(1, age / 6, fx.bannerTicks / 8);
  const slide = (1 - Math.min(1, age / 9)) ** 2 * 160 - age * 0.25;
  placeAt(ctx, base, FIELD.w / 2, BANNER_Y);
  ctx.fillStyle = INK;
  ctx.globalAlpha = 0.82;
  ctx.fillRect(-WIDE / 2, -BANNER_HALF * open, WIDE, BANNER_HALF * 2 * open);
  ctx.globalAlpha = open;
  ctx.fillStyle = rim;
  ctx.fillRect(-WIDE / 2, -BANNER_HALF * open, WIDE, 2.5);
  ctx.fillRect(-WIDE / 2, BANNER_HALF * open - 2.5, WIDE, 2.5);
  ctx.font = BANNER_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(name, slide + 2.5, 3);
  ctx.fillStyle = '#ffffff';
  ctx.fillText(name, slide, 1);
  ctx.globalAlpha = 1;
}

// 斜めの割れ目で文字を上下 2 つに分け、少しずらして置く
function drawSplitText(ctx, base, scale, gap) {
  for (const half of [-1, 1]) {
    ctx.save();
    placeAt(ctx, base, FINALE_CENTER.x, FINALE_CENTER.y, -0.07, scale);
    ctx.beginPath();
    ctx.moveTo(-WIDE, 0.12 * WIDE);
    ctx.lineTo(WIDE, -0.12 * WIDE);
    ctx.lineTo(WIDE, half * WIDE);
    ctx.lineTo(-WIDE, half * WIDE);
    ctx.clip();
    ctx.translate(half * gap * 1.6, half * gap * 0.5);
    ctx.lineWidth = 12;
    ctx.strokeStyle = INK;
    ctx.strokeText('ブレイクスルー！', 0, 0, FINALE_WIDTH);
    ctx.lineWidth = 5;
    ctx.strokeStyle = BLADE_CYAN;
    ctx.strokeText('ブレイクスルー！', 0, 0, FINALE_WIDTH);
    ctx.fillStyle = half < 0 ? '#ffffff' : GOLD;
    ctx.fillText('ブレイクスルー！', 0, 0, FINALE_WIDTH);
    ctx.restore();
  }
}

function drawBlow(ctx, base, scale) {
  placeAt(ctx, base, FINALE_CENTER.x, FINALE_CENTER.y - BLOW_RISE, -0.07, scale);
  ctx.font = BLOW_FONT;
  for (const [color, width] of [[INK, 18], ['#ff3d6e', 9]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.strokeText('一撃！', 0, 0, FINALE_WIDTH);
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillText('一撃！', 0, 0, FINALE_WIDTH);
}

export function drawFinaleText(ctx, base, finale) {
  if (finale.age < 2) return;
  const t = Math.min(1, (finale.age - 2) / TEXT_IN_TICKS);
  placeAt(ctx, base, 0, 0);
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const visiblePoints = Math.min(CRACK_POINTS, 2 + Math.floor(finale.age / 2));
  for (const [color, width, alpha] of [[BLADE_CYAN, 7, 0.28], [BLADE_LIGHT, 2, 0.95]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let crack = 0; crack < CRACKS; crack += 1) {
      for (let point = 0; point < visiblePoints; point += 1) {
        const at = (crack * CRACK_POINTS + point) * 2;
        if (point === 0) ctx.moveTo(finale.cracks[at], finale.cracks[at + 1]);
        else ctx.lineTo(finale.cracks[at], finale.cracks[at + 1]);
      }
    }
    ctx.stroke();
  }
  ctx.globalAlpha = Math.min(1, t * 2);
  ctx.font = FINALE_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  drawSplitText(ctx, base, 1 + (1 - t) ** 2 * 1.6, t === 1 ? 4 : 0);
  if (finale.blow) drawBlow(ctx, base, 1 + (1 - t) ** 2 * 2.4);
  ctx.globalAlpha = 1;
}

export function drawScreenLight(ctx, canvas, fx, hurtEdge, calm) {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (fx.defeatAge >= 0) {
    ctx.globalAlpha = DARK_ALPHA * Math.min(1, fx.defeatAge / DEFEAT_TICKS);
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  if (!calm && fx.hurtGlowTicks > 0) {
    ctx.globalAlpha = HURT_ALPHA * (fx.hurtGlowTicks / HURT_TICKS);
    ctx.drawImage(hurtEdge, 0, 0, canvas.width, canvas.height);
  }
  if (!calm && fx.finale.age >= 0 && fx.finale.age < WHITEOUT_TICKS) {
    ctx.globalAlpha = WHITEOUT_ALPHA * (1 - fx.finale.age / WHITEOUT_TICKS);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
  }
  ctx.globalAlpha = 1;
}
