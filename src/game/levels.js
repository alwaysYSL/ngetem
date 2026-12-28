// Generator level yang dijamin bisa diselesaikan.
//
// Parkiran: angkot ditaruh satu per satu, dan setiap angkot baru hanya boleh
// ditaruh kalau jalan keluarnya kosong dari angkot yang SUDAH ada. Artinya
// urutan kebalikan dari urutan penaruhan selalu bisa dipakai untuk
// mengeluarkan semua angkot.
//
// Antrean: disusun dari urutan keluar tadi dengan "jendela" W angkot yang
// terbuka bersamaan. Selama jumlah jalur ngetem >= W, level pasti bisa
// diselesaikan. W makin besar = level makin sulit.

import { createRng } from "./rng.js";
import { carCells, exitPath, inBounds } from "./state.js";
import { TYPE_COUNT } from "./types.js";
import { LEVEL_SEEDS } from "./level-seeds.js";

export const CAPACITY = 8;
export const BASE_SLOTS = 5;
export const LEVELS_PER_CITY = 5;

export const CITIES = [
  { name: "Jakarta", terminal: "Terminal Kampung Rambutan" },
  { name: "Bogor", terminal: "Terminal Baranangsiang" },
  { name: "Bandung", terminal: "Terminal Leuwipanjang" },
  { name: "Yogyakarta", terminal: "Terminal Giwangan" },
  { name: "Surabaya", terminal: "Terminal Purabaya" },
  { name: "Padang", terminal: "Terminal Anak Air" },
];

export const LEVEL_COUNT = CITIES.length * LEVELS_PER_CITY; // 30

export function cityOf(n) {
  return CITIES[Math.min(CITIES.length - 1, Math.floor((n - 1) / LEVELS_PER_CITY))];
}

export function levelParams(n) {
  const cols = Math.min(7, 4 + Math.floor((n + 1) / 6));
  const rows = Math.min(9, 4 + Math.floor((n + 1) / 4));
  const targetCars = Math.min(Math.floor(cols * rows * 0.38), 3 + Math.floor(n * 0.9));
  const types = Math.min(TYPE_COUNT, 2 + Math.floor((n - 1) / 4));
  const hard = n >= 10 && n % 5 === 0;
  let window = n <= 2 ? 1 : n <= 8 ? 2 : 3;
  if (hard) window = 4;
  return { cols, rows, targetCars, types, window, hard };
}

const DIR_KEYS = ["N", "S", "E", "W"];

function placeCars(rng, cols, rows, target) {
  const grid = new Array(cols * rows).fill(-1);
  const cars = [];
  const occupied = (c, r) => grid[r * cols + c] !== -1;

  for (let attempt = 0; attempt < 6000 && cars.length < target; attempt++) {
    const car = {
      id: cars.length,
      col: rng.int(0, cols - 1),
      row: rng.int(0, rows - 1),
      dir: rng.pick(DIR_KEYS),
      len: 2,
    };
    const cells = carCells(car);
    if (!cells.every(([c, r]) => inBounds(cols, rows, c, r) && !occupied(c, r))) continue;
    if (exitPath(car, cols, rows).some(([c, r]) => occupied(c, r))) continue;
    for (const [c, r] of cells) grid[r * cols + c] = car.id;
    cars.push(car);
  }
  return cars;
}

function buildQueue(rng, exitOrderTypes, capacity, window) {
  const queue = [];
  const open = [];
  let next = 0;
  const refill = () => {
    while (open.length < window && next < exitOrderTypes.length) {
      open.push({ type: exitOrderTypes[next++], left: capacity });
    }
  };
  refill();
  while (open.length > 0) {
    const i = rng.int(0, open.length - 1);
    const o = open[i];
    const k = rng.int(1, Math.min(o.left, 3));
    for (let j = 0; j < k; j++) queue.push(o.type);
    o.left -= k;
    if (o.left === 0) {
      open.splice(i, 1);
      refill();
    }
  }
  return queue;
}

export function defaultSeed(n) {
  return LEVEL_SEEDS[n] ?? n * 7919 + 13;
}

export function generateLevel(n, seed = defaultSeed(n)) {
  const p = levelParams(n);
  const rng = createRng(seed);
  const cars = placeCars(rng, p.cols, p.rows, p.targetCars);

  // Jenis angkot dibagi rata supaya semua jenis yang tersedia muncul.
  const typePool = [];
  for (let i = 0; i < cars.length; i++) typePool.push(i % p.types);
  rng.shuffle(typePool);
  cars.forEach((car, i) => (car.type = typePool[i]));

  const exitOrder = cars.slice().reverse();
  const queue = buildQueue(rng, exitOrder.map((c) => c.type), CAPACITY, p.window);

  return {
    n,
    cols: p.cols,
    rows: p.rows,
    cars,
    queue,
    capacity: CAPACITY,
    slots: BASE_SLOTS,
    hard: p.hard,
    city: cityOf(n),
    solution: exitOrder.map((c) => c.id),
  };
}
