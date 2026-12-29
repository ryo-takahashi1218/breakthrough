// 効果音の波形を式から作る。素材のファイルは使わない
const TAU = Math.PI * 2;

// 決まった乱数。同じ音が毎回同じ形になる
function noiseOf(seed) {
  let state = seed;
  return () => {
    state = (state * 1103515245 + 12345) % 2147483648;
    return state / 1073741824 - 1;
  };
}

// 高さが from から to へ滑る音。shape は 0 が丸い音、1 に近いほど明るい音
const tone = ({ from, to = from, seconds, fade = 5, shape = 0, level = 1, at = 0 }) => ({ from, to, seconds, fade, shape, level, at });
// こもり具合 soft（0〜1）の雑音
const hiss = ({ seconds, fade = 8, soft = 0.5, level = 1, at = 0 }) => ({ seconds, fade, soft, level, at, noise: true });

// ドレミの高さ
const note = (n) => 440 * 2 ** (n / 12);
const melody = (notes, step, options) => notes.map((n, i) => tone({ from: note(n), seconds: 0.35, fade: 7, shape: 0.25, level: 0.5, ...options, at: i * step }));

export const SOUNDS = {
  hit: [tone({ from: 190, to: 70, seconds: 0.09, fade: 6 }), hiss({ seconds: 0.03, soft: 0.6, level: 0.35 })],
  kill: [tone({ from: 320, to: 620, seconds: 0.07, fade: 5, level: 0.6 }), hiss({ seconds: 0.05, soft: 0.5, level: 0.3 })],
  gem: [tone({ from: note(19), seconds: 0.12, fade: 8, level: 0.35 }), tone({ from: note(26), seconds: 0.14, fade: 8, level: 0.25, at: 0.04 })],
  zap: [tone({ from: 1500, to: 280, seconds: 0.12, fade: 5, shape: 0.6, level: 0.35 }), hiss({ seconds: 0.08, soft: 0.2, level: 0.3 })],
  boom: [tone({ from: 120, to: 38, seconds: 0.45, fade: 5 }), hiss({ seconds: 0.35, soft: 0.88, level: 0.8 })],
  star: [tone({ from: note(31), to: note(12), seconds: 0.25, fade: 5, level: 0.4 }), hiss({ seconds: 0.15, soft: 0.7, level: 0.3, at: 0.12 })],
  ice: [tone({ from: note(28), seconds: 0.3, fade: 9, level: 0.3 }), tone({ from: note(33), seconds: 0.3, fade: 9, level: 0.25, at: 0.05 })],
  crash: [tone({ from: 150, to: 45, seconds: 0.5, fade: 6 }), hiss({ seconds: 0.5, soft: 0.65, level: 0.9, fade: 6 })],
  hurt: [tone({ from: 130, to: 80, seconds: 0.13, fade: 5, shape: 0.4, level: 0.7 })],
  boss: [tone({ from: 73, to: 69, seconds: 0.9, fade: 3, shape: 0.7, level: 0.6 }), tone({ from: 110, to: 104, seconds: 0.9, fade: 3, shape: 0.5, level: 0.4 })],
  win: melody([3, 7, 10, 15, 15], 0.11),
  lose: melody([3, 0, -4, -9], 0.16, { level: 0.4 }),
  blow: [tone({ from: 95, to: 30, seconds: 0.8, fade: 4 }), hiss({ seconds: 0.6, soft: 0.75, level: 0.9, fade: 5 }), tone({ from: note(22), to: note(27), seconds: 0.3, fade: 6, shape: 0.3, level: 0.35 })],
  buy: melody([10, 17], 0.06, { seconds: 0.16 }),
  rebirth: melody([-9, -2, 3, 7, 10, 15, 19, 22], 0.09, { seconds: 0.7, fade: 5, level: 0.35 }),
};

const ATTACK_SECONDS = 0.003;
const PEAK = 0.9;

export function render(parts, sampleRate) {
  const length = Math.ceil(Math.max(...parts.map((part) => part.at + part.seconds)) * sampleRate);
  const samples = new Float32Array(length);
  parts.forEach((part, index) => {
    const start = Math.floor(part.at * sampleRate);
    const count = Math.floor(part.seconds * sampleRate);
    const random = noiseOf(index + 7);
    let phase = 0;
    let smooth = 0;
    for (let i = 0; i < count && start + i < length; i += 1) {
      const t = i / count;
      let value;
      if (part.noise) {
        smooth += (random() - smooth) * (1 - part.soft);
        value = smooth / Math.sqrt(1 - part.soft);
      } else {
        phase += (part.from * (part.to / part.from) ** t) / sampleRate;
        const wave = Math.sin(TAU * phase);
        value = wave + part.shape * (Math.sin(TAU * phase * 2) * 0.5 + Math.sin(TAU * phase * 3) * 0.33);
      }
      // 終わりでぷつっと鳴らないように、最後は必ず 0 にする
      const envelope = Math.min(1, i / (ATTACK_SECONDS * sampleRate)) * Math.exp(-part.fade * t) * Math.min(1, (1 - t) * 10);
      samples[start + i] += value * envelope * part.level;
    }
  });
  const top = samples.reduce((max, value) => Math.max(max, Math.abs(value)), 0);
  return samples.map((value) => (value / top) * PEAK);
}
