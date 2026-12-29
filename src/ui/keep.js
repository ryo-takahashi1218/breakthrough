// navigator.standalone は iPhone の Safari にだけある。ホーム画面のアプリなら true
const inSafariTab = () => navigator.standalone === false;

// Safari は、開かずに 7 日使うと保存データを消す。失うと痛くなる 1 回目の転生から、控えを取るまで勧める
// 控えは古くなるので、転生が進んだらもう一度勧める
const BACK_UP_AGAIN = 10;
export function shouldBackUp({ rebirths }, settings) {
  if (!inSafariTab() || rebirths === 0) return false;
  const last = settings.value('backed-up-at');
  // 引き継ぎや最初からで回数が戻ったときも、もう一度勧める
  return !(rebirths >= last && rebirths < last + BACK_UP_AGAIN);
}

// 消さないように頼む。聞く画面が出るブラウザがあるので、アプリとして開いたときだけ
export function askToKeep() {
  if (navigator.standalone !== true) return;
  navigator.storage?.persist?.().catch(() => {});
}
