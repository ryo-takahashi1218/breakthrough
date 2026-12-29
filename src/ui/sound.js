import { SOUNDS, render } from './synth.js';

const MASTER = 0.35;
// [音の大きさ, 次に鳴らすまでの最短の秒, 高さの揺れ]。技が増えても、うるさくならないようにする
const RULES = {
  hit: [0.35, 0.06, 0.12], kill: [0.3, 0.05, 0.25], gem: [0.22, 0.09, 0.06], zap: [0.22, 0.11, 0.15], boom: [0.5, 0.2, 0.1],
  star: [0.25, 0.14, 0.15], ice: [0.3, 0.25, 0.05], crash: [0.75, 0.15, 0.06], hurt: [0.4, 0.3, 0.08], boss: [0.6, 1, 0],
  win: [0.6, 0.4, 0], blow: [0.8, 0.4, 0], lose: [0.5, 1, 0], buy: [0.4, 0.05, 0.02], rebirth: [0.6, 1, 0],
};
const VOICES = 10;
const OF_EVENT = {
  wall: 'crash', boss: 'boss', hurt: 'hurt', lightning: 'zap', stomp: 'boom', chargeBlow: 'boom', boom: 'boom', boulder: 'boom', revive: 'rebirth',
  star: 'star', freeze: 'ice', lifeOrb: 'ice', bind: 'zap',
};

export function createSound({ isOn, setOn }) {
  let context = null;
  let output = null;
  let buffers = null;
  let voices = 0;
  const last = {};

  // 音は、触ったときにしか始められない
  function unlock() {
    if (!isOn()) return;
    if (!context) {
      const Audio = window.AudioContext ?? window.webkitAudioContext;
      if (!Audio) return;
      context = new Audio();
      const limiter = context.createDynamicsCompressor();
      output = context.createGain();
      output.gain.value = MASTER;
      output.connect(limiter);
      limiter.connect(context.destination);
      buffers = Object.fromEntries(Object.entries(SOUNDS).map(([name, parts]) => {
        const samples = render(parts, context.sampleRate);
        const buffer = context.createBuffer(1, samples.length, context.sampleRate);
        buffer.getChannelData(0).set(samples);
        return [name, buffer];
      }));
    }
    if (context.state !== 'running') context.resume().catch(() => {});
  }

  function play(name) {
    if (!context || context.state !== 'running' || !isOn()) return;
    const [level, gap, sway] = RULES[name];
    const now = context.currentTime;
    if (voices >= VOICES || now - (last[name] ?? -1) < gap) return;
    last[name] = now;
    voices += 1;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffers[name];
    source.playbackRate.value = 1 + (Math.random() - 0.5) * 2 * sway;
    gain.gain.value = level;
    source.connect(gain);
    gain.connect(output);
    source.onended = () => {
      voices -= 1;
      gain.disconnect();
    };
    source.start();
  }

  document.addEventListener('click', unlock, true);
  document.addEventListener('visibilitychange', () => {
    if (!context) return;
    if (document.hidden) context.suspend().catch(() => {});
    else if (isOn()) context.resume().catch(() => {});
  });

  return {
    play,
    toggle(on) {
      setOn(on);
      if (on) {
        unlock();
        context?.resume().then(() => play('buy')).catch(() => {});
      } else context?.suspend().catch(() => {});
    },
    events(events) {
      if (!context || !isOn()) return;
      for (const event of events) {
        if (event.type === 'hit') {
          if (event.killed && event.kind === 'monster') play('kill');
          else if (event.ball) play('hit');
          if (event.gained > 0) play('gem');
        } else if (event.type === 'end') play(event.won ? 'win' : 'lose');
        else if (OF_EVENT[event.type]) play(OF_EVENT[event.type]);
      }
    },
    get state() { return context?.state ?? 'off'; },
  };
}
