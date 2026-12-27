// 強化の表（upgrades.js と JSON）で使える stat の名前は、ここにあるものだけ。
// 値は (init + add の合計) × mul の積を、min・max で切ったもの。down は小さいほど良い
export const STATS = {
  // 鉄球
  'reach': { init: 70 },                      // 鎖の長さ
  'ball.radius': { init: 9 },                 // 鉄球の半径
  'ball.count': { init: 1, max: 8 },          // 鉄球の数
  'ball.spin': { init: 1 },                   // 1 秒の回転数
  'power': { init: 10 },                      // 1 回の当たりの基本ダメージ（技もこれの何倍かで効く）
  'damage': { init: 1 },                      // 全部のダメージの倍率（when の boss・wall・crit・gold が使える）
  'crit.chance': { init: 0.05, max: 1 },
  'crit.damage': { init: 2.5 },               // 会心の倍率
  'knockback': { init: 18, max: 150 },        // 吹っ飛ぶ距離
  'big.damage': { init: 1 },                  // かべとボスへの倍率
  // まもり
  'hp': { init: 100 },                        // 体力の最大（when は効かない）
  'heal.kill': { init: 0 },                   // 1 体倒すと戻る体力
  'heal.hit': { init: 0.5 },                  // かべ・ボスに当てたときに戻る量（heal.kill の何倍か）
  'heal.hitCap': { init: 0.6, max: 2 },       // 1 回の挑戦で heal.hit が戻せる量（最大の体力の何倍か）
  'heal.cap': { init: 0.1, max: 0.5 },        // 1 秒に回復できる量（最大の体力の何倍か）
  'regen': { init: 0, max: 0.05 },            // 1 秒ごとに戻る体力（最大の体力の何倍か）
  'armor': { init: 0, max: 0.8 },             // 噛まれるダメージを減らす割合
  'bite.interval': { init: 30, max: 90 },     // 噛まれる間隔（tick。長いほど良い）
  'enemy.slow': { init: 0, max: 0.6 },        // 寄ってくるモンスターを遅くする割合
  'lastStand.ticks': { init: 0, max: 300 },   // ひと暴れの長さ（tick）
  'lastStand.spin': { init: 1 },              // ひと暴れ中の回る速さの倍率
  // 移動
  'walk.speed': { init: 1, max: 1.6 },        // 歩く速さの倍率
  'dash.speed': { init: 2.5, max: 3.5 },        // 走るときの倍率
  // かせぎ
  'shards': { init: 1 },                      // かけら全部の倍率（when の boss・wall・crit・gold が使える）
  'shards.wall': { init: 1 },
  'shards.boss': { init: 1 },
  'gold.chance': { init: 0, max: 0.5 },
  'gold.value': { init: 4 },                  // 金のモンスターのかけらの倍率
  'spawn': { init: 1, max: 2.5 },             // 湧く数の倍率
  // 衝撃波（技は damage の stat が 0 なら出ない）
  'wave.damage': { init: 0 },                 // power の何倍か
  'wave.range': { init: 24, max: 400 },       // 鉄球の外へ広がる距離
  // ぶつかり連鎖
  'bump.damage': { init: 0 },                 // power の何倍か
  'bump.chain': { init: 1, max: 6 },          // 玉突きの段数
  'bump.big': { init: 4 },                    // かべ・ボスに当たったときの倍率
  // 倒すと弾ける
  'burst.chance': { init: 0, max: 1 },
  'burst.damage': { init: 0 },                // 爆風（power の何倍か）
  'burst.shard': { init: 0 },                 // 破片（power の何倍か）
  'burst.radius': { init: 34, max: 150 },
  'burst.count': { init: 0, max: 8 },         // 破片の数
  'burst.range': { init: 220, max: 400 },     // 破片がかべ・ボスへ届く距離
  // 稲妻（会心で出る）
  'bolt.damage': { init: 0 },                 // power の何倍か
  'bolt.jumps': { init: 0, max: 12 },         // 飛び移る数
  'bolt.range': { init: 120, max: 400 },
  'bolt.perTick': { init: 8, max: 24 },       // 1 tick に出る稲妻の数
  // ためた一撃
  'blow.damage': { init: 0 },                 // power の何倍か
  'blow.kills': { init: 45, min: 10, down: true },  // たまるまでに倒す数
  'blow.radius': { init: 60, max: 200 },
  // 足ぶみ
  'stomp.damage': { init: 0 },                // power の何倍か
  'stomp.radius': { init: 70, max: 400 },
  'stomp.interval': { init: 60, min: 15, down: true },
};

// 主人公の状態の条件。どの stat にも使える（reach・ball.count・hp は挑戦の始めの値のまま）
export const WHEN_STATE = ['stopped', 'lowHp', 'dashing'];
// 当たる相手や当たり方の条件。WHEN_TARGET_STATS にだけ使える
export const WHEN_TARGET = ['boss', 'wall', 'crit', 'gold'];
export const WHEN_TARGET_STATS = ['damage', 'shards'];
// lowHp は、体力がこの割合より少ないとき
export const LOW_HP = 0.3;
