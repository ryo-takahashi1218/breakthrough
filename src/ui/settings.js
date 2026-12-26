const SETTINGS_KEY = 'breakthrough-settings-v1';

function loadCalm() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY))?.calm === true;
  } catch {
    return false;
  }
}

function storeCalm(calm) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify({ calm }));
  } catch {
    // 保存の禁止や容量超過でも遊べるようにする
  }
}

export function createSettings(root) {
  const calmInput = root.querySelector('#calm-input');
  const systemCalm = matchMedia('(prefers-reduced-motion: reduce)');
  calmInput.checked = loadCalm();
  calmInput.addEventListener('change', () => storeCalm(calmInput.checked));
  return { isCalm: () => systemCalm.matches || calmInput.checked };
}
