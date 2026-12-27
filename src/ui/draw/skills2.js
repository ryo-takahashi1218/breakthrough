import { INK, MONSTER_BODIES, withAlpha } from '../palette.js';
import { placeAt } from './base.js';
import { drawMonster } from './monsters.js';

export const RAGE_PULSE_TICKS = 18;
export const SHELL_TICKS = 40;
export const STAR_IMPACT_TICK = 20;
export const STAR_TICKS = 56;
export const HANE_SPARK_TICKS = 14;

const TAU = Math.PI * 2;
const RAGE_UNIT = 80;
const SHELL_IVORY = '#fff3c4';
const STAR_PURPLE = '#9a4dff';
const HANE_GREEN = '#3dff7a';

const clamp = (v) => Math.max(0, Math.min(1, v));
const easeOut = (t) => 1 - (1 - t) ** 3;
const fract = (v) => v - Math.floor(v);

function cached(make) {
  let image = null;
  return () => (image ??= make());
}

function paint(w, h, draw) {
  const image = document.createElement('canvas');
  image.width = w;
  image.height = h;
  const ctx = image.getContext('2d');
  ctx.translate(w / 2, h / 2);
  draw(ctx);
  return image;
}

// save・restore は、敵の数だけ呼ぶと画面が止まる回を生むので、変えた値だけを手で戻す
function put(ctx, image, x, y, w, h = w, alpha = 1, turn = 0) {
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

function starShape(ctx, x, y, outer, inner, turn = -Math.PI / 2) {
  ctx.beginPath();
  for (let i = 0; i < 10; i += 1) {
    const radius = i % 2 ? inner : outer;
    const angle = turn + (i * Math.PI) / 5;
    ctx.lineTo(x + Math.cos(angle) * radius, y + Math.sin(angle) * radius);
  }
  ctx.closePath();
}

function disc(ctx, x, y, r, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

function halo(color, mid = 0.45) {
  return cached(() => paint(128, 128, (ctx) => {
    const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 64);
    gradient.addColorStop(0, withAlpha(color, 1));
    gradient.addColorStop(0.5, withAlpha(color, mid));
    gradient.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = gradient;
    ctx.fillRect(-64, -64, 128, 128);
  }));
}

// 鉄球の面を塗りつぶさないよう、中は透かす
const rageHalo = cached(() => paint(128, 128, (ctx) => {
  const gradient = ctx.createRadialGradient(0, 0, 18, 0, 0, 64);
  gradient.addColorStop(0, withAlpha('#d0001c', 0));
  gradient.addColorStop(0.15, withAlpha('#e0001c', 0.95));
  gradient.addColorStop(1, withAlpha('#d0001c', 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(-64, -64, 128, 128);
}));
const starHalo = halo(STAR_PURPLE);
const haneHalo = halo(HANE_GREEN);

/* 怒りの鉄球 */

// 各列は [角度の列, 半径の列]
const VEINS = [
  [[0.3, 0.55, 0.3, 0.5], [0, 0.35, 0.68, 0.98]],
  [[2.5, 2.2, 2.55, 2.35], [0.05, 0.4, 0.7, 0.98]],
  [[4.4, 4.7, 4.45, 4.65], [0.1, 0.42, 0.72, 0.98]],
  [[1.4, 1.2, 1.55], [0.3, 0.65, 0.98]],
  [[3.5, 3.75, 3.5], [0.28, 0.62, 0.98]],
  [[5.5, 5.3, 5.65], [0.2, 0.6, 0.98]],
  [[0.55, 0.95, 1.05], [0.35, 0.6, 0.8]],
  [[2.2, 1.85, 2], [0.4, 0.6, 0.85]],
  [[4.7, 5.05, 4.95], [0.42, 0.62, 0.86]],
];

const veinImages = [3, 6, 9].map((count) => cached(() => paint(RAGE_UNIT * 2 + 16, RAGE_UNIT * 2 + 16, (ctx) => {
  disc(ctx, 0, 0, RAGE_UNIT * 0.96, withAlpha('#70000c', 0.2 + count * 0.025));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [angles, radii] of VEINS.slice(0, count)) {
    angles.forEach((angle, i) => ctx[i ? 'lineTo' : 'moveTo'](Math.cos(angle) * radii[i] * RAGE_UNIT, Math.sin(angle) * radii[i] * RAGE_UNIT));
  }
  for (const [color, width] of [['#1a0004', 17], ['#e0001e', 9], ['#ff8a5a', 2.5]]) {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.stroke();
  }
  ctx.strokeStyle = '#6a0010';
  ctx.lineWidth = 8;
  ctx.beginPath();
  ctx.arc(0, 0, RAGE_UNIT * 0.98, 0, TAU);
  ctx.stroke();
})));

const flameTongue = cached(() => paint(48, 72, (ctx) => {
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(0, -31);
  ctx.bezierCurveTo(4, -14, 19, -4, 17, 12);
  ctx.bezierCurveTo(15, 34, -15, 34, -17, 12);
  ctx.bezierCurveTo(-18, 0, -10, -2, -10, -13);
  ctx.bezierCurveTo(-3, -9, -5, -20, 0, -31);
  ctx.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 10;
  ctx.stroke();
  ctx.strokeStyle = '#ff2a3a';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#6a0012';
  ctx.fill();
  ctx.fillStyle = '#ff5a3a';
  ctx.beginPath();
  ctx.ellipse(0, 14, 7, 13, 0, 0, TAU);
  ctx.fill();
}));

// 鉄球を貼る側が、大きさに掛ける倍率
export function rageBallScale(pulse) {
  if (!(pulse >= 0 && pulse < RAGE_PULSE_TICKS)) return 1;
  const t = pulse / RAGE_PULSE_TICKS;
  return 1 + Math.sin(t * Math.PI * 2) * (1 - t) * 0.3;
}

// 鉄球を描いたあとに重ねる。r はふくらんだあとの半径、pulse は噛まれてからの tick（無ければ -1）
export function drawRage(ctx, { x, y, r, ratio, pulse = -1, clock = 0 }) {
  const rage = clamp(ratio);
  if (rage <= 0) return;
  const size = r * rageBallScale(pulse);
  const throb = 0.5 + 0.5 * Math.sin(clock * (0.18 + rage * 0.2));
  const glowSize = size * (3 + rage * 0.8 + throb * 0.3);
  put(ctx, rageHalo(), x, y, glowSize, glowSize, 0.35 + rage * 0.55);
  const count = 2 + Math.round(rage * 5);
  for (let i = 0; i < count; i += 1) {
    const t = fract(clock / 26 + i * 0.618);
    const angle = -Math.PI / 2 + ((i + 0.5) / count - 0.5) * 3.6;
    const long = size * (0.8 + rage * 0.6) * (1 - t * 0.5);
    put(ctx, flameTongue(), x + Math.cos(angle) * size * 1.08, y + Math.sin(angle) * size * 1.15 - t * size * 0.9,
      long * 0.67, long, (1 - t) * (0.6 + rage * 0.4));
  }
  const level = Math.min(2, Math.floor(rage * 3));
  const box = ((RAGE_UNIT * 2 + 16) / RAGE_UNIT) * size;
  put(ctx, veinImages[level](), x, y, box, box, 0.6 + rage * 0.25 + throb * 0.15);
  if (pulse >= 0 && pulse < RAGE_PULSE_TICKS) {
    const t = pulse / RAGE_PULSE_TICKS;
    ctx.save();
    ctx.globalAlpha = 1 - t;
    ctx.beginPath();
    ctx.arc(x, y, size * (1.15 + easeOut(t) * 1.1), 0, TAU);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9 * (1 - t) + 2;
    ctx.stroke();
    ctx.strokeStyle = '#a80018';
    ctx.lineWidth = 5 * (1 - t) + 1;
    ctx.stroke();
    ctx.restore();
  }
}

/* から割り */

const PIECES = 7;

function paintPiece(ctx, size, color) {
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-size, -size * 0.1);
  ctx.quadraticCurveTo(-size * 0.2, -size * 1.15, size, -size * 0.25);
  ctx.lineTo(size * 0.55, size * 0.45);
  ctx.lineTo(size * 0.22, size * 0.02);
  ctx.lineTo(-size * 0.12, size * 0.55);
  ctx.lineTo(-size * 0.45, size * 0.05);
  ctx.lineTo(-size * 0.7, size * 0.4);
  ctx.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(-size * 0.7, size * 0.4);
  ctx.lineTo(-size * 0.45, size * 0.05);
  ctx.lineTo(-size * 0.12, size * 0.55);
  ctx.lineTo(size * 0.22, size * 0.02);
  ctx.lineTo(size * 0.55, size * 0.45);
  ctx.strokeStyle = SHELL_IVORY;
  ctx.lineWidth = Math.max(2.5, size * 0.2);
  ctx.stroke();
}

const PIECE_UNIT = 32;
const pieces = MONSTER_BODIES.map((color) => cached(() => paint(PIECE_UNIT * 2 + 16, PIECE_UNIT * 2 + 16, (ctx) => paintPiece(ctx, PIECE_UNIT, color))));

// r は割れた相手の半径
export function drawShellBreak(ctx, { x, y, r, age, stage }) {
  if (!(age >= 0 && age < SHELL_TICKS)) return;
  const t = age / SHELL_TICKS;
  const fade = clamp((1 - t) * 3.5);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  if (age < 9) {
    const out = r * (0.8 + easeOut(age / 9) * 0.6);
    ctx.globalAlpha = 1 - age / 9;
    ctx.beginPath();
    for (let i = 0; i < PIECES; i += 1) {
      const angle = (i / PIECES) * TAU + 0.2;
      for (const [k, far] of [[0, 0.25], [0.18, 0.6], [-0.05, 1]]) {
        ctx[far === 0.25 ? 'moveTo' : 'lineTo'](x + Math.cos(angle + k) * out * far, y + Math.sin(angle + k) * out * far);
      }
    }
    ctx.strokeStyle = INK;
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.strokeStyle = SHELL_IVORY;
    ctx.lineWidth = 3.5;
    ctx.stroke();
  }
  ctx.globalAlpha = fade;
  for (let i = 0; i < PIECES; i += 1) {
    const angle = (i / PIECES) * TAU - Math.PI / 2;
    const side = Math.cos(angle) + (i % 2 ? 0.25 : -0.25);
    const fall = clamp(t / (0.6 + (i % 3) * 0.08));
    const px = x + Math.cos(angle) * r * 0.7 + side * r * 1.5 * easeOut(fall);
    const from = y + Math.sin(angle) * r * 0.7;
    const to = y + r * (0.95 + (i % 3) * 0.18);
    const py = from + (to - from) * fall ** 2 - Math.sin(Math.PI * fall) * r * (0.7 + (i % 3) * 0.3);
    const box = ((PIECE_UNIT * 2 + 16) / PIECE_UNIT) * r * (0.34 + (i % 3) * 0.07);
    put(ctx, pieces[stage](), px, py, box, box, 1, angle + Math.PI / 2 + side * fall * 2.6);
  }
  ctx.restore();
}

// ステージの準備のときに 1 回だけ呼ぶ（getImageData を使う）。art は createMonsterSprites の戻り値
export function createShellSpawnSprite(art) {
  const source = art.monster;
  const unit = source.image.width / source.w;
  const pad = Math.ceil(7 * unit);
  const w = source.image.width + pad * 2;
  const h = source.image.height + pad * 2;
  const flat = (color) => {
    const image = paint(w, h, (ctx) => ctx.drawImage(source.image, -source.image.width / 2, -source.image.height / 2));
    const ctx = image.getContext('2d');
    const data = ctx.getImageData(0, 0, w, h);
    // まわりの光（半透明）を縁に含めない
    for (let i = 3; i < data.data.length; i += 4) data.data[i] = data.data[i] > 215 ? 255 : 0;
    ctx.putImageData(data, 0, 0);
    ctx.globalCompositeOperation = 'source-in';
    ctx.fillStyle = color;
    ctx.fillRect(-w / 2, -h / 2, w, h);
    return image;
  };
  const ink = flat(INK);
  const ivory = flat(SHELL_IVORY);
  const image = paint(w, h, (ctx) => {
    for (const [mask, reach] of [[ink, 4.4], [ivory, 2.8]]) {
      for (let i = 0; i < 16; i += 1) {
        const angle = (i / 16) * TAU;
        ctx.drawImage(mask, -w / 2 + Math.cos(angle) * reach * unit, -h / 2 + Math.sin(angle) * reach * unit);
      }
    }
    ctx.drawImage(source.image, -source.image.width / 2, -source.image.height / 2);
    // 頭に残ったから
    ctx.scale(unit, unit);
    ctx.translate(2.5, -9);
    ctx.rotate(0.22);
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(-7, 1.5);
    ctx.quadraticCurveTo(-6, -7.5, 0, -7.5);
    ctx.quadraticCurveTo(6, -7.5, 7, 1.5);
    for (const [px, py] of [[4.6, -1], [2.3, 2], [0, -1], [-2.3, 2], [-4.6, -1]]) ctx.lineTo(px, py);
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = SHELL_IVORY;
    ctx.fill();
  });
  return { image, w: w / unit, h: h / unit };
}

// age は飛び出してからの tick
export function drawShellSpawn(ctx, sprite, { x, y, age = Infinity, clock = 0, scale = 0.74 }) {
  const pop = clamp(age / 12);
  const size = scale * (pop < 1 ? 0.4 + easeOut(pop) * 0.6 + Math.sin(pop * Math.PI) * 0.25 : 1);
  const hop = Math.abs(Math.sin(clock * 0.2 + x)) * 2;
  put(ctx, sprite.image, x, y - hop, sprite.w * size, sprite.h * size);
}

/* かけら星 */

const fallingStar = cached(() => paint(96, 96, (ctx) => {
  ctx.lineJoin = 'round';
  starShape(ctx, 0, 0, 40, 18);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 14;
  ctx.stroke();
  ctx.strokeStyle = STAR_PURPLE;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}));

const FALL = { x: 110, y: -270 };
const FALL_BOX = { w: 84, h: 134, headX: -18, headY: 45 };

const comet = cached(() => paint(FALL_BOX.w * 2, FALL_BOX.h * 2, (ctx) => {
  ctx.scale(2, 2);
  ctx.translate(FALL_BOX.headX, FALL_BOX.headY);
  const turn = Math.atan2(FALL.y, FALL.x);
  ctx.save();
  ctx.rotate(turn);
  const gradient = ctx.createLinearGradient(105, 0, 0, 0);
  gradient.addColorStop(0, withAlpha(STAR_PURPLE, 0));
  gradient.addColorStop(0.65, withAlpha(STAR_PURPLE, 0.9));
  gradient.addColorStop(1, '#e6ccff');
  ctx.fillStyle = gradient;
  for (const [long, half, side] of [[105, 10, 0], [62, 3, -13], [76, 2.5, 14]]) {
    ctx.beginPath();
    ctx.moveTo(long, side);
    ctx.lineTo(0, side * 0.4 - half);
    ctx.lineTo(0, side * 0.4 + half);
    ctx.fill();
  }
  ctx.restore();
  ctx.globalAlpha = 0.8;
  ctx.drawImage(starHalo(), -24, -24, 48, 48);
  ctx.globalAlpha = 1;
  ctx.drawImage(fallingStar(), -18, -18, 36, 36);
}));

const groundStar = cached(() => paint(256, 256, (ctx) => {
  ctx.lineJoin = 'round';
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, 124);
  gradient.addColorStop(0, withAlpha('#d9b3ff', 0.85));
  gradient.addColorStop(1, withAlpha(STAR_PURPLE, 0));
  disc(ctx, 0, 0, 124, gradient);
  starShape(ctx, 0, 0, 116, 50);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 22;
  ctx.stroke();
  ctx.strokeStyle = '#b877ff';
  ctx.lineWidth = 13;
  ctx.stroke();
  ctx.fillStyle = withAlpha('#c99cff', 0.45);
  ctx.fill();
  starShape(ctx, 0, 0, 62, 27);
  ctx.fillStyle = '#ffffff';
  ctx.fill();
}));

// 着弾点の目印。外側の半径を MARK_UNIT として描く
const MARK_UNIT = 60;
const landingMark = cached(() => paint(MARK_UNIT * 2 + 8, MARK_UNIT * 2 + 8, (ctx) => {
  starShape(ctx, 0, 0, MARK_UNIT, MARK_UNIT * 0.445);
  ctx.strokeStyle = '#b877ff';
  ctx.lineWidth = 4.5;
  ctx.stroke();
}));

// x, y は着弾点。age は予約してからの tick、r は当たりの半径
export function drawStar(ctx, { x, y, age, r = 45 }) {
  if (!(age >= 0 && age < STAR_TICKS)) return;
  const hit = age - STAR_IMPACT_TICK;
  if (hit < 0) {
    const t = age / STAR_IMPACT_TICK;
    const size = (r * (1.2 - t * 0.5) * (MARK_UNIT * 2 + 8)) / MARK_UNIT;
    put(ctx, landingMark(), x, y, size, size * 0.55, 0.35 + t * 0.5);
    const far = 1 - t ** 1.6;
    put(ctx, comet(), x + far * FALL.x - FALL_BOX.headX, y - 6 + far * FALL.y - FALL_BOX.headY, FALL_BOX.w, FALL_BOX.h);
    return;
  }
  const t = hit / (STAR_TICKS - STAR_IMPACT_TICK);
  const fade = clamp((1 - t) * 1.8);
  const grow = easeOut(clamp(hit / 6));
  const size = r * 2.3 * (0.35 + grow * 0.65);
  put(ctx, groundStar(), x, y, size, size * 0.6, fade);
  if (hit < 10) {
    const flash = 1 - hit / 10;
    put(ctx, starHalo(), x, y - 8, r * 2.4, r * 2.4, flash);
    put(ctx, fallingStar(), x, y - 8, 36 + hit * 4, 36 + hit * 4, flash, hit * 0.2);
  }
  for (let i = 0; i < 5; i += 1) {
    const angle = (i / 5) * TAU - 1.2;
    const far = r * (0.4 + easeOut(clamp(hit / 22)) * 0.9);
    const up = Math.sin(Math.PI * clamp(hit / 22)) * (16 + (i % 2) * 14);
    put(ctx, fallingStar(), x + Math.cos(angle) * far, y + Math.sin(angle) * far * 0.6 - up, 15, 15, clamp(1 - hit / 24), hit * 0.25 + i);
  }
}

/* はね玉 */

// 玉の半径を HANE_UNIT として描く。右が進む向き
const HANE_UNIT = 36;
const HANE_BOX = { w: 6, h: 3.2, center: -1.4 };
const haneBall = cached(() => paint(HANE_UNIT * HANE_BOX.w, HANE_UNIT * HANE_BOX.h, (ctx) => {
  ctx.translate(-HANE_BOX.center * HANE_UNIT, 0);
  ctx.lineJoin = 'round';
  const gradient = ctx.createLinearGradient(-HANE_UNIT * 4.4, 0, 0, 0);
  gradient.addColorStop(0, withAlpha(HANE_GREEN, 0));
  gradient.addColorStop(1, withAlpha(HANE_GREEN, 0.9));
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.moveTo(-HANE_UNIT * 4.4, 0);
  ctx.lineTo(0, -HANE_UNIT * 0.8);
  ctx.lineTo(0, HANE_UNIT * 0.8);
  ctx.fill();
  ctx.globalAlpha = 0.7;
  ctx.drawImage(haneHalo(), -HANE_UNIT * 1.6, -HANE_UNIT * 1.6, HANE_UNIT * 3.2, HANE_UNIT * 3.2);
  ctx.globalAlpha = 1;
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * TAU;
    const radius = i % 2 ? HANE_UNIT - 2 : HANE_UNIT * 1.45;
    ctx.lineTo(Math.cos(angle) * radius, Math.sin(angle) * radius);
  }
  ctx.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.fillStyle = '#a8ffc4';
  ctx.fill();
  disc(ctx, 0, 0, 40, INK);
  disc(ctx, 0, 0, 35, HANE_GREEN);
  disc(ctx, -3, -3, 25, '#0f7a45');
  disc(ctx, -12, -13, 9, '#eafff1');
}));

// r は当たりの半径
export function drawHaneBall(ctx, { x, y, r, vx, vy }) {
  const turn = Math.atan2(vy, vx);
  put(ctx, haneBall(), x + Math.cos(turn) * HANE_BOX.center * r, y + Math.sin(turn) * HANE_BOX.center * r, HANE_BOX.w * r, HANE_BOX.h * r, 1, turn);
}

// nx, ny は跳ね返った面から外へ向く向き（発射は進む向き）
export function drawHaneSpark(ctx, { x, y, age, nx = 0, ny = -1 }) {
  if (!(age >= 0 && age < HANE_SPARK_TICKS)) return;
  const t = age / HANE_SPARK_TICKS;
  const base = Math.atan2(ny, nx);
  ctx.save();
  ctx.lineCap = 'round';
  ctx.globalAlpha = 1 - t * t;
  ctx.beginPath();
  for (let i = 0; i < 5; i += 1) {
    const angle = base + (i - 2) * 0.6;
    const from = 6 + easeOut(t) * 18;
    const to = from + (i % 2 ? 6 : 13) * (1 - t);
    ctx.moveTo(x + Math.cos(angle) * from, y + Math.sin(angle) * from);
    ctx.lineTo(x + Math.cos(angle) * to, y + Math.sin(angle) * to);
  }
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5.5;
  ctx.stroke();
  ctx.strokeStyle = '#c8ffd8';
  ctx.lineWidth = 2.8;
  ctx.stroke();
  put(ctx, haneHalo(), x, y, 24, 24, 1 - t);
  ctx.restore();
}

// 絵を作るのに時間がかかるので、挑戦の前に全部作っておく
export function prepareSkills2(stage) {
  for (const make of [rageHalo, starHalo, haneHalo, ...veinImages, flameTongue, pieces[stage], fallingStar, comet, landingMark, groundStar, haneBall]) make();
}

/* 結果の画面の見本（skill-sample.js の SAMPLES に足す。draw の 5 番目に art が要る） */

const spawns = new WeakMap();
export const spawnOf = (art) => spawns.get(art) ?? spawns.set(art, createShellSpawnSprite(art)).get(art);

function sampleBall(ctx, look, x, y, r) {
  const k = r / 80;
  for (const image of [look.spikes, look.body]) ctx.drawImage(image, x - (image.width * k) / 2, y - (image.height * k) / 2, image.width * k, image.height * k);
}

function bounce(v, low, high) {
  const span = high - low;
  const at = fract((v - low) / (span * 2)) * 2;
  return at < 1 ? [low + at * span, 1] : [high - (at - 1) * span, -1];
}

export const SKILL2_SAMPLES = {
  rage: {
    loop: 90,
    still: 70,
    foes: [],
    draw(ctx, age, base, look) {
      const bites = Math.min(3, 1 + Math.floor(age / 22));
      const pulse = age < 66 ? age % 22 : age - 44;
      const r = 9 + bites * 3.5;
      sampleBall(ctx, look, 54, 54, r * rageBallScale(pulse));
      drawRage(ctx, { x: 54, y: 54, r, ratio: bites / 3, pulse, clock: age });
    },
  },
  shell: {
    loop: 64,
    still: 30,
    foes: [],
    draw(ctx, age, base, look, art) {
      const since = age - 12;
      placeAt(ctx, base, 54, 44);
      drawMonster(ctx, art, 'boss', { scale: 0.8, hit: since >= 0 && since < 4, squash: since < 0 && age % 6 < 3 ? 0.06 : 0 });
      placeAt(ctx, base, 0, 0);
      if (since < 0) return;
      for (let i = 0; i < 4; i += 1) {
        const out = easeOut(clamp(since / 18));
        drawShellSpawn(ctx, spawnOf(art), { x: 54 + [-36, -16, 18, 37][i] * out, y: 48 + [20, 32, 32, 18][i] * out, age: since, clock: age, scale: 0.7 });
      }
      drawShellBreak(ctx, { x: 54, y: 42, r: 22, age: since, stage: art.stage ?? 0 });
    },
  },
  star: {
    loop: 62,
    still: 30,
    foes: [{ x: 54, y: 68 }],
    draw: (ctx, age) => drawStar(ctx, { x: 54, y: 72, age, r: 34 }),
  },
  hane: {
    loop: 96,
    still: 30,
    foes: [{ x: 54, y: 48 }],
    draw(ctx, age) {
      // 1 周で左右 2 往復・上下 3 往復するので、切れ目なく繰り返せる
      const speedX = (80 * 4) / 96;
      const speedY = (68 * 6) / 96;
      const at = (tick) => [bounce(14 + tick * speedX, 14, 94), bounce(14 + tick * speedY, 14, 82)];
      const [[x, dx], [y, dy]] = at(age);
      drawHaneBall(ctx, { x, y, r: 8, vx: speedX * dx, vy: speedY * dy });
      for (let back = 0; back < HANE_SPARK_TICKS; back += 1) {
        const then = (age - back + 96) % 96;
        const [[px, qx], [py, qy]] = at(then);
        const [[, ox], [, oy]] = at(then - 1);
        if (qx !== ox || qy !== oy) drawHaneSpark(ctx, { x: px, y: py, age: back, nx: qx !== ox ? qx : 0, ny: qy !== oy ? qy : 0 });
      }
    },
  },
};
