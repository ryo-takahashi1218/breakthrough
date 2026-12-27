import { HERO } from '../../sim/data.js';
import { createRng } from '../../sim/rng.js';
import { HURT, STAGE_SKIES, withAlpha } from '../palette.js';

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
];

const DECOS = {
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

function paintGround(ctx, stageIndex, left, right) {
  const theme = THEMES[stageIndex];
  const rng = createRng(SCENERY_SEED + stageIndex);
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

function createLayer(width, height) {
  const image = document.createElement('canvas');
  image.width = width;
  image.height = height;
  return { image, ctx: image.getContext('2d') };
}

// 揺れで端が見えないように、上下左右に SHAKE_MARGIN だけ広く描いておく
export function paintBackground(view, stageIndex) {
  const margin = Math.ceil(SHAKE_MARGIN * view.k);
  const width = view.canvas.width + margin * 2;
  const height = view.canvas.height + margin * 2;
  const originX = margin + view.originX * view.pixelRatio;
  const originY = margin + view.originY * view.pixelRatio;
  const left = -originX / view.k;
  const right = left + width / view.k;
  const top = -originY / view.k;

  const base = createLayer(width, height);
  const [skyTop, skyBottom] = STAGE_SKIES[stageIndex];
  const sky = base.ctx.createLinearGradient(0, 0, 0, height);
  sky.addColorStop(0, skyTop);
  sky.addColorStop(1, skyBottom);
  base.ctx.fillStyle = sky;
  base.ctx.fillRect(0, 0, width, height);

  // 道の先を空の色に沈ませる幕と、主人公の足元の明かり。流れない
  const veil = createLayer(width, height);
  veil.ctx.setTransform(view.k, 0, 0, view.k, originX, originY);
  const haze = veil.ctx.createLinearGradient(0, top, 0, top + 300);
  haze.addColorStop(0, withAlpha(skyTop, 0.85));
  haze.addColorStop(1, withAlpha(skyTop, 0));
  veil.ctx.fillStyle = haze;
  veil.ctx.fillRect(left, top, right - left, 300);
  glow(veil.ctx, HERO.x, HERO.y, 230, '#5a6cff', 0.2);

  // 画素の端数でつなぎ目に筋が出ないように、タイルの高さは整数にする
  const tileHeight = Math.round(PERIOD * view.k);
  const tile = (paint) => {
    const layer = createLayer(width, tileHeight);
    layer.ctx.setTransform(view.k, 0, 0, tileHeight / PERIOD, originX, 0);
    paint(layer.ctx, left, right);
    return layer.image;
  };
  const far = tile(paintFar);
  const near = tile((ctx) => paintGround(ctx, stageIndex, left, right));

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

export function paintHurtEdge(view) {
  const image = document.createElement('canvas');
  image.width = Math.ceil(view.canvas.width / 4);
  image.height = Math.ceil(view.canvas.height / 4);
  const ctx = image.getContext('2d');
  const { width, height } = image;
  const reach = width * 0.28;
  for (const [x0, y0, x1, y1] of [[0, 0, reach, 0], [width, 0, width - reach, 0], [0, 0, 0, reach], [0, height, 0, height - reach]]) {
    const edge = ctx.createLinearGradient(x0, y0, x1, y1);
    edge.addColorStop(0, HURT);
    edge.addColorStop(1, withAlpha(HURT, 0));
    ctx.fillStyle = edge;
    ctx.fillRect(0, 0, width, height);
  }
  return image;
}
