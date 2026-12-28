import { HERO } from '../../sim/data.js';
import { createRng } from '../../sim/rng.js';
import { STAGE_SKIES, withAlpha } from '../palette.js';

const SCENERY_SEED = 20;
const SHAKE_MARGIN = 10;
// 縦のくり返しの長さ（論理 px）。飾りの間隔は、この約数にする
const PERIOD = 960;
const FAR_SPEED = 0.25;
const ROAD_HALF = 40;
const POST_GAP = 120;
const TAU = Math.PI * 2;

const THEMES = [
  { ground: '#1d4038', patch: '#3f7a5a', road: '#4b4560', tuft: '#6fae8c', post: '#8a7a6a', light: '#ffd9a0', deco: [['flower', 34]] },
  { ground: '#2c1d48', patch: '#5a3a80', road: '#53415f', tuft: '#8d74b8', post: '#776080', light: '#d9a8ff', deco: [['stump', 22]] },
  { ground: '#0f3436', patch: '#1f6660', road: '#34505a', tuft: '#4f9c8c', post: '#5d7678', light: '#8dffd8', deco: [['lamp', 14], ['reed', 24]] },
  { ground: '#3a2524', patch: '#6e4636', road: '#5c4a46', tuft: '#9c7a5a', post: '#7a6258', light: '#ffb070', deco: [['rock', 30]] },
  { ground: '#321a42', patch: '#64306a', road: '#5a3f54', tuft: '#9a6890', post: '#806070', light: '#ff9fd8', deco: [['pot', 10], ['shard', 30]] },
  { ground: '#132c1e', patch: '#2f5c30', road: '#43483a', tuft: '#86b85a', post: '#66704a', light: '#d0ff90', deco: [['needle', 46]] },
  { ground: '#2e111a', patch: '#66222a', road: '#4a2e36', tuft: '#8a4a48', post: '#6a5058', light: '#ff7a50', deco: [['ember', 26], ['rock', 12]], paved: true },
  { ground: '#141430', patch: '#34346a', road: '#363658', tuft: '#7880b0', post: '#8088b0', light: '#e8ecff', deco: [['star', 34], ['rock', 8]] },
  { ground: '#231d46', patch: '#4a3a86', road: '#5a5480', tuft: '#9c90d8', post: '#c9b56a', light: '#ffe38a', deco: [['tower', 14], ['banner', 10], ['star', 20]], paved: true },
  { ground: '#2c4672', patch: '#7f9fd0', road: '#5d74a4', tuft: '#a9c2ea', post: '#93a8d0', light: '#fff2c0', deco: [['cloud', 34]] },
  { ground: '#141a44', patch: '#3450a0', road: '#3a4478', tuft: '#6f8fe0', post: '#6a7ac0', light: '#a8e8ff', deco: [['crystal', 34]] },
  { ground: '#062a36', patch: '#0f6070', road: '#2a5560', tuft: '#3fa890', post: '#5a8078', light: '#8affea', deco: [['coral', 26], ['bubble', 30]] },
  { ground: '#2a1d12', patch: '#6a4a24', road: '#5a4630', tuft: '#8a6a3c', post: '#b08040', light: '#ffc060', deco: [['gear', 26]], paved: true },
  { ground: '#1e3a52', patch: '#6aa0c4', road: '#5a7c98', tuft: '#a8d4ec', post: '#8ab0c8', light: '#e8fbff', deco: [['ice', 26], ['snow', 26]] },
  { ground: '#421a3c', patch: '#8a3a70', road: '#6a4038', tuft: '#c870a8', post: '#d8a0b8', light: '#ffd0e8', deco: [['candy', 22], ['drop', 26]] },
  { ground: '#2a1010', patch: '#5a2418', road: '#544a48', tuft: '#8a4a30', post: '#a03828', light: '#ffb060', deco: [['torii', 18], ['leaf', 30]], paved: true },
  { ground: '#2e2a10', patch: '#8a7a30', road: '#6a6440', tuft: '#d0c060', post: '#c8b870', light: '#fff6b0', deco: [['lily', 26], ['star', 26]] },
];

const CRYSTALS = ['#6fd0ff', '#a08aff', '#ff8ae0'];
const CANDIES = ['#ff6f9f', '#ffd76a', '#7ae0c0'];

// 2 周目からの場所は、同じ景色の色相を周ごとにこの角度だけ回し、空に周ごとのものを浮かべる
const ROUND_TURNS = [140, 220, 300, 70, 180, 260, 30, 110, 330, 200, 90, 280];
const MOONS = [[paintMoon, 0.8, 0.2, 46], [paintMoon, 0.16, 0.34, 26], [paintMoon, 0.72, 0.42, 17]];
const PLANETS = [[paintPlanet, 0.8, 0.2, 38], [paintPlanet, 0.17, 0.36, 22], [paintPlanet, 0.7, 0.43, 14]];
const ECLIPSES = [[paintEclipse, 0.78, 0.21, 42], [paintEclipse, 0.17, 0.35, 23], [paintEclipse, 0.72, 0.43, 15]];
const ROUND_SKIES = [
  ...[1, 2, 3].map((n) => MOONS.slice(0, n)),
  ...[1, 2, 3].map((n) => PLANETS.slice(0, n)),
  ...[1, 2, 3].map((n) => ECLIPSES.slice(0, n)),
  [ECLIPSES[0], MOONS[1]],
  [ECLIPSES[0], PLANETS[1]],
  [ECLIPSES[0], PLANETS[1], MOONS[2]],
];

// 明るさを保ったまま色相を回す。色は #rrggbb か rgba(...) で渡る
function turnHue(color, degrees) {
  const hex = color[0] === '#';
  const [r, g, b, alpha = 1] = hex ? [1, 3, 5].map((at) => parseInt(color.slice(at, at + 2), 16)) : color.match(/[\d.]+/g).map(Number);
  const c = Math.cos((degrees * Math.PI) / 180);
  const s = Math.sin((degrees * Math.PI) / 180);
  const mixed = [
    r * (0.213 + c * 0.787 - s * 0.213) + g * (0.715 - c * 0.715 - s * 0.715) + b * (0.072 - c * 0.072 + s * 0.928),
    r * (0.213 - c * 0.213 + s * 0.143) + g * (0.715 + c * 0.285 + s * 0.14) + b * (0.072 - c * 0.072 - s * 0.283),
    r * (0.213 - c * 0.213 - s * 0.787) + g * (0.715 - c * 0.715 + s * 0.715) + b * (0.072 + c * 0.928 + s * 0.072),
  ].map((value) => Math.max(0, Math.min(255, Math.round(value))));
  return `rgba(${mixed.join(',')},${alpha})`;
}

// この ctx で使う単色とグラデーションの色を、すべて turn で回す
function tintContext(ctx, turn) {
  if (!turn) return ctx;
  const proto = Object.getPrototypeOf(ctx);
  for (const name of ['fillStyle', 'strokeStyle']) {
    const { get, set } = Object.getOwnPropertyDescriptor(proto, name);
    Object.defineProperty(ctx, name, {
      get() { return get.call(this); },
      set(value) { set.call(this, typeof value === 'string' ? turnHue(value, turn) : value); },
    });
  }
  for (const name of ['createLinearGradient', 'createRadialGradient']) {
    ctx[name] = (...at) => {
      const gradient = proto[name].apply(ctx, at);
      const add = gradient.addColorStop.bind(gradient);
      gradient.addColorStop = (stop, color) => add(stop, turnHue(color, turn));
      return gradient;
    };
  }
  return ctx;
}

function paintMoon(ctx, x, y, r, light) {
  glow(ctx, x, y, r * 2.4, light, 0.3);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(0.5);
  ctx.fillStyle = withAlpha(light, 0.62);
  ctx.beginPath();
  ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2);
  ctx.ellipse(0, 0, r * 0.45, r, 0, Math.PI / 2, -Math.PI / 2, true);
  ctx.fill();
  ctx.restore();
}

// 輪のある星
function paintPlanet(ctx, x, y, r, light) {
  glow(ctx, x, y, r * 2.2, light, 0.26);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(-0.35);
  ctx.fillStyle = withAlpha(light, 0.5);
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = withAlpha('#0a1030', 0.22);
  for (const at of [-0.4, 0.2]) ctx.fillRect(-r * 0.9, r * at, r * 1.8, r * 0.2);
  ctx.strokeStyle = withAlpha(light, 0.75);
  ctx.lineWidth = r * 0.13;
  ctx.beginPath();
  ctx.ellipse(0, 0, r * 1.75, r * 0.42, 0, -0.15 * Math.PI, 1.15 * Math.PI);
  ctx.stroke();
  ctx.restore();
}

// 黒く欠けた太陽。縁だけが光る
function paintEclipse(ctx, x, y, r, light) {
  glow(ctx, x, y, r * 2.8, light, 0.5);
  ctx.save();
  ctx.translate(x, y);
  ctx.strokeStyle = withAlpha(light, 0.45);
  ctx.lineWidth = r * 0.06;
  ctx.beginPath();
  for (let i = 0; i < 16; i += 1) {
    const angle = (i / 16) * Math.PI * 2;
    const to = r * (i % 2 ? 1.45 : 1.8);
    ctx.moveTo(Math.cos(angle) * r * 1.15, Math.sin(angle) * r * 1.15);
    ctx.lineTo(Math.cos(angle) * to, Math.sin(angle) * to);
  }
  ctx.stroke();
  ctx.fillStyle = withAlpha('#05060f', 0.85);
  ctx.strokeStyle = withAlpha(light, 0.85);
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

const DECOS = {
  cloud(ctx, theme, rng) {
    const s = 0.8 + rng() * 0.9;
    ctx.scale(s, s);
    ellipse(ctx, 1, 6, 17, 4, withAlpha('#0a1a3a', 0.35));
    for (const [x, y, r] of [[-9, 1, 7], [0, -3, 9], [9, 1, 7], [0, 3, 10]]) ellipse(ctx, x, y, r, r * 0.7, '#9fb6de');
    for (const [x, y, r] of [[-8, -1, 5], [0, -6, 6.5], [8, -1, 5]]) ellipse(ctx, x, y, r, r * 0.6, withAlpha('#f2f7ff', 0.55));
  },
  crystal(ctx, theme, rng) {
    const color = CRYSTALS[Math.floor(rng() * CRYSTALS.length)];
    const s = 0.7 + rng() * 0.8;
    ctx.scale(s, s);
    glow(ctx, 0, -4, 24, color, 0.3);
    ellipse(ctx, 0, 8, 12, 4, withAlpha('#000000', 0.35));
    for (const [x, h, lean] of [[-6, 12, -4], [6, 14, 4], [0, 24, 0]]) {
      polygon(ctx, [x - 4, 8, x - 4 + lean, 8 - h, x + lean, 3 - h, x + 4 + lean, 8 - h, x + 4, 8], color, 0.75);
      polygon(ctx, [x - 4, 8, x - 4 + lean, 8 - h, x + lean, 3 - h, x, 8], '#ffffff', 0.3);
    }
  },
  coral(ctx, theme, rng) {
    ctx.strokeStyle = rng() < 0.5 ? '#c85a78' : '#c88a50';
    ctx.lineWidth = 3;
    for (const points of [[0, 8, 0, -12], [0, 0, -8, -8, -8, -14], [0, -3, 8, -9, 8, -16], [-8, -8, -13, -11]]) line(ctx, points);
  },
  bubble(ctx, theme, rng) {
    for (let i = 0; i < 3; i += 1) {
      const [x, y, r] = [rng() * 20 - 10, rng() * 24 - 12, 1.5 + rng() * 3.5];
      ellipse(ctx, x, y, r, r, withAlpha('#a8fff0', 0.22));
      ellipse(ctx, x - r * 0.3, y - r * 0.3, r * 0.3, r * 0.3, withAlpha('#ffffff', 0.7));
    }
  },
  gear(ctx, theme, rng) {
    const r = 8 + rng() * 9;
    ctx.rotate(rng() * TAU);
    ctx.fillStyle = rng() < 0.5 ? '#8a6434' : '#6c5848';
    for (let i = 0; i < 8; i += 1) {
      ctx.rotate(TAU / 8);
      ctx.fillRect(-r * 0.18, -r * 1.2, r * 0.36, r * 0.5);
    }
    dot(ctx, 0, 0, r);
    ellipse(ctx, 0, 0, r * 0.68, r * 0.68, withAlpha('#ffd890', 0.18));
    ellipse(ctx, 0, 0, r * 0.32, r * 0.32, '#1c120a');
  },
  ice(ctx, theme, rng) {
    const s = 0.8 + rng() * 0.8;
    ctx.scale(s, s);
    ellipse(ctx, 1, 8, 14, 4, withAlpha('#04182a', 0.35));
    polygon(ctx, [-13, 8, -8, -6, -2, 0, 2, -16, 8, -3, 13, 8], '#86bcdc');
    polygon(ctx, [-8, -6, -2, 0, -4, 8, -10, 8], '#e4f6ff', 0.6);
    polygon(ctx, [2, -16, 8, -3, 5, 8, 0, 8], '#e4f6ff', 0.45);
  },
  snow(ctx, theme, rng) {
    ctx.strokeStyle = withAlpha('#f0fbff', 0.6);
    ctx.lineWidth = 1.3;
    const r = 4 + rng() * 4;
    for (let i = 0; i < 3; i += 1) {
      ctx.rotate(TAU / 6);
      line(ctx, [-r, 0, r, 0]);
    }
  },
  candy(ctx, theme, rng) {
    const color = CANDIES[Math.floor(rng() * CANDIES.length)];
    ellipse(ctx, 1, 13, 6, 2.5, withAlpha('#000000', 0.35));
    ctx.strokeStyle = '#ecd8d0';
    ctx.lineWidth = 2.4;
    line(ctx, [0, 13, 0, -4]);
    ellipse(ctx, 0, -9, 9, 9, color);
    ctx.strokeStyle = withAlpha('#ffffff', 0.75);
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (let i = 0; i <= 26; i += 1) ctx.lineTo(Math.cos(i * 0.5) * i * 0.3, Math.sin(i * 0.5) * i * 0.3 - 9);
    ctx.stroke();
  },
  drop(ctx, theme, rng) {
    ctx.rotate(rng() * TAU);
    const color = CANDIES[Math.floor(rng() * CANDIES.length)];
    polygon(ctx, [-4, 0, -9, -4, -9, 4], color, 0.7);
    polygon(ctx, [4, 0, 9, -4, 9, 4], color, 0.7);
    ellipse(ctx, 0, 0, 4.5, 3.8, color);
    ellipse(ctx, -1.2, -1.2, 1.4, 1, withAlpha('#ffffff', 0.7));
  },
  torii(ctx, theme, rng) {
    const s = 0.9 + rng() * 0.5;
    ctx.scale(s, s);
    ellipse(ctx, 0, 14, 16, 3, withAlpha('#000000', 0.35));
    ctx.fillStyle = '#c0402c';
    ctx.fillRect(-10, -8, 3.4, 22);
    ctx.fillRect(6.6, -8, 3.4, 22);
    ctx.fillRect(-12, -4, 24, 2.8);
    polygon(ctx, [-16, -13, -12, -10, 12, -10, 16, -13, 14, -7.5, -14, -7.5], '#d8503a');
    polygon(ctx, [-17, -15, -12, -12, 12, -12, 17, -15, 16, -12, 12, -10, -12, -10, -16, -12], '#2a1a1c');
  },
  leaf(ctx, theme, rng) {
    for (let i = 0; i < 3; i += 1) {
      const [x, y, turn] = [rng() * 24 - 12, rng() * 20 - 10, rng() * TAU];
      ctx.fillStyle = withAlpha(rng() < 0.5 ? '#ff8a3c' : '#e04a30', 0.7);
      ctx.beginPath();
      ctx.ellipse(x, y, 3.4, 1.6, turn, 0, TAU);
      ctx.fill();
    }
  },
  lily(ctx, theme, rng) {
    const s = 0.8 + rng() * 0.7;
    ctx.scale(s, s);
    glow(ctx, 0, -6, 20, theme.light, 0.3);
    ctx.strokeStyle = '#8a9a48';
    ctx.lineWidth = 1.8;
    line(ctx, [0, 10, 0, -4]);
    for (const turn of [-1.1, -0.55, 0, 0.55, 1.1]) {
      ctx.fillStyle = withAlpha('#fff4c0', 0.8);
      ctx.beginPath();
      ctx.ellipse(Math.sin(turn) * 6, -4 - Math.cos(turn) * 6, 2.2, 6, turn, 0, TAU);
      ctx.fill();
    }
    ellipse(ctx, 0, -4, 2.2, 2.2, '#ffb84a');
  },
  tower(ctx, theme, rng) {
    const h = 20 + rng() * 14;
    ellipse(ctx, 1, 8, 13, 5, withAlpha('#000000', 0.35));
    polygon(ctx, [-8, 8, -8, 8 - h, 8, 8 - h, 8, 8], '#4b4670');
    polygon(ctx, [-10, 8 - h, -10, 2 - h, -5, 2 - h, -5, 5 - h, -2, 5 - h, -2, 2 - h, 3, 2 - h, 3, 5 - h, 6, 5 - h, 6, 2 - h, 10, 2 - h, 10, 8 - h], '#6a639a');
    polygon(ctx, [-2.5, 8, -2.5, 2, 0, -1, 2.5, 2, 2.5, 8], '#171430');
    glow(ctx, 0, 12 - h, 9, '#ffe38a', 0.55);
    ctx.fillStyle = '#ffe38a';
    ctx.fillRect(-1.5, 10 - h, 3, 4);
  },
  banner(ctx) {
    ctx.strokeStyle = '#c9b56a';
    ctx.lineWidth = 2;
    line(ctx, [0, 10, 0, -16]);
    polygon(ctx, [1, -16, 14, -13, 9, -9, 14, -5, 1, -6], '#b03a78');
    ellipse(ctx, 0, -17, 2.4, 2.4, '#ffe38a');
  },
  flower(ctx, theme, rng) {
    tuft(ctx, theme.tuft, 0.5, 1.2);
    ctx.fillStyle = withAlpha(rng() < 0.5 ? '#ffe9b0' : '#cfe0ff', 0.55);
    for (const [x, y] of [[-4, -8], [3, -10], [6, -4]]) dot(ctx, x, y, 1.4);
  },
  stump(ctx) {
    ellipse(ctx, 1, 6, 12, 5, withAlpha('#000000', 0.35));
    polygon(ctx, [-11, 7, -7, 3, -7, -6, 7, -6, 7, 3, 11, 7, 4, 5, -3, 8], '#4a3240');
    ellipse(ctx, 0, -6, 7, 3.5, '#8a6a70');
    ctx.strokeStyle = withAlpha('#3a2430', 0.8);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(0, -6, 3.5, 1.6, 0, 0, TAU);
    ctx.stroke();
    for (const [x, y, r] of [[-12, 2, 5], [11, 3, 3.5]]) {
      ctx.fillStyle = '#b8a0b8';
      ctx.fillRect(x - 1, y, 2, 5);
      ctx.fillStyle = '#90508c';
      ctx.beginPath();
      ctx.ellipse(x, y + 1, r, r * 0.8, 0, Math.PI, TAU);
      ctx.fill();
      ellipse(ctx, x - r * 0.3, y - r * 0.3, 1, 0.8, '#d8b8e0');
    }
  },
  lamp(ctx, theme, rng) {
    const lit = rng() < 0.25;
    if (lit) glow(ctx, 0, 0, 30, theme.light, 0.22);
    ctx.scale(1.4, 1.4);
    ellipse(ctx, 0, 7, 12, 4, withAlpha('#000000', 0.3));
    ctx.strokeStyle = theme.post;
    ctx.lineWidth = 2.5;
    line(ctx, [-9, 7, 3, 1]);
    ctx.fillStyle = lit ? withAlpha(theme.light, 0.6) : '#22363c';
    ctx.fillRect(2, -5, 8, 9);
    ctx.lineWidth = 1.2;
    ctx.strokeRect(2, -5, 8, 9);
    line(ctx, [1, -6, 11, -6]);
    line(ctx, [-6, -6, -2, -3, -4, 0]);
  },
  reed(ctx, theme) {
    tuft(ctx, theme.tuft, 0.45, 1.5);
  },
  rock(ctx, theme, rng) {
    const r = 6 + rng() * 7;
    ellipse(ctx, 1, r * 0.45, r * 1.15, r * 0.55, withAlpha('#000000', 0.3));
    polygon(ctx, [-r, r * 0.4, -r * 0.6, -r * 0.5, r * 0.1, -r * 0.75, r * 0.9, -r * 0.2, r, r * 0.45], '#54403f');
    polygon(ctx, [-r * 0.6, -r * 0.5, r * 0.1, -r * 0.75, r * 0.9, -r * 0.2, 0, -r * 0.1], theme.tuft, 0.45);
  },
  pot(ctx) {
    ellipse(ctx, 0, 9, 10, 4, withAlpha('#000000', 0.3));
    ellipse(ctx, 0, 1, 8, 9, '#74445c');
    ellipse(ctx, 0, -7, 5, 2.4, '#a06a80');
    ellipse(ctx, 0, -7, 3, 1.3, '#1c0c18');
    ellipse(ctx, -3, -1, 1.6, 4, withAlpha('#ffc0e0', 0.25));
  },
  shard(ctx, theme, rng) {
    ctx.rotate(rng() * TAU);
    polygon(ctx, [-6, -2, 1, -4, 5, 1, -1, 3], '#8a5470', 0.8);
    polygon(ctx, [4, 5, 9, 3, 8, 8], '#a06a80', 0.65);
  },
  needle(ctx, theme) {
    ctx.strokeStyle = withAlpha(theme.tuft, 0.55);
    ctx.lineWidth = 1.1;
    for (const [x, y] of [[-9, -6], [-5, -12], [0, -15], [5, -11], [9, -5]]) line(ctx, [x * 0.25, 2, x, y]);
  },
  ember(ctx, theme, rng) {
    glow(ctx, 0, 0, 10 + rng() * 8, theme.light, 0.22);
    ctx.fillStyle = withAlpha(theme.light, 0.75);
    for (let i = 0; i < 3; i += 1) dot(ctx, rng() * 14 - 7, rng() * 10 - 5, 0.8 + rng());
  },
  star(ctx, theme, rng) {
    const r = 3 + rng() * 5;
    glow(ctx, 0, 0, r * 2.4, '#aab4ff', 0.18);
    ctx.rotate(rng() * TAU);
    polygon(ctx, [0, -r, r * 0.25, -r * 0.25, r, 0, r * 0.25, r * 0.25, 0, r, -r * 0.25, r * 0.25, -r, 0, -r * 0.25, -r * 0.25], theme.light, 0.5);
  },
};

function dot(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TAU);
  ctx.fill();
}

// canvas の roundRect は iOS 15 の Safari に無い
function roundedRect(ctx, x, y, w, h, r) {
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
}

function ellipse(ctx, x, y, rx, ry, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, rx, ry, 0, 0, TAU);
  ctx.fill();
}

function polygon(ctx, points, color, alpha = 1) {
  ctx.fillStyle = alpha < 1 ? withAlpha(color, alpha) : color;
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.fill();
}

function line(ctx, points) {
  ctx.beginPath();
  for (let i = 0; i < points.length; i += 2) ctx.lineTo(points[i], points[i + 1]);
  ctx.stroke();
}

function glow(ctx, x, y, radius, color, alpha) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, withAlpha(color, alpha));
  gradient.addColorStop(1, withAlpha(color, 0));
  ctx.fillStyle = gradient;
  ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
}

function tuft(ctx, color, alpha, height) {
  ctx.strokeStyle = withAlpha(color, alpha);
  ctx.lineWidth = 1.2;
  for (const lean of [-3, 0, 3]) {
    ctx.beginPath();
    ctx.moveTo(lean * 0.4, 0);
    ctx.quadraticCurveTo(lean * 0.5, -4 * height, lean * 1.3, -(lean ? 6 : 9) * height);
    ctx.stroke();
  }
}

// くり返しの境目をまたぐ絵は、上下にも描く。paint の中で乱数を引くと写しがずれるので、seed を渡して作り直す
function wrapped(ctx, x, y, reach, paint) {
  for (const shift of [-PERIOD, 0, PERIOD]) {
    if (y + shift + reach < 0 || y + shift - reach > PERIOD) continue;
    ctx.save();
    ctx.translate(x, y + shift);
    paint();
    ctx.restore();
  }
}

// 均等な段に 1 つずつ置いて、固まりと空白を防ぐ
function scatter(rng, count, left, right, place) {
  const sides = [[left, HERO.x - ROAD_HALF - 20], [HERO.x + ROAD_HALF + 20, right]];
  sides.forEach(([from, to], side) => {
    const each = Math.ceil(count / 2);
    for (let i = 0; i < each; i += 1) {
      place(from + rng() * (to - from), ((i + rng() * 0.8 + side * 0.5) * PERIOD) / each % PERIOD);
    }
  });
}

function roadEdge(y, side) {
  const turn = (y / PERIOD) * TAU;
  return HERO.x + side * (ROAD_HALF + Math.sin(turn * 5 + side) * 3 + Math.sin(turn * 17 + side * 2) * 1.6);
}

function paintRoad(ctx, theme, rng) {
  const ys = [];
  for (let y = -8; y <= PERIOD + 8; y += 8) ys.push(y);
  ctx.fillStyle = withAlpha(theme.road, 0.82);
  ctx.beginPath();
  for (const y of ys) ctx.lineTo(roadEdge(y, -1), y);
  for (let i = ys.length - 1; i >= 0; i -= 1) ctx.lineTo(roadEdge(ys[i], 1), ys[i]);
  ctx.fill();

  if (theme.paved) {
    const row = 24;
    for (let i = 0; i < PERIOD / row; i += 1) {
      let x = HERO.x - ROAD_HALF + 4;
      while (x < HERO.x + ROAD_HALF - 8) {
        const w = Math.min(16 + rng() * 14, HERO.x + ROAD_HALF - 4 - x);
        ctx.fillStyle = withAlpha(rng() < 0.5 ? '#a06a70' : '#000000', 0.14 + rng() * 0.1);
        ctx.beginPath();
        roundedRect(ctx, x, i * row + 2, w - 2, row - 3, 5);
        ctx.fill();
        x += w;
      }
    }
  }

  for (let i = 0; i < 420; i += 1) {
    const x = HERO.x + (rng() * 2 - 1) * (ROAD_HALF - 5);
    const y = rng() * PERIOD;
    const r = 0.7 + rng() * rng() * 2.8;
    const color = withAlpha(rng() < 0.45 ? '#c8c8e8' : '#000000', 0.1 + rng() * 0.14);
    wrapped(ctx, x, y, 4, () => ellipse(ctx, 0, 0, r, r * 0.7, color));
  }

  ctx.strokeStyle = withAlpha(theme.tuft, 0.3);
  ctx.lineWidth = 2;
  for (const side of [-1, 1]) line(ctx, ys.flatMap((y) => [roadEdge(y, side), y]));
  for (let y = 0; y < PERIOD; y += 20) {
    for (const side of [-1, 1]) {
      const at = y + rng() * 14;
      wrapped(ctx, roadEdge(at, side) + side * rng() * 4, at, 14, () => tuft(ctx, theme.tuft, 0.4, 0.8));
    }
  }
}

function paintPosts(ctx, theme) {
  for (const side of [-1, 1]) {
    const x = HERO.x + side * (ROAD_HALF + 13);
    for (let i = 0; i < PERIOD / POST_GAP; i += 1) {
      const y = i * POST_GAP + (side < 0 ? 20 : 80);
      const lit = i % 4 === (side < 0 ? 0 : 2);
      wrapped(ctx, x, y, 40, () => {
        if (lit) glow(ctx, 0, -12, 34, theme.light, 0.24);
        ellipse(ctx, 2, 1, 6, 3, withAlpha('#000000', 0.35));
        ctx.fillStyle = theme.post;
        ctx.fillRect(-2.5, -12, 5, 13);
        ellipse(ctx, 0, -12, 2.5, 1.5, withAlpha('#ffffff', 0.3));
        if (lit) ellipse(ctx, 0, -15, 3, 3.5, withAlpha(theme.light, 0.85));
      });
      // 灯りのない区間だけ横木を渡し、ところどころ切らす
      if (i % 4 === (side < 0 ? 1 : 3)) {
        ctx.strokeStyle = withAlpha(theme.post, 0.55);
        ctx.lineWidth = 2;
        for (const rail of [-2, 2]) {
          wrapped(ctx, x + rail, y - 6, POST_GAP, () => line(ctx, [0, 0, 0, POST_GAP]));
        }
      }
    }
  }
}

function paintGround(ctx, scene, left, right) {
  const theme = THEMES[scene];
  const rng = createRng(SCENERY_SEED + scene);
  const width = right - left;
  ctx.lineCap = 'round';
  ctx.fillStyle = withAlpha(theme.ground, 0.55);
  ctx.fillRect(left, 0, width, PERIOD);

  for (let i = 0; i < 44; i += 1) {
    const x = left + rng() * width;
    const radius = 40 + rng() * 60;
    const dark = rng() < 0.45;
    wrapped(ctx, x, rng() * PERIOD, radius, () => glow(ctx, 0, 0, radius, dark ? '#000000' : theme.patch, dark ? 0.24 : 0.3));
  }
  scatter(rng, 260, left, right, (x, y) => {
    const alpha = 0.18 + rng() * 0.22;
    const height = 0.7 + rng() * 0.6;
    wrapped(ctx, x, y, 14, () => tuft(ctx, theme.tuft, alpha, height));
  });

  paintRoad(ctx, theme, rng);
  paintPosts(ctx, theme);

  for (const [name, count] of theme.deco) {
    scatter(rng, count, left, right, (x, y) => {
      const seed = Math.floor(rng() * 1e9);
      wrapped(ctx, x, y, 30, () => DECOS[name](ctx, theme, createRng(seed)));
    });
  }
}

function paintFar(ctx, left, right) {
  const rng = createRng(SCENERY_SEED);
  const width = right - left;
  for (let i = 0; i < 9; i += 1) {
    const x = left + rng() * width;
    const radius = 90 + rng() * 80;
    wrapped(ctx, x, rng() * PERIOD, radius, () => {
      ctx.scale(1, 0.55);
      glow(ctx, 0, 0, radius, '#8fa4ff', 0.09);
    });
  }
  for (let i = 0; i < 70; i += 1) {
    const color = withAlpha('#dfe8ff', 0.15 + rng() * 0.4);
    const r = 0.5 + rng() * 0.8;
    wrapped(ctx, left + rng() * width, rng() * PERIOD, 2, () => {
      ctx.fillStyle = color;
      dot(ctx, 0, 0, r);
    });
  }
}

function createLayer(width, height, turn) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return { image, ctx: tintContext(image.getContext('2d'), turn) };
}

// 揺れで端が見えないように、上下左右に SHAKE_MARGIN だけ広く描いておく
export function paintBackground(view, scene, round = 0) {
  const turn = round > 0 ? ROUND_TURNS[(round - 1) % ROUND_TURNS.length] : 0;
  const margin = Math.ceil(SHAKE_MARGIN * view.k);
  const width = view.canvas.width + margin * 2;
  const height = view.canvas.height + margin * 2;
  const originX = margin + view.originX * view.pixelRatio;
  const originY = margin + view.originY * view.pixelRatio;
  const left = -originX / view.k;
  const right = left + width / view.k;
  const top = -originY / view.k;

  const base = createLayer(width, height, turn);
  const [skyTop, skyBottom] = STAGE_SKIES[scene];
  const sky = base.ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, skyTop);
  sky.addColorStop(1, skyBottom);
  base.ctx.fillStyle = sky;
  base.ctx.fillRect(0, 0, width, height);

  // 道の先を空の色に沈ませる幕と、主人公の足元の明かり。流れない
  const veil = createLayer(width, height, turn);
  veil.ctx.setTransform(view.k, 0, 0, view.k, originX, originY);
  const haze = veil.ctx.createLinearGradient(0, top, 0, top + 300);
  haze.addColorStop(0, withAlpha(skyTop, 0.85));
  haze.addColorStop(1, withAlpha(skyTop, 0));
  veil.ctx.fillStyle = haze;
  veil.ctx.fillRect(left, top, right - left, 300);
  const reach = height / view.k;
  for (const [paint, x, y, r] of round > 0 ? ROUND_SKIES[Math.min(round, ROUND_SKIES.length) - 1] : []) {
    paint(veil.ctx, left + (right - left) * x, top + reach * y, (r * reach) / 700, THEMES[scene].light);
  }
  glow(veil.ctx, HERO.x, HERO.y, 230, '#5a6cff', 0.2);

  // 画素の端数でつなぎ目に筋が出ないように、タイルの高さは整数にする
  const tileHeight = Math.round(PERIOD * view.k);
  const tile = (paint) => {
    const layer = createLayer(width, tileHeight, turn);
    layer.ctx.setTransform(view.k, 0, 0, tileHeight / PERIOD, originX, 0);
    paint(layer.ctx, left, right);
    return layer.image;
  };
  const far = tile(paintFar);
  const near = tile((ctx) => paintGround(ctx, scene, left, right));

  const scroll = (ctx, image, distance, x, y) => {
    let at = (originY + distance * view.k) % tileHeight;
    if (at > 0) at -= tileHeight;
    for (; at < height; at += tileHeight) ctx.drawImage(image, x, Math.round(y + at));
  };

  const draw = (ctx, walked = 0, shakeX = 0, shakeY = 0) => {
    const x = Math.round(shakeX) - margin;
    const y = Math.round(shakeY) - margin;
    ctx.drawImage(base.image, x, y);
    scroll(ctx, far, walked * FAR_SPEED, x, y);
    scroll(ctx, near, walked, x, y);
    ctx.drawImage(veil.image, x, y);
  };

  return { draw };
}

// 画面の縁の光
export function paintEdge(view, color) {
  const image = document.createElement('canvas');
  image.width = Math.ceil(view.canvas.width / 4);
  image.height = Math.ceil(view.canvas.height / 4);
  const ctx = image.getContext('2d');
  const { width, height } = image;
  const reach = width * 0.28;
  for (const [x0, y0, x1, y1] of [[0, 0, reach, 0], [width, 0, width - reach, 0], [0, 0, 0, reach], [0, height, 0, height - reach]]) {
    const edge = ctx.createLinearGradient(x0, y0, x1, y1);
    edge.addColorStop(0, color);
    edge.addColorStop(1, withAlpha(color, 0));
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
  }
  return image;
}
