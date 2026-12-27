// 𥝱から先は端末の字が無いことがあるので、指数にする
const UNITS = ['', '万', '億', '兆', '京', '垓'];

// 持っている数は切り捨て（多く見せない）、値段は切り上げ（安く見せない）
export function formatNumber(value, digits = 4, round = Math.floor) {
  if (!Number.isFinite(value)) return '∞';
  if (value < 10000) return Math.round(value).toLocaleString('en-US');
  const nudge = round === Math.ceil ? -1e-6 : 1e-6;
  let unit = 0;
  let rest = value;
  while (rest >= 10000 && unit < UNITS.length) {
    rest /= 10000;
    unit += 1;
  }
  if (unit === UNITS.length) {
    const exponent = Math.floor(Math.log10(value));
    return `${round((value / 10 ** exponent) * 100 + nudge) / 100}e${exponent}`;
  }
  const step = 10 ** Math.max(0, digits - Math.floor(Math.log10(rest)) - 1);
  const short = round(rest * step + nudge) / step;
  if (short >= 10000 && unit + 1 < UNITS.length) return `1${UNITS[unit + 1]}`;
  return `${short.toLocaleString('en-US', { maximumFractionDigits: 3 })}${UNITS[unit]}`;
}
