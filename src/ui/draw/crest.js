import { INK, mix } from '../palette.js';
import { TAU, disc, paint } from './paint-kit.js';

// 場所を 1 周するたびに豪華になる、ボスの後ろの飾り。周ごとに色が変わり、
// 4 周ごとに形が増える（刃だけ → 玉の輪が付く → 二重の刃）。小さく見えるので、刃は太く少なくする
const CREST_COLORS = ['#dfe6ff', '#8ff0ff', '#7dffb0', '#ffe38a', '#ffb040', '#ff7a5c', '#ff7ae0', '#c79bff', '#6f9bff', '#ff4b6e', '#ffd24a', '#ffffff'];
const REACH = 72;
const INNER = 34;
// 絵を描く細かさ。主は画面の上で 1.8 倍になる
const DETAIL = 3;
const TURN = 0.006;
let made = { round: 0, image: null };

export const CREST_WIDTH = REACH * 2;

function blades(ctx, count, from, to, half, color, turn) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < count; i += 1) {
    const angle = turn + (i / count) * TAU;
    const reach = i % 2 ? from + (to - from) * 0.62 : to;
    ctx.moveTo(Math.cos(angle - half) * from, Math.sin(angle - half) * from);
    ctx.lineTo(Math.cos(angle) * reach, Math.sin(angle) * reach);
    ctx.lineTo(Math.cos(angle + half) * from, Math.sin(angle + half) * from);
  }
  ctx.fill();
  ctx.stroke();
}

function paintCrest(round) {
  const color = CREST_COLORS[Math.min(round, CREST_COLORS.length) - 1];
  const next = CREST_COLORS[Math.min(round, CREST_COLORS.length) % CREST_COLORS.length];
  // 長い刃と短い刃が交互に並ぶように、偶数にする
  const count = 8 + ((Math.min(round, CREST_COLORS.length) - 1) % 4) * 2;
  const half = 2.6 / count;
  return paint(REACH * 2 * DETAIL, REACH * 2 * DETAIL, (ctx) => {
    ctx.scale(DETAIL, DETAIL);
    ctx.lineJoin = 'round';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2.5;
    if (round > 8) blades(ctx, count, INNER, REACH - 2, half, mix(next, INK, 0.2), Math.PI / count);
    blades(ctx, count, INNER, REACH - (round > 8 ? 12 : 2), half, color, 0);
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(0, 0, INNER, 0, TAU);
    ctx.stroke();
    ctx.lineWidth = 4;
    ctx.strokeStyle = mix(color, INK, 0.25);
    ctx.stroke();
    if (round > 4) {
      for (let i = 0; i < 8; i += 1) {
        const angle = (i / 8) * TAU;
        const [x, y] = [Math.cos(angle) * INNER, Math.sin(angle) * INNER];
        disc(ctx, x, y, 5, INK);
        disc(ctx, x, y, 3.6, next);
        disc(ctx, x - 1, y - 1, 1.2, '#ffffff');
      }
    }
  });
}

export function crestOf(round) {
  if (round < 1) return null;
  if (made.round !== round) made = { round, image: paintCrest(round) };
  return made.image;
}

// いまの変換の原点を中心に描く
export function drawCrest(ctx, round, scale, clock) {
  const image = crestOf(round);
  if (!image) return;
  const size = CREST_WIDTH * scale;
  const turn = clock * TURN;
  ctx.globalAlpha = 1;
  ctx.rotate(turn);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.rotate(-turn);
}
