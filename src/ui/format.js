// 「じょ」は、端末に無いことがある𥝱ではなく秭を使う
const UNITS = [
  '', '万', '億', '兆', '京', '垓', '秭', '穣', '溝', '澗', '正', '載', '極', '恒河沙', '阿僧祇', '那由他', '不可思議', '無量大数',
];

// 無量大数の次は、頭に漢字を付けてもう一巡する（超、超万、超億…超無量大数、絶、絶万…）
const RANKS = ['', '超', '絶', '神', '覇', '天', '龍', '星', '宙', '冥', '滅', '創', '幻', '夢', '光', '無', '闇', '炎', '雷', '嵐', '海', '空', '虹', '刻', '永'];
const LAST_UNIT = UNITS.length * RANKS.length;
const nameOf = (unit) => `${RANKS[Math.floor(unit / UNITS.length)]}${UNITS[unit % UNITS.length]}`;

// 何番目の単位で出る数か。名前の付いた単位を超えると LAST_UNIT。shift は、value から外してある桁
export function unitOf(value, shift = 0) {
  if (shift > 0) return Math.min(LAST_UNIT, unitOf(value * 10 ** (shift % 4)) + Math.floor(shift / 4));
  let unit = 0;
  for (let rest = value; rest >= 10000 && unit < LAST_UNIT; rest /= 10000) unit += 1;
  return unit;
}

export const unitText = (unit) => (unit < LAST_UNIT ? `かけらが「${nameOf(unit)}」に届いた！` : 'かけらが、数の単位を超えた！');

const nudgeOf = (round) => (round === Math.ceil ? -1e-6 : 1e-6);

function power(value, round, shift) {
  const exponent = Math.floor(Math.log10(value));
  return `${round((value / 10 ** exponent) * 100 + nudgeOf(round)) / 100}e${exponent + shift}`;
}

// 1 発の最大ダメージ（10 の何乗か）が、前の最高の何倍になったか。10 倍に届かなければ空
export const leapText = (before, now) => (before > 0 && now - before >= 1 ? `${formatPower(now)}（前の ${formatPower(now - before)} 倍）` : '');

// 10 の何乗かで持っている数
export function formatPower(exponent, digits = 3) {
  const shift = Math.max(0, Math.floor(exponent) - 12);
  return formatNumber(10 ** (exponent - shift), digits, Math.floor, shift);
}

// 持っている数は切り捨て（多く見せない）、値段は切り上げ（安く見せない）
// shift は、value から外してある桁
export function formatNumber(value, digits = 4, round = Math.floor, shift = 0) {
  if (!Number.isFinite(value)) return '∞';
  if (value < 10000 && shift === 0) return Math.round(value).toLocaleString('en-US');
  if (value <= 0) return '0';
  // 外してある桁のほうが多い小さい数は、桁を戻して読む
  if (value < 1) return formatNumber(value * 10 ** Math.min(4, shift), digits, round, Math.max(0, shift - 4));
  // 外してある桁も合わせて、4 桁ごとの単位に分ける
  const ahead = shift % 4;
  const inner = unitOf(value * 10 ** ahead);
  const unit = inner + (shift - ahead) / 4;
  if (unit >= LAST_UNIT) return power(value, round, shift);
  const rest = (value * 10 ** ahead) / 10000 ** inner;
  // 長い単位は、数字を減らして場所を空ける
  const step = 10 ** Math.max(0, Math.min(digits, nameOf(unit).length > 2 ? 2 : digits) - Math.floor(Math.log10(rest)) - 1);
  const short = round(rest * step + nudgeOf(round)) / step;
  if (short >= 10000 && unit + 1 < LAST_UNIT) return `1${nameOf(unit + 1)}`;
  return `${short.toLocaleString('en-US', { maximumFractionDigits: 3 })}${nameOf(unit)}`;
}
