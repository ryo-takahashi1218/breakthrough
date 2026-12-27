import { HERO } from '../../sim/data.js';
import { placeAt } from './base.js';

const SIZE = 512;
const HALF = SIZE / 2;
const TAU = Math.PI * 2;
const ARMS = 5;
// 回る速さ（1 tick の角度）がこれ以上で、残像・円盤・虹の段になる
const SPEED_STEPS = [0.35, 1, 5];
// 本当の角度で描くと止まって見えるので、円盤と光の帯は別の速さで回す
const DISC_TURN = 0.21;
const BEAM_TURN = 0.043;

export const speedTier = (spin) => SPEED_STEPS.filter((step) => spin >= step).length;

const discs = new Map();

// 初めて描く tick が重くならないように、挑戦の前に描いておく
export function warmDiscs(color) {
  disc(color);
  disc('rainbow');
}

function disc(color) {
  let image = discs.get(color);
  if (image) return image;
  image = document.createElement('canvas');
  image.width = SIZE;
  image.height = SIZE;
  const ctx = image.getContext('2d');
  ctx.translate(HALF, HALF);
  const colorAt = (turn) => (color === 'rainbow' ? `hsl(${Math.round(turn * 360)} 100% 60%)` : color);
  // 中心は透かして、主人公とまわりの敵が見えるようにする
  for (let i = 0; i < 72; i += 1) {
    ctx.strokeStyle = colorAt(i / 72);
    for (const [r, width, alpha] of [[0.93, 0.1, 0.75], [0.78, 0.18, 0.28], [0.55, 0.26, 0.12]]) {
      ctx.globalAlpha = alpha;
      ctx.lineWidth = HALF * width;
      ctx.beginPath();
      ctx.arc(0, 0, HALF * r, (i / 72) * TAU, ((i + 1.15) / 72) * TAU);
      ctx.stroke();
    }
  }
  ctx.lineCap = 'round';
  for (let arm = 0; arm < ARMS; arm += 1) {
    const from = (arm / ARMS) * TAU;
    for (let i = 0; i < 16; i += 1) {
      const t = i / 16;
      ctx.strokeStyle = i > 9 ? '#ffffff' : colorAt(arm / ARMS);
      ctx.globalAlpha = 0.15 + t * 0.75;
      ctx.lineWidth = 3 + t * 16;
      ctx.beginPath();
      ctx.arc(0, 0, HALF * (0.25 + t * 0.66), from + t * 2.2, from + (t + 1 / 16) * 2.2);
      ctx.stroke();
    }
  }
  discs.set(color, image);
  return image;
}

export function drawDisc(ctx, base, clock, radius, color) {
  placeAt(ctx, base, HERO.x, HERO.y, clock * DISC_TURN, radius / HALF);
  ctx.globalAlpha = 0.62;
  ctx.drawImage(disc(color), -HALF, -HALF);
  ctx.globalAlpha = 1;
}

// 加算にしないのは、何本重なっても白くつぶれないようにするため
export function drawBeams(ctx, base, clock, count, length, color, rainbow, calm) {
  const beams = Math.min(8, Math.max(3, count));
  placeAt(ctx, base, HERO.x, HERO.y);
  const turn = clock * BEAM_TURN * (calm ? 0.3 : 1);
  for (let i = 0; i < beams; i += 1) {
    const angle = turn + (i / beams) * TAU;
    for (const [half, alpha, fill] of [[0.17, 0.13, null], [0.05, 0.2, null], [0.008, 0.6, '#ffffff']]) {
      ctx.fillStyle = fill ?? (rainbow ? `hsl(${Math.round((i / beams) * 360)} 100% 62%)` : color);
      ctx.globalAlpha = alpha * (calm ? 0.6 : 1);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(angle - half) * length, Math.sin(angle - half) * length);
      ctx.lineTo(Math.cos(angle + half) * length, Math.sin(angle + half) * length);
      ctx.fill();
    }
  }
  ctx.globalAlpha = 1;
}
