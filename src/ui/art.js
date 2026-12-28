// Gambar-gambar UI (canvas 2D): tombol timbul, papan, pita, ikon, dan teks
// berkontur. Semua fungsi menggambar di dalam kotak (0,0)-(w,h).

export const FONT = '"Baloo 2", ui-rounded, "Arial Rounded MT Bold", system-ui, sans-serif';

export const INK = "#3a1d0b";

export const PALETTE = {
  green: { top: "#8be26b", mid: "#47bf45", low: "#2b9a3a", edge: "#1c6b2c", ink: "#14501f" },
  red: { top: "#ff8a6b", mid: "#ee4b3c", low: "#cc2b2b", edge: "#8d1a1f", ink: "#6e1014" },
  orange: { top: "#ffc765", mid: "#f89a2b", low: "#e2761a", edge: "#9d4a0c", ink: "#7a3705" },
  blue: { top: "#7fd0ff", mid: "#3a9ee6", low: "#2378c4", edge: "#164f8c", ink: "#0f3a69" },
  cream: { top: "#fffaf0", mid: "#ffedc4", low: "#f2d595", edge: "#b98a45", ink: "#7a4a18" },
  grey: { top: "#d9d3c6", mid: "#bdb5a4", low: "#a49b89", edge: "#7b7363", ink: "#5f584b" },
  navy: { top: "#5a7db8", mid: "#35578f", low: "#25406e", edge: "#132440", ink: "#0d1a30" },
};

export function rounded(ctx, x, y, w, h, r) {
  r = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function gradient(ctx, y0, y1, stops) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  stops.forEach(([at, color]) => g.addColorStop(at, color));
  return g;
}

function dropShadow(ctx, blur, dy, alpha = 0.35) {
  const k = ctx.getTransform().a; // bayangan canvas tidak ikut skala
  ctx.shadowColor = `rgba(20,10,0,${alpha})`;
  ctx.shadowBlur = blur * k;
  ctx.shadowOffsetY = dy * k;
}

function noShadow(ctx) {
  ctx.shadowColor = "transparent";
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
}

// Tombol/keping timbul: kontur gelap, sisi tebal di bawah, muka bergradasi, kilap.
export function chunky(ctx, x, y, w, h, c, { r = h * 0.36, depth = Math.max(3, h * 0.11), line = Math.max(2, h * 0.045), shadow = true } = {}) {
  ctx.save();
  if (shadow) dropShadow(ctx, 8, 4);
  rounded(ctx, x, y, w, h, r);
  ctx.fillStyle = INK;
  ctx.fill();
  noShadow(ctx);
  rounded(ctx, x + line, y + line, w - line * 2, h - line * 2, r - line);
  ctx.fillStyle = c.edge;
  ctx.fill();
  const faceH = h - line * 2 - depth;
  rounded(ctx, x + line, y + line, w - line * 2, faceH, r - line);
  ctx.fillStyle = gradient(ctx, y, y + faceH, [[0, c.top], [0.5, c.mid], [1, c.low]]);
  ctx.fill();
  // kilap di bagian atas
  rounded(ctx, x + line + r * 0.35, y + line + faceH * 0.1, w - line * 2 - r * 0.7, faceH * 0.26, faceH * 0.13);
  ctx.fillStyle = "rgba(255,255,255,.38)";
  ctx.fill();
  ctx.restore();
}

// Teks tebal berkontur. y = tengah huruf.
export function label(ctx, text, x, y, size, { color = "#fff", ink = INK, line = size * 0.2, align = "center", maxWidth, drop = true } = {}) {
  ctx.save();
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = align;
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const yy = y + size * 0.06;
  if (line > 0) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = line;
    if (drop) ctx.strokeText(text, x, yy + size * 0.09, maxWidth);
    ctx.strokeText(text, x, yy, maxWidth);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, x, yy, maxWidth);
  ctx.restore();
}

export function wrapLines(ctx, text, size, maxWidth) {
  ctx.font = `800 ${size}px ${FONT}`;
  const lines = [];
  let line = "";
  for (const word of text.split(" ")) {
    const next = line ? `${line} ${word}` : word;
    if (line && ctx.measureText(next).width > maxWidth) {
      lines.push(line);
      line = word;
    } else line = next;
  }
  if (line) lines.push(line);
  return lines;
}

// Panel menu: bingkai kayu berpaku dengan isi krem.
export function panel(ctx, w, h) {
  ctx.save();
  dropShadow(ctx, 18, 10, 0.45);
  rounded(ctx, 0, 0, w, h, 26);
  ctx.fillStyle = INK;
  ctx.fill();
  noShadow(ctx);
  rounded(ctx, 3, 3, w - 6, h - 6, 24);
  ctx.fillStyle = gradient(ctx, 0, h, [[0, "#d9964a"], [0.5, "#b8732f"], [1, "#8f531d"]]);
  ctx.fill();
  rounded(ctx, 12, 12, w - 24, h - 24, 17);
  ctx.fillStyle = INK;
  ctx.fill();
  rounded(ctx, 14.5, 14.5, w - 29, h - 29, 15);
  ctx.fillStyle = gradient(ctx, 14, h - 14, [[0, "#fff8e6"], [1, "#f6dfae"]]);
  ctx.fill();
  for (const [px, py] of [[7.5, 7.5], [w - 7.5, 7.5], [7.5, h - 7.5], [w - 7.5, h - 7.5]]) {
    ctx.beginPath();
    ctx.arc(px, py, 3, 0, Math.PI * 2);
    ctx.fillStyle = "#ffe2a0";
    ctx.fill();
  }
  ctx.restore();
}

// Papan nama gaya rambu jalan: hijau dengan garis putih.
export function roadSign(ctx, x, y, w, h, text, size) {
  ctx.save();
  dropShadow(ctx, 7, 4);
  rounded(ctx, x, y, w, h, h * 0.28);
  ctx.fillStyle = INK;
  ctx.fill();
  noShadow(ctx);
  rounded(ctx, x + 2.5, y + 2.5, w - 5, h - 5, h * 0.24);
  ctx.fillStyle = gradient(ctx, y, y + h, [[0, "#2fa56b"], [1, "#146b45"]]);
  ctx.fill();
  rounded(ctx, x + 6, y + 6, w - 12, h - 12, h * 0.17);
  ctx.strokeStyle = "rgba(255,255,255,.85)";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  label(ctx, text, x + w / 2, y + h / 2, size, { line: size * 0.16, ink: "#0b3b26", maxWidth: w - 24, drop: false });
  ctx.restore();
}

// Pita judul dengan ekor di kiri-kanan.
export function ribbon(ctx, w, h, text, size, c = PALETTE.red) {
  const tail = h * 0.62;
  ctx.save();
  ctx.lineJoin = "round";
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = INK;
  for (const dir of [1, -1]) {
    const edge = dir > 0 ? 0 : w;
    ctx.beginPath();
    ctx.moveTo(edge, h * 0.24);
    ctx.lineTo(edge + dir * tail * 1.7, h * 0.24);
    ctx.lineTo(edge + dir * tail * 1.7, h);
    ctx.lineTo(edge, h);
    ctx.lineTo(edge + dir * tail * 0.6, h * 0.62);
    ctx.closePath();
    ctx.fillStyle = c.edge;
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
  chunky(ctx, tail, 0, w - tail * 2, h * 0.84, c, { r: h * 0.18, depth: h * 0.08 });
  label(ctx, text, w / 2, h * 0.39, size, { ink: c.ink, maxWidth: w - tail * 2 - 16 });
}

export function star(ctx, cx, cy, r, on) {
  ctx.save();
  ctx.lineJoin = "round";
  const path = (rr) => {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      const d = i % 2 ? rr * 0.52 : rr;
      ctx[i ? "lineTo" : "moveTo"](cx + Math.cos(a) * d, cy + Math.sin(a) * d);
    }
    ctx.closePath();
  };
  path(r);
  ctx.lineWidth = r * 0.24;
  ctx.strokeStyle = on ? "#8a4a05" : "#8d816a";
  ctx.stroke();
  ctx.fillStyle = gradient(ctx, cy - r, cy + r, on ? [[0, "#fff27a"], [0.55, "#ffc21c"], [1, "#f08c00"]] : [[0, "#e6ddc8"], [1, "#c3b79c"]]);
  ctx.fill();
  if (on) {
    path(r * 0.55);
    ctx.fillStyle = "rgba(255,255,255,.28)";
    ctx.fill();
  }
  ctx.restore();
}

// Ikon putih berkontur, digambar pada kotak satuan -1..1.
const ICONS = {
  pause: (p) => {
    p.roundRect(-0.68, -0.75, 0.46, 1.5, 0.16);
    p.roundRect(0.22, -0.75, 0.46, 1.5, 0.16);
  },
  play: (p) => {
    p.moveTo(-0.5, -0.78);
    p.lineTo(0.82, 0);
    p.lineTo(-0.5, 0.78);
    p.closePath();
  },
  prev: (p) => polygon(p, [[0.35, -0.85], [-0.55, 0], [0.35, 0.85], [0.68, 0.52], [0.13, 0], [0.68, -0.52]]),
  next: (p) => polygon(p, [[-0.35, -0.85], [0.55, 0], [-0.35, 0.85], [-0.68, 0.52], [-0.13, 0], [-0.68, -0.52]]),
  grid: (p) => {
    for (const x of [-0.8, 0.12]) for (const y of [-0.8, 0.12]) p.roundRect(x, y, 0.68, 0.68, 0.14);
  },
  home: (p) => polygon(p, [[0, -0.9], [0.95, -0.05], [0.66, -0.05], [0.66, 0.8], [0.18, 0.8], [0.18, 0.24], [-0.18, 0.24], [-0.18, 0.8], [-0.66, 0.8], [-0.66, -0.05], [-0.95, -0.05]]),
  angkot: (p) => {
    polygon(p, [[-0.95, -0.55], [0.35, -0.55], [0.95, 0.02], [0.95, 0.45], [-0.95, 0.45]]);
    for (const x of [-0.52, 0.52]) {
      p.moveTo(x + 0.27, 0.48);
      p.arc(x, 0.48, 0.27, 0, Math.PI * 2);
    }
  },
  person: (p) => {
    p.arc(0, -0.45, 0.4, 0, Math.PI * 2);
    p.moveTo(-0.72, 0.85);
    p.bezierCurveTo(-0.72, -0.2, 0.72, -0.2, 0.72, 0.85);
    p.closePath();
  },
  sound: (p) => polygon(p, [[-0.85, -0.3], [-0.45, -0.3], [0.1, -0.8], [0.1, 0.8], [-0.45, 0.3], [-0.85, 0.3]]),
  lock: (p) => p.roundRect(-0.65, -0.15, 1.3, 1.0, 0.2),
};

function polygon(p, pts) {
  pts.forEach(([x, y], i) => p[i ? "lineTo" : "moveTo"](x, y));
  p.closePath();
}

export function icon(ctx, name, cx, cy, size, { color = "#fff", ink = INK } = {}) {
  const s = size / 2;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.scale(s, s);
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  const p = new Path2D();
  ICONS[name.replace("-off", "")](p);
  ctx.strokeStyle = ink;
  ctx.lineWidth = 0.34;
  ctx.stroke(p);
  ctx.fillStyle = color;
  ctx.fill(p);
  if (name.startsWith("sound")) {
    const extra = new Path2D();
    if (name === "sound") {
      extra.arc(0.18, 0, 0.45, -0.9, 0.9);
      extra.moveTo(0.18 + Math.cos(-0.9) * 0.82, Math.sin(-0.9) * 0.82);
      extra.arc(0.18, 0, 0.82, -0.9, 0.9);
    } else {
      polygon(extra, [[0.4, -0.35], [0.95, 0.35]]);
      polygon(extra, [[0.95, -0.35], [0.4, 0.35]]);
    }
    for (const [c, lw] of [[ink, 0.42], [color, 0.18]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.stroke(extra);
    }
  }
  if (name === "lock") {
    for (const [c, lw] of [[ink, 0.5], [color, 0.22]]) {
      ctx.strokeStyle = c;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.arc(0, -0.25, 0.4, Math.PI, 0);
      ctx.stroke();
    }
  }
  ctx.restore();
}

export function logo(ctx, w, h) {
  const size = h * 0.6;
  ctx.save();
  ctx.font = `800 ${size}px ${FONT}`;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.lineJoin = "round";
  const x = w / 2;
  const y = h * 0.36;
  const layers = [[size * 0.3, INK, size * 0.11], [size * 0.3, "#b02a1e", size * 0.05], [size * 0.19, "#fff4d6", 0]];
  for (const [lw, color, dy] of layers) {
    ctx.lineWidth = lw;
    ctx.strokeStyle = color;
    ctx.strokeText("NGETEM", x, y + dy, w - lw);
  }
  ctx.fillStyle = gradient(ctx, y - size * 0.4, y + size * 0.35, [[0, "#fff59a"], [0.55, "#ffc62e"], [1, "#f58a0b"]]);
  ctx.fillText("NGETEM", x, y, w - size * 0.3);
  ctx.restore();
  ctx.save();
  ctx.translate(w / 2, h * 0.83);
  ctx.rotate(-0.035);
  const rw = w * 0.74;
  const rh = h * 0.3;
  ctx.translate(-rw / 2, -rh / 2);
  ribbon(ctx, rw, rh, "PUZZLE ANGKOT", rh * 0.46);
  ctx.restore();
}

export function sunburst(ctx, w, h) {
  const cx = w / 2;
  const cy = h / 2;
  const r = w / 2;
  const fade = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, r);
  fade.addColorStop(0, "rgba(255,236,150,.75)");
  fade.addColorStop(1, "rgba(255,236,150,0)");
  ctx.fillStyle = fade;
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.arc(cx, cy, r, a, a + Math.PI / 16);
    ctx.closePath();
    ctx.fill();
  }
}
