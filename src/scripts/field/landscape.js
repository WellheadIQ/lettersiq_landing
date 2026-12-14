import { createPen } from "../../lib/ink.js";

const paper = "#ebece1",
  slate = "#191c19",
  sage = "#a5bba2",
  blue = "#84b0da",
  tangerine = "#ff9456";

function chalk(ctx, pen) {
  const path = (d, color, width = 1, alpha = 1) => {
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha;
    ctx.lineWidth = width;
    ctx.stroke(new Path2D(d));
    ctx.globalAlpha = 1;
  };
  const line = (x1, y1, x2, y2, color, width = 1, opacity = 1, wobble = 1) =>
    path(pen.line(x1, y1, x2, y2, wobble), color, width, opacity);
  ctx.lineCap = ctx.lineJoin = "round";
  return { path, line };
}

// Abrade the chalk without baking the slate into the foreground alpha.
function weather(ctx, pen) {
  const { width, height } = ctx.canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  const p = pixels.data;
  for (let i = 3; i < p.length; i += 4) {
    if (p[i]) p[i] *= 0.58 + 0.42 * pen.rand();
  }
  ctx.putImageData(pixels, 0, 0);
}

function disc(ctx, pen, x, y, r, mode) {
  const { line, path } = chalk(ctx, pen);
  const night = mode === "night",
    hue = night ? "#b9dcff" : mode === "day" ? "#ffe79b" : "#ffa861";
  // Radial, imperfect pastel lines around a densely scribbled disc.
  const halo = ctx.createRadialGradient(x, y, r * 0.61, x, y, r * 2.35);
  halo.addColorStop(0, hue + "27");
  halo.addColorStop(1, hue + "00");
  ctx.fillStyle = halo;
  ctx.fillRect(x - r * 2.35, y - r * 2.35, r * 4.7, r * 4.7);
  if (!night) {
    for (let i = 0; i < 41; i++) {
      const a = (i * Math.PI) / 20 + pen.r(0.035);
      const d = r * (1.14 + pen.r(0.06)),
        e = d + r * (0.12 + (i % 2 === 0 ? 0.18 : 0) + pen.rand() * 0.37);
      line(
        x + Math.cos(a) * d,
        y + Math.sin(a) * d,
        x + Math.cos(a) * e,
        y + Math.sin(a) * e,
        hue,
        1 + pen.rand(),
        0.55 + pen.rand() * 0.44
      );
    }
  }
  for (let i = -r; i <= r; i += 0.58) {
    const dx = Math.sqrt(r * r - i * i);
    const tint = night
      ? hue
      : mode === "day"
      ? hue
      : i < -0.5 * r
      ? "#ffcf78"
      : i < 0
      ? "#ffa153"
      : "#ff7441";
    const shadow = r * r - (i + r * 0.34) ** 2;
    const offset = night && shadow > 0 ? r * 0.52 - Math.sqrt(shadow) : dx;
    line(
      x - dx + pen.r(2),
      y + i,
      x + Math.min(dx, offset) + pen.r(2),
      y + i + pen.r(3),
      tint,
      1.15 + pen.rand(),
      0.32 + 0.53 * pen.rand(),
      2
    );
  }
  if (!night) path(pen.circle(x, y, r, r, { w: 0.32 }), hue, 1.5, 0.95);
}

function drawRidge(ctx, pen, points, color, opacity) {
  const { line, path } = chalk(ctx, pen);
  const edge = new Path2D(pen.path(points));
  edge.lineTo(points.at(-1)[0], ctx.canvas.height);
  edge.lineTo(0, ctx.canvas.height);
  ctx.fillStyle = slate;
  ctx.fill(edge);
  path(pen.path(points), color, 1.5, opacity);
  for (const [x, y] of points) {
    for (let i = 0; i < 3; i++) {
      const l = pen.rand() * 22;
      line(
        x + pen.r(4),
        y + pen.rand() * 3,
        x - l + pen.r(4),
        y + l * 0.93 + pen.rand() * 3,
        color,
        0.6 + pen.rand(),
        pen.rand() * 0.64 * opacity
      );
    }
  }
}

export function pumpSilhouette(ctx, x, y, size, color, angle = -0.21, reverse = false, accent = color) {
  const pen = createPen(18);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(reverse ? -size : size, size);
  const { line, path } = chalk(ctx, pen);
  const stroke = (a, b, c, d, width = 1.6) => line(a, b, c, d, color, width, 0.98, 0.68);
  for (const foot of [-22, 22]) {
    stroke(foot, -2, 0, -80, 3.7);
    stroke(foot * 0.76, -17, -foot * 0.4, -44);
  }
  stroke(-14, -35, 14, -35);
  stroke(-30, -2, 76, -2, 3);
  ctx.save();
  ctx.translate(0, -81);
  ctx.rotate(-angle);
  path(pen.rect(-60, -4, 108, 8), color, 2);
  path(
    pen.hatch(
      [
        [-59, -4],
        [46, -4],
        [46, 4],
        [-59, 4],
      ],
      { gap: 3.6 }
    ),
    color,
    1.1
  );
  const face = [
    [-66, -21],
    [-71, -4],
    [-69, 19],
    [-54, 3],
    [-54, -9],
  ];
  path(pen.poly(face, { closed: true }), accent, 2);
  path(pen.hatch(face, { gap: 2.6 }), accent, 2);
  ctx.restore();
  stroke(-70, -80, -70, -9);
  stroke(-70, -9, -70, -2, 4);
  stroke(-70, -5, -29, -5, 1.5);
  stroke(45 * Math.cos(angle), -81 - 45 * Math.sin(angle), 47, -29, 2);
  path(pen.rect(23, -23, 31, 21) + pen.rect(55, -15, 20, 13), color, 1.6);
  path(pen.circle(41, -24, 9), color, 2.5);
  stroke(25, -20, 24, -30);
  stroke(75, -15, 75, -30);
  stroke(24, -30, 75, -30);
  ctx.restore();
}

function telephone(ctx, pen, x, y, height, direction) {
  const { line, path } = chalk(ctx, pen);
  for (let i = 0; i < 6; i++) {
    const h = height * 0.73 ** i;
    const px = x + direction * 1.24 * h;
    line(x, y, x, y - h, sage, 1.5, 0.94);
    for (const dy of [0.91, 0.81]) {
      line(x - h * 0.12, y - dy * h, x + h * 0.12, y - dy * h, sage, 1.1, 0.92);
      for (const n of [-0.09, 0.09]) {
        const u = x + n * h,
          v = y - dy * h;
        line(u, v, u, v - 0.035 * h, sage, 1, 0.79);
        path(
          pen.path(
            [
              [u, v],
              [u + direction * h * 0.52, v + h * 0.26],
              [px + n * h * 0.73, y - dy * h * 0.73],
            ],
            0.6
          ),
          sage,
          0.84,
          0.87
        );
        if (i === 0)
          path(
            pen.path([
              [u, v],
              [u - direction * h * 0.8, v + 6],
              [u - direction * 2 * h, v - h * 0.25],
            ]),
            sage,
            0.9,
            0.75
          );
      }
    }
    x = px;
  }
}

function battery(ctx, pen, x, y, s) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  const { path, line } = chalk(ctx, pen);
  for (let i = 0; i < 3; i++) {
    const u = i * 24;
    ctx.fillStyle = slate;
    ctx.fillRect(u, -36, 21, 36);
    path(pen.rect(u, -36, 21, 36), paper, 1.25, 0.82);
    path(
      pen.hatch(
        [
          [u, -35],
          [u + 10, -35],
          [u + 10, 0],
          [u, 0],
        ],
        { gap: 2.6 }
      ),
      sage,
      1.1,
      0.54
    );
    path(pen.rect(u + 8, -42, 5, 5), paper, 1, 0.8);
    line(u + 3, -45, u + 3, -36, paper);
    for (const v of [-29, -7]) line(u, v, u + 21, v, paper, 0.9, 0.66);
  }
  line(0, -45, 69, -45, paper);
  line(69, -45, 92, -2, paper);
  line(68, -36, 84, 0, paper);
  ctx.restore();
}

export function paintLand(ctx, { w, h, base, mobile, sun, unit, footer }, mode) {
  const pen = createPen(7021),
    { line, path } = chalk(ctx, pen);
  const night = mode === "night";
  const scale = Math.min(w / 1050, h / 540);
  const horizon = base - unit * 1.02;
  const sx = night || mode === "day" ? (mobile ? w * 0.182 : w * 0.885) : sun;
  const sy = night || mode === "day" ? base - unit * 7.55 : horizon - unit * 0.35;
  const radius = unit * (night ? 0.76 : mode === "day" ? 0.65 : 1.24);
  disc(ctx, pen, sx, sy, radius, mode);
  const from = mobile || footer ? 0 : w * 0.425;
  if (night) {
    for (let i = 0; i < 100; i++) {
      const x = from + pen.rand() * (w - from),
        y = horizon - pen.rand() * unit * 7.8;
      if (Math.abs(x - sx) < radius && Math.abs(y - sy) < radius) continue;
      const s = pen.rand() * 1.5;
      line(x - s, y, x + s, y, paper, 1, 0.72);
      line(x, y - s, x, y + s, paper, 1, 0.69);
    }
  } else {
    // Short wisps from the side of a piece of chalk.
    for (let k = 0; k < 12; k++) {
      const x = from + pen.rand() * (w - from);
      const y = horizon - pen.rand() ** 2 * unit * 4.7;
      for (let i = 0; i < 13; i++) {
        const xx = x + pen.r(unit * 1.1),
          yy = y + pen.r(unit * 0.11);
        if (!mobile && xx < w * 0.44) continue;
        line(
          xx,
          yy,
          xx + unit * (0.6 + pen.rand() * 1.42),
          yy - unit * 0.04 + pen.r(3),
          k % 3 === 0 ? tangerine : blue,
          1.1,
          pen.rand() * 0.23
        );
      }
    }
    for (const [dx, dy, s] of [
      [-0.62, 0.02, 0.16],
      [-0.22, -0.21, 0.13],
      [0.11, 0.1, 0.108],
      [0.54, -0.01, 0.085],
    ]) {
      ctx.save();
      ctx.translate((mobile ? w * 0.16 : w * 0.514) + dx * unit, base + (dy - 5.8) * unit);
      ctx.scale(s * unit, s * unit);
      path("M-1 -.24 Q-.22 -.23 0 .25 Q.36 -.29 1 -.23", paper, 0.18, 0.92);
      ctx.restore();
    }
  }
  for (let j = 0; j < 3; j++) {
    const points = [];
    const n = Math.ceil(w / 5);
    for (let i = 0; i <= n; i++) {
      const a = i / n;
      const f = mobile || footer ? 1 : Math.max(0, Math.min(1, (a - 0.29) * 6));
      const rises =
        0.32 * Math.sin(22 * a + j * 1.9) +
        0.16 * Math.sin(53 * a) +
        0.07 * Math.sin(119 * a + j) +
        pen.r(0.05);
      const b = base + 0.15 * unit;
      points.push([a * w, b - f * unit * (1.1 - j * 0.27 + rises)]);
    }
    drawRidge(ctx, pen, points, [night ? "#9889cc" : "#a88189", blue, sage][j], 0.76 - j * 0.09);
  }
  const s = unit / 55;
  if (!mobile) {
    battery(ctx, pen, w * 0.395, base - 0.1 * unit, s * 0.94);
    pumpSilhouette(ctx, w * 0.485, base - 0.13 * unit, 0.69 * s, "#babbb0", -0.16, true);
    pumpSilhouette(ctx, w * 0.328, base + 0.035 * unit, 0.41 * s, sage, 0.1);
    telephone(ctx, pen, w * 0.997, base - 0.26 * unit, 108 * s, -1);
    telephone(ctx, pen, w * 0.014, base + 0.11 * unit, Math.min(60 * scale, 0.76 * unit), 1);
  } else {
    pumpSilhouette(ctx, w * 0.132, base, 0.62 * s, sage, -0.23, true);
    telephone(ctx, pen, w * 0.01, base, 54 * s, 1);
  }
  weather(ctx, pen);
}

export function paintBrush(ctx, { w, h, base, unit, mobile }, mode) {
  const pen = createPen(4213),
    { line, path } = chalk(ctx, pen);
  const ground = (a) =>
    base +
    unit *
      ((mobile ? 0 : 0.16 * Math.max(0, 1 - a * 3)) + 0.052 * Math.sin(a * 19) + 0.03 * Math.sin(a * 66));
  for (let i = 0; i < 5; i++) {
    const pts = Array.from({ length: 100 }, (_, k) => [(k * w) / 99, ground(k / 99) + pen.r(2) + i]);
    path(pen.path(pts), i === 0 ? paper : sage, i === 0 ? 1.5 : 0.82, i === 0 ? 0.9 : 0.42);
  }
  for (let k = 0; k < 380; k++) {
    const a = pen.rand(),
      x = w * a,
      y = ground(a);
    const length = unit * Math.pow(pen.rand(), 2) * 1.2;
    line(x, y + pen.r(7), x + length, y + pen.r(4), paper, 0.93, 0.17 + pen.rand() * 0.35);
    const drop = (0.2 + pen.rand() * 0.22) * unit;
    line(
      x,
      y + drop,
      x + length * 0.52,
      y + drop + pen.r(2),
      mode === "night" ? blue : sage,
      0.86,
      0.14 + pen.rand() * 0.33
    );
  }
  for (let i = 0; i < w / 5; i++) {
    const a = pen.rand(),
      x = w * a,
      y = ground(a) + pen.r(5);
    const r = unit * (0.06 + 0.41 * pen.rand() ** 3) * (a > 0.55 && a < 0.9 ? 0.58 : 1);
    for (let j = 0; j < 13; j++) {
      const dx = pen.r(r * 0.75),
        dy = pen.rand() * r;
      line(x, y, x + dx, y - dy, sage, 0.7 + pen.rand() * 0.52, 0.2 + pen.rand() * 0.63);
      if (j % 3 === 0)
        line(x + dx * 0.42, y - 0.42 * dy, x + dx * 0.55 - 4, y - 0.73 * dy, paper, 0.82, 0.65);
    }
  }
  weather(ctx, pen);
}
