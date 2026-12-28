// Progres pemain disimpan di localStorage perangkat.
const KEY = "ngetem.progress.v1";

export function loadProgress() {
  try {
    const p = JSON.parse(localStorage.getItem(KEY) || "{}");
    return { unlocked: Math.max(1, p.unlocked | 0), sound: p.sound !== false, stars: p.stars || {} };
  } catch {
    return { unlocked: 1, sound: true, stars: {} };
  }
}

export function saveProgress(p) {
  try {
    localStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    // mode privat / penyimpanan penuh: abaikan
  }
}
