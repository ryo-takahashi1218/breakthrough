import { HERO } from '../../sim/data.js';
import { mix } from '../palette.js';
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

// 円を一回りする色の並び。反対の色が混ざると灰色ににごるので、境目だけで混ぜる
export const RAINBOW = ['#ff3333', '#ffff33', '#33ff33', '#33ffff', '#3333ff', '#ff33ff'];
function colorAt(colors, turn) {
  const at = (turn % 1) * colors.length;
  const from = Math.floor(at);
  if (colors.length === 1) return colors[0];
  const ratio = colors === RAINBOW ? at - from : Math.max(0, Math.min(1, (at - from - 0.7) / 0.3));
  return mix(colors[from], colors[(from + 1) % colors.length], ratio);
}

const discs = new Map();
// 1 枚が大きいので、転生を重ねても増え続けないようにする
const DISC_CAP = 4;

// 初めて描く tick が重くならないように、挑戦の前に描いておく
export function warmDiscs({ glow, swirl }) {
  disc([glow]);
  disc(swirl ?? RAINBOW);
}

function disc(colors) {
  const key = colors.join();
  let image = discs.get(key);
  if (image) return image;
  if (discs.size >= DISC_CAP) discs.delete(discs.keys().next().value);
  image = document.createElement('canvas');
  image.width = SIZE;
  image.height = SIZE;
  const ctx = image.getContext('2d');
  ctx.translate(HALF, HALF);
  // 中心は透かして、主人公とまわりの敵が見えるようにする
  for (let i = 0; i < 72; i += 1) {
    ctx.strokeStyle = colorAt(colors, i / 72);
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
      ctx.strokeStyle = i > 9 ? '#ffffff' : colorAt(colors, arm / ARMS);
      ctx.globalAlpha = 0.15 + t * 0.75;
      ctx.lineWidth = 3 + t * 16;
      ctx.beginPath();
      ctx.arc(0, 0, HALF * (0.25 + t * 0.66), from + t * 2.2, from + (t + 1 / 16) * 2.2);
      ctx.stroke();
    }
  }
  discs.set(key, image);
  return image;
}

export function drawDisc(ctx, base, clock, radius, colors) {
  placeAt(ctx, base, HERO.x, HERO.y, clock * DISC_TURN, radius / HALF);
  ctx.globalAlpha = 0.62;
  ctx.drawImage(disc(colors), -HALF, -HALF);
  ctx.globalAlpha = 1;
}

// 加算にしないのは、何本重なっても白くつぶれないようにするため
export function drawBeams(ctx, base, clock, count, length, colors, calm) {
  const beams = Math.min(8, Math.max(3, count));
  placeAt(ctx, base, HERO.x, HERO.y);
  const turn = clock * BEAM_TURN * (calm ? 0.3 : 1);
  for (let i = 0; i < beams; i += 1) {
    const angle = turn + (i / beams) * TAU;
    for (const [half, alpha, fill] of [[0.17, 0.13, null], [0.05, 0.2, null], [0.008, 0.6, '#ffffff']]) {
      ctx.fillStyle = fill ?? colorAt(colors, i / beams);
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
