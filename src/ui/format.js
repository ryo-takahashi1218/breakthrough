const MAN = 10000;

// 持っている数を多く見せないように切り捨てる
export function formatCount(value) {
  if (value < MAN) return String(value);
  const tenths = Math.floor(value / (MAN / 10));
  return tenths < 1000 ? `${tenths / 10}万` : `${Math.floor(tenths / 10)}万`;
}
