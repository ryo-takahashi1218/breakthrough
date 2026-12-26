export const INK = '#0a0a18';
export const SKY_TOP = '#0b0e22';
export const SKY_BOTTOM = '#1a1f4a';
export const BLADE_LIGHT = '#e8fbff';
export const BLADE_CYAN = '#5ad1ff';
export const BLADE_DEEP = '#2f6dff';
export const GOLD = '#ffd76a';
export const GOLD_DEEP = '#ff9f3a';
export const TSUBU_BODY = '#15122b';
export const TSUBU_CHUNK = '#4a3f86';
export const HURT = '#ff2f4a';
export const STAGE_RIMS = ['#ff6b6b', '#b06bff'];

const channels = (hex) => [1, 3, 5].map((at) => parseInt(hex.slice(at, at + 2), 16));

export function mix(from, to, ratio) {
  const target = channels(to);
  return `rgb(${channels(from).map((value, i) => Math.round(value + (target[i] - value) * ratio)).join(',')})`;
}

export function withAlpha(hex, alpha) {
  return `rgba(${channels(hex).join(',')},${alpha})`;
}
