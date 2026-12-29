import { FIELD } from '../sim/data.js';
import { RATIOS } from './pace.js';

// 横長の画面で canvas が広くなりすぎないように、フィールドの左右に足す幅の上限（論理座標）
const SIDE_BLEED = 40;

// canvas は HUD の裏まで広げ、フィールドだけを HUD の下に収める（かけらを HUD の数字まで飛ばすため）
export function createView({ canvas, screen, area }) {
  const view = { canvas, ctx: canvas.getContext('2d', { alpha: false }), scale: 1, k: 1, originX: 0, originY: 0, left: 0, top: 0, maxRatio: RATIOS[0] };

  view.fit = () => {
    const screenRect = screen.getBoundingClientRect();
    const areaRect = area.getBoundingClientRect();
    if (areaRect.width <= 0 || areaRect.height <= 0) return false;
    const pixelRatio = Math.min(view.maxRatio, window.devicePixelRatio || 1);
    view.scale = Math.min(areaRect.width / FIELD.w, areaRect.height / FIELD.h);
    const width = Math.min(screenRect.width, (FIELD.w + SIDE_BLEED * 2) * view.scale);
    view.k = view.scale * pixelRatio;
    view.left = areaRect.left + (areaRect.width - width) / 2;
    view.top = screenRect.top;
    view.originX = (width - FIELD.w * view.scale) / 2;
    view.originY = areaRect.top - screenRect.top + (areaRect.height - FIELD.h * view.scale) / 2;
    canvas.style.left = `${view.left - screenRect.left}px`;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${screenRect.height}px`;
    screen.style.setProperty('--field-width', `${width}px`);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(screenRect.height * pixelRatio);
    view.pixelRatio = pixelRatio;
    return true;
  };

  view.clientPoint = (x, y) => ({
    x: view.left + view.originX + x * view.scale,
    y: view.top + view.originY + y * view.scale,
  });

  view.toField = (clientX, clientY, out) => {
    out.x = (clientX - view.left - view.originX) / view.scale;
    out.y = (clientY - view.top - view.originY) / view.scale;
    return out;
  };

  return view;
}
