import { VERSION } from './versions.js';

const PREFIX = 'breakthrough-files-';
const NAME = PREFIX + VERSION;

// いま読み込んだファイルを、版ごとに 1 組だけ控える。組がそろってから前の版を消すので、版が混ざらない
async function keepFiles(root) {
  const cache = await caches.open(NAME);
  if ((await cache.keys()).length > 0) return;
  const loaded = performance.getEntriesByType('resource').map(({ name }) => name.split(/[?#]/)[0]);
  await cache.addAll([...new Set([root, ...loaded])].filter((url) => url.startsWith(root)));
  for (const name of await caches.keys()) {
    if (name.startsWith(PREFIX) && name !== NAME) await caches.delete(name);
  }
}

// 一度開いたら、次からは通信できなくても遊べるようにする。使えないブラウザや保存の禁止では、何もしない
export async function keepForOffline() {
  if (!('serviceWorker' in navigator) || !('caches' in window)) return;
  try {
    const { scope } = await navigator.serviceWorker.register('sw.js');
    await keepFiles(scope);
  } catch {
    // 控えが作れなくても、通信できれば遊べる
  }
}
