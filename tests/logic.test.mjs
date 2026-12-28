import { test } from "node:test";
import assert from "node:assert/strict";
import { Game, carCells, inBounds } from "../src/game/state.js";
import { generateLevel, levelParams, LEVEL_COUNT, CAPACITY } from "../src/game/levels.js";
import { createRng } from "../src/game/rng.js";
import { settle, smartWinRate } from "../src/game/solver.js";

function playSolution(level) {
  const game = new Game(level);
  for (const id of level.solution) {
    while (game.freeSlotIndex() === -1) {
      const before = game.remainingPassengers();
      settle(game);
      if (game.remainingPassengers() === before) return game; // macet
    }
    const res = game.tap(id);
    assert.equal(res.type, "exit", `level ${level.n}: angkot ${id} harus bisa keluar`);
    settle(game);
  }
  settle(game);
  return game;
}

function playRandom(level, seed) {
  const rng = createRng(seed);
  const game = new Game(level);
  for (let guard = 0; guard < 500 && game.status() === "playing"; guard++) {
    const movable = [...game.cars.keys()].filter((id) => !game.blockerOf(id));
    if (movable.length === 0 || game.freeSlotIndex() === -1) break;
    game.tap(rng.pick(movable));
    settle(game);
  }
  return game.status();
}

test("level deterministik: generate dua kali hasilnya sama", () => {
  assert.deepEqual(generateLevel(7), generateLevel(7));
});

test("semua level valid: angkot tidak tumpang tindih dan jumlah penumpang pas", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const lv = generateLevel(n);
    const seen = new Set();
    for (const car of lv.cars) {
      for (const [c, r] of carCells(car)) {
        assert.ok(inBounds(lv.cols, lv.rows, c, r), `level ${n}: angkot keluar batas`);
        const key = `${c},${r}`;
        assert.ok(!seen.has(key), `level ${n}: tumpang tindih di ${key}`);
        seen.add(key);
      }
    }
    assert.equal(lv.queue.length, lv.cars.length * CAPACITY, `level ${n}: jumlah penumpang`);
    const target = levelParams(n).targetCars;
    assert.ok(lv.cars.length >= Math.ceil(target * 0.85), `level ${n}: angkot terlalu sedikit (${lv.cars.length}/${target})`);
  }
});

test("kesulitan naik: level awal mudah, level sulit lebih berat dari level biasa", () => {
  const rate = (n) => smartWinRate(generateLevel(n));
  assert.equal(rate(1), 1);
  assert.equal(rate(3), 1);
  const lateAvg = (rate(26) + rate(27) + rate(28)) / 3;
  assert.ok(lateAvg < 0.7, `level akhir terlalu mudah (${lateAvg})`);
  for (const n of [15, 20, 25]) assert.ok(rate(n) < rate(n - 1), `level ${n} harus lebih sulit dari ${n - 1}`);
});

test("semua 30 level bisa diselesaikan dengan 5 jalur", () => {
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const game = playSolution(generateLevel(n));
    assert.equal(game.status(), "won", `level ${n} tidak bisa diselesaikan`);
  }
});

test("level awal mudah, level akhir menantang untuk pemain asal-asalan", () => {
  const winRate = (n) => {
    let wins = 0;
    for (let s = 0; s < 40; s++) if (playRandom(generateLevel(n), s + 1) === "won") wins++;
    return wins / 40;
  };
  const early = winRate(1);
  const late = (winRate(25) + winRate(29) + winRate(30)) / 3;
  console.log(`  peluang menang acak: level 1 = ${(early * 100).toFixed(0)}%, level 25/29/30 = ${(late * 100).toFixed(0)}%`);
  assert.equal(early, 1);
  assert.ok(late < 0.8, "level akhir terlalu mudah");
});

test("angkot terhalang tidak bisa keluar dan tidak mengubah state", () => {
  const lv = generateLevel(12);
  const game = new Game(lv);
  const blocked = [...game.cars.keys()].find((id) => game.blockerOf(id));
  assert.ok(blocked !== undefined);
  const res = game.tap(blocked);
  assert.equal(res.type, "blocked");
  assert.ok(game.cars.has(blocked));
  assert.equal(game.freeSlotIndex(), 0);
});

test("kalah saat semua jalur penuh dan penumpang terdepan tidak punya angkot", () => {
  const level = {
    n: 0, cols: 6, rows: 1, capacity: 2, slots: 2,
    cars: [
      { id: 0, col: 0, row: 0, dir: "N", len: 1, type: 1 },
      { id: 1, col: 1, row: 0, dir: "N", len: 1, type: 1 },
      { id: 2, col: 2, row: 0, dir: "N", len: 1, type: 0 },
    ],
    queue: [0, 0, 1, 1, 1, 1],
  };
  const game = new Game(level);
  game.tap(0);
  game.tap(1);
  settle(game);
  assert.equal(game.status(), "lost");
  game.addSlot();
  assert.equal(game.status(), "playing");
  game.tap(2);
  settle(game);
  assert.equal(game.status(), "won");
});
