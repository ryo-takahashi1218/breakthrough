import { applyResult, buyUpgrade, newSave } from '../sim/meta.js';
import { resultOf } from '../sim/run.js';
import { createAttempt } from './attempt.js';
import { bladeLook } from './draw/blade.js';
import { createScene } from './draw/scene.js';
import { createEnding } from './ending.js';
import { createGuide } from './guide.js';
import { createHud } from './hud.js';
import { startLoop } from './loop.js';
import { trackPointer } from './pointer.js';
import { createPreview } from './preview.js';
import { fillResult, flashBought, showUpgrades, upgradeButtons } from './result.js';
import { createSettings } from './settings.js';
import { eraseSave, loadSave, storeSave } from './storage.js';
import { createView } from './view.js';

const MAX_SEED = 2 ** 32;
const params = new URLSearchParams(location.search);
const fixedSeed = params.has('seed') ? Number(params.get('seed')) : null;
const speed = Math.max(1, Math.floor(Number(params.get('speed'))) || 1);
const ERASE_QUESTION = '進行を消して、最初からにしますか？';

const byId = (id) => document.getElementById(id);
const screens = { title: byId('title-screen'), run: byId('run-screen'), result: byId('result-screen'), ending: byId('ending-screen') };
const hudRoot = byId('hud');
const hud = createHud(hudRoot);
const view = createView({ canvas: byId('field'), screen: screens.run, area: byId('field-area') });
const scene = createScene(view);
const guide = createGuide(byId('guide'), view);
const previewCanvas = byId('preview');
const preview = createPreview(previewCanvas);
const readPointer = trackPointer(screens.run, hudRoot, view.toField);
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
let waiting = false;

const game = {
  screen: null,
  save: loadSave(),
  run: null,
  setPaused(value) { paused = value; },
  advance(ticks, input) {
    if (game.screen !== 'run') return;
    stopWaiting();
    for (let i = 0; i < ticks && !attempt.run.ended; i += 1) attempt.playTick(input);
    draw();
    if (attempt.run.ended) finishAttempt();
  },
  clientPoint: view.clientPoint,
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
  guide.place();
}

function stopWaiting() {
  waiting = false;
  guide.hide();
}

function startAttempt() {
  const { save } = game;
  const seed = fixedSeed ?? Math.floor(Math.random() * MAX_SEED);
  attempt = createAttempt({ stageIndex: save.stage, levels: save.levels, seed, shardTarget });
  look = bladeLook(save.levels);
  shardsBefore = save.shards;
  settled = false;
  game.run = attempt.run;
  stopWaiting();
  const target = save.attempts === 0 ? attempt.playUntilInReach() : null;
  showScreen('run');
  fitScreen();
  if (!target) return;
  waiting = true;
  guide.show(target, attempt.run.blade.reach);
}

// 演出の途中で閉じられてもかけらを失わないように、決着した tick で保存する
function settleAttempt() {
  if (settled) return;
  settled = true;
  earned = applyResult(game.save, resultOf(attempt.run));
  storeSave(game.save);
}

function showEnding() {
  showScreen('ending');
  ending.show(game.save, settings.isCalm());
}

function finishAttempt() {
  settleAttempt();
  const result = resultOf(attempt.run);
  if (result.won && game.save.cleared) {
    showEnding();
    return;
  }
  fillResult({ ...result, shards: earned }, game.save);
  showScreen('result');
  preview.show(game.save.stage, game.save.levels, settings.isCalm());
}

function buy(button) {
  const id = button.dataset.upgrade;
  if (!buyUpgrade(game.save, id)) return;
  storeSave(game.save);
  showUpgrades(game.save);
  flashBought(button, game.save.levels[id]);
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
  showTitle();
}

function continueGame() {
  if (game.save.cleared) showEnding();
  else startAttempt();
}

for (const id of ['start-button', 'retry-button', 'rampage-button']) byId(id).addEventListener('click', startAttempt);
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
  if (game.screen === 'result') preview.advance(ticks, settings.isCalm());
  if (game.screen === 'ending') ending.advance(ticks, settings.isCalm());
  if (game.screen !== 'run') return;
  const input = readPointer();
  if (waiting) {
    if (!input.pressed) {
      attempt.idle(ticks);
      draw();
      return;
    }
    stopWaiting();
  }
  let over = false;
  for (let i = 0; i < ticks && !over; i += 1) {
    over = attempt.showTick(input);
    if (attempt.run.ended) settleAttempt();
  }
  draw();
  if (over) finishAttempt();
});
