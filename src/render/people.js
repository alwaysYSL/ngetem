// Orang bergaya chibi: kepala besar, badan pendek membulat.
// Penumpang: warna baju = warna angkot tujuan. Variasi karakter (bapak
// berpeci, ibu berjilbab, anak muda bertopi, pelajar beransel, ibu belanja,
// petani bercaping, mbak berambut panjang) hanya memakai warna netral supaya
// tidak tertukar dengan warna angkot.
// NPC (pedagang, pejalan kaki): memakai baju berwarna pucat.
import * as THREE from "three";
import { MATERIALS, PartBuilder, meshFromParts, shade } from "./kit.js";
import { ANGKOT_TYPES } from "../game/types.js";

const SKINS = [0xf3c99a, 0xe0a877, 0xc48a5a];
const PANTS = [0x2d3446, 0x3d3d44, 0x6b5b4b, 0x4a5a70];
const HIJAB = [0xf4eee2, 0x2b2b30, 0xd3b08c];
const HAIRS = [0x1c1714, 0x2a1d16, 0x1c1714, 0x8f8f92];
const HATS = [0xf6f3ea, 0x2b2b30, 0xe9dcc0];
const NPC_SHIRTS = [0xf2efe6, 0xa9c0d1, 0xdcc09a, 0x9db59e];
export const VARIANT_COUNT = 7;

const cache = new Map();

function buildParts(shirt, variant, seed) {
  const key = `${shirt}:${variant}:${seed}`;
  if (cache.has(key)) return cache.get(key);
  const skin = SKINS[seed % 3];
  const pants = PANTS[(seed >> 1) % 4];
  const hair = HAIRS[(seed >> 2) % 4];
  const b = new PartBuilder();
  const hijab = variant === 1 || variant === 4;

  // kaki + sepatu
  if (hijab) {
    b.cyl(0.11, 0.16, 0.22, 8, shade(shirt, 0.8), [0, 0.14, 0]); // gamis
    for (const s of [-1, 1]) b.rbox(0.08, 0.045, 0.12, 0.02, 0x2a2420, [s * 0.055, 0.022, -0.03]);
  } else {
    for (const s of [-1, 1]) {
      b.box(0.09, 0.18, 0.1, pants, [s * 0.06, 0.13, 0]);
      b.box(0.095, 0.05, 0.14, variant === 3 ? 0xf2f2f2 : 0x24201d, [s * 0.06, 0.025, -0.015]);
    }
  }
  // badan + lengan (badan tinggi dan lebar supaya warna baju jelas dari atas)
  b.rbox(0.27, 0.33, 0.18, 0.08, shirt, [0, 0.355, 0]);
  for (const s of [-1, 1]) {
    b.cyl(0.04, 0.046, 0.23, 7, shade(shirt, 0.88), [s * 0.165, 0.375, 0], { rot: [0, 0, s * 0.16] });
    b.ball(0.038, skin, [s * 0.19, 0.245, 0], { ws: 6, hs: 4 });
  }
  // kepala
  const HY = 0.64;
  b.ball(0.12, skin, [0, HY, 0], { ws: 10, hs: 7 });
  for (const s of [-1, 1]) b.ball(0.016, 0x241c18, [s * 0.045, HY - 0.005, -0.11], { ws: 5, hs: 3 });

  if (hijab) {
    const hj = HIJAB[seed % 3];
    b.ball(0.136, hj, [0, HY + 0.01, 0.018], { ws: 10, hs: 7 });
    b.cyl(0.1, 0.175, 0.14, 9, hj, [0, HY - 0.115, 0.01]);
    b.ball(0.094, skin, [0, HY - 0.008, -0.082], { ws: 9, hs: 6, scale: [0.92, 1, 0.5] }); // wajah
    for (const s of [-1, 1]) b.ball(0.015, 0x241c18, [s * 0.04, HY - 0.005, -0.127], { ws: 5, hs: 3 });
  } else {
    b.ball(0.128, hair, [0, HY + 0.03, 0.024], { ws: 10, hs: 7, scale: [1, 0.8, 1] });
  }

  if (variant === 0) {
    if (seed % 2) b.cyl(0.088, 0.094, 0.08, 12, 0x1d1d22, [0, HY + 0.125, 0.01]); // peci
    b.rbox(0.11, 0.03, 0.02, 0.008, 0xf2efe6, [0, 0.5, -0.086]); // kerah
  }
  if (variant === 2) {
    const hat = HATS[seed % 2];
    b.ball(0.133, hat, [0, HY + 0.05, 0.01], { ws: 11, hs: 6, scale: [1, 0.62, 1] }); // topi
    b.rbox(0.18, 0.022, 0.12, 0.01, hat, [0, HY + 0.05, -0.135]);
  }
  if (variant === 3) {
    b.rbox(0.21, 0.25, 0.11, 0.04, 0x3a4150, [0, 0.37, 0.135]); // ransel
    b.rbox(0.14, 0.1, 0.04, 0.015, 0x596274, [0, 0.32, 0.19]);
  }
  if (variant === 4) {
    b.rbox(0.13, 0.14, 0.07, 0.02, 0xeee7d3, [0.235, 0.19, 0]); // tas belanja
    b.blob(0.045, 0x4caf50, [0.235, 0.275, 0], { detail: 0 });
  }
  if (variant === 5) {
    b.cyl(0.02, 0.21, 0.095, 10, HATS[2], [0, HY + 0.135, 0.005]); // caping
    b.cyl(0.21, 0.21, 0.012, 10, shade(HATS[2], 0.9), [0, HY + 0.085, 0.005]);
  }
  if (variant === 6) {
    b.rbox(0.21, 0.25, 0.085, 0.04, hair, [0, HY - 0.085, 0.085]); // rambut panjang
    b.rbox(0.07, 0.09, 0.05, 0.02, 0x7a5a3c, [-0.19, 0.24, 0.03]); // tas selempang
  }

  // bayangan kontak dipanggang ke model, jadi orang tidak perlu peta bayangan
  b.add(new THREE.CircleGeometry(0.17, 10).rotateX(-Math.PI / 2), 0xa2957e, { pos: [0.04, 0.004, 0.01] });

  const parts = b.build();
  cache.set(key, parts);
  return parts;
}

const specOf = (shirt, seed) => ({ shirt, variant: seed % VARIANT_COUNT, look: [1, 6][Math.floor(seed / VARIANT_COUNT) % 2] });

export const passengerSpec = (typeIndex, seed) => specOf(ANGKOT_TYPES[typeIndex].body, seed);
export const npcSpec = (seed) => specOf(NPC_SHIRTS[seed % NPC_SHIRTS.length], seed);

// Satu orang sebagai mesh sendiri (untuk halaman pratinjau).
function createPerson({ shirt, variant, look }) {
  const root = new THREE.Group();
  const body = meshFromParts(buildParts(shirt, variant, look), { castShadow: false });
  root.add(body);
  root.userData.body = body;
  return root;
}

export const createPassenger = (typeIndex, seed) => createPerson(passengerSpec(typeIndex, seed));
export const createNpc = (seed) => createPerson(npcSpec(seed));

// Semua orang di layar dalam SATU BatchedMesh (satu draw call). Game tetap
// menggerakkan objek biasa; sync() menyalin posisinya ke batch tiap frame.
export class Crowd {
  constructor({ maxPeople = 160, maxModels = (ANGKOT_TYPES.length + NPC_SHIRTS.length) * VARIANT_COUNT * 2 } = {}) {
    this.mesh = new THREE.BatchedMesh(maxPeople, maxModels * 1600, maxModels * 3600, MATERIALS.paint);
    this.mesh.frustumCulled = false;
    this.mesh.perObjectFrustumCulled = false;
    this.mesh.sortObjects = false;
    this.mesh.receiveShadow = true;
    this.models = new Map();
    this.people = new Set();
  }

  add(spec) {
    const key = `${spec.shirt}:${spec.variant}:${spec.look}`;
    let model = this.models.get(key);
    if (model === undefined) {
      model = this.mesh.addGeometry(buildParts(spec.shirt, spec.variant, spec.look).paint);
      this.models.set(key, model);
    }
    const root = new THREE.Object3D();
    const body = new THREE.Object3D();
    root.add(body);
    root.userData.body = body;
    root.userData.instance = this.mesh.addInstance(model);
    this.people.add(root);
    return root;
  }

  remove(root) {
    if (this.people.delete(root)) this.mesh.deleteInstance(root.userData.instance);
  }

  clear() {
    for (const p of this.people) this.remove(p);
  }

  sync() {
    for (const p of this.people) {
      p.updateMatrixWorld(true);
      this.mesh.setMatrixAt(p.userData.instance, p.userData.body.matrixWorld);
    }
  }
}
