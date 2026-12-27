import { VERSION, VERSIONS } from './versions.js';

const make = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });

function entry({ version, date, notes }) {
  const item = make('section');
  const head = make('h3', `Ver. ${version}`);
  const time = make('time', date.replaceAll('-', '/'));
  time.dateTime = date;
  head.append(time);
  const list = make('ul');
  list.append(...notes.map((note) => make('li', note)));
  item.append(head, list);
  return item;
}

// 遊び方と設定・アップデート情報は、画面に収まるように 1 つずつ開く
export function showNews(root) {
  root.querySelector('#version').textContent = `Ver. ${VERSION}`;
  root.querySelector('#news-list').append(...VERSIONS.map(entry));
  const panels = [...root.querySelectorAll('details')];
  for (const panel of panels) {
    panel.addEventListener('toggle', () => {
      if (panel.open) for (const other of panels) if (other !== panel) other.open = false;
    });
  }
}
