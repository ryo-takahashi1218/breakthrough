import { TICKS_PER_SECOND } from '../sim/data.js';

const TICK_MS = 1000 / TICKS_PER_SECOND;
const MAX_TICKS_PER_FRAME = 5;

// onFrame には、この 1 フレームで進める tick の数を渡す
export function startLoop(speed, onFrame) {
  let last = performance.now();
  let owed = 0;
  const frame = (now) => {
    requestAnimationFrame(frame);
    owed = Math.min(owed + Math.max(0, now - last), TICK_MS * MAX_TICKS_PER_FRAME);
    last = now;
    if (document.hidden) {
      owed = 0;
      return;
    }
    // 60Hz の画面で、時刻の誤差のために 0 と 2 を行き来しないようにする
    const ticks = Math.floor(owed / TICK_MS + 0.05);
    owed = Math.max(0, owed - ticks * TICK_MS);
    onFrame(ticks * speed);
  };
  requestAnimationFrame(frame);
}
