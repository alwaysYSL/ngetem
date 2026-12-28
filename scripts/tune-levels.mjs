// Memilih seed terbaik untuk tiap level supaya kesulitan naik bertahap.
// Hasilnya ditulis ke src/game/level-seeds.js. Jalankan ulang kalau aturan
// atau parameter level berubah:  node scripts/tune-levels.mjs
import { writeFileSync } from "node:fs";
import { generateLevel, levelParams, LEVEL_COUNT } from "../src/game/levels.js";
import { smartWinRate } from "../src/game/solver.js";

const CANDIDATES = 16;

// Target peluang menang untuk pemain simulasi.
export function targetWinRate(n) {
  if (n <= 4) return 1;
  let t = n <= 9 ? 1 - (n - 4) * 0.04 : 0.78 - ((n - 10) / 20) * 0.43;
  if (levelParams(n).hard) t -= 0.2;
  return Math.max(0.1, t);
}

const seeds = {};
const report = [];
for (let n = 1; n <= LEVEL_COUNT; n++) {
  const target = targetWinRate(n);
  let best = null;
  for (let k = 0; k < CANDIDATES; k++) {
    const seed = n * 7919 + 13 + k * 104729;
    const level = generateLevel(n, seed);
    const rate = smartWinRate(level);
    // Utamakan selisih dengan target, lalu jumlah angkot (lebih padat lebih menarik).
    const cost = Math.abs(rate - target) - level.cars.length * 0.002;
    if (!best || cost < best.cost) best = { seed, rate, cost, cars: level.cars.length };
  }
  seeds[n] = best.seed;
  report.push(
    `${String(n).padStart(2)} target=${(target * 100).toFixed(0).padStart(3)}%  hasil=${(best.rate * 100).toFixed(0).padStart(3)}%  angkot=${best.cars}${levelParams(n).hard ? "  SULIT" : ""}`,
  );
}

const body = `// Dibuat otomatis oleh scripts/tune-levels.mjs. Jangan diedit manual.\nexport const LEVEL_SEEDS = ${JSON.stringify(seeds, null, 2)};\n`;
writeFileSync(new URL("../src/game/level-seeds.js", import.meta.url), body);
console.log(report.join("\n"));
