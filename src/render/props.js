// Benda-benda pengisi lingkungan terminal. Setiap fungsi menambahkan potongan
// ke PartBuilder pada posisi (x, y, z) dengan putaran rot (sumbu Y).
// Kalau rot = 0, sisi depan benda menghadap +Z (ke arah kamera).
import { shade, tint } from "./kit.js";

const METAL = 0x6f767e;
const DARK = 0x2a2c31;
const GREENS = [0x4fa847, 0x5fb955, 0x3f9440, 0x74c365];

export function tree(b, x, y, z, s, rng, planter = true) {
  b.at(x, y, z, rng.next() * 6.28, () => {
    if (planter) {
      b.box(0.74, 0.02, 0.74, 0x6b4a32, [0, 0.012, 0]);
      for (const [dx, dz, w, d] of [[0, 0.39, 0.86, 0.08], [0, -0.39, 0.86, 0.08], [0.39, 0, 0.08, 0.7], [-0.39, 0, 0.08, 0.7]]) b.rbox(w, 0.07, d, 0.02, 0xd9d3c6, [dx, 0.03, dz]);
    }
    b.cyl(0.06 * s, 0.1 * s, 0.9 * s, 8, 0x8a5f3c, [0, 0.45 * s, 0]);
    b.cyl(0.035 * s, 0.05 * s, 0.4 * s, 6, 0x8a5f3c, [0.12 * s, 0.85 * s, 0], { rot: [0, 0, -0.7] });
    const g = rng.int(0, 3);
    b.blob(0.47 * s, GREENS[g], [0, 1.2 * s, 0]);
    const n = 5;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + rng.next() * 0.5;
      const r = (0.3 + rng.next() * 0.1) * s;
      b.blob((0.29 + rng.next() * 0.08) * s, GREENS[(g + 1 + (i % 3)) % 4], [Math.cos(a) * r, (1.05 + rng.next() * 0.28) * s, Math.sin(a) * r]);
    }
    b.blob(0.3 * s, tint(GREENS[g], 0.18), [0.05 * s, 1.52 * s, -0.04 * s]);
  });
}

export function palm(b, x, y, z, s, rng) {
  b.at(x, y, z, rng.next() * 6.28, () => {
    const segs = 6;
    const h = 0.36 * s;
    let px = 0;
    for (let k = 0; k < segs; k++) {
      px = 0.012 * k * k * s;
      const r = (0.085 - k * 0.006) * s;
      b.cyl(r * 0.9, r, h, 8, k % 2 ? 0xa3835c : 0x92734f, [px, h * (k + 0.5), 0]);
    }
    const top = h * segs;
    b.ball(0.1 * s, 0x7a9a3c, [px, top, 0], { ws: 8, hs: 6 });
    for (let c = 0; c < 3; c++) b.ball(0.055 * s, 0x6b4a2a, [px + Math.cos(c * 2.1) * 0.09 * s, top - 0.06 * s, Math.sin(c * 2.1) * 0.09 * s], { ws: 6, hs: 5 });
    const fronds = 8;
    for (let i = 0; i < fronds; i++) {
      const col = i % 2 ? 0x4fae4a : 0x3e9a45;
      const droop = (i % 2) * 0.18;
      b.at(px, top + 0.02 * s, 0, (i / fronds) * Math.PI * 2 + rng.next() * 0.3, () => {
        b.rbox(0.2 * s, 0.03, 0.46 * s, 0.014, col, [0, 0.07 * s, 0.24 * s], { rot: [-0.28 + droop, 0, 0] });
        b.rbox(0.17 * s, 0.03, 0.42 * s, 0.014, col, [0, (0.08 - droop * 0.3) * s, 0.62 * s], { rot: [0.3 + droop, 0, 0] });
        b.rbox(0.1 * s, 0.03, 0.36 * s, 0.014, tint(col, 0.12), [0, (-0.08 - droop * 0.6) * s, 0.93 * s], { rot: [0.8 + droop, 0, 0] });
      });
    }
  });
}

export function bush(b, x, y, z, s, rng, flowers) {
  const g = rng.int(0, 3);
  b.blob(0.3 * s, GREENS[g], [x, y + 0.2 * s, z], { scale: [1.2, 0.8, 1] });
  b.blob(0.22 * s, GREENS[(g + 1) % 4], [x + 0.28 * s, y + 0.16 * s, z + 0.08 * s]);
  b.blob(0.2 * s, GREENS[(g + 2) % 4], [x - 0.27 * s, y + 0.15 * s, z + 0.1 * s]);
  if (!flowers) return;
  const cols = [0xff7aa8, 0xffd84a, 0xffffff, 0xff8a4a];
  const col = cols[rng.int(0, 3)];
  for (let i = 0; i < 6; i++) {
    const a = rng.next() * 6.28;
    const r = rng.next() * 0.3 * s;
    b.blob(0.05 * s, col, [x + Math.cos(a) * r, y + (0.36 + rng.next() * 0.06) * s, z + Math.sin(a) * r * 0.8 + 0.08 * s], { detail: 0 });
  }
}

export function pot(b, x, y, z) {
  b.cyl(0.17, 0.12, 0.24, 12, 0xc8703f, [x, y + 0.12, z]);
  b.cyl(0.185, 0.185, 0.04, 12, 0xd98452, [x, y + 0.24, z]);
  for (let i = 0; i < 7; i++) {
    const a = (i / 7) * Math.PI * 2;
    b.blob(0.1, i % 2 ? 0x4fae4a : 0x3e9a45, [x + Math.cos(a) * 0.12, y + 0.42, z + Math.sin(a) * 0.12], { scale: [0.55, 1.5, 0.55], rot: [Math.sin(a) * 0.6, 0, -Math.cos(a) * 0.6], detail: 0 });
  }
  b.blob(0.09, 0x74c365, [x, y + 0.5, z], { scale: [0.6, 1.6, 0.6], detail: 0 });
}

// Lampu jalan; lengan mengarah ke +X saat rot = 0.
export function lamp(b, x, y, z, rot = 0) {
  b.at(x, y, z, rot, () => {
    b.cyl(0.07, 0.085, 0.16, 10, DARK, [0, 0.08, 0]);
    b.cyl(0.032, 0.045, 2.0, 8, METAL, [0, 1.0, 0]);
    b.cyl(0.028, 0.028, 0.5, 8, METAL, [0.2, 2.08, 0], { rot: [0, 0, -1.15] });
    b.rbox(0.36, 0.07, 0.16, 0.03, METAL, [0.56, 2.19, 0]);
    b.box(0.26, 0.02, 0.1, 0xfff3c4, [0.57, 2.15, 0], { glow: true });
  });
}

// Skuter; depan = -Z saat rot = 0.
export function motor(b, x, y, z, rot, color) {
  b.at(x, y, z, rot, () => {
    const side = [0, 0, Math.PI / 2];
    for (const wz of [-0.31, 0.3]) {
      b.cyl(0.115, 0.115, 0.07, 12, 0x1d1d20, [0, 0.115, wz], { rot: side });
      b.cyl(0.055, 0.055, 0.075, 8, 0xb9bec6, [0, 0.115, wz], { rot: side });
    }
    b.rbox(0.17, 0.2, 0.44, 0.06, color, [0, 0.3, 0.17]); // bodi belakang
    b.rbox(0.16, 0.06, 0.28, 0.025, DARK, [0, 0.16, -0.1]); // pijakan
    b.rbox(0.19, 0.36, 0.09, 0.04, color, [0, 0.33, -0.26], { rot: [-0.25, 0, 0] }); // tameng depan
    b.rbox(0.16, 0.06, 0.34, 0.028, 0x1b1b1e, [0, 0.43, 0.16]); // jok
    b.cyl(0.02, 0.02, 0.24, 6, METAL, [0, 0.52, -0.22], { rot: [-0.25, 0, 0] });
    b.cyl(0.017, 0.017, 0.4, 6, DARK, [0, 0.63, -0.2], { rot: side }); // stang
    b.rbox(0.1, 0.08, 0.05, 0.02, 0xfff3c4, [0, 0.52, -0.31], { glow: true });
    b.rbox(0.08, 0.04, 0.03, 0.012, 0xff3a3a, [0, 0.36, 0.4], { glow: true });
    b.rbox(0.2, 0.02, 0.2, 0.008, color, [0, 0.24, -0.31]); // spatbor depan
  });
}

// Gerobak pedagang dengan tenda bergaris.
export function cart(b, x, y, z, rot, { body, awning, small = false }) {
  const w = small ? 0.9 : 1.2;
  b.at(x, y, z, rot, () => {
    const side = [0, 0, Math.PI / 2];
    for (const s of [-1, 1]) {
      b.cyl(0.2, 0.2, 0.04, 12, DARK, [s * (w / 2 - 0.12), 0.2, 0.33], { rot: [Math.PI / 2, 0, 0] });
      b.cyl(0.15, 0.15, 0.045, 10, 0xb9bec6, [s * (w / 2 - 0.12), 0.2, 0.33], { rot: [Math.PI / 2, 0, 0] });
      b.cyl(0.02, 0.02, 0.36, 6, METAL, [s * (w / 2 + 0.1), 0.5, -0.1], { rot: side }); // pegangan
    }
    b.rbox(w, 0.42, 0.62, 0.03, body, [0, 0.5, 0]);
    b.rbox(w + 0.06, 0.05, 0.68, 0.02, tint(body, 0.35), [0, 0.73, 0]);
    b.box(w - 0.12, 0.2, 0.012, tint(body, 0.55), [0, 0.5, 0.312]); // papan depan
    // etalase kaca + dagangan
    b.rbox(w * 0.52, 0.3, 0.46, 0.02, 0xdff1f5, [-w * 0.2, 0.9, 0]);
    b.rbox(w * 0.52 + 0.03, 0.03, 0.49, 0.012, tint(body, 0.2), [-w * 0.2, 1.06, 0]);
    const goods = [0xf2a93b, 0xe8643c, 0xf7e08a, 0x9ad06a, 0xf2a93b, 0xd9774a];
    goods.forEach((c, i) => b.rbox(0.11, 0.09, 0.03, 0.012, c, [-w * 0.2 - w * 0.19 + (i % 3) * w * 0.19, 0.82 + Math.floor(i / 3) * 0.13, 0.235]));
    // panci + botol
    b.cyl(0.13, 0.11, 0.16, 12, 0xc9ced6, [w * 0.27, 0.83, -0.05]);
    b.cyl(0.135, 0.135, 0.02, 12, 0x9aa0a8, [w * 0.27, 0.92, -0.05]);
    for (let i = 0; i < 3; i++) b.cyl(0.03, 0.03, 0.14, 8, [0xe8433c, 0x3d8f4a, 0xf2b632][i], [w * 0.14 + i * 0.075, 0.82, 0.22]);
    // tiang + tenda bergaris
    for (const s of [-1, 1]) for (const dz of [-0.3, 0.3]) b.cyl(0.018, 0.018, 0.86, 6, 0xf1f1ee, [s * (w / 2 - 0.03), 1.16, dz]);
    const n = small ? 6 : 8;
    const sw = (w + 0.24) / n;
    for (let i = 0; i < n; i++) {
      const cx = -(w + 0.24) / 2 + (i + 0.5) * sw;
      const col = awning[i % 2];
      b.box(sw, 0.03, 0.56, col, [cx, 1.66, -0.2], { rot: [0.32, 0, 0] });
      b.box(sw, 0.03, 0.56, col, [cx, 1.66, 0.3], { rot: [-0.32, 0, 0] });
      b.rbox(sw, 0.1, 0.03, 0.012, col, [cx, 1.53, 0.57]);
    }
  });
}

export function bench(b, x, y, z, rot, wood) {
  b.at(x, y, z, rot, () => {
    for (const s of [-1, 1]) {
      b.rbox(0.05, 0.3, 0.34, 0.015, DARK, [s * 0.42, 0.15, 0]);
      b.rbox(0.05, 0.36, 0.05, 0.015, DARK, [s * 0.42, 0.46, -0.17], { rot: [-0.15, 0, 0] });
    }
    for (let i = 0; i < 3; i++) b.rbox(1.02, 0.035, 0.1, 0.014, i % 2 ? shade(wood, 0.92) : wood, [0, 0.32, -0.11 + i * 0.115]);
    for (let i = 0; i < 2; i++) b.rbox(1.02, 0.1, 0.035, 0.014, i ? shade(wood, 0.92) : wood, [0, 0.46 + i * 0.13, -0.19 - i * 0.02], { rot: [-0.15, 0, 0] });
  });
}

export function vending(b, x, y, z, rot, color) {
  b.at(x, y, z, rot, () => {
    b.rbox(0.56, 1.05, 0.44, 0.04, color, [0, 0.525, 0]);
    b.rbox(0.36, 0.6, 0.03, 0.02, 0xe9f4f7, [-0.06, 0.66, 0.215]);
    const cans = [0xf2b632, 0x3d8f4a, 0xe8433c, 0x3a7fd6, 0xf08a3c, 0xffffff];
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) b.cyl(0.035, 0.035, 0.09, 5, cans[(r * 2 + c) % 6], [-0.16 + c * 0.1, 0.44 + r * 0.14, 0.235]);
    b.rbox(0.1, 0.3, 0.03, 0.012, shade(color, 0.7), [0.2, 0.7, 0.215]);
    b.rbox(0.36, 0.12, 0.03, 0.012, 0x1f2126, [-0.06, 0.2, 0.215]);
    b.box(0.5, 0.06, 0.02, 0xfff5d0, [0, 0.99, 0.222], { glow: true });
  });
}

export function bin(b, x, y, z) {
  b.cyl(0.14, 0.11, 0.38, 12, 0x3d8f5a, [x, y + 0.19, z]);
  b.cyl(0.155, 0.155, 0.04, 12, 0x2f6f47, [x, y + 0.39, z]);
  b.cyl(0.12, 0.1, 0.36, 12, 0xe8a52a, [x + 0.3, y + 0.18, z]);
  b.cyl(0.135, 0.135, 0.04, 12, 0xc98a1c, [x + 0.3, y + 0.37, z]);
}

export function ticketBooth(b, x, y, z) {
  b.at(x, y, z, 0, () => {
    b.rbox(1.15, 0.5, 0.5, 0.04, 0xece3cf, [0, 0.25, 0]);
    b.rbox(1.22, 0.05, 0.58, 0.02, 0x2f9a8c, [0, 0.52, 0]);
    b.rbox(1.0, 0.42, 0.03, 0.015, 0x4a9aa2, [0, 0.78, -0.2], { mat: "glass" });
    for (const s of [-1, 1]) b.cyl(0.02, 0.02, 0.56, 6, 0xf1f1ee, [s * 0.55, 0.8, -0.2]);
    b.rbox(1.22, 0.14, 0.12, 0.03, 0xe2894a, [0, 1.12, -0.2]);
    b.rbox(0.2, 0.14, 0.16, 0.02, 0x2a2c31, [0.3, 0.62, 0.05]); // mesin tiket
    b.box(0.14, 0.08, 0.01, 0x8fe3ff, [0.3, 0.63, 0.135], { glow: true });
  });
}

export function stanchion(b, x, y, z) {
  b.cyl(0.07, 0.08, 0.03, 10, METAL, [x, y + 0.015, z]);
  b.cyl(0.016, 0.016, 0.42, 6, 0xc9ced6, [x, y + 0.23, z]);
  b.ball(0.03, 0xc9ced6, [x, y + 0.45, z], { ws: 6, hs: 5 });
  b.box(0.5, 0.035, 0.012, 0x2f6fd0, [x + 0.27, y + 0.4, z]);
}

// Papan pengumuman berdiri (jadwal/peta rute).
export function signBoard(b, x, y, z, rot) {
  b.at(x, y, z, rot, () => {
    for (const s of [-1, 1]) b.cyl(0.02, 0.02, 0.8, 6, METAL, [s * 0.2, 0.4, 0]);
    b.rbox(0.52, 0.56, 0.05, 0.02, 0xf4f1e8, [0, 0.62, 0], { rot: [-0.12, 0, 0] });
    b.box(0.44, 0.1, 0.01, 0xe2894a, [0, 0.82, 0.045], { rot: [-0.12, 0, 0] });
    [0x2f6fd0, 0x2f9a5a, 0xe03a3a, 0xf2b632].forEach((c, i) => b.box(0.4 - i * 0.04, 0.035, 0.01, c, [-i * 0.02, 0.7 - i * 0.075, 0.03 - i * 0.009], { rot: [-0.12, 0, 0] }));
  });
}

// Pembatas jalan plastik kuning.
export function barrier(b, x, y, z, rot) {
  b.at(x, y, z, rot, () => {
    b.rbox(0.9, 0.2, 0.3, 0.05, 0xf2b01e, [0, 0.1, 0]);
    b.rbox(0.86, 0.3, 0.16, 0.05, 0xf7c233, [0, 0.33, 0]);
    for (const s of [-1, 0, 1]) b.box(0.12, 0.14, 0.17, 0x2a2c31, [s * 0.28, 0.32, 0]);
  });
}

export function parkingSign(b, x, y, z) {
  b.cyl(0.02, 0.02, 1.2, 6, METAL, [x, y + 0.6, z]);
  b.rbox(0.34, 0.34, 0.04, 0.04, 0x2f6fd0, [x, y + 1.25, z]);
  // huruf P
  b.box(0.045, 0.2, 0.01, 0xffffff, [x - 0.05, y + 1.25, z + 0.022]);
  b.box(0.11, 0.04, 0.01, 0xffffff, [x, y + 1.33, z + 0.022]);
  b.box(0.11, 0.04, 0.01, 0xffffff, [x, y + 1.25, z + 0.022]);
  b.box(0.04, 0.1, 0.01, 0xffffff, [x + 0.045, y + 1.29, z + 0.022]);
}

export function acUnit(b, x, y, z) {
  b.rbox(0.52, 0.36, 0.3, 0.03, 0xe6e9ec, [x, y + 0.2, z]);
  b.cyl(0.13, 0.13, 0.02, 14, 0x555b63, [x - 0.08, y + 0.2, z + 0.155], { rot: [Math.PI / 2, 0, 0] });
  b.cyl(0.04, 0.04, 0.03, 8, 0xc9ced6, [x - 0.08, y + 0.2, z + 0.16], { rot: [Math.PI / 2, 0, 0] });
  b.box(0.12, 0.2, 0.01, 0xb9bec6, [x + 0.17, y + 0.2, z + 0.152]);
}

export function waterTank(b, x, y, z) {
  for (const [dx, dz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) b.cyl(0.02, 0.02, 0.3, 6, METAL, [x + dx, y + 0.15, z + dz]);
  b.cyl(0.3, 0.3, 0.5, 14, 0xf08a3c, [x, y + 0.55, z]);
  b.ball(0.3, 0xf08a3c, [x, y + 0.8, z], { ws: 14, hs: 8, scale: [1, 0.35, 1] });
  b.cyl(0.09, 0.09, 0.05, 10, 0x2a2c31, [x, y + 0.92, z]);
}
