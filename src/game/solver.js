// Pemain simulasi untuk menguji dan menyetel kesulitan level.
import { Game } from "./state.js";
import { createRng } from "./rng.js";

// Selesaikan semua boarding yang bisa terjadi (animasi dianggap instan).
export function settle(game) {
  let progressed = true;
  while (progressed) {
    progressed = false;
    for (let i = 0; i < game.slots.length; i++) game.markReady(i);
    let ev;
    while ((ev = game.boardOne())) {
      progressed = true;
      if (ev.departs) game.release(ev.slotIndex);
    }
  }
}

// "Pemain cerdas sederhana": melihat beberapa penumpang terdepan dan memilih
// angkot yang bisa keluar dengan warna yang paling cepat dibutuhkan.
export function smartPlay(level, seed, lookahead = 12) {
  const rng = createRng(seed);
  const game = new Game(level);
  for (let guard = 0; guard < 1000 && game.status() === "playing"; guard++) {
    const movable = [...game.cars.keys()].filter((id) => !game.blockerOf(id));
    if (!movable.length || game.freeSlotIndex() === -1) break;
    const upcoming = game.queue.slice(game.queueIndex, game.queueIndex + lookahead);
    const score = (id) => {
      const k = upcoming.indexOf(game.cars.get(id).type);
      return k === -1 ? 1000 + rng.next() : k + rng.next() * 0.5;
    };
    movable.sort((a, b) => score(a) - score(b));
    game.tap(movable[0]);
    settle(game);
  }
  return game.status() === "won";
}

export function smartWinRate(level, plays = 60) {
  let wins = 0;
  for (let s = 1; s <= plays; s++) if (smartPlay(level, s)) wins++;
  return wins / plays;
}
