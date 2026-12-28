// 見ているだけで進むので、戦っている間に端末の自動ロックで画面が消えないようにする。
// 使えないブラウザ（iOS 16.3 まで）や、電池が少なくて断られたときは、何もしない
const ASK_AGAIN_MS = 5000;

export function createAwake() {
  let lock = null;
  let wanted = false;
  let asking = false;
  let askedAt = -Infinity;

  async function ask() {
    asking = true;
    askedAt = performance.now();
    try {
      const got = await navigator.wakeLock.request('screen');
      // 画面を離れると、ブラウザのほうから外れる
      got.addEventListener('release', () => { if (lock === got) lock = null; });
      lock = got;
      if (!wanted) drop();
    } catch {
      lock = null;
    }
    asking = false;
  }

  function drop() {
    const old = lock;
    lock = null;
    old?.release().catch(() => {});
  }

  return {
    // 毎フレーム呼んでよい
    keep(on) {
      wanted = on;
      if (!('wakeLock' in navigator)) return;
      if (!on) {
        if (lock) drop();
      } else if (!lock && !asking && !document.hidden && performance.now() - askedAt > ASK_AGAIN_MS) ask();
    },
  };
}
