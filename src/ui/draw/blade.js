import { HERO, UPGRADES } from '../../sim/data.js';
import { BLADE_CYAN, BLADE_DEEP, BLADE_LIGHT, GOLD, GOLD_DEEP, INK, mix } from '../palette.js';
import { sprites } from '../sprites.js';
import { placeAt, stamp } from './base.js';

const CLOTH_GOLD_POWER = 0.5;
// 威力が高いと尾が画面を白くつぶすので、この太さから先は伸びを抑える
const WIDE_FROM = 28;
const WIDE_GROWTH = 0.45;
const BLADE_HALF_RATIO = 0.36;
const BLADE_MIN_HALF = 2.2;
const ROOT = HERO.r + 1;
const TIP_LENGTH_RATIO = 5;
const TRAIL_SLICES = 22;
const TRAIL_BASE = 0.3;
const TRAIL_PER_AFTERIMAGE = 0.22;
const FILL_ALPHA = 0.27;
const RIM_ALPHA = 0.34;
const EDGE_ALPHA = 0.55;
const RIM_WIDTH_RATIO = 1.7;
const EDGE_WIDTH_RATIO = 0.3;
// 本数が多いと尾がほぼ全周を覆うので、1 本ごとに薄くする
const DIM_PER_BLADE = 0.1;
const TIP_FLASH = 0.3;
const TIP_FLASH_PER_WIDTH = 0.012;

const drawnWidth = (width) => Math.min(width, WIDE_FROM + (width - WIDE_FROM) * WIDE_GROWTH);

export function bladeLook(levels) {
  const power = levels.power / UPGRADES.find(({ id }) => id === 'power').maxLevel;
  return {
    power,
    core: mix(BLADE_LIGHT, GOLD, power),
    body: BLADE_CYAN,
    haze: BLADE_DEEP,
    // 水色の帯に金を重ねると緑に濁るので、金は縁の外側に出す
    halo: power === 0 ? BLADE_CYAN : mix(GOLD, GOLD_DEEP, power),
    cloth: power >= CLOTH_GOLD_POWER ? GOLD : BLADE_CYAN,
  };
}

function fillArc(ctx, from, to, outer, inner, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.arc(0, 0, outer, from, to);
  ctx.arc(0, 0, inner, to, from, true);
  ctx.fill();
}

// 重ならない扇に分けて 1 回ずつ塗り、グラデーションを作らずに、剣から離れるほど薄い尾にする
function drawTrail(ctx, angle, span, reach, width, look, strength) {
  const rim = Math.max(ROOT, reach - width * RIM_WIDTH_RATIO);
  for (let i = 0; i < TRAIL_SLICES; i += 1) {
    const to = angle - (span * i) / TRAIL_SLICES;
    const from = angle - (span * (i + 1)) / TRAIL_SLICES;
    const near = 1 - i / TRAIL_SLICES;
    fillArc(ctx, from, to, reach, ROOT, i < TRAIL_SLICES / 3 ? look.body : look.haze, FILL_ALPHA * near ** 1.4 * strength);
    fillArc(ctx, from, to, reach, rim, look.body, RIM_ALPHA * near ** 2 * strength);
    fillArc(ctx, from, to, reach + width * EDGE_WIDTH_RATIO * near, reach - width * EDGE_WIDTH_RATIO * near, look.halo,
      EDGE_ALPHA * near ** 1.5 * strength);
  }
}

// 根元から先へ少し細くなり、刃先がとがる形
function fillSword(ctx, reach, half, color, alpha) {
  const shoulder = reach - Math.min((reach - ROOT) * 0.35, half * TIP_LENGTH_RATIO);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(ROOT, -half);
  ctx.lineTo(shoulder, -half * 0.75);
  ctx.lineTo(reach, 0);
  ctx.lineTo(shoulder, half * 0.75);
  ctx.lineTo(ROOT, half);
  ctx.fill();
}

function drawSword(ctx, base, angle, reach, half, look) {
  placeAt(ctx, base, HERO.x, HERO.y, angle);
  ctx.globalCompositeOperation = 'lighter';
  fillSword(ctx, reach + half, half * 2.5, look.halo, 0.18);
  fillSword(ctx, reach + half * 0.5, half * 1.6, look.body, 0.35);
  ctx.globalCompositeOperation = 'source-over';
  fillSword(ctx, reach, half, look.body, 1);
  fillSword(ctx, reach - half * 0.6, half * 0.65, look.core, 1);
  fillSword(ctx, reach - half * 2, half * 0.25, '#ffffff', 1);

  ctx.globalAlpha = 1;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.5;
  ctx.fillStyle = look.cloth;
  ctx.fillRect(ROOT, -half - 3, 3, half * 2 + 6);
  ctx.fillStyle = '#f6faff';
  ctx.beginPath();
  ctx.arc(HERO.r - 2, 0, 3.2, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fill();
}

export function drawBlade(ctx, base, fx, run, look) {
  if (fx.defeatAge >= 0) return;
  const { count, reach, visual } = run.blade;
  const width = drawnWidth(visual.trailWidth);
  const spacing = (Math.PI * 2) / count;
  const span = Math.min(spacing, TRAIL_BASE + TRAIL_PER_AFTERIMAGE * visual.afterimages);
  const strength = 1 - DIM_PER_BLADE * (count - 1);
  const half = Math.max(BLADE_MIN_HALF, width * BLADE_HALF_RATIO);

  ctx.globalCompositeOperation = 'lighter';
  placeAt(ctx, base, HERO.x, HERO.y);
  for (let k = 0; k < count; k += 1) drawTrail(ctx, run.angle + k * spacing, span, reach, width, look, strength);
  for (let k = 0; k < count; k += 1) {
    const angle = run.angle + k * spacing;
    drawSword(ctx, base, angle, reach, half, look);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.8;
    placeAt(ctx, base, HERO.x + Math.cos(angle) * reach, HERO.y + Math.sin(angle) * reach, angle,
      TIP_FLASH + width * TIP_FLASH_PER_WIDTH);
    stamp(ctx, sprites.flash);
  }
  ctx.globalAlpha = 1;
}
