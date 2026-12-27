import { INK } from '../palette.js';

// モンスターを描く道具

const EYE_WHITE = '#fffdf2';
export const GOLD_CROWN = '#ffd76a';
export const TAU = Math.PI * 2;

const channel = (hex, at) => parseInt(hex.slice(at, at + 2), 16);
export const blend = (from, to, ratio) => `#${[1, 3, 5].map((at) => Math.round(channel(from, at) * (1 - ratio) + channel(to, at) * ratio).toString(16).padStart(2, '0')).join('')}`;

export function trace(points, close = true) {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  if (close) path.closePath();
  return path;
}

export function oval(x, y, rx, ry = rx, tilt = 0) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, tilt, 0, TAU);
  return path;
}

export function svg(d) {
  return new Path2D(d);
}

export function scallop(x, y, rx, ry, bumps, depth) {
  const path = new Path2D();
  const at = (i, grow) => {
    const angle = (i / bumps) * TAU - Math.PI / 2;
    return [x + Math.cos(angle) * (rx + grow), y + Math.sin(angle) * (ry + grow)];
  };
  path.moveTo(...at(0, 0));
  for (let i = 0; i < bumps; i += 1) path.quadraticCurveTo(...at(i + 0.5, depth * 2), ...at(i + 1, 0));
  path.closePath();
  return path;
}

export function spikes(x, y, rx, ry, count, length, from = 0, to = TAU) {
  const path = new Path2D();
  const step = (to - from) / count;
  const at = (angle, grow) => [x + Math.cos(angle) * (rx + grow), y + Math.sin(angle) * (ry + grow)];
  path.moveTo(...at(from, 0));
  for (let i = 0; i < count; i += 1) {
    path.lineTo(...at(from + step * (i + 0.5), length));
    path.lineTo(...at(from + step * (i + 1), 0));
  }
  path.closePath();
  return path;
}

// part: [path, 体の色, 輪郭だけの線の太さ（塗る形なら 0）]
export const part = (path, color) => [path, color, 0];
export const limb = (path, color, width) => [path, color, width];

export function body(art, parts) {
  const { ctx, tone, rim, edge, ink, blur } = art;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.save();
  ctx.shadowColor = rim;
  ctx.shadowBlur = blur;
  ctx.strokeStyle = rim;
  ctx.fillStyle = rim;
  for (const [path, , width] of parts) {
    ctx.lineWidth = width + (ink + edge) * 2;
    ctx.stroke(path);
    if (!width) ctx.fill(path);
  }
  ctx.restore();
  for (const [path, color, width] of parts) {
    if (width) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = width + ink * 2;
      ctx.stroke(path);
      ctx.strokeStyle = tone(color);
      ctx.lineWidth = width;
      ctx.stroke(path);
    } else {
      ctx.strokeStyle = INK;
      ctx.lineWidth = ink * 2;
      ctx.stroke(path);
      const shade = ctx.createLinearGradient(0, art.top, 0, art.bottom);
      shade.addColorStop(0, tone(blend(color, '#ffffff', 0.3)));
      shade.addColorStop(0.5, tone(color));
      shade.addColorStop(1, tone(blend(color, '#1a1030', 0.4)));
      ctx.fillStyle = shade;
      ctx.fill(path);
    }
  }
}

export function fill(art, path, color) {
  art.ctx.fillStyle = color;
  art.ctx.fill(path);
}

export function line(art, path, color, width) {
  art.ctx.strokeStyle = color;
  art.ctx.lineWidth = width;
  art.ctx.stroke(path);
}

export function glow(art, x, y, radius, color) {
  const gradient = art.ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `${color}ff`);
  gradient.addColorStop(0.45, `${color}aa`);
  gradient.addColorStop(1, `${color}00`);
  fill(art, oval(x, y, radius), gradient);
}

export function eye(art, x, y, r, iris = '#2a1140') {
  fill(art, oval(x, y, r + art.ink * 0.9), INK);
  fill(art, oval(x, y, r), EYE_WHITE);
  fill(art, oval(x, y + r * 0.12, r * 0.6), iris);
  fill(art, oval(x, y + r * 0.12, r * 0.32), INK);
  fill(art, oval(x - r * 0.26, y - r * 0.24, r * 0.24), '#ffffff');
}

export function glowEye(art, x, y, r, color) {
  fill(art, oval(x, y, r * 1.45, r * 1.6), INK);
  fill(art, oval(x, y, r, r * 1.15), color);
  fill(art, oval(x - r * 0.25, y - r * 0.35, r * 0.42), '#ffffff');
}

export function fangs(art, x, y, width, height, count) {
  const step = width / count;
  for (let i = 0; i < count; i += 1) {
    const left = x - width / 2 + step * i;
    fill(art, trace([[left, y], [left + step, y], [left + step / 2, y + height]]), EYE_WHITE);
  }
}

export function crown(art, x, y, width, height) {
  const w = width / 2;
  const shape = trace([[x - w, y], [x - w * 1.15, y - height], [x - w * 0.45, y - height * 0.45], [x, y - height * 1.2], [x + w * 0.45, y - height * 0.45], [x + w * 1.15, y - height], [x + w, y]]);
  body(art, [part(shape, GOLD_CROWN)]);
  fill(art, oval(x, y - height * 0.28, height * 0.17), '#ff4f7a');
  for (const side of [-1, 1]) fill(art, oval(x + side * w * 0.56, y - height * 0.2, height * 0.11), '#6fe8ff');
}

export const flame = (x, y, w, h) => svg(`M${x - w} ${y}Q${x - w} ${y - h * 0.6} ${x - w * 0.55} ${y - h * 0.75}Q${x - w * 0.4} ${y - h * 0.3} ${x} ${y - h}Q${x + w * 0.2} ${y - h * 0.45} ${x + w * 0.65} ${y - h * 0.7}Q${x + w * 1.1} ${y - h * 0.3} ${x + w} ${y}Z`);

export function starPath(x, y, outer, inner) {
  return trace(Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * TAU - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  }));
}
