import { STAGES, UNLOCKS, UPGRADES } from '../sim/data.js';
import { newlyUnlocked, upgradeCost, visibleUpgrades } from '../sim/meta.js';
import { createSample, hasSample } from './skill-sample.js';

const GROUPS = ['技', '鉄球', '威力', 'まもり', 'かせぎ'];

const BOUGHT_FLASH_MS = 450;
const BAR_POP_MS = 400;
const CLOSE_BOSS_PERCENT = 25;

const byId = (id) => document.getElementById(id);
const list = byId('upgrades');
let retryWord = 'もう一度';

export const upgradeButtons = [];
const titles = [];
// 目玉の技は、ルール側の組によらず「技」にまとめる
const FEATURED = new Set(UNLOCKS.flatMap((unlock) => unlock.featured));
const groupOf = (upgrade) => (FEATURED.has(upgrade.id) ? GROUPS[0] : upgrade.group);
let group = null;
for (const upgrade of [...UPGRADES].sort((a, b) => GROUPS.indexOf(groupOf(a)) - GROUPS.indexOf(groupOf(b)))) {
  if (groupOf(upgrade) !== group) {
    group = groupOf(upgrade);
    const title = document.createElement('h3');
    title.textContent = group;
    list.append(title);
    titles.push(title);
  }
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'upgrade';
  button.dataset.upgrade = upgrade.id;
  button.innerHTML = `<span class="upgrade-head"><span class="upgrade-name">${upgrade.name}</span><em class="upgrade-new" hidden>新</em></span>`
    + `<span class="upgrade-desc">${upgrade.desc}</span>`
    + '<span class="upgrade-foot"><span class="upgrade-level"></span>'
    + '<span class="upgrade-price"><span class="gem"></span><span></span></span></span>'
    + '<span class="upgrade-bar"><i></i></span>';
  list.append(button);
  upgradeButtons.push(button);
}

const upgradeOf = (id) => UPGRADES.find((upgrade) => upgrade.id === id);

const lockedTitle = document.createElement('h3');
lockedTitle.textContent = 'これから開く技';
list.append(lockedTitle);
const lockedCards = UNLOCKS.flatMap(({ stage, featured, others }) => [...featured, ...others].map((id) => {
  const card = document.createElement('p');
  card.className = 'locked-skill';
  card.dataset.testid = 'locked-skill';
  card.innerHTML = `<b>${upgradeOf(id).name}</b><span>ステージ ${stage} を越えると開く</span>`;
  list.append(card);
  return { stage, card };
}));

export const stageButtons = STAGES.map((_, stage) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'stage-pick';
  button.dataset.stage = stage;
  button.innerHTML = `<span>${stage + 1}</span>`;
  byId('stage-picker').append(button);
  return button;
});
let samples = [];

function skillCard(id, stage, calm) {
  const { name, desc } = upgradeOf(id);
  const card = document.createElement('div');
  card.className = 'new-skill';
  card.dataset.testid = 'new-skill';
  card.dataset.skill = id;
  card.innerHTML = `<div><p class="new-skill-label">新しい技</p><h3>${name}</h3><p>${desc}</p>`
    + '<p class="new-skill-free">1 段目は無料。もう使える！</p></div>';
  if (hasSample(id)) {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    card.append(canvas);
    const sample = createSample(canvas, id, stage);
    sample.show(calm);
    samples.push(sample);
  }
  return card;
}

function showUnlocks(result, save, calm) {
  for (const card of list.querySelectorAll('.new-skill')) card.remove();
  samples = [];
  if (result?.opened) {
    const featured = newlyUnlocked(result.stage, save.stage).filter((id) => FEATURED.has(id));
    list.prepend(...featured.map((id) => skillCard(id, result.stage, calm)));
  }
  for (const { stage, card } of lockedCards) card.hidden = stage <= save.stage;
  lockedTitle.hidden = lockedCards.every(({ card }) => card.hidden);
}

export function advanceSamples(ticks, calm) {
  for (const sample of samples) sample.advance(ticks, calm);
}

// 下に続きがある間だけ、一覧の下端をぼかす
function markMore() {
  list.classList.toggle('more', list.scrollTop + list.clientHeight < list.scrollHeight - 1);
}
list.addEventListener('scroll', markMore, { passive: true });
new ResizeObserver(markMore).observe(list);

// 目玉の 1 段目は無料で付くので、買った数に入れない
export const isFirstShopping = (save) => Object.entries(save.levels)
  .every(([id, level]) => level <= (FEATURED.has(id) ? 1 : 0));

export const canBuyAny = (save) => visibleUpgrades(save).some(({ id }) => (upgradeCost(save, id) ?? Infinity) <= save.shards);

// 短くすると、足りないのに値段と同じに見えるので、全部の桁を出す
const fullCount = (value) => value.toLocaleString('en-US');

function setCount(element, value) {
  element.textContent = fullCount(value);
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
  const revisit = choosing && save.cleared;
  const bought = !revisit && !guide.hidden && !isFirstShopping(save);
  byId('retry-button').classList.toggle('pulse', bought);
  if (revisit) setGuide(canBuyAny(save) ? '光っている強化をタップ' : `ステージを選んで「${retryWord}」`);
  if (guide.hidden || (choosing && !bought)) return;
  const next = retryWord === '次へ' ? '「次へ」で次に挑戦' : `「${retryWord}」で再挑戦`;
  if (bought) setGuide(`強くなった！${next}`);
  else setGuide(canBuyAny(save) ? '光っている強化をタップ' : next);
}

export function showUpgrades(save) {
  setCount(byId('result-shards'), save.shards);
  let buyable = 0;
  const visible = new Set(visibleUpgrades(save).map(({ id }) => id));
  const fresh = new Set(UNLOCKS.filter(({ stage }) => stage > 0 && stage === save.stage).flatMap((unlock) => unlock.others));
  for (const button of upgradeButtons) {
    const id = button.dataset.upgrade;
    button.hidden = !visible.has(id);
    if (button.hidden) {
      button.disabled = true;
      continue;
    }
    const { name, maxLevel } = upgradeOf(id);
    const level = save.levels[id];
    const cost = upgradeCost(save, id);
    button.disabled = cost === null || save.shards < cost;
    if (!button.disabled) buyable += 1;
    button.classList.toggle('maxed', cost === null);
    button.querySelector('.upgrade-new').hidden = !(fresh.has(id) && level === 0);
    button.querySelector('.upgrade-level').textContent = `段 ${level} / ${maxLevel}`;
    button.querySelector('.upgrade-bar i').style.transform = `scaleX(${level / maxLevel})`;
    button.querySelector('.upgrade-price .gem').hidden = cost === null;
    button.querySelector('.upgrade-price span:last-child').textContent = cost === null ? '最大' : fullCount(cost);
    button.setAttribute('aria-label', `${name} ${maxLevel}段中${level}段 ${cost === null ? '最大' : `かけら${cost}`}`);
  }
  for (const title of titles) {
    let button = title.nextElementSibling;
    while (button?.matches('.upgrade') && button.hidden) button = button.nextElementSibling;
    title.hidden = !button?.matches('.upgrade');
  }
  byId('buyable').textContent = `買える強化 ${buyable} 個`;
  updateResultGuide(save);
}

export function flashBought(button) {
  button.animate(
    [{ background: '#3d7fa6', borderColor: '#ffffff', boxShadow: '0 0 20px #7fe7ff', color: '#ffffff' }, {}],
    { duration: BOUGHT_FLASH_MS, easing: 'ease-out' },
  );
  button.querySelector('.upgrade-bar').animate(
    [{ scale: '1 3', filter: 'brightness(2.5)' }, {}],
    { duration: BAR_POP_MS, easing: 'ease-out' },
  );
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
  const { name, monster } = STAGES[stage];
  const boss = foe?.kind === 'boss';
  const rest = foe ? restPercent(foe.rest) : null;
  byId('result-title').textContent = won ? 'クリア！' : boss && rest <= CLOSE_BOSS_PERCENT ? 'あと少し！' : 'やられた…';
  byId('result-progress').classList.toggle('boss', boss);
  byId('result-progress').classList.toggle('wall', foe?.kind === 'wall');
  byId('result-progress-label').textContent = foe
    ? `${boss ? `おお${monster}` : 'かべ'}　のこり ${rest}%`
    : `${name}　道のり ${roadPercent(progress)}%`;
  byId('result-progress-bar').style.transform = `scaleX(${foe ? foe.rest : progress})`;
  const { mark, gain } = won ? { mark: null, gain: 0 } : compare(result);
  const marker = byId('result-progress-mark');
  marker.hidden = mark === null;
  marker.style.left = `${(mark ?? 0) * 100}%`;
  byId('result-gain').hidden = gain < 1;
  byId('result-gain').textContent = `前回より ＋${gain}%`;
}

let shown = null;

export function showStage(save, stage) {
  const unlocked = save.stage > 0 || save.cleared;
  byId('stage-picker').hidden = !unlocked;
  for (const button of stageButtons) {
    const index = Number(button.dataset.stage);
    const latest = index === save.stage;
    button.disabled = index > save.stage;
    button.classList.toggle('latest', latest);
    button.setAttribute('aria-pressed', String(index === stage));
    button.setAttribute('aria-label', `${STAGES[index].name}${latest ? '（最新）' : ''}`);
    button.innerHTML = `<span>${index + 1}</span>${latest ? '<small>最新</small>' : ''}`;
  }
  retryWord = shown === null ? '挑戦する' : shown.opened && stage === save.stage ? '次へ' : 'もう一度';
  byId('retry-button').textContent = `${retryWord}（${STAGES[stage].name}）`;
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
    byId('result-title').textContent = save.cleared ? 'ステージを選ぼう' : '強化を選ぼう';
    setGuide(refunded ? '強化が新しくなりました。使ったかけらは返してあります' : '光っている強化をタップ');
  } else {
    showOutcome(result);
    setCount(byId('result-earned'), result.shards);
  }
  showUnlocks(result, save, calm);
  showUpgrades(save);
  showStage(save, stage);
  list.scrollTop = 0;
}
