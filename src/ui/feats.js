import { FEATS, featNow, placeAtStage } from '../sim/feats.js';
import { stageAt } from '../sim/data.js';
import { STAGE_LIMIT } from '../sim/meta.js';
import { formatNumber, formatPower } from './format.js';
import { createGallery } from './gallery.js';

const TEXTS = {
  stage: (need) => (placeAtStage(need) ? `「${placeAtStage(need)}」に着く` : `ステージ ${need} に着く`),
  kills: (need) => `${formatNumber(need)} 体倒す`,
  golds: (need) => `金の敵を ${formatNumber(need)} 体倒す`,
  crowd: (need) => `1 ステージで ${formatNumber(need)} 体倒す`,
  rebirths: (need) => `${need} 回転生する`,
  kinds: (need) => `強化を ${need} 種そろえる`,
  level: (need) => `どれかの強化を ${formatNumber(need)} 段にする`,
  conquests: (need) => (need === 1 ? `全 ${STAGE_LIMIT} ステージを制覇する` : `ステージ ${STAGE_LIMIT} を ${need} 回越える`),
  shards: (need) => `かけらを ${formatNumber(need)} ためる`,
};
// 最後のステージは、近づくまで目標に出さない
const NEAR_LAST = 400;
const byId = (id) => document.getElementById(id);
const make = (tag, className, text = '') => Object.assign(document.createElement(tag), { className, textContent: text });
const textOf = ({ kind, need }) => TEXTS[kind](need);

// 目標の言い方（倒す・着く・する・越える）を、達成した言い方にする
const ENDINGS = [[/する$/, 'した'], [/す$/, 'した'], [/く$/, 'いた'], [/る$/, 'た']];
export function doneText(feat) {
  const text = textOf(feat);
  const [ending, done] = ENDINGS.find(([pattern]) => pattern.test(text));
  return text.replace(ending, done);
}

export const featToast = (fresh) => (fresh.length === 1 ? `記録達成！ ${doneText(fresh[0])}` : `記録を ${fresh.length} 個達成！`);

// 桁で伸びる数は、桁の割合で棒を伸ばす
function ratio(now, need) {
  if (now >= need) return 1;
  return need >= 1e4 ? Math.log10(Math.max(1, now)) / Math.log10(need) : now / need;
}

// 遊ぶだけで少しずつたまる組。ステージや転生は、ほかの所に出ている
const STEADY = {
  kills: (need) => `${formatNumber(need)} 体倒す`,
  golds: (need) => `金の敵 ${formatNumber(need)} 体`,
  kinds: (need) => `強化 ${need} 種`,
  level: (need) => `強化 ${formatNumber(need)} 段`,
};
const NEAR = 0.5;

// 半分より先まで来ている目標のうち、一番近いもの。無ければ null
function nearestGoal(save) {
  const have = new Set(save.feats);
  let best = null;
  for (const kind of Object.keys(STEADY)) {
    const feat = FEATS.find((one) => one.kind === kind && !have.has(one.id));
    const rate = feat ? Math.min(1, featNow(save, kind) / feat.need) : 0;
    if (rate >= (best?.rate ?? NEAR)) best = { feat, rate };
  }
  return best;
}

function nearRow({ feat, rate }) {
  const row = make('span', 'feat-near', STEADY[feat.kind](feat.need));
  const bar = make('span', 'feat-bar');
  const fill = make('i', '');
  fill.style.transform = `scaleX(${rate})`;
  bar.append(fill);
  row.append(bar);
  return row;
}

function goalRow(save, feat) {
  const row = make('li', 'feat-goal');
  const now = featNow(save, feat.kind);
  const bar = make('span', 'feat-bar');
  const fill = make('i', '');
  fill.style.transform = `scaleX(${ratio(now, feat.need)})`;
  bar.append(fill);
  row.append(make('span', 'feat-name', textOf(feat)), make('span', 'feat-now', `${formatNumber(now)} / ${formatNumber(feat.need)}`), bar);
  return row;
}

function statRows(save) {
  const { place } = stageAt(save.best);
  const rows = [
    // 前の版からの保存データには、次の挑戦まで無い
    ['1 発の最大ダメージ', save.topHit === undefined ? '次の挑戦から残る' : formatPower(save.topHit)],
    ['一番先のステージ', `${save.best + 1}${place ? `（${place}）` : ''}`],
    ['倒したモンスター', `${formatNumber(save.kills)} 体`],
    ['挑戦', `${formatNumber(save.attempts)} 回`],
    ['転生', `${save.rebirths} 回`],
  ];
  if (save.golds) rows.splice(3, 0, ['金の敵', `${formatNumber(save.golds)} 体`]);
  if (save.crowd) rows.splice(3, 0, ['1 ステージで倒した最多', `${formatNumber(save.crowd)} 体`]);
  if (save.conquests) rows.push(['全ステージ制覇', `${formatNumber(save.conquests)} 回`]);
  return rows.map(([name, value]) => {
    const row = make('li', '');
    row.append(make('span', '', name), make('b', '', value));
    return row;
  });
}

export function createFeats(root) {
  const dialog = byId('feats-dialog');
  const close = () => { dialog.hidden = true; };
  const gallery = createGallery(byId('gallery'));
  let current = null;
  const list = (id, rows) => {
    byId(id).replaceChildren(...rows);
    byId(`${id}-section`).hidden = rows.length === 0;
  };
  root.addEventListener('click', () => {
    const have = new Set(current.feats);
    const rest = FEATS.filter(({ id, kind }) => !have.has(id) && (kind !== 'conquests' || current.best + 1 >= NEAR_LAST));
    list('feats-stats', statRows(current));
    // 組ごとに、次の 1 つだけを目標として見せる
    const next = rest.filter((feat, i) => rest.findIndex(({ kind }) => kind === feat.kind) === i);
    // 近いものから並べる
    const near = new Map(next.map((feat) => [feat, ratio(featNow(current, feat.kind), feat.need)]));
    list('feats-next', next.sort((a, b) => near.get(b) - near.get(a)).map((feat) => goalRow(current, feat)));
    list('feats-done', FEATS.filter(({ id }) => have.has(id)).map((feat) => make('li', '', `✓ ${textOf(feat)}`)));
    gallery.show(current);
    dialog.hidden = false;
    dialog.firstElementChild.scrollTop = 0;
  });
  byId('feats-close').addEventListener('click', close);
  return {
    show(save) {
      current = save;
      const near = nearestGoal(save);
      root.replaceChildren(make('span', '', `記録 ${save.feats.length}/${FEATS.length}`), ...(near ? [nearRow(near)] : []));
    },
  };
}
