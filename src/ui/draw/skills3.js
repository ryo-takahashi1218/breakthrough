import { WRAPS_FULL } from '../../sim/skills.js';
import { GOLD, GOLD_DEEP, INK, withAlpha } from '../palette.js';
import { placeAt } from './base.js';
import { drawMonster } from './monsters.js';
import { TAU, cached, clamp, disc, easeOut, fract, halo, paint, put } from './paint-kit.js';

export const BIND_TICKS = 28;
export const LIFE_ORB_TICKS = 18;
export const BOULDER_TICKS = 32;
export const FREEZE_TICKS = 44;
export const ICE_SHARD_TICKS = 22;
export const FIRE_JUMP_TICKS = 14;
export const FIRE_BLAST_TICKS = 24;
export const BOOM_TICKS = 40;
export const REVIVE_TICKS = 56;
export const VORTEX_TICKS = 60;

const STEEL = '#cfdcf2';
const STEEL_DARK = '#5a6a8c';
const TEAL = '#23e0c4';
const MINT = '#a8ffd6';
const ROCK = '#a5835f';
const ROCK_LIGHT = '#d9b98c';
const ICE = '#a9ecff';
const FIRE = '#ff7a1a';

function outlined(ctx, color, width, edge = 5) {
  ctx.strokeStyle = INK;
  ctx.lineWidth = width + edge;
  ctx.stroke();
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

const mintHalo = halo(MINT);
const fireHalo = halo(FIRE);
const goldHalo = halo(GOLD);

/* 巻きつく鎖 */

// 体の手前を通る半周の鎖。横幅の半分を 60 として描く
const chainBand = cached(() => paint(140, 60, (ctx) => {
  ctx.translate(0, -14);
  for (let i = 0; i <= 8; i += 1) {
    const angle = Math.PI * (0.04 + (0.92 * i) / 8);
    const x = Math.cos(angle) * 60;
    const y = Math.sin(angle) * 24;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.atan2(Math.cos(angle) * 24, -Math.sin(angle) * 60));
    ctx.beginPath();
    if (i % 2) ctx.ellipse(0, 0, 9, 2.5, 0, 0, TAU);
    else ctx.ellipse(0, 0, 9, 5.5, 0, 0, TAU);
    outlined(ctx, i % 2 ? STEEL_DARK : STEEL, 3, 4);
    ctx.restore();
  }
}));

const chainLink = cached(() => paint(32, 24, (ctx) => {
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 5.5, 0, 0, TAU);
  outlined(ctx, STEEL, 3.5, 4);
}));

export function drawWraps(ctx, { x, y, r, wraps, clock = 0 }) {
  const shown = Math.min(wraps, WRAPS_FULL);
  for (let i = 0; i < shown; i += 1) {
    const wide = r * 2.5 * (1 - Math.abs(i - 1.5) * 0.08);
    put(ctx, chainBand(), x, y + r * (0.75 - i * 0.42) + Math.sin(clock * 0.3 + i) * 0.6, wide, wide * 0.43);
  }
}

export function drawBind(ctx, { x, y, r, age, points = [] }) {
  if (!(age >= 0 && age < BIND_TICKS)) return;
  const t = age / BIND_TICKS;
  const fade = clamp((1 - t) * 2);
  ctx.globalAlpha = fade;
  ctx.lineCap = 'round';
  for (const point of points) {
    const far = easeOut(clamp(age / 7));
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + (point.x - x) * far, y + (point.y - y) * far);
    outlined(ctx, STEEL, 3.5 * (1 - t) + 1, 4);
  }
  if (t < 0.6) {
    ctx.globalAlpha = 1 - t / 0.6;
    ctx.beginPath();
    ctx.arc(x, y, r * (1 + easeOut(t / 0.6) * 0.9), 0, TAU);
    outlined(ctx, '#ffffff', 5 * (1 - t), 6);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * TAU + (i % 3) * 0.2;
    const far = r * (0.8 + easeOut(t) * (1.5 + (i % 3) * 0.5));
    put(ctx, chainLink(), x + Math.cos(angle) * far, y + Math.sin(angle) * far + t * t * 26, 24, 18, fade, angle + age * 0.35);
  }
}

/* うずまき */

const spiral = cached(() => paint(256, 256, (ctx) => {
  const gradient = ctx.createRadialGradient(0, 0, 20, 0, 0, 124);
  gradient.addColorStop(0, withAlpha('#06343c', 0.75));
  gradient.addColorStop(0.7, withAlpha(TEAL, 0.16));
  gradient.addColorStop(1, withAlpha(TEAL, 0));
  disc(ctx, 0, 0, 124, gradient);
  ctx.lineCap = 'round';
  for (let arm = 0; arm < 4; arm += 1) {
    for (const [color, width, alpha] of [[INK, 11, 0.5], [TEAL, 6, 0.9], ['#d8fff6', 2, 0.9]]) {
      ctx.beginPath();
      for (let i = 0; i <= 24; i += 1) {
        const far = 18 + (i / 24) * 100;
        const angle = (arm * TAU) / 4 + (i / 24) * 2.6;
        ctx.lineTo(Math.cos(angle) * far, Math.sin(angle) * far);
      }
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke();
    }
  }
}));

export function drawVortex(ctx, { x, y, r, age, ticks = VORTEX_TICKS }) {
  if (!(age >= 0 && age < ticks)) return;
  const alpha = Math.min(1, age / 8, (ticks - age) / 12) * 0.45;
  const size = r * 2 * (0.7 + 0.3 * easeOut(clamp(age / 12)));
  put(ctx, spiral(), x, y, size, size, alpha, age * 0.12);
}

/* 命の玉 */

const orbImage = cached(() => paint(64, 64, (ctx) => {
  ctx.drawImage(mintHalo(), -32, -32, 64, 64);
  disc(ctx, 0, 0, 17, INK);
  disc(ctx, 0, 0, 14, '#1fae7c');
  ctx.beginPath();
  ctx.moveTo(0, 9);
  ctx.bezierCurveTo(-13, 0, -8, -10, 0, -4);
  ctx.bezierCurveTo(8, -10, 13, 0, 0, 9);
  ctx.fillStyle = '#f2fff9';
  ctx.fill();
}));

const ORB_RING = 27;

export function drawOrbs(ctx, { x, y, count, clock = 0 }) {
  for (let i = 0; i < count; i += 1) {
    const angle = clock * 0.05 + (i * TAU) / count;
    put(ctx, orbImage(), x + Math.cos(angle) * ORB_RING, y + Math.sin(angle) * ORB_RING * 0.8, 26, 26);
  }
}

export function drawLifeOrb(ctx, { from, to, age }) {
  if (!(age >= 0 && age < LIFE_ORB_TICKS)) return;
  const t = age / LIFE_ORB_TICKS;
  ctx.globalAlpha = 1 - t;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(from.x, from.y);
  ctx.lineTo(to.x, to.y);
  outlined(ctx, MINT, 6 * (1 - t) + 1, 5);
  ctx.beginPath();
  ctx.arc(from.x, from.y, 20 + easeOut(t) * 26, 0, TAU);
  outlined(ctx, MINT, 5 * (1 - t) + 1, 4);
  ctx.globalAlpha = 1;
  put(ctx, mintHalo(), to.x, to.y, 60, 60, 1 - t);
}

/* 転がる大岩 */

const ROCK_UNIT = 48;
const rockImage = cached(() => paint(ROCK_UNIT * 2 + 16, ROCK_UNIT * 2 + 16, (ctx) => {
  ctx.lineJoin = 'round';
  ctx.beginPath();
  [1, 0.9, 1.02, 0.88, 1, 0.92, 1.03, 0.9, 0.98].forEach((k, i) => {
    const angle = (i / 9) * TAU;
    ctx.lineTo(Math.cos(angle) * ROCK_UNIT * k, Math.sin(angle) * ROCK_UNIT * k);
  });
  ctx.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 9;
  ctx.stroke();
  ctx.fillStyle = ROCK;
  ctx.fill();
  ctx.clip();
  disc(ctx, -14, -16, 34, withAlpha(ROCK_LIGHT, 0.65));
  ctx.beginPath();
  for (const line of [[-40, 6, -14, 14, -4, 40], [-14, 14, 12, -4, 8, -30], [12, -4, 42, 8]]) {
    ctx.moveTo(line[0], line[1]);
    for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i], line[i + 1]);
  }
  ctx.strokeStyle = '#4a3524';
  ctx.lineWidth = 5;
  ctx.stroke();
}));

export function drawBoulder(ctx, { x, y, r, turn = 0 }) {
  const size = (r * (ROCK_UNIT * 2 + 16)) / ROCK_UNIT;
  put(ctx, rockImage(), x, y, size, size, 1, turn);
}

export function drawBoulderBreak(ctx, { x, y, r, age }) {
  if (!(age >= 0 && age < BOULDER_TICKS)) return;
  const t = age / BOULDER_TICKS;
  if (age < 12) {
    ctx.globalAlpha = 1 - age / 12;
    ctx.beginPath();
    ctx.arc(x, y, r * (1 + easeOut(age / 12) * 1.3), 0, TAU);
    outlined(ctx, ROCK_LIGHT, 7 * (1 - age / 12) + 1, 6);
    ctx.globalAlpha = 1;
  }
  for (let i = 0; i < 9; i += 1) {
    const angle = (i / 9) * TAU + 0.3;
    const far = r * (0.4 + easeOut(t) * (1.4 + (i % 3) * 0.5));
    const size = r * (0.55 + (i % 3) * 0.22);
    put(ctx, rockImage(), x + Math.cos(angle) * far, y + Math.sin(angle) * far - Math.sin(Math.PI * t) * r * 0.8, size, size,
      clamp((1 - t) * 2.5), age * 0.2 + i);
  }
}

/* 凍る輪 */

const frost = cached(() => paint(256, 256, (ctx) => {
  const gradient = ctx.createRadialGradient(0, 0, 30, 0, 0, 122);
  gradient.addColorStop(0, withAlpha(ICE, 0.1));
  gradient.addColorStop(0.85, withAlpha(ICE, 0.4));
  gradient.addColorStop(1, withAlpha('#ffffff', 0));
  disc(ctx, 0, 0, 122, gradient);
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 12; i += 1) {
    const angle = (i / 12) * TAU;
    const at = (far, side = 0) => [Math.cos(angle + side) * far, Math.sin(angle + side) * far];
    ctx.moveTo(...at(34));
    ctx.lineTo(...at(i % 2 ? 100 : 118));
    for (const far of [62, 84]) {
      ctx.moveTo(...at(far + 18, 0.16));
      ctx.lineTo(...at(far));
      ctx.lineTo(...at(far + 18, -0.16));
    }
  }
  outlined(ctx, '#f0fcff', 3, 4);
}));

export function drawFreeze(ctx, { x, y, r, age }) {
  if (!(age >= 0 && age < FREEZE_TICKS)) return;
  const size = r * 2.1 * (0.3 + 0.7 * easeOut(clamp(age / 14)));
  put(ctx, frost(), x, y, size, size, clamp((1 - age / FREEZE_TICKS) * 1.6) * 0.55);
}

const iceBlock = cached(() => paint(80, 80, (ctx) => {
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (const [px, py] of [[-22, -26], [6, -34], [27, -20], [32, 10], [18, 31], [-16, 33], [-32, 12], [-30, -12]]) ctx.lineTo(px, py);
  ctx.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 7;
  ctx.stroke();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  ctx.fillStyle = withAlpha(ICE, 0.5);
  ctx.fill();
  ctx.strokeStyle = '#f0fcff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-19, 6);
  ctx.lineTo(-8, -20);
  ctx.moveTo(-6, 8);
  ctx.lineTo(1, -8);
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.stroke();
}));

export function drawIce(ctx, x, y, size) {
  put(ctx, iceBlock(), x, y, size, size);
}

const icicle = cached(() => paint(40, 20, (ctx) => {
  ctx.beginPath();
  ctx.moveTo(17, 0);
  ctx.lineTo(-8, 6);
  ctx.lineTo(-15, 0);
  ctx.lineTo(-8, -6);
  ctx.closePath();
  ctx.strokeStyle = INK;
  ctx.lineWidth = 5;
  ctx.stroke();
  ctx.fillStyle = '#dff8ff';
  ctx.fill();
}));

export function drawIceShard(ctx, { x, y, r, age }) {
  if (!(age >= 0 && age < ICE_SHARD_TICKS)) return;
  const t = age / ICE_SHARD_TICKS;
  for (let i = 0; i < 8; i += 1) {
    const angle = (i / 8) * TAU + 0.2;
    const far = r * (0.2 + easeOut(t) * (0.9 + (i % 2) * 0.25));
    put(ctx, icicle(), x + Math.cos(angle) * far, y + Math.sin(angle) * far, r * 0.7, r * 0.35, clamp((1 - t) * 2), angle);
  }
}

/* 燃えうつり */

const flame = cached(() => paint(56, 76, (ctx) => {
  ctx.lineJoin = 'round';
  const tongue = (k) => {
    ctx.beginPath();
    ctx.moveTo(2 * k, -32 * k);
    ctx.bezierCurveTo(6 * k, -14 * k, 22 * k, -6 * k, 19 * k, 12 * k);
    ctx.bezierCurveTo(16 * k, 32 * k, -16 * k, 32 * k, -19 * k, 12 * k);
    ctx.bezierCurveTo(-21 * k, -2 * k, -11 * k, -4 * k, -11 * k, -16 * k);
    ctx.bezierCurveTo(-3 * k, -11 * k, -4 * k, -22 * k, 2 * k, -32 * k);
    ctx.closePath();
  };
  tongue(1);
  ctx.strokeStyle = INK;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.fillStyle = FIRE;
  ctx.fill();
  ctx.translate(0, 8);
  tongue(0.6);
  ctx.fillStyle = '#ffe07a';
  ctx.fill();
}));

// heat は重なった火の割合。足元を支点に伸び縮みする
export function drawFlame(ctx, x, y, size, clock, heat = 0) {
  const beat = 1 + Math.sin(clock * 0.5 + x) * 0.14;
  const tall = size * (1 + heat * 1.2) * beat;
  put(ctx, flame(), x, y - tall * 0.35, size * 0.74, tall);
}

export function drawFireJump(ctx, { from, to, age }) {
  if (!(age >= 0 && age < FIRE_JUMP_TICKS)) return;
  for (let i = 0; i < 3; i += 1) {
    const t = clamp(age / FIRE_JUMP_TICKS - i * 0.12);
    const size = 24 - i * 5;
    put(ctx, i ? fireHalo() : flame(), from.x + (to.x - from.x) * t, from.y + (to.y - from.y) * t - Math.sin(Math.PI * t) * 22, size, size * (i ? 1 : 1.35));
  }
}

const fireRing = cached(() => paint(160, 160, (ctx) => {
  ctx.drawImage(fireHalo(), -78, -78, 156, 156);
  for (let i = 0; i < 8; i += 1) {
    ctx.save();
    ctx.rotate((i / 8) * TAU);
    ctx.drawImage(flame(), -17, -74, 34, 46);
    ctx.restore();
  }
}));

export function drawFireBlast(ctx, { x, y, r, age }) {
  if (!(age >= 0 && age < FIRE_BLAST_TICKS)) return;
  const t = age / FIRE_BLAST_TICKS;
  const size = r * 2.3 * (0.35 + easeOut(t) * 0.65);
  put(ctx, fireRing(), x, y, size, size, clamp((1 - t) * 1.7), age * 0.04);
}

/* 画面中への一撃と、もう一度立つ */

export function drawBoom(ctx, { x, y, r, age }) {
  if (!(age >= 0 && age < BOOM_TICKS)) return;
  const t = age / BOOM_TICKS;
  const thick = r * 0.007;
  for (const [late, color] of [[0, GOLD], [0.16, '#ff5a3a'], [0.3, GOLD_DEEP]]) {
    const at = clamp((t - late) / (1 - late));
    if (at <= 0) continue;
    ctx.globalAlpha = (1 - at) * 0.9;
    ctx.beginPath();
    ctx.arc(x, y, r * easeOut(at), 0, TAU);
    outlined(ctx, color, thick * 2 * (1 - at) + 2, thick);
  }
  ctx.globalAlpha = 1;
  put(ctx, goldHalo(), x, y, r * 0.8 * (0.4 + t), r * 0.8 * (0.4 + t), (1 - t) * 0.8);
}

const pillar = cached(() => paint(96, 256, (ctx) => {
  const gradient = ctx.createLinearGradient(-48, 0, 48, 0);
  gradient.addColorStop(0, withAlpha(GOLD, 0));
  gradient.addColorStop(0.5, withAlpha('#fff6d0', 0.95));
  gradient.addColorStop(1, withAlpha(GOLD, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(-48, -128, 96, 256);
  ctx.globalCompositeOperation = 'destination-in';
  const tall = ctx.createLinearGradient(0, -128, 0, 128);
  tall.addColorStop(0, 'rgba(0,0,0,0)');
  tall.addColorStop(0.5, 'rgba(0,0,0,1)');
  tall.addColorStop(0.85, 'rgba(0,0,0,1)');
  tall.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = tall;
  ctx.fillRect(-48, -128, 96, 256);
}));

export function drawRevive(ctx, { x, y, age }) {
  if (!(age >= 0 && age < REVIVE_TICKS)) return;
  const t = age / REVIVE_TICKS;
  const open = easeOut(clamp(age / 10));
  put(ctx, pillar(), x, y - 90, 90 * open, 230, clamp((1 - t) * 1.6));
  for (const late of [0, 0.2]) {
    const at = clamp((t - late) / (1 - late));
    ctx.globalAlpha = (1 - at) * (at > 0 ? 1 : 0);
    ctx.beginPath();
    ctx.ellipse(x, y + 8, 14 + at * 70, 7 + at * 32, 0, 0, TAU);
    outlined(ctx, GOLD, 5 * (1 - at) + 1, 4);
  }
  ctx.globalAlpha = 1;
  for (let i = 0; i < 10; i += 1) {
    const up = fract(age / 30 + i * 0.618);
    put(ctx, goldHalo(), x + Math.sin(i * 2.4) * 30, y + 14 - up * 110, 12, 12, (1 - up) * (1 - t));
  }
}

// 絵を作るのに時間がかかるので、挑戦の前に全部作っておく
export function prepareSkills3() {
  for (const make of [mintHalo, fireHalo, goldHalo, chainBand, chainLink, spiral, orbImage, rockImage, frost, iceBlock, icicle, flame, fireRing, pillar]) make();
}

/* 結果の画面の見本 */

const foe = (ctx, base, art, x, y, kind = 'monster', scale = 1) => {
  placeAt(ctx, base, x, y);
  drawMonster(ctx, art, kind, { scale });
  placeAt(ctx, base, 0, 0);
  ctx.globalAlpha = 1;
};

export const SKILL3_SAMPLES = {
  bind: {
    loop: 90,
    still: 50,
    foes: [],
    draw(ctx, age, base, look, art) {
      foe(ctx, base, art, 54, 46, 'boss', 0.8);
      if (age < 60) drawWraps(ctx, { x: 54, y: 46, r: 21, wraps: Math.min(4, Math.floor(age / 12)), clock: age });
      drawBind(ctx, { x: 54, y: 46, r: 21, age: age - 60 });
    },
  },
  vortex: {
    loop: 60,
    still: 24,
    foes: [],
    draw(ctx, age, base, look, art) {
      drawVortex(ctx, { x: 54, y: 48, r: 48, age });
      [0.4, 2.3, 4.1, 5.4].forEach((angle) => {
        const far = 44 - easeOut(age / 60) * 24;
        foe(ctx, base, art, 54 + Math.cos(angle) * far, 48 + Math.sin(angle) * far);
      });
    },
  },
  lifeOrb: {
    loop: 80,
    still: 30,
    foes: [{ x: 88, y: 30 }],
    draw(ctx, age) {
      disc(ctx, 46, 54, 8, '#f6faff');
      drawOrbs(ctx, { x: 46, y: 54, count: age < 50 ? 3 : 2, clock: age });
      drawLifeOrb(ctx, { from: { x: 46, y: 54 }, to: { x: 88, y: 30 }, age: age - 50 });
    },
  },
  boulder: {
    loop: 80,
    still: 26,
    foes: [{ x: 38, y: 50 }, { x: 70, y: 34 }],
    draw(ctx, age) {
      const y = 86 - age * 1.3;
      if (age < 48) drawBoulder(ctx, { x: 54, y, r: 17, turn: age * 0.09 });
      else drawBoulderBreak(ctx, { x: 54, y: 86 - 48 * 1.3, r: 17, age: age - 48 });
    },
  },
  freeze: {
    loop: 80,
    still: 26,
    foes: [{ x: 26, y: 36 }, { x: 82, y: 40 }, { x: 50, y: 74 }],
    draw(ctx, age) {
      drawFreeze(ctx, { x: 54, y: 50, r: 44, age });
      if (age > 12) for (const [x, y] of [[26, 36], [82, 40], [50, 74]]) drawIce(ctx, x, y, 32);
    },
  },
  burn: {
    loop: 60,
    still: 34,
    foes: [{ x: 28, y: 60 }, { x: 78, y: 46 }],
    draw(ctx, age) {
      if (age < 30) drawFlame(ctx, 28, 58, 26, age);
      drawFireJump(ctx, { from: { x: 28, y: 54 }, to: { x: 78, y: 42 }, age: age - 26 });
      if (age >= 40) drawFlame(ctx, 78, 44, 26, age);
    },
  },
};
