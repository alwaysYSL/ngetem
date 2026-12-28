// Tata letak dunia (dalam unit 3D). Murni hitungan, tanpa three.js.
//
//   z kecil (atas layar)  : gedung terminal
//                           kanopi kaca + bangku, kios
//                           trotoar + antrean penumpang
//                           jalur berangkat
//                           jalur ngetem (slot)
//                           jalan keliling parkiran
//   z besar (bawah layar) : parkiran angkot
import { DIRS, carCells } from "../game/state.js";

export const MAX_SLOTS = 6;
export const SLOT_SPACING = 1.18;
export const RING = 0.65; // jarak garis tengah jalan keliling dari tepi parkiran

export function createLayout(cols, rows) {
  const halfW = cols / 2;
  const L = {
    cols,
    rows,
    lotLeft: -halfW,
    lotRight: halfW,
    lotTop: 0,
    lotBottom: rows,
    ringTop: -RING,
    ringBottom: rows + RING,
    ringLeft: -halfW - RING,
    ringRight: halfW + RING,
    slotZ: -2.15,
    laneZ: -3.65,
    sidewalkZ0: -4.25, // tepi trotoar di sisi jalur berangkat
    sidewalkY: 0.07, // tinggi permukaan trotoar
    queueRowsZ: [-4.7, -5.28],
    plazaZ: -6.45, // tepi depan kanopi terminal
    terminalZ: -7.5, // dinding depan gedung terminal
  };
  L.slotsHalfSpan = ((MAX_SLOTS - 1) / 2) * SLOT_SPACING + 0.6;
  L.lotHalfW = halfW + RING + 0.55; // tepi aspal di sekeliling parkiran
  L.bayHalfW = L.slotsHalfSpan + 0.3; // tepi aspal jalur ngetem
  L.roadHalfW = Math.max(L.lotHalfW, L.bayHalfW);
  L.worldHalfW = L.roadHalfW + 1.25; // setengah lebar yang selalu terlihat di layar

  L.cellCenter = (c, r) => ({ x: c - halfW + 0.5, z: r + 0.5 });

  L.carCenter = (car) => {
    const cells = carCells(car);
    let x = 0;
    let z = 0;
    for (const [c, r] of cells) {
      const p = L.cellCenter(c, r);
      x += p.x;
      z += p.z;
    }
    return { x: x / cells.length, z: z / cells.length };
  };

  L.slotPos = (i) => ({ x: (i - (MAX_SLOTS - 1) / 2) * SLOT_SPACING, z: L.slotZ });

  // Rute dari posisi angkot di parkiran ke slot ngetem.
  L.exitRoute = (car, slotIndex) => {
    const start = L.carCenter(car);
    const d = DIRS[car.dir];
    const slot = L.slotPos(slotIndex);
    const pts = [];
    if (car.dir === "N") {
      pts.push({ x: start.x, z: L.ringTop });
    } else if (car.dir === "E" || car.dir === "W") {
      const sideX = d.dc > 0 ? L.ringRight : L.ringLeft;
      pts.push({ x: sideX, z: start.z }, { x: sideX, z: L.ringTop });
    } else {
      // keluar ke bawah, lalu memutar lewat sisi terdekat
      const sideX = Math.abs(start.x - L.ringLeft) < Math.abs(start.x - L.ringRight) ? L.ringLeft : L.ringRight;
      pts.push({ x: start.x, z: L.ringBottom }, { x: sideX, z: L.ringBottom }, { x: sideX, z: L.ringTop });
    }
    pts.push({ x: slot.x, z: L.ringTop }, { x: slot.x, z: slot.z });
    return { start, points: dedupe([start, ...pts]) };
  };

  L.departRoute = (slotIndex) => {
    const s = L.slotPos(slotIndex);
    return [s, { x: s.x, z: L.laneZ }, { x: -L.worldHalfW - 14, z: L.laneZ }];
  };

  // Jarak maju saat angkot menabrak penghalang.
  L.bumpDistance = (freeCells) => freeCells + 0.06;

  // Posisi penumpang ke-k di antrean (k=0 terdepan, paling kanan baris pertama).
  const perRow = Math.floor(((L.slotsHalfSpan + 0.3) * 2) / 0.36);
  L.queueVisible = perRow * 2;
  L.queuePos = (k) => {
    const row = Math.floor(k / perRow);
    const i = k % perRow;
    const x0 = L.slotsHalfSpan + 0.1;
    const x = row === 0 ? x0 - i * 0.36 : -x0 + 0.18 + i * 0.36;
    return { x, z: L.queueRowsZ[Math.min(row, 1)], facing: row === 0 ? 1 : -1 };
  };

  // Area yang wajib terlihat kamera (dekorasi di luarnya boleh terpotong).
  const viewHalfW = Math.max(halfW + RING + 0.6, L.slotsHalfSpan + 0.4);
  L.bounds = () => ({
    minX: -viewHalfW,
    maxX: viewHalfW,
    minZ: L.terminalZ - 0.4, // bingkai kamera sama dengan versi awal
    maxZ: L.ringBottom + 0.6,
  });

  return L;
}

function dedupe(points) {
  const out = [];
  for (const p of points) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(last.x - p.x, last.z - p.z) > 1e-6) out.push(p);
  }
  return out;
}
