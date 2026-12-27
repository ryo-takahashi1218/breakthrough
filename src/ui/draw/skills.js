import { createRng } from '../../sim/rng.js';
import { BLADE_CYAN, BLADE_DEEP, GOLD, GOLD_DEEP, INK, withAlpha } from '../palette.js';
import { weaponLook } from './weapon.js';

export const BURST_TICKS = 40;
export const LIGHTNING_TICKS = 36;
export const CHARGE_PULSE_TICKS = 30;
export const CHARGE_BLOW_TICKS = 66;
export const CHARGE_BLOW_IMPACT_TICK = 14;
export const STOMP_TICKS = 36;
export const LAST_STAND_TICKS = 180;
export const CHAIN_HIT_TICKS = 22;
export const WAVE_TICKS = 28;
export const GOLD_AURA_PERIOD = 90;

const TAU = Math.PI * 2;
const MAX_GRAINS = 12;
const BURST_POP = 8;
const BURST_LAND = 26;
const STORM_FADE = 14;
const BOLT_TRAVEL = 18;

// 光は加算せずに重ねる（何個重なってもその色で止まり、白くつぶれない）
const clamp = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const live = (age, ticks) => age >= 0 && age < ticks;
const fract = (v) => v - Math.floor(v);

const glows = new Map();

function glowOf(color) {
  let image = glows.get(color);
  if (image) return image;
  image = document.createElement('canvas');
  image.width = 128;
  image.height = 128;
  const paint = image.getContext('2d');
  const gradient = paint.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, withAlpha(color, 1));
  gradient.addColorStop(0.5, withAlpha(color, 0.45));
  gradient.addColorStop(1, withAlpha(color, 0));
  paint.fillStyle = gradient;
  paint.fillRect(0, 0, 128, 128);
  glows.set(color, image);
  return image;
}

// 初めて使う回に作ると、その回だけ重くなるので、挑戦の前に作っておく
export function prepareGlows(burstColor) {
  for (const color of [burstColor, BLADE_CYAN, '#ff5a14', '#ff8a2a', GOLD_DEEP, GOLD]) glowOf(color);
}

function glow(ctx, color, x, y, rx, ry, alpha) {
  const image = glowOf(color);
  ctx.globalAlpha = clamp(alpha);
  ctx.drawImage(image, x - rx, y - ry, rx * 2, ry * 2);
}

function stroke(ctx, color, width, alpha) {
  ctx.globalAlpha = clamp(alpha);
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function fill(ctx, color, alpha) {
  ctx.globalAlpha = clamp(alpha);
  ctx.fillStyle = color;
  ctx.fill();
}

function oval(ctx, x, y, rx, ry = rx, from = 0, to = TAU) {
  ctx.beginPath();
  ctx.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), 0, from, to);
}

function star(ctx, x, y, outer, inner, points, turn = 0) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 ? inner : outer;
    const angle = turn + (i * Math.PI) / points;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
}

function shard(ctx, x, y, angle, size, color, alpha) {
  const cos = Math.cos(angle) * size;
  const sin = Math.sin(angle) * size;
  ctx.beginPath();
  ctx.moveTo(x + cos * 1.6, y + sin * 1.6);
  ctx.lineTo(x - cos - sin * 0.8, y - sin + cos * 0.8);
  ctx.lineTo(x - cos * 0.4 + sin * 0.6, y - sin * 0.4 - cos * 0.6);
  ctx.closePath();
  stroke(ctx, INK, 3, alpha);
  fill(ctx, color, alpha);
}

export function drawBurst(ctx, { x, y, r, shards, age, rim }) {
  if (!live(age, BURST_TICKS)) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  const pop = age / (BURST_POP * 2);
  if (pop < 1) {
    const size = r * (1 + easeOut(pop) * 1.8);
    glow(ctx, rim, x, y, size * 1.5, size * 1.5, 1 - pop);
    star(ctx, x, y, size * 1.25, size * 0.55, 8, 0.2);
    stroke(ctx, INK, 5, 1 - pop);
    stroke(ctx, rim, 2.5, 1 - pop);
    oval(ctx, x, y, r * (1 - pop));
    fill(ctx, '#fff4e0', 1 - pop);
  }
  const flying = Math.min(shards.length, 8);
  const chunks = MAX_GRAINS - flying;
  for (let i = 0; i < chunks && age < BURST_LAND; i += 1) {
    const angle = (i / chunks) * TAU + 0.4;
    const far = r * 0.6 + easeOut(age / BURST_LAND) * r * (2 + (i % 3) * 0.5);
    shard(ctx, x + Math.cos(angle) * far, y + Math.sin(angle) * far, angle + age * 0.3, r * 0.3, rim, 1 - age / BURST_LAND);
  }
  for (let i = 0; i < flying; i += 1) {
    const target = shards[i];
    const dx = target.x - x;
    const dy = target.y - y;
    const long = Math.hypot(dx, dy) || 1;
    const bend = (i % 2 ? 1 : -1) * (12 + (i % 4) * 7);
    const at = (t) => {
      const u = t * t * (1.6 - 0.6 * t);
      const side = Math.sin(Math.PI * u) * bend;
      return [x + dx * u - (dy / long) * side, y + dy * u + (dx / long) * side];
    };
    const t = clamp((age - 2 - (i % 3)) / (BURST_LAND - 5));
    const [px, py] = at(t);
    const [qx, qy] = at(Math.max(0, t - 0.05));
    const angle = t > 0 ? Math.atan2(py - qy, px - qx) : Math.atan2(dy, dx);
    if (t < 1) {
      ctx.beginPath();
      ctx.moveTo(...at(Math.max(0, t - 0.3)));
      ctx.lineTo(...at(Math.max(0, t - 0.15)));
      ctx.lineTo(px, py);
      stroke(ctx, INK, 5, 0.6);
      stroke(ctx, rim, 3, 0.9);
      shard(ctx, px, py, angle, 8, rim, 1);
      continue;
    }
    const hit = clamp((age - BURST_LAND - 1) / (BURST_TICKS - BURST_LAND - 1));
    glow(ctx, rim, px, py, 14, 14, 1 - hit);
    star(ctx, px, py, 6 + hit * 10, 2, 4, Math.PI / 4);
    fill(ctx, '#fff4e0', 1 - hit * 1.6);
    shard(ctx, px, py, angle, 6.5, rim, 1 - hit ** 3);
  }
  ctx.restore();
}

function boltPath(ctx, points, shape, reached) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 0; i + 1 < points.length && i < reached; i += 1) {
    const from = points[i];
    const to = points[i + 1];
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const long = Math.hypot(dx, dy) || 1;
    const part = Math.min(1, reached - i);
    for (let k = 1; k <= shape[i].length; k += 1) {
      const t = k / (shape[i].length + 1);
      if (t > part) break;
      const off = shape[i][k - 1] * Math.min(16, long * 0.22);
      ctx.lineTo(from.x + dx * t - (dy / long) * off, from.y + dy * t + (dx / long) * off);
    }
    ctx.lineTo(from.x + dx * part, from.y + dy * part);
  }
}

export function drawLightning(ctx, { points, age, seed }) {
  if (!live(age, LIGHTNING_TICKS) || points.length < 2) return;
  const rng = createRng(seed);
  const shape = points.slice(1).map(() => [0, 1, 2, 3].map((k) => (k % 2 ? -1 : 1) * (0.35 + rng() * 0.65)));
  const hops = points.length - 1;
  const hop = Math.min(5, BOLT_TRAVEL / hops);
  const reached = Math.min(hops, (age + 1) / hop);
  const fade = clamp((LIGHTNING_TICKS - age) / 12);
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.lineCap = 'round';
  boltPath(ctx, points, shape, reached);
  stroke(ctx, BLADE_DEEP, 13, 0.32 * fade);
  stroke(ctx, INK, 7, 0.85 * fade);
  stroke(ctx, '#7de3ff', 4, fade);
  stroke(ctx, '#f4feff', 1.4, fade);
  for (let i = 0; i <= Math.floor(reached) && i < Math.min(points.length, MAX_GRAINS); i += 1) {
    const since = clamp((age - i * hop) / 14);
    const { x, y } = points[i];
    glow(ctx, BLADE_CYAN, x, y, 18, 18, 0.8 * fade);
    star(ctx, x, y, 14 - since * 6, 3, 4, shape[Math.max(0, i - 1)][0]);
    stroke(ctx, INK, 3, fade);
    fill(ctx, '#d8f8ff', fade);
  }
  ctx.restore();
}

export function drawChargeGlow(ctx, { x, y, r, ratio, clock = 0 }) {
  const charge = clamp(ratio);
  if (charge <= 0) return;
  const full = charge >= 1;
  const beat = fract(clock / CHARGE_PULSE_TICKS);
  const color = full ? '#ffe14a' : '#ff6a1f';
  ctx.save();
  ctx.lineCap = 'round';
  const halo = r * (1.8 + charge * 1.2 + (full ? Math.sin(beat * TAU) * 0.25 : 0));
  glow(ctx, color, x, y, halo, halo, 0.25 + charge * 0.55);
  // 下の鉄球を隠さないよう、ゲージは外周に描く
  const ring = r * 1.75;
  oval(ctx, x, y, ring);
  stroke(ctx, INK, 6, 0.7);
  oval(ctx, x, y, ring, ring, -Math.PI / 2, -Math.PI / 2 + TAU * charge);
  stroke(ctx, color, full ? 5 : 3.5, 1);
  if (full) {
    for (let i = 0; i < 8; i += 1) {
      const angle = (i / 8) * TAU + clock * 0.04;
      const tip = r * (2.7 + (i % 2 ? 0 : 0.6) + Math.sin(beat * TAU) * 0.2);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle - 0.16) * r * 1.95, y + Math.sin(angle - 0.16) * r * 1.95);
      ctx.lineTo(x + Math.cos(angle) * tip, y + Math.sin(angle) * tip);
      ctx.lineTo(x + Math.cos(angle + 0.16) * r * 1.95, y + Math.sin(angle + 0.16) * r * 1.95);
      ctx.closePath();
      stroke(ctx, INK, 3, 1);
      fill(ctx, color, 1);
    }
    oval(ctx, x, y, ring + beat * r * 2);
    stroke(ctx, color, 3, 1 - beat);
  } else {
    const count = 2 + Math.floor(charge * 6);
    for (let i = 0; i < count; i += 1) {
      const t = fract(clock / CHARGE_PULSE_TICKS + i * 0.618);
      const angle = i * 2.4;
      const far = r * (3.4 - t * 1.7);
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(angle) * far, y + Math.sin(angle) * far);
      ctx.lineTo(x + Math.cos(angle) * (far + r * 0.5), y + Math.sin(angle) * (far + r * 0.5));
      stroke(ctx, color, 2.5, t);
    }
  }
  ctx.restore();
}

const CRACK_LINES = Array.from({ length: 7 }, (_, i) => {
  const angle = (i / 7) * TAU + 0.3;
  return [0, 0.35, 0.65, 1].map((t, k) => {
    const bend = angle + (k % 2 ? 0.22 : -0.16) * (k ? 1 : 0);
    const long = t * (i % 2 ? 0.75 : 1);
    return [Math.cos(bend) * long, Math.sin(bend) * long * 0.55];
  });
});

export function drawChargeBlow(ctx, { x, y, age, scale = 1, look = weaponLook({ power: 0 }) }) {
  if (!live(age, CHARGE_BLOW_TICKS)) return;
  const size = 46 * scale;
  const hit = age - CHARGE_BLOW_IMPACT_TICK;
  const fade = clamp((CHARGE_BLOW_TICKS - age) / 18);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (hit >= 0) {
    const spread = easeOut(clamp(hit / 8));
    const reach = size * 2.6 * spread;
    glow(ctx, '#ff5a14', x, y, reach, reach * 0.55, 0.7 * fade);
    ctx.beginPath();
    for (const line of CRACK_LINES) {
      ctx.moveTo(x, y);
      for (let i = 1; i < line.length; i += 1) ctx.lineTo(x + line[i][0] * reach, y + line[i][1] * reach);
    }
    stroke(ctx, INK, 9 * scale, fade);
    stroke(ctx, '#ff8a2a', 3.5 * scale, fade);
    const wave = clamp(hit / 26);
    if (wave < 1) {
      const out = size * (1.2 + easeOut(wave) * 2.6);
      oval(ctx, x, y, out, out * 0.55);
      stroke(ctx, INK, 16 * (1 - wave) * scale + 3, 0.7 * (1 - wave));
      stroke(ctx, '#ffb347', 11 * (1 - wave) * scale + 1, 1 - wave);
    }
    const flown = clamp(hit / 30);
    for (let i = 0; i < MAX_GRAINS && flown < 1; i += 1) {
      const angle = (i / MAX_GRAINS) * TAU;
      const far = size * (0.9 + easeOut(flown) * (1.4 + (i % 3) * 0.4));
      const up = Math.sin(Math.PI * flown) * size * (0.5 + (i % 4) * 0.25);
      shard(ctx, x + Math.cos(angle) * far, y + Math.sin(angle) * far * 0.55 - up, angle + hit * 0.25,
        (3 + (i % 3) * 1.5) * scale, '#b0745a', 1 - flown ** 2);
    }
  }
  const drop = clamp(age / CHARGE_BLOW_IMPACT_TICK);
  const height = (1 - drop ** 2) * 210 * scale;
  oval(ctx, x, y + size * 0.3, size * (0.4 + drop * 0.8), size * (0.2 + drop * 0.35));
  fill(ctx, INK, 0.5 * drop * fade);
  const squash = hit >= 0 ? Math.max(0, 1 - hit / 9) * 0.22 : 0;
  const by = y - size * 0.55 - height + squash * size;
  if (hit < 0) {
    for (const side of [-0.7, 0, 0.7]) {
      ctx.beginPath();
      ctx.moveTo(x + side * size, by - size * (side ? 0.6 : 1.1));
      ctx.lineTo(x + side * size, by - size * (side ? 1.8 : 2.6));
      stroke(ctx, '#ffb347', 5 * scale, 0.7 * drop);
    }
  }
  const alpha = clamp((CHARGE_BLOW_IMPACT_TICK + 28 - age) / 10);
  glow(ctx, '#ff8a2a', x, by, size * 1.9, size * 1.9, 0.6 * alpha);
  ctx.translate(x, by);
  ctx.scale((size / 80) * (1 + squash), (size / 80) / (1 + squash));
  ctx.globalAlpha = alpha;
  for (const image of [look.spikes, look.body]) ctx.drawImage(image, -image.width / 2, -image.height / 2);
  ctx.restore();
}

export function drawStomp(ctx, { x, y, r, age }) {
  if (!live(age, STOMP_TICKS)) return;
  const t = age / STOMP_TICKS;
  const out = r * (0.25 + easeOut(t) * 0.75);
  const fade = 1 - t * t;
  const feet = y + 10;
  ctx.save();
  ctx.lineJoin = 'round';
  // 衝撃波と見分けるため、地面に寝かせた土色の輪にする
  oval(ctx, x, feet, out, out * 0.5);
  stroke(ctx, INK, 12 * (1 - t) + 3, 0.6 * fade);
  stroke(ctx, '#d9a066', 8 * (1 - t) + 1.5, fade);
  if (age < 10) {
    for (const side of [-1, 1]) {
      oval(ctx, x + side * 8, feet + 2, 7 + age * 0.5, 3 + age * 0.2);
      fill(ctx, '#f0c88c', 1 - age / 10);
    }
  }
  for (let i = 0; i < MAX_GRAINS; i += 1) {
    const angle = (i / MAX_GRAINS) * TAU + 0.26;
    const px = x + Math.cos(angle) * out;
    const py = feet + Math.sin(angle) * out * 0.5 - t * (6 + (i % 3) * 5);
    const puff = (5 + (i % 3) * 2) * (0.6 + t);
    ctx.beginPath();
    ctx.arc(px - puff * 0.7, py + puff * 0.2, puff * 0.7, 0, TAU);
    ctx.moveTo(px + puff, py - puff * 0.3);
    ctx.arc(px, py - puff * 0.3, puff, 0, TAU);
    ctx.moveTo(px + puff * 1.4, py + puff * 0.2);
    ctx.arc(px + puff * 0.7, py + puff * 0.2, puff * 0.7, 0, TAU);
    stroke(ctx, '#3a241c', 2.5, fade);
    fill(ctx, i % 2 ? '#b98a62' : '#d8ae7c', fade);
  }
  ctx.restore();
}

export function drawLastStand(ctx, { x, y, r, age, duration = LAST_STAND_TICKS, fadeOut = STORM_FADE }) {
  if (!live(age, duration)) return;
  const fade = clamp(Math.min((age + 1) / STORM_FADE, (duration - age) / fadeOut));
  const grow = 0.5 + 0.5 * easeOut(clamp(age / STORM_FADE));
  ctx.save();
  ctx.lineCap = 'round';
  glow(ctx, GOLD_DEEP, x, y, r * 1.6 * grow, r * 1.2 * grow, 0.3 * fade);
  // 下から上へ広がる輪を重ねて、竜巻の形にする。中は塗らず主人公を見せる
  for (let level = 0; level < 5; level += 1) {
    const wide = r * (0.55 + level * 0.17) * grow;
    const high = wide * 0.38;
    const cy = y + 28 - level * r * 0.22;
    const turn = age * (0.34 - level * 0.025) + level * 1.9;
    for (const start of [turn, turn + Math.PI]) {
      oval(ctx, x, cy, wide, high, start, start + 2.1);
      stroke(ctx, INK, 9 - level * 0.6, 0.55 * fade);
      stroke(ctx, level % 2 ? GOLD : GOLD_DEEP, 6 - level * 0.4, 0.95 * fade);
      oval(ctx, x, cy, wide, high, start + 1.3, start + 2.1);
      stroke(ctx, '#fff0b0', 2, fade);
    }
  }
  for (let i = 0; i < MAX_GRAINS; i += 1) {
    const t = fract(age / 40 + i * 0.618);
    const angle = age * 0.22 + i * 2.4;
    const wide = r * (0.6 + t * 0.75) * grow;
    shard(ctx, x + Math.cos(angle) * wide, y + 28 - t * r * 1.2 + Math.sin(angle) * wide * 0.38,
      angle + Math.PI / 2, 3.2, GOLD, fade * (1 - t * t));
  }
  ctx.restore();
}

export function drawChainHit(ctx, { from, to, age }) {
  if (!live(age, CHAIN_HIT_TICKS)) return;
  const t = age / CHAIN_HIT_TICKS;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  const long = Math.hypot(to.x - from.x, to.y - from.y);
  const fade = clamp((1 - t) * 2.5);
  ctx.save();
  ctx.lineJoin = 'miter';
  ctx.translate(to.x, to.y);
  ctx.rotate(angle);
  for (const [side, lag] of [[0, 1], [-9, 0.75], [9, 0.75]]) {
    const tail = -long * lag * (1 - easeOut(t) * 0.8) - 6;
    ctx.beginPath();
    ctx.moveTo(tail, side);
    ctx.lineTo(-8, side - 2.8);
    ctx.lineTo(-8, side + 2.8);
    ctx.closePath();
    stroke(ctx, INK, 3, fade);
    fill(ctx, '#ffffff', fade);
  }
  const size = 14 + easeOut(clamp(age / 5)) * 11 - t * 5;
  star(ctx, 0, 0, size, size * 0.45, 7, 0.2);
  stroke(ctx, INK, 7, fade);
  stroke(ctx, '#ff3d6e', 4, fade);
  fill(ctx, '#ff3d6e', fade);
  star(ctx, 0, 0, size * 0.62, size * 0.28, 7, 0.65);
  fill(ctx, '#fff6a8', fade);
  // ぶつかった先へ抜ける向き
  for (const spread of [-0.5, 0, 0.5]) {
    const near = size + 3 + t * 14;
    ctx.beginPath();
    ctx.moveTo(Math.cos(spread) * near, Math.sin(spread) * near);
    ctx.lineTo(Math.cos(spread) * (near + 10), Math.sin(spread) * (near + 10));
    stroke(ctx, INK, 5, fade);
    stroke(ctx, '#fff6a8', 2.5, fade);
  }
  ctx.restore();
}

export function drawWave(ctx, { x, y, r, age }) {
  if (!live(age, WAVE_TICKS)) return;
  const t = age / WAVE_TICKS;
  const out = r * (0.15 + easeOut(t) * 0.85);
  const fade = 1 - t * t;
  ctx.save();
  ctx.lineCap = 'round';
  oval(ctx, x, y, Math.max(0, out - 9));
  stroke(ctx, BLADE_DEEP, 18 * (1 - t) + 2, 0.4 * fade);
  oval(ctx, x, y, out);
  stroke(ctx, INK, 7, 0.6 * fade);
  stroke(ctx, BLADE_CYAN, 4.5, fade);
  stroke(ctx, '#e8fbff', 1.5, fade);
  oval(ctx, x, y, out * 0.72);
  stroke(ctx, BLADE_CYAN, 2, 0.7 * fade);
  for (let i = 0; i < MAX_GRAINS; i += 1) {
    const angle = (i / MAX_GRAINS) * TAU;
    ctx.beginPath();
    ctx.arc(x, y, out + 8, angle - 0.09, angle + 0.09);
    stroke(ctx, BLADE_CYAN, 3, fade);
  }
  ctx.restore();
}

// 体を覆わないよう、呼ぶ側はモンスターより先に描く
export function drawGoldAura(ctx, { x, y, r, clock }) {
  const beat = Math.sin((clock / GOLD_AURA_PERIOD) * TAU * 2);
  ctx.save();
  ctx.lineCap = 'round';
  const halo = r * (3.4 + beat * 0.3);
  glow(ctx, GOLD, x, y, halo, halo, 0.85);
  oval(ctx, x, y + r * 1.3, r * 2, r * 0.7);
  stroke(ctx, INK, 4.5, 0.6);
  stroke(ctx, GOLD, 2.5, 1);
  for (let i = 0; i < 6; i += 1) {
    const angle = (i / 6) * TAU + clock * 0.02;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(angle) * r * 2, y + Math.sin(angle) * r * 2);
    ctx.lineTo(x + Math.cos(angle) * r * (2.8 + beat * 0.3), y + Math.sin(angle) * r * (2.8 + beat * 0.3));
    stroke(ctx, GOLD, 2, 0.85);
  }
  for (let i = 0; i < 3; i += 1) {
    const t = fract(clock / GOLD_AURA_PERIOD * 2 + i / 3);
    const px = x + [-2, 1.9, 0.3][i] * r;
    const py = y + [0.1, -0.8, -2.2][i] * r - t * r * 0.6;
    star(ctx, px, py, r * 0.75 * Math.sin(Math.PI * t), r * 0.14 * Math.sin(Math.PI * t), 4);
    stroke(ctx, INK, 2.5, 1);
    fill(ctx, '#fff3b0', 1);
  }
  ctx.restore();
}
