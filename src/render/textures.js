// Tekstur dibuat di canvas saat game dimuat, jadi tidak ada file gambar.
import * as THREE from "three";
import { createRng } from "../game/rng.js";

function finish(canvas, { repeat = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  if (repeat) tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  return tex;
}

function makeCanvas(w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return [canvas, canvas.getContext("2d")];
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

// Tekstur teks (papan trayek, papan nama terminal, papan warung).
export function textTexture(text, { width = 512, height = 128, bg = "#ffffff", color = "#111111", font = "900 72px sans-serif", border = null, radius = 0, shadow = null } = {}) {
  const [canvas, ctx] = makeCanvas(width, height);
  const lw = border ? Math.max(4, height * 0.07) : 0;
  if (radius) {
    roundRect(ctx, lw / 2, lw / 2, width - lw, height - lw, radius);
    ctx.fillStyle = bg;
    ctx.fill();
  } else {
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
  }
  if (border) {
    ctx.strokeStyle = border;
    ctx.lineWidth = lw;
    if (radius) ctx.stroke();
    else ctx.strokeRect(lw / 2, lw / 2, width - lw, height - lw);
  }
  ctx.font = font;
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  if (shadow) {
    ctx.fillStyle = shadow;
    ctx.fillText(text, width / 2, height / 2 + height * 0.07, width * 0.9);
  }
  ctx.fillStyle = color;
  ctx.fillText(text, width / 2, height / 2 + height * 0.03, width * 0.9);
  return finish(canvas);
}

// Bintik acak halus supaya permukaan tidak terlihat polos.
function speckle(ctx, size, rng, count, colors, maxR) {
  for (let i = 0; i < count; i++) {
    ctx.fillStyle = colors[Math.floor(rng.next() * colors.length)];
    const r = 0.4 + rng.next() * maxR;
    const x = rng.next() * size;
    const y = rng.next() * size;
    // gambar juga di seberang tepi supaya tekstur menyambung saat diulang
    for (const ox of [-size, 0, size]) for (const oy of [-size, 0, size]) {
      if (x + ox < -r || x + ox > size + r || y + oy < -r || y + oy > size + r) continue;
      ctx.beginPath();
      ctx.arc(x + ox, y + oy, r, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

let cache = null;

// Tekstur tanah yang dipakai ulang di semua level.
export function groundTextures() {
  if (cache) return cache;
  const S = 512;

  // aspal: abu gelap dengan butiran dan bercak halus
  const [aCanvas, a] = makeCanvas(S, S);
  const rngA = createRng(11);
  a.fillStyle = "#555a63";
  a.fillRect(0, 0, S, S);
  speckle(a, S, rngA, 18, ["rgba(74,78,86,.16)", "rgba(96,101,110,.14)"], 80);
  speckle(a, S, rngA, 5200, ["rgba(125,130,140,.38)", "rgba(52,55,62,.42)", "rgba(150,154,162,.22)"], 1.3);

  // paving: ubin krem dengan sedikit beda warna tiap ubin
  const [pCanvas, p] = makeCanvas(S, S);
  const rngP = createRng(23);
  const N = 4;
  const T = S / N;
  p.fillStyle = "#a89c86";
  p.fillRect(0, 0, S, S);
  for (let i = 0; i < N; i++) {
    for (let j = 0; j < N; j++) {
      const l = 74 + rngP.next() * 6;
      const h = 34 + rngP.next() * 6;
      p.fillStyle = `hsl(${h}, 24%, ${l}%)`;
      roundRect(p, i * T + 3, j * T + 3, T - 6, T - 6, 7);
      p.fill();
      // tepi terang di kiri-atas, gelap di kanan-bawah (kesan timbul)
      p.strokeStyle = "rgba(255,255,255,.35)";
      p.lineWidth = 3;
      p.beginPath();
      p.moveTo(i * T + 6, j * T + T - 9);
      p.lineTo(i * T + 6, j * T + 6);
      p.lineTo(i * T + T - 9, j * T + 6);
      p.stroke();
      p.strokeStyle = "rgba(90,74,50,.2)";
      p.beginPath();
      p.moveTo(i * T + T - 6, j * T + 9);
      p.lineTo(i * T + T - 6, j * T + T - 6);
      p.lineTo(i * T + 9, j * T + T - 6);
      p.stroke();
    }
  }
  speckle(p, S, rngP, 1500, ["rgba(120,104,80,.16)", "rgba(255,255,255,.16)"], 1.4);

  // rumput
  const [gCanvas, g] = makeCanvas(S, S);
  const rngG = createRng(37);
  g.fillStyle = "#6fb24a";
  g.fillRect(0, 0, S, S);
  speckle(g, S, rngG, 60, ["rgba(96,168,62,.55)", "rgba(132,196,84,.45)"], 46);
  speckle(g, S, rngG, 2600, ["rgba(70,140,50,.5)", "rgba(160,214,100,.45)"], 2.2);

  cache = {
    asphalt: finish(aCanvas, { repeat: true }),
    paving: finish(pCanvas, { repeat: true }),
    grass: finish(gCanvas, { repeat: true }),
  };
  return cache;
}

// Bayangan lembut bulat (dipakai di bawah panah arah).
let blobTex = null;
export function softShadowTexture() {
  if (blobTex) return blobTex;
  const [canvas, ctx] = makeCanvas(64, 64);
  const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, "rgba(0,0,0,.55)");
  grad.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);
  blobTex = finish(canvas);
  return blobTex;
}
