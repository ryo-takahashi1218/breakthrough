import { BALL_NAMES, OUTFITS } from '../sim/data.js';
import { newSave } from '../sim/meta.js';
import { createRun } from '../sim/run.js';
import { placeAt } from './draw/base.js';
import { drawHero } from './draw/hero.js';
import { weaponLook } from './draw/weapon.js';
import { createEffects } from './effects.js';

const COLUMNS = 6;
const CELL_W = 60;
const CELL_H = 68;
const PIXEL_RATIO = 2;
// 刃の長い姿も、隣のますと下の文字にかからない大きさにする
const BALL_SCALE = 0.23;
const BALL_REACH = 29;
const HERO_SCALE = 1;
// 後ろに輪や大きな翼がある装いは、ますに収まるように縮める
const heroScale = ({ wear }) => HERO_SCALE * (wear.orbit ? 0.68 : wear.twin ? 0.76 : wear.rays || wear.dragon ? 0.86 : 1);
// 鉄球の姿は 12 種で一巡する。まだ先のものは、次に開くものがある段までを見せる
const BALL_ROUND = 12;
const LABEL_FONT = '700 10px sans-serif';
const PLACE = { k: 1, x: 0, y: 0 };

function sheet(canvas, count) {
  const rows = Math.ceil(count / COLUMNS);
  canvas.width = COLUMNS * CELL_W * PIXEL_RATIO;
  canvas.height = rows * CELL_H * PIXEL_RATIO;
  const ctx = canvas.getContext('2d');
  ctx.textAlign = 'center';
  return ctx;
}

// 1 ますずつ、開いた姿か「？」と、開く転生の回数を描く
function fill(canvas, needs, rebirths, draw) {
  const ctx = sheet(canvas, needs.length);
  needs.forEach((need, i) => {
    PLACE.k = PIXEL_RATIO;
    PLACE.x = ((i % COLUMNS) + 0.5) * CELL_W * PIXEL_RATIO;
    PLACE.y = (Math.floor(i / COLUMNS) * CELL_H + 29) * PIXEL_RATIO;
    const have = need <= rebirths;
    placeAt(ctx, PLACE, 0, 0);
    if (!have) {
      ctx.fillStyle = '#171b33';
      ctx.beginPath();
      ctx.arc(0, 0, 19, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#4a5380';
      ctx.font = '900 20px sans-serif';
      ctx.fillText('？', 0, 7);
    }
    ctx.font = LABEL_FONT;
    ctx.fillStyle = have ? '#ffd76a' : '#7a809e';
    ctx.fillText(`${need} 回`, 0, 37);
    if (have) draw(ctx, need);
    ctx.globalAlpha = 1;
  });
}

// 転生で集めた鉄球の姿と装い
export function createGallery(root) {
  const [balls, wears] = root.querySelectorAll('canvas');
  const [ballCount, wearCount] = root.querySelectorAll('b');
  const { levels } = newSave();
  const run = createRun(0, levels, 1);
  run.walking = true;
  run.angle = 0.6;
  const effects = createEffects(1, { x: 0, y: 0 });
  const outfitNeeds = OUTFITS.map(({ rebirths }) => rebirths);
  const ballNeeds = BALL_NAMES.map((_, i) => i + 1);
  const countOf = (needs, rebirths) => `${needs.filter((need) => need <= rebirths).length} / ${needs.length}`;

  return {
    show({ rebirths }) {
      ballCount.textContent = countOf(ballNeeds, rebirths);
      wearCount.textContent = countOf(outfitNeeds, rebirths);
      const near = (Math.floor(rebirths / BALL_ROUND) + 1) * BALL_ROUND;
      fill(balls, ballNeeds.slice(0, near), rebirths, (ctx, need) => {
        const look = weaponLook(levels, need);
        placeAt(ctx, PLACE, 0, 0, 0, Math.min(BALL_SCALE, (BALL_REACH * 2) / look.spikes.width));
        for (const image of [look.spikes, look.body]) ctx.drawImage(image, -image.width / 2, -image.height / 2);
      });
      fill(wears, outfitNeeds, rebirths, (ctx, need) => {
        const look = weaponLook(levels, need);
        const base = { k: PLACE.k * heroScale(look), x: 0, y: 0 };
        base.x = PLACE.x - run.hero.x * base.k;
        base.y = PLACE.y - run.hero.y * base.k;
        drawHero(ctx, base, effects, run, look);
      });
    },
  };
}
