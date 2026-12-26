import { STAGES, UPGRADES } from '../sim/data.js';
import { upgradeCost } from '../sim/meta.js';

const BOUGHT_FLASH_MS = 450;
const DOT_POP_MS = 400;

const byId = (id) => document.getElementById(id);

export const upgradeButtons = [...document.querySelectorAll('[data-upgrade]')];

for (const button of upgradeButtons) {
  const { name, maxLevel } = UPGRADES.find(({ id }) => id === button.dataset.upgrade);
  button.innerHTML = `<span class="upgrade-name">${name}</span>`
    + `<span class="upgrade-dots">${'<i></i>'.repeat(maxLevel)}</span>`
    + '<span class="upgrade-price"><span class="gem"></span><span></span></span>';
}

const isFirstShopping = (save) => Object.values(save.levels).every((level) => level === 0);

// 案内は、強化を 1 つも買っていない状態で来た画面にだけ出し、買ったら再挑戦の文に変える
function updateResultGuide(save) {
  const guide = byId('result-guide');
  const bought = !guide.hidden && !isFirstShopping(save);
  byId('retry-button').classList.toggle('pulse', bought);
  if (guide.hidden) return;
  if (bought) guide.textContent = '強くなった！「もう一度」で再挑戦';
  else if (upgradeButtons.some((button) => !button.disabled)) guide.textContent = '光っている強化をタップ';
  else guide.textContent = '「もう一度」で再挑戦';
}

export function showUpgrades(save) {
  byId('result-shards').textContent = save.shards;
  for (const button of upgradeButtons) {
    const id = button.dataset.upgrade;
    const { name, maxLevel } = UPGRADES.find((upgrade) => upgrade.id === id);
    const level = save.levels[id];
    const cost = upgradeCost(save, id);
    button.disabled = cost === null || save.shards < cost;
    button.querySelectorAll('.upgrade-dots i').forEach((dot, i) => dot.classList.toggle('lit', i < level));
    button.querySelector('.upgrade-price .gem').hidden = cost === null;
    button.querySelector('.upgrade-price span:last-child').textContent = cost ?? '最大';
    button.setAttribute('aria-label', `${name} ${maxLevel}段中${level}段 ${cost === null ? '最大' : `かけら${cost}`}`);
  }
  updateResultGuide(save);
}

export function flashBought(button, level) {
  button.animate(
    [{ background: '#3d7fa6', borderColor: '#ffffff', boxShadow: '0 0 20px #7fe7ff', color: '#ffffff' }, {}],
    { duration: BOUGHT_FLASH_MS, easing: 'ease-out' },
  );
  button.querySelectorAll('.upgrade-dots i')[level - 1].animate(
    [{ transform: 'scale(2.4)', background: '#ffffff' }, {}],
    { duration: DOT_POP_MS, easing: 'ease-out' },
  );
}

export function fillResult(result, save) {
  const percent = Math.floor((result.killed / result.total) * 100);
  byId('result-title').textContent = result.won ? 'クリア！' : 'やられた…';
  byId('result-screen').dataset.outcome = result.won ? 'won' : 'lost';
  byId('result-progress-label').textContent = `${STAGES[result.stage].name}  ${percent}%`;
  byId('result-progress-bar').style.transform = `scaleX(${result.killed / result.total})`;
  byId('result-earned').textContent = result.shards;
  byId('result-guide').hidden = !isFirstShopping(save);
  showUpgrades(save);
  byId('retry-button').textContent = `${result.won ? '次へ' : 'もう一度'}（${STAGES[save.stage].name}）`;
}
