import { setPhrases } from './phrases.js';
import { VERSION, VERSIONS } from './versions.js';

// 最後にアップデート情報を開いたときの版
const READ_KEY = 'breakthrough-news-read';
// 初めに見せる、遊びを足した版の数と、読んでいない直近の版の数
const BIG = 8;
const NEAR = 3;

function readVersion() {
  try {
    return localStorage.getItem(READ_KEY);
  } catch {
    return null;
  }
}

function markRead() {
  try {
    localStorage.setItem(READ_KEY, VERSION);
  } catch {
    // 保存の禁止でも読めるようにする
  }
}

const make = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });

function entry({ version, date, notes }) {
  const item = make('section');
  const head = make('h3', `Ver. ${version}`);
  const time = make('time', date.replaceAll('-', '/'));
  time.dateTime = date;
  head.append(time);
  const list = make('ul');
  list.append(...notes.map((note) => {
    const item = make('li');
    setPhrases(item, note);
    return item;
  }));
  item.append(head, list);
  return item;
}

// まだ読んでいない版の数。一度も開いていなければ、最新の 1 つだけを新しいとする
function unreadCount() {
  const at = VERSIONS.findIndex(({ version }) => version === readVersion());
  return at < 0 ? 1 : at;
}

// 遊び方と設定・アップデート情報は、画面に収まるように 1 つずつ開く
export function showNews(root, played) {
  root.querySelector('#version').textContent = `Ver. ${VERSION}`;
  const entries = VERSIONS.map(entry);
  const box = root.querySelector('#news-list');
  box.append(...entries);
  const news = root.querySelector('#news');
  // 初めて遊ぶ人には、どの版も新しくない
  const unread = played ? unreadCount() : 0;
  for (const each of entries.slice(0, unread)) each.classList.add('fresh');
  news.classList.toggle('fresh', unread > 0);
  // 新しい遊びが埋もれないように、初めは、最新の版・読んでいない直近の版・遊びを足した版（x.y.0）の新しいものだけを見せる
  let big = 0;
  const rest = entries.filter((each, i) => {
    if (VERSIONS[i].version.endsWith('.0')) big += 1;
    else if (i >= Math.min(NEAR, Math.max(1, unread))) return true;
    return big > BIG;
  });
  for (const each of rest) each.hidden = true;
  const more = make('button', '前の版も全部見る');
  more.type = 'button';
  more.addEventListener('click', () => {
    for (const each of rest) each.hidden = false;
    more.hidden = true;
  });
  box.append(more);
  if (!played) markRead();
  news.addEventListener('toggle', () => {
    if (!news.open) return;
    news.classList.remove('fresh');
    markRead();
  });
  const panels = [...root.querySelectorAll('details')];
  for (const panel of panels) {
    panel.addEventListener('toggle', () => {
      if (panel.open) for (const other of panels) if (other !== panel) other.open = false;
    });
  }
}
