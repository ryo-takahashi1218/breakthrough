import { HERO } from '../../sim/data.js';
import { createRng } from '../../sim/rng.js';
import { HURT, STAGE_SKIES, withAlpha } from '../palette.js';

const STARS = 42;
const GRASS = 90;
const GROUND_RINGS = [64, 130, 215, 320, 450];
const SCENERY_SEED = 20;
const SHAKE_MARGIN = 10;
const LINE = '#8fa4ff';

// 揺れで端が見えないように、上下左右に SHAKE_MARGIN だけ広く描いておく
export function paintBackground(view, stageIndex) {
  const margin = Math.ceil(SHAKE_MARGIN * view.k);
  const image = document.createElement('canvas');
  image.width = view.canvas.width + margin * 2;
  image.height = view.canvas.height + margin * 2;
  const ctx = image.getContext('2d');
  const rng = createRng(SCENERY_SEED);

  const sky = ctx.createLinearGradient(0, 0, 0, image.height);
  const [skyTop, skyBottom] = STAGE_SKIES[stageIndex];
  sky.addColorStop(0, skyTop);
  sky.addColorStop(1, skyBottom);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, image.width, image.height);

  ctx.setTransform(view.k, 0, 0, view.k, margin + view.originX * view.pixelRatio, margin + view.originY * view.pixelRatio);
  const left = -view.originX / view.scale - SHAKE_MARGIN;
  const top = -view.originY / view.scale - SHAKE_MARGIN;
  const width = image.width / view.k;
  const height = image.height / view.k;

  const pool = ctx.createRadialGradient(HERO.x, HERO.y, 0, HERO.x, HERO.y, 260);
  pool.addColorStop(0, withAlpha('#5a6cff', 0.28));
  pool.addColorStop(1, withAlpha('#5a6cff', 0));
  ctx.fillStyle = pool;
  ctx.fillRect(left, top, width, height);

  ctx.lineCap = 'round';
  GROUND_RINGS.forEach((radius, i) => {
    ctx.strokeStyle = withAlpha(LINE, 0.17 - i * 0.02);
    ctx.lineWidth = i % 2 ? 1 : 1.6;
    ctx.setLineDash(i % 2 ? [3, 9] : [radius * 0.5, 10]);
    ctx.beginPath();
    ctx.arc(HERO.x, HERO.y, radius, 0, Math.PI * 2);
    ctx.stroke();
  });
  ctx.setLineDash([]);

  ctx.strokeStyle = withAlpha(LINE, 0.13);
  ctx.lineWidth = 1.2;
  for (let i = 0; i < GRASS; i += 1) {
    const x = left + rng() * width;
    const y = top + rng() * height;
    ctx.beginPath();
    for (const lean of [-3, 0, 3]) {
      ctx.moveTo(x + lean * 0.4, y);
      ctx.quadraticCurveTo(x + lean * 0.5, y - 4, x + lean * 1.3, y - 6 - rng() * 3);
    }
    ctx.stroke();
  }

  for (let i = 0; i < STARS; i += 1) {
    ctx.fillStyle = withAlpha('#dfe8ff', 0.2 + rng() * 0.45);
    ctx.beginPath();
    ctx.arc(left + rng() * width, top + rng() * height, 0.5 + rng() * 0.9, 0, Math.PI * 2);
    ctx.fill();
  }
  return { image, margin };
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
