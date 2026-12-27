import { withAlpha } from '../palette.js';

export const TAU = Math.PI * 2;
export const clamp = (v) => Math.max(0, Math.min(1, v));
export const easeOut = (t) => 1 - (1 - t) ** 3;
export const fract = (v) => v - Math.floor(v);

export function cached(make) {
  let image = null;
  return () => (image ??= make());
}

export function paint(w, h, draw) {
  const image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  const ctx = image.getContext('2d');
  ctx.translate(w / 2, h / 2);
  draw(ctx);
  return image;
}

// save・restore は、敵の数だけ呼ぶと画面が止まる回を生むので、変えた値だけを手で戻す
export function put(ctx, image, x, y, w, h = w, alpha = 1, turn = 0) {
  if (alpha <= 0 || w <= 0) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * clamp(alpha);
  if (turn) {
    ctx.translate(x, y);
    ctx.rotate(turn);
    ctx.drawImage(image, -w / 2, -h / 2, w, h);
    ctx.rotate(-turn);
    ctx.translate(-x, -y);
  } else ctx.drawImage(image, x - w / 2, y - h / 2, w, h);
  ctx.globalAlpha = before;
}

export function starShape(ctx, x, y, outer, inner, turn = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? inner : outer;
    const angle = turn + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
}

export function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// 中心から外へ薄くなる光
export function halo(color, mid = 0.45) {
  return cached(() => paint(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
    gradient.addColorStop(0, withAlpha(color, 1));
    gradient.addColorStop(0.5, withAlpha(color, mid));
    gradient.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(-64, -64, 128, 128);
  }));
}
