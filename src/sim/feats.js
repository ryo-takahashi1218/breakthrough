import { REBIRTH_STAGE, REBIRTH_STEP, SHARDS_MAX, stageAt } from './data.js';

const owned = (save) => Object.values(save.levels).filter((level) => level > 0);

// 組ごとの、いまの値と、達成に要る値。値は減ることがあるので、達成したものは save.feats に残す
const KINDS = {
  stage: { now: (save) => Math.max(save.best, save.stage) + 1, needs: [3, 5, 8, 9, 10, 15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75, 80, 90, 100, 110, 120, 130, 145, 160, 175, 200, 225, 250, 275, 300, 325, 350, 375, 400, 450, 500] },
  kills: { now: (save) => save.kills, needs: [100, 1e3, 1e4, 3e4, 1e5, 2e5, 5e5, 1e6, 2e6, 1e7] },
  // 最初の転生までに届くと、ごほうびで早く進みすぎる
  golds: { now: (save) => save.golds ?? 0, needs: [1e3, 1e4, 3e4, 1e5, 3e5, 1e6, 3e6] },
  crowd: { now: (save) => save.crowd ?? 0, needs: [1000, 2000, 3000, 5000, 8000] },
  rebirths: { now: (save) => save.rebirths, needs: [1, 3, 5, 7, 10, 13, 15, 20, 25, 27, 30, 36, 40, 50, 58, 65, 75, 90] },
  kinds: { now: (save) => owned(save).length, needs: [10, 50, 100, 150, 200] },
  level: { now: (save) => Math.max(0, ...owned(save)), needs: [25, 50, 100, 200, 300, 400, 500, 600, 700, 800, 1000, 1200, 1500, 2000, 2500] },
  shards: { now: (save) => Math.min(SHARDS_MAX, save.shards * 10 ** (save.purse ?? 0)), needs: [1e8, 1e12, 1e16, 1e40, 1e68, 1e72, 1e100, 1e144, 1e180, 1e216, 1e252, 1e288] },
  conquests: { now: (save) => save.conquests ?? 0, needs: [1, 10, 100] },
};

export const FEATS = Object.entries(KINDS).flatMap(([kind, { needs }]) => needs.map((need) => ({ id: `${kind}-${need}`, kind, need })));

export const featNow = (save, kind) => KINDS[kind].now(save);

// 場所の始まりのステージなら、場所の名前
export function placeAtStage(stage) {
  const far = stage - 1 - REBIRTH_STAGE;
  if (far !== 0 && (far < 0 || (far - 1) % REBIRTH_STEP !== 0)) return null;
  return stageAt(stage - 1).place;
}

// 新しく達成したものを save に足して返す
export function collectFeats(save) {
  const have = new Set(save.feats);
  const fresh = FEATS.filter(({ id, kind, need }) => !have.has(id) && featNow(save, kind) >= need);
  save.feats.push(...fresh.map(({ id }) => id));
  return fresh;
}
