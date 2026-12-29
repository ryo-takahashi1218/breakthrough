// 重い端末で、描く細かさを自動で下げる。下げても速くならないとき（省電力でコマ数が抑えられているときなど）は戻す
export const RATIOS = [2, 1.5, 1.2];
const SLOW_MS = 22;
const WINDOW = 45;
// これより長い間は、画面の切り替えや別のアプリなどのひと休みとみて数えない
const PAUSE_MS = 200;
// 細かさを変えた直後は、描き直しで遅い
const SETTLE = 12;
const GAIN = 0.9;

// setRatio(比) は、細かさが変わるたびに呼ばれる
export function createPace(setRatio) {
  let step = 0;
  let last = null;
  let skip = SETTLE;
  let count = 0;
  let sum = 0;
  let slowWindows = 0;
  // 細かさを下げる前の 1 コマの時間。効いたかを確かめている間だけ入る
  let before = null;
  let done = false;

  const move = (to) => {
    step = to;
    skip = SETTLE;
    slowWindows = 0;
    setRatio(RATIOS[step]);
  };

  return {
    rest() { last = null; },
    frame(now) {
      if (done) return;
      const took = last === null ? 0 : now - last;
      last = now;
      if (took <= 0 || took > PAUSE_MS) return;
      if (skip > 0) {
        skip -= 1;
        return;
      }
      sum += took;
      count += 1;
      if (count < WINDOW) return;
      const mean = sum / count;
      sum = 0;
      count = 0;
      if (before !== null) {
        const helped = mean < before * GAIN;
        before = null;
        if (!helped) {
          done = true;
          move(step - 1);
          return;
        }
      }
      slowWindows = mean > SLOW_MS ? slowWindows + 1 : 0;
      if (slowWindows < 2) return;
      if (step === RATIOS.length - 1) {
        done = true;
        return;
      }
      before = mean;
      move(step + 1);
    },
  };
}
