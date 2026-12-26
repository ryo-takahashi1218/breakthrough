// 最初に触れた 1 本だけを追う。読むときに変換するので、触ったまま画面の大きさが変わってもずれない
export function trackPointer(screen, ignored, toField) {
  const input = { pressed: false, x: 0, y: 0 };
  let activeId = null;
  let clientX = 0;
  let clientY = 0;
  // 1 フレームより短いタップも、次に読むときに 1 回は押したことにする
  let tapped = false;

  screen.addEventListener('pointerdown', (event) => {
    if (activeId !== null || event.button !== 0 || ignored.contains(event.target)) return;
    activeId = event.pointerId;
    tapped = true;
    clientX = event.clientX;
    clientY = event.clientY;
  });
  window.addEventListener('pointermove', (event) => {
    if (event.pointerId !== activeId) return;
    clientX = event.clientX;
    clientY = event.clientY;
  });
  const release = (event) => {
    if (event.pointerId === activeId) activeId = null;
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  window.addEventListener('blur', () => { activeId = null; });

  return () => {
    input.pressed = activeId !== null || tapped;
    tapped = false;
    return toField(clientX, clientY, input);
  };
}
