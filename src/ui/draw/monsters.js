import { INK } from '../palette.js';

const SPRITE_SCALE = 3;
const EYE_WHITE = '#fffdf2';
const GOLD_CROWN = '#ffd76a';
const TAU = Math.PI * 2;

const channel = (hex, at) => parseInt(hex.slice(at, at + 2), 16);
const blend = (from, to, ratio) => `#${[1, 3, 5].map((at) => Math.round(channel(from, at) * (1 - ratio) + channel(to, at) * ratio).toString(16).padStart(2, '0')).join('')}`;

function trace(points, close = true) {
  const path = new Path2D();
  points.forEach(([x, y], i) => (i === 0 ? path.moveTo(x, y) : path.lineTo(x, y)));
  if (close) path.closePath();
  return path;
}

function oval(x, y, rx, ry = rx, tilt = 0) {
  const path = new Path2D();
  path.ellipse(x, y, rx, ry, tilt, 0, TAU);
  return path;
}

function svg(d) {
  return new Path2D(d);
}

function scallop(x, y, rx, ry, bumps, depth) {
  const path = new Path2D();
  const at = (i, grow) => {
    const angle = (i / bumps) * TAU - Math.PI / 2;
    return [x + Math.cos(angle) * (rx + grow), y + Math.sin(angle) * (ry + grow)];
  };
  path.moveTo(...at(0, 0));
  for (let i = 0; i < bumps; i += 1) path.quadraticCurveTo(...at(i + 0.5, depth * 2), ...at(i + 1, 0));
  path.closePath();
  return path;
}

function spikes(x, y, rx, ry, count, length, from = 0, to = TAU) {
  const path = new Path2D();
  const step = (to - from) / count;
  const at = (angle, grow) => [x + Math.cos(angle) * (rx + grow), y + Math.sin(angle) * (ry + grow)];
  path.moveTo(...at(from, 0));
  for (let i = 0; i < count; i += 1) {
    path.lineTo(...at(from + step * (i + 0.5), length));
    path.lineTo(...at(from + step * (i + 1), 0));
  }
  path.closePath();
  return path;
}

// part: [path, 体の色, 輪郭だけの線の太さ（塗る形なら 0）]
const part = (path, color) => [path, color, 0];
const limb = (path, color, width) => [path, color, width];

function body(art, parts) {
  const { ctx, tone, rim, edge, ink, blur } = art;
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.save();
  ctx.shadowColor = rim;
  ctx.shadowBlur = blur;
  ctx.strokeStyle = rim;
  ctx.fillStyle = rim;
  for (const [path, , width] of parts) {
    ctx.lineWidth = width + (ink + edge) * 2;
    ctx.stroke(path);
    if (!width) ctx.fill(path);
  }
  ctx.restore();
  for (const [path, color, width] of parts) {
    if (width) {
      ctx.strokeStyle = INK;
      ctx.lineWidth = width + ink * 2;
      ctx.stroke(path);
      ctx.strokeStyle = tone(color);
      ctx.lineWidth = width;
      ctx.stroke(path);
    } else {
      ctx.strokeStyle = INK;
      ctx.lineWidth = ink * 2;
      ctx.stroke(path);
      const shade = ctx.createLinearGradient(0, art.top, 0, art.bottom);
      shade.addColorStop(0, tone(blend(color, '#ffffff', 0.3)));
      shade.addColorStop(0.5, tone(color));
      shade.addColorStop(1, tone(blend(color, '#1a1030', 0.4)));
      ctx.fillStyle = shade;
      ctx.fill(path);
    }
  }
}

function fill(art, path, color) {
  art.ctx.fillStyle = color;
  art.ctx.fill(path);
}

function line(art, path, color, width) {
  art.ctx.strokeStyle = color;
  art.ctx.lineWidth = width;
  art.ctx.stroke(path);
}

function glow(art, x, y, radius, color) {
  const gradient = art.ctx.createRadialGradient(x, y, 0, x, y, radius);
  gradient.addColorStop(0, `${color}ff`);
  gradient.addColorStop(0.45, `${color}aa`);
  gradient.addColorStop(1, `${color}00`);
  fill(art, oval(x, y, radius), gradient);
}

function eye(art, x, y, r, iris = '#2a1140') {
  fill(art, oval(x, y, r + art.ink * 0.9), INK);
  fill(art, oval(x, y, r), EYE_WHITE);
  fill(art, oval(x, y + r * 0.12, r * 0.6), iris);
  fill(art, oval(x, y + r * 0.12, r * 0.32), INK);
  fill(art, oval(x - r * 0.26, y - r * 0.24, r * 0.24), '#ffffff');
}

function glowEye(art, x, y, r, color) {
  fill(art, oval(x, y, r * 1.45, r * 1.6), INK);
  fill(art, oval(x, y, r, r * 1.15), color);
  fill(art, oval(x - r * 0.25, y - r * 0.35, r * 0.42), '#ffffff');
}

function fangs(art, x, y, width, height, count) {
  const step = width / count;
  for (let i = 0; i < count; i += 1) {
    const left = x - width / 2 + step * i;
    fill(art, trace([[left, y], [left + step, y], [left + step / 2, y + height]]), EYE_WHITE);
  }
}

function crown(art, x, y, width, height) {
  const w = width / 2;
  const shape = trace([[x - w, y], [x - w * 1.15, y - height], [x - w * 0.45, y - height * 0.45], [x, y - height * 1.2], [x + w * 0.45, y - height * 0.45], [x + w * 1.15, y - height], [x + w, y]]);
  body(art, [part(shape, GOLD_CROWN)]);
  fill(art, oval(x, y - height * 0.28, height * 0.17), '#ff4f7a');
  for (const side of [-1, 1]) fill(art, oval(x + side * w * 0.56, y - height * 0.2, height * 0.11), '#6fe8ff');
}

const flame = (x, y, w, h) => svg(`M${x - w} ${y}Q${x - w} ${y - h * 0.6} ${x - w * 0.55} ${y - h * 0.75}Q${x - w * 0.4} ${y - h * 0.3} ${x} ${y - h}Q${x + w * 0.2} ${y - h * 0.45} ${x + w * 0.65} ${y - h * 0.7}Q${x + w * 1.1} ${y - h * 0.3} ${x + w} ${y}Z`);

function starPath(x, y, outer, inner) {
  return trace(Array.from({ length: 10 }, (_, i) => {
    const angle = (i / 10) * TAU - Math.PI / 2;
    const radius = i % 2 === 0 ? outer : inner;
    return [x + Math.cos(angle) * radius, y + Math.sin(angle) * radius];
  }));
}

const FUR = '#cdb4ff';
const CAP = '#e2557a';
const STEM = '#f3dfbc';
const SHELL = '#4f86c6';
const WING = '#bfe9ff';
const ROCK = '#9b93a8';
const CLAW = '#c9825f';
const CLAY = '#cf7f4c';
const ARMOR = '#4fa08c';
const HORN = '#f0d9a0';
const STONE = '#a48a80';
const VOID = '#4a3596';

function mokodama(art) {
  body(art, [part(oval(-4.2, 9, 2.6, 1.9), '#ff9fbe'), part(oval(4.2, 9, 2.6, 1.9), '#ff9fbe')]);
  body(art, [part(scallop(0, -1.2, 9, 8.4, 11, 1.2), FUR)]);
  line(art, svg('M-6.5 4.5l1.5 1.5l1-1.6M4 5.6l1.3 1l1.2-1.7M-1-8l1-1.6l1 1.6'), blend(FUR, '#3a2070', 0.45), 0.7);
  eye(art, 0, -1.4, 5, '#8a3fd0');
}

function kinoko(art) {
  body(art, [part(svg('M-5.6 0L-6.6 8Q-6 10.8 0 10.8Q6 10.8 6.6 8L5.6 0Z'), STEM)]);
  body(art, [
    part(trace([[-9, -1.4], [-13.2, -6.4], [-7, -6]]), '#ffe3c2'), part(trace([[9, -1.4], [13.2, -6.4], [7, -6]]), '#ffe3c2'),
    part(trace([[-8, -5.6], [-7.6, -12.6], [-2.8, -8.6]]), '#ffe3c2'), part(trace([[8, -5.6], [7.6, -12.6], [2.8, -8.6]]), '#ffe3c2'),
    part(trace([[-2.4, -8.8], [0, -14.4], [2.4, -8.8]]), '#ffe3c2'),
  ]);
  body(art, [part(svg('M-11 0Q-10 -9.6 0 -9.6Q10 -9.6 11 0Q6 2 0 1.6Q-6 2 -11 0Z'), CAP)]);
  fill(art, oval(-5, -4.4, 1.7, 1.3), '#ffd0da');
  fill(art, oval(3.6, -6, 1.2), '#ffd0da');
  fill(art, oval(6.4, -2.4, 0.9), '#ffd0da');
  glowEye(art, -2.6, 3.4, 1.25, '#fff27a');
  glowEye(art, 2.6, 3.4, 1.25, '#fff27a');
  fill(art, svg('M-4 6.2Q0 5.4 4 6.2Q3 10 0 10Q-3 10 -4 6.2Z'), INK);
  fangs(art, 0, 6, 6.4, 2.2, 3);
}

function lantern(art) {
  body(art, [
    part(oval(-8, -0.6, 3, 5, -0.75), WING), part(oval(8, -0.6, 3, 5, 0.75), WING),
    limb(svg('M-2.6 -5Q-3 -10 -7.4 -9.8'), SHELL, 1.1), limb(svg('M2.6 -5Q3 -10 7.4 -9.8'), SHELL, 1.1),
    part(oval(-7.8, -9.6, 1.7), '#ffe27a'), part(oval(7.8, -9.6, 1.7), '#ffe27a'),
  ]);
  body(art, [part(oval(0, 1.6, 7.6, 9), SHELL)]);
  glow(art, 0, 5, 6.4, '#ffb52e');
  fill(art, oval(0, 5.2, 4.6, 4), '#fff3a8');
  line(art, svg('M-4.2 4Q0 5.6 4.2 4M-3.8 7Q0 8.6 3.8 7'), '#e08a20', 0.7);
  eye(art, -3, -2.6, 2.3, '#1d5a9a');
  eye(art, 3, -2.6, 2.3, '#1d5a9a');
}

function crab(art) {
  body(art, [
    limb(svg('M-6 6L-9.4 9.6M-3 7L-4.4 10.4M6 6L9.4 9.6M3 7L4.4 10.4'), CLAW, 1.6),
    limb(svg('M-6 2L-8 -3M6 2L8 -3'), CLAW, 2.4),
    part(svg('M-8 -2.4Q-12.4 -4 -11.2 -8Q-10 -11.4 -6.8 -10.6L-8.4 -7.2L-4.4 -8.6Q-3 -4 -8 -2.4Z'), CLAW),
    part(svg('M8 -2.4Q12.4 -4 11.2 -8Q10 -11.4 6.8 -10.6L8.4 -7.2L4.4 -8.6Q3 -4 8 -2.4Z'), CLAW),
  ]);
  body(art, [part(trace([[-8.8, 4], [-7.6, -0.6], [-4, -1.6], [-1.4, -4], [2.6, -2.2], [6, -2.6], [8.8, 2], [7.6, 6.6], [2, 8.4], [-4.6, 8], [-8, 6.6]]), ROCK)]);
  line(art, svg('M-7.6 -0.6L-5.4 2.4M2.6 -2.2L1.4 0M8.8 2L6 3.6M-4.6 8L-3 5.8'), blend(ROCK, '#201830', 0.5), 0.8);
  line(art, svg('M-4 -1.2L-1.4 -3.4'), '#e6e0f0', 0.7);
  eye(art, -3, 2.4, 2.1, '#c2551c');
  eye(art, 3, 2.4, 2.1, '#c2551c');
  line(art, svg('M-2.2 6.2L-1 5.4L0 6.2L1 5.4L2.2 6.2'), INK, 0.8);
}

function tsubo(art) {
  body(art, [part(svg('M-5.4 -2.6Q-11 1 -9 6.6Q-7.4 10.8 0 10.8Q7.4 10.8 9 6.6Q11 1 5.4 -2.6Z'), CLAY)]);
  body(art, [part(trace([[-8.6, -4.6], [-6, -6.4], [5, -6.4], [6.2, -4.4], [7.4, -6], [8.8, -4.4], [7.6, -1.6], [-7.6, -1.6]]), blend(CLAY, '#ffe0b0', 0.3))]);
  fill(art, oval(-0.4, -4.4, 6.2, 1.9), INK);
  fill(art, svg('M-6.4 -4Q-6 -11.6 -0.2 -11.6Q5.8 -11.6 5.6 -4Q0 -2.4 -6.4 -4Z'), INK);
  line(art, svg('M-6.4 -4.4Q-6 -11.6 -0.2 -11.6Q5.8 -11.6 5.6 -4.4'), art.rim, art.edge * 0.7);
  glowEye(art, -3.3, -6, 1.2, '#9dffb8');
  glowEye(art, 0.1, -9, 1.2, '#9dffb8');
  glowEye(art, 2.9, -5.6, 1.2, '#9dffb8');
  line(art, svg('M3 -1.6L1.4 2L4 3.8L2 7L3.4 9.4M1.4 2L-1 3'), INK, 0.9);
  line(art, svg('M-7.4 3.6Q-4 5.4 -0.6 5M-7 6.2l1.6 -1.2l1.4 1.8l1.6 -1.4'), '#ffe0b0', 0.8);
}

function kabuto(art) {
  body(art, [part(spikes(0, 2, 7.4, 6.6, 11, 4, Math.PI * 0.72, Math.PI * 2.28), blend(ARMOR, '#e8fff4', 0.35))]);
  body(art, [part(oval(0, 3, 8, 7.2), ARMOR)]);
  line(art, svg('M-7 0.4Q0 -4 7 0.4M0 -4L0 1'), blend(ARMOR, '#0a2020', 0.55), 0.9);
  fill(art, svg('M-6.4 2.6Q0 0.6 6.4 2.6Q5.6 9 0 9.2Q-5.6 9 -6.4 2.6Z'), art.tone('#24384a'));
  body(art, [part(svg('M-2.2 -1.6Q-2.4 -8 2.6 -12Q1.2 -8 2.4 -1.6Q0 0 -2.2 -1.6Z'), HORN)]);
  glowEye(art, -3, 4.6, 1.4, '#ffdc5c');
  glowEye(art, 3, 4.6, 1.4, '#ffdc5c');
}

function kamado(art) {
  body(art, [
    part(trace([[2.4, -5], [2.8, -10.2], [1.8, -10.4], [1.8, -11.8], [8.4, -11.8], [8.4, -10.4], [7.4, -10.2], [7.8, -5]]), blend(STONE, '#402830', 0.25)),
    part(svg('M-9.6 10.6L-9.6 -3Q-9.4 -6.4 -6 -6.4L6 -6.4Q9.4 -6.4 9.6 -3L9.6 10.6Z'), STONE),
  ]);
  line(art, svg('M-9.6 -2.6H9.6M-4 -6.4V-2.6M4 -6.4V-2.6M-9.6 3H-7M7 3H9.6M-9.6 7.6H-7.4M7.4 7.6H9.6'), blend(STONE, '#201018', 0.5), 0.7);
  glowEye(art, -3.6, -0.6, 1.3, '#ffe66a');
  glowEye(art, 3.6, -0.6, 1.3, '#ffe66a');
  const mouth = svg('M-6.4 10.6V6Q-6 1.8 0 1.8Q6 1.8 6.4 6V10.6Z');
  fill(art, mouth, '#2a0608');
  line(art, mouth, INK, 1.2);
  fill(art, flame(0, 10.4, 5.4, 8), '#ff5a1f');
  fill(art, flame(0.3, 10.4, 3.2, 5.6), '#ffc02e');
  fill(art, flame(0, 10.4, 1.6, 3), '#fff6c0');
}

function hoshikui(art) {
  body(art, [part(starPath(0, 0.8, 11.4, 6.4), VOID)]);
  line(art, svg('M0 -8.4L-1.6 -4.6M-8.4 -2L-5 -1.4M8.4 -2L5 -1.4'), blend(VOID, '#d8ccff', 0.5), 0.8);
  glowEye(art, -2.4, -3.4, 1.15, '#7df0ff');
  glowEye(art, 2.4, -3.4, 1.15, '#7df0ff');
  const mouth = svg('M-6.2 0.2Q0 -1.2 6.2 0.2Q5 7.4 0 7.4Q-5 7.4 -6.2 0.2Z');
  fill(art, mouth, '#05010f');
  line(art, mouth, '#c9b4ff', 0.8);
  fill(art, starPath(0.2, 3.6, 2.7, 1.1), '#ffe66a');
  fill(art, oval(-3.2, 2.4, 0.6), '#ffffff');
  fill(art, oval(3.3, 3.8, 0.5), '#ffffff');
  fangs(art, 0, -0.2, 9, 1.8, 5);
}

function mokodamaWall(art) {
  body(art, [-22, -10, 10, 22].map((x) => part(oval(x, 17.4, 4.6, 2.8), '#ff9fbe')));
  body(art, [part(scallop(-24, 4, 9, 10, 9, 1.6), blend(FUR, '#ff9fbe', 0.3)), part(scallop(24, 4, 9, 10, 9, 1.6), blend(FUR, '#8fa8ff', 0.3))]);
  body(art, [part(scallop(0, -0.6, 22, 16, 19, 2), FUR)]);
  line(art, svg('M-17 8l3 3l2-3.4M11 11l2.6 2l2.4-3.4M-13-10l2-3l2 3M9-11l2-3l2 3'), blend(FUR, '#3a2070', 0.45), 1);
  eye(art, 0, -0.6, 9.6, '#8a3fd0');
  eye(art, -25, 3, 3, '#8a3fd0');
  eye(art, 25, 3, 3, '#8a3fd0');
}

function kinokoWall(art) {
  body(art, [part(svg('M-24 0L-27 17Q-26 20 0 20Q26 20 27 17L24 0Z'), STEM)]);
  body(art, [-30, -20, -10, 0, 10, 20, 30].map((x) => {
    const y = -16 + (x * x) / 90;
    return part(trace([[x - 4, y + 4], [x * 1.14, y - 6.4], [x + 4, y + 4]]), '#ffe3c2');
  }));
  body(art, [part(svg('M-36 1Q-33 -16 0 -16Q33 -16 36 1Q20 4 0 3Q-20 4 -36 1Z'), CAP)]);
  for (const [x, y, r] of [[-22, -6, 3.4], [-8, -10, 2.2], [9, -6, 3], [24, -4, 2.4]]) fill(art, oval(x, y, r, r * 0.7), '#ffd0da');
  glowEye(art, -11, 7.4, 2.2, '#fff27a');
  glowEye(art, 11, 7.4, 2.2, '#fff27a');
  fill(art, svg('M-19 12Q0 10 19 12Q14 19 0 19Q-14 19 -19 12Z'), INK);
  fangs(art, 0, 11.4, 32, 4.6, 7);
}

function lanternWall(art) {
  body(art, [
    part(oval(-25, -3, 12, 7, 0.45), WING), part(oval(25, -3, 12, 7, -0.45), WING),
    limb(svg('M-9 -10Q-12 -19 -26 -18'), SHELL, 2.2), limb(svg('M9 -10Q12 -19 26 -18'), SHELL, 2.2),
    part(oval(-27, -17.4, 3), '#ffe27a'), part(oval(27, -17.4, 3), '#ffe27a'),
  ]);
  body(art, [part(oval(-19, 7, 12, 12), blend(SHELL, '#2a3070', 0.25)), part(oval(19, 7, 12, 12), blend(SHELL, '#2a3070', 0.25))]);
  body(art, [part(oval(0, 2, 17, 17), SHELL)]);
  for (const [x, y, r] of [[-22, 10, 7], [22, 10, 7], [0, 9, 11]]) {
    glow(art, x, y, r * 1.2, '#ffb52e');
    fill(art, oval(x, y, r * 0.8, r * 0.72), '#fff3a8');
    line(art, svg(`M${x - r * 0.7} ${y}Q${x} ${y + r * 0.35} ${x + r * 0.7} ${y}`), '#e08a20', 1);
  }
  eye(art, -6.4, -5, 4.4, '#1d5a9a');
  eye(art, 6.4, -5, 4.4, '#1d5a9a');
}

function crabWall(art) {
  body(art, [
    limb(svg('M-20 12L-27 19M-10 14L-13 20M20 12L27 19M10 14L13 20'), CLAW, 3.2),
    part(svg('M-24 4Q-37 2 -36 -8Q-34 -19 -23 -17L-28 -9L-17 -13Q-13 0 -24 4Z'), CLAW),
    part(svg('M24 4Q37 2 36 -8Q34 -19 23 -17L28 -9L17 -13Q13 0 24 4Z'), CLAW),
  ]);
  body(art, [part(trace([[-30, 8], [-25, -1], [-16, -2], [-9, -13], [-2, -8], [6, -15], [14, -4], [24, -2], [30, 9], [23, 16], [6, 18], [-13, 17], [-26, 15]]), ROCK)]);
  line(art, svg('M-16 -2L-12 6L-18 11M14 -4L11 4L17 9L15 16M-2 -8L0 -2M-26 15L-21 10M30 9L23 8'), blend(ROCK, '#201830', 0.5), 1.4);
  line(art, svg('M-9 -11L-3 -7M6 -13L12 -5M-24 0L-18 -1'), '#e6e0f0', 1.2);
  eye(art, -6.4, 4, 4, '#c2551c');
  eye(art, 6.4, 4, 4, '#c2551c');
  line(art, svg('M-6 12.6L-3 10.6L0 12.6L3 10.6L6 12.6'), INK, 1.4);
}

function tsuboWall(art) {
  body(art, [part(svg('M-27 -3Q-37 6 -32 14Q-28 20 0 20Q28 20 32 14Q37 6 27 -3Z'), CLAY)]);
  body(art, [part(trace([[-34, -6], [-29, -9], [15, -9], [19, -5], [23, -10], [27, -6], [30, -9], [34, -6], [31, -1], [-31, -1]]), blend(CLAY, '#ffe0b0', 0.3))]);
  const hole = svg('M-28 -5Q-26 -10 -20 -10Q-18 -20 -11 -19Q-5 -18 -5 -11Q-3 -16 3 -16Q9 -16 9 -10Q13 -20 20 -18Q26 -16 27 -5Q0 -1 -28 -5Z');
  fill(art, hole, INK);
  line(art, hole, art.rim, art.edge * 0.6);
  glowEye(art, -11.6, -11, 2.8, '#9dffb8');
  glowEye(art, 2, -8.6, 2.8, '#9dffb8');
  glowEye(art, 18, -11, 2.8, '#9dffb8');
  line(art, svg('M13 -1L8 5L15 10L10 15L13 19M8 5L1 7M-22 -1L-19 5L-23 9'), INK, 1.5);
  line(art, svg('M-30 9Q-18 13 -4 11M-27 14l4 -3l4 4l4 -3l4 3'), '#ffe0b0', 1.4);
}

function kabutoWall(art) {
  body(art, [part(spikes(0, 14, 28, 21, 13, 11, Math.PI * 0.96, Math.PI * 2.04), blend(ARMOR, '#e8fff4', 0.35))]);
  body(art, [part(svg('M-32 16Q-32 -12 0 -12Q32 -12 32 16Q20 20 0 20Q-20 20 -32 16Z'), ARMOR)]);
  line(art, svg('M-29 5Q0 -10 29 5M-15 -8Q-18 2 -17 0M15 -8Q18 2 17 0'), blend(ARMOR, '#0a2020', 0.55), 1.6);
  fill(art, svg('M-22 9Q0 1 22 9Q18 18 0 18Q-18 18 -22 9Z'), art.tone('#24384a'));
  body(art, [part(svg('M-6 1Q-7 -12 7 -20Q3 -12 6 1Q0 5 -6 1Z'), HORN)]);
  glowEye(art, -11, 10.6, 2.8, '#ffdc5c');
  glowEye(art, 11, 10.6, 2.8, '#ffdc5c');
}

function kamadoWall(art) {
  const soot = blend(STONE, '#402830', 0.25);
  const chimney = (x, top) => part(trace([[x - 5, -6], [x - 4.4, top + 3], [x - 6, top + 2.6], [x - 6, top], [x + 6, top], [x + 6, top + 2.6], [x + 4.4, top + 3], [x + 5, -6]]), soot);
  body(art, [chimney(-22, -19.6), chimney(22, -17), part(svg('M-35 20V-5Q-35 -10 -29 -10L29 -10Q35 -10 35 -5V20Z'), STONE)]);
  line(art, svg('M-35 -2H35M-24 -10V-2M-8 -10V-2M8 -10V-2M24 -10V-2M-35 7H-27M27 7H35M-35 14H-28M28 14H35'), blend(STONE, '#201018', 0.5), 1.2);
  glowEye(art, -10, 2.4, 2.4, '#ffe66a');
  glowEye(art, 10, 2.4, 2.4, '#ffe66a');
  const mouth = svg('M-25 20V15Q-22 7 0 7Q22 7 25 15V20Z');
  fill(art, mouth, '#2a0608');
  line(art, mouth, INK, 2);
  for (const [x, w, h] of [[-15, 8, 9], [15, 8, 9], [0, 10, 12]]) {
    fill(art, flame(x, 20, w, h), '#ff5a1f');
    fill(art, flame(x, 20, w * 0.62, h * 0.68), '#ffc02e');
    fill(art, flame(x, 20, w * 0.3, h * 0.38), '#fff6c0');
  }
}

function hoshikuiWall(art) {
  body(art, [part(trace([[0, -20], [9, -10], [23, -16], [22, -5], [36, 0], [24, 7], [30, 20], [13, 14], [0, 19], [-13, 14], [-30, 20], [-24, 7], [-36, 0], [-22, -5], [-23, -16], [-9, -10]]), VOID)]);
  line(art, svg('M0 -17V-12M-20 -13L-15 -8M20 -13L15 -8M-31 0H-25M31 0H25'), blend(VOID, '#d8ccff', 0.5), 1.4);
  glowEye(art, -9, -6.6, 2.3, '#7df0ff');
  glowEye(art, 9, -6.6, 2.3, '#7df0ff');
  const mouth = svg('M-22 0Q0 -4 22 0Q16 14 0 14Q-16 14 -22 0Z');
  fill(art, mouth, '#05010f');
  line(art, mouth, '#c9b4ff', 1.4);
  fill(art, starPath(0, 7, 5.4, 2.2), '#ffe66a');
  fill(art, starPath(-10.5, 6, 2.8, 1.1), '#bff6ff');
  fill(art, starPath(11, 7, 2.2, 0.9), '#ffc4f0');
  fangs(art, 0, -1.6, 34, 4, 9);
}

// 単体の絵（半径 12）に重ねる飾り。back は体の後ろ、front は手前
const BOSSES = [
  { front: (art) => crown(art, 0, -9, 8, 4.2) },
  {
    front: (art) => {
      crown(art, 0, -10, 6.4, 3.8);
      glowEye(art, 0, -3.4, 1.1, '#fff27a');
    },
  },
  {
    back: (art) => body(art, [part(oval(-7.6, 5.6, 2.4, 4.6, -1.15), WING), part(oval(7.6, 5.6, 2.4, 4.6, 1.15), WING)]),
    front: (art) => crown(art, 0, -7, 6.6, 4.4),
  },
  {
    back: (art) => body(art, [part(trace([[-4.6, -1], [-5.6, -9], [-1.6, -3.4], [0, -12.6], [1.8, -3.4], [5.4, -8.6], [4.6, -1]]), '#8ff0ff')]),
    front: (art) => line(art, svg('M0 -11L0 -4'), '#ffffff', 0.55),
  },
  {
    back: (art) => body(art, [
      limb(svg('M-7 3Q-11.6 2 -11.6 -3Q-11.4 -6 -9.6 -6'), '#8a5ac0', 1.7),
      limb(svg('M7 3Q11.6 2 11.6 -3Q11.4 -6 9.6 -6'), '#8a5ac0', 1.7),
    ]),
    front: (art) => crown(art, 0, -10.6, 4.8, 2.6),
  },
  {
    back: (art) => body(art, [
      part(svg('M-5 1Q-13 -1 -10.6 -10.4Q-8.6 -4.6 -3 -3.4Z'), HORN),
      part(svg('M5 1Q13 -1 10.6 -10.4Q8.6 -4.6 3 -3.4Z'), HORN),
    ]),
    front: (art) => {
      fill(art, oval(0, -1.6, 1.5), '#ff4f7a');
      line(art, svg('M-1.4 -5H1.6M-1 -7.4H1.6'), '#a8803a', 0.6);
    },
  },
  {
    back: (art) => body(art, [
      part(svg('M-7 -4Q-12.6 -4.6 -11.6 -11.6Q-9.4 -8 -4.6 -6.4Z'), HORN),
      part(trace([[-1.6, -5], [-1.2, -9], [-3, -9.4], [-3, -10.8], [2, -10.8], [2, -9.4], [0.6, -9], [1, -5]]), blend(STONE, '#402830', 0.25)),
    ]),
    front: (art) => {
      fill(art, flame(5.1, -11.8, 2.2, 3.4), '#ff7a1f');
      fill(art, flame(5.1, -11.8, 1.1, 2), '#ffe27a');
    },
  },
  {
    back: (art) => {
      line(art, oval(0, 1, 11.6, 4.4, -0.22), GOLD_CROWN, 0.9);
      fill(art, starPath(-10, -7.6, 2.2, 0.9), '#ffe66a');
      fill(art, starPath(10.4, 8, 1.8, 0.75), '#ffe66a');
    },
    front: (art) => crown(art, 0, -8.6, 5.6, 4),
  },
];

const SPECIES = [mokodama, kinoko, lantern, crab, tsubo, kabuto, kamado, hoshikui];
const WALLS = [mokodamaWall, kinokoWall, lanternWall, crabWall, tsuboWall, kabutoWall, kamadoWall, hoshikuiWall];

// 角や突起まで決められた大きさに収める縮小率
const MONSTER_FIT = [0.89, 0.76, 0.78, 0.76, 0.91, 0.86, 0.75, 0.87];
const BOSS_FIT = [1, 0.96, 1, 0.91, 1, 0.98, 0.89, 0.95];
const WALL_FIT = 0.91;
const MONSTER_BOX = 30;
const WALL_BOX = [82, 50];
const BOSS_BOX = 96;
const BOSS_ZOOM = 2.95;
const BOSS_DROP = 4;

function sprite(w, h, paint) {
  const image = document.createElement('canvas');
  image.width = Math.ceil(w * SPRITE_SCALE);
  image.height = Math.ceil(h * SPRITE_SCALE);
  const ctx = image.getContext('2d');
  ctx.translate(image.width / 2, image.height / 2);
  ctx.scale(SPRITE_SCALE, SPRITE_SCALE);
  paint(ctx);
  return { image, x: 0, y: 0, sw: image.width, sh: image.height, w, h };
}

const asIs = (color) => color;
const whitened = (color) => blend(color, '#ffffff', 0.78);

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
const LORDS = [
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

// 主の絵の幅と、上の飾りが切れないように下げる量
const LORD_SPAN = 78;
const LORD_DROP = 5;

export function createMonsterSprites(species, rim, lord = null) {
  const paintOne = (tone) => (ctx) => {
    ctx.scale(MONSTER_FIT[species], MONSTER_FIT[species]);
    SPECIES[species]({ ctx, tone, rim, edge: 1, ink: 0.55, blur: 2 * SPRITE_SCALE, top: -11, bottom: 11 });
  };
  const paintWall = (ctx) => {
    ctx.scale(WALL_FIT, WALL_FIT);
    WALLS[species]({ ctx, tone: asIs, rim, edge: 1.4, ink: 0.8, blur: 2.5 * SPRITE_SCALE, top: -18, bottom: 20 });
  };
  const paintBoss = (tone) => (ctx) => {
    if (lord !== null) {
      const zoom = BOSS_BOX / LORD_SPAN;
      ctx.translate(0, LORD_DROP);
      ctx.scale(zoom, zoom);
      LORDS[lord].paint({ ctx, tone, rim: LORDS[lord].rim, edge: 2.2 / zoom, ink: 1.2 / zoom, blur: 5 * SPRITE_SCALE, top: -30, bottom: 24 });
      return;
    }
    const zoom = BOSS_ZOOM * BOSS_FIT[species];
    ctx.translate(0, BOSS_DROP);
    ctx.scale(zoom, zoom);
    const art = { ctx, tone, rim, edge: 2.2 / zoom, ink: 1.2 / zoom, blur: 5 * SPRITE_SCALE, top: -11, bottom: 11 };
    BOSSES[species].back?.(art);
    SPECIES[species](art);
    BOSSES[species].front(art);
  };
  return {
    monster: sprite(MONSTER_BOX, MONSTER_BOX, paintOne(asIs)),
    monsterHit: sprite(MONSTER_BOX, MONSTER_BOX, paintOne(whitened)),
    wall: sprite(...WALL_BOX, paintWall),
    boss: sprite(BOSS_BOX, BOSS_BOX, paintBoss(asIs)),
    bossHit: sprite(BOSS_BOX, BOSS_BOX, paintBoss(whitened)),
  };
}

// どの種類の体にも重なるよう、ひびは中央寄りに置く
const CRACKS = [
  'M-6 -10L-2 -4L-7 1L-3 5M-2 -4L4 -2M15 14L11 9L14 5',
  'M4 -2L8 2L6 7L10 11M-3 5L-6 10L-4 15M-7 1L-15 3L-19 0L-24 4M8 2L16 0L20 -4L25 -2M14 5L21 8',
  'M-6 -10L-9 -17L-5 -23M4 -2L9 -9L7 -15L13 -21M-15 3L-17 11L-22 14M6 7L1 12L3 19M20 -4L19 -12',
];

export function createCracks() {
  return CRACKS.slice(0, 2).map((_, stage) => sprite(...WALL_BOX, (ctx) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const path = svg(CRACKS.slice(0, stage + 1).join(''));
    for (const [color, width, shift] of [['rgba(255,255,255,0.55)', 1.2, 0.9], [INK, 1.5 + stage * 0.3, 0]]) {
      ctx.save();
      ctx.translate(shift, shift);
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
      ctx.restore();
    }
  }));
}

// ボスは体の色が濃いものもあるので、割れ目から光が漏れる色にする
export function createBossCracks() {
  return CRACKS.map((_, stage) => sprite(58, 58, (ctx) => {
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const path = svg(CRACKS.slice(0, stage + 1).join(''));
    for (const [color, width] of [['rgba(255,190,80,0.45)', 6], [INK, 3.4], ['#fff1b8', 1.4]]) {
      ctx.strokeStyle = color;
      ctx.lineWidth = width;
      ctx.stroke(path);
    }
  }));
}

const NO_OPTIONS = {};

// 敵の数だけ save を呼ぶと、ブラウザが控えを片付ける回に画面が止まる。呼んだ側は、次の絵の前に変換を入れ直す
// squash は正で横に広がって縦につぶれる。lean はラジアン、bob は下向きが正の論理 px
export function drawMonster(ctx, sprites, kind, options = NO_OPTIONS) {
  const { hit = false, squash = 0, lean = 0, bob = 0, scale = 1, crack = null } = options;
  const art = (hit && (kind === 'boss' ? sprites.bossHit : kind === 'monster' && sprites.monsterHit)) || sprites[kind];
  ctx.translate(0, bob);
  ctx.rotate(lean);
  ctx.scale(scale * (1 + squash), scale / (1 + squash));
  ctx.drawImage(art.image, -art.w / 2, -art.h / 2, art.w, art.h);
  if (hit && kind === 'wall') {
    const { globalCompositeOperation, globalAlpha } = ctx;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = globalAlpha * 0.6;
    ctx.drawImage(art.image, -art.w / 2, -art.h / 2, art.w, art.h);
    ctx.globalCompositeOperation = globalCompositeOperation;
    ctx.globalAlpha = globalAlpha;
  }
  if (crack) ctx.drawImage(crack.image, -crack.w / 2, -crack.h / 2, crack.w, crack.h);
}
