import { formatNumber } from '../format.js';
import { INK } from '../palette.js';
import { placeAt } from './base.js';

const FONT_FAMILY = '"Hiragino Sans", "Noto Sans JP", system-ui, sans-serif';
export const NUMBER_TICKS = 42;
export const NUMBER_RISE = 0.6;
const COLORS = [[1e16, '#ff7ae0'], [1e12, '#ff6b6b'], [1e8, '#ff9f3a'], [1e4, '#ffd76a'], [0, '#ffffff']];

// shift は、計算のときに外してある桁
export function drawNumbers(ctx, base, numbers, shift = 0) {
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  for (const number of numbers) {
    if (number.life <= 0) continue;
    const age = NUMBER_TICKS - number.life;
    const size = Math.round(Math.min(32, 13 + 1.2 * Math.log10(Math.max(1, number.value))));
    const pop = 1 + Math.max(0, 1 - age / 7) * 0.6;
    placeAt(ctx, base, number.x, number.y - age * NUMBER_RISE, 0, pop);
    ctx.globalAlpha = Math.min(1, number.life / 12);
    ctx.font = `900 ${size}px ${FONT_FAMILY}`;
    ctx.lineWidth = 3 + size * 0.09;
    const text = formatNumber(number.value, 3, Math.floor, shift);
    ctx.strokeText(text, 0, 0);
    ctx.fillStyle = COLORS.find(([from]) => number.value >= from)[1];
    ctx.fillText(text, 0, 0);
  }
  ctx.globalAlpha = 1;
}
