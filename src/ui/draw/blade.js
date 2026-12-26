import { HERO, UPGRADES } from '../../sim/data.js';
import { TRAIL_TICKS } from '../effects.js';
import { BLADE_CYAN, BLADE_DEEP, BLADE_LIGHT, GOLD, GOLD_DEEP, mix } from '../palette.js';
import { sprites } from '../sprites.js';
import { placeAt, stamp } from './base.js';

const HEAD_TICKS = 4;
const ECHO_TICKS = 40;
const ECHO_ALPHA = 0.6;
const RING_MIN_ARC = Math.PI * 2 - 0.01;
const RING_START = 0.12;
const SWIRL_RADIUS = 104;
const SWIRL_SPAN = 4.2;
const SWIRL_ALPHA = 0.5;
const WIND_LINES = [[0.84, 0.75], [0.68, 0.5], [0.5, 0.32]];
const SEGMENTS = 96;
const CLOTH_GOLD_POWER = 0.5;
// 威力が高いと帯が画面を白くつぶすので、この太さから先は伸びを抑えて薄くする
const WIDE_FROM = 28;
const WIDE_GROWTH = 0.45;
const SWIRL_MAX_WIDTH = SWIRL_RADIUS * 0.25;
// 速さが高いと残像が重なって明るくなりすぎるので、この本数を超えた分は 1 本を薄くする
const ECHOES_AT_FULL = 4;

const drawnWidth = (width) => Math.min(width, WIDE_FROM + (width - WIDE_FROM) * WIDE_GROWTH);
const thinning = (width) => Math.min(1, Math.sqrt(WIDE_FROM / width));

// 縁からの深さと不透明度。深いほど薄い層を重ねて、段の見えない帯にする
const layers = (count, deepest, faint, strong) => Array.from({ length: count }, (_, i) => {
  const depth = 1 - i / count;
  return [deepest * depth ** 1.25, strong + (faint - strong) * depth];
});
const INNER_LAYERS = layers(13, 3.4, 0.03, 0.16);
const HALO_LAYERS = layers(8, 1.1, 0.03, 0.16);
const ECHO_LAYERS = layers(6, 1.9, 0.1, 0.4);

const cosines = new Float32Array(SEGMENTS + 1);
const sines = new Float32Array(SEGMENTS + 1);
const fullness = new Float32Array(SEGMENTS + 1);

const easeOut = (t) => 1 - (1 - t) ** 3;

export function bladeLook(levels) {
  const power = levels.power / UPGRADES.find(({ id }) => id === 'power').maxLevel;
  return {
    power,
    edge: '#ffffff',
    core: mix(BLADE_LIGHT, GOLD, power),
    body: BLADE_CYAN,
    haze: BLADE_DEEP,
    // 水色の帯に金を重ねると緑に濁るので、金は縁の外側に出す
    halo: power === 0 ? BLADE_CYAN : mix(GOLD, GOLD_DEEP, power),
    haloAlpha: 0.8 + power,
    cloth: power >= CLOTH_GOLD_POWER ? GOLD : BLADE_CYAN,
  };
}

export const isRing = (blade) => blade.arc >= RING_MIN_ARC;

// 振りはじめを 0、終わりを 1 とした刃先の位置
export const headProgress = (age) => easeOut(Math.min(1, (age + 1) / HEAD_TICKS));

// 刃先の少し手前が一番太い三日月。輪のときは、切れ目が出ないように 0 まで細くしない
function shapeBand(from, span, ring) {
  for (let i = 0; i <= SEGMENTS; i += 1) {
    const u = i / SEGMENTS;
    const angle = from + span * u;
    cosines[i] = Math.cos(angle);
    sines[i] = Math.sin(angle);
    fullness[i] = ring ? 0.35 + 0.65 * Math.cos(Math.PI * (u - 0.5)) ** 2 : Math.sin(Math.PI * u ** 1.7) ** 0.8;
  }
}

function fillBand(ctx, radius, outside, inside, color, alpha) {
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i <= SEGMENTS; i += 1) {
    const r = radius + outside * fullness[i];
    ctx.lineTo(cosines[i] * r, sines[i] * r);
  }
  for (let i = SEGMENTS; i >= 0; i -= 1) {
    const r = Math.max(0, radius - inside * fullness[i]);
    ctx.lineTo(cosines[i] * r, sines[i] * r);
  }
  ctx.fill();
}

// 外側の縁をそろえて太さの違う帯を重ね、グラデーションを作らずに、縁が明るく内側へ薄い帯にする
function drawCrescent(ctx, radius, width, look, strong) {
  const alpha = strong * thinning(width);
  for (const [outside, strength] of HALO_LAYERS) fillBand(ctx, radius, width * outside, 0, look.halo, alpha * strength * look.haloAlpha);
  for (const [inside, strength] of INNER_LAYERS) fillBand(ctx, radius, 0, width * inside, inside > 2 ? look.haze : look.body, alpha * strength * 1.5);
  fillBand(ctx, radius, 0, width * 0.55, look.core, alpha * 0.55);
  fillBand(ctx, radius, 0, width * 0.32, look.edge, strong);
}

function drawEcho(ctx, radius, width, look, alpha) {
  for (const [inside, strength] of ECHO_LAYERS) fillBand(ctx, radius, 0, width * inside, look.body, alpha * strength);
}

function drawRingSwing(ctx, blade, look, swing) {
  const trailWidth = drawnWidth(blade.visual.trailWidth);
  const t = Math.min(1, (swing.age + 1) / TRAIL_TICKS);
  const head = swing.angle + swing.side * (swing.age * 0.5);
  const fade = 1 - (swing.age / TRAIL_TICKS) ** 2;
  shapeBand(head - Math.PI, Math.PI * 2, true);
  drawCrescent(ctx, blade.reach * (RING_START + (1 - RING_START) * t), trailWidth * (0.6 + 0.6 * t), look, fade);
  shapeBand(head - swing.side * SWIRL_SPAN, swing.side * SWIRL_SPAN, false);
  drawCrescent(ctx, Math.min(SWIRL_RADIUS, blade.reach), Math.min(SWIRL_MAX_WIDTH, trailWidth), look, fade * SWIRL_ALPHA);
}

function drawArcSwing(ctx, base, blade, look, swing) {
  const trailWidth = drawnWidth(blade.visual.trailWidth);
  const from = swing.angle - (swing.side * blade.arc) / 2;
  const span = swing.side * blade.arc;
  const head = headProgress(swing.age);
  const tail = Math.max(0, (swing.age - 2) / (TRAIL_TICKS - 1)) ** 1.5 * 0.9;
  const fade = 1 - (swing.age / TRAIL_TICKS) ** 3;

  WIND_LINES.forEach(([at, length], i) => {
    shapeBand(from + span * Math.max(tail, head - length), span * Math.min(head, length), false);
    fillBand(ctx, blade.reach * at, 0, 1 + trailWidth * 0.16, i === 1 ? look.core : look.body, fade * 0.5);
  });
  shapeBand(from + span * tail, span * (head - tail), false);
  drawCrescent(ctx, blade.reach, trailWidth, look, fade);

  if (swing.age < HEAD_TICKS + 1) {
    const angle = from + span * head;
    const beamFade = 1 - swing.age / (HEAD_TICKS + 1);
    placeAt(ctx, base, HERO.x, HERO.y, angle);
    ctx.fillStyle = look.body;
    ctx.globalAlpha = beamFade * 0.35;
    for (const width of [trailWidth * 0.9, trailWidth * 0.35]) {
      ctx.beginPath();
      ctx.moveTo(HERO.r, 0);
      ctx.lineTo(blade.reach * 0.75, -width);
      ctx.lineTo(blade.reach + trailWidth, 0);
      ctx.lineTo(blade.reach * 0.75, width);
      ctx.fill();
      ctx.fillStyle = look.edge;
      ctx.globalAlpha = beamFade * 0.8;
    }
    placeAt(ctx, base, HERO.x + Math.cos(angle) * blade.reach, HERO.y + Math.sin(angle) * blade.reach, angle, 0.5 + trailWidth * 0.06);
    ctx.globalAlpha = beamFade;
    stamp(ctx, sprites.flash);
    placeAt(ctx, base, HERO.x, HERO.y);
  }
}

export function drawBlade(ctx, base, fx, run, look) {
  const { blade } = run;
  const { afterimages } = blade.visual;
  const trailWidth = drawnWidth(blade.visual.trailWidth);
  const echoStrength = thinning(trailWidth) * Math.min(1, ECHOES_AT_FULL / (afterimages + 1));
  const ring = isRing(blade);
  const count = fx.swings.length;
  placeAt(ctx, base, HERO.x, HERO.y);
  for (let back = afterimages; back >= 0; back -= 1) {
    const swing = fx.swings[(fx.newestSwing - back + count) % count];
    if (swing.age < TRAIL_TICKS) {
      if (ring) drawRingSwing(ctx, blade, look, swing);
      else drawArcSwing(ctx, base, blade, look, swing);
    } else if (swing.age < ECHO_TICKS) {
      const alpha = ECHO_ALPHA * echoStrength * (1 - back / (afterimages + 2)) * (1 - swing.age / ECHO_TICKS);
      if (ring) {
        shapeBand(swing.angle + swing.side * swing.age * 0.3 - Math.PI, Math.PI * 2, true);
        drawEcho(ctx, blade.reach * easeOut(swing.age / ECHO_TICKS) * 0.9, trailWidth * 0.8, look, alpha * 1.3);
      } else {
        shapeBand(swing.angle - (swing.side * blade.arc) / 2, swing.side * blade.arc, false);
        drawEcho(ctx, blade.reach, trailWidth, look, alpha);
      }
    }
  }
  ctx.globalAlpha = 1;
}
