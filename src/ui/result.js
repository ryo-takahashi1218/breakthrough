import { stageAt } from '../sim/data.js';
import { rebirthInfo } from '../sim/meta.js';
import { UPGRADES } from '../sim/upgrades.js';
import { formatNumber } from './format.js';
import { bossNameOf } from './palette.js';
import { createStagePicker } from './stage-picker.js';
import { canBuyAny, createUpgradeList, isFirstShopping } from './upgrade-list.js';

export { canBuyAny, isFirstShopping };

const CLOSE_BOSS_PERCENT = 25;
export const POWER_PER_REBIRTH = 3;

const byId = (id) => document.getElementById(id);
const scroller = byId('upgrades');
let retryWord = 'もう一度';
let shown = null;
let buyAll = false;
let onBuy = null;
let onStage = null;

const list = createUpgradeList({ list: scroller, tabs: byId('tabs'), buy: (id, card) => onBuy(id, card, buyAll) });
const picker = createStagePicker(byId('stage-picker'), (stage) => onStage(stage));

export const bindResult = ({ buy, stage }) => {
  onBuy = buy;
  onStage = stage;
};
export const rememberUpgrades = (save) => list.remember(save);
export const advanceSamples = (ticks, calm) => list.advance(ticks, calm);
export const flashBought = (card) => list.flash(card);

for (const button of byId('buy-mode').children) {
  button.addEventListener('click', () => {
    buyAll = button.dataset.mode === 'max';
    for (const each of byId('buy-mode').children) each.setAttribute('aria-pressed', String(each === button));
  });
}

// 下に続きがある間だけ、一覧の下端をぼかす
function markMore() {
  scroller.classList.toggle('more', scroller.scrollTop + scroller.clientHeight < scroller.scrollHeight - 1);
}
scroller.addEventListener('scroll', markMore, { passive: true });
new ResizeObserver(markMore).observe(scroller);

function setCount(element, value) {
  element.textContent = formatNumber(value);
  element.setAttribute('aria-label', value);
}

// 単語の途中で折り返さないように、文ごとのまとまりにする
function setGuide(text) {
  byId('result-guide').replaceChildren(...text.match(/[^。！]+[。！]?/g).map((sentence) => {
    const span = document.createElement('span');
    span.textContent = sentence;
    return span;
  }));
}

// 案内は、強化を 1 つも買っていない状態で来た画面にだけ出し、買ったら再挑戦の文に変える
function updateResultGuide(save) {
  const guide = byId('result-guide');
  const choosing = byId('result-screen').dataset.outcome === 'choose';
  // クリア後に選ぶ画面は、買った段があるのが普通なので、「強くなった！」にしない
  const revisit = choosing && save.cleared && !save.rebirths;
  const bought = !revisit && !guide.hidden && !isFirstShopping(save);
  byId('retry-button').classList.toggle('pulse', bought);
  if (revisit) setGuide(canBuyAny(save) ? '光っている強化をタップ' : `ステージを選んで「${retryWord}」`);
  if (guide.hidden || (choosing && !bought)) return;
  const next = retryWord === '次へ' ? '「次へ」で次に挑戦' : `「${retryWord}」で再挑戦`;
  if (bought) setGuide(`強くなった！${next}`);
  else setGuide(canBuyAny(save) ? '光っている強化をタップ' : next);
}

function showRebirth(save) {
  const info = rebirthInfo(save);
  const button = byId('rebirth-button');
  button.hidden = !info.ready;
  button.classList.toggle('pulse', info.ready && !save.rebirths);
  const times = formatNumber(POWER_PER_REBIRTH ** save.rebirths);
  const parts = [];
  if (save.rebirths) parts.push(`転生 ${save.rebirths} 回・攻撃 ${times} 倍・かけら ${times} 倍`);
  if (!info.ready) parts.push(`ステージ ${info.needStage} を越えると転生できる`);
  byId('rebirth-status').replaceChildren(...parts.map((text) => {
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  }));
}

function showCounts(save) {
  setCount(byId('result-shards'), save.shards);
  const collected = UPGRADES.filter(({ id }) => save.levels[id] > 0).length;
  byId('collected').textContent = `強化 ${collected} / ${UPGRADES.length} 種`;
  byId('bulk-button').disabled = !canBuyAny(save);
}

// 買ったあと。一覧の位置は動かさない
export function showUpgrades(save) {
  showCounts(save);
  list.refresh(save);
  showRebirth(save);
  updateResultGuide(save);
}

// 切り上げるのは、倒していない相手が 0% にならないようにするため
const restPercent = (rest) => Math.ceil(rest * 100);
const roadPercent = (progress) => Math.floor(progress * 100);
// 同じかべで止まると歩いた距離も同じになる
const SAME_PLACE = 0.005;

// 前回と同じ相手なら残り HP で、違えば道のりで比べる
function compare({ progress, foe, last }) {
  if (!last) return { mark: null, gain: 0 };
  const same = foe && last.foe?.kind === foe.kind && (foe.kind === 'boss' || Math.abs(last.progress - progress) < SAME_PLACE);
  if (same) return { mark: last.foe.rest, gain: restPercent(last.foe.rest) - restPercent(foe.rest) };
  return { mark: foe ? null : last.progress, gain: roadPercent(progress) - roadPercent(last.progress) };
}

function showOutcome(result) {
  const { won, stage, progress, foe } = result;
  const { name } = stageAt(stage);
  const bossName = bossNameOf(stageAt(stage));
  const boss = foe?.kind === 'boss';
  const rest = foe ? restPercent(foe.rest) : null;
  byId('result-title').textContent = won ? 'クリア！' : boss && rest <= CLOSE_BOSS_PERCENT ? 'あと少し！' : 'やられた…';
  byId('result-progress').classList.toggle('boss', boss);
  byId('result-progress').classList.toggle('wall', foe?.kind === 'wall');
  byId('result-progress-label').textContent = foe
    ? `${boss ? bossName : 'かべ'}　のこり ${rest}%`
    : `${name}　道のり ${roadPercent(progress)}%`;
  byId('result-progress-bar').style.transform = `scaleX(${foe ? foe.rest : progress})`;
  const { mark, gain } = won ? { mark: null, gain: 0 } : compare(result);
  const marker = byId('result-progress-mark');
  marker.hidden = mark === null;
  marker.style.left = `${(mark ?? 0) * 100}%`;
  byId('result-gain').hidden = gain < 1;
  byId('result-gain').textContent = `前回より ＋${gain}%`;
}

export function showStage(save, stage, reset = false) {
  picker.show(save, stage, reset);
  retryWord = shown === null ? '挑戦する' : shown.opened && stage === save.stage ? '次へ' : 'もう一度';
  byId('retry-button').textContent = `${retryWord}（${stageAt(stage).name}）`;
  updateResultGuide(save);
}

// result が null なら、挑戦の前に強化を選ぶ画面にする
export function fillResult(result, save, stage, refunded, calm) {
  shown = result;
  const screen = byId('result-screen');
  screen.dataset.outcome = result === null ? 'choose' : result.won ? 'won' : 'lost';
  byId('result-progress').hidden = result === null;
  byId('result-earned-row').hidden = result === null;
  byId('result-guide').hidden = result !== null && !isFirstShopping(save);
  byId('result-foe').hidden = !result?.foe;
  if (result === null) {
    byId('result-gain').hidden = true;
    byId('result-title').textContent = save.cleared && !save.rebirths ? 'ステージを選ぼう' : '強化を選ぼう';
    setGuide(refunded ? '強化が新しくなりました。使ったかけらは返してあります' : '光っている強化をタップ');
  } else {
    showOutcome(result);
    setCount(byId('result-earned'), result.shards);
  }
  showCounts(save);
  list.show(save, { openedStage: result?.opened ? result.stage : null, calm });
  showRebirth(save);
  showStage(save, stage, true);
}
