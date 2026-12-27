import { INK } from '../palette.js';
import {
  TAU, blend, body, crown, eye, fangs, fill, glow, glowEye, limb, line, oval, part, scallop, spikes, starPath, svg, trace,
} from './creature-kit.js';

// 星の城の先に出るモンスター（半径 11 くらいに収める）と、場所の主

const DOWN = '#f4f0ff';
const GEM = '#6cc4f8';
const JELLY = '#8f9cf0';
const TIN = '#c89050';
const COAT = '#3c5a8c';
const PUDDING = '#ffd878';
const PAPER = '#f0603c';
const SEED = '#e8c858';

// 雲の上：綿毛の鳥
function wataDori(art) {
  body(art, [
    part(svg('M-7 0Q-14 -5 -13 -9Q-9 -8 -8 -7Q-9 -10 -8 -11Q-4 -8 -4 -3Z'), '#cfd8ff'),
    part(svg('M7 0Q14 -5 13 -9Q9 -8 8 -7Q9 -10 8 -11Q4 -8 4 -3Z'), '#cfd8ff'),
    limb(svg('M-3 8L-4 11.4M3 8L4 11.4'), '#ffb040', 1.4),
  ]);
  body(art, [part(scallop(0, 1.4, 7.6, 7.4, 10, 1), DOWN)]);
  body(art, [part(trace([[-2.4, 2.6], [2.4, 2.6], [0, 6]]), '#ffb040')]);
  line(art, svg('M0 -7.4Q-1 -11 -3.4 -10.6M0 -7.4Q1.4 -11.4 3.4 -11'), '#ffd24a', 1.2);
  eye(art, -3.4, -0.4, 2.3, '#3f6ad0');
  eye(art, 3.4, -0.4, 2.3, '#3f6ad0');
}

// 水晶の谷：結晶の甲を背負った虫
function kiraMushi(art) {
  body(art, [
    limb(svg('M-6 5L-10.4 8.6M-7 2L-11.6 2.4M6 5L10.4 8.6M7 2L11.6 2.4'), '#5a68b8', 1.6),
    part(trace([[-6, 0], [-9.6, -6.6], [-5.6, -9.4], [-1.6, -3]]), '#b08af8'),
    part(trace([[6, 0], [9.6, -6.6], [5.6, -9.4], [1.6, -3]]), '#b08af8'),
    part(trace([[-4.4, 0], [-3.6, -8], [0, -13], [3.6, -8], [4.4, 0]]), GEM),
  ]);
  fill(art, trace([[-3.6, -8], [0, -13], [0, 0], [-4.4, 0]]), '#ffffff44');
  body(art, [part(oval(0, 4, 8.2, 6), '#6a7cd0')]);
  glowEye(art, -3, 3, 1.7, '#aef6ff');
  glowEye(art, 3, 3, 1.7, '#aef6ff');
  line(art, svg('M-2.6 7.4L-1.2 6.4L0 7.4L1.2 6.4L2.6 7.4'), INK, 0.8);
}

// 海の底：くらげ
function yuraKurage(art) {
  body(art, [-6, -2, 2, 6].map((x, i) => limb(svg(`M${x} 2Q${x - 2.4} 5 ${x} 7.6Q${x + 2} 9.6 ${x + (i % 2 ? 1.4 : -1.4)} 11.6`), '#b8a4ff', 1.7)));
  body(art, [part(svg('M-10 2.4Q-10.6 -10.4 0 -10.4Q10.6 -10.4 10 2.4Q7.6 4.6 5 2.6Q2.6 4.8 0 2.6Q-2.6 4.8 -5 2.6Q-7.6 4.6 -10 2.4Z'), JELLY)]);
  fill(art, oval(-4, -6.4, 3, 1.7, -0.5), '#ffffff99');
  glow(art, 0, -2, 5.4, '#ff9af0');
  eye(art, -3.6, -2, 2.2, '#5a2ab0');
  eye(art, 3.6, -2, 2.2, '#5a2ab0');
  fill(art, oval(0, 0.9, 1.1, 0.8), INK);
}

// 歯車の都：ぜんまいのからくり
function zenMai(art) {
  body(art, [
    limb(svg('M-4 8L-4.4 11M4 8L4.4 11'), '#7a5a3a', 2.2),
    limb(svg('M0 -7L0 -10'), '#7a5a3a', 1.8),
    part(oval(-2.8, -11, 2.7, 1.8), '#ffd76a'), part(oval(2.8, -11, 2.7, 1.8), '#ffd76a'),
    part(spikes(-9.4, 2, 2.6, 2.6, 7, 1.4), '#8a6a4a'), part(spikes(9.4, 2, 2.6, 2.6, 7, 1.4), '#8a6a4a'),
  ]);
  body(art, [part(svg('M-8 -5Q-8 -7.4 -5.6 -7.4H5.6Q8 -7.4 8 -5V6.6Q8 9 5.6 9H-5.6Q-8 9 -8 6.6Z'), TIN)]);
  for (const [x, y] of [[-6, -5.4], [6, -5.4], [-6, 7], [6, 7]]) fill(art, oval(x, y, 0.8), '#fff0c0');
  fill(art, svg('M-6.6 -3.6H6.6V1.6H-6.6Z'), INK);
  fill(art, oval(-3, -1, 1.7), '#ff7a4a');
  fill(art, oval(3, -1, 1.7), '#ff7a4a');
  fill(art, oval(-3.4, -1.5, 0.6), '#ffffff');
  fill(art, oval(2.6, -1.5, 0.6), '#ffffff');
  line(art, svg('M-4 5H4M-2 3.6V6.4M0 3.6V6.4M2 3.6V6.4'), INK, 0.8);
}

// 氷の原：つららを持つペンギン
function kooriPen(art) {
  body(art, [
    part(svg('M-7 -2Q-12.6 2 -11 8Q-8 6.4 -6.4 4Z'), blend(COAT, '#102040', 0.3)), part(svg('M7 -2Q12.6 2 11 8Q8 6.4 6.4 4Z'), blend(COAT, '#102040', 0.3)),
    part(oval(-3.4, 10, 3, 1.6), '#ffb040'), part(oval(3.4, 10, 3, 1.6), '#ffb040'),
    part(trace([[-4, -7], [-5.4, -12.4], [-0.8, -8.6]]), '#a8e8ff'), part(trace([[4, -7], [5.4, -12.4], [0.8, -8.6]]), '#a8e8ff'),
  ]);
  body(art, [part(svg('M0 -10Q8 -10 8.2 1Q8.4 10 0 10Q-8.4 10 -8.2 1Q-8 -10 0 -10Z'), COAT)]);
  fill(art, svg('M0 -4Q3 -7.4 5.4 -4.6Q7 -1.6 5.8 3Q5 9 0 9Q-5 9 -5.8 3Q-7 -1.6 -5.4 -4.6Q-3 -7.4 0 -4Z'), art.tone('#f2f8ff'));
  eye(art, -2.8, -2.4, 1.8, '#2a4a80');
  eye(art, 2.8, -2.4, 1.8, '#2a4a80');
  body(art, [part(trace([[-2, 0], [2, 0], [0, 3]]), '#ffb040')]);
}

// お菓子の森：プリンのおばけ
function puruPuru(art) {
  body(art, [part(svg('M-10.6 9Q-11 10.6 -8 10.6H8Q11 10.6 10.6 9Q9 4 7.4 -4.6Q0 -7 -7.4 -4.6Q-9 4 -10.6 9Z'), PUDDING)]);
  body(art, [part(svg('M-7.4 -4.6Q-7 -8 0 -8Q7 -8 7.4 -4.6L8 -1.4Q6 1.4 4 -1.4Q2 -3 0 -0.6Q-2 2.6 -4 -0.6Q-6 -3 -8 -1.4Z'), '#a0522a')]);
  body(art, [part(oval(0, -9.6, 2.4), '#ff4f6a')]);
  fill(art, oval(-0.8, -10.4, 0.7), '#ffffff');
  eye(art, -3.6, 3, 2.1, '#8a3a20');
  eye(art, 3.6, 3, 2.1, '#8a3a20');
  fill(art, svg('M-3 6.4Q0 5.8 3 6.4Q2.4 9.2 0 9.2Q-2.4 9.2 -3 6.4Z'), '#6a1c2c');
  fangs(art, 0, 6.2, 4.4, 1.5, 2);
}

// 千の鳥居：ちょうちんのおばけ
function chouChin(art) {
  body(art, [
    part(svg('M-4.4 -8.4H4.4V-11H-4.4Z'), '#4a3038'), part(svg('M-4 8.4H4V10.8H-4Z'), '#4a3038'),
    part(svg('M-4.6 -8.8Q-10.6 -5 -10 1Q-9.4 6.6 -4.4 8.8H4.4Q9.4 6.6 10 1Q10.6 -5 4.6 -8.8Z'), PAPER),
  ]);
  glow(art, 0, -1, 7.6, '#ffd070');
  line(art, svg('M-8.4 -5Q0 -3 8.4 -5M-9.8 -1Q0 1.4 9.8 -1M-8 6Q0 8 8 6'), '#8a2418', 0.7);
  eye(art, 0, -3, 3.5, '#a02c1c');
  fill(art, svg('M-7.4 2.4Q0 4.4 7.4 2.4Q6 6.4 0 6.4Q-6 6.4 -7.4 2.4Z'), INK);
  body(art, [part(svg('M-1.8 4.6Q-2.4 10.6 0.4 11Q3 10.8 2 4.6Z'), '#ff8aa8')]);
}

// 光の庭：芽を出した光るたね
function hikariDane(art) {
  body(art, [
    limb(svg('M0 -6Q0.4 -9 0 -10'), '#6a9a3c', 1.5),
    part(svg('M0 -9.4Q-3 -14 -8.6 -11.4Q-6 -7.4 0 -9.4Z'), '#9ad04c'), part(svg('M0 -9.4Q3 -14 8.6 -11.4Q6 -7.4 0 -9.4Z'), '#9ad04c'),
    limb(svg('M-4 8L-6 11M4 8L6 11'), '#a88a30', 1.5),
  ]);
  body(art, [part(svg('M0 -7.4Q9.6 -3 9 3Q8 10 0 10Q-8 10 -9 3Q-9.6 -3 0 -7.4Z'), SEED)]);
  glow(art, 0, 3, 6, '#fff6b0');
  line(art, svg('M0 -6.6Q-4.6 -3.6 -6.6 -0.6M0 -6.6Q4.6 -3.6 6.6 -0.6'), '#8a6a18', 0.7);
  eye(art, -3.2, 2, 2.1, '#7a5a10');
  eye(art, 3.2, 2, 2.1, '#7a5a10');
  line(art, svg('M-1.8 6Q0 7.4 1.8 6'), INK, 0.9);
}

export const FAR_SPECIES = [wataDori, kiraMushi, yuraKurage, zenMai, kooriPen, puruPuru, chouChin, hikariDane];

// かべは、3 匹がぎゅっと並んで道をふさぐ
const PACK = [[-21, 5, 1.24], [21, 5, 1.24], [0, -0.5, 1.66]];
export const FAR_WALLS = FAR_SPECIES.map((paint) => (art) => {
  for (const [x, y, scale] of PACK) {
    art.ctx.save();
    art.ctx.translate(x, y);
    art.ctx.scale(scale, scale);
    paint({ ...art, edge: art.edge / scale, ink: art.ink / scale, top: -11, bottom: 11 });
    art.ctx.restore();
  }
});

// ボスの冠の位置（x・y・幅・高さ）
const CROWNS = [[0, -6.6, 6.6, 4], [0, -9.6, 5.4, 3.6], [0, -9.4, 7, 4], [0, -6.8, 7.4, 4], [0, -9, 6.4, 4], [0, -10.6, 5.4, 3.4], [0, -10, 7, 4], [0, -6, 6, 3.8]];
export const FAR_BOSSES = CROWNS.map((at) => ({ front: (art) => crown(art, ...at) }));

function castleBoss(art) {
  body(art, [
    part(svg('M-30 24 L-30 -8 L-24 -8 L-24 -2 L-18 -2 L-18 -8 L-12 -8 L-12 24 Z'), '#5d578c'),
    part(svg('M30 24 L30 -8 L24 -8 L24 -2 L18 -2 L18 -8 L12 -8 L12 24 Z'), '#5d578c'),
    part(svg('M-18 24 L-18 -16 L-11 -16 L-11 -10 L-4 -10 L-4 -16 L4 -16 L4 -10 L11 -10 L11 -16 L18 -16 L18 24 Z'), '#7a72ae'),
    part(svg('M-9 -15 L0 -34 L9 -15 Z'), '#b03a78'),
    part(svg('M-31 -8 L-21 -26 L-11 -8 Z'), '#b03a78'),
    part(svg('M31 -8 L21 -26 L11 -8 Z'), '#b03a78'),
  ]);
  fill(art, svg('M-10 24 L-10 12 Q0 2 10 12 L10 24 Z'), '#120a26');
  fangs(art, 0, 10, 16, 6, 4);
  glowEye(art, -8, -3, 4, '#ffe38a');
  glowEye(art, 8, -3, 4, '#ffe38a');
  glowEye(art, -21, 8, 2.6, '#ff7ae0');
  glowEye(art, 21, 8, 2.6, '#ff7ae0');
  fill(art, starPath(0, -37, 6, 2.6), '#ffe38a');
}

// 場所の主。星の城と PLACES の順に並べる。どれも幅 ±31・高さ -37〜24 に収める
export const LORDS = [
  // 石の胴に 3 つの塔、門が口で、窓が目になる城
  { rim: '#ffe38a', paint: castleBoss },
  // 雷の角を持つ入道雲
  {
    rim: '#fff2c0',
    paint: (art) => {
      body(art, [
        part(svg('M-17 -14 L-27 -24 L-20 -25 L-27 -36 L-11 -23 L-17 -22 L-9 -15 Z'), '#ffd24a'),
        part(svg('M17 -14 L27 -24 L20 -25 L27 -36 L11 -23 L17 -22 L9 -15 Z'), '#ffd24a'),
        part(scallop(0, 3, 25, 17, 9, 3.6), '#c8d8f6'),
      ]);
      fill(art, oval(-9, -8, 9, 4, -0.3), '#ffffff');
      glowEye(art, -9, 0, 4.4, '#ffd24a');
      glowEye(art, 9, 0, 4.4, '#ffd24a');
      fill(art, svg('M-11 10 Q0 7 11 10 Q8 19 0 19 Q-8 19 -11 10 Z'), '#1a2850');
      fangs(art, 0, 9, 16, 4.5, 4);
      line(art, svg('M-15 -7 L-5 -4 M15 -7 L5 -4'), INK, 2);
    },
  },
  // 結晶のかたまり
  {
    rim: '#a8e8ff',
    paint: (art) => {
      body(art, [
        part(trace([[-14, 22], [-31, 4], [-27, -14], [-19, -8], [-10, 10]]), '#8a78f0'),
        part(trace([[14, 22], [31, 4], [27, -14], [19, -8], [10, 10]]), '#8a78f0'),
        part(trace([[-12, 4], [-20, -14], [-14, -28], [-5, -14]]), '#ff8ae0'),
        part(trace([[12, 4], [20, -14], [14, -28], [5, -14]]), '#ff8ae0'),
        part(trace([[-17, 24], [-18, 0], [-8, -20], [0, -36], [8, -20], [18, 0], [17, 24]]), '#5cc4f4'),
      ]);
      fill(art, trace([[-8, -20], [0, -36], [0, 24], [-17, 24], [-18, 0]]), '#ffffff33');
      line(art, trace([[-18, 0], [0, -9], [18, 0]], false), '#ffffff88', 1);
      glowEye(art, -8, 4, 4, '#ffffff');
      glowEye(art, 8, 4, 4, '#ffffff');
      fill(art, trace([[-11, 12], [11, 12], [8, 20], [-8, 20]]), '#122048');
      fangs(art, 0, 11.8, 20, 4.5, 5);
    },
  },
  // 大だこ
  {
    rim: '#8affea',
    paint: (art) => {
      body(art, [
        limb(svg('M-14 8 Q-30 10 -28 -4 Q-26 -10 -22 -6'), '#c04868', 5),
        limb(svg('M14 8 Q30 10 28 -4 Q26 -10 22 -6'), '#c04868', 5),
        limb(svg('M-11 11 Q-20 23 -29 18'), '#c04868', 5),
        limb(svg('M11 11 Q20 23 29 18'), '#c04868', 5),
        limb(svg('M-5 12 Q-6 21 -12 22'), '#c04868', 5),
        limb(svg('M5 12 Q6 21 12 22'), '#c04868', 5),
        part(svg('M-17 10 Q-15 3 -19 -8 Q-22 -34 0 -34 Q22 -34 19 -8 Q15 3 17 10 Q0 17 -17 10 Z'), '#e8607c'),
      ]);
      for (const [x, y, r] of [[-9, -26, 3], [6, -29, 2], [12, -21, 2.6]]) fill(art, oval(x, y, r), '#ffb0a8');
      eye(art, -8, -8, 6);
      eye(art, 8, -8, 6);
      line(art, svg('M-15 -17 L-4 -13 M15 -17 L4 -13'), INK, 2.2);
      fill(art, oval(0, 6, 4.6, 3.6), INK);
      fill(art, oval(0, 6, 2.6, 1.8), '#7a2040');
    },
  },
  // 歯車のからくり
  {
    rim: '#ffc060',
    paint: (art) => {
      body(art, [
        part(spikes(-21, 6, 8, 8, 10, 3.4), '#8a6a4a'),
        part(spikes(21, 6, 8, 8, 10, 3.4), '#8a6a4a'),
        part(spikes(0, -4, 21, 21, 14, 6), '#c08a3c'),
      ]);
      fill(art, oval(0, -4, 17), '#5a3c1c');
      fill(art, oval(0, -4, 15), '#e0b060');
      for (const x of [-21, 21]) fill(art, oval(x, 6, 3.4), INK);
      fill(art, oval(0, -8, 8.4), INK);
      fill(art, oval(0, -8, 7), '#ff5a3c');
      fill(art, oval(0, -8, 3.4), '#ffe27a');
      fill(art, oval(-2.4, -10.6, 1.8), '#ffffff');
      fill(art, trace([[-10, 3], [10, 3], [8, 10], [-8, 10]]), '#2a1808');
      line(art, svg('M-5 3 L-4.4 10 M0 3 L0 10 M5 3 L4.4 10'), '#e0b060', 1.4);
    },
  },
  // 氷の角の雪男
  {
    rim: '#e8fbff',
    paint: (art) => {
      body(art, [
        part(svg('M-12 -20 L-27 -36 L-22 -14 Z'), '#7cc8f0'),
        part(svg('M12 -20 L27 -36 L22 -14 Z'), '#7cc8f0'),
        part(spikes(0, 0, 21, 19, 16, 6), '#dcecf8'),
      ]);
      fill(art, oval(0, 1, 14, 12), '#6a98c0');
      glowEye(art, -6, -3, 3.4, '#8ff4ff');
      glowEye(art, 6, -3, 3.4, '#8ff4ff');
      line(art, svg('M-12 -9 L-3 -6 M12 -9 L3 -6'), '#ffffff', 2.6);
      fill(art, svg('M-9 4 H9 Q8 12 0 12 Q-8 12 -9 4 Z'), '#12283c');
      fangs(art, 0, 4, 14, 4.5, 3);
      for (const x of [-10, -3, 4, 10]) fill(art, trace([[x - 2.4, 17], [x + 2.4, 17], [x, 24]]), '#a8e4ff');
    },
  },
  // 牙のあるケーキ
  {
    rim: '#ffd0e8',
    paint: (art) => {
      body(art, [
        part(svg('M-28 4 H28 V22 Q0 26 -28 22 Z'), '#f0c890'),
        part(svg('M-19 -16 H19 V4 H-19 Z'), '#ff9ac0'),
        part(oval(0, -26, 7.5), '#e8304c'),
      ]);
      fill(art, svg('M-28 4 H28 V9 Q24 15 20 9 Q15 16 10 9 Q5 15 0 9 Q-5 16 -10 9 Q-15 15 -20 9 Q-24 15 -28 9 Z'), '#fff4f8');
      fill(art, svg('M-19 -16 H19 V-12 Q15 -7 11 -12 Q6 -6 1 -12 Q-4 -7 -9 -12 Q-14 -6 -19 -12 Z'), '#fff4f8');
      fill(art, oval(-2.4, -28.6, 2.2, 1.6), '#ffffff');
      line(art, svg('M0 -33 Q2 -37 7 -36'), '#5a8a3c', 1.8);
      eye(art, -8, -3, 4.4);
      eye(art, 8, -3, 4.4);
      fill(art, svg('M-14 14 Q0 12 14 14 Q10 22 0 22 Q-10 22 -14 14 Z'), '#4a1030');
      fangs(art, 0, 13.4, 22, 4.5, 6);
    },
  },
  // 狐の面
  {
    rim: '#ffb060',
    paint: (art) => {
      body(art, [
        part(svg('M-24 -6 L-25 -36 L-6 -18 Z'), '#f4ece0'),
        part(svg('M24 -6 L25 -36 L6 -18 Z'), '#f4ece0'),
        part(svg('M0 24 Q-10 18 -17 8 Q-27 -2 -22 -13 Q-12 -22 0 -21 Q12 -22 22 -13 Q27 -2 17 8 Q10 18 0 24 Z'), '#fbf6ec'),
      ]);
      fill(art, trace([[-21, -14], [-22, -29], [-11, -18]]), '#d8402c');
      fill(art, trace([[21, -14], [22, -29], [11, -18]]), '#d8402c');
      fill(art, svg('M-17 -4 Q-10 -11 -4 -1 Q-11 1 -17 -4 Z'), INK);
      fill(art, svg('M17 -4 Q10 -11 4 -1 Q11 1 17 -4 Z'), INK);
      fill(art, oval(-9.6, -3.6, 2), '#ffb030');
      fill(art, oval(9.6, -3.6, 2), '#ffb030');
      fill(art, svg('M0 -20 Q4 -14 0 -8 Q-4 -14 0 -20 Z'), '#d8402c');
      line(art, svg('M-20 5 L-11 7 M-17 10 L-10 10 M20 5 L11 7 M17 10 L10 10'), '#d8402c', 1.8);
      fill(art, trace([[-3, 13], [3, 13], [0, 16.6]]), INK);
      line(art, svg('M-6 18 Q-3 20 0 17 Q3 20 6 18'), INK, 1.4);
    },
  },
  // 一つ目の大輪
  {
    rim: '#fff6b0',
    paint: (art) => {
      const petals = Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * TAU;
        return part(oval(Math.cos(angle) * 19, Math.sin(angle) * 19 - 6, 10.5, 5.6, angle), i % 2 ? '#ffd24a' : '#fff0a8');
      });
      body(art, [...petals, part(oval(0, -6, 15), '#e09a30')]);
      eye(art, 0, -9, 8.4, '#d8602c');
      fill(art, svg('M-8 2 Q0 4 8 2 Q6 8 0 8 Q-6 8 -8 2 Z'), '#4a2408');
      fangs(art, 0, 2.6, 12, 3, 4);
    },
  },
];
