import { INK } from '../palette.js';

const STEEL = { fill: '#c9d6e8', shade: '#8a9cba', trim: '#5d7196' };
const GOLDEN = { fill: '#ffd76a', shade: '#e0962e', trim: '#fff3c0' };
const LIGHT = { fill: '#fffdf0', shade: '#ffc7f2', trim: '#8ff2ff' };
const FEATHER = { fill: '#f6faff', shade: '#b9c8ec' };
const FLAME = { fill: '#ffb347', shade: '#ff5a36' };
const PURE = { fill: '#fff6d0', shade: '#ffd76a' };
const DRAGON = { fill: '#8d4bff', shade: '#3a1a7a' };
const DARK = { fill: '#34344e', shade: '#14141f', trim: '#ff5f7a' };
const CRYSTAL = { fill: '#e8fdff', shade: '#48b8e8' };
const OVERLORD = { fill: '#ffd76a', shade: '#a01428' };
const STARS = 7;
const SIDES = [-1, 1];

// 何番目の装いまで開いたか（data.js の OUTFITS の順）で、身に着けるものを決める。前のものは残り、同じ所のものだけ替わる
export function wearOf(count) {
  if (count <= 0) return null;
  return {
    cape: true,
    horns: count >= 2,
    armor: count >= 14 ? DARK : count >= 11 ? LIGHT : count >= 5 ? GOLDEN : count >= 3 ? STEEL : null,
    wings: count >= 18 ? OVERLORD : count >= 15 ? CRYSTAL : count >= 12 ? DRAGON : count >= 10 ? PURE : count >= 7 ? FLAME : count >= 4 ? FEATHER : null,
    dragon: count >= 12,
    pairs: count >= 10 ? 3 : 1,
    ring: count >= 6,
    crown: count >= 8,
    stars: count >= 9,
    rays: count >= 13,
    twin: count >= 16,
    orbit: count >= 17,
  };
}

function drawFeatherWing(ctx, { fill, shade }, side, size) {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(side * 3, 0);
  ctx.quadraticCurveTo(side * 12 * size, -15 * size, side * 27 * size, -9 * size);
  ctx.quadraticCurveTo(side * 25 * size, -2 * size, side * 20 * size, 0);
  ctx.quadraticCurveTo(side * 20 * size, 6 * size, side * 14 * size, 6 * size);
  ctx.quadraticCurveTo(side * 13 * size, 11 * size, side * 3, 7);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(side * 4, 3);
  ctx.quadraticCurveTo(side * 12 * size, -5 * size, side * 20 * size, 0);
  ctx.quadraticCurveTo(side * 18 * size, 5 * size, side * 14 * size, 6 * size);
  ctx.quadraticCurveTo(side * 12 * size, 10 * size, side * 4, 7);
  ctx.closePath();
  ctx.fill();
}

function drawDragonWing(ctx, { fill, shade }, side, size) {
  const x = (value) => side * value * size;
  const y = (value) => value * size;
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.moveTo(side * 3, 0);
  ctx.lineTo(x(15), y(-17));
  ctx.lineTo(x(32), y(-10));
  ctx.quadraticCurveTo(x(25), y(-5), x(27), y(4));
  ctx.quadraticCurveTo(x(19), y(0), x(17), y(11));
  ctx.quadraticCurveTo(x(11), y(4), side * 3, 8);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.strokeStyle = fill;
  ctx.beginPath();
  for (const [toX, toY] of [[31, -10], [26, 3], [17, 9]]) {
    ctx.moveTo(x(15), y(-16));
    ctx.lineTo(x(toX), y(toY));
  }
  ctx.moveTo(side * 3, 0);
  ctx.lineTo(x(15), y(-16));
  ctx.stroke();
  ctx.strokeStyle = INK;
}

// まわりを巡る星
function drawOrbit(ctx, clock) {
  for (let i = 0; i < STARS; i += 1) {
    const angle = clock * 0.03 + (i / STARS) * Math.PI * 2;
    ctx.fillStyle = `hsl(${Math.round((i / STARS) * 360)} 100% 72%)`;
    ctx.beginPath();
    ctx.arc(Math.cos(angle) * 37, Math.sin(angle) * 37 - 6, 3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
  }
}

function drawRing(ctx, clock, rays, twin) {
  const turn = clock * 0.02;
  ctx.strokeStyle = GOLDEN.fill;
  if (rays) {
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i < 12; i += 1) {
      const angle = turn + (i * Math.PI) / 6;
      const to = i % 2 ? 24 : 31;
      ctx.moveTo(Math.cos(angle) * 19, Math.sin(angle) * 19 - 8);
      ctx.lineTo(Math.cos(angle) * to, Math.sin(angle) * to - 8);
    }
    ctx.stroke();
  }
  if (twin) {
    ctx.strokeStyle = '#8ff2ff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, -8, 33, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = GOLDEN.fill;
  }
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.arc(0, -8, 15, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = GOLDEN.trim;
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2;
}

// 体より後ろ：光の輪とつばさ
export function drawWearBehind(ctx, wear, clock, lift) {
  if (wear.ring) drawRing(ctx, clock, wear.rays, wear.twin);
  if (wear.orbit) drawOrbit(ctx, clock);
  if (!wear.wings) return;
  const wing = wear.dragon ? drawDragonWing : drawFeatherWing;
  const flap = Math.sin(clock * 0.12) * 0.16 - lift;
  for (let pair = wear.pairs - 1; pair >= 0; pair -= 1) {
    for (const side of SIDES) {
      ctx.save();
      ctx.rotate(side * (flap + [0, 0.5, -0.5][pair]));
      wing(ctx, wear.wings, side, pair ? 0.85 : 1);
      ctx.restore();
    }
  }
}

// 背中のマント。歩くと後ろへなびき、走ると長く伸びる
export function drawCape(ctx, wear, cloth, clock, length) {
  const sway = Math.sin(clock * 0.13) * 2.4;
  const end = 13 + length;
  ctx.fillStyle = wear.stars ? '#1a1f5c' : cloth;
  ctx.beginPath();
  ctx.moveTo(-5.5, -3);
  ctx.quadraticCurveTo(-9, 5, -9.5 + sway, end);
  ctx.quadraticCurveTo(-4 + sway, end - 3, sway, end + 1);
  ctx.quadraticCurveTo(4 + sway, end - 3, 9.5 + sway, end);
  ctx.quadraticCurveTo(9, 5, 5.5, -3);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  if (wear.stars) {
    ctx.strokeStyle = cloth;
    ctx.lineWidth = 1.2;
    ctx.stroke();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.fillStyle = '#fff3c0';
    for (const [x, y] of [[-3.5, 4], [2.5, 7], [-1, 10.5], [5, 11.5], [-5.5, 11]]) ctx.fillRect(x + (sway * y) / 14, y, 1.7, 1.7);
  } else {
    // 真ん中の折り目
    ctx.globalAlpha *= 0.3;
    ctx.fillStyle = INK;
    ctx.fillRect(-0.8 + sway * 0.4, 2, 1.6, end - 6);
    ctx.globalAlpha /= 0.3;
  }
}

export function drawShoulders(ctx, { fill, trim }) {
  for (const side of SIDES) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(side * 7, -1, 4, 3.2, side * 0.4, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = trim;
    ctx.fillRect(side * 7 - 1.5, -2.6, 3, 1.2);
  }
}

// かぶとの角と、かんむり
export function drawHeadgear(ctx, wear) {
  const metal = wear.armor ?? STEEL;
  if (wear.horns) {
    ctx.fillStyle = metal === STEEL ? GOLDEN.fill : metal.trim;
    for (const side of SIDES) {
      ctx.beginPath();
      ctx.moveTo(side * 5, -11.5);
      ctx.quadraticCurveTo(side * 12, -12, side * 12, -20);
      ctx.quadraticCurveTo(side * 8, -17, side * 3.5, -15);
      ctx.closePath();
      ctx.stroke();
      ctx.fill();
    }
  }
  if (!wear.crown) return;
  ctx.fillStyle = GOLDEN.fill;
  ctx.beginPath();
  ctx.moveTo(-5.5, -13);
  ctx.lineTo(-6.5, -20);
  ctx.lineTo(-3, -17);
  ctx.lineTo(0, -22);
  ctx.lineTo(3, -17);
  ctx.lineTo(6.5, -20);
  ctx.lineTo(5.5, -13);
  ctx.closePath();
  ctx.stroke();
  ctx.fill();
  ctx.fillStyle = '#ff5f7a';
  ctx.fillRect(-1.1, -16.4, 2.2, 2.2);
}
