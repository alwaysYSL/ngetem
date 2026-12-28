// Model angkot. Badan dibentuk dari deretan penampang (loft) supaya membulat
// seperti mobil mainan: hidung pendek, kaca depan miring, kabin kotak, pintu
// geser kiri terbuka. Kaca dan strip samping menyatu dengan badan. Setiap
// jenis punya ciri khas sendiri, terutama di atap karena kamera melihat dari
// atas.
//
// Ukuran: panjang 1.86, lebar 0.86 (1 unit = 1 kotak parkir).
// Arah depan = -Z, kiri mobil = -X.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/BufferGeometryUtils.js";
import { PartBuilder, meshFromParts, shade, tint } from "./kit.js";
import { ANGKOT_TYPES } from "../game/types.js";
import { textTexture } from "./textures.js";

export const CAR_LENGTH = 1.86;
export const CAR_WIDTH = 0.86;
const L = CAR_LENGTH;
const W = CAR_WIDTH;
const HW = W / 2;
const ROOF = 0.9;
const BELT = 0.55; // tepi bawah kaca samping
const S0 = 0.37; // strip samping: bawah
const S1 = 0.45; // strip samping: atas
const uz = (u) => L / 2 - u; // u: jarak dari bumper belakang ke depan

const C = {
  glass: 0x1c2836,
  tint: 0x08090d,
  interior: 0x23252b,
  seat: 0x8a5632,
  tire: 0x1d1d20,
  black: 0x24262b,
  under: 0x17181b,
  chrome: 0xe3e8ee,
  headlight: 0xfff6d0,
  tail: 0xff2a2a,
  amber: 0xffa21a,
  plate: 0x16171a,
};

// Penampang badan dari belakang ke depan: [u, skala lebar, bawah, atas].
const WS_TOP = L - 0.455; // kaca depan: tepi atas
const WS_BOTTOM = L - 0.25; // kaca depan: tepi bawah
const STATIONS = [
  [0, 0.86, 0.21, ROOF - 0.08],
  [0.03, 0.955, 0.165, ROOF - 0.025],
  [0.09, 1, 0.14, ROOF],
  [0.13, 1, 0.14, ROOF],
  [0.49, 1, 0.14, ROOF],
  [0.55, 1, 0.14, ROOF],
  [0.91, 1, 0.14, ROOF],
  [0.98, 1, 0.14, ROOF],
  [L - 0.54, 1, 0.14, ROOF],
  [L - 0.5, 1, 0.14, ROOF],
  [WS_TOP, 1, 0.14, ROOF - 0.04],
  [WS_BOTTOM, 1, 0.14, 0.61],
  [L - 0.205, 1, 0.14, 0.565],
  [L - 0.09, 1, 0.14, 0.535],
  [L - 0.03, 0.955, 0.165, 0.5],
  [L, 0.86, 0.21, 0.45],
];
const SIDE_WINDOWS = [[0.13, 0.49], [0.55, 0.91], [0.98, L - 0.54], [WS_TOP, WS_BOTTOM]];
const DOOR = [0.55, 0.91]; // lubang pintu geser di sisi kiri
const HALF = 11; // jumlah titik setengah penampang

function ringAt([u, ws, bottom, top]) {
  const w = HW * ws;
  const rb = 0.05;
  const rt = top > 0.8 ? 0.075 : 0.05;
  const belt = Math.min(BELT, top - rt - 0.004);
  const s1 = Math.min(S1, belt - 0.004);
  const s0 = Math.min(S0, s1 - 0.004);
  const ti = 0.045 * Math.max(0, Math.min(1, (top - 0.62) / (ROOF - 0.62))); // kabin menyempit ke atas
  const half = [
    [0, bottom],
    [w - rb, bottom],
    [w - 0.293 * rb, bottom + 0.293 * rb],
    [w, bottom + rb],
    [w, s0],
    [w, s1],
    [w, belt],
    [w - ti, top - rt],
    [w - ti - 0.293 * rt, top - 0.293 * rt],
    [w - ti - rt, top],
    [0, top + 0.014],
  ];
  const z = uz(u);
  const ring = half.map(([x, y]) => [x, y, z]);
  for (let k = HALF - 2; k >= 1; k--) ring.push([-half[k][0], half[k][1], z]);
  return ring;
}

const within = (u, [a, b]) => u > a && u < b;

function addBody(b, st) {
  const rings = STATIONS.map(ringAt);
  const n = rings[0].length;
  const body = { color: st.body };
  const glass = { color: st.glass, mat: "glass" };
  const interior = { color: C.interior, mat: "paint" };
  const lower = { color: st.lower ?? st.body };
  const stripe = { color: st.stripe ?? st.body };
  const roof = { color: st.roof ?? st.body };
  const under = { color: C.under, mat: "paint" };
  b.loft(rings, (i, j) => {
    const seg = j < HALF - 1 ? j : n - 1 - j; // 0 = kolong ... 9 = atap
    const left = j >= HALF - 1;
    const um = (STATIONS[i][0] + STATIONS[i + 1][0]) / 2;
    if (seg === 0) return under;
    if (left && seg >= 3 && seg <= 6 && within(um, DOOR)) return interior;
    if (seg === 9) return within(um, [WS_TOP, WS_BOTTOM]) ? glass : roof;
    if (seg === 6) return SIDE_WINDOWS.some((r) => within(um, r)) ? glass : body;
    if (seg === 4) return stripe;
    if (seg <= 3) return lower;
    return body;
  });
  b.cap(rings[0], [0, 0, 1], st.body);
  b.cap(rings[rings.length - 1], [0, 0, -1], st.body);

  // rusuk atap
  const rib = tint(st.roof ?? st.body, 0.16);
  const ribLen = L - 0.5 - 0.16;
  for (const x of [-0.24, -0.12, 0, 0.12, 0.24]) b.rbox(0.05, 0.022, ribLen, 0.011, rib, [x, ROOF + 0.007, uz(0.08 + ribLen / 2)]);

  // pintu geser kiri: lubang pintu, jok, pijakan, dan daun pintu yang tergeser ke belakang
  const x = -(HW + 0.004);
  b.rbox(0.02, 0.1, 0.3, 0.008, C.seat, [x, 0.4, uz(0.73)], { mat: "paint" });
  b.rbox(0.02, 0.2, 0.05, 0.008, C.seat, [x, 0.52, uz(0.6)], { mat: "paint" });
  b.rbox(0.07, 0.03, 0.36, 0.012, 0x9aa0a8, [-(HW + 0.02), 0.165, uz(0.73)]);
  b.rbox(0.03, 0.64, 0.37, 0.014, st.body, [-(HW + 0.022), 0.51, uz(0.325)]);
  b.rbox(0.02, 0.24, 0.3, 0.008, st.glass, [-(HW + 0.03), 0.69, uz(0.325)], { mat: "glass" });
}

function addWheels(b, { tireR = 0.175, rimR = 0.105, rim = 0xc4c9d1, width = 0.13 }) {
  const side = [0, 0, Math.PI / 2];
  for (const u of [0.37, L - 0.37]) {
    for (const s of [-1, 1]) {
      const x = s * (HW - width / 2 + 0.03);
      b.cyl(0.215, 0.215, 0.012, 12, C.under, [s * (HW + 0.001), tireR, uz(u)], { rot: side, mat: "paint" }); // lengkung spatbor
      b.cyl(tireR, tireR, width, 14, C.tire, [x, tireR, uz(u)], { rot: side, mat: "paint" });
      b.cyl(rimR, rimR, width + 0.012, 10, rim, [x, tireR, uz(u)], { rot: side });
      b.cyl(rimR * 0.4, rimR * 0.4, width + 0.03, 6, shade(rim, 0.55), [x, tireR, uz(u)], { rot: side });
    }
  }
}

function addFrontRear(b, st) {
  const zf = -L / 2;
  const zr = L / 2;
  for (const s of [-1, 1]) {
    b.rbox(0.16, 0.08, 0.03, 0.014, C.headlight, [s * 0.25, 0.365, zf - 0.004], { glow: true });
    b.rbox(0.05, 0.05, 0.03, 0.012, C.amber, [s * 0.345, 0.36, zf + 0.006], { glow: true });
    b.rbox(0.065, 0.2, 0.03, 0.014, C.tail, [s * 0.315, 0.47, zr + 0.002], { glow: true });
    b.rbox(0.065, 0.05, 0.032, 0.012, C.amber, [s * 0.315, 0.335, zr + 0.002], { glow: true });
    // spion
    b.rbox(0.07, 0.025, 0.025, 0.01, C.black, [s * (HW + 0.03), 0.6, uz(L - 0.36)], { mat: "paint" });
    b.rbox(0.035, 0.09, 0.06, 0.014, st.body, [s * (HW + 0.075), 0.63, uz(L - 0.36)]);
  }
  b.rbox(0.3, 0.07, 0.02, 0.01, C.black, [0, 0.365, zf - 0.003], { mat: "paint" }); // gril
  b.rbox(0.09, 0.03, 0.02, 0.008, C.chrome, [0, 0.365, zf - 0.012]); // lambang
  b.rbox(W * 0.94, 0.1, 0.12, 0.04, st.bumper, [0, 0.235, zf + 0.012], );
  b.rbox(W * 0.94, 0.1, 0.12, 0.04, st.bumper, [0, 0.235, zr - 0.012]);
  b.rbox(0.22, 0.065, 0.012, 0.005, C.plate, [0, 0.235, zf - 0.05], { mat: "paint" });
  b.rbox(0.22, 0.065, 0.012, 0.005, C.plate, [0, 0.335, zr + 0.004], { mat: "paint" });
  // kaca belakang + gagang pintu belakang
  b.rbox(0.58, 0.22, 0.02, 0.03, st.glass, [0, 0.69, zr - 0.004], { mat: "glass" });
  b.rbox(0.12, 0.022, 0.02, 0.008, C.chrome, [0, 0.52, zr + 0.002]);
  // wiper
  for (const x of [-0.16, 0.1]) b.box(0.2, 0.01, 0.012, C.black, [x, 0.628, uz(WS_BOTTOM) + 0.022], { rot: [0, 0, x < 0 ? 0.1 : -0.1], mat: "paint" });
}

// Pipa memanjang/melintang untuk rak atap.
function pipe(b, color, from, to, r = 0.014) {
  const dx = to[0] - from[0], dy = to[1] - from[1], dz = to[2] - from[2];
  const len = Math.hypot(dx, dy, dz);
  const rot = Math.abs(dx) > Math.abs(dz) && Math.abs(dx) > Math.abs(dy) ? [0, 0, Math.PI / 2] : Math.abs(dz) > Math.abs(dy) ? [Math.PI / 2, 0, 0] : [0, 0, 0];
  b.cyl(r, r, len, 5, color, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, (from[2] + to[2]) / 2], { rot });
}

function addRoofRack(b, color, y = ROOF + 0.075, u0 = 0.2, u1 = 1.3, halfW = 0.31) {
  for (const s of [-1, 1]) pipe(b, color, [s * halfW, y, uz(u0)], [s * halfW, y, uz(u1)]);
  for (let k = 0; k <= 4; k++) {
    const u = u0 + ((u1 - u0) * k) / 4;
    pipe(b, color, [-halfW, y, uz(u)], [halfW, y, uz(u)]);
  }
  for (const u of [u0, (u0 + u1) / 2, u1]) for (const s of [-1, 1]) pipe(b, color, [s * halfW, ROOF - 0.02, uz(u)], [s * halfW, y, uz(u)]);
}

function addUnderglow(b, color) {
  b.box(W - 0.06, 0.01, L - 0.24, color, [0, 0.03, 0], { glow: true });
}

// Garis tipis di samping, tepat di bawah strip utama (hanya di bagian lurus badan).
function addPinstripe(b, color, y, h = 0.022) {
  for (const s of [-1, 1]) b.box(0.008, h, L - 0.2, color, [s * (HW + 0.002), y, 0]);
}

// ---------- ciri khas tiap jenis ----------

const BUILDERS = {
  biru(b) {
    addPinstripe(b, 0xff8a1e, S0 - 0.02);
    b.rbox(0.3, 0.035, 0.3, 0.015, 0xdfe5eb, [0, ROOF + 0.022, uz(0.55)]); // ventilasi atap
    b.rbox(0.6, 0.17, 0.15, 0.03, 0xf6f6f6, [0, ROOF + 0.1, uz(L - 0.68)]); // kotak papan trayek
  },

  hijau(b) {
    addPinstripe(b, 0xffffff, S0 - 0.02, 0.016);
    addRoofRack(b, 0xd9dee4);
    // "tanduk" krom di depan
    const z = -L / 2 - 0.085;
    for (const s of [-1, 1]) {
      pipe(b, C.chrome, [s * 0.2, 0.17, z], [s * 0.2, 0.47, z], 0.02);
      pipe(b, C.chrome, [s * 0.2, 0.22, z], [s * 0.2, 0.22, z + 0.09], 0.016);
    }
    pipe(b, C.chrome, [-0.3, 0.47, z], [0.3, 0.47, z], 0.02);
    pipe(b, C.chrome, [-0.2, 0.33, z], [0.2, 0.33, z], 0.014);
    for (const s of [-1, 1]) b.rbox(0.07, 0.06, 0.03, 0.014, C.headlight, [s * 0.09, 0.535, z], { glow: true });
  },

  merah(b) {
    // stiker api di samping
    for (const s of [-1, 1]) {
      [[0xffd400, 0.3], [0x111111, 0.52], [0xffffff, 0.74]].forEach(([col, u]) =>
        b.box(0.008, 0.045, 0.42, col, [s * (HW + 0.003), 0.28, uz(u)], { rot: [0.42, 0, 0] }),
      );
      b.rbox(0.03, 0.05, L - 0.84, 0.012, C.black, [s * (HW + 0.004), 0.17, 0], { mat: "paint" }); // side skirt
    }
    // strip balap di atap (terlihat jelas dari atas)
    const len = L - 0.5 - 0.1;
    for (const s of [-1, 1]) {
      b.box(0.1, 0.012, len, 0xffd400, [s * 0.12, ROOF + 0.02, uz(0.06 + len / 2)]);
      b.box(0.035, 0.012, len, 0x16171a, [s * 0.21, ROOF + 0.02, uz(0.06 + len / 2)]);
    }
    // spoiler besar
    b.rbox(0.96, 0.035, 0.26, 0.016, 0x15161a, [0, ROOF + 0.2, uz(0.1)]);
    for (const s of [-1, 1]) {
      b.rbox(0.04, 0.2, 0.08, 0.014, 0x15161a, [s * 0.3, ROOF + 0.1, uz(0.12)]);
      b.rbox(0.025, 0.13, 0.3, 0.012, 0xffd400, [s * 0.48, ROOF + 0.2, uz(0.1)]);
    }
    // terompet klakson kembar
    for (const s of [-1, 1]) b.cyl(0.06, 0.024, 0.32, 12, C.chrome, [s * 0.3, ROOF + 0.075, uz(L - 0.72)], { rot: [-Math.PI / 2, 0, 0] });
    // lampu sorot di atap
    b.rbox(0.42, 0.06, 0.07, 0.02, C.black, [0, ROOF + 0.04, uz(L - 0.56)], { mat: "paint" });
    for (let i = 0; i < 4; i++) b.rbox(0.085, 0.05, 0.03, 0.012, 0xffd76a, [-0.15 + i * 0.1, ROOF + 0.04, uz(L - 0.56) - 0.03], { glow: true });
    // lampu kabut + knalpot krom
    for (const s of [-1, 1]) b.rbox(0.07, 0.04, 0.02, 0.01, 0xfff7b0, [s * 0.2, 0.235, -L / 2 - 0.05], { glow: true });
    b.cyl(0.032, 0.032, 0.14, 10, C.chrome, [0.28, 0.15, L / 2 + 0.04], { rot: [Math.PI / 2, 0, 0] });
    addUnderglow(b, 0x29e6ff);
  },

  kuning(b) {
    const m = { mat: "paint" };
    addRoofRack(b, 0x2a2c31);
    const y = ROOF + 0.09;
    b.rbox(0.27, 0.16, 0.4, 0.035, 0xc8362b, [-0.15, y + 0.08, uz(0.5)], m); // koper merah
    b.rbox(0.08, 0.02, 0.14, 0.01, 0x2a2c31, [-0.15, y + 0.17, uz(0.5)], m);
    b.rbox(0.27, 0.14, 0.3, 0.035, 0xa82b22, [-0.15, y + 0.07, uz(0.9)], m); // koper kedua
    b.rbox(0.25, 0.17, 0.3, 0.06, 0x2c6fc0, [0.16, y + 0.085, uz(0.45)], m); // ransel biru
    b.rbox(0.16, 0.09, 0.05, 0.02, 0x1f4f8f, [0.16, y + 0.07, uz(0.45) + 0.15], m);
    b.rbox(0.28, 0.18, 0.28, 0.012, 0xd0a871, [0.14, y + 0.09, uz(0.84)], { ...m, rot: [0, 0.2, 0] }); // kardus
    b.box(0.285, 0.012, 0.05, 0xa58150, [0.14, y + 0.181, uz(0.84)], { ...m, rot: [0, 0.2, 0] });
    b.rbox(0.42, 0.1, 0.22, 0.045, 0x3f8f5a, [0, y + 0.05, uz(1.18)], m); // tas gulung
    // tangga belakang
    for (const x of [0.2, 0.33]) pipe(b, 0x2a2c31, [x, 0.3, L / 2 + 0.035], [x, ROOF + 0.02, L / 2 + 0.035], 0.012);
    for (const yy of [0.38, 0.52, 0.66, 0.8]) pipe(b, 0x2a2c31, [0.2, yy, L / 2 + 0.035], [0.33, yy, L / 2 + 0.035], 0.01);
  },

  oranye(b) {
    const m = { mat: "paint" };
    addPinstripe(b, 0xfff1c9, S0 - 0.02, 0.016);
    addRoofRack(b, 0x6b4520, ROOF + 0.06);
    const y = ROOF + 0.07;
    // karung beras
    b.blob(0.16, 0xe2d2a6, [-0.16, y + 0.09, uz(0.42)], { ...m, scale: [1.2, 0.62, 1.55] });
    b.blob(0.15, 0xd4c08e, [0.17, y + 0.09, uz(0.38)], { ...m, scale: [1.15, 0.62, 1.45], rot: [0, 0.35, 0] });
    b.blob(0.14, 0xdcc99a, [0.02, y + 0.2, uz(0.44)], { ...m, scale: [1.2, 0.55, 1.4], rot: [0, -0.3, 0] });
    // peti kayu + kardus
    b.rbox(0.3, 0.17, 0.26, 0.012, 0xc9a06a, [-0.15, y + 0.085, uz(0.82)], m);
    b.box(0.305, 0.03, 0.265, 0xa67f4c, [-0.15, y + 0.12, uz(0.82)], m);
    // keranjang sayur
    b.cyl(0.16, 0.12, 0.15, 10, 0x9a6632, [0.16, y + 0.075, uz(0.86)], m);
    b.blob(0.1, 0x3fae49, [0.13, y + 0.16, uz(0.84)], m);
    b.blob(0.08, 0x74c94e, [0.21, y + 0.15, uz(0.91)], m);
    b.blob(0.05, 0xe53935, [0.2, y + 0.18, uz(0.8)], m);
    // pisang setandan + semangka
    for (let i = 0; i < 4; i++) b.rbox(0.05, 0.045, 0.22, 0.02, 0xffd83a, [-0.22 + i * 0.05, y + 0.03 + (i % 2) * 0.02, uz(1.16)], { ...m, rot: [0, 0.25 - i * 0.12, 0.2] });
    b.blob(0.1, 0x2f8a3c, [0.15, y + 0.09, uz(1.17)], { ...m, scale: [1, 0.9, 1.25] });
    // tali pengikat
    for (const u of [0.34, 0.5]) b.box(0.66, 0.012, 0.02, 0x4a2f16, [0, y + 0.262, uz(u)], m);
    // penahan lumpur
    for (const u of [0.37, L - 0.37]) for (const s of [-1, 1]) b.box(0.12, 0.13, 0.015, C.black, [s * (HW - 0.03), 0.1, uz(u) + 0.21], m);
  },

  ungu(b) {
    addPinstripe(b, 0xff3bd4, S0 - 0.02, 0.016);
    // sound system di atap
    b.rbox(0.62, 0.17, 0.5, 0.03, 0x1b1c20, [0, ROOF + 0.095, uz(0.62)], { mat: "paint" });
    b.box(0.66, 0.015, 0.54, 0xff3bd4, [0, ROOF + 0.02, uz(0.62)], { glow: true });
    for (const s of [-1, 1]) {
      b.cyl(0.125, 0.125, 0.02, 16, 0x8d929b, [s * 0.15, ROOF + 0.185, uz(0.62)]);
      b.cyl(0.095, 0.095, 0.024, 16, 0x2b2d33, [s * 0.15, ROOF + 0.186, uz(0.62)], { mat: "paint" });
      b.ball(0.045, 0x9aa0a8, [s * 0.15, ROOF + 0.185, uz(0.62)], { scale: [1, 0.5, 1] });
      b.box(0.01, 0.024, L - 0.3, 0xff3bd4, [s * (HW + 0.004), 0.19, 0], { glow: true });
    }
    pipe(b, 0x111111, [0.3, ROOF, uz(1.2)], [0.3, ROOF + 0.34, uz(1.2)], 0.007); // antena
    b.box(W - 0.2, 0.025, 0.02, 0x3be7ff, [0, ROOF - 0.035, uz(WS_TOP) - 0.012], { glow: true }); // lampu neon kaca depan
    addUnderglow(b, 0xff3bd4);
  },
};

const STYLE = {
  biru: { stripe: 0xffffff, bumper: C.chrome, rim: 0xd3d8df },
  hijau: { stripe: 0xffd23f, bumper: 0x2a2c31, rim: 0xc4c9d1 },
  merah: { stripe: 0xffd400, bumper: C.chrome, rim: 0xf0f3f6, wheels: { tireR: 0.19, rimR: 0.135, width: 0.14 } },
  kuning: { stripe: 0xffffff, lower: 0x1f8a4c, bumper: 0x2a2c31, rim: 0xe8e8e8 },
  oranye: { stripe: 0x7a4a22, bumper: 0x2a2c31, rim: 0xc4c9d1 },
  ungu: { stripe: 0xd9c8ff, bumper: 0x1c1d21, rim: 0x34363c, glass: C.tint },
};

// Tinggi panah arah di atas atap, tepat di atas barang bawaan tiap jenis.
const ARROW_Y = { biru: 0.22, hijau: 0.13, merah: 0.16, kuning: 0.36, oranye: 0.36, ungu: 0.25 };

const cache = new Map();

function buildParts(typeIndex) {
  if (cache.has(typeIndex)) return cache.get(typeIndex);
  const t = ANGKOT_TYPES[typeIndex];
  const st = { body: t.body, glass: C.glass, ...STYLE[t.id] };
  const b = new PartBuilder("gloss");
  addBody(b, st);
  addWheels(b, { rim: st.rim, ...(st.wheels ?? {}) });
  addFrontRear(b, st);
  BUILDERS[t.id](b, t);
  const parts = b.build({ car: true });
  cache.set(typeIndex, parts);
  return parts;
}

// Tulisan trayek Si Biru (depan, belakang, atas) digabung jadi satu mesh.
let sign = null;
function signMesh(code) {
  if (!sign) {
    const z = uz(L - 0.68);
    const front = new THREE.PlaneGeometry(0.5, 0.11).rotateY(Math.PI).translate(0, ROOF + 0.1, z - 0.077);
    const back = new THREE.PlaneGeometry(0.5, 0.11).translate(0, ROOF + 0.1, z + 0.077);
    const top = new THREE.PlaneGeometry(0.5, 0.1).rotateX(-Math.PI / 2).translate(0, ROOF + 0.187, z);
    const tex = textTexture(code, { width: 256, height: 64, bg: "#f6f6f6", color: "#1d4fa0", font: '800 50px "Baloo 2", sans-serif' });
    sign = { geometry: mergeGeometries([front, back, top]), material: new THREE.MeshBasicMaterial({ map: tex }) };
  }
  return new THREE.Mesh(sign.geometry, sign.material);
}

// Angkot siap pakai. Struktur: root (posisi/arah) > body (untuk animasi goyang).
export function createAngkot(typeIndex) {
  const t = ANGKOT_TYPES[typeIndex];
  const root = new THREE.Group();
  const body = meshFromParts(buildParts(typeIndex));
  root.add(body);
  if (t.id === "biru") body.add(signMesh(t.code));
  root.userData.body = body;
  root.userData.typeIndex = typeIndex;
  return root;
}

// Panah arah hadap di atas atap (hanya saat angkot masih di parkiran).
// Panah timbul berwarna putih dengan tepi gelap supaya terbaca di semua warna.
const arrowShape = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.34);
  sh.lineTo(-0.29, 0.04);
  sh.lineTo(-0.125, 0.04);
  sh.lineTo(-0.125, -0.3);
  sh.lineTo(0.125, -0.3);
  sh.lineTo(0.125, 0.04);
  sh.lineTo(0.29, 0.04);
  sh.closePath();
  return sh;
})();
// Tepi gelap dan badan panah digabung; terang-gelapnya dipanggang ke warna
// vertex, jadi tiap panah hanya satu draw call tanpa hitungan cahaya.
const arrowGeo = (() => {
  const paint = (geo, colorOf) => {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.deleteAttribute("uv");
    const n = g.attributes.normal;
    const colors = new Float32Array(n.count * 3);
    const c = new THREE.Color();
    for (let i = 0; i < n.count; i++) c.set(colorOf(n.getY(i))).toArray(colors, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    return g;
  };
  const head = new THREE.ExtrudeGeometry(arrowShape, { depth: 0.035, bevelEnabled: true, bevelThickness: 0.018, bevelSize: 0.018, bevelSegments: 1 });
  head.rotateX(-Math.PI / 2); // berbaring menghadap atas, ujung panah ke -Z (depan)
  const edge = new THREE.ShapeGeometry(arrowShape);
  edge.rotateX(-Math.PI / 2);
  edge.scale(1.24, 1, 1.18);
  edge.translate(0, -0.015, 0.01);
  return mergeGeometries([paint(head, (ny) => (ny > 0.9 ? 0xffffff : 0xc9d2dd)), paint(edge, () => 0x22384c)]);
})();
const arrowMat = new THREE.MeshBasicMaterial({ vertexColors: true });
export function createDirectionArrow(typeIndex = 0) {
  const a = new THREE.Mesh(arrowGeo, arrowMat);
  a.position.set(0, ROOF + ARROW_Y[ANGKOT_TYPES[typeIndex].id], -0.06);
  return a;
}

// Proxy tak terlihat yang lebih besar dari angkot, supaya mudah diketuk di HP.
const hitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
export function createHitProxy(lengthCells) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.1, lengthCells - 0.02), hitMaterial);
  m.position.y = 0.5;
  m.visible = false; // raycaster tetap mengenainya, tanpa draw call
  return m;
}
