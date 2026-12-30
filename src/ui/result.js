import { stageAt } from '../sim/data.js';
import { STAGE_LIMIT, rebirthInfo } from '../sim/meta.js';
import { SPECIALS } from './specials.js';
import { UPGRADES } from '../sim/upgrades.js';
import { formatNumber } from './format.js';
import { bossNameOf } from './palette.js';
import { createStagePicker } from './stage-picker.js';
import { canBuyAny, createUpgradeList, isFirstShopping } from './upgrade-list.js';

export { canBuyAny, isFirstShopping };

const CLOSE_PERCENT = 25;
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

function setCount(element, value, purse = 0) {
  element.textContent = formatNumber(value, 4, Math.floor, purse);
  element.classList.toggle('long', element.textContent.length > 6);
  element.setAttribute('aria-label', purse ? element.textContent : value);
}

// 単語の途中で折り返さないように、文ごとのまとまりにする
// 転生した直後のように、選ぶ画面で何も買えないとき
const READY_GUIDE = '「挑戦する」で出発！';

function setGuide(text) {
  byId('result-guide').replaceChildren(...text.match(/[^。！]+[。！]?/g).map((sentence) => {
    const span = document.createElement('span');
    span.textContent = sentence;
    return span;
  }));
}

// この画面を開いたときの、強化の段の合計。増えていれば、ここで買った
let levelsAtOpen = 0;
const levelsIn = (save) => Object.values(save.levels).reduce((sum, level) => sum + level, 0);
// 選ぶ画面で、買えるものも買ったものも無く、次の転生ができる
const onlyRebirth = (save) => save.rebirths > 0 && rebirthInfo(save).ready && !canBuyAny(save) && levelsIn(save) === levelsAtOpen;

// 案内は、強化を 1 つも買っていない状態で来た画面にだけ出し、買ったら再挑戦の文に変える
function updateResultGuide(save) {
  const guide = byId('result-guide');
  // 初めての転生は、何が起きるか知らないので、得になることを先に伝える
  const first = rebirthInfo(save);
  if (first.count === 0 && first.ready && !canBuyAny(save)) {
    guide.hidden = false;
    byId('retry-button').classList.remove('pulse');
    setGuide(`「転生する」と、攻撃もかけらも ${first.gains.damage} 倍になる！`);
    return;
  }
  const choosing = byId('result-screen').dataset.outcome === 'choose';
  // クリア後に選ぶ画面は、買った段があるのが普通なので、「強くなった！」にしない
  const revisit = choosing && save.cleared && !save.rebirths;
  const bought = !revisit && !guide.hidden && levelsIn(save) > levelsAtOpen;
  byId('retry-button').classList.toggle('pulse', bought);
  if (choosing && onlyRebirth(save)) setGuide(`「転生する」と、攻撃もかけらも さらに ${POWER_PER_REBIRTH} 倍！`);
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
  byId('retry-button').classList.toggle('beside', info.ready);
  button.classList.toggle('pulse', info.ready && (!save.rebirths || (shown === null && onlyRebirth(save))));
  const times = formatNumber(POWER_PER_REBIRTH ** save.rebirths);
  const parts = [];
  if (save.rebirths) parts.push(`転生 ${save.rebirths} 回・攻撃とかけら ${times} 倍`);
  // 次の転生に要るステージが無い所まで来たら、届かない目標は出さない
  if (info.needStage >= STAGE_LIMIT) parts.push(save.conquests ? `全 ${STAGE_LIMIT} ステージ制覇！` : `ここが最後の転生。ステージ ${STAGE_LIMIT} を目指そう`);
  else if (!info.ready) parts.push(save.rebirths ? `ステージ ${info.needStage} を越えると次の転生` : `ステージ ${info.needStage} を越えると転生できる`);
  byId('rebirth-status').replaceChildren(...parts.map((text) => {
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  }));
}

function showCounts(save) {
  setCount(byId('result-shards'), save.shards, save.purse);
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

// 強さは桁で伸びるので、ほとんど削れないうちは % が動かない。代わりに、あと何倍の強さで倒せるかを出す
const FAR_REST = 0.98;
const isFar = (foe) => foe !== null && foe.rest > FAR_REST;
const powerGap = (foe) => 1 / (1 - foe.rest);
const farText = (foe) => (foe.rest < 1 ? `あと ${formatNumber(powerGap(foe), 3, Math.ceil)} 倍の強さで倒せる` : 'まだ歯が立たない');

// 前回と同じ相手なら残り HP で、違えば道のりで比べる
function compare({ progress, foe, last }) {
  if (!last) return { mark: null, gain: 0 };
  const same = foe && last.foe?.kind === foe.kind && (foe.kind === 'boss' || Math.abs(last.progress - progress) < SAME_PLACE);
  // 前より 2 倍以上近づいたら、倍率で伝える
  if (same && isFar(foe)) return { mark: null, gain: 0, times: foe.rest < 1 && last.foe.rest < 1 ? powerGap(last.foe) / powerGap(foe) : 1 };
  if (same) return { mark: last.foe.rest, gain: restPercent(last.foe.rest) - restPercent(foe.rest) };
  return { mark: foe ? null : last.progress, gain: roadPercent(progress) - roadPercent(last.progress) };
}

// どの技を伸ばすと効くかの手がかりに、与えたダメージの多い順に 3 つ出す。鉄球だけのうちは出さない
const SKILLS_SHOWN = 3;
const nameOf = (id) => (id === 'ball' ? '鉄球' : UPGRADES.find((each) => each.id === id).name);

function showSkills(dealt) {
  const line = byId('result-skills');
  const entries = Object.entries(dealt);
  const total = entries.reduce((sum, [, value]) => sum + value, 0);
  const top = entries.map(([id, value]) => [id, Math.round((value / total) * 100)])
    .filter(([, percent]) => percent >= 1).sort((a, b) => b[1] - a[1]).slice(0, SKILLS_SHOWN);
  line.hidden = top.length < 2;
  line.replaceChildren(...['効いた技', ...top.map(([id, percent]) => `${nameOf(id)} ${percent}%`)].map((text) => {
    const span = document.createElement('span');
    span.textContent = text;
    return span;
  }));
}

// 倒した数は、たくさん倒したときだけ
const MANY_KILLS = 100;

function showKills({ killed, golds }) {
  const line = byId('result-kills');
  line.hidden = !(killed >= MANY_KILLS);
  if (line.hidden) return;
  line.replaceChildren(`${formatNumber(killed)} 体倒した`);
  if (!golds) return;
  const gold = document.createElement('b');
  gold.textContent = `　金の敵 ${formatNumber(golds)} 体`;
  line.append(gold);
}

function showOutcome(result) {
  showKills(result);
  const { won, stage, progress, foe } = result;
  showSkills(result.dealt);
  const { name } = stageAt(stage);
  const bossName = bossNameOf(stageAt(stage));
  const boss = foe?.kind === 'boss';
  const rest = foe ? restPercent(foe.rest) : null;
  // かべの先にはまだ道があるので、ボスとは言葉を変える
  const close = !won && rest !== null && rest <= CLOSE_PERCENT;
  byId('result-title').textContent = won ? 'クリア！' : !close ? 'やられた…' : boss ? 'あと少し！' : 'おしい！';
  byId('result-title').classList.toggle('close', close);
  byId('result-progress').classList.toggle('boss', boss);
  byId('result-progress').classList.toggle('wall', foe?.kind === 'wall');
  byId('result-progress-label').textContent = foe
    ? `${boss ? bossName : 'かべ'}　${isFar(foe) ? farText(foe) : `のこり ${rest}%`}`
    : `${name}　道のり ${roadPercent(progress)}%`;
  byId('result-progress-bar').style.transform = `scaleX(${foe ? foe.rest : progress})`;
  const { mark, gain, times = 1 } = won ? { mark: null, gain: 0 } : compare(result);
  const marker = byId('result-progress-mark');
  marker.hidden = mark === null;
  marker.style.left = `${(mark ?? 0) * 100}%`;
  byId('result-gain').hidden = gain < 1 && times < 2;
  byId('result-gain').textContent = times >= 2 ? `前回より ${formatNumber(times, 3)} 倍 強くなった！` : `前回より ＋${gain}%`;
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
  levelsAtOpen = levelsIn(save);
  const screen = byId('result-screen');
  screen.dataset.outcome = result === null ? 'choose' : result.won ? 'won' : 'lost';
  byId('result-progress').hidden = result === null;
  byId('result-earned-row').hidden = result === null;
  byId('result-guide').hidden = result !== null && !isFirstShopping(save);
  byId('result-foe').hidden = !result?.foe;
  if (result === null) {
    byId('result-gain').hidden = true;
    byId('result-kills').hidden = true;
    byId('result-skills').hidden = true;
    byId('result-title').textContent = save.cleared && !save.rebirths ? 'ステージを選ぼう' : onlyRebirth(save) ? '転生できる！' : '強化を選ぼう';
    setGuide(refunded ? '強化が新しくなりました。使ったかけらは返してあります' : canBuyAny(save) ? '光っている強化をタップ' : READY_GUIDE);
  } else {
    showOutcome(result);
    byId('result-earned-name').textContent = SPECIALS[result.special]?.earned ?? '今回のかけら';
    setCount(byId('result-earned'), result.shards, save.purse);
  }
  showCounts(save);
  list.show(save, { openedStage: result?.opened ? result.stage : null, gift: result?.gift, hadFirst: result?.hadFirst, calm });
  showRebirth(save);
  showStage(save, stage, true);
}
