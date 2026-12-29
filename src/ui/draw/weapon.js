import { OUTFITS, WEAPON } from '../../sim/data.js';
import { BLADE_CYAN, BLADE_LIGHT, GOLD, INK } from '../palette.js';
import { sprites } from '../sprites.js';
import { BALL_FORMS, BALL_RANKS, RANK_REACH, paintBlades, paintEmblem, paintRim } from './ball-forms.js';
import { placeAt, stamp } from './base.js';
import { giantScale, heroScale, scaleOf, shownWeapon } from './camera.js';
import { wearOf } from './outfit.js';
import { burstOf } from './sweep.js';
import { RAINBOW, drawBeams, drawDisc, speedTier } from './whirl.js';
import { drawRage, rageBallScale } from './skills2.js';

// 鎖を握る手の位置（主人公の中心から）
export const GRIP = 15;

const TURN = Math.PI * 2;
// 威力の段は上限が無いので、色はこの段で金に届いて止まる
export const FULL_POWER = 12;
const GHOSTS = 4;
const RAGE_CAP = 6;
const MIN_RAGE_R = 9;
// 長い鎖でも円盤の縁が画面に見える半径（画面の論理 px）
const DISC_REACH = 172;
const CLOTH_GOLD_POWER = 0.5;
// 円盤の速さでも、鎖と鉄球は目で追える速さで回して見せる。数と大きさは画面の論理 px で決める
const ORBIT_TURN = 0.055;
const ORBIT_BALLS = 4;
const ORBIT_SIZE = [17, 25];
// 円盤の内側を回る、これまでの転生の鉄球。from 回目の転生で first 個から始まり、every 回ごとに 1 個、KIN_MOST 個まで増える。
// at は円盤の縁までの割合、size は画面の論理 px、turn は大きい鉄球の何倍の速さで回るか
const KIN_MOST = 8;
const KIN_RINGS = [
  { from: 3, first: 2, every: 4, at: 0.64, size: 12, turn: -1.5 },
  { from: 31, first: 2, every: 6, at: 0.4, size: 9, turn: 2.2 },
];

// 鉄の色：冷たい鉄 → 赤熱 → 金
const HEATS = [
  { at: 0, dark: '#141a2b', mid: '#56648a', light: '#d9ecff', glow: '#4fc3ff' },
  { at: 0.2, dark: '#1b1a2a', mid: '#63617c', light: '#e4e8ff', glow: '#6fa8ff' },
  { at: 0.55, dark: '#4a0e08', mid: '#e04a1c', light: '#ffd09a', glow: '#ff4a10' },
  { at: 1, dark: '#6a2a04', mid: '#f0a01c', light: '#fff6c2', glow: '#ffb02e' },
];

const BALL_UNIT = 80;
const SPIKE_REACH = 1.42;
const BALL_BODY = 0.96;
const BALL_HALF = Math.ceil(BALL_UNIT * SPIKE_REACH) + 4;
const SPIKES = 8;
const RANK_HALF = Math.ceil(BALL_UNIT * RANK_REACH) + 8;
const HALO_REACH = 1.9;
const LINK_W = 48;
const LINK_H = 32;

const MAX_LINKS = 28;
const LINK_OVERLAP = 1.45;
const TRAIL_SLICES = 14;
const TRAIL_BASE = 0.55;
const TRAIL_PER_AFTERIMAGE = 0.22;
const TRAIL_ALPHA = 0.55;
const CORE_ALPHA = 0.3;
const FAN_SLICES = 4;
const FAN_ALPHA = 0.022;
const EMBER_FROM = 0.4;
const EMBERS = 9;
// 本数が多いと尾が画面の大部分を覆うので、1 本ごとに薄くする
const DIM_PER_BALL = 0.14;

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

function blend(from, to, ratio) {
  const target = channels(to);
  return `#${channels(from).map((v, i) => Math.round(v + (target[i] - v) * ratio).toString(16).padStart(2, '0')).join('')}`;
}

function heatAt(power) {
  const next = HEATS.findIndex(({ at }) => at >= power);
  if (next <= 0) return HEATS[0];
  const from = HEATS[next - 1];
  const to = HEATS[next];
  const ratio = (power - from.at) / (to.at - from.at);
  return Object.fromEntries(['dark', 'mid', 'light', 'glow'].map((key) => [key, blend(from[key], to[key], ratio)]));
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

function circle(ctx, x, y, r) {
  ctx.beginPath();
  ctx.arc(x, y, r, 0, TURN);
}

function paintSpikes(ctx, { dark, mid, light, spikes = SPIKES, tip: far = SPIKE_REACH, half: wide = 0.27, rainbow = false }) {
  ctx.lineJoin = 'round';
  for (let i = 0; i < spikes; i += 1) {
    ctx.save();
    ctx.rotate((i / spikes) * TURN);
    const tip = BALL_UNIT * far;
    const foot = BALL_UNIT * 0.82;
    const half = BALL_UNIT * wide;
    ctx.beginPath();
    ctx.moveTo(foot, -half);
    ctx.lineTo(tip, 0);
    ctx.lineTo(foot, half);
    ctx.closePath();
    ctx.strokeStyle = INK;
    ctx.lineWidth = 9;
    ctx.stroke();
    ctx.fillStyle = rainbow ? `hsl(${Math.round((i / spikes) * 360)} 90% 62%)` : mid;
    ctx.fill();
    ctx.fillStyle = light;
    ctx.beginPath();
    ctx.moveTo(foot, -half);
    ctx.lineTo(tip, 0);
    ctx.lineTo(foot, 0);
    ctx.fill();
    ctx.fillStyle = dark;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(foot, half);
    ctx.lineTo(tip, 0);
    ctx.lineTo(foot, half * 0.3);
    ctx.fill();
    ctx.restore();
  }
}

// 光は左上から。回さずに貼るので、球の陰影は固定できる
function paintBody(ctx, heat, power) {
  const { dark, mid, light, glow } = heat;
  const r = BALL_UNIT * BALL_BODY;
  circle(ctx, 0, 0, r + 4);
  ctx.fillStyle = INK;
  ctx.fill();
  const shade = ctx.createRadialGradient(-r * 0.36, -r * 0.4, r * 0.05, -r * 0.1, -r * 0.1, r * 1.12);
  shade.addColorStop(0, light);
  shade.addColorStop(0.22, mid);
  shade.addColorStop(0.72, dark);
  shade.addColorStop(1, blend(dark, '#000000', 0.45));
  circle(ctx, 0, 0, r);
  ctx.fillStyle = shade;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // 下の縁の照り返し
  ctx.strokeStyle = glow;
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = r * 0.09;
  ctx.beginPath();
  ctx.arc(-r * 0.09, -r * 0.11, r * 1.04, 0.05, 2.1);
  ctx.stroke();
  if (heat.emblem) {
    ctx.globalAlpha = 1;
    paintEmblem(ctx, heat, r);
  } else paintIron(ctx, heat, r, power);
  ctx.restore();
  ctx.globalAlpha = 0.9;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.ellipse(-r * 0.4, -r * 0.44, r * 0.19, r * 0.11, -0.75, 0, TURN);
  ctx.fill();
  circle(ctx, -r * 0.16, -r * 0.6, r * 0.045);
  ctx.fill();
}

// 鉄を締めた帯とびょう。熱くなると割れ目が光る
function paintIron(ctx, { mid, light }, r, power) {
  ctx.globalAlpha = 0.6;
  ctx.strokeStyle = INK;
  ctx.lineWidth = r * 0.14;
  ctx.beginPath();
  ctx.ellipse(0, -r * 0.34, r * 1.12, r * 0.62, 0, 0.12, Math.PI - 0.12);
  ctx.stroke();
  ctx.globalAlpha = 1;
  for (const x of [-0.62, -0.22, 0.22, 0.62]) {
    const y = -0.34 + 0.62 * Math.sqrt(1 - (x / 1.12) ** 2);
    circle(ctx, x * r, y * r, r * 0.055);
    ctx.fillStyle = mid;
    ctx.fill();
    circle(ctx, x * r - 2, y * r - 2, r * 0.022);
    ctx.fillStyle = light;
    ctx.fill();
  }
  if (power >= EMBER_FROM) {
    ctx.strokeStyle = light;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.8;
    ctx.beginPath();
    for (const line of [[0.1, -0.75, 0.28, -0.45, 0.16, -0.22, 0.42, -0.02], [-0.75, 0.05, -0.48, 0.12, -0.36, -0.06],
      [-0.2, 0.5, -0.04, 0.72, -0.14, 0.92]]) {
      ctx.moveTo(line[0] * r, line[1] * r);
      for (let i = 2; i < line.length; i += 2) ctx.lineTo(line[i] * r, line[i + 1] * r);
    }
    ctx.stroke();
  }
}

function paintHalo(ctx, { glow }) {
  const r = BALL_UNIT * HALO_REACH;
  const gradient = ctx.createRadialGradient(0, 0, BALL_UNIT * 0.8, 0, 0, r);
  gradient.addColorStop(0, `${glow}b0`);
  gradient.addColorStop(0.35, `${glow}48`);
  gradient.addColorStop(1, `${glow}00`);
  ctx.fillStyle = gradient;
  ctx.fillRect(-r, -r, r * 2, r * 2);
}

// 正面を向いた輪と、横を向いた輪を交互に並べると鎖に見える
function paintRing(ctx, { dark, mid, light }) {
  ctx.lineWidth = 14;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.ellipse(0, 0, 17, 8, 0, 0, TURN);
  ctx.stroke();
  ctx.lineWidth = 7;
  ctx.strokeStyle = blend(mid, light, 0.25);
  ctx.stroke();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = light;
  ctx.beginPath();
  ctx.ellipse(0, -1, 17, 8, 0, Math.PI * 1.05, Math.PI * 1.95);
  ctx.stroke();
  ctx.strokeStyle = dark;
  ctx.beginPath();
  ctx.ellipse(0, 1.5, 17, 8, 0, Math.PI * 0.1, Math.PI * 0.9);
  ctx.stroke();
}

function paintBar(ctx, { mid, light }) {
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 13;
  ctx.beginPath();
  ctx.moveTo(-16, 0);
  ctx.lineTo(16, 0);
  ctx.stroke();
  ctx.strokeStyle = mid;
  ctx.lineWidth = 6;
  ctx.stroke();
  ctx.strokeStyle = light;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(-13, -1.5);
  ctx.lineTo(13, -1.5);
  ctx.stroke();
}

const looks = new Map();
// 1 つで約 1MB あるので、「記録」の一覧で全部描いても溜め込まないようにする
const LOOKS_CAP = 12;

// 転生前は威力の段で熱くなり、転生したあとは回数で姿が変わる
export function weaponLook(levels, rebirths = 0) {
  const at = Math.min(rebirths, BALL_FORMS.length * BALL_RANKS.length) - 1;
  const form = BALL_FORMS[at % BALL_FORMS.length];
  const rank = BALL_RANKS[Math.floor(at / BALL_FORMS.length)];
  const outfits = OUTFITS.filter((o) => o.rebirths <= rebirths).length;
  const key = form ? `form ${at} ${outfits}` : Math.min(levels.power, FULL_POWER);
  let look = looks.get(key);
  if (look) return look;
  const power = form ? 1 : Math.min(1, levels.power / FULL_POWER);
  const heat = form ?? heatAt(power);
  const square = (half, draw) => paint(half * 2, half * 2, draw);
  look = {
    power,
    cloth: form ? form.glow : power >= CLOTH_GOLD_POWER ? GOLD : BLADE_CYAN,
    glow: heat.glow,
    // null は虹色
    swirl: form?.swirl ? [...form.swirl, ...(rank ? [rank.swirl] : [])] : null,
    wear: wearOf(outfits),
    spikes: square(rank ? RANK_HALF : BALL_HALF, (ctx) => {
      if (rank) paintBlades(ctx, rank, BALL_UNIT);
      paintSpikes(ctx, heat);
      if (rank) paintRim(ctx, rank, BALL_UNIT);
    }),
    body: square(BALL_UNIT + 6, (ctx) => paintBody(ctx, heat, power)),
    halo: square(Math.ceil(BALL_UNIT * HALO_REACH), (ctx) => paintHalo(ctx, heat)),
    ring: paint(LINK_W, LINK_H, (ctx) => paintRing(ctx, rank?.metal ?? heat)),
    bar: paint(LINK_W, LINK_H, (ctx) => paintBar(ctx, rank?.metal ?? heat)),
  };
  if (looks.size >= LOOKS_CAP) looks.delete(looks.keys().next().value);
  looks.set(key, look);
  return look;
}

// 小さく描くので、縮めた 1 枚の絵にしておく。大きい絵を毎回縮めると重い
const KIN_UNIT = 30;
// 輪の半径がこれより小さいと（画面の論理 px）、鉄球も縮める
const KIN_FULL_REACH = 130;
let kin = { rebirths: 0, images: [] };

function kinImage(rebirths) {
  const { spikes, body } = weaponLook(null, rebirths);
  const half = Math.ceil(KIN_UNIT * RANK_REACH) + 4;
  return paint(half * 2, half * 2, (ctx) => {
    ctx.scale(KIN_UNIT / BALL_UNIT, KIN_UNIT / BALL_UNIT);
    for (const image of [spikes, body]) ctx.drawImage(image, -image.width / 2, -image.height / 2);
  });
}

// いまの姿の 1 つ前から、さかのぼって KIN_MOST 種。挑戦の前に描いておく
export function warmKin(rebirths) {
  if (kin.rebirths === rebirths) return;
  const newest = Math.min(rebirths, BALL_FORMS.length * BALL_RANKS.length);
  const kinds = rebirths < KIN_RINGS[0].from ? 0 : Math.min(KIN_MOST, newest - 1);
  kin = { rebirths, images: Array.from({ length: kinds }, (_, i) => kinImage(newest - 1 - i)) };
}

export const kinCounts = (rebirths) => KIN_RINGS.map(({ from, first, every }) => (rebirths < from ? 0 : Math.min(KIN_MOST, first + Math.floor((rebirths - from) / every))));

// 原点まわりの弧の帯。扇は重ならないので、切れ目ごとに濃さを変えて 1 回ずつ塗る
function fillBand(ctx, from, to, fromOuter, fromInner, toOuter, toInner) {
  const fromCos = Math.cos(from);
  const fromSin = Math.sin(from);
  const toCos = Math.cos(to);
  const toSin = Math.sin(to);
  const mid = (from + to) / 2;
  // 中ほどの点を弧の外側に置いて、折れ線の角を目立たなくする
  const bulge = 1 / Math.cos((to - from) / 2);
  const outer = ((fromOuter + toOuter) / 2) * bulge;
  const inner = ((fromInner + toInner) / 2) * bulge;
  ctx.beginPath();
  ctx.moveTo(fromCos * fromOuter, fromSin * fromOuter);
  ctx.quadraticCurveTo(Math.cos(mid) * outer, Math.sin(mid) * outer, toCos * toOuter, toSin * toOuter);
  ctx.lineTo(toCos * toInner, toSin * toInner);
  ctx.quadraticCurveTo(Math.cos(mid) * inner, Math.sin(mid) * inner, fromCos * fromInner, fromSin * fromInner);
  ctx.fill();
}

// ctx は鉄球の向きに回してあるので、尾は角度 0 から負の向きへ伸びる
function drawTrail(ctx, span, reach, radius, look, strength, grip) {
  ctx.fillStyle = look.glow;
  for (let i = 0; i < TRAIL_SLICES; i += 1) {
    const near = 1 - i / TRAIL_SLICES;
    const next = 1 - (i + 1) / TRAIL_SLICES;
    const to = -(span * i) / TRAIL_SLICES;
    const from = -(span * (i + 1)) / TRAIL_SLICES;
    const wide = radius * near ** 0.8;
    const thin = radius * next ** 0.8;
    ctx.globalAlpha = TRAIL_ALPHA * near ** 1.6 * strength;
    fillBand(ctx, from, to, reach + thin, reach - thin, reach + wide, reach - wide);
    ctx.globalAlpha = CORE_ALPHA * near ** 3 * strength;
    fillBand(ctx, from, to, reach + thin * 0.35, reach - thin * 0.35, reach + wide * 0.35, reach - wide * 0.35);
  }
  const end = reach - radius;
  if (end <= grip) return;
  for (let i = 0; i < FAN_SLICES; i += 1) {
    ctx.globalAlpha = FAN_ALPHA * (1 - i / FAN_SLICES) * strength;
    fillBand(ctx, (-span * 0.6 * (i + 1)) / FAN_SLICES, (-span * 0.6 * i) / FAN_SLICES, end, grip, end, grip);
  }
}

function drawEmbers(ctx, base, fx, run, weapon, look, angle, span, ball) {
  const { hero } = run;
  const amount = Math.round((EMBERS * (look.power - EMBER_FROM)) / (1 - EMBER_FROM));
  const { reach, ballRadius } = weapon;
  for (let j = 0; j < amount; j += 1) {
    const age = (fx.clock * (0.025 + 0.004 * (j % 3)) + j * 0.618 + ball * 0.27) % 1;
    const at = angle - span * age * 0.85;
    const radius = reach + Math.sin(j * 12.9 + ball) * ballRadius * (0.6 + age);
    ctx.globalAlpha = (1 - age) * 0.9;
    placeAt(ctx, base, hero.x + Math.cos(at) * radius, hero.y + Math.sin(at) * radius - age * 8, 0,
      (0.4 + ballRadius * 0.022) * (1 - age * 0.6));
    stamp(ctx, sprites.dotGold);
  }
}

// 鎖は回転の後ろへ反る。当たりは直線なので、ずれは鉄球の半径の半分まで
function drawChain(ctx, base, run, weapon, look, angle) {
  const { hero } = run;
  const { reach, ballRadius, spin, grip } = weapon;
  const length = reach - ballRadius * 0.9 - grip;
  if (length <= 0) return;
  const wanted = Math.min(18, Math.max(9, 6 + ballRadius * 0.45));
  const links = Math.max(2, Math.min(MAX_LINKS, Math.round(length / wanted)));
  const pitch = length / links;
  const long = pitch * LINK_OVERLAP;
  const thick = Math.min(long * 0.62, 6 + ballRadius * 0.13);
  const sag = ballRadius * 0.5 * Math.min(1, 0.4 + spin * 2);
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  for (let i = 0; i < links; i += 1) {
    const t = (i + 0.5) / links;
    const along = grip + length * t;
    const back = -sag * Math.sin(Math.PI * t);
    const slope = (-sag * Math.PI * Math.cos(Math.PI * t)) / length;
    placeAt(ctx, base, hero.x + cos * along - sin * back, hero.y + sin * along + cos * back, angle + Math.atan(slope),
      long / 40, thick / 24);
    ctx.drawImage(i % 2 ? look.bar : look.ring, -LINK_W / 2, -LINK_H / 2);
  }
}

function drawBall(ctx, base, run, weapon, look, angle, alpha = 1) {
  const { hero } = run;
  const { reach, ballRadius } = weapon;
  const x = hero.x + Math.cos(angle) * reach;
  const y = hero.y + Math.sin(angle) * reach;
  const scale = ballRadius / BALL_UNIT;
  // 下に落ちる影で、重く浮いている感じを出す
  placeAt(ctx, base, x + ballRadius * 0.25, y + ballRadius * 0.45, 0, scale * 1.08);
  ctx.globalAlpha = 0.4 * alpha;
  ctx.fillStyle = INK;
  circle(ctx, 0, 0, BALL_UNIT);
  ctx.fill();
  ctx.globalAlpha = (0.55 + look.power * 0.25) * alpha;
  ctx.globalCompositeOperation = 'lighter';
  placeAt(ctx, base, x, y, 0, scale);
  ctx.drawImage(look.halo, -look.halo.width / 2, -look.halo.height / 2);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = alpha;
  placeAt(ctx, base, x, y, angle, scale);
  ctx.drawImage(look.spikes, -look.spikes.width / 2, -look.spikes.height / 2);
  placeAt(ctx, base, x, y, 0, scale);
  ctx.drawImage(look.body, -look.body.width / 2, -look.body.height / 2);
  ctx.globalAlpha = 1;
}

// 描く大きさに置き換えた武器。grip は、大きく描いた主人公の手の位置
function drawnWeapon(run, s) {
  const { reach, ball, offScreen } = shownWeapon(run, s);
  return { ...run.weapon, reach, ballRadius: ball, offScreen, grip: (GRIP * heroScale(s)) / s };
}

// 主人公を隠さないように、円盤と画面をなぎ払う光は主人公より先に描く
export function drawWhirl(ctx, base, fx, run, look, calm) {
  if (fx.defeatAge >= 0) return;
  const s = scaleOf(run);
  const weapon = drawnWeapon(run, s);
  const tier = speedTier(weapon.spin);
  // 最高速では何色にも染める。転生したあとは鉄球の姿の色で、転生ごとに画面の色が変わる
  const swirl = tier === 3 && !calm ? look.swirl ?? RAINBOW : [look.glow];
  if (weapon.offScreen) drawBeams(ctx, base, fx.clock, weapon.count * 2, 900 / s, swirl, calm);
  if (tier >= 2) drawDisc(ctx, base, fx.clock, Math.min(weapon.reach + weapon.ballRadius, DISC_REACH / s), swirl);
}

// 怒りは、見えている鉄球に重ねる
function drawRageBalls(ctx, base, fx, run) {
  if (!(run.rage > 0)) return;
  const s = scaleOf(run);
  const drawn = drawnWeapon(run, s);
  // 円盤の速さになる頃は怒りがほぼ続くので、転生で変わる鉄球の姿を隠さないように、炎と光だけを、鉄球の後ろに描く
  const orbiting = speedTier(drawn.spin) >= 2;
  const { count, reach, ballRadius } = orbiting ? orbitOf(run, drawn) : drawn;
  const { hero } = run;
  const angle = shownAngle(fx, run);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  placeAt(ctx, base, 0, 0);
  for (let k = 0; k < Math.min(count, RAGE_CAP); k += 1) {
    const at = angle + (k * TURN) / count;
    drawRage(ctx, {
      x: hero.x + Math.cos(at) * reach, y: hero.y + Math.sin(at) * reach, r: Math.max(ballRadius, MIN_RAGE_R / s),
      ratio: run.rage / run.rageMax, pulse: fx.skills.rageAge, clock: fx.clock, veins: !orbiting,
    });
  }
  ctx.globalAlpha = 1;
}

// 見えている鉄球の向き
export const shownAngle = (fx, run) => (speedTier(run.weapon.spin) >= 2 ? fx.clock * ORBIT_TURN : run.angle);

// 円盤の縁に載せて見せる武器の大きさと数
function orbitOf(run, weapon) {
  const s = scaleOf(run);
  const [least, most] = ORBIT_SIZE;
  const ballRadius = Math.max(least / s, Math.min((most * giantScale(run)) / s, weapon.ballRadius));
  const edge = Math.min(weapon.reach + weapon.ballRadius, DISC_REACH / s);
  return { ...weapon, ballRadius, reach: Math.max(weapon.grip + ballRadius, edge - ballRadius * 0.6), spin: 0.3, count: Math.min(weapon.count, ORBIT_BALLS) };
}

function drawKin(ctx, base, fx, run, orbit) {
  const { hero } = run;
  const s = scaleOf(run);
  const { images } = kin;
  if (images.length === 0) return;
  const counts = kinCounts(kin.rebirths);
  for (let ring = 0; ring < KIN_RINGS.length; ring += 1) {
    const { at, size, turn } = KIN_RINGS[ring];
    const count = counts[ring];
    const reach = orbit.reach * at;
    // 小さい見本では、主人公を隠さないように輪に合わせて縮める
    const scale = (size * Math.min(1, (orbit.reach * s) / KIN_FULL_REACH)) / s / KIN_UNIT;
    for (let k = 0; k < count; k += 1) {
      const angle = fx.clock * ORBIT_TURN * turn + (k * TURN) / count;
      const image = images[k % images.length];
      placeAt(ctx, base, hero.x + Math.cos(angle) * reach, hero.y + Math.sin(angle) * reach, angle, scale);
      ctx.drawImage(image, -image.width / 2, -image.height / 2);
    }
  }
}

// 円盤に見える速さでは、本当の角度で描くとちらつくので、円盤の縁に載せてゆっくり回す
function drawOrbit(ctx, base, fx, run, weapon, look) {
  const orbit = orbitOf(run, weapon);
  const { count } = orbit;
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  drawKin(ctx, base, fx, run, orbit);
  for (let k = 0; k < count; k += 1) {
    const angle = shownAngle(fx, run) + (k * TURN) / count;
    drawChain(ctx, base, run, orbit, look, angle);
    drawBall(ctx, base, run, orbit, look, angle);
  }
}

export function drawWeapon(ctx, base, fx, run, look) {
  if (fx.defeatAge >= 0) return;
  const { hero, angle } = run;
  const weapon = drawnWeapon(run, scaleOf(run));
  const { count, reach, ballRadius, visual, grip, spin } = weapon;
  if (speedTier(spin) >= 2) {
    drawRageBalls(ctx, base, fx, run);
    drawOrbit(ctx, base, fx, run, weapon, look);
    return;
  }
  const fast = speedTier(spin) === 1;
  const spacing = TURN / count;
  // 一掃の 1 段目は、尾が伸びて明るくなる
  const sweep = fx.tierGlow[0];
  const burst = burstOf(fx, 1);
  const span = fast ? spacing
    : Math.min(spacing, (TRAIL_BASE + TRAIL_PER_AFTERIMAGE * visual.afterimages) * (1 + sweep * 0.5 + burst * 0.5));
  // 大きい鉄球ほど尾の面積が増えるので薄くする
  const strength = Math.max(0.3, (1 - DIM_PER_BALL * (count - 1)) * Math.min(1, 1 - (ballRadius - WEAPON.ballRadius) * 0.008));

  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < count; k += 1) {
    placeAt(ctx, base, hero.x, hero.y, angle + k * spacing);
    drawTrail(ctx, span, reach, ballRadius, look, strength * (1 + sweep * 0.45 + burst * 0.6), grip);
    if (sweep <= 0) continue;
    ctx.strokeStyle = BLADE_LIGHT;
    ctx.lineCap = 'round';
    ctx.lineWidth = 2 + burst * 4;
    for (const [part, alpha] of [[1, 0.3], [0.5, 0.55]]) {
      ctx.globalAlpha = Math.min(1, sweep * alpha * (1 + burst));
      ctx.beginPath();
      ctx.arc(0, 0, reach + ballRadius * 0.6, -span * part, 0);
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  for (let k = 0; k < count; k += 1) drawChain(ctx, base, run, weapon, look, angle + k * spacing);
  const swollen = run.rage > 0 ? { ...weapon, ballRadius: ballRadius * rageBallScale(fx.skills.rageAge) } : weapon;
  for (let k = 0; k < count; k += 1) {
    if (fast) {
      const gap = Math.min(spin * 0.7, spacing / (GHOSTS + 1));
      for (let ghost = GHOSTS; ghost > 0; ghost -= 1) {
        drawBall(ctx, base, run, weapon, look, angle + k * spacing - ghost * gap, 0.5 * (1 - ghost / (GHOSTS + 1)));
      }
    }
    drawBall(ctx, base, run, swollen, look, angle + k * spacing);
  }
  ctx.globalCompositeOperation = 'lighter';
  for (let k = 0; k < count; k += 1) drawEmbers(ctx, base, fx, run, weapon, look, angle + k * spacing, span, k);
  ctx.globalCompositeOperation = 'source-over';
  ctx.globalAlpha = 1;
  drawRageBalls(ctx, base, fx, run);
}
