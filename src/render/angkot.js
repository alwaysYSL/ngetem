// Model angkot low poly. Badan mengikuti siluet minivan angkot (hidung
// pendek, kaca depan miring, kabin kotak, pintu geser kiri terbuka).
// Setiap jenis punya ciri khas sendiri, terutama di atap karena kamera
// melihat dari atas.
//
// Ukuran: panjang 1.8, lebar 0.84 (1 unit = 1 kotak parkir).
// Arah depan = -Z.
import * as THREE from "three";
import { PartBuilder, meshFromParts } from "./kit.js";
import { ANGKOT_TYPES } from "../game/types.js";
import { textTexture } from "./textures.js";

export const CAR_LENGTH = 1.8;
export const CAR_WIDTH = 0.84;
const L = CAR_LENGTH;
const W = CAR_WIDTH;
const ROOF = 0.86;
const uz = (u) => L / 2 - u; // u: jarak dari bumper belakang ke depan

const C = {
  glass: 0x2b4158,
  tint: 0x0e0f14,
  interior: 0x1d1f24,
  seat: 0x7a4a2a,
  tire: 0x1f1f22,
  black: 0x24262b,
  chrome: 0xd5dbe2,
  headlight: 0xfff4c2,
  tail: 0xff2a2a,
  amber: 0xffa21a,
  plate: 0x16171a,
};

function addBody(b, body) {
  const s = new THREE.Shape();
  s.moveTo(0, 0.16);
  s.lineTo(L, 0.16);
  s.lineTo(L, 0.42);
  s.lineTo(L - 0.2, 0.5);
  s.lineTo(L - 0.44, ROOF);
  s.lineTo(0.03, ROOF);
  s.lineTo(0, ROOF - 0.04);
  s.closePath();
  const geo = new THREE.ExtrudeGeometry(s, { depth: W, bevelEnabled: false });
  geo.translate(-L / 2, 0, -W / 2);
  geo.rotateY(Math.PI / 2);
  b.add(geo, body);
  // talang air di tepi atap
  const trim = new THREE.Color(body).multiplyScalar(0.72).getHex();
  for (const side of [-1, 1]) b.box(0.025, 0.025, L - 0.5, trim, [side * (W / 2 - 0.005), ROOF + 0.005, uz((L - 0.44) / 2 + 0.02)]);
}

function sidePane(b, side, u0, u1, color, v0 = 0.56, v1 = 0.8, out = 0.006) {
  b.box(0.02, v1 - v0, u1 - u0, color, [side * (W / 2 + out), (v0 + v1) / 2, uz((u0 + u1) / 2)]);
}

function addGlass(b, glass, body) {
  // kanan (+X): 3 jendela penumpang + jendela sopir
  for (const [u0, u1] of [[0.1, 0.46], [0.52, 0.88], [0.94, 1.24], [1.28, 1.36]]) sidePane(b, 1, u0, u1, glass);
  // kiri (-X): jendela belakang, pintu geser terbuka, jendela sopir
  sidePane(b, -1, 0.1, 0.32, glass);
  sidePane(b, -1, 1.28, 1.36, glass);
  sidePane(b, -1, 0.78, 1.22, C.interior, 0.2, 0.82, 0.008); // lubang pintu
  b.box(0.015, 0.08, 0.4, C.seat, [-(W / 2 + 0.012), 0.38, uz(1.0)]); // jok terlihat dari pintu
  b.box(0.07, 0.03, 0.42, 0x8d939b, [-(W / 2 + 0.03), 0.17, uz(1.0)]); // pijakan
  // daun pintu geser (bergeser ke belakang, menutupi sisi kiri)
  b.box(0.02, 0.62, 0.44, body, [-(W / 2 + 0.026), 0.5, uz(0.56)]);
  sidePane(b, -1, 0.4, 0.72, glass, 0.57, 0.79, 0.04);

  // kaca depan miring
  const theta = Math.atan2(0.24, 0.36);
  const um = L - 0.32;
  const vm = 0.68;
  b.box(W - 0.12, 0.36, 0.02, glass, [0, vm + Math.sin(theta) * 0.012, uz(um) - Math.cos(theta) * 0.012], { rot: [theta, 0, 0] });
  for (const x of [-0.17, 0.12]) b.box(0.22, 0.012, 0.014, C.black, [x, 0.535, uz(L - 0.215)], { rot: [0, 0, x < 0 ? 0.12 : -0.12] });
  // kaca belakang
  b.box(W - 0.2, 0.22, 0.02, glass, [0, 0.68, L / 2 + 0.006]);
}

function addWheels(b, { tireR = 0.16, rimR = 0.09, rim = 0xb8bcc4, width = 0.12 }) {
  for (const u of [0.34, L - 0.38]) {
    for (const side of [-1, 1]) {
      const x = side * (W / 2 - 0.02);
      b.cyl(tireR, tireR, width, 10, C.tire, [x, tireR, uz(u)], { rot: [0, 0, Math.PI / 2] });
      b.cyl(rimR, rimR, width + 0.01, 8, rim, [x + side * 0.003, tireR, uz(u)], { rot: [0, 0, Math.PI / 2] });
      b.cyl(0.03, 0.03, 0.012, 6, C.black, [x + side * (width / 2 + 0.012), tireR, uz(u)], { rot: [0, 0, Math.PI / 2] });
    }
  }
}

function addFrontRear(b, bumper) {
  const zf = -L / 2;
  const zr = L / 2;
  for (const side of [-1, 1]) {
    b.box(0.15, 0.07, 0.02, C.headlight, [side * 0.27, 0.33, zf - 0.012], { glow: true });
    b.box(0.05, 0.04, 0.02, C.amber, [side * 0.375, 0.33, zf - 0.012], { glow: true });
    b.box(0.06, 0.16, 0.02, C.tail, [side * 0.36, 0.42, zr + 0.012], { glow: true });
    // spion
    b.box(0.08, 0.02, 0.02, C.black, [side * (W / 2 + 0.04), 0.58, uz(L - 0.4)]);
    b.box(0.03, 0.08, 0.06, C.black, [side * (W / 2 + 0.085), 0.62, uz(L - 0.4)]);
  }
  b.box(0.3, 0.07, 0.02, 0x2a2a2a, [0, 0.33, zf - 0.012]); // gril
  b.box(W + 0.04, 0.08, 0.07, bumper, [0, 0.2, zf - 0.025]);
  b.box(W + 0.04, 0.08, 0.07, bumper, [0, 0.2, zr + 0.025]);
  b.box(0.24, 0.06, 0.01, C.plate, [0, 0.2, zf - 0.065]);
  b.box(0.24, 0.06, 0.01, C.plate, [0, 0.27, zr + 0.065]);
}

function addStripes(b, stripes, u0 = 0.02, u1 = L - 0.13) {
  for (const s of stripes) {
    for (const side of [-1, 1]) b.box(0.012, s.h, u1 - u0, s.color, [side * (W / 2 + 0.004), s.y, uz((u0 + u1) / 2)]);
    b.box(W - 0.02, s.h, 0.012, s.color, [0, s.y, L / 2 + 0.004]); // menyambung ke belakang
  }
}

function addRoofRack(b, color, y = 0.95, u0 = 0.25, u1 = 1.35, halfW = 0.33) {
  for (const side of [-1, 1]) b.box(0.03, 0.03, u1 - u0, color, [side * halfW, y, uz((u0 + u1) / 2)]);
  for (const u of [u0, (u0 * 2 + u1) / 3, (u0 + u1 * 2) / 3, u1]) b.box(halfW * 2 + 0.03, 0.03, 0.03, color, [0, y, uz(u)]);
  for (const u of [u0, u1]) for (const side of [-1, 1]) b.box(0.03, y - ROOF, 0.03, color, [side * halfW, (y + ROOF) / 2, uz(u)]);
}

function addUnderglow(b, color) {
  b.box(W - 0.08, 0.01, L - 0.28, color, [0, 0.045, 0], { glow: true });
}

// ---------- ciri khas tiap jenis ----------

const BUILDERS = {
  biru(b, t) {
    addStripes(b, [{ y: 0.47, h: 0.05, color: 0xffffff }, { y: 0.41, h: 0.035, color: 0xff8a1e }]);
    b.box(0.3, 0.04, 0.3, 0xcfd6dd, [0, ROOF + 0.02, uz(0.75)]); // ventilasi atap
    for (const side of [-1, 1]) b.box(0.04, 0.05, 0.04, C.black, [side * 0.2, ROOF + 0.025, uz(L - 0.62)]);
    b.box(0.56, 0.14, 0.13, 0xf4f4f4, [0, ROOF + 0.12, uz(L - 0.62)]); // kotak papan trayek
  },

  hijau(b) {
    addStripes(b, [{ y: 0.45, h: 0.06, color: 0xffd23f }, { y: 0.39, h: 0.02, color: 0xffffff }]);
    addRoofRack(b, 0x3b3f45);
    // "tanduk" krom di depan
    const z = -L / 2 - 0.1;
    for (const side of [-1, 1]) {
      b.box(0.035, 0.26, 0.035, C.chrome, [side * 0.22, 0.3, z]);
      b.box(0.035, 0.035, 0.09, C.chrome, [side * 0.22, 0.22, z + 0.05]);
      b.box(0.035, 0.13, 0.035, C.chrome, [side * 0.27, 0.48, z], { rot: [0, 0, side * -0.5] });
    }
    b.box(0.5, 0.035, 0.035, C.chrome, [0, 0.43, z]);
    b.box(0.07, 0.05, 0.02, C.headlight, [0, 0.43, z - 0.02], { glow: true });
  },

  merah(b) {
    addStripes(b, [{ y: 0.48, h: 0.035, color: 0xffd400 }]);
    // stiker diagonal di samping
    for (const side of [-1, 1]) {
      [[0xffd400, 0.35], [0x111111, 0.62], [0xffffff, 0.89]].forEach(([col, u]) =>
        b.box(0.012, 0.045, 0.5, col, [side * (W / 2 + 0.007), 0.3, uz(u)], { rot: [0.45, 0, 0] }),
      );
      b.box(0.012, 0.05, 0.3, 0x29e6ff, [side * (W / 2 + 0.007), 0.3, uz(1.45)]);
      b.box(0.02, 0.05, L - 0.72, C.black, [side * (W / 2 + 0.006), 0.19, uz(L / 2)]); // side skirt
    }
    // strip balap di atap (terlihat dari atas)
    for (const side of [-1, 1]) {
      b.box(0.08, 0.012, L - 0.5, 0xffd400, [side * 0.11, ROOF + 0.006, uz((L - 0.44) / 2)]);
      b.box(0.03, 0.012, L - 0.5, 0x111111, [side * 0.18, ROOF + 0.006, uz((L - 0.44) / 2)]);
    }
    // spoiler besar
    b.box(0.92, 0.03, 0.24, 0x15161a, [0, ROOF + 0.17, uz(0.14)]);
    for (const side of [-1, 1]) {
      b.box(0.04, 0.16, 0.06, 0x15161a, [side * 0.3, ROOF + 0.08, uz(0.14)]);
      b.box(0.02, 0.12, 0.26, 0x15161a, [side * 0.46, ROOF + 0.16, uz(0.14)]);
    }
    // terompet klakson kembar
    for (const side of [-1, 1]) b.cyl(0.05, 0.022, 0.3, 8, 0xe3e6ea, [side * 0.12, ROOF + 0.07, uz(L - 0.6)], { rot: [-Math.PI / 2, 0, 0] });
    // lampu sorot di atap
    b.box(0.7, 0.05, 0.06, C.black, [0, ROOF + 0.03, uz(L - 0.78)]);
    for (let i = 0; i < 5; i++) b.box(0.09, 0.05, 0.03, 0xffc233, [-0.28 + i * 0.14, ROOF + 0.03, uz(L - 0.78) - 0.035], { glow: true });
    // lampu kabut + knalpot krom
    for (const side of [-1, 1]) b.box(0.07, 0.04, 0.02, 0xfff7b0, [side * 0.2, 0.2, -L / 2 - 0.065], { glow: true });
    b.cyl(0.03, 0.03, 0.14, 8, 0xe3e6ea, [0.3, 0.15, L / 2 + 0.05], { rot: [Math.PI / 2, 0, 0] });
    addUnderglow(b, 0x29e6ff);
  },

  kuning(b) {
    b.box(W + 0.012, 0.25, L + 0.012, 0x1f8a4c, [0, 0.285, 0]); // dua warna: bawah hijau
    addStripes(b, [{ y: 0.425, h: 0.02, color: 0xffffff }]);
    addRoofRack(b, 0x222222);
    b.box(0.3, 0.14, 0.4, 0xc0392b, [-0.15, ROOF + 0.17, uz(0.6)]); // koper
    b.box(0.3, 0.02, 0.06, 0x222222, [-0.15, ROOF + 0.25, uz(0.6)]);
    b.box(0.22, 0.16, 0.2, 0x2c5aa0, [0.18, ROOF + 0.18, uz(0.48)]); // ransel
    b.box(0.16, 0.08, 0.04, 0x1f3f73, [0.18, ROOF + 0.15, uz(0.48) + 0.11]);
    b.box(0.28, 0.18, 0.28, 0xc89f6a, [0.08, ROOF + 0.19, uz(1.02)], { rot: [0, 0.3, 0] }); // kardus
    b.box(0.29, 0.02, 0.05, 0x9c7a4c, [0.08, ROOF + 0.285, uz(1.02)], { rot: [0, 0.3, 0] });
    // tangga belakang
    for (const x of [0.24, 0.37]) b.box(0.025, 0.66, 0.025, 0x222222, [x, 0.53, L / 2 + 0.04]);
    for (const y of [0.3, 0.45, 0.6, 0.75]) b.box(0.15, 0.02, 0.02, 0x222222, [0.305, y, L / 2 + 0.04]);
  },

  oranye(b) {
    addStripes(b, [{ y: 0.45, h: 0.04, color: 0x6b3d1e }, { y: 0.4, h: 0.02, color: 0xfff1c9 }]);
    addRoofRack(b, 0x5a3a1a, 0.92);
    // karung beras
    b.blob(0.16, 0xd8c79a, [-0.17, ROOF + 0.13, uz(0.56)], { scale: [1.25, 0.7, 1.6] });
    b.blob(0.15, 0xcdb886, [0.17, ROOF + 0.13, uz(0.5)], { scale: [1.2, 0.7, 1.5], rot: [0, 0.4, 0] });
    // keranjang sayur
    b.cyl(0.17, 0.13, 0.16, 7, 0x8b5a2b, [0.16, ROOF + 0.14, uz(1.05)]);
    b.blob(0.1, 0x3fae49, [0.12, ROOF + 0.23, uz(1.02)]);
    b.blob(0.08, 0x6cc24a, [0.22, ROOF + 0.22, uz(1.1)]);
    b.blob(0.05, 0xe53935, [0.2, ROOF + 0.25, uz(0.98)]);
    // pisang setandan
    for (let i = 0; i < 4; i++) b.box(0.05, 0.045, 0.24, 0xffd83a, [-0.24 + i * 0.055, ROOF + 0.1 + (i % 2) * 0.02, uz(1.06)], { rot: [0, 0.25 - i * 0.12, 0.2] });
    b.box(0.05, 0.05, 0.06, 0x5b7d2a, [-0.16, ROOF + 0.13, uz(1.06) - 0.14]);
    // tali pengikat
    for (const u of [0.42, 0.66, 1.0]) b.box(0.74, 0.015, 0.02, 0x3a2412, [0, ROOF + 0.215 - (u > 0.9 ? 0.06 : 0), uz(u)]);
    // penahan lumpur
    for (const u of [0.34, L - 0.38]) for (const side of [-1, 1]) b.box(0.12, 0.13, 0.015, C.black, [side * (W / 2 - 0.02), 0.1, uz(u) + 0.21]);
  },

  ungu(b) {
    addStripes(b, [{ y: 0.46, h: 0.02, color: 0xd0d4dc }]);
    // sound system di atap
    b.box(0.62, 0.16, 0.56, 0x141414, [0, ROOF + 0.09, uz(0.7)]);
    b.box(0.64, 0.015, 0.58, 0xff3bd4, [0, ROOF + 0.012, uz(0.7)], { glow: true });
    for (const side of [-1, 1]) {
      b.cyl(0.12, 0.09, 0.03, 10, 0x55585f, [side * 0.15, ROOF + 0.18, uz(0.7)]);
      b.cyl(0.04, 0.04, 0.035, 8, 0x22242a, [side * 0.15, ROOF + 0.185, uz(0.7)]);
      b.cyl(0.05, 0.05, 0.02, 8, 0x55585f, [side * 0.15, ROOF + 0.09, uz(0.7) + 0.29], { rot: [Math.PI / 2, 0, 0] });
      b.box(0.012, 0.022, L - 0.3, 0xff3bd4, [side * (W / 2 + 0.01), 0.2, 0], { glow: true });
    }
    b.box(0.012, 0.32, 0.012, 0x111111, [0.3, ROOF + 0.16, uz(1.3)]); // antena
    b.box(W - 0.14, 0.03, 0.02, 0x3be7ff, [0, 0.83, uz(L - 0.44) - 0.01], { glow: true }); // lampu neon kaca depan
    addUnderglow(b, 0xff3bd4);
  },
};

const STYLE = {
  biru: { bumper: C.chrome, rim: 0xc9ced6 },
  hijau: { bumper: 0x2a2a2a, rim: 0xb8bcc4 },
  merah: { bumper: C.chrome, rim: 0xeceff3, wheels: { tireR: 0.18, rimR: 0.13, width: 0.14 } },
  kuning: { bumper: 0x2a2a2a, rim: 0xe8e8e8 },
  oranye: { bumper: 0x2a2a2a, rim: 0xb8bcc4 },
  ungu: { bumper: 0x1a1a1a, rim: 0x2b2b2b, glass: C.tint },
};

const cache = new Map();

function buildParts(typeIndex) {
  if (cache.has(typeIndex)) return cache.get(typeIndex);
  const t = ANGKOT_TYPES[typeIndex];
  const st = STYLE[t.id];
  const b = new PartBuilder();
  addBody(b, t.body);
  addGlass(b, st.glass ?? C.glass, t.body);
  addWheels(b, { rim: st.rim, ...(st.wheels ?? {}) });
  addFrontRear(b, st.bumper);
  BUILDERS[t.id](b, t);
  const parts = b.build();
  cache.set(typeIndex, parts);
  return parts;
}

const signCache = new Map();
function signMaterial(code) {
  if (!signCache.has(code)) {
    const tex = textTexture(code, { width: 256, height: 64, bg: "#f4f4f4", color: "#1d4fa0", font: "900 44px sans-serif" });
    signCache.set(code, new THREE.MeshBasicMaterial({ map: tex }));
  }
  return signCache.get(code);
}

// Angkot siap pakai. Struktur: root (posisi/arah) > body (untuk animasi goyang).
export function createAngkot(typeIndex) {
  const t = ANGKOT_TYPES[typeIndex];
  const root = new THREE.Group();
  const body = meshFromParts(buildParts(typeIndex));
  root.add(body);

  if (t.id === "biru") {
    const mat = signMaterial(t.code);
    const front = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.12), mat);
    front.position.set(0, ROOF + 0.12, uz(L - 0.62) - 0.066);
    front.rotation.y = Math.PI;
    const back = new THREE.Mesh(front.geometry, mat);
    back.position.set(0, ROOF + 0.12, uz(L - 0.62) + 0.066);
    const top = new THREE.Mesh(new THREE.PlaneGeometry(0.54, 0.12), mat);
    top.position.set(0, ROOF + 0.192, uz(L - 0.62));
    top.rotation.x = -Math.PI / 2;
    body.add(front, back, top);
  }

  root.userData.body = body;
  root.userData.typeIndex = typeIndex;
  return root;
}

// Panah arah hadap di atas atap (hanya saat angkot masih di parkiran).
const arrowGeo = (() => {
  const sh = new THREE.Shape();
  sh.moveTo(0, 0.3);
  sh.lineTo(-0.22, 0.06);
  sh.lineTo(-0.09, 0.06);
  sh.lineTo(-0.09, -0.2);
  sh.lineTo(0.09, -0.2);
  sh.lineTo(0.09, 0.06);
  sh.lineTo(0.22, 0.06);
  sh.closePath();
  const g = new THREE.ShapeGeometry(sh);
  g.rotateX(-Math.PI / 2); // berbaring menghadap atas, ujung panah ke -Z (depan)
  return g;
})();
const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.92, depthTest: false });
const arrowEdgeMat = new THREE.MeshBasicMaterial({ color: 0x1d3557, transparent: true, opacity: 0.55, depthTest: false });
export function createDirectionArrow() {
  const g = new THREE.Group();
  const edge = new THREE.Mesh(arrowGeo, arrowEdgeMat);
  edge.scale.setScalar(1.25);
  edge.renderOrder = 10;
  const a = new THREE.Mesh(arrowGeo, arrowMat);
  a.position.y = 0.001;
  a.renderOrder = 11;
  g.add(edge, a);
  g.position.set(0, 1.32, -0.15);
  return g;
}

// Proxy tak terlihat yang lebih besar dari angkot, supaya mudah diketuk di HP.
const hitMaterial = new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false, colorWrite: false });
export function createHitProxy(lengthCells) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.1, lengthCells - 0.02), hitMaterial);
  m.position.y = 0.5;
  return m;
}
