import { TIER_BURST_TICKS } from '../effects.js';
import { BLADE_CYAN, GOLD } from '../palette.js';
import { placeAt } from './base.js';
import { scaleOf } from './camera.js';

const TINT_ALPHA = 0.13;
const TINT_BURST_ALPHA = 0.2;
const RING_MIN = 62;
const RING_MAX = 165;
const RING_GROW = 150;
const TAU = Math.PI * 2;

// 段に初めて届いた直後だけ 1、そのあと 0 へ下がる
export const burstOf = ({ tierBurst }, tier) => (tierBurst.tier === tier && tierBurst.age >= 0 ? 1 - tierBurst.age / TIER_BURST_TICKS : 0);

export function drawSweepTint(ctx, canvas, fx, color) {
  const glow = fx.tierGlow[2];
  if (glow <= 0) return;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = glow * (TINT_ALPHA + TINT_BURST_ALPHA * burstOf(fx, 3));
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}

function ring(ctx, radius, color, width, alpha) {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.beginPath();
  ctx.arc(0, 0, radius, 0, TAU);
  ctx.stroke();
}

export function drawSweepGround(ctx, base, fx, run) {
  const glow = fx.tierGlow[1];
  if (glow <= 0 || run.ended) return;
  const { hero, weapon } = run;
  const radius = Math.max(RING_MIN, Math.min(RING_MAX / scaleOf(run), weapon.reach + weapon.ballRadius));
  const burst = burstOf(fx, 2);
  placeAt(ctx, base, hero.x, hero.y);
  ctx.globalCompositeOperation = 'lighter';
  ring(ctx, radius, BLADE_CYAN, 22 + burst * 18, glow * (0.13 + burst * 0.2));
  ring(ctx, radius, BLADE_CYAN, 3 + burst * 4, glow * (0.55 + burst * 0.45));
  ring(ctx, radius * 0.78, BLADE_CYAN, 1.5, glow * 0.3);
  if (burst > 0) ring(ctx, radius + (1 - burst) * RING_GROW, GOLD, 4 + burst * 10, burst);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
}
