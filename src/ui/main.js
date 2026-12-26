import { HERO, TICKS_PER_SECOND } from '../sim/data.js';
import { applyResult, buyUpgrade, newSave } from '../sim/meta.js';
import { resultOf } from '../sim/run.js';
import { createAttempt } from './attempt.js';
import { weaponLook } from './draw/weapon.js';
import { createScene, drawFoe } from './draw/scene.js';
import { createEnding } from './ending.js';
import { createHud } from './hud.js';
import { startLoop } from './loop.js';
import { createPreview } from './preview.js';
import { advanceSamples, canBuyAny, fillResult, flashBought, isFirstShopping, showStage, showUpgrades, stageButtons, upgradeButtons } from './result.js';
import { createSettings } from './settings.js';
import { eraseSave, loadSave, storeSave } from './storage.js';
import { createView } from './view.js';

const MAX_SEED = 2 ** 32;
const GUIDE_TICKS = 4 * TICKS_PER_SECOND;
const PREVIEW_SCALE = 0.48;
const params = new URLSearchParams(location.search);
const fixedSeed = params.has('seed') ? Number(params.get('seed')) : null;
const speed = Math.max(1, Math.floor(Number(params.get('speed'))) || 1);
const WALL_REACH = 2;
const ERASE_QUESTION = '進行を消して、最初からにしますか？';

const byId = (id) => document.getElementById(id);
const screens = { title: byId('title-screen'), run: byId('run-screen'), result: byId('result-screen'), ending: byId('ending-screen') };
const hudRoot = byId('hud');
const hud = createHud(hudRoot);
const view = createView({ canvas: byId('field'), screen: screens.run, area: byId('field-area') });
const scene = createScene(view);
const guide = byId('guide');
const previewCanvas = byId('preview');
const preview = createPreview(previewCanvas, PREVIEW_SCALE);
const settings = createSettings(byId('settings'));
const endingCanvas = byId('ending-preview');
const ending = createEnding(screens.ending);
const shardTarget = { x: 0, y: 0 };

let paused = false;
let attempt = null;
let look = null;
let shardsBefore = 0;
let settled = false;
let earned = 0;
let guideTicks = 0;
// 前回の負けの位置。開いている間だけ覚える
let lastLoss = null;
// null は一番先のステージ。保存しない
let chosen = null;
let opened = false;
let firstClear = false;
const loaded = loadSave();

const game = {
  screen: null,
  save: loaded.save,
  run: null,
  setPaused(value) { paused = value; },
  advance(ticks) {
    if (game.screen !== 'run') return;
    passGuide(ticks);
    for (let i = 0; i < ticks && !attempt.run.ended; i += 1) attempt.playTick();
    draw();
    if (attempt.run.ended) finishAttempt();
  },
  clientPoint: view.clientPoint,
  get effects() { return attempt?.effects ?? null; },
};
window.__game = game;

function showScreen(name) {
  game.screen = name;
  for (const [key, element] of Object.entries(screens)) element.hidden = key !== name;
}

function draw() {
  scene.draw(attempt.effects, attempt.run, look, settings.isCalm());
  hud.show(attempt.run, attempt.effects, shardsBefore);
}

function fitScreen() {
  if (game.screen !== 'run' || !view.fit()) return;
  scene.prepare(attempt.run.stageIndex);
  const gem = hud.gem.getBoundingClientRect();
  view.toField(gem.left + gem.width / 2, gem.top + gem.height / 2, shardTarget);
  draw();
}

// 途中でフィールドの大きさが変わらないように、時間が過ぎても行は残して見えなくするだけにする
function passGuide(ticks) {
  guideTicks -= ticks;
  guide.style.visibility = guideTicks > 0 ? '' : 'hidden';
}

const stageToPlay = () => chosen ?? game.save.stage;

function startAttempt() {
  const { save } = game;
  const seed = fixedSeed ?? Math.floor(Math.random() * MAX_SEED);
  look = weaponLook(save.levels);
  attempt = createAttempt({ stageIndex: stageToPlay(), levels: save.levels, seed, shardTarget, calm: settings.isCalm(), look });
  shardsBefore = save.shards;
  settled = false;
  game.run = attempt.run;
  guideTicks = save.attempts === 0 ? GUIDE_TICKS : 0;
  guide.hidden = guideTicks === 0;
  passGuide(0);
  showScreen('run');
  fitScreen();
}

// 演出の途中で閉じられてもかけらを失わないように、決着した tick で保存する
function settleAttempt() {
  if (settled) return;
  settled = true;
  const { stage, cleared } = game.save;
  earned = applyResult(game.save, resultOf(attempt.run));
  opened = game.save.stage > stage;
  firstClear = game.save.cleared && !cleared;
  storeSave(game.save);
}

function showEnding() {
  showScreen('ending');
  ending.show(game.save, settings.isCalm());
}

function finishAttempt() {
  settleAttempt();
  const result = resultOf(attempt.run);
  if (result.won) lastLoss = null;
  if (firstClear) {
    showEnding();
    return;
  }
  const foe = result.won ? null : stoppedBy(attempt.run);
  const loss = result.won ? null : { stage: result.stage, progress: result.progress, foe };
  const last = lastLoss?.stage === result.stage ? lastLoss : null;
  if (loss) lastLoss = loss;
  showResult({ ...result, shards: earned, foe, last, opened });
}

// ボスに当てる前で、かべにも止められていなければ null（道のりを出す）
function stoppedBy({ boss, enemies, hero }) {
  const foe = boss !== null && boss.hp < boss.maxHp ? boss : enemies.find((enemy) => enemy.alive && enemy.kind === 'wall'
    && Math.hypot(enemy.x - hero.x, enemy.y - hero.y) <= enemy.r + HERO.r + WALL_REACH);
  return foe ? { kind: foe.kind, rest: foe.hp / foe.maxHp } : null;
}

function showResult(result) {
  showScreen('result');
  fillResult(result, game.save, stageToPlay(), loaded.refunded, settings.isCalm());
  if (result?.foe) drawFoe(byId('result-foe'), { ...result.foe, stage: result.stage });
  preview.show(stageToPlay(), game.save.levels, settings.isCalm());
}

function chooseStage(stage) {
  chosen = stage === game.save.stage ? null : stage;
  showStage(game.save, stage);
  preview.show(stage, game.save.levels, settings.isCalm());
}

function buy(button) {
  const id = button.dataset.upgrade;
  if (!buyUpgrade(game.save, id)) return;
  storeSave(game.save);
  showUpgrades(game.save);
  flashBought(button);
  preview.upgrade(game.save.levels, settings.isCalm());
}

function showTitle() {
  const hasProgress = game.save.attempts > 0;
  byId('start-button').hidden = hasProgress;
  byId('continue-button').hidden = !hasProgress;
  byId('erase-button').hidden = !hasProgress;
  showScreen('title');
}

function eraseProgress() {
  if (!window.confirm(ERASE_QUESTION)) return;
  eraseSave();
  game.save = newSave();
  game.run = null;
  lastLoss = null;
  chosen = null;
  showTitle();
}

function continueGame() {
  const { save } = game;
  const choosing = save.attempts > 0 && isFirstShopping(save) && canBuyAny(save);
  if (save.cleared || choosing) showResult(null);
  else startAttempt();
}

for (const id of ['start-button', 'retry-button']) byId(id).addEventListener('click', startAttempt);
byId('rampage-button').addEventListener('click', () => {
  chosen = null;
  startAttempt();
});
byId('choose-stage-button').addEventListener('click', () => showResult(null));
for (const button of stageButtons) button.addEventListener('click', () => chooseStage(Number(button.dataset.stage)));
byId('continue-button').addEventListener('click', continueGame);
for (const id of ['erase-button', 'restart-button']) byId(id).addEventListener('click', eraseProgress);
for (const button of upgradeButtons) button.addEventListener('click', () => buy(button));

// iOS は viewport の指定を無視して拡大するため、ジェスチャーを打ち消す
for (const type of ['gesturestart', 'dblclick']) {
  document.addEventListener(type, (event) => event.preventDefault(), { passive: false });
}

new ResizeObserver(fitScreen).observe(screens.run);
new ResizeObserver(() => {
  if (game.screen !== 'result') return;
  preview.fit();
  preview.draw(settings.isCalm());
}).observe(previewCanvas);
new ResizeObserver(() => {
  if (game.screen === 'ending') ending.refit(settings.isCalm());
}).observe(endingCanvas);
showTitle();
startLoop(speed, (ticks) => {
  if (paused || ticks === 0) return;
  if (game.screen === 'result') {
    preview.advance(ticks, settings.isCalm());
    advanceSamples(ticks, settings.isCalm());
  }
  if (game.screen === 'ending') ending.advance(ticks, settings.isCalm());
  if (game.screen !== 'run') return;
  passGuide(ticks);
  let over = false;
  for (let i = 0; i < ticks && !over; i += 1) {
    over = attempt.showTick();
    if (attempt.run.ended) settleAttempt();
  }
  draw();
  if (over) finishAttempt();
});
