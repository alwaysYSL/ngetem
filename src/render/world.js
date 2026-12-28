// Lingkungan statis satu level: parkiran, jalan, jalur ngetem, trotoar,
// terminal, dan dekorasi. Semua potongan statis digabung jadi sedikit mesh.
import * as THREE from "three";
import { PartBuilder, meshFromParts } from "./kit.js";
import { MAX_SLOTS, SLOT_SPACING } from "./layout.js";
import { textTexture } from "./textures.js";

const COL = {
  ground: 0xe4d8bc,
  asphalt: 0x50555e,
  lot: 0x5f646c,
  line: 0xeeeeee,
  yellow: 0xf2c230,
  sidewalk: 0xbfb8aa,
  curb: 0xdcd5c6,
  bay: 0x6a6f77,
  bayLocked: 0x3f4248,
};

function flat(b, x0, x1, z0, z1, y, color, h = 0.01) {
  b.box(x1 - x0, h, z1 - z0, color, [(x0 + x1) / 2, y, (z0 + z1) / 2]);
}

function addTree(b, x, z, s = 1) {
  b.cyl(0.07 * s, 0.09 * s, 0.6 * s, 6, 0x7a5230, [x, 0.3 * s, z]);
  b.blob(0.42 * s, 0x3f9b4a, [x, 0.85 * s, z]);
  b.blob(0.3 * s, 0x58b85a, [x + 0.18 * s, 1.05 * s, z - 0.1 * s]);
}

function addLamp(b, x, z) {
  b.cyl(0.03, 0.04, 1.5, 6, 0x6b7078, [x, 0.75, z]);
  b.box(0.35, 0.04, 0.06, 0x6b7078, [x + 0.15, 1.5, z]);
  b.box(0.14, 0.05, 0.1, 0xfff1b5, [x + 0.3, 1.47, z], { glow: true });
}

function addMotor(b, x, z, color, rotY = 0) {
  const o = { rot: [0, rotY, 0] };
  const c = Math.cos(rotY);
  const s = Math.sin(rotY);
  const at = (dx, y, dz) => [x + dx * c + dz * s, y, z - dx * s + dz * c];
  b.cyl(0.1, 0.1, 0.05, 8, 0x1c1c1c, at(0, 0.1, -0.28), { rot: [0, rotY, Math.PI / 2] });
  b.cyl(0.1, 0.1, 0.05, 8, 0x1c1c1c, at(0, 0.1, 0.28), { rot: [0, rotY, Math.PI / 2] });
  b.box(0.12, 0.12, 0.5, color, at(0, 0.22, 0), o);
  b.box(0.13, 0.05, 0.26, 0x1c1c1c, at(0, 0.31, 0.08), o); // jok
  b.box(0.3, 0.025, 0.025, 0x888888, at(0, 0.42, -0.25), o); // stang
  b.box(0.05, 0.16, 0.05, 0x888888, at(0, 0.33, -0.25), o);
}

function addWarung(b, x, z) {
  b.box(1.1, 0.55, 0.6, 0x9b6b3d, [x, 0.275, z]);
  b.box(1.14, 0.05, 0.66, 0xc89a63, [x, 0.57, z]);
  for (let i = 0; i < 6; i++) b.box(0.19, 0.03, 0.5, i % 2 ? 0xffffff : 0xd63b3b, [x - 0.475 + i * 0.19, 0.98, z + 0.05], { rot: [0.35, 0, 0] });
  for (const dx of [-0.52, 0.52]) b.box(0.04, 0.95, 0.04, 0x6b4a2a, [x + dx, 0.5, z + 0.28]);
  // jajanan digantung + toples
  [0xffc93c, 0x3ba3ff, 0xff6f61, 0x7ed957].forEach((col, i) => b.box(0.08, 0.16, 0.02, col, [x - 0.3 + i * 0.2, 0.75, z + 0.3]));
  for (let i = 0; i < 4; i++) b.cyl(0.05, 0.05, 0.1, 6, 0xdff3ff, [x - 0.3 + i * 0.2, 0.65, z + 0.15]);
}

export function buildWorld(layout, terminalName) {
  const L = layout;
  const group = new THREE.Group();
  const b = new PartBuilder();
  const halfW = L.worldHalfW;

  // tanah
  flat(b, -40, 40, -40, 40, -0.01, COL.ground, 0.02);

  // jalan keliling + parkiran
  const pad = 0.55;
  flat(b, L.ringLeft - pad, L.ringRight + pad, L.ringTop - pad, L.ringBottom + pad, 0.006, COL.asphalt);
  flat(b, L.lotLeft, L.lotRight, L.lotTop, L.lotBottom, 0.014, COL.lot);
  for (let c = 0; c <= L.cols; c++) flat(b, L.lotLeft + c - 0.015, L.lotLeft + c + 0.015, L.lotTop, L.lotBottom, 0.02, COL.line, 0.004);
  for (let r = 0; r <= L.rows; r++) flat(b, L.lotLeft, L.lotRight, r - 0.015, r + 0.015, 0.02, COL.line, 0.004);
  // garis kuning tepi parkiran
  flat(b, L.lotLeft - 0.05, L.lotRight + 0.05, L.lotTop - 0.05, L.lotTop, 0.022, COL.yellow, 0.004);
  flat(b, L.lotLeft - 0.05, L.lotRight + 0.05, L.lotBottom, L.lotBottom + 0.05, 0.022, COL.yellow, 0.004);
  flat(b, L.lotLeft - 0.05, L.lotLeft, L.lotTop, L.lotBottom, 0.022, COL.yellow, 0.004);
  flat(b, L.lotRight, L.lotRight + 0.05, L.lotTop, L.lotBottom, 0.022, COL.yellow, 0.004);
  // garis putus-putus di jalan keliling
  const dash = (x0, z0, x1, z1) => {
    const len = Math.hypot(x1 - x0, z1 - z0);
    const n = Math.floor(len / 0.5);
    for (let i = 0; i < n; i += 2) {
      const t0 = i / n;
      const t1 = (i + 0.8) / n;
      const ax = x0 + (x1 - x0) * t0, az = z0 + (z1 - z0) * t0;
      const bx = x0 + (x1 - x0) * t1, bz = z0 + (z1 - z0) * t1;
      flat(b, Math.min(ax, bx) - 0.02, Math.max(ax, bx) + 0.02, Math.min(az, bz) - 0.02, Math.max(az, bz) + 0.02, 0.012, 0xd9d9d9, 0.004);
    }
  };
  dash(L.ringLeft, L.ringBottom, L.ringRight, L.ringBottom);
  dash(L.ringLeft, L.ringTop + 0.9, L.ringLeft, L.ringBottom);
  dash(L.ringRight, L.ringTop + 0.9, L.ringRight, L.ringBottom);

  // area ngetem + jalur berangkat (menyambung ke kiri sampai luar layar)
  flat(b, -L.slotsHalfSpan - 0.3, L.slotsHalfSpan + 0.3, L.slotZ - 1.15, L.ringTop, 0.007, COL.asphalt);
  flat(b, -halfW - 30, halfW + 2, L.laneZ - 0.6, L.laneZ + 0.6, 0.008, COL.asphalt);
  for (let x = -halfW - 30; x < halfW + 2; x += 1) flat(b, x, x + 0.5, L.laneZ - 0.02, L.laneZ + 0.02, 0.014, 0xd9d9d9, 0.004);

  // trotoar + pagar antrean
  flat(b, -halfW - 30, halfW + 30, L.sidewalkZ1, L.sidewalkZ0, 0.04, COL.sidewalk, 0.08);
  flat(b, -halfW - 30, halfW + 30, L.sidewalkZ0, L.sidewalkZ0 + 0.1, 0.05, COL.curb, 0.1);
  const railZ = (L.queueRowsZ[0] + L.queueRowsZ[1]) / 2;
  const railX0 = -L.slotsHalfSpan + 0.2;
  const railX1 = L.slotsHalfSpan - 0.1;
  for (let x = railX0; x <= railX1 + 1e-6; x += (railX1 - railX0) / 6) b.cyl(0.02, 0.02, 0.4, 6, 0x9aa0a8, [x, 0.28, railZ]);
  b.box(railX1 - railX0, 0.025, 0.025, 0xb5bbc3, [(railX0 + railX1) / 2, 0.46, railZ]);

  // gedung terminal
  const tz = L.terminalZ;
  flat(b, -halfW - 30, halfW + 30, tz - 1.1, L.sidewalkZ1, 0.05, 0xd8ccb2, 0.1);
  b.box(halfW * 2 + 4, 1.15, 0.2, 0xe8d6a8, [0, 0.6, tz - 0.95]);
  for (let x = -halfW - 1.6; x <= halfW + 1.6; x += 0.9) b.box(0.5, 0.45, 0.02, 0x3b5068, [x, 0.75, tz - 0.84]);
  for (let x = -halfW - 1.8; x <= halfW + 1.8 + 1e-6; x += (halfW * 2 + 3.6) / 6) {
    b.box(0.14, 1.4, 0.14, 0xf3efe6, [x, 0.75, tz + 0.75]);
  }
  b.box(halfW * 2 + 4.4, 0.12, 2.3, 0x2e8b57, [0, 1.5, tz - 0.05]);
  b.box(halfW * 2 + 4.4, 0.16, 0.06, 0xc0392b, [0, 1.42, tz + 1.12]);
  // bangku tunggu
  for (const x of [-halfW + 0.3, halfW - 1.3]) {
    b.box(1.0, 0.05, 0.3, 0x2c6fb5, [x + 0.5, 0.3, tz - 0.5]);
    for (const dx of [0.1, 0.9]) b.box(0.05, 0.25, 0.25, 0x555555, [x + dx, 0.17, tz - 0.5]);
  }

  // dekorasi
  addWarung(b, -halfW - 1.4, L.sidewalkZ0 + 0.9);
  addWarung(b, halfW + 1.5, L.sidewalkZ0 + 0.9);
  addLamp(b, L.ringLeft - 0.75, L.ringTop - 0.3);
  addLamp(b, L.ringRight + 0.55, L.ringBottom - 1);
  const bottomZ = L.ringBottom + 1.3;
  for (let x = -halfW - 1; x <= halfW + 1; x += 1.6) addTree(b, x + ((x * 7) % 0.5), bottomZ + ((x * 13) % 0.4), 0.9);
  for (let z = 1; z < L.rows; z += 2.2) {
    addTree(b, L.ringLeft - 1.2, z, 0.8);
    addTree(b, L.ringRight + 1.2, z + 1.1, 0.8);
  }
  // pangkalan ojek
  addMotor(b, halfW + 1.0, L.ringTop - 0.6, 0x1f6fd1, 0.3);
  addMotor(b, halfW + 1.45, L.ringTop - 0.4, 0x222222, 0.2);
  addMotor(b, -halfW - 1.0, L.ringBottom - 0.5, 0xd12f2f, -0.4);

  const statics = meshFromParts(b.build(), { castShadow: true, receiveShadow: true });
  group.add(statics);

  // papan nama terminal
  const signTex = textTexture(terminalName.toUpperCase(), { width: 1024, height: 128, bg: "#1d6f42", color: "#ffffff", font: "900 64px sans-serif", border: "#ffffff" });
  const signW = Math.min(halfW * 2 - 0.6, 7);
  const sign = new THREE.Mesh(new THREE.PlaneGeometry(signW, signW / 8), new THREE.MeshBasicMaterial({ map: signTex }));
  sign.position.set(0, 1.95, tz + 0.95);
  sign.rotation.x = -0.35;
  group.add(sign);
  const post = new THREE.Mesh(new THREE.BoxGeometry(signW + 0.1, signW / 8 + 0.1, 0.05), new THREE.MeshLambertMaterial({ color: 0xffffff }));
  post.position.set(0, 1.95, tz + 0.92);
  post.rotation.x = -0.35;
  group.add(post);

  // slot ngetem (bisa berubah: slot ke-6 dibuka)
  const bayGroup = new THREE.Group();
  group.add(bayGroup);
  const bayMat = new THREE.MeshLambertMaterial({ color: COL.bay });
  const lockedMat = new THREE.MeshLambertMaterial({ color: COL.bayLocked });
  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bays = [];
  const plusTex = textTexture("+1", { width: 128, height: 128, bg: "#f4a261", color: "#ffffff", font: "900 80px sans-serif" });
  for (let i = 0; i < MAX_SLOTS; i++) {
    const p = L.slotPos(i);
    const floor = new THREE.Mesh(new THREE.BoxGeometry(SLOT_SPACING - 0.14, 0.01, 2.0), bayMat);
    floor.position.set(p.x, 0.016, p.z);
    floor.receiveShadow = true;
    bayGroup.add(floor);
    for (const dx of [-0.5, 0.5]) {
      const ln = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.004, 2.0), lineMat);
      ln.position.set(p.x + dx * SLOT_SPACING, 0.024, p.z);
      bayGroup.add(ln);
    }
    const plus = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.6), new THREE.MeshBasicMaterial({ map: plusTex }));
    plus.rotation.x = -Math.PI / 2;
    plus.position.set(p.x, 0.03, p.z);
    plus.visible = false;
    bayGroup.add(plus);
    bays.push({ floor, plus });
  }

  function setUnlockedSlots(n) {
    bays.forEach((bay, i) => {
      bay.floor.material = i < n ? bayMat : lockedMat;
      bay.plus.visible = i >= n;
    });
  }

  function dispose() {
    group.traverse((o) => {
      if (o.isMesh && o !== statics.children[0] && o !== statics.children[1]) {
        o.geometry.dispose();
        if (o.material.map) o.material.map.dispose();
      }
    });
    statics.children.forEach((m) => m.geometry.dispose());
  }

  return { group, setUnlockedSlots, dispose };
}
