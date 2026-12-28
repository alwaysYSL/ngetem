// Penumpang low poly. Warna baju = warna angkot tujuan.
// Variasi karakter: bapak, ibu berjilbab, anak muda bertopi, pelajar
// beransel, ibu belanja. Variasi hanya memakai warna netral supaya tidak
// tertukar dengan warna angkot.
import * as THREE from "three";
import { PartBuilder, meshFromParts } from "./kit.js";
import { ANGKOT_TYPES } from "../game/types.js";

const SKINS = [0xf1c27d, 0xd9a066, 0xb07a4f];
const PANTS = [0x2d3446, 0x3b3b3b, 0x6b5b4b];
const HIJAB = [0xf2ece0, 0x2b2b2b, 0xc9a27e];
const HAIR = 0x1c1714;
export const VARIANT_COUNT = 5;

const cache = new Map();

function darker(hex, k = 0.75) {
  return new THREE.Color(hex).multiplyScalar(k).getHex();
}

function buildParts(typeIndex, variant, seed) {
  const key = `${typeIndex}:${variant}:${seed % 9}`;
  if (cache.has(key)) return cache.get(key);
  const shirt = ANGKOT_TYPES[typeIndex].body;
  const skin = SKINS[seed % 3];
  const pants = PANTS[(seed >> 1) % 3];
  const b = new PartBuilder();

  // kaki + sepatu
  for (const s of [-1, 1]) {
    b.box(0.075, 0.2, 0.085, pants, [s * 0.05, 0.12, 0]);
    b.box(0.08, 0.04, 0.12, 0x1b1b1b, [s * 0.05, 0.02, -0.015]);
  }
  // badan + lengan
  const skirt = variant === 1 || variant === 4;
  if (skirt) b.cyl(0.1, 0.14, 0.2, 6, darker(shirt, 0.85), [0, 0.15, 0]); // gamis/rok
  b.cyl(0.1, 0.125, 0.25, 6, shirt, [0, 0.345, 0]);
  for (const s of [-1, 1]) {
    b.box(0.06, 0.2, 0.07, darker(shirt), [s * 0.14, 0.36, 0], { rot: [0, 0, s * 0.12] });
    b.box(0.05, 0.05, 0.055, skin, [s * 0.155, 0.245, 0]);
  }
  // kepala
  b.blob(0.095, skin, [0, 0.555, 0]);
  if (variant === 1 || variant === 4) {
    const hj = HIJAB[seed % 3];
    b.blob(0.112, hj, [0, 0.565, 0.012], { scale: [1, 1.05, 1] });
    b.cyl(0.09, 0.14, 0.1, 6, hj, [0, 0.45, 0.005]);
    b.box(0.1, 0.075, 0.02, skin, [0, 0.548, -0.098]); // wajah
  } else {
    b.blob(0.1, HAIR, [0, 0.59, 0.015], { scale: [1, 0.7, 1] });
  }
  if (variant === 2) {
    b.cyl(0.1, 0.105, 0.06, 8, 0x2b2b2b, [0, 0.63, 0]);
    b.box(0.14, 0.015, 0.1, 0x2b2b2b, [0, 0.605, -0.1]);
  }
  if (variant === 3) {
    b.box(0.17, 0.2, 0.09, 0x3a3f4a, [0, 0.36, 0.13]); // ransel
    b.box(0.12, 0.08, 0.03, 0x555b68, [0, 0.31, 0.18]);
  }
  if (variant === 4) {
    b.box(0.12, 0.13, 0.06, 0xe8e2d0, [0.2, 0.2, 0]); // tas belanja
    b.box(0.08, 0.06, 0.05, 0x4caf50, [0.2, 0.29, 0]);
  }
  if (variant === 0) b.box(0.06, 0.012, 0.012, 0x1b1b1b, [0, 0.47, -0.11]); // kerah

  const parts = b.build();
  cache.set(key, parts);
  return parts;
}

export function createPassenger(typeIndex, seed) {
  const variant = seed % VARIANT_COUNT;
  const root = new THREE.Group();
  const body = meshFromParts(buildParts(typeIndex, variant, Math.floor(seed / VARIANT_COUNT)));
  body.scale.setScalar(1.08);
  root.add(body);
  root.userData.body = body;
  return root;
}
