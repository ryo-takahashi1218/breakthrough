import { HERO, TICKS_PER_SECOND } from '../sim/data.js';
import { FIRST_SKILL, applyResult, featReward, leapSize, mightOf, specialOf, buyCheapest, canDash, buyMax, buyUpgrade, newSave, rebirth, rebirthInfo } from '../sim/meta.js';
import { quickWin, resultOf } from '../sim/run.js';
import { createAttempt } from './attempt.js';
import { weaponLook } from './draw/weapon.js';
import { createScene, drawFoe } from './draw/scene.js';
import { createEnding } from './ending.js';
import { formatNumber, leapText, unitOf, unitText } from './format.js';
import { createHud } from './hud.js';
import { startLoop } from './loop.js';
import { createAwake } from './awake.js';
import { createAway } from './away.js';
import { createBackup } from './backup.js';
import { createPreview } from './preview.js';
import { createTitle } from './title.js';
import { advanceSamples, bindResult, canBuyAny, fillResult, flashBought, isFirstShopping, rememberUpgrades, showStage, showUpgrades } from './result.js';
import { createRebirth } from './rebirth.js';
import { createRehearsal } from './rehearsal.js';
import { showNews } from './news.js';
import { createFeats, featToast } from './feats.js';
import { FEATS } from '../sim/feats.js';
import { createSettings } from './settings.js';
import { createPace } from './pace.js';
import { SPECIALS } from './specials.js';
import { askToKeep, shouldBackUp } from './keep.js';
import { keepForOffline } from './offline.js';
import { createSound } from './sound.js';
import { eraseSave, loadRest, loadSave, storeRest, storeSave } from './storage.js';
import { createView } from './view.js';

const MAX_SEED = 2 ** 32;
const GUIDE_TICKS = 4 * TICKS_PER_SECOND;
const PREVIEW_SCALE = 0.48;
const AUTO_RETRY_TICKS = 3 * TICKS_PER_SECOND;
// 挑戦の速さと、開く転生の回数
const SPEEDS = { 2: 4, 3: 8 };
const AUTO = { dash: 1, buy: 2, retry: 3, rebirth: 6 };
// 自動で転生したあと、新しい姿を見せてから次の挑戦を始めるまで
const AUTO_REBIRTH_TICKS = 5.5 * TICKS_PER_SECOND;
// これより速く越えたら、一瞬で越えたとみなす
const LEAP_TICKS = TICKS_PER_SECOND;
const NO_DASH = { count: 0, shards: 0, purse: 0, killed: 0, golds: 0 };
const params = new URLSearchParams(location.search);
const fixedSeed = params.has('seed') ? Number(params.get('seed')) : null;
const speed = Math.max(1, Math.floor(Number(params.get('speed'))) || 1);
const WALL_REACH = 2;
const TOAST_MS = 1400;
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
const sound = createSound({ isOn: () => settings.flag('sound'), setOn: (on) => settings.setFlag('sound', on) });
const title = createTitle(byId('title-screen'));
const endingCanvas = byId('ending-preview');
const ending = createEnding(screens.ending);
const shardTarget = { x: 0, y: 0 };

let paused = false;
let attempt = null;
let look = null;
let shardsBefore = { shards: 0, purse: 0 };
let settled = false;
let earned = 0;
let guideTicks = 0;
// 前回の負けの位置。開いている間だけ覚える
let lastLoss = null;
// null は一番先のステージ。保存しない
let chosen = null;
let opened = false;
let gift = false;
let newUnit = null;
let newFeats = [];
// この挑戦で最大ダメージが大きく伸びたときの知らせ
let newTop = '';
// いま届いた記録のごほうび。駆け抜けて後回しにした記録が混ざるときは、額が合わないので 0
let prize = 0;
let prizePurse = 0;
// 前の挑戦の場所。変わったら、名前を出す
let lastPlace;
let hadFirst = false;
let firstClear = false;
let conquered = false;
// 続けて駆け抜けたステージの数と、その間のかけら
let dash = NO_DASH;
// 0 は数え下げていない
let retryIn = 0;
const loaded = loadSave();
const rehearsal = createRehearsal();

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
  sound,
  get effects() { return attempt?.effects ?? null; },
};
window.__game = game;
showNews(screens.title, game.save.attempts > 0);

function showScreen(name) {
  game.screen = name;
  stopCountdown();
  for (const [key, element] of Object.entries(screens)) element.hidden = key !== name;
}

function draw() {
  scene.draw(attempt.effects, attempt.run, look, settings.isCalm());
  hud.show(attempt.run, attempt.effects, shardsBefore);
}

function fitScreen() {
  if (game.screen !== 'run' || !view.fit()) return;
  scene.prepare(attempt.run);
  const gem = hud.gem.getBoundingClientRect();
  view.toField(gem.left + gem.width / 2, gem.top + gem.height / 2, shardTarget);
  attempt.aimShards(shardTarget);
  draw();
}

// 途中でフィールドの大きさが変わらないように、時間が過ぎても行は残して見えなくするだけにする
function passGuide(ticks) {
  guideTicks -= ticks;
  guide.style.visibility = guideTicks > 0 ? '' : 'hidden';
}

const stageToPlay = () => chosen ?? game.save.stage;

const newSeed = () => fixedSeed ?? Math.floor(Math.random() * MAX_SEED);
// 大行進で、倒した数を知らせる下限
const MANY_KILLS = 100;
// 次の挑戦の種。先に決めておき、特別な回が来るなら結果の画面で知らせる
let nextSeed = newSeed();

function showNext() {
  const special = specialOf(game.save, stageToPlay(), nextSeed);
  const { dataset } = byId('retry-button');
  if (special) dataset.next = SPECIALS[special].next;
  else delete dataset.next;
}

function startAttempt() {
  rehearsal.finish();
  const { save } = game;
  rememberUpgrades(save);
  const seed = nextSeed;
  nextSeed = newSeed();
  look = weaponLook(save.levels, save.rebirths);
  const special = specialOf(save, stageToPlay(), seed);
  attempt = createAttempt({ stageIndex: stageToPlay(), levels: save.levels, rebirths: save.rebirths, seed, shardTarget, calm: settings.isCalm(), look, sound, special });
  shardsBefore = { shards: save.shards, purse: save.purse ?? 0 };
  settled = false;
  game.run = attempt.run;
  guideTicks = save.attempts === 0 ? GUIDE_TICKS : 0;
  guide.hidden = guideTicks === 0;
  passGuide(0);
  showScreen('run');
  showSpeed();
  if (!dash.count) byId('bulk-toast').hidden = true;
  const { place } = attempt.run.stage;
  if (special) {
    toast(SPECIALS[special].start);
    sound.play(SPECIALS[special].sound);
  } else if (place && place !== lastPlace && !dash.count) toast(place);
  lastPlace = place;
  fitScreen();
}

// 結果を保存データに入れ、届いた単位と記録を、あとで知らせるために覚える
function receive(result) {
  const before = unitOf(game.save.shards, game.save.purse);
  const had = game.save.feats.length;
  const top = game.save.topHit;
  earned = applyResult(game.save, result);
  newTop = leapText(top, game.save.topHit);
  newUnit = reachedUnit(before) ?? newUnit;
  const fresh = game.save.feats.slice(had);
  prize = newFeats.length ? 0 : featReward(game.save, fresh.length);
  prizePurse = game.save.purse ?? 0;
  newFeats = [...newFeats, ...fresh];
}

// 演出の途中で閉じられてもかけらを失わないように、決着した tick で保存する
function settleAttempt() {
  if (settled) return;
  settled = true;
  const { stage, cleared, conquests } = game.save;
  hadFirst = game.save.levels[FIRST_SKILL] > 0;
  receive(resultOf(attempt.run));
  opened = game.save.stage > stage;
  gift = !hadFirst && !opened && game.save.levels[FIRST_SKILL] > 0;
  firstClear = game.save.cleared && !cleared;
  conquered = !conquests && game.save.conquests > 0;
  storeSave(game.save);
}

function showEnding() {
  showScreen('ending');
  // すぐに勝つと、挑戦の始めに出した場所の名前がまだ残っている
  byId('bulk-toast').hidden = true;
  ending.show(game.save, conquered, settings.isCalm());
}

// 古いステージを自分で選んだときは、駆け抜けない
const dashing = () => autoOn('dash') && chosen === null && canDash(game.save, resultOf(attempt.run));

// 駆け抜けて集めたかけらと、今回のかけら。桁を外す数は途中で増えることがある
const dashShards = () => dash.shards * 10 ** (dash.purse - (game.save.purse ?? 0)) + earned;

function passStage({ killed, golds }) {
  dash = { count: dash.count + 1, shards: dashShards(), purse: game.save.purse ?? 0, killed: dash.killed + killed, golds: dash.golds + golds };
  buyCheapest(game.save);
}

// 一瞬で越えるステージが続いている間は、何ステージかを画面に出さずにまとめて越える。もらえるかけらは同じ
function leap() {
  const { save } = game;
  if (attempt.run.tick > LEAP_TICKS) return;
  for (let left = leapSize(save, dash.count); left > 0; left -= 1) {
    const result = quickWin(save.stage, save.levels, newSeed(), save.rebirths, LEAP_TICKS);
    if (!result) return;
    receive(result);
    passStage(result);
  }
}

function dashOn() {
  const from = attempt.run.stageIndex + 1;
  passStage(attempt.run);
  leap();
  storeSave(game.save);
  const to = game.save.stage;
  toast(`ステージ ${from < to ? `${from}〜${to}` : from} 突破！`);
  startAttempt();
}

// 買えるだけ買って、知らせる文を返す。何も買えなければ null
function buyAll() {
  const before = mightOf(game.save);
  const { levels } = buyCheapest(game.save);
  if (!levels) return null;
  storeSave(game.save);
  const times = Math.floor(10 ** (mightOf(game.save) - before) * 10 + 1e-6) / 10;
  return `＋${formatNumber(levels)} 段！${times > 1 && Number.isFinite(times) ? ` 威力 ${times < 10 ? times : formatNumber(times, 3)} 倍` : ''}`;
}

function finishAttempt() {
  settleAttempt();
  if (conquered) {
    dash = NO_DASH;
    lastLoss = null;
    showEnding();
    return;
  }
  // 前のステージを自分で選んで遊んでいるときは、転生させない
  if (autoOn('rebirth') && chosen === null && rebirthInfo(game.save).ready) {
    dash = NO_DASH;
    doRebirth();
    if (autoOn('retry')) countDown(AUTO_REBIRTH_TICKS);
    return;
  }
  if (dashing()) {
    dashOn();
    return;
  }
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
  const bought = autoOn('buy') ? buyAll() : null;
  if (bought) toast(bought);
  if (dash.count) toast(`${dash.count + (result.won ? 1 : 0)} ステージ突破！`);
  else if (newFeats.length) {
    toast(featToast(FEATS.filter(({ id }) => newFeats.includes(id))), prize < 1 ? '' : `ごほうび ＋${formatNumber(prize, 4, Math.floor, prizePurse)}`);
    newFeats = [];
  } else if (newUnit !== null) {
    toast(unitText(newUnit));
    newUnit = null;
  } else if (attempt.run.special === 'march' && result.killed >= MANY_KILLS && !bought) toast(`${formatNumber(result.killed)} 体なぎ払った！`, '大行進');
  else if (newTop && !bought) toast('最大ダメージ更新！', newTop);
  showResult({ ...result, shards: dashShards(), killed: dash.killed + result.killed, golds: dash.golds + result.golds, foe, last, opened, gift, hadFirst, special: attempt.run.special });
  dash = NO_DASH;
  if (autoOn('retry')) countDown(AUTO_RETRY_TICKS);
}

const autoOn = (kind) => game.save.rebirths >= AUTO[kind] && byId(`auto-${kind}`).checked;

function showAutos() {
  for (const [kind, need] of Object.entries(AUTO)) byId(`auto-${kind}-label`).hidden = game.save.rebirths < need;
  byId('autos').hidden = game.save.rebirths < AUTO.dash;
}

function countDown(ticks) {
  retryIn = ticks;
  const text = byId('auto-count');
  text.hidden = retryIn === 0;
  text.textContent = `${Math.ceil(retryIn / TICKS_PER_SECOND)} 秒後に自動で挑戦（触ると止まる）`;
}

function stopCountdown() {
  if (retryIn > 0) countDown(0);
}

// 初めての単位に届いたか。前の版からの保存データは、いま持っている数から数える
function reachedUnit(before) {
  const { save } = game;
  const top = save.unit ?? before;
  save.unit = Math.max(top, unitOf(save.shards, save.purse));
  return save.unit > top ? save.unit : null;
}

function toast(text, note = '') {
  const element = byId('bulk-toast');
  element.textContent = text;
  if (note) element.append(Object.assign(document.createElement('small'), { textContent: note }));
  element.classList.toggle('long', text.length > 10);
  element.style.setProperty('--letters', text.length);
  element.hidden = false;
  element.getAnimations().forEach((animation) => animation.cancel());
  const animation = element.animate(
    [{ opacity: 0, scale: 0.5 }, { opacity: 1, scale: 1.1, offset: 0.15 }, { opacity: 1, scale: 1, offset: 0.8 }, { opacity: 0, scale: 1 }],
    { duration: TOAST_MS },
  );
  animation.onfinish = () => { element.hidden = true; };
  placeToast();
}

// 結果の画面では、買い物のボタンに重ねないで、鉄球の見本の上に出す
function placeToast() {
  const { style } = byId('bulk-toast');
  const { left, top, width, height } = previewCanvas.getBoundingClientRect();
  const onPreview = game.screen === 'result' && width > 0;
  style.top = onPreview ? `${top + height / 2}px` : '';
  style.left = onPreview ? `${left}px` : '';
  style.width = onPreview ? `${width}px` : '';
  style.setProperty('--room', onPreview ? `${width}px` : '100vw');
}

// ボスに当てる前で、かべにも止められていなければ null（道のりを出す）
function stoppedBy({ boss, enemies, hero }) {
  const foe = boss !== null && boss.hp < boss.maxHp ? boss : enemies.find((enemy) => enemy.alive && enemy.kind === 'wall'
    && Math.hypot(enemy.x - hero.x, enemy.y - hero.y) <= enemy.r + HERO.r + WALL_REACH);
  return foe ? { kind: foe.kind, rest: foe.hp / foe.maxHp } : null;
}

function showResult(result) {
  showScreen('result');
  showAutos();
  fillResult(result, game.save, stageToPlay(), loaded.refunded, settings.isCalm());
  showNext();
  if (result?.foe) drawFoe(byId('result-foe'), { ...result.foe, stage: result.stage });
  preview.show(stageToPlay(), game.save, settings.isCalm());
  feats.show(game.save);
  placeToast();
}

function chooseStage(stage) {
  chosen = stage === game.save.stage ? null : stage;
  showStage(game.save, stage);
  showNext();
  preview.show(stage, game.save, settings.isCalm());
}

function buy(id, card, all) {
  if (!(all ? buyMax(game.save, id) : buyUpgrade(game.save, id))) return;
  storeSave(game.save);
  sound.play('buy');
  showUpgrades(game.save);
  flashBought(card);
  preview.upgrade(game.save.levels, settings.isCalm());
}

function showTitle() {
  const hasProgress = game.save.attempts > 0;
  byId('start-button').hidden = hasProgress;
  byId('continue-button').hidden = !hasProgress;
  byId('erase-button').hidden = !hasProgress;
  byId('keep-button').hidden = !shouldBackUp(game.save, settings);
  showScreen('title');
  title.show(game.save, settings.isCalm());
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
  // 転生できる人は、挑戦の前に転生のボタンがある画面を開く
  if (choosing || rebirthInfo(save).ready) showResult(null);
  else startAttempt();
}

function buyInBulk() {
  const bought = buyAll();
  if (!bought) return;
  sound.play('buy');
  showUpgrades(game.save);
  toast(bought);
  preview.upgrade(game.save.levels, settings.isCalm());
}

function doRebirth() {
  const info = rebirthInfo(game.save);
  game.save = rebirth(game.save);
  storeSave(game.save);
  game.run = null;
  lastLoss = null;
  chosen = null;
  showResult(null);
  sound.play('rebirth');
  rebirthScreen.celebrate(game.save, info, settings.isCalm());
}

function showSound() {
  const on = settings.flag('sound');
  byId('sound-input').checked = on;
  byId('sound-button').textContent = on ? '♪ 音あり' : '♪ 音なし';
  byId('sound-button').setAttribute('aria-pressed', String(on));
}

function switchSound() {
  sound.toggle(!settings.flag('sound'));
  showSound();
}

const fastest = () => Math.max(1, ...Object.keys(SPEEDS).map(Number).filter((times) => game.save.rebirths >= SPEEDS[times]));
const runSpeed = () => Math.min(fastest(), settings.flag('speed-3') ? 3 : settings.flag('speed-2') ? 2 : 1);

function showSpeed() {
  const button = byId('speed-button');
  button.hidden = fastest() === 1;
  button.textContent = runSpeed() === 1 ? '▶ 速さ 1' : `▶▶ 速さ ${runSpeed()}`;
  button.classList.toggle('fast', runSpeed() > 1);
}

function switchSpeed() {
  const next = runSpeed() >= fastest() ? 1 : runSpeed() + 1;
  for (const times of Object.keys(SPEEDS)) settings.setFlag(`speed-${times}`, Number(times) === next);
  showSpeed();
}

byId('speed-button').addEventListener('click', switchSpeed);
const rebirthScreen = createRebirth(doRebirth);
const feats = createFeats(byId('feats-button'));
const away = createAway(() => {
  if (game.screen === 'result') showUpgrades(game.save);
});
showSound();
byId('sound-button').addEventListener('click', switchSound);
byId('sound-input').addEventListener('change', switchSound);
bindResult({ buy, stage: chooseStage });
for (const id of ['rebirth-button', 'ending-rebirth']) byId(id).addEventListener('click', () => rebirthScreen.ask(game.save));
byId('bulk-button').addEventListener('click', buyInBulk);
byId('result-screen').addEventListener('pointerdown', stopCountdown);
for (const kind of Object.keys(AUTO)) {
  const box = byId(`auto-${kind}`);
  // 駆け抜けだけは、初めから入れておく
  const [flag, on] = kind === 'dash' ? ['auto-dash-off', false] : [`auto-${kind}`, true];
  box.checked = settings.flag(flag) === on;
  box.addEventListener('change', () => settings.setFlag(flag, box.checked === on));
}
for (const id of ['start-button', 'retry-button']) byId(id).addEventListener('click', startAttempt);
byId('choose-stage-button').addEventListener('click', () => showResult(null));
byId('continue-button').addEventListener('click', continueGame);
byId('erase-button').addEventListener('click', eraseProgress);
createBackup(() => game.save, () => {
  settings.setFlag('backed-up-at', game.save.rebirths);
  byId('keep-button').hidden = true;
});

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
new ResizeObserver(() => {
  if (game.screen === 'title') title.refit(settings.isCalm());
}).observe(title.canvas);
showTitle();
away.greet(game.save, undefined, loadRest(game.save));
// 決着する前に閉じられても、そこまでに集めた分を失わないようにする
function keepRest() {
  if (game.screen === 'run' && !attempt.run.ended && attempt.run.shards > 0) storeRest(game.save, resultOf(attempt.run));
}
window.addEventListener('pagehide', keepRest);
// 閉じずに別のアプリへ移っていた間も数える。離れるときに保存すると、別のタブで進めた保存データを消すので、時刻だけ覚える
let leftAt = Date.now();
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    leftAt = Date.now();
    keepRest();
  } else {
    title.season();
    away.greet(game.save, (Date.now() - leftAt) / 60000);
  }
});
window.addEventListener('load', keepForOffline);
askToKeep();
const awake = createAwake();
const pace = createPace((ratio) => {
  view.maxRatio = ratio;
  fitScreen();
});
startLoop(speed, (ticks) => {
  // 「自動でもう一度」を待つ間も消さない
  awake.keep(game.screen === 'run' || retryIn > 0);
  if (paused || game.screen !== 'run') pace.rest();
  else pace.frame(performance.now());
  if (paused || ticks === 0) return;
  if (game.screen === 'result') {
    preview.advance(ticks, settings.isCalm());
    rebirthScreen.advance(ticks, settings.isCalm());
    advanceSamples(ticks, settings.isCalm());
    if (retryIn > 0 && byId('rebirth-dialog').hidden && byId('away-dialog').hidden) {
      countDown(Math.max(0, retryIn - ticks));
      if (retryIn === 0) startAttempt();
    }
  }
  if (game.screen === 'title') {
    rehearsal.step();
    title.advance(ticks, settings.isCalm());
  }
  if (game.screen === 'ending') ending.advance(ticks, settings.isCalm());
  if (game.screen !== 'run') return;
  passGuide(ticks);
  let over = false;
  for (let i = 0; i < ticks * runSpeed() && !over; i += 1) {
    over = attempt.showTick(attempt.run.ended && settled && dashing());
    if (attempt.run.ended) settleAttempt();
  }
  draw();
  if (over) finishAttempt();
});
