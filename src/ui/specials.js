import { GIANT, MARCH, TREASURE } from '../sim/meta.js';

// 特別な回の、始めの知らせ・上の端の印・結果のかけらの見出し・始めの音
export const SPECIALS = {
  treasure: { start: `お宝ラッシュ！ かけら ${TREASURE.shards} 倍`, mark: `お宝 ×${TREASURE.shards}`, earned: `お宝 ${TREASURE.shards} 倍！`, sound: 'star' },
  giant: { start: `巨大鉄球！ 威力 ${GIANT.damage} 倍`, mark: `巨大 ×${GIANT.damage}`, earned: '今回のかけら', sound: 'boom' },
  march: { start: `大行進！ かけら ${MARCH.shards} 倍`, mark: `大行進 ×${MARCH.shards}`, earned: `大行進 ${MARCH.shards} 倍！`, sound: 'boss' },
};
