import { TSUBU_RADIUS, BOSS_RADIUS } from '../sim/data.js';
import { BLADE_CYAN, BLADE_LIGHT, GOLD, GOLD_DEEP, INK, STAGE_RIMS, TSUBU_BODY, TSUBU_CHUNK, withAlpha } from './palette.js';

const SPRITE_SCALE = 2.5;
const SHEET_SIZE = 1024;
const SHEET_GAP = 2;
const RIM_WIDTH = 2;
const TSUBU_HALO = 1.9;
const BOSS_HALO = 1.9;
const HIT_BODY = '#ffffff';
const EYE_LIGHT = '#fffdf2';

// 絵ごとに別の canvas から貼ると遅いので、全部を 1 枚に並べ、範囲を指定して貼る
const sheet = document.createElement('canvas');
sheet.width = SHEET_SIZE;
sheet.height = SHEET_SIZE;
const sheetCtx = sheet.getContext('2d');
const sheetSprites = [];

function makeSprite(w, h, paint) {
  const sprite = { image: sheet, x: 0, y: 0, sw: Math.ceil(w * SPRITE_SCALE), sh: Math.ceil(h * SPRITE_SCALE), w, h, paint };
  sheetSprites.push(sprite);
  return sprite;
}

// 作った順に詰めると 1024 に収まらないので、背の高い絵から並べる
function layoutSheet() {
  const cursor = { x: 0, y: 0, rowHeight: 0 };
  for (const sprite of [...sheetSprites].sort((a, b) => b.sh - a.sh)) {
    const { sw, sh } = sprite;
    if (cursor.x + sw > SHEET_SIZE) {
      cursor.x = 0;
      cursor.y += cursor.rowHeight + SHEET_GAP;
      cursor.rowHeight = 0;
    }
    if (sw > SHEET_SIZE || cursor.y + sh > SHEET_SIZE) throw new Error('絵が 1 枚のシートに収まりません');
    Object.assign(sprite, { x: cursor.x, y: cursor.y });
    cursor.x += sw + SHEET_GAP;
    cursor.rowHeight = Math.max(cursor.rowHeight, sh);
  }
}

function paintSprite({ x, y, sw, sh, paint }) {
  sheetCtx.save();
  sheetCtx.beginPath();
  sheetCtx.rect(x, y, sw, sh);
  sheetCtx.clip();
  sheetCtx.clearRect(x, y, sw, sh);
  sheetCtx.translate(x + sw / 2, y + sh / 2);
  sheetCtx.scale(SPRITE_SCALE, SPRITE_SCALE);
  paint(sheetCtx);
  sheetCtx.restore();
}

function glow(ctx, radius, stops) {
  const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, radius);
  for (const [at, color] of stops) gradient.addColorStop(at, color);
  ctx.fillStyle = gradient;
  ctx.fillRect(-radius, -radius, radius * 2, radius * 2);
}

const paintDot = (ctx, color) => {
  glow(ctx, 6.5, [[0, '#ffffff'], [0.27, color], [0.55, withAlpha(color, 0.4)], [1, withAlpha(color, 0)]]);
};
const glowDot = (color) => makeSprite(13, 13, (ctx) => paintDot(ctx, color));

const spark = (color) => makeSprite(32, 8, (ctx) => {
  ctx.scale(4, 1);
  glow(ctx, 4, [[0, withAlpha(color, 0.9)], [0.5, withAlpha(color, 0.35)], [1, withAlpha(color, 0)]]);
  ctx.scale(0.25, 1);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(-13, 0);
  ctx.lineTo(7, -1.2);
  ctx.lineTo(14, 0);
  ctx.lineTo(7, 1.2);
  ctx.fill();
});

function blob(radius, halo, rimOf, body) {
  const size = radius * halo * 2;
  return makeSprite(size, size, (ctx) => {
    const rim = rimOf();
    glow(ctx, radius * halo, [[0, withAlpha(rim, 0.55)], [1 / halo, withAlpha(rim, 0.5)], [1.25 / halo, withAlpha(rim, 0.2)], [1, withAlpha(rim, 0)]]);
    ctx.fillStyle = rim;
    ctx.beginPath();
    ctx.arc(0, 0, radius + RIM_WIDTH, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.clip();
    glow(ctx, radius, [[0, withAlpha(rim, 0)], [0.6, withAlpha(rim, 0.05)], [1, withAlpha(rim, 0.55)]]);
  });
}

function spikedBlob(rimOf, body) {
  const size = BOSS_RADIUS * BOSS_HALO * 2;
  return makeSprite(size, size, (ctx) => {
    const rim = rimOf();
    ctx.fillStyle = body;
    ctx.strokeStyle = rim;
    ctx.lineWidth = 4;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, BOSS_RADIUS, 0, Math.PI * 2);
    for (const [angle, height] of [[-2.2, 15], [-Math.PI / 2, 21], [-0.94, 15]]) {
      ctx.moveTo(Math.cos(angle - 0.27) * BOSS_RADIUS, Math.sin(angle - 0.27) * BOSS_RADIUS);
      ctx.lineTo(Math.cos(angle) * (BOSS_RADIUS + height), Math.sin(angle) * (BOSS_RADIUS + height));
      ctx.lineTo(Math.cos(angle + 0.27) * BOSS_RADIUS, Math.sin(angle + 0.27) * BOSS_RADIUS);
    }
    ctx.stroke();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(0, 0, BOSS_RADIUS, 0, Math.PI * 2);
    ctx.clip();
    glow(ctx, BOSS_RADIUS, [[0, withAlpha(rim, 0)], [0.55, withAlpha(rim, 0.08)], [1, withAlpha(rim, 0.6)]]);
  });
}

const eyes = (radius, colorOf, core = EYE_LIGHT) => makeSprite(radius * 2, radius * 1.4, (ctx) => {
  const color = colorOf();
  for (const side of [-1, 1]) {
    ctx.save();
    ctx.translate(side * radius * 0.38, 0);
    ctx.rotate(side * -0.35);
    ctx.fillStyle = withAlpha(color, 0.45);
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.34, radius * 0.42, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.ellipse(0, 0, radius * 0.2, radius * 0.3, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
});

const ink = () => INK;
const tsubuHitEyes = eyes(TSUBU_RADIUS, ink, INK);
const bossHitEyes = eyes(BOSS_RADIUS, ink, INK);

export const sprites = {
  sparkCyan: spark(BLADE_CYAN),
  sparkGold: spark(GOLD),
  dotCyan: glowDot(BLADE_CYAN),
  dotGold: glowDot(GOLD),
  dotWhite: glowDot(BLADE_LIGHT),
  dotHeal: glowDot('#7dffb0'),
  chunk: makeSprite(8, 8, (ctx) => {
    ctx.fillStyle = TSUBU_CHUNK;
    ctx.strokeStyle = INK;
    ctx.beginPath();
    ctx.arc(0, 0, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }),
  flash: makeSprite(40, 40, (ctx) => {
    glow(ctx, 20, [[0, 'rgba(255,255,255,1)'], [0.2, 'rgba(255,255,255,0.8)'], [0.45, withAlpha(BLADE_CYAN, 0.25)], [1, withAlpha(BLADE_CYAN, 0)]]);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const radius = i % 2 === 0 ? 19 : 3.5;
      ctx.lineTo(Math.cos((i * Math.PI) / 4) * radius, Math.sin((i * Math.PI) / 4) * radius);
    }
    ctx.fill();
  }),
  gem: makeSprite(24, 24, (ctx) => {
    glow(ctx, 12, [[0, withAlpha(GOLD, 0.75)], [0.45, withAlpha(GOLD, 0.35)], [1, withAlpha(GOLD, 0)]]);
    for (const [x, color] of [[-4, GOLD], [4, GOLD_DEEP]]) {
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.moveTo(0, -6);
      ctx.lineTo(x, 0);
      ctx.lineTo(0, 6);
      ctx.fill();
    }
    ctx.fillStyle = '#fffbe0';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(-4, 0);
    ctx.lineTo(0, -1);
    ctx.fill();
  }),
};

// ステージごとの絵は全部を並べるとシートに収まらないので、1 ステージ分の場所を描き直して使う
let stageRim = STAGE_RIMS[0];
const rimNow = () => stageRim;
const commonCount = sheetSprites.length;
const stageArt = {
  rim: stageRim,
  dot: makeSprite(13, 13, (ctx) => paintDot(ctx, stageRim)),
  tsubu: blob(TSUBU_RADIUS, TSUBU_HALO, rimNow, TSUBU_BODY),
  tsubuHit: blob(TSUBU_RADIUS, TSUBU_HALO, rimNow, HIT_BODY),
  tsubuEyes: eyes(TSUBU_RADIUS, rimNow),
  tsubuHitEyes,
  boss: spikedBlob(rimNow, TSUBU_BODY),
  bossHit: spikedBlob(rimNow, HIT_BODY),
  bossEyes: eyes(BOSS_RADIUS, rimNow),
  bossHitEyes,
  bossAura: makeSprite(150, 150, (ctx) => {
    glow(ctx, 75, [[0, withAlpha(stageRim, 0.6)], [0.35, withAlpha(stageRim, 0.5)], [0.55, withAlpha(stageRim, 0.16)], [1, withAlpha(stageRim, 0)]]);
  }),
};
layoutSheet();
sheetSprites.slice(0, commonCount).forEach(paintSprite);
let paintedStage = null;

// 返す絵は使い回すので、別のステージを求めると中身が入れ替わる
export function stageSprites(index) {
  if (index !== paintedStage) {
    paintedStage = index;
    stageRim = STAGE_RIMS[index];
    stageArt.rim = stageRim;
    sheetSprites.slice(commonCount).forEach(paintSprite);
  }
  return stageArt;
}
