const SETTINGS_KEY = 'breakthrough-settings-v1';

function load() {
  try {
    return JSON.parse(localStorage.getItem(SETTINGS_KEY)) ?? {};
  } catch {
    return {};
  }
}

function store(settings) {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // 保存の禁止や容量超過でも遊べるようにする
  }
}

export function createSettings(root) {
  const calmInput = root.querySelector('#calm-input');
  const systemCalm = matchMedia('(prefers-reduced-motion: reduce)');
  const saved = load();
  const setFlag = (key, value) => {
    saved[key] = value;
    store(saved);
  };
  calmInput.checked = saved.calm === true;
  calmInput.addEventListener('change', () => setFlag('calm', calmInput.checked));
  return { isCalm: () => systemCalm.matches || calmInput.checked, flag: (key) => saved[key] === true, value: (key) => saved[key], setFlag };
}
