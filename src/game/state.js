// Aturan inti Ngetem. Tidak bergantung pada grafik, jadi bisa diuji di Node.
//
// Koordinat parkiran: col 0..cols-1 (kiri ke kanan), row 0..rows-1
// (row 0 paling dekat terminal). Angkot disimpan sebagai sel kepala
// (bagian depan) + arah hadap + panjang.

export const DIRS = {
  N: { dc: 0, dr: -1 },
  S: { dc: 0, dr: 1 },
  E: { dc: 1, dr: 0 },
  W: { dc: -1, dr: 0 },
};

export function carCells(car) {
  const d = DIRS[car.dir];
  const cells = [];
  for (let k = 0; k < car.len; k++) {
    cells.push([car.col - d.dc * k, car.row - d.dr * k]);
  }
  return cells;
}

export function inBounds(cols, rows, c, r) {
  return c >= 0 && c < cols && r >= 0 && r < rows;
}

// Sel-sel di depan angkot sampai tepi parkiran.
export function exitPath(car, cols, rows) {
  const d = DIRS[car.dir];
  const path = [];
  let c = car.col + d.dc;
  let r = car.row + d.dr;
  while (inBounds(cols, rows, c, r)) {
    path.push([c, r]);
    c += d.dc;
    r += d.dr;
  }
  return path;
}

export const SLOT = { ARRIVING: "arriving", READY: "ready", DEPARTING: "departing" };

export class Game {
  constructor(level) {
    this.level = level;
    this.cols = level.cols;
    this.rows = level.rows;
    this.capacity = level.capacity;
    this.cars = new Map(level.cars.map((c) => [c.id, { ...c }]));
    this.queue = level.queue.slice();
    this.queueIndex = 0;
    this.slots = new Array(level.slots).fill(null);
    this.grid = new Array(this.cols * this.rows).fill(-1);
    for (const car of this.cars.values()) {
      for (const [c, r] of carCells(car)) this.grid[r * this.cols + c] = car.id;
    }
    this.moves = 0;
  }

  occupant(c, r) {
    return this.grid[r * this.cols + c];
  }

  // Angkot pertama yang menghalangi, beserta jumlah sel kosong sebelum penghalang.
  blockerOf(carId) {
    const car = this.cars.get(carId);
    const path = exitPath(car, this.cols, this.rows);
    for (let i = 0; i < path.length; i++) {
      const occ = this.occupant(path[i][0], path[i][1]);
      if (occ !== -1) return { blockerId: occ, freeCells: i };
    }
    return null;
  }

  freeSlotIndex() {
    return this.slots.findIndex((s) => s === null);
  }

  // Pemain mengetuk angkot.
  tap(carId) {
    const car = this.cars.get(carId);
    if (!car || this.status() !== "playing") return { type: "ignored" };
    const blocker = this.blockerOf(carId);
    if (blocker) return { type: "blocked", ...blocker };
    const slotIndex = this.freeSlotIndex();
    if (slotIndex === -1) return { type: "noSlot" };

    for (const [c, r] of carCells(car)) this.grid[r * this.cols + c] = -1;
    this.cars.delete(carId);
    this.slots[slotIndex] = {
      carId,
      type: car.type,
      seats: 0,
      state: SLOT.ARRIVING,
      arrivedAt: this.moves,
    };
    this.moves++;
    return { type: "exit", slotIndex, car };
  }

  markReady(slotIndex) {
    const s = this.slots[slotIndex];
    if (s && s.state === SLOT.ARRIVING) s.state = SLOT.READY;
  }

  // Dipanggil setelah animasi berangkat selesai.
  release(slotIndex) {
    const s = this.slots[slotIndex];
    if (s && s.state === SLOT.DEPARTING) this.slots[slotIndex] = null;
  }

  addSlot() {
    this.slots.push(null);
    return this.slots.length - 1;
  }

  frontType() {
    return this.queueIndex < this.queue.length ? this.queue[this.queueIndex] : null;
  }

  remainingPassengers() {
    return this.queue.length - this.queueIndex;
  }

  // Satu penumpang terdepan naik ke angkot siap yang warnanya sama
  // (angkot yang datang paling awal didahulukan).
  boardOne() {
    const front = this.frontType();
    if (front === null) return null;
    let best = -1;
    for (let i = 0; i < this.slots.length; i++) {
      const s = this.slots[i];
      if (!s || s.state !== SLOT.READY || s.type !== front || s.seats >= this.capacity) continue;
      if (best === -1 || s.arrivedAt < this.slots[best].arrivedAt) best = i;
    }
    if (best === -1) return null;
    const s = this.slots[best];
    s.seats++;
    const passengerIndex = this.queueIndex++;
    const departs = s.seats >= this.capacity;
    if (departs) s.state = SLOT.DEPARTING;
    return { slotIndex: best, carId: s.carId, type: s.type, seats: s.seats, passengerIndex, departs };
  }

  hasPendingAnimation() {
    return this.slots.some((s) => s && s.state !== SLOT.READY);
  }

  status() {
    if (this.queueIndex >= this.queue.length) return "won";
    if (this.slots.some((s) => s === null)) return "playing";
    if (this.hasPendingAnimation()) return "playing";
    const front = this.frontType();
    const canBoard = this.slots.some((s) => s.type === front && s.seats < this.capacity);
    return canBoard ? "playing" : "lost";
  }
}
