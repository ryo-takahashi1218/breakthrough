import { BLADE_CYAN, BLADE_LIGHT, GOLD, GOLD_DEEP, INK, MONSTER_BODIES, STAGE_RIMS, withAlpha } from './palette.js';

const SPRITE_SCALE = 2.5;
const SHEET_SIZE = 1024;
const SHEET_GAP = 2;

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

const chunk = (color) => makeSprite(8, 8, (ctx) => {
  ctx.fillStyle = color;
  ctx.strokeStyle = INK;
  ctx.beginPath();
  ctx.arc(0, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
});

export const sprites = {
  sparkCyan: spark(BLADE_CYAN),
  sparkGold: spark(GOLD),
  dotCyan: glowDot(BLADE_CYAN),
  dotGold: glowDot(GOLD),
  dotWhite: glowDot(BLADE_LIGHT),
  dotHeal: glowDot('#7dffb0'),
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

// ステージごとの、砕けたモンスターの粒
export const stageSprites = STAGE_RIMS.map((rim, i) => ({ rim: glowDot(rim), chunk: chunk(MONSTER_BODIES[i]) }));
layoutSheet();
sheetSprites.forEach(paintSprite);
