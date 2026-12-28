import { INK } from '../palette.js';

const TURN = Math.PI * 2;

const poly = (ctx, points, r) => {
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i] * r, points[i + 1] * r);
  ctx.closePath();
};

const star = (ctx, r, points, inner, outer) => {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i += 1) {
    const at = (i / (points * 2)) * TURN - Math.PI / 2;
    const far = (i % 2 ? inner : outer) * r;
    ctx.lineTo(Math.cos(at) * far, Math.sin(at) * far);
  }
  ctx.closePath();
};

const disc = (ctx, x, y, size, r) => {
  ctx.beginPath();
  ctx.arc(x * r, y * r, size * r, 0, TURN);
  ctx.fill();
};

const crescent = (ctx, r) => {
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.56, -Math.PI * 0.6, Math.PI * 0.6);
  ctx.quadraticCurveTo(r * 0.3, 0, Math.cos(-Math.PI * 0.6) * r * 0.56, Math.sin(-Math.PI * 0.6) * r * 0.56);
  ctx.closePath();
};

const paths = (ctx, r, lines) => {
  ctx.beginPath();
  for (const line of lines) {
    ctx.moveTo(line[0] * r, line[1] * r);
    for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i] * r, line[i + 1] * r);
  }
  ctx.stroke();
};

// 紋は、先に塗りの色と線の太さを決めてから呼ぶ
const EMBLEMS = {
  star(ctx, r) { star(ctx, r, 5, 0.26, 0.62); ctx.stroke(); ctx.fill(); },
  frost(ctx, r) {
    ctx.lineWidth = r * 0.1;
    ctx.strokeStyle = ctx.fillStyle;
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate(TURN / 6);
      paths(ctx, r, [[-0.62, 0, 0.62, 0], [0.3, -0.18, 0.46, 0, 0.3, 0.18], [-0.3, -0.18, -0.46, 0, -0.3, 0.18]]);
    }
  },
  lava(ctx, r) {
    ctx.lineWidth = r * 0.13;
    ctx.strokeStyle = ctx.fillStyle;
    paths(ctx, r, [[-0.9, -0.2, -0.4, -0.05, -0.15, -0.4, 0.2, -0.1, 0.5, -0.35, 0.95, -0.2], [-0.15, -0.4, -0.25, -0.95], [0.2, -0.1, 0.1, 0.4, 0.45, 0.85], [-0.4, -0.05, -0.55, 0.6], [0.1, 0.4, -0.3, 0.9]]);
  },
  bolt(ctx, r) { poly(ctx, [0.2, -0.72, -0.42, 0.1, -0.04, 0.1, -0.2, 0.72, 0.42, -0.14, 0.04, -0.14], r); ctx.stroke(); ctx.fill(); },
  crown(ctx, r) { poly(ctx, [-0.56, 0.36, -0.62, -0.36, -0.28, -0.02, 0, -0.54, 0.28, -0.02, 0.62, -0.36, 0.56, 0.36], r); ctx.stroke(); ctx.fill(); },
  bubbles(ctx, r) { for (const [x, y, size] of [[-0.3, -0.2, 0.28], [0.34, -0.34, 0.17], [0.26, 0.28, 0.24], [-0.24, 0.46, 0.14], [0.02, -0.66, 0.1]]) disc(ctx, x, y, size, r); },
  moon(ctx, r) { crescent(ctx, r); ctx.stroke(); ctx.fill(); },
  flower(ctx, r) {
    for (let i = 0; i < 5; i += 1) {
      const at = (i / 5) * TURN - Math.PI / 2;
      disc(ctx, Math.cos(at) * 0.36, Math.sin(at) * 0.36, 0.25, r);
    }
    ctx.fillStyle = '#ffd24a';
    disc(ctx, 0, 0, 0.2, r);
  },
  eye(ctx, r) {
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.68, r * 0.4, 0, 0, TURN);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = '#c0205a';
    disc(ctx, 0, 0, 0.32, r);
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 0.1, r * 0.3, 0, 0, TURN);
    ctx.fill();
  },
  gear(ctx, r) {
    star(ctx, r, 8, 0.44, 0.66);
    ctx.stroke();
    ctx.fill();
    ctx.fillStyle = INK;
    disc(ctx, 0, 0, 0.2, r);
  },
  sun(ctx, r) {
    star(ctx, r, 12, 0.42, 0.72);
    ctx.fill();
    ctx.fillStyle = '#ff7a1c';
    disc(ctx, 0, 0, 0.34, r);
  },
  prism(ctx, r) {
    for (let i = 0; i < 6; i += 1) {
      ctx.fillStyle = `hsl(${i * 60} 100% 66%)`;
      poly(ctx, [0, 0, Math.cos((i / 6) * TURN) * 0.68, Math.sin((i / 6) * TURN) * 0.68, Math.cos(((i + 1) / 6) * TURN) * 0.68, Math.sin(((i + 1) / 6) * TURN) * 0.68], r);
      ctx.fill();
    }
    ctx.fillStyle = '#ffffff';
    disc(ctx, 0, 0, 0.2, r);
  },
};

// 転生するたびに変わる鉄球の姿。data.js の BALL_NAMES の順。spikes はとげの数、tip はとげの先の長さ、half はとげの太さ。
// swirl は、回転が最高速のときの円盤と光の帯の色（無い「虹」は虹色）
export const BALL_FORMS = [
  { dark: '#1a1450', mid: '#6a5ae0', light: '#e0dcff', glow: '#8f7bff', emblem: 'star', swirl: ['#7a5aff', '#ffd23c', '#c04aff', '#4a8aff'], ink: '#ffe27a', spikes: 5, tip: 1.42, half: 0.42 },
  { dark: '#0c3a5c', mid: '#5cb8e8', light: '#f0fcff', glow: '#7fe4ff', emblem: 'frost', swirl: ['#4fd8ff', '#e8fbff', '#2f7cff'], ink: '#ffffff', spikes: 12, tip: 1.42, half: 0.16 },
  { dark: '#240606', mid: '#6e1c14', light: '#ff9a5a', glow: '#ff5a20', emblem: 'lava', swirl: ['#ff5a20', '#ffb02e', '#ff2a3a'], ink: '#ffb02e', spikes: 7, tip: 1.32, half: 0.34 },
  { dark: '#14142e', mid: '#3c3c7a', light: '#fff2a0', glow: '#ffe23c', emblem: 'bolt', swirl: ['#ffe23c', '#4a5aff', '#fff27a', '#2fa8ff'], ink: '#ffe23c', spikes: 10, tip: 1.42, half: 0.2 },
  { dark: '#7a3a04', mid: '#f0a820', light: '#fff8d0', glow: '#ffc23c', emblem: 'crown', swirl: ['#ffc23c', '#fff4b0', '#ff8a2a'], ink: '#fff4b0', spikes: 8, tip: 1.36, half: 0.3 },
  { dark: '#0c2e10', mid: '#3a9a34', light: '#d4ff8a', glow: '#7dff4a', emblem: 'bubbles', swirl: ['#7dff4a', '#e0ff5a', '#1fd69a'], ink: '#c8ff6a', spikes: 9, tip: 1.28, half: 0.28 },
  { dark: '#2c3450', mid: '#a4b0d0', light: '#ffffff', glow: '#cfdcff', emblem: 'moon', swirl: ['#b8c8ff', '#fff0a8', '#6f8cff'], ink: '#fff6c8', spikes: 6, tip: 1.3, half: 0.4 },
  { dark: '#7a1c50', mid: '#f078b0', light: '#fff0f8', glow: '#ff8ac8', emblem: 'flower', swirl: ['#ff8ac8', '#fff0f8', '#ff5a8c'], ink: '#fff0f8', spikes: 10, tip: 1.24, half: 0.3 },
  { dark: '#08040e', mid: '#2e1a48', light: '#b07aff', glow: '#a04aff', emblem: 'eye', swirl: ['#a04aff', '#ff3ad0', '#4a2aff'], ink: '#f4e8ff', spikes: 11, tip: 1.42, half: 0.24 },
  { dark: '#3a2010', mid: '#a86c34', light: '#ffe0a0', glow: '#ffb060', emblem: 'gear', swirl: ['#ff9a3c', '#2fd6c8', '#ffc870', '#e06a2c'], ink: '#ffd890', spikes: 12, tip: 1.24, half: 0.24 },
  { dark: '#8a2404', mid: '#ff7a1c', light: '#fff4b0', glow: '#ff9a2c', emblem: 'sun', swirl: ['#ff9a2c', '#fff0a0', '#ff4a2a'], ink: '#fff0a0', spikes: 16, tip: 1.42, half: 0.18 },
  { dark: '#241c40', mid: '#8a86b8', light: '#ffffff', glow: '#ff9aee', emblem: 'prism', ink: '#ffffff', spikes: 12, tip: 1.42, half: 0.26, rainbow: true },
];

const GOLD = { dark: '#7a3a04', mid: '#f0a820', light: '#fff8d0' };
const WHITE = { dark: '#7a4ab0', mid: '#e0d0ff', light: '#ffffff' };
const SKY = { dark: '#0c4a7a', mid: '#3cc8ff', light: '#e0fbff' };
const CRIMSON = { dark: '#5c0418', mid: '#e8203c', light: '#ffb0a0' };
const ONYX = { dark: '#06060e', mid: '#2c2c44', light: '#8a8ab0' };
const JADE = { dark: '#04382c', mid: '#14b884', light: '#c0ffe0' };

// 一巡するごとに足す飾り。もとのとげの後ろに、長い刃を blades 枚足す。metal は刃と鎖の色、gem は刃の付け根の宝石、swirl は円盤に足す色。
// inner は手前に重ねる短い刃、rainbow は刃を 1 枚ずつ違う色にする
export const BALL_RANKS = [
  null,
  { metal: GOLD, blades: 6, tip: 1.78, wide: 0.3, gem: null, swirl: '#ffd76a' },
  { metal: WHITE, blades: 10, tip: 1.86, wide: 0.27, gem: '#ff5ad8', swirl: '#ff5ad8' },
  { metal: SKY, blades: 8, tip: 1.86, wide: 0.38, gem: '#ffe27a', swirl: '#3cc8ff' },
  { metal: CRIMSON, blades: 14, tip: 1.86, wide: 0.2, gem: '#ffd76a', swirl: '#e8203c' },
  { metal: ONYX, blades: 6, tip: 1.86, wide: 0.46, gem: '#7dff4a', swirl: '#4a4a80' },
  { metal: JADE, blades: 9, tip: 1.86, wide: 0.3, gem: '#ffffff', swirl: '#14b884', inner: { metal: GOLD, blades: 9, tip: 1.5, wide: 0.24, turn: 0.5 } },
  { metal: WHITE, blades: 12, tip: 1.86, wide: 0.3, gem: '#ffffff', swirl: '#ffffff', rainbow: true, inner: { metal: ONYX, blades: 12, tip: 1.48, wide: 0.2, turn: 0.5 } },
];
export const RANK_REACH = 1.86;

// とげより先に描く。刃は回る向きへ反る
export function paintBlades(ctx, { metal, blades, tip, wide, rainbow = false, inner = null, turn = 0 }, r) {
  ctx.lineJoin = 'round';
  for (let i = 0; i < blades; i += 1) {
    ctx.save();
    ctx.rotate(((i + 0.5 + turn) / blades) * TURN);
    const edge = (middle) => {
      ctx.beginPath();
      ctx.moveTo(r * 0.8, -r * wide);
      ctx.quadraticCurveTo(r * 1.35, -r * wide * 0.7, r * tip, r * 0.26);
      ctx.quadraticCurveTo(r * 1.25, r * middle, r * 0.8, r * middle);
      ctx.closePath();
    };
    edge(wide);
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fillStyle = rainbow ? `hsl(${Math.round((i / blades) * 360)} 95% 62%)` : metal.mid;
    ctx.fill();
    edge(0);
    ctx.fillStyle = metal.light;
    ctx.fill();
    ctx.restore();
  }
  if (inner) paintBlades(ctx, inner, r);
}

// とげの上に描く、球の縁の金具
export function paintRim(ctx, { metal, blades, gem }, r) {
  for (const [width, ink] of [[0.2, INK], [0.11, metal.mid]]) {
    ctx.lineWidth = r * width;
    ctx.strokeStyle = ink;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.04, 0, TURN);
    ctx.stroke();
  }
  if (!gem) return;
  ctx.lineWidth = r * 0.08;
  ctx.strokeStyle = INK;
  ctx.fillStyle = gem;
  for (let i = 0; i < blades; i += 1) {
    const at = ((i + 0.5) / blades) * TURN;
    ctx.beginPath();
    ctx.arc(Math.cos(at) * r * 1.1, Math.sin(at) * r * 1.1, r * 0.1, 0, TURN);
    ctx.stroke();
    ctx.fill();
  }
}

export function paintEmblem(ctx, form, r) {
  ctx.save();
  ctx.lineJoin = ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.12;
  ctx.fillStyle = form.ink;
  EMBLEMS[form.emblem](ctx, r);
  ctx.restore();
}
