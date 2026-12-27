export const INK = '#0a0a18';
export const BLADE_LIGHT = '#e8fbff';
export const BLADE_CYAN = '#5ad1ff';
export const BLADE_DEEP = '#2f6dff';
export const GOLD = '#ffd76a';
export const GOLD_DEEP = '#ff9f3a';
export const HURT = '#ff2f4a';
export const STAGE_RIMS = ['#ff6b6b', '#b06bff', '#3fe0a0', '#ff8a3c', '#ff5fc4', '#a8ff5a', '#ff3b3b', '#dfe6ff',
  '#ffd24a', '#8ff0ff', '#ff9af0', '#ffb040', '#a8e8ff', '#ff8ab8', '#ff8a3c', '#d8ff7a'];
// monsters.js の体の色と合わせる（砕けた粒の色に使う）
export const MONSTER_BODIES = ['#cdb4ff', '#e2557a', '#4f86c6', '#9b93a8', '#cf7f4c', '#4fa08c', '#a48a80', '#4a3596',
  '#f4f0ff', '#6cc4f8', '#8f9cf0', '#c89050', '#3c5a8c', '#ffd878', '#f0603c', '#e8c858'];
// ステージごとの空の色（上・下）
export const STAGE_SKIES = [
  ['#0b0e22', '#1a1f4a'], ['#120b26', '#2a1a52'], ['#07181c', '#0f3a40'], ['#1c0e14', '#4a2030'],
  ['#150a24', '#3c1850'], ['#0a1612', '#1b3f2c'], ['#1a0810', '#4c1020'], ['#05050c', '#1c1c38'],
  ['#0a0620', '#3a2468'],
  ['#1a3a6a', '#6a8ac0'], ['#0a1030', '#2a4a8a'], ['#021420', '#06465c'], ['#160e08', '#4a3018'],
  ['#0a1a2c', '#4a7a9c'], ['#2a0c24', '#7a3060'], ['#1c0808', '#5c1c14'], ['#1c1808', '#5c5020'],
];

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

// 同じモンスターがまた出るときは、縁の色を周ごとに変える
const TINT_RIMS = ['#7dffea', '#ffe38a', '#ff7ae0', '#9fb4ff'];
export const rimOf = ({ monsterIndex, tint, castle }) => (castle ? '#ffe38a' : tint ? TINT_RIMS[(tint - 1) % TINT_RIMS.length] : STAGE_RIMS[monsterIndex]);
export const bossNameOf = ({ lord, place, monster }) => (lord !== null ? `${place}の主` : `おお${monster}`);

export function mix(from, to, ratio) {
  const target = channels(to);
  return `rgb(${channels(from).map((value, i) => Math.round(value + (target[i] - value) * ratio)).join(',')})`;
}

export function withAlpha(hex, alpha) {
  return `rgba(${channels(hex).join(',')},${alpha})`;
}
