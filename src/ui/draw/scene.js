import { ENEMY_CAP, HERO, stageAt } from '../../sim/data.js';
import { HIT_FLASH_TICKS, crackStage } from '../effects.js';
import { GOLD, HURT, INK, bossNameOf, rimOf } from '../palette.js';
import { BURST_COLOR, drawAirSkills, drawFlying, drawGoldAuras, drawGroundSkills, drawHeroSkills, drawStates, drawStormTint } from '../skill-effects.js';
import { sprites } from '../sprites.js';
import { paintBackground, paintEdge } from './background.js';
import { placeAt, stamp } from './base.js';
import { CREST_WIDTH, crestOf, drawCrest } from './crest.js';
import { drawHero, drawHeroHp, drawReach } from './hero.js';
import { createBossCracks, createCracks, createMonsterSprites, drawMonster } from './monsters.js';
import { drawBanner, drawBreakText, drawFinaleText, drawScreenLight, drawShockwaves } from './overlays.js';
import { drawSweepGround, drawSweepTint } from './sweep.js';
import { drawWeapon, drawWhirl } from './weapon.js';
import { paint } from './paint-kit.js';
import { prepareGlows } from './skills.js';
import { drawShellSpawn, prepareSkills2, spawnOf } from './skills2.js';
import { prepareSkills3 } from './skills3.js';
import { backScale, foeBoost, heroScale, scaleOf, shownWeapon, zoom } from './camera.js';
import { drawNumbers } from './numbers.js';

const GEM_FADE_TICKS = 3;
const SQUASH = 0.28;
const LEAN_PER_X = 0.0022;
const MAX_LEAN = 0.28;
const WALL_BAR_WIDTH = 52;
const WALL_BAR_TOP = -33;
// 当たりの半径より絵が低いので、大きくして下げないと、離れた所で噛まれて見える
const WALL_SCALE = 1.25;
const LORD_SCALE = 1.8;
const WALL_DROP = 23;
const SPAWN_SCALE = 0.74;
const GILD_ALPHA = 0.48;

const monsterArt = new Map();
// 1 ステージ分で約 1MB あるので、先へ進んでも増え続けないようにする。金色は元の絵と 2 つで 1 組
const ART_CAP = 8;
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
  const { round } = stageAt(stage);
  const crested = kind === 'boss' && round > 0;
  const scale = (crested ? width / (CREST_WIDTH * 0.86) : kind === 'boss' ? width / 86 : width / 62) * ratio;
  ctx.scale(scale, scale);
  if (crested) drawCrest(ctx, round, 1, 0);
  drawMonster(ctx, artOf(stageAt(stage)), kind, { crack: kind === 'boss' ? bossCrack(rest) : null });
  const crack = kind === 'wall' && wallCrack(rest);
  if (crack) drawMonster(ctx, { wall: crack }, 'wall');
}

export function artOf(stage, golden = false) {
  const key = `${stage.monsterIndex} ${rimOf(stage)} ${stage.lord} ${golden}`;
  let art = monsterArt.get(key);
  if (art) return art;
  art = golden ? gild(artOf(stage)) : createMonsterSprites(stage.monsterIndex, rimOf(stage), stage.lord);
  if (monsterArt.size >= ART_CAP) monsterArt.delete(monsterArt.keys().next().value);
  monsterArt.set(key, art);
  return art;
}

// お宝ラッシュの、金色の姿
function gild(art) {
  return Object.fromEntries(Object.entries(art).map(([name, sprite]) => {
    const { width, height } = sprite.image;
    return [name, { ...sprite, image: paint(width, height, (ctx) => {
      ctx.drawImage(sprite.image, -width / 2, -height / 2);
      ctx.globalCompositeOperation = 'source-atop';
      ctx.globalAlpha = GILD_ALPHA;
      ctx.fillStyle = GOLD;
      ctx.fillRect(-width / 2, -height / 2, width, height);
    }) }];
  }));
}

// 金のモンスターの姿。明るさを残して色だけを金に替えるので、縁まで金になり、群れの中でも見分けられる
const goldArt = new WeakMap();
export function goldOf(art) {
  let gold = goldArt.get(art);
  if (gold) return gold;
  const { width, height } = art.monster.image;
  gold = { ...art, monster: { ...art.monster, image: paint(width, height, (ctx) => {
    const copy = () => ctx.drawImage(art.monster.image, -width / 2, -height / 2);
    copy();
    ctx.fillStyle = GOLD;
    ctx.globalCompositeOperation = 'color';
    ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 0.3;
    ctx.fillRect(-width / 2, -height / 2, width, height);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'destination-in';
    copy();
  }) } };
  goldArt.set(art, gold);
  return gold;
}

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

// 組み合ったボスは、主人公と重ならないように上へずらして描く。当たりの位置は変えない
const CLOSE_FROM = 150;
const CLOSE_AT = 60;
const bossScale = (run, boost) => (run.stage.lord !== null ? LORD_SCALE : boost);
function bossLift(enemy, scale) {
  const near = Math.max(0, Math.min(1, (CLOSE_FROM - (HERO.y - enemy.y)) / (CLOSE_FROM - CLOSE_AT)));
  return near * enemy.r * scale * 0.8;
}

// bosses が false ならボスのほかを、true ならボスだけを描く
function drawMonsters(ctx, base, fx, run, order, bosses) {
  const { enemies } = run;
  const art = artOf(run.stage, run.special === 'treasure');
  const boost = foeBoost(scaleOf(run));
  if (!bosses) sortByY(order, enemies);
  for (const i of order) {
    const enemy = enemies[i];
    const seen = fx.enemyViews[i];
    if (!enemy.alive || seen.swept || (enemy.kind === 'boss') !== bosses) continue;
    const { kind } = enemy;
    const look = enemy.gold && kind === 'monster' ? goldOf(art) : art;
    const size = kind === 'monster' ? 1 : 0.35;
    const hit = seen.flash > (kind === 'monster' ? 0 : HIT_FLASH_TICKS - 3);
    const wall = kind === 'wall';
    if (enemy.fromShell && kind === 'monster') {
      placeAt(ctx, base, 0, 0);
      ctx.globalAlpha = 1;
      drawShellSpawn(ctx, spawnOf(look), { x: enemy.x, y: enemy.y, age: fx.wallTicks - seen.born, clock: fx.clock, scale: SPAWN_SCALE * boost });
      continue;
    }
    const scale = wall ? WALL_SCALE : (bosses ? bossScale(run, boost) : boost) * (enemy.stack > 1 ? 1 + Math.min(0.6, Math.log10(enemy.stack) * 0.3) : 1);
    placeAt(ctx, base, enemy.x, enemy.y + (wall ? WALL_DROP : bosses ? -bossLift(enemy, scale) : 0));
    if (kind === 'boss') drawCrest(ctx, run.stage.round, scale, fx.clock);
    drawMonster(ctx, look, kind, {
      scale,
      hit,
      squash: (seen.flash / HIT_FLASH_TICKS) * SQUASH * size,
      lean: Math.max(-MAX_LEAN, Math.min(MAX_LEAN, (HERO.x - enemy.x) * LEAN_PER_X)) + Math.sin(fx.clock * 0.09 + i * 2.3) * 0.08 * size,
      bob: Math.sin(fx.clock * 0.16 + i * 1.7) * 1.4,
      crack: kind === 'boss' ? bossCrack(enemy.hp / enemy.maxHp) : null,
    });
    if (kind === 'wall') drawWallState(ctx, base, enemy, rimOf(run.stage));
  }
  ctx.globalAlpha = 1;
}

function drawParticles(ctx, base, particles, additive, boost) {
  for (const particle of particles) {
    if (particle.life <= 0 || particle.additive !== additive) continue;
    const rest = particle.life / particle.maxLife;
    ctx.globalAlpha = Math.min(1, rest * 1.6);
    if (particle.streak) {
      placeAt(ctx, base, particle.x, particle.y, Math.atan2(particle.vy, particle.vx), particle.size * (0.5 + rest) * boost, particle.size * boost);
    } else {
      placeAt(ctx, base, particle.x, particle.y, 0, particle.size * (0.45 + rest * 0.55) * boost);
    }
    stamp(ctx, particle.sprite);
  }
  ctx.globalAlpha = 1;
}

function drawShards(ctx, base, shards, size) {
  ctx.globalCompositeOperation = 'source-over';
  for (const shard of shards) {
    if (!shard.active) continue;
    const width = 0.35 + 0.65 * Math.abs(Math.cos(shard.spin));
    placeAt(ctx, base, shard.x, shard.y, 0.2, width * size * Math.min(1, (shard.age + 1) / GEM_FADE_TICKS), size);
    stamp(ctx, sprites.gem);
  }
}

export function createScene(view) {
  const { ctx, canvas } = view;
  const screen = { k: 1, x: 0, y: 0 };
  let background = null;
  let hurtEdge = null;
  let treasureEdge = null;
  const order = Int16Array.from({ length: ENEMY_CAP }, (_, i) => i);
  // 見本は、挑戦のカメラに関係なく決まった大きさで描く
  const cameraOf = (run) => (view.fixed ? 1 : scaleOf(run));

  return {
    prepare(run) {
      const back = backScale(cameraOf(run));
      const originX = view.originX + HERO.x * (view.k / view.pixelRatio) * (1 - back);
      const originY = view.originY + HERO.y * (view.k / view.pixelRatio) * (1 - back);
      background = paintBackground({ ...view, k: view.k * back, originX, originY }, run.stage.scene, run.stage.round);
      hurtEdge = paintEdge(view, HURT);
      treasureEdge = run.special === 'treasure' ? paintEdge(view, GOLD) : null;
      prepareGlows(BURST_COLOR);
      prepareSkills3();
      prepareSkills2(run.stage.monsterIndex);
      const art = artOf(run.stage, run.special === 'treasure');
      spawnOf(art);
      if (run.stats['gold.chance'] > 0) spawnOf(goldOf(art));
      crestOf(run.stage.round);
    },
    // calm のときは、揺れと全画面の光を出さない
    draw(fx, run, look, calm) {
      const shake = calm ? 0 : fx.shake * view.k;
      const shakeX = Math.sin(fx.wallTicks * 2.3) * shake;
      const shakeY = Math.cos(fx.wallTicks * 3.1) * shake;
      screen.k = view.k;
      screen.x = view.originX * view.pixelRatio + shakeX;
      screen.y = view.originY * view.pixelRatio + shakeY;
      const s = cameraOf(run);
      const seen = view.fixed ? { ...run, view: undefined } : run;
      const world = zoom(screen, s);
      const hero = zoom(screen, heroScale(s));
      const rim = rimOf(run.stage);

      ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      background.draw(ctx, (run.walked * s) / backScale(s), shakeX, shakeY);
      // 手前に描くと敵も鉄球もくすむので、背景のすぐ上に置く
      if (treasureEdge) {
        ctx.globalAlpha = calm ? 0.42 : 0.42 + Math.sin(fx.clock * 0.08) * 0.1;
        ctx.drawImage(treasureEdge, 0, 0, canvas.width, canvas.height);
        ctx.globalAlpha = 1;
      }
      if (!calm) drawSweepTint(ctx, canvas, fx, rim);
      if (!calm) drawStormTint(ctx, canvas, fx, run);
      if ((run.weapon.reach + run.weapon.ballRadius) * s < 400) drawReach(ctx, world, run);
      drawSweepGround(ctx, world, fx, seen);
      drawGroundSkills(ctx, world, fx, s);
      drawGoldAuras(ctx, world, fx, run);
      drawMonsters(ctx, world, fx, seen, order, false);
      drawStates(ctx, world, fx, run, foeBoost(s));
      drawWhirl(ctx, world, fx, seen, look, calm);
      drawWeapon(ctx, world, fx, seen, look);
      const boost = foeBoost(s);
      ctx.globalCompositeOperation = 'source-over';
      drawParticles(ctx, world, fx.particles, false, boost);
      ctx.globalCompositeOperation = 'lighter';
      drawParticles(ctx, world, fx.particles, true, boost);
      drawShockwaves(ctx, world, fx.finale);
      ctx.globalCompositeOperation = 'source-over';
      const shown = shownWeapon(seen, s);
      drawHeroSkills(ctx, hero, fx, { ...run, weapon: { ...run.weapon, reach: (shown.reach * s) / heroScale(s), ballRadius: shown.ball } });
      drawAirSkills(ctx, world, fx, s);
      drawFlying(ctx, world, seen, s);
      // 火花と円盤の光に埋もれないように、ボスは技より手前に描く
      drawMonsters(ctx, world, fx, seen, order, true);
      drawStates(ctx, world, fx, run, boost, (enemy) => bossLift(enemy, bossScale(run, boost)));
      // 噛みつく敵への火花や稲妻が主人公に重なるので、技より手前に描く
      drawHero(ctx, hero, fx, run, look);
      drawShards(ctx, world, fx.shards, 1 / s);
      drawHeroHp(ctx, hero, fx, run);
      drawNumbers(ctx, screen, fx.numbers, run.stage.shift);
      drawBreakText(ctx, screen, fx, s);
      drawBanner(ctx, screen, fx, rim, bossNameOf(run.stage));
      drawScreenLight(ctx, canvas, fx, hurtEdge, calm);
      drawFinaleText(ctx, screen, fx.finale);
    },
  };
}
