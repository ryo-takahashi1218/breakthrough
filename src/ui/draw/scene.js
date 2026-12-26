import { sprites, stageSprites } from '../sprites.js';
import { paintBackground, paintHurtEdge } from './background.js';
import { placeAt, stamp } from './base.js';
import { drawBlade } from './blade.js';
import { drawHero, drawHeroHp, drawReach } from './hero.js';
import { drawBanner, drawFinaleText, drawScreenLight, drawShockwaves } from './overlays.js';
import { drawCorpses, drawEnemies } from './tsubu.js';

const GEM_FADE_TICKS = 3;

function drawParticles(ctx, base, particles, additive) {
  for (const particle of particles) {
    if (particle.life <= 0 || particle.additive !== additive) continue;
    const rest = particle.life / particle.maxLife;
    ctx.globalAlpha = Math.min(1, rest * 1.6);
    if (particle.streak) {
      placeAt(ctx, base, particle.x, particle.y, Math.atan2(particle.vy, particle.vx), particle.size * (0.5 + rest), particle.size);
    } else {
      placeAt(ctx, base, particle.x, particle.y, 0, particle.size * (0.45 + rest * 0.55));
    }
    stamp(ctx, particle.sprite);
  }
  ctx.globalAlpha = 1;
}

function drawShards(ctx, base, shards) {
  ctx.globalCompositeOperation = 'source-over';
  for (const shard of shards) {
    if (!shard.active) continue;
    const width = 0.35 + 0.65 * Math.abs(Math.cos(shard.spin));
    placeAt(ctx, base, shard.x, shard.y, 0.2, width * Math.min(1, (shard.age + 1) / GEM_FADE_TICKS), 1);
    stamp(ctx, sprites.gem);
  }
}

export function createScene(view) {
  const { ctx, canvas } = view;
  const base = { k: 1, x: 0, y: 0 };
  let background = null;
  let hurtEdge = null;

  return {
    prepare(stageIndex) {
      background = paintBackground(view, stageIndex);
      hurtEdge = paintHurtEdge(view);
    },
    // calm のときは、揺れと全画面の光を出さない
    draw(fx, run, look, calm) {
      const art = stageSprites(run.stageIndex);
      const shake = calm ? 0 : fx.shake * view.k;
      const shakeX = Math.sin(fx.wallTicks * 2.3) * shake;
      const shakeY = Math.cos(fx.wallTicks * 3.1) * shake;
      base.k = view.k;
      base.x = view.originX * view.pixelRatio + shakeX;
      base.y = view.originY * view.pixelRatio + shakeY;

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.drawImage(background.image, shakeX - background.margin, shakeY - background.margin);
      drawReach(ctx, base, run);
      drawEnemies(ctx, base, fx, run, art);
      drawCorpses(ctx, base, fx, art);
      drawHero(ctx, base, fx, run, look);
      ctx.globalCompositeOperation = 'lighter';
      drawBlade(ctx, base, fx, run, look);
      ctx.globalCompositeOperation = 'source-over';
      drawParticles(ctx, base, fx.particles, false);
      ctx.globalCompositeOperation = 'lighter';
      drawParticles(ctx, base, fx.particles, true);
      drawShockwaves(ctx, base, fx.finale);
      drawShards(ctx, base, fx.shards);
      drawHeroHp(ctx, base, fx, run);
      drawBanner(ctx, base, fx, art.rim);
      drawScreenLight(ctx, canvas, fx, hurtEdge, calm);
      drawFinaleText(ctx, base, fx.finale);
    },
  };
}
