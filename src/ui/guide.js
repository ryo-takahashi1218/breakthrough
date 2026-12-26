import { HERO } from '../sim/data.js';

const HAND_MAX_PX = 72;
// 指を引く距離（手の高さに対する割合）
const TRAVEL_RATIO = 0.18;
const BOTTOM_MARGIN_PX = 2;
const TIP_GAP_PX = 1;
// 刃の届く円と文の間（論理座標）
const TEXT_GAP = 16;

// 初めての挑戦の案内。敵の下の縁を指で押しつづける絵と、主人公の上の文を置く
export function createGuide(root, view) {
  const text = root.querySelector('#guide-text');
  const finger = root.querySelector('#guide-finger');
  let target = null;
  let reach = 0;

  function place() {
    if (!target) return;
    const above = view.clientPoint(HERO.x, HERO.y - reach - TEXT_GAP);
    text.style.left = `${above.x}px`;
    text.style.top = `${above.y}px`;
    const tip = view.clientPoint(target.x, target.y + target.r);
    tip.y += TIP_GAP_PX;
    // 横持ちは敵の下が狭いので、指を引いた位置でも画面に収まる大きさに縮める
    const size = Math.min(HAND_MAX_PX, (window.innerHeight - tip.y - BOTTOM_MARGIN_PX) / (1 + TRAVEL_RATIO));
    finger.style.left = `${tip.x}px`;
    finger.style.top = `${tip.y}px`;
    finger.style.setProperty('--hand', `${size}px`);
    finger.style.setProperty('--travel', `${size * TRAVEL_RATIO}px`);
    // 手のひらが主人公の反対側へ伸びるように、左の敵には左右を反転する
    finger.classList.toggle('mirrored', target.x < HERO.x);
  }

  return {
    place,
    show(enemy, bladeReach) {
      target = enemy;
      reach = bladeReach;
      root.hidden = false;
      place();
    },
    hide() {
      target = null;
      root.hidden = true;
    },
  };
}
