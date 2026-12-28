// Lingkungan satu level: aspal, trotoar ubin, marka jalan, jalur ngetem,
// gedung terminal berkanopi kaca, pohon, pedagang, motor, dan orang lalu
// lalang. Potongan statis digabung menjadi sedikit mesh.
import * as THREE from "three";
import { PartBuilder, meshFromParts } from "./kit.js";
import { MAX_SLOTS, SLOT_SPACING } from "./layout.js";
import { textTexture, groundTextures } from "./textures.js";
import { createNpc } from "./people.js";
import { createRng } from "../game/rng.js";
import * as P from "./props.js";

const COL = {
  line: 0xf1f2f4,
  yellow: 0xf5c431,
  curb: 0xddd7ca,
  cream: 0xf5e8cb,
  creamDark: 0xe3d1ab,
  teal: 0x2f9a8c,
  tealDark: 0x1f7067,
  terracotta: 0xe2894a,
  roof: 0xa3aab1,
  frame: 0xf8f8f3,
  pane: 0x74d2ca,
  window: 0x3d8792,
};
const FAR = 46;

// Persegi tanah bertekstur; UV mengikuti koordinat dunia supaya ubin menyambung.
function groundGeometry(rects, y, uvScale) {
  const pos = [];
  const nor = [];
  const uv = [];
  for (const [x0, x1, z0, z1] of rects) {
    if (x1 - x0 < 1e-4 || z1 - z0 < 1e-4) continue;
    const quad = [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]];
    for (const [x, z] of quad) {
      pos.push(x, y, z);
      nor.push(0, 1, 0);
      uv.push(x * uvScale, -z * uvScale);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  return geo;
}

let groundMats = null;
function groundMaterials() {
  if (!groundMats) {
    const t = groundTextures();
    groundMats = {
      asphalt: new THREE.MeshLambertMaterial({ map: t.asphalt }),
      paving: new THREE.MeshLambertMaterial({ map: t.paving }),
      grass: new THREE.MeshLambertMaterial({ map: t.grass }),
    };
  }
  return groundMats;
}

// Marka jalan: persegi tipis di atas aspal.
function mark(m, x0, x1, z0, z1, color, y = 0.012) {
  m.box(x1 - x0, 0.004, z1 - z0, color, [(x0 + x1) / 2, y, (z0 + z1) / 2]);
}

function dashes(m, x0, z0, x1, z1, color = COL.line, w = 0.045, step = 0.62, fill = 0.55) {
  const len = Math.hypot(x1 - x0, z1 - z0);
  const n = Math.max(1, Math.round(len / step));
  const ux = (x1 - x0) / len;
  const uzv = (z1 - z0) / len;
  for (let i = 0; i < n; i++) {
    const a = ((i + (1 - fill) / 2) / n) * len;
    const b = a + (fill / n) * len;
    const ax = x0 + ux * a, az = z0 + uzv * a;
    const bx = x0 + ux * b, bz = z0 + uzv * b;
    mark(m, Math.min(ax, bx) - w / 2, Math.max(ax, bx) + w / 2, Math.min(az, bz) - w / 2, Math.max(az, bz) + w / 2, color);
  }
}

function curbX(b, x0, x1, z, striped = false) {
  if (x1 - x0 < 0.05) return;
  if (!striped) {
    b.rbox(x1 - x0, 0.11, 0.12, 0.03, COL.curb, [(x0 + x1) / 2, 0.05, z]);
    return;
  }
  // kerb hitam-putih khas jalan Indonesia
  const n = Math.round((x1 - x0) / 0.6);
  const w = (x1 - x0) / n;
  for (let i = 0; i < n; i++) b.box(w, 0.11, 0.12, i % 2 ? 0x2f3136 : 0xf4f4f0, [x0 + (i + 0.5) * w, 0.05, z]);
}

function curbZ(b, x, z0, z1) {
  if (z1 - z0 < 0.05) return;
  b.rbox(0.12, 0.11, z1 - z0, 0.03, COL.curb, [x, 0.05, (z0 + z1) / 2]);
}

// ---------- gedung terminal ----------

// Bidang miring dari (zA, yA) ke (zB, yB) selebar x0..x1, dengan rangka putih.
function glazedSlope(b, x0, x1, zA, yA, zB, yB, nx, nz) {
  const dz = zB - zA;
  const dy = yB - yA;
  const len = Math.hypot(dz, dy);
  const rot = [Math.atan2(-dy, dz), 0, 0];
  const cx = (x0 + x1) / 2;
  const cy = (yA + yB) / 2;
  const cz = (zA + zB) / 2;
  b.box(x1 - x0, 0.02, len, COL.pane, [cx, cy, cz], { rot, mat: "pane" });
  for (let i = 0; i <= nx; i++) b.box(0.05, 0.05, len, COL.frame, [x0 + ((x1 - x0) * i) / nx, cy + 0.015, cz], { rot });
  for (let k = 0; k <= nz; k++) {
    const t = k / nz;
    b.box(x1 - x0 + 0.05, 0.05, 0.05, COL.frame, [cx, yA + dy * t + 0.015, zA + dz * t], { rot });
  }
}

function addTerminal(b, L, X, rng) {
  const zF = L.terminalZ; // dinding depan sayap
  const zB = zF - 4.6;
  const zHall = zF + 0.55; // dinding depan aula tengah
  const zEdge = L.plazaZ; // tepi depan kanopi samping
  const hallW = 2.9;
  const bHalf = Math.max(X + 1.4, 6.2);
  const wallH = 2.0;
  const PY = L.sidewalkY;

  // sayap kiri-kanan: dinding, atap datar, tembok pembatas atap
  for (const s of [-1, 1]) {
    const x0 = s > 0 ? hallW : -bHalf;
    const x1 = s > 0 ? bHalf : -hallW;
    const cx = (x0 + x1) / 2;
    const w = x1 - x0;
    b.box(w, wallH, zF - zB, COL.cream, [cx, wallH / 2, (zF + zB) / 2]);
    b.box(w - 0.3, 0.04, zF - zB - 0.3, COL.roof, [cx, wallH + 0.02, (zF + zB) / 2]);
    b.rbox(w + 0.1, 0.2, 0.18, 0.04, COL.frame, [cx, wallH + 0.08, zF - 0.06]);
    b.rbox(0.18, 0.2, zF - zB, 0.04, COL.frame, [s * (bHalf - 0.06), wallH + 0.08, (zF + zB) / 2]);
    // alas dinding terakota + pita teal di atas jendela toko
    b.box(w, 0.28, 0.06, COL.terracotta, [cx, PY + 0.14, zF + 0.03]);
    b.rbox(w, 0.1, 0.16, 0.03, COL.teal, [cx, 1.18, zF + 0.07]);
    // jendela lantai atas dan etalase lantai bawah
    const n = Math.max(2, Math.round(w / 1.25));
    for (let i = 0; i < n; i++) {
      const x = x0 + ((i + 0.5) * w) / n;
      b.box(0.86, 0.48, 0.05, COL.frame, [x, 1.56, zF + 0.025]);
      b.rbox(0.36, 0.38, 0.06, 0.02, COL.window, [x - 0.2, 1.56, zF + 0.035], { mat: "glass" });
      b.rbox(0.36, 0.38, 0.06, 0.02, COL.window, [x + 0.2, 1.56, zF + 0.035], { mat: "glass" });
      b.box(0.9, 0.62, 0.05, COL.tealDark, [x, 0.72, zF + 0.025]);
      b.rbox(0.8, 0.52, 0.06, 0.02, 0x2c5f6b, [x, 0.72, zF + 0.035], { mat: "glass" });
    }
    // unit AC dan tandon air di atap
    for (let i = 0; i < 2; i++) P.acUnit(b, cx + s * (i * 1.1 - 0.2 + rng.next() * 0.3), wallH + 0.04, zF - 1.1 - i * 0.5);
    P.waterTank(b, s * (bHalf - 1.0), wallH + 0.04, zF - 2.6);

    // kanopi kaca memanjang di depan sayap
    const cx0 = s > 0 ? hallW : -(bHalf + 3.5);
    const cx1 = s > 0 ? bHalf + 3.5 : -hallW;
    glazedSlope(b, cx0, cx1, zF + 0.02, 1.95, zEdge, 1.62, Math.round((cx1 - cx0) / 0.95), 2);
    b.rbox(cx1 - cx0, 0.14, 0.1, 0.03, COL.teal, [(cx0 + cx1) / 2, 1.56, zEdge + 0.03]);
    const posts = Math.max(2, Math.round((cx1 - cx0) / 2.1));
    for (let i = 0; i <= posts; i++) {
      const x = cx0 + ((cx1 - cx0) * i) / posts;
      if (Math.abs(x) < hallW + 0.3) continue;
      b.cyl(0.055, 0.055, 1.5, 10, COL.teal, [x, PY + 0.75, zEdge - 0.06]);
      b.cyl(0.09, 0.1, 0.14, 10, COL.frame, [x, PY + 0.07, zEdge - 0.06]);
    }
    // spanduk merah putih di tepi kanopi
    for (const bx of [hallW + 1.35, hallW + 3.55]) {
      if (bx + 0.9 > bHalf + 3.2) continue;
      b.box(1.5, 0.13, 0.02, 0xe03a3a, [s * bx, 1.4, zEdge + 0.09]);
      b.box(1.5, 0.13, 0.02, 0xfafafa, [s * bx, 1.27, zEdge + 0.09]);
    }
  }

  // aula tengah: lebih tinggi, dinding kaca, atap pelana kaca
  const hallH = 2.55;
  const ridge = 3.35;
  b.box(hallW * 2, hallH, zHall - zB, COL.cream, [0, hallH / 2, (zHall + zB) / 2]);
  b.box(hallW * 2 - 0.2, 0.04, zHall - zB - 0.2, 0x2a6468, [0, hallH + 0.02, (zHall + zB) / 2]);
  // dinding kaca depan
  b.rbox(hallW * 2 - 0.3, hallH - 0.5, 0.06, 0.03, COL.frame, [0, hallH / 2 + 0.2, zHall + 0.03]);
  for (let i = 0; i < 7; i++) {
    for (let j = 0; j < 2; j++) {
      const x = -hallW + 0.52 + i * 0.81;
      const door = j === 0 && i >= 2 && i <= 4;
      b.rbox(0.72, 0.84, 0.07, 0.02, door ? 0x24525c : 0x4a9aa2, [x, 0.98 + j * 0.94, zHall + 0.04], { mat: "glass" });
    }
  }
  // atap pelana kaca: dua bidang miring + segitiga depan
  const slope = Math.atan2(ridge - hallH, hallW);
  const slopeLen = Math.hypot(ridge - hallH, hallW);
  const roofLen = zHall - zB + 0.3;
  const roofZ = (zHall + zB) / 2 + 0.15;
  for (const s of [-1, 1]) {
    const rot = [0, 0, -s * slope];
    const mx = (s * hallW) / 2;
    const my = (hallH + ridge) / 2;
    b.box(slopeLen, 0.02, roofLen, COL.pane, [mx, my, roofZ], { rot, mat: "pane" });
    for (let k = 0; k <= 5; k++) b.box(slopeLen + 0.04, 0.055, 0.055, COL.frame, [mx, my + 0.02, zHall + 0.3 - (roofLen * k) / 5], { rot });
    for (let i = 0; i <= 4; i++) {
      const t = i / 4;
      b.box(0.055, 0.055, roofLen, COL.frame, [s * hallW * (1 - t), hallH + (ridge - hallH) * t + 0.02, roofZ]);
    }
  }
  const zTri = zHall + 0.3;
  b.raw([-hallW, hallH, zTri, hallW, hallH, zTri, 0, ridge, zTri], [0, 0, 1, 0, 0, 1, 0, 0, 1], 0x5fb3b4, { mat: "glass" });
  b.box(hallW * 2 + 0.1, 0.08, 0.08, COL.frame, [0, hallH, zTri + 0.02]);
  b.box(0.06, ridge - hallH, 0.06, COL.frame, [0, (hallH + ridge) / 2, zTri + 0.02]);

  // kanopi lengkung di pintu masuk + tiang besar
  const arc = [[zHall + 0.02, 2.42], [zHall + 0.5, 2.33], [zEdge + 0.2, 2.1], [zEdge + 0.5, 1.82]];
  const canW = hallW + 0.25;
  for (let i = 0; i < arc.length - 1; i++) glazedSlope(b, -canW, canW, arc[i][0], arc[i][1], arc[i + 1][0], arc[i + 1][1], 7, 1);
  const zCol = zEdge + 0.3;
  for (const x of [-canW + 0.25, canW - 0.25]) {
    b.cyl(0.13, 0.13, 1.85, 14, COL.cream, [x, PY + 0.925, zCol]);
    b.cyl(0.17, 0.18, 0.3, 14, COL.teal, [x, PY + 0.15, zCol]);
    b.cyl(0.16, 0.13, 0.1, 14, COL.frame, [x, PY + 1.85, zCol]);
  }
  b.rbox(canW * 2, 0.16, 0.12, 0.04, COL.teal, [0, 1.8, zEdge + 0.52]);
  return { bHalf, zCol, canW, zEdge };
}

// ---------- dunia ----------

export function buildWorld(layout, terminalName, seed = 1) {
  const L = layout;
  const rng = createRng(seed * 7919 + 13);
  const group = new THREE.Group();
  const owned = []; // geometry/material/tekstur milik level ini
  const own = (o) => (owned.push(o), o);
  const b = new PartBuilder(); // benda timbul (berbayang)
  const m = new PartBuilder(); // marka jalan (rata, tanpa bayangan)

  const X = L.roadHalfW;
  const lotX = L.lotHalfW;
  const bayX = L.bayHalfW;
  const PY = L.sidewalkY;
  const zLaneTop = L.sidewalkZ0;
  const zLaneBot = L.laneZ + 0.6;
  const zBayBot = L.ringTop - 0.55;
  const zLotBot = L.ringBottom + 0.55;
  const zGrass = zLotBot + 2.3; // trotoar bawah berakhir, taman mulai
  const sideX = X + 3.6; // trotoar samping berakhir, rumput mulai
  const zBack = L.terminalZ - 0.2;

  // ----- tanah -----
  const mats = groundMaterials();
  const addGround = (rects, y, mat, scale) => {
    const mesh = new THREE.Mesh(own(groundGeometry(rects, y, scale)), mat);
    mesh.receiveShadow = true;
    group.add(mesh);
  };
  addGround([[-FAR, FAR, zLaneTop - 0.2, zLotBot + 0.2]], 0, mats.asphalt, 1 / 5);
  addGround(
    [
      [-FAR, FAR, zBack, zLaneTop], // trotoar antrean + pelataran terminal
      [-sideX, -bayX, zLaneBot, zBayBot],
      [bayX, sideX, zLaneBot, zBayBot],
      [-sideX, -lotX, zBayBot, zLotBot],
      [lotX, sideX, zBayBot, zLotBot],
      [-sideX, sideX, zLotBot, zGrass],
    ],
    PY,
    mats.paving,
    1 / 2,
  );
  addGround(
    [
      [-FAR, FAR, -FAR, zBack],
      [-FAR, -sideX, zLaneBot, zGrass],
      [sideX, FAR, zLaneBot, zGrass],
      [-FAR, FAR, zGrass, FAR],
    ],
    PY + 0.01,
    mats.grass,
    1 / 6,
  );

  // ----- kerb -----
  curbX(b, -X - 12, X + 12, zLaneTop, true);
  curbX(b, -sideX, -bayX, zLaneBot);
  curbX(b, bayX, sideX, zLaneBot);
  for (const s of [-1, 1]) {
    curbZ(b, s * bayX, zLaneBot, zBayBot);
    if (lotX > bayX) curbX(b, s > 0 ? bayX : -lotX, s > 0 ? lotX : -bayX, zBayBot);
    else curbX(b, s > 0 ? lotX : -bayX, s > 0 ? bayX : -lotX, zBayBot);
    curbZ(b, s * lotX, zBayBot, zLotBot);
  }
  curbX(b, -lotX, lotX, zLotBot);

  // ----- marka parkiran -----
  for (let c = 1; c < L.cols; c++) mark(m, L.lotLeft + c - 0.014, L.lotLeft + c + 0.014, L.lotTop, L.lotBottom, COL.line);
  for (let r = 1; r < L.rows; r++) mark(m, L.lotLeft, L.lotRight, r - 0.014, r + 0.014, COL.line);
  const yb = 0.035;
  mark(m, L.lotLeft - yb, L.lotRight + yb, L.lotTop - yb, L.lotTop + yb, COL.yellow, 0.014);
  mark(m, L.lotLeft - yb, L.lotRight + yb, L.lotBottom - yb, L.lotBottom + yb, COL.yellow, 0.014);
  mark(m, L.lotLeft - yb, L.lotLeft + yb, L.lotTop, L.lotBottom, COL.yellow, 0.014);
  mark(m, L.lotRight - yb, L.lotRight + yb, L.lotTop, L.lotBottom, COL.yellow, 0.014);
  // garis kuning di tepi luar jalan keliling
  const oy = 0.16;
  mark(m, -lotX + oy - 0.03, -lotX + oy + 0.03, zBayBot + oy, zLotBot - oy, COL.yellow);
  mark(m, lotX - oy - 0.03, lotX - oy + 0.03, zBayBot + oy, zLotBot - oy, COL.yellow);
  mark(m, -lotX + oy - 0.03, lotX - oy + 0.03, zLotBot - oy - 0.03, zLotBot - oy + 0.03, COL.yellow);
  if (lotX - bayX > 0.4) {
    mark(m, -lotX + oy - 0.03, -bayX - 0.1, zBayBot + oy - 0.03, zBayBot + oy + 0.03, COL.yellow);
    mark(m, bayX + 0.1, lotX - oy + 0.03, zBayBot + oy - 0.03, zBayBot + oy + 0.03, COL.yellow);
  }
  // garis putus-putus jalan keliling
  dashes(m, L.ringLeft, L.ringBottom, L.ringRight, L.ringBottom);
  dashes(m, L.ringLeft, L.ringTop + 0.5, L.ringLeft, L.ringBottom - 0.4);
  dashes(m, L.ringRight, L.ringTop + 0.5, L.ringRight, L.ringBottom - 0.4);

  // ----- marka jalur ngetem + jalur berangkat -----
  const bayZ0 = L.slotZ - 1.08;
  const bayZ1 = L.slotZ + 1.08;
  for (let i = 0; i <= MAX_SLOTS; i++) {
    const x = (i - MAX_SLOTS / 2) * SLOT_SPACING;
    mark(m, x - 0.022, x + 0.022, bayZ0, bayZ1, COL.line);
  }
  dashes(m, -bayX + 0.1, bayZ0 - 0.06, bayX - 0.1, bayZ0 - 0.06, COL.line, 0.04, 0.5);
  dashes(m, -X - 14, L.laneZ - 0.12, X + 14, L.laneZ - 0.12, COL.line, 0.045, 0.9, 0.5);
  mark(m, -X - 14, X + 14, zLaneTop + 0.17, zLaneTop + 0.21, COL.line);
  // zebra cross di kiri dan kanan
  const zebraX = Math.max(bayX, lotX) + 0.75;
  for (const s of [-1, 1]) {
    for (let k = 0; k < 5; k++) {
      const z = zLaneTop + 0.3 + k * 0.2;
      mark(m, s * zebraX - 0.42, s * zebraX + 0.42, z, z + 0.1, COL.line);
    }
  }

  // ----- terminal -----
  const T = addTerminal(b, L, X, rng);

  // ----- isi pelataran: bangku, mesin minuman, loket, tempat sampah -----
  const zProps = T.zEdge + 0.42;
  const benchColors = [0xb7773f, 0xa86a36];
  const span = T.bHalf + 2.6;
  let slot = 0;
  for (let x = T.canW + 0.9; x < span; x += 1.45, slot++) {
    for (const s of [-1, 1]) {
      const kind = (slot + (s > 0 ? 1 : 0)) % 4;
      if (kind === 0 || kind === 2) P.bench(b, s * x, PY, zProps, 0, benchColors[slot % 2]);
      else if (kind === 1) P.vending(b, s * x, PY, zProps - 0.12, 0, s > 0 ? 0xe04b3c : 0x3a7fd6);
      else P.bin(b, s * x, PY, zProps - 0.1);
    }
  }
  P.ticketBooth(b, 1.5, PY, T.zEdge - 0.25);
  for (const x of [-0.2, 0.35]) P.stanchion(b, x, PY, T.zEdge + 0.25);
  P.signBoard(b, -1.6, PY, T.zEdge + 0.45, 0.25);

  // ----- pedagang di ujung trotoar antrean dan di samping jalur ngetem -----
  const cartX = Math.max(bayX + 1.75, X + 0.35);
  const zQueue = (L.queueRowsZ[0] + L.queueRowsZ[1]) / 2;
  P.cart(b, -cartX, PY, zQueue - 0.05, 0.08, { body: 0x3a86c8, awning: [0x4a9be0, 0x3a86c8] });
  P.cart(b, cartX + 0.1, PY, zQueue, -0.1, { body: 0x3fa39a, awning: [0xe8743b, 0xf5efe2], small: true });
  const sideCartX = Math.max(bayX, lotX) + 1.3;
  const zIsland = (zLaneBot + zBayBot) / 2 - 0.1;
  P.cart(b, -sideCartX, PY, zIsland, Math.PI / 2 - 0.05, { body: 0xb9783f, awning: [0xe0453a, 0xf7f3ea] });
  P.cart(b, sideCartX, PY, zIsland, -Math.PI / 2 + 0.05, { body: 0xc98a4a, awning: [0xf2b632, 0xf7f3ea] });
  // pot tanaman + lampu di pulau trotoar samping jalur ngetem
  if (lotX - bayX > 0.75) {
    for (const s of [-1, 1]) {
      const ix = s * (bayX + lotX) / 2;
      P.pot(b, ix, PY, zBayBot - 0.45);
      P.lamp(b, ix - s * 0.05, PY, zLaneBot + 0.4, s > 0 ? Math.PI : 0);
    }
  } else {
    for (const s of [-1, 1]) P.lamp(b, s * (X + 0.35), PY, zLaneBot + 0.35, s > 0 ? Math.PI : 0);
  }

  // ----- trotoar samping: pohon dalam bak, motor parkir, pembatas -----
  const treeX = lotX + 0.72;
  const sideLen = zLotBot - zBayBot;
  const nTrees = Math.max(2, Math.round(sideLen / 2.3));
  for (let i = 0; i < nTrees; i++) {
    const z = zBayBot + ((i + 0.62) * sideLen) / nTrees;
    P.tree(b, -treeX, PY, z, 0.9 + rng.next() * 0.16, rng);
    if (i > 0) P.tree(b, treeX, PY, z + 0.25, 0.9 + rng.next() * 0.16, rng);
  }
  // pangkalan ojek di kanan atas
  const motorColors = [0xd83a3a, 0x2f6fd0, 0x2b2d33, 0x2f9a5a, 0xe8a52a];
  for (let i = 0; i < 3; i++) P.motor(b, treeX + 0.05 + (i % 2) * 0.12, PY, zBayBot + 0.45 + i * 0.5, Math.PI / 2 + (rng.next() - 0.5) * 0.3, motorColors[i]);
  P.barrier(b, -treeX - 0.75, PY, zBayBot + sideLen * 0.48, Math.PI / 2 + 0.1);
  P.barrier(b, -treeX - 0.8, PY, zBayBot + sideLen * 0.48 + 1.0, Math.PI / 2 - 0.08);
  P.parkingSign(b, -treeX - 0.1, PY, zBayBot + 0.5);
  P.lamp(b, lotX + 0.3, PY, zLotBot - 0.9, Math.PI);
  P.lamp(b, -lotX - 0.3, PY, zBayBot + sideLen * 0.55, 0);
  for (let i = 0; i < 2; i++) P.motor(b, treeX + 1.3 + i * 0.45, PY, zBayBot + sideLen * 0.6 + i * 0.1, 0.15 - i * 0.3, motorColors[3 + i]);

  // ----- trotoar bawah + taman -----
  const nBottom = Math.max(3, Math.round((sideX * 2) / 2.0));
  for (let i = 0; i < nBottom; i++) {
    const x = -sideX + ((i + 0.5) * sideX * 2) / nBottom + (rng.next() - 0.5) * 0.3;
    P.tree(b, x, PY, zLotBot + 1.05 + (rng.next() - 0.5) * 0.2, 0.95 + rng.next() * 0.18, rng);
  }
  for (let x = -sideX - 4; x <= sideX + 4; x += 1.25) {
    const z = zGrass + 0.5 + rng.next() * 0.5;
    const r = rng.next();
    if (r < 0.22) P.palm(b, x, PY, z + 0.5, 0.85 + rng.next() * 0.3, rng);
    else if (r < 0.75) P.bush(b, x, PY, z, 0.8 + rng.next() * 0.5, rng, true);
    else P.bush(b, x, PY, z + 0.2, 1.1, rng, false);
  }
  // rumput di kiri-kanan: pohon dan semak
  for (const s of [-1, 1]) {
    for (let z = zLaneBot + 0.8; z < zGrass; z += 1.7) {
      const x = s * (sideX + 0.8 + rng.next() * 0.8);
      if (rng.next() < 0.4) P.palm(b, x, PY, z, 0.9 + rng.next() * 0.3, rng);
      else P.tree(b, x, PY, z, 1 + rng.next() * 0.25, rng, false);
      P.bush(b, s * (sideX + 2.6 + rng.next()), PY, z + 0.8, 1, rng, rng.next() < 0.5);
    }
    // palem di samping gedung
    for (let i = 0; i < 4; i++) P.palm(b, s * (T.bHalf + 0.9 + i * 1.5 + rng.next() * 0.4), PY, zBack - 0.9 - (i % 2) * 1.1, 1 + rng.next() * 0.3, rng);
    for (let i = 0; i < 4; i++) P.bush(b, s * (T.bHalf + 0.7 + i * 1.3), PY, zBack - 0.35, 0.9, rng, i % 2 === 0);
  }

  const statics = meshFromParts(b.build(), { castShadow: true, receiveShadow: true });
  group.add(statics);
  const marks = meshFromParts(m.build(), { castShadow: false, receiveShadow: true });
  group.add(marks);
  statics.children.concat(marks.children).forEach((c) => own(c.geometry));

  // ----- papan nama terminal -----
  const signTex = own(
    textTexture(terminalName.toUpperCase(), { width: 1024, height: 144, bg: "#1b7a55", color: "#ffffff", font: '800 84px "Baloo 2", system-ui, sans-serif', border: "#f4fff9", radius: 20, shadow: "rgba(0,0,0,.35)" }),
  );
  const signW = Math.min(T.canW * 2 - 0.9, 5.2);
  const signH = signW * (144 / 1024);
  const sign = new THREE.Mesh(own(new THREE.PlaneGeometry(signW, signH)), own(new THREE.MeshBasicMaterial({ map: signTex, transparent: true })));
  sign.position.set(0, 1.5, T.zEdge + 0.62);
  sign.rotation.x = -0.5;
  const back = new THREE.Mesh(own(new THREE.BoxGeometry(signW + 0.06, signH + 0.06, 0.06)), own(new THREE.MeshLambertMaterial({ color: 0x14583d })));
  back.position.set(0, 1.5, T.zEdge + 0.62);
  back.rotation.x = -0.5;
  back.translateZ(-0.04);
  back.castShadow = true;
  group.add(back, sign);
  // papan kecil nama terminal di dinding sayap
  const shortName = terminalName.replace(/^Terminal\s+/i, "").toUpperCase();
  const tagTex = own(textTexture(shortName, { width: 512, height: 96, bg: "#e2894a", color: "#fff6e6", font: '800 56px "Baloo 2", system-ui, sans-serif', radius: 14 }));
  const tagMat = own(new THREE.MeshBasicMaterial({ map: tagTex, transparent: true }));
  const tagGeo = own(new THREE.PlaneGeometry(1.5, 0.28));
  for (const s of [-1, 1]) {
    const tag = new THREE.Mesh(tagGeo, tagMat);
    tag.position.set(s * (T.canW + 1.6), 1.2, L.terminalZ + 0.17);
    tag.rotation.x = -0.25;
    group.add(tag);
  }

  // ----- slot ngetem terkunci (slot ke-6 dibuka lewat iklan) -----
  const lockedMat = own(new THREE.MeshBasicMaterial({ color: 0x15171c, transparent: true, opacity: 0.38, depthWrite: false }));
  const lockedGeo = own(new THREE.PlaneGeometry(SLOT_SPACING - 0.05, 2.14));
  const plusTex = own(textTexture("+1", { width: 128, height: 128, bg: "#f08a3c", color: "#ffffff", font: '800 84px "Baloo 2", system-ui, sans-serif', radius: 26, border: "#ffb574" }));
  const plusMat = own(new THREE.MeshBasicMaterial({ map: plusTex, transparent: true }));
  const plusGeo = own(new THREE.PlaneGeometry(0.62, 0.62));
  const bays = [];
  for (let i = 0; i < MAX_SLOTS; i++) {
    const p = L.slotPos(i);
    const shadeMesh = new THREE.Mesh(lockedGeo, lockedMat);
    shadeMesh.rotation.x = -Math.PI / 2;
    shadeMesh.position.set(p.x, 0.02, p.z);
    const plus = new THREE.Mesh(plusGeo, plusMat);
    plus.rotation.x = -Math.PI / 2;
    plus.position.set(p.x, 0.03, p.z);
    shadeMesh.visible = plus.visible = false;
    group.add(shadeMesh, plus);
    bays.push({ shade: shadeMesh, plus });
  }

  function setUnlockedSlots(n) {
    bays.forEach((bay, i) => {
      bay.shade.visible = bay.plus.visible = i >= n;
    });
  }

  // ----- orang-orang (pedagang diam, pejalan kaki bolak-balik) -----
  const npcs = [];
  const stand = (x, z, rotY, s = rng.int(0, 400)) => {
    const p = createNpc(s);
    p.position.set(x, PY, z);
    p.rotation.y = rotY;
    group.add(p);
    return p;
  };
  const walk = (x0, z0, x1, z1, speed = 0.55) => {
    const p = stand(x0, z0, 0);
    npcs.push({ root: p, body: p.userData.body, a: { x: x0, z: z0 }, b: { x: x1, z: z1 }, len: Math.hypot(x1 - x0, z1 - z0), speed: speed * (0.85 + rng.next() * 0.3), t: rng.next() * 2, phase: rng.next() * 6 });
  };
  stand(-cartX, zQueue - 0.6, Math.PI + 0.1); // penjual di belakang gerobak
  stand(cartX + 0.1, zQueue - 0.55, Math.PI - 0.1);
  stand(-sideCartX - 0.6, zIsland, -Math.PI / 2);
  stand(sideCartX + 0.6, zIsland, Math.PI / 2);
  stand(-sideCartX + 0.15, zIsland + 0.75, 0.4); // pembeli
  stand(1.5, T.zEdge - 0.72, Math.PI); // petugas loket
  stand(0.9, T.zEdge + 0.5, 2.6);
  stand(-1.15, T.zEdge + 0.55, -2.7);
  stand(T.canW + 0.9, zProps + 0.42, Math.PI + 0.3);
  stand(-T.canW - 2.4, zProps + 0.45, Math.PI - 0.4);
  const walkX = lotX + 1.55;
  walk(-walkX, zBayBot + 0.6, -walkX - 0.2, zLotBot + 0.4);
  walk(-walkX - 0.9, zLotBot - 0.5, -walkX - 0.7, zBayBot + 1.2);
  walk(walkX + 0.1, zLotBot + 0.3, walkX - 0.1, zBayBot + 2.0);
  walk(walkX + 0.9, zBayBot + 1.6, walkX + 0.8, zLotBot - 0.2);
  walk(-lotX + 0.5, zLotBot + 0.45, lotX - 0.5, zLotBot + 0.5);
  walk(lotX + 0.5, zLotBot + 1.75, -lotX - 0.5, zLotBot + 1.7);
  walk(-T.bHalf - 2, T.zEdge + 0.95, -T.canW - 0.5, T.zEdge + 1.0);
  walk(T.bHalf + 2, T.zEdge + 0.98, T.canW + 0.4, T.zEdge + 0.92);

  // Pejalan kaki mondar-mandir di jalurnya.
  function update(dt, time) {
    for (const n of npcs) {
      n.t += (dt * n.speed) / n.len;
      const cycle = n.t % 2;
      const k = cycle < 1 ? cycle : 2 - cycle;
      n.root.position.x = n.a.x + (n.b.x - n.a.x) * k;
      n.root.position.z = n.a.z + (n.b.z - n.a.z) * k;
      const dir = cycle < 1 ? 1 : -1;
      n.root.rotation.y = Math.atan2(-(n.b.x - n.a.x) * dir, -(n.b.z - n.a.z) * dir);
      n.body.position.y = Math.abs(Math.sin(time * 9 + n.phase)) * 0.035;
      n.body.rotation.z = Math.sin(time * 9 + n.phase) * 0.05;
    }
  }

  function dispose() {
    owned.forEach((o) => o.dispose());
  }

  return { group, setUnlockedSlots, update, dispose };
}
