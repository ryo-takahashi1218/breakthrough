// 「じょ」は、端末に無いことがある𥝱ではなく秭を使う
const UNITS = [
  '', '万', '億', '兆', '京', '垓', '秭', '穣', '溝', '澗', '正', '載', '極', '恒河沙', '阿僧祇', '那由他', '不可思議', '無量大数',
];

// 何番目の単位で出る数か。無量大数を超えると UNITS.length
export function unitOf(value) {
  let unit = 0;
  for (let rest = value; rest >= 10000 && unit < UNITS.length; rest /= 10000) unit += 1;
  return unit;
}

export const unitText = (unit) => (unit < UNITS.length ? `かけらが「${UNITS[unit]}」に届いた！` : 'かけらが、数の単位を超えた！');

const nudgeOf = (round) => (round === Math.ceil ? -1e-6 : 1e-6);

function power(value, round, shift) {
  const exponent = Math.floor(Math.log10(value));
  return `${round((value / 10 ** exponent) * 100 + nudgeOf(round)) / 100}e${exponent + shift}`;
}

// 持っている数は切り捨て（多く見せない）、値段は切り上げ（安く見せない）
// shift は、value から外してある桁
export function formatNumber(value, digits = 4, round = Math.floor, shift = 0) {
  if (!Number.isFinite(value)) return '∞';
  if (shift > 0 && value > 0) return power(value, round, shift);
  if (value < 10000) return Math.round(value).toLocaleString('en-US');
  const nudge = nudgeOf(round);
  const unit = unitOf(value);
  if (unit === UNITS.length) {
    return power(value, round, 0);
  }
  const rest = value / 10000 ** unit;
  // 長い単位は、数字を減らして場所を空ける
  const step = 10 ** Math.max(0, Math.min(digits, UNITS[unit].length > 2 ? 2 : digits) - Math.floor(Math.log10(rest)) - 1);
  const short = round(rest * step + nudge) / step;
  if (short >= 10000 && unit + 1 < UNITS.length) return `1${UNITS[unit + 1]}`;
  return `${short.toLocaleString('en-US', { maximumFractionDigits: 3 })}${UNITS[unit]}`;
}
