import { FIRST_SKILL, markSeen, nextUpgrades, upgradeCost, visibleUpgrades } from '../sim/meta.js';
import { UPGRADES } from '../sim/upgrades.js';
import { formatNumber } from './format.js';
import { createSample, hasSample } from './skill-sample.js';
import { setPhrases } from './phrases.js';

export const TABS = ['おすすめ', '鉄球', '技', 'まもり', 'かせぎ', 'その他'];
const LOCKED_SHOWN = 6;
const BOUGHT_FLASH_MS = 450;
const BAR_POP_MS = 400;

const byId = new Map(UPGRADES.map((upgrade) => [upgrade.id, upgrade]));
const tabOf = (upgrade) => (TABS.includes(upgrade.group) ? upgrade.group : 'その他');
// 開いた時点で 1 段目が付く技
const freeLevel = (upgrade) => (upgrade.free ? 1 : 0);

// 1 段で伸びる量（いくつかあれば一番大きいもの）。何度も重ねる強化にだけ出す。
// 説明に量があるもの、条件やほかの強化の段で変わるものは、この数だけでは表せない。転生したあとの共鳴も同じ
const STEP_LEVELS = 10;
export function stepText({ desc, effects, max }, level) {
  if (max < STEP_LEVELS || /倍|%/.test(desc) || effects.some((e) => e.when || e.per)) return '';
  const most = Math.max(1, ...effects.filter((e) => e.mul && !(e.first !== undefined && level === 0)).map((e) => e.mul));
  return most > 1 ? `＋${Math.round((most - 1) * 100)}%` : '';
}

export const isFirstShopping = (save) => Object.entries(save.levels)
  .every(([id, level]) => level <= (byId.has(id) ? freeLevel(byId.get(id)) : 0));

const buyableOf = (save) => visibleUpgrades(save)
  .map((upgrade) => ({ upgrade, cost: upgradeCost(save, upgrade.id) }))
  .filter(({ cost }) => cost !== null && cost <= save.shards)
  .sort((a, b) => a.cost - b.cost);

export const canBuyAny = (save) => buyableOf(save).length > 0;

function condition({ needs = {} }) {
  const parts = [];
  if (needs.rebirths) parts.push(`転生 ${needs.rebirths} 回`);
  if (needs.stage) parts.push(`ステージ ${needs.stage} を越える`);
  if (needs.id) parts.push(`「${byId.get(needs.id)?.name}」を段 ${needs.level ?? 1} にする`);
  return `${parts.join('・')}と開く`;
}

export function createUpgradeList({ list, tabs, buy }) {
  const cards = new Map();
  let tab = TABS[0];
  let listed = [];
  let opened = [];
  let samples = [];
  let save = null;

  const tabButtons = TABS.map((name) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'tab';
    button.setAttribute('role', 'tab');
    button.dataset.tab = name;
    button.innerHTML = `<span>${name}</span><em></em>`;
    button.addEventListener('click', () => open(name));
    tabs.append(button);
    return button;
  });

  function cardOf(upgrade) {
    let card = cards.get(upgrade.id);
    if (card) return card;
    card = document.createElement('button');
    card.type = 'button';
    card.className = 'upgrade';
    card.dataset.upgrade = upgrade.id;
    card.innerHTML = '<span class="upgrade-head"><span class="upgrade-name"></span><em class="upgrade-new" hidden>新</em></span>'
      + '<span class="upgrade-desc"></span><span class="upgrade-foot"><span class="upgrade-level"></span><em class="upgrade-step"><i></i></em>'
      + '<span class="upgrade-price"><span class="gem"></span><span></span></span></span><span class="upgrade-bar"><i></i></span>';
    card.querySelector('.upgrade-name').textContent = upgrade.name;
    setPhrases(card.querySelector('.upgrade-desc'), upgrade.desc);
    card.addEventListener('click', () => buy(upgrade.id, card));
    cards.set(upgrade.id, card);
    return card;
  }

  function paint(id) {
    const upgrade = byId.get(id);
    const card = cardOf(upgrade);
    const level = save.levels[id] ?? 0;
    const cost = upgradeCost(save, id);
    const endless = upgrade.max === Infinity;
    card.disabled = cost === null || save.shards < cost;
    card.classList.toggle('maxed', cost === null);
    card.querySelector('.upgrade-new').hidden = save.seen.includes(id) || level > freeLevel(upgrade);
    card.querySelector('.upgrade-level').textContent = endless ? `段 ${formatNumber(level)}` : `段 ${level} / ${upgrade.max}`;
    const step = save.rebirths || cost === null ? '' : stepText(upgrade, level);
    card.querySelector('.upgrade-step').hidden = !step;
    card.querySelector('.upgrade-step i').textContent = step;
    card.querySelector('.upgrade-bar').style.visibility = endless ? 'hidden' : '';
    card.querySelector('.upgrade-bar i').style.transform = `scaleX(${endless ? 0 : level / upgrade.max})`;
    card.querySelector('.upgrade-price .gem').hidden = cost === null;
    const price = cost === null ? '最大' : formatNumber(cost, 4, Math.ceil, save.purse ?? 0);
    card.querySelector('.upgrade-price span:last-child').textContent = price;
    card.querySelector('.upgrade-price').classList.toggle('long', price.length > 6);
    card.setAttribute('aria-label', `${upgrade.name} ${endless ? `段${level}` : `${upgrade.max}段中${level}段`} ${cost === null ? '最大' : `かけら${save.purse ? formatNumber(cost, 4, Math.ceil, save.purse) : cost}`}`);
    return card;
  }

  // 種類の多い組では、最大まで上げたものを後ろへ回す
  function idsOfTab() {
    if (tab === TABS[0]) return buyableOf(save).map(({ upgrade }) => upgrade.id);
    const ids = visibleUpgrades(save).filter((upgrade) => tabOf(upgrade) === tab).map(({ id }) => id);
    const isMaxed = (id) => upgradeCost(save, id) === null;
    return [...ids.filter((id) => !isMaxed(id)), ...ids.filter(isMaxed)];
  }

  function lockedCards() {
    return nextUpgrades(save, LOCKED_SHOWN).map((upgrade) => {
        const card = document.createElement('p');
        card.className = 'locked-skill';
        card.dataset.testid = 'locked-skill';
        card.innerHTML = '<b></b><span></span>';
        card.querySelector('b').textContent = upgrade.name;
        card.querySelector('span').textContent = condition(upgrade);
        return card;
      });
  }

  function skillCard(id, stage, calm, gift = false) {
    const { name, desc } = byId.get(id);
    const card = document.createElement('div');
    card.className = 'new-skill';
    card.dataset.testid = 'new-skill';
    card.dataset.skill = id;
    card.innerHTML = '<div><p class="new-skill-label">新しい技</p><h3></h3><p></p><p class="new-skill-free">1 段目は無料。もう使える！</p></div>';
    if (gift) card.querySelector('.new-skill-label').textContent = '初めて負けたごほうび';
    card.querySelector('h3').textContent = name;
    setPhrases(card.querySelector('h3 + p'), desc);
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

  function note() {
    if (listed.length > 0) return [];
    const text = document.createElement('p');
    text.className = 'list-note';
    text.textContent = tab === TABS[0] ? 'まだ買えない。もう一度挑戦して、かけらを集めよう' : 'まだ開いていない';
    return [text];
  }

  function render() {
    listed = idsOfTab();
    list.replaceChildren(...opened, ...listed.map(paint), ...note(), ...lockedCards());
  }

  function mark() {
    const buyable = buyableOf(save);
    tabButtons.forEach((button) => {
      const name = button.dataset.tab;
      const count = name === TABS[0] ? buyable.length : buyable.filter(({ upgrade }) => tabOf(upgrade) === name).length;
      button.setAttribute('aria-selected', String(name === tab));
      button.querySelector('em').textContent = count > 99 ? '99+' : count || '';
    });
  }

  function open(name) {
    tab = name;
    render();
    mark();
    list.scrollTop = 0;
  }

  return {
    // 挑戦を始めた時点で見えていた種類は、次から「新」を付けない
    remember(current) {
      markSeen(current, visibleUpgrades(current).map(({ id }) => id));
    },
    show(current, { openedStage, gift = false, hadFirst = false, calm }) {
      save = current;
      samples = [];
      opened = [];
      if (openedStage !== null) {
        const skills = visibleUpgrades(save).filter((upgrade) => freeLevel(upgrade) && !(hadFirst && upgrade.id === FIRST_SKILL) && upgrade.needs.stage === save.stage);
        opened = skills.map(({ id }) => skillCard(id, openedStage, calm));
      }
      else if (gift) opened = [skillCard(FIRST_SKILL, 0, calm, true)];
      // 開いた技があるときと買えるものが無いときは、種類の多い組を開く
      open((gift || opened.length === 0) && canBuyAny(save) ? TABS[0] : '鉄球');
    },
    // 一覧の位置が動かないように、並びは変えず、増えた分だけ後ろに足す
    refresh(current) {
      save = current;
      listed.forEach(paint);
      const added = idsOfTab().filter((id) => !listed.includes(id));
      const anchor = list.querySelector('.list-note, .locked-skill');
      for (const id of added) list.insertBefore(paint(id), anchor);
      listed.push(...added);
      const locked = list.querySelectorAll('.locked-skill');
      locked.forEach((card) => card.remove());
      list.querySelector('.list-note')?.remove();
      list.append(...note(), ...lockedCards());
      mark();
    },
    advance(ticks, calm) {
      for (const sample of samples) sample.advance(ticks, calm);
    },
    flash(card) {
      card.animate([{ background: '#3d7fa6', borderColor: '#ffffff', boxShadow: '0 0 20px #7fe7ff', color: '#ffffff' }, {}],
        { duration: BOUGHT_FLASH_MS, easing: 'ease-out' });
      card.querySelector('.upgrade-bar').animate([{ scale: '1 3', filter: 'brightness(2.5)' }, {}],
        { duration: BAR_POP_MS, easing: 'ease-out' });
    },
  };
}
