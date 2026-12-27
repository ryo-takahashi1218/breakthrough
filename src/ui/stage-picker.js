import { stageAt } from '../sim/data.js';

// 矢印 2 つと合わせて、幅 360 に 44px で収まる数
const SLOTS = 6;

export function createStagePicker(root, choose) {
  let start = 0;
  let latest = 0;
  let chosen = 0;

  const button = (className, label, onClick) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.className = className;
    if (label) element.setAttribute('aria-label', label);
    element.addEventListener('click', onClick);
    return element;
  };
  const lastStart = () => Math.max(0, latest - SLOTS + 1);
  const move = (by) => {
    start = Math.max(0, Math.min(lastStart(), start + by));
    render();
  };
  const previous = button('stage-move', '前の番号', () => move(-SLOTS));
  const next = button('stage-move', '次の番号', () => move(SLOTS));
  previous.textContent = '‹';
  next.textContent = '›';
  const slots = Array.from({ length: SLOTS }, () => button('stage-pick', null, (event) => choose(Number(event.currentTarget.dataset.stage))));
  root.append(previous, ...slots, next);

  function render() {
    slots.forEach((slot, i) => {
      const index = start + i;
      const isLatest = index === latest;
      slot.dataset.stage = index;
      slot.disabled = index > latest;
      slot.classList.toggle('latest', isLatest);
      slot.setAttribute('aria-pressed', String(index === chosen));
      slot.setAttribute('aria-label', `${stageAt(index).name}${isLatest ? '（最新）' : ''}`);
      slot.innerHTML = `<span>${index + 1}</span>${isLatest ? '<small>最新</small>' : ''}`;
    });
    previous.hidden = next.hidden = latest < SLOTS;
    previous.disabled = start === 0;
    next.disabled = start === lastStart();
  }

  return {
    // 一覧を開き直すときは、一番先が見える位置にそろえる
    show(save, stage, reset) {
      latest = save.stage;
      chosen = stage;
      if (reset) start = lastStart();
      if (stage < start || stage >= start + SLOTS) start = Math.max(0, Math.min(lastStart(), stage - SLOTS / 2));
      root.hidden = latest === 0 && !save.cleared && !save.rebirths;
      render();
    },
  };
}
