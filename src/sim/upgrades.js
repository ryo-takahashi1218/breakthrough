// 1 行が強化 1 種。効き目は effects（1 段ごと）だけで決まる
//   add: 段ごとに足す / mul: 段ごとに掛ける / first: 1 段目の量を足し、2 段目から add か mul で伸びる
//   when: stats.js の WHEN_STATE・WHEN_TARGET / per: { id, every } は、その強化の every 段ごとに効き目が 1 倍ぶん増える
//   needs: { stage（0 始まり）, id と level, rebirths }。free は開いた時点で 1 段目が付く
// 値段は表の値をそのまま使わず、下の 2 つで全部まとめて動かす
export const COST_SCALE = 0.4;
export const GROWTH_POWER = 1.5;

const row = (id, name, group, desc, max, cost, growth, needs, effects, free) => ({
  id, name, group, desc, max, maxLevel: max,
  cost: Math.round(cost * COST_SCALE),
  // 鉄球の数は上限が小さく、もともと急なので変えない
  growth: id === 'blades' ? growth : growth ** GROWTH_POWER,
  needs, effects, ...(free ? { free: true } : {}),
});
const N = Infinity;

export const UPGRADES = [
  row('reach', '鎖の長さ', '鉄球', '鎖が伸び、遠くの敵まで届く', N, 40, 1.8, { stage: 0 }, [{ stat: 'reach', mul: 1.12 }, { stat: 'damage', mul: 1.03 }]),
  row('width', '鉄球の大きさ', '鉄球', '鉄球が大きく重くなる', N, 44, 1.8, { stage: 0 }, [{ stat: 'ball.radius', mul: 1.05 }, { stat: 'power', mul: 1.07 }, { stat: 'knockback', mul: 1.04 }]),
  row('spin', '回る速さ', '鉄球', '鉄球が速く回る', N, 50, 1.8, { stage: 0 }, [{ stat: 'ball.spin', mul: 1.15 }]),
  row('power', '威力', '鉄球', '1 回のダメージが増える', N, 40, 1.8, { stage: 0 }, [{ stat: 'power', mul: 1.25 }]),
  row('wallBreaker', 'かべ砕き', '鉄球', 'かべへのダメージが 1.4 倍', 10, 700, 2.4, { stage: 1 }, [{ stat: 'damage', mul: 1.4, when: 'wall' }]),
  row('heavyCore', '鉄の芯', '鉄球', '鉄球に芯が入り、威力が 2 倍', 1, 2100, 1, { stage: 1, id: 'power', level: 4 }, [{ stat: 'power', mul: 2 }]),
  row('longLink', '長い輪', '鉄球', '鎖が一気に 1.5 倍に伸びる', 1, 1700, 1, { id: 'reach', level: 5 }, [{ stat: 'reach', mul: 1.5 }]),
  row('oil', '油さし', '鉄球', '回る速さが一気に 1.5 倍', 1, 2100, 1, { id: 'spin', level: 5 }, [{ stat: 'ball.spin', mul: 1.5 }]),
  row('blades', '鉄球の数', '鉄球', '鉄球が 1 つ増える', 5, 7800, 14, { stage: 2 }, [{ stat: 'ball.count', add: 1 }], true),
  row('critChance', '会心の出やすさ', '鉄球', '強い一撃の会心が出やすくなる', 10, 21000, 2.2, { stage: 3 }, [{ stat: 'crit.chance', add: 0.05 }]),
  row('giantHunter', '大物狩り', '鉄球', 'ボスへのダメージが 1.4 倍', 10, 41000, 2.4, { stage: 3 }, [{ stat: 'damage', mul: 1.4, when: 'boss' }]),
  row('roadRoller', '踏ん張り', '鉄球', '止められている間、威力が上がる', 5, 7800, 2.3, { id: 'wallBreaker', level: 3 }, [{ stat: 'damage', mul: 1.25, when: 'stopped' }]),
  row('critEdge', '急所打ち', '鉄球', '会心のダメージが増える', 25, 41000, 2.1, { id: 'critChance', level: 2 }, [{ stat: 'crit.damage', mul: 1.15 }]),
  row('momentum', '勢い', '鉄球', '走っている間は速く強く回る', 5, 100, 2.4, { id: 'stride', level: 2 }, [{ stat: 'ball.spin', mul: 1.15, when: 'dashing' }, { stat: 'damage', mul: 1.3, when: 'dashing' }]),
  row('bigIron', '大鉄球', '鉄球', '大きさ 1.6 倍、威力 2 倍', 1, 8400000, 1, { stage: 5 }, [{ stat: 'ball.radius', mul: 1.6 }, { stat: 'power', mul: 2 }]),
  row('steel', 'はがねの鉄球', '鉄球', '威力が一気に 3 倍になる', 1, 3500000000, 1, { stage: 8 }, [{ stat: 'power', mul: 3 }]),
  row('hp', '体力', 'まもり', '体力の最大が増える', N, 40, 1.8, { stage: 0 }, [{ stat: 'hp', mul: 1.18 }]),
  row('armor', 'よろい', 'まもり', '噛まれるダメージが減る', 10, 60, 2, { stage: 0 }, [{ stat: 'armor', add: 0.04 }]),
  row('heal', '倒すと回復', 'まもり', '敵を倒すたびに体力が戻る', N, 420, 1.8, { stage: 1 }, [{ stat: 'heal.kill', first: 0.3, mul: 1.2 }]),
  row('knockback', '吹っ飛ばし', 'まもり', '敵を飛ばし、大物には痛い一撃', N, 2500, 1.8, { stage: 2 }, [{ stat: 'knockback', mul: 1.12 }, { stat: 'big.damage', mul: 1.1 }]),
  row('thickSkin', 'ねばり', 'まもり', '体力が少ないと威力が上がる', 5, 340000, 2.4, { stage: 4 }, [{ stat: 'damage', mul: 1.4, when: 'lowHp' }]),
  row('bigHeart', '大きな心臓', 'まもり', '体力の最大が 2 倍になる', 1, 2100, 1, { id: 'hp', level: 5 }, [{ stat: 'hp', mul: 2 }]),
  row('breath', '深呼吸', 'まもり', '何もしなくても少しずつ治る', 5, 700, 2.5, { id: 'heal', level: 3 }, [{ stat: 'regen', add: 0.008 }]),
  row('guard', '身がまえ', 'まもり', '止められている間、噛まれにくい', 5, 700, 2.3, { id: 'armor', level: 3 }, [{ stat: 'armor', add: 0.03, when: 'stopped' }]),
  row('hardJaw', 'かわし身', 'まもり', '噛まれる間が長くなる', 10, 34000, 2.3, { stage: 3 }, [{ stat: 'bite.interval', add: 3 }]),
  row('mud', 'ぬかるみ', 'まもり', '寄ってくる敵が遅くなる', 10, 4900, 2.3, { id: 'knockback', level: 3 }, [{ stat: 'enemy.slow', add: 0.04 }]),
  row('leech', '打ちとり', 'まもり', '大物に当てても体力が戻る', 5, 290000, 2.5, { stage: 4, id: 'heal', level: 4 }, [{ stat: 'heal.hit', add: 0.3 }, { stat: 'heal.hitCap', add: 0.2 }]),
  row('ironSkin', '鉄のはだ', 'まもり', '守りが一気に固くなる', 1, 6700000, 1, { stage: 5 }, [{ stat: 'armor', add: 0.2 }]),
  row('shards', 'かけらの量', 'かせぎ', 'もらえるかけらが増える', N, 60, 1.8, { stage: 0 }, [{ stat: 'shards', mul: 1.12 }]),
  row('lure', 'よびよせ', 'かせぎ', 'モンスターがたくさん湧く', 10, 560, 2.3, { stage: 1 }, [{ stat: 'spawn', add: 0.08 }]),
  row('gleaner', '拾い集め', 'かせぎ', 'かけらが 1 段で 1.15 倍になる', 25, 100, 2.1, { id: 'shards', level: 3 }, [{ stat: 'shards', mul: 1.15 }]),
  row('triple', 'かけら 3 倍', 'かせぎ', 'もらえるかけらが 3 倍になる', 1, 29000, 1, { stage: 2 }, [{ stat: 'shards', mul: 3 }]),
  row('bag', '大きな袋', 'かせぎ', 'もらえるかけらが 2 倍になる', 1, 2800, 1, { id: 'gleaner', level: 4 }, [{ stat: 'shards', mul: 2 }]),
  row('wallLoot', 'かべの蓄え', 'かせぎ', 'かべのかけらが増える', 10, 290000, 2.2, { stage: 4 }, [{ stat: 'shards.wall', mul: 1.3 }]),
  row('goldChance', '金のモンスター', 'かせぎ', 'かけらの多い金の敵が出る', 10, 2000000, 2.3, { stage: 5 }, [{ stat: 'gold.chance', add: 0.03 }, { stat: 'gold.value', add: 1 }]),
  row('bossShards', 'かべとボスのお宝', 'かせぎ', '大物のかけらがどんどん増える', N, 12000000, 1.9, { stage: 6 }, [{ stat: 'shards.boss', mul: 1.25 }, { stat: 'shards.wall', mul: 1.2 }]),
  row('goldSmith', 'みがき上げ', 'かせぎ', '金のモンスターのかけらが増える', 25, 14000000, 2.1, { id: 'goldChance', level: 3 }, [{ stat: 'gold.value', mul: 1.25 }]),
  row('bounty', '賞金', 'かせぎ', 'ボスのかけらが 3 倍になる', 1, 410000000, 1, { stage: 7 }, [{ stat: 'shards.boss', mul: 3 }]),
  row('avalanche', '宝のなだれ', 'かせぎ', 'もらえるかけらが 5 倍になる', 1, 1200000000000, 1, { stage: 11 }, [{ stat: 'shards', mul: 5 }]),
  row('stride', '大股', 'その他', '前へ進むのが速くなる', 5, 60, 2.2, { stage: 0 }, [{ stat: 'walk.speed', add: 0.06 }]),
  row('sprint', '駆け足', 'その他', '敵がいない道をもっと速く走る', 5, 560, 2.4, { id: 'stride', level: 3 }, [{ stat: 'dash.speed', add: 0.1 }]),
  row('starChain', '星の鎖', 'その他', '鎖が 2 倍に伸び、画面が引く', 1, 300, 1, { rebirths: 1 }, [{ stat: 'reach', mul: 2 }]),
  row('starBall', '月の鉄球', 'その他', '鉄球の大きさが 2 倍になる', 1, 300, 1, { rebirths: 1 }, [{ stat: 'ball.radius', mul: 2 }]),
  row('festival', 'お祭り騒ぎ', 'その他', 'モンスターがどっと押し寄せる', 1, 200, 1, { rebirths: 1 }, [{ stat: 'spawn', add: 0.6 }]),
  row('windFoot', '風の足', 'その他', '歩きも走りも目に見えて速い', 1, 200, 1, { rebirths: 1 }, [{ stat: 'walk.speed', add: 0.3 }, { stat: 'dash.speed', add: 0.5 }]),
  row('burst', '倒すと弾ける', '技', '倒した敵が弾け、破片が刺さる', N, 560, 1.8, { stage: 1 }, [{ stat: 'burst.chance', first: 0.25, add: 0 }, { stat: 'burst.damage', first: 0.8, mul: 1.22 }, { stat: 'burst.shard', first: 2.5, mul: 1.22 }, { stat: 'burst.count', first: 2, add: 0 }], true),
  row('burstForce', '火薬', '技', '爆風の威力が増える', 25, 840, 2.1, { id: 'burst', level: 2 }, [{ stat: 'burst.damage', mul: 1.25 }]),
  row('burstShard', '鋭い破片', '技', '破片の威力が増える', 25, 6900, 2.1, { id: 'burst', level: 3 }, [{ stat: 'burst.shard', mul: 1.25 }]),
  row('burstWide', '大爆発', '技', '爆風が大きく広がる', 5, 6900, 2.5, { stage: 2, id: 'burst', level: 3 }, [{ stat: 'burst.radius', add: 8 }]),
  row('burstMany', '破片ふやし', '技', '飛び散る破片が 1 つ増える', 5, 62000, 3, { stage: 3, id: 'burst', level: 4 }, [{ stat: 'burst.count', add: 1 }]),
  row('burstFuse', '導火線', '技', '倒した敵が弾けやすくなる', 5, 340000, 2.5, { stage: 4, id: 'burst', level: 4 }, [{ stat: 'burst.chance', add: 0.07 }]),
  row('critPower', '会心の稲妻', '技', '会心が稲妻になって飛び移る', N, 34000, 1.8, { stage: 3 }, [{ stat: 'crit.chance', first: 0.1, add: 0 }, { stat: 'crit.damage', mul: 1.1 }, { stat: 'bolt.damage', first: 1.4, mul: 1.22 }, { stat: 'bolt.jumps', first: 2, add: 0 }], true),
  row('boltForce', '高い電圧', '技', '稲妻の威力が増える', 25, 41000, 2.1, { id: 'critPower', level: 2 }, [{ stat: 'bolt.damage', mul: 1.25 }]),
  row('boltChain', '枝わかれ', '技', '稲妻が飛び移る数が増える', 5, 340000, 2.8, { id: 'critPower', level: 3 }, [{ stat: 'bolt.jumps', add: 1 }]),
  row('boltFar', '長い稲妻', '技', '遠くの敵にも稲妻が届く', 5, 2400000, 2.6, { stage: 5, id: 'critPower', level: 3 }, [{ stat: 'bolt.range', add: 16 }]),
  row('chargeBlow', 'ためた一撃', '技', '倒してため、大物に鉄球を落とす', N, 290000, 1.8, { stage: 4 }, [{ stat: 'blow.damage', first: 180, mul: 1.22 }], true),
  row('blowForce', '落下の力', '技', '落とす鉄球の威力が増える', 25, 2400000, 2.1, { id: 'chargeBlow', level: 2 }, [{ stat: 'blow.damage', mul: 1.25 }]),
  row('blowQuick', '早ため', '技', '少ない数でたまるようになる', 5, 2400000, 2.8, { id: 'chargeBlow', level: 3 }, [{ stat: 'blow.kills', add: -7 }]),
  row('stomp', '足ぶみ', '技', '止められると足元から輪が広がる', N, 290000, 1.8, { stage: 4 }, [{ stat: 'stomp.damage', first: 9, mul: 1.22 }], true),
  row('stompForce', '地ならし', '技', '足ぶみの威力が増える', 25, 2400000, 2.1, { id: 'stomp', level: 2 }, [{ stat: 'stomp.damage', mul: 1.25 }]),
  row('stompWide', '地ひびき', '技', '足ぶみの輪が遠くまで届く', 5, 2000000, 2.3, { id: 'stomp', level: 3 }, [{ stat: 'stomp.radius', add: 20 }]),
  row('stompQuick', '小刻み', '技', '足ぶみの間が短くなる', 5, 19000000, 2.6, { stage: 6, id: 'stomp', level: 3 }, [{ stat: 'stomp.interval', add: -9 }]),
  row('bump', 'ぶつかり連鎖', '技', '飛んだ敵が当たった敵も飛ばす', N, 14000000, 1.8, { stage: 6 }, [{ stat: 'bump.damage', first: 0.5, mul: 1.22 }, { stat: 'bump.chain', first: 1, add: 0 }], true),
  row('bumpForce', '体当たり', '技', 'ぶつかりの威力が増える', 25, 120000000, 2.1, { id: 'bump', level: 2 }, [{ stat: 'bump.damage', mul: 1.25 }]),
  row('bumpLong', '玉突き', '技', 'ぶつかりが続く回数が増える', 3, 120000000, 3, { id: 'bump', level: 3 }, [{ stat: 'bump.chain', add: 1 }]),
  row('wave', '鉄球の衝撃波', '技', '1 周ごとに外へ衝撃波が出る', N, 99000000, 1.8, { stage: 7 }, [{ stat: 'wave.damage', first: 0.6, mul: 1.22 }], true),
  row('waveForce', '波の力', '技', '衝撃波の威力が増える', 25, 810000000, 2.1, { id: 'wave', level: 2 }, [{ stat: 'wave.damage', mul: 1.25 }]),
  row('waveReach', '波の広がり', '技', '衝撃波が遠くまで広がる', 10, 810000000, 2.3, { id: 'wave', level: 3 }, [{ stat: 'wave.range', add: 14 }]),
  row('lastStand', '最後のひと暴れ', '技', '倒れる前に鉄球が大暴れする', N, 3400000, 2, { stage: 5 }, [{ stat: 'lastStand.ticks', first: 150, add: 0 }, { stat: 'lastStand.spin', first: 1, add: 0.2 }], true),
  row('frenzy', '大暴れ', '技', '暴れる間、もっと速く回る', 10, 14000000, 2.4, { id: 'lastStand', level: 2 }, [{ stat: 'lastStand.spin', add: 0.4 }]),
];

// 基本の 19 種（画面の目玉の表示に使う）
export const CORE_IDS = [
  'reach', 'width', 'spin', 'blades', 'wave', 'chargeBlow', 'power', 'critChance', 'critPower', 'stomp',
  'bump', 'burst', 'knockback', 'hp', 'heal', 'lastStand', 'shards', 'bossShards', 'goldChance',
];
