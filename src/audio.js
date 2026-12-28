// Efek suara sintetis (tanpa file audio). Nanti bisa diganti rekaman asli:
// klakson "tin tin", kenek teriak, mesin angkot.
let ctx = null;
let enabled = true;

function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx.state === "suspended") ctx.resume();
  return ctx;
}

function tone({ freq, type = "square", start = 0, dur = 0.1, vol = 0.12, slide = 0 }) {
  const a = ac();
  if (!a || !enabled) return;
  const t0 = a.currentTime + start;
  const osc = a.createOscillator();
  const g = a.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slide) osc.frequency.linearRampToValueAtTime(freq + slide, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(a.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

export const sfx = {
  unlock() {
    ac();
  },
  setEnabled(v) {
    enabled = v;
  },
  get enabled() {
    return enabled;
  },
  click() {
    tone({ freq: 660, type: "triangle", dur: 0.05, vol: 0.08 });
  },
  go() {
    tone({ freq: 220, type: "sawtooth", dur: 0.18, vol: 0.05, slide: 140 });
  },
  horn() {
    // "tin tin!"
    for (const s of [0, 0.16]) {
      tone({ freq: 415, type: "square", start: s, dur: 0.11, vol: 0.06 });
      tone({ freq: 523, type: "square", start: s, dur: 0.11, vol: 0.05 });
    }
  },
  board(seat) {
    tone({ freq: 520 + seat * 45, type: "triangle", dur: 0.06, vol: 0.07 });
  },
  depart() {
    tone({ freq: 140, type: "sawtooth", dur: 0.45, vol: 0.05, slide: 220 });
  },
  full() {
    tone({ freq: 880, type: "triangle", dur: 0.08, vol: 0.08 });
    tone({ freq: 1175, type: "triangle", start: 0.08, dur: 0.12, vol: 0.08 });
  },
  win() {
    [523, 659, 784, 1047].forEach((f, i) => tone({ freq: f, type: "triangle", start: i * 0.11, dur: 0.18, vol: 0.09 }));
  },
  lose() {
    [392, 330, 262].forEach((f, i) => tone({ freq: f, type: "triangle", start: i * 0.16, dur: 0.22, vol: 0.08 }));
  },
};
