import { FIELD, HERO } from '../../sim/data.js';
import { GIANT } from '../../sim/meta.js';

// 主人公の位置を変えずに、まわりを s 倍にする変換
export const zoom = (base, s) => ({ k: base.k * s, x: base.x + HERO.x * base.k * (1 - s), y: base.y + HERO.y * base.k * (1 - s) });

export const scaleOf = (run) => run.view?.scale ?? 1;
export const heroScale = (s) => Math.max(s, 0.72);
// 引いても見分けられるように、敵と粒の見た目の大きさに下限を置く
export const foeBoost = (s) => Math.max(s, 0.62) / s;
export const backScale = (s) => Math.max(s, 0.62);
export const toScreen = (s, x, y) => ({ x: HERO.x + (x - HERO.x) * s, y: HERO.y + (y - HERO.y) * s });
export const viewBounds = (run) => ({ x0: run.view?.x0 ?? 0, w: run.view?.w ?? FIELD.w });

// 画面の外まで伸びる鎖と巨大な鉄球は、描く大きさを画面に収まる範囲にする
export const giantScale = (run) => (run.special === 'giant' ? GIANT.size : 1);
export function shownWeapon(run, s) {
  const { reach, ballRadius } = run.weapon;
  const far = Math.min(reach, 800 / s);
  return { reach: far, ball: Math.min(ballRadius, (46 * giantScale(run)) / s, Math.max(6, far * 0.45)), offScreen: reach * s > 200 };
}
