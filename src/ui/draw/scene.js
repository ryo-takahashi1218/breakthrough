import { DESPAWN_Y, ENEMY_CAP, HERO, SPAWN_Y } from '../../sim/data.js';
import { HIT_FLASH_TICKS, crackStage } from '../effects.js';
import { INK, STAGE_RIMS } from '../palette.js';
import { drawAirSkills, drawGoldAuras, drawGroundSkills, drawHeroSkills, drawStormTint } from '../skill-effects.js';
import { sprites } from '../sprites.js';
import { paintBackground, paintHurtEdge } from './background.js';
import { placeAt, stamp } from './base.js';
import { drawHero, drawHeroHp, drawReach } from './hero.js';
import { createBossCracks, createCracks, createMonsterSprites, drawMonster } from './monsters.js';
import { drawBanner, drawBreakText, drawFinaleText, drawScreenLight, drawShockwaves } from './overlays.js';
import { drawSweepGround, drawSweepTint } from './sweep.js';
import { drawWeapon } from './weapon.js';

const GEM_FADE_TICKS = 3;
const SQUASH = 0.28;
const LEAN_PER_X = 0.0022;
const MAX_LEAN = 0.28;
const WALL_BAR_WIDTH = 52;
const WALL_BAR_TOP = -33;
// 当たりの半径より絵が低いので、大きくして下げないと、離れた所で噛まれて見える
const WALL_SCALE = 1.25;
const WALL_DROP = 23;
// 出る所と消える所が見える縦長の画面で、急に出たり消えたりしないようにする
const EDGE_FADE = 40;

const monsterArt = [];
let cracks = null;
let bossCracks = null;

function bossCrack(rest) {
  const stage = crackStage(rest);
  if (stage === 0) return null;
  bossCracks ??= createBossCracks();
  return bossCracks[stage - 1];
}

function wallCrack(rest) {
  if (rest >= 0.67) return null;
  cracks ??= createCracks();
  return cracks[rest < 0.34 ? 1 : 0];
}

// 結果の画面に出す、止められた相手の絵
export function drawFoe(canvas, { kind, stage, rest }) {
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const { width, height } = canvas.getBoundingClientRect();
  if (width <= 0) return;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  const ctx = canvas.getContext('2d');
  ctx.translate(canvas.width / 2, canvas.height / 2);
  const scale = (kind === 'boss' ? width / 86 : width / 62) * ratio;
  ctx.scale(scale, scale);
  drawMonster(ctx, artOf(stage), kind, { crack: kind === 'boss' ? bossCrack(rest) : null });
  const crack = kind === 'wall' && wallCrack(rest);
  if (crack) drawMonster(ctx, { wall: crack }, 'wall');
}

const artOf = (stage) => (monsterArt[stage] ??= createMonsterSprites(stage, STAGE_RIMS[stage]));

// 前の並びがほぼそのまま使えるので、挿入ソートが速い
function sortByY(order, enemies) {
  for (let i = 1; i < order.length; i += 1) {
    const index = order[i];
    const { y } = enemies[index];
    let at = i - 1;
    while (at >= 0 && enemies[order[at]].y > y) {
      order[at + 1] = order[at];
      at -= 1;
    }
    order[at + 1] = index;
  }
}

function drawWallState(ctx, base, enemy, rim) {
  const rest = enemy.hp / enemy.maxHp;
  placeAt(ctx, base, enemy.x, enemy.y + WALL_DROP, 0, WALL_SCALE);
  const crack = wallCrack(rest);
  if (crack) drawMonster(ctx, { wall: crack }, 'wall');
  ctx.fillStyle = INK;
  ctx.fillRect(-WALL_BAR_WIDTH / 2 - 1.5, WALL_BAR_TOP - 1.5, WALL_BAR_WIDTH + 3, 8);
  ctx.fillStyle = rim;
  ctx.fillRect(-WALL_BAR_WIDTH / 2, WALL_BAR_TOP, WALL_BAR_WIDTH * rest, 5);
}

const edgeAlpha = (y) => Math.max(0, Math.min(1, (y - SPAWN_Y) / EDGE_FADE, (DESPAWN_Y - y) / EDGE_FADE));

function drawMonsters(ctx, base, fx, run, order) {
  const { enemies, stageIndex } = run;
  const art = artOf(stageIndex);
  sortByY(order, enemies);
  for (const i of order) {
    const enemy = enemies[i];
    const seen = fx.enemyViews[i];
    if (!enemy.alive || seen.swept) continue;
    const { kind } = enemy;
    const size = kind === 'monster' ? 1 : 0.35;
    const hit = seen.flash > (kind === 'monster' ? 0 : HIT_FLASH_TICKS - 3);
    const wall = kind === 'wall';
    ctx.globalAlpha = edgeAlpha(enemy.y);
    placeAt(ctx, base, enemy.x, enemy.y + (wall ? WALL_DROP : 0));
    drawMonster(ctx, art, kind, {
      scale: wall ? WALL_SCALE : 1,
      hit,
      squash: (seen.flash / HIT_FLASH_TICKS) * SQUASH * size,
      lean: Math.max(-MAX_LEAN, Math.min(MAX_LEAN, (HERO.x - enemy.x) * LEAN_PER_X)) + Math.sin(fx.clock * 0.09 + i * 2.3) * 0.08 * size,
      bob: Math.sin(fx.clock * 0.16 + i * 1.7) * 1.4,
      crack: kind === 'boss' ? bossCrack(enemy.hp / enemy.maxHp) : null,
    });
    if (kind === 'wall') drawWallState(ctx, base, enemy, STAGE_RIMS[stageIndex]);
  }
  ctx.globalAlpha = 1;
}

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
  const order = Int16Array.from({ length: ENEMY_CAP }, (_, i) => i);

  return {
    prepare(stageIndex) {
      background = paintBackground(view, stageIndex);
      hurtEdge = paintHurtEdge(view);
    },
    // calm のときは、揺れと全画面の光を出さない
    draw(fx, run, look, calm) {
      const shake = calm ? 0 : fx.shake * view.k;
      const shakeX = Math.sin(fx.wallTicks * 2.3) * shake;
      const shakeY = Math.cos(fx.wallTicks * 3.1) * shake;
      base.k = view.k;
      base.x = view.originX * view.pixelRatio + shakeX;
      base.y = view.originY * view.pixelRatio + shakeY;

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      background.draw(ctx, run.walked, shakeX, shakeY);
      if (!calm) drawSweepTint(ctx, canvas, fx, STAGE_RIMS[run.stageIndex]);
      if (!calm) drawStormTint(ctx, canvas, fx, run);
      drawReach(ctx, base, run);
      drawSweepGround(ctx, base, fx, run);
      drawGroundSkills(ctx, base, fx);
      drawGoldAuras(ctx, base, fx, run);
      drawMonsters(ctx, base, fx, run, order);
      drawHero(ctx, base, fx, run, look);
      drawWeapon(ctx, base, fx, run, look);
      ctx.globalCompositeOperation = 'source-over';
      drawParticles(ctx, base, fx.particles, false);
      ctx.globalCompositeOperation = 'lighter';
      drawParticles(ctx, base, fx.particles, true);
      drawShockwaves(ctx, base, fx.finale);
      ctx.globalCompositeOperation = 'source-over';
      drawHeroSkills(ctx, base, fx, run);
      drawAirSkills(ctx, base, fx);
      drawShards(ctx, base, fx.shards);
      drawHeroHp(ctx, base, fx, run);
      drawBreakText(ctx, base, fx);
      drawBanner(ctx, base, fx, STAGE_RIMS[run.stageIndex], `おお${run.stage.monster}`);
      drawScreenLight(ctx, canvas, fx, hurtEdge, calm);
      drawFinaleText(ctx, base, fx.finale);
    },
  };
}
