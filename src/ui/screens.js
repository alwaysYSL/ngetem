// Isi tiap layar UI. Layar dibangun ulang setiap kali mode berubah atau ukuran
// layar berubah; nilai yang sering berubah (penumpang, kursi) digambar ulang
// per node. Ukuran dasar dirancang untuk layar 390 x 760 lalu diskalakan.
import * as THREE from "three";
import { UILayer } from "./layer.js";
import { PALETTE, INK, chunky, label, wrapLines, panel, roadSign, ribbon, star, icon, logo, sunburst, rounded } from "./art.js";
import { ANGKOT_TYPES } from "../game/types.js";
import { CITIES, LEVEL_COUNT, LEVELS_PER_CITY } from "../game/levels.js";

const hex = (n) => "#" + n.toString(16).padStart(6, "0");
const CONFETTI = [0xff5a4d, 0xffc62e, 0x4fc3ff, 0x6fdc5a, 0xb26bff, 0xff8fc7];

export function createUI(actions) {
  const ui = new UILayer();
  let k = 1; // skala terhadap rancangan 390 x 760
  let safe = { top: 0, bottom: 0 };
  let current = null;
  let data = {};
  const hud = {};
  const seats = new Map();
  let hintNode = null;
  let toastNode = null;
  let toastTime = 0;

  const W = () => ui.width;
  const H = () => ui.height;

  // ---------- potongan yang dipakai berulang ----------
  function button(id, x, y, w, h, color, onTap, { text, size = h * 0.4, sub, iconName } = {}) {
    const c = PALETTE[color];
    return ui.add({
      id, x, y, w: w * k, h: h * k, onTap,
      draw: (ctx, pw, ph) => {
        ctx.scale(k, k);
        const bw = pw / k;
        const bh = ph / k;
        chunky(ctx, 0, 0, bw, bh, c);
        const mid = bh * 0.45;
        if (!text) return icon(ctx, iconName, bw / 2, mid, bh * 0.46, { ink: c.ink });
        ctx.font = `800 ${size}px "Baloo 2", sans-serif`;
        const iw = iconName ? size * 1.05 : 0;
        const gap = iconName ? size * 0.4 : 0;
        const tw = Math.min(ctx.measureText(text).width, bw - iw - gap - 20);
        const left = (bw - tw - iw - gap) / 2;
        const ty = sub ? mid - size * 0.25 : mid;
        if (iconName) icon(ctx, iconName, left + iw / 2, ty, iw, { ink: c.ink });
        label(ctx, text, left + iw + gap + tw / 2, ty, size, { ink: c.ink, maxWidth: tw + 2 });
        if (sub) label(ctx, sub, bw / 2, mid + size * 0.6, size * 0.5, { ink: c.ink, line: size * 0.1, maxWidth: bw - 24, drop: false });
      },
    });
  }

  function dim(alpha = 0.62) {
    const node = ui.add({
      id: "dim", x: W() / 2, y: H() / 2, w: W(), h: H(), pad: 0, res: 0.1, block: true,
      draw: (ctx, w, h) => {
        ctx.fillStyle = `rgba(14,22,44,${alpha})`;
        ctx.fillRect(0, 0, w, h);
      },
    });
    ui.fadeIn(node);
    return node;
  }

  function board(id, x, y, w, h, draw) {
    return ui.add({
      id, x, y, w: w * k, h: h * k, pad: 30 * k, block: true,
      draw: (ctx) => {
        ctx.scale(k, k);
        draw(ctx, w, h);
      },
    });
  }

  function title(text, y, w = 280) {
    const node = board("title", W() / 2, y, w, 64, (ctx, bw, bh) => ribbon(ctx, bw, bh, text, 28));
    ui.popIn(node);
    return node;
  }

  // ---------- HUD ----------
  function drawCounter(ctx) {
    ctx.scale(k, k);
    chunky(ctx, 0, 0, 92, 46, PALETTE.cream, { r: 23 });
    icon(ctx, "person", 23, 21, 24, { color: "#3a9ee6" });
    label(ctx, String(data.passengers), 60, 21, 23, { color: "#fff", ink: "#7a4a18", maxWidth: 46 });
  }

  function buildHud(onPause = () => actions.pause()) {
    const top = safe.top + 10 * k;
    button("pause", 36 * k, top + 25 * k, 50, 50, "orange", onPause, { iconName: "pause" });
    hud.counter = ui.add({ id: "counter", x: W() - 56 * k, y: top + 24 * k, w: 92 * k, h: 46 * k, draw: drawCounter });
    ui.add({
      id: "city", x: W() / 2, y: top + 66 * k, w: 236 * k, h: 30 * k,
      draw: (ctx) => {
        ctx.scale(k, k);
        roadSign(ctx, 0, 0, 236, 30, data.city, 13.5);
      },
    });
    hud.level = ui.add({
      id: "level", x: W() / 2, y: top + 27 * k, w: 186 * k, h: 52 * k,
      draw: (ctx) => {
        ctx.scale(k, k);
        ribbon(ctx, 186, 52, data.hard ? `LEVEL ${data.level} · SULIT` : `LEVEL ${data.level}`, data.hard ? 19 : 24, data.hard ? PALETTE.navy : PALETTE.red);
      },
    });
  }

  function buildHint() {
    const node = ui.add({
      id: "hint", x: W() / 2, y: H() - safe.bottom - 36 * k, w: 320 * k, h: 44 * k,
      draw: (ctx) => {
        ctx.scale(k, k);
        chunky(ctx, 0, 0, 320, 44, PALETTE.navy, { r: 22 });
        label(ctx, "Ketuk angkot yang jalannya kosong", 160, 19, 15.5, { ink: PALETTE.navy.ink, maxWidth: 296 });
      },
    });
    ui.animate((t) => {
      node.dy = Math.sin(t * 4) * 3 * k;
      return hintNode !== node;
    });
    hintNode = node;
  }

  // ---------- menu ----------
  function menu() {
    ui.add({
      id: "shade", x: W() / 2, y: H() / 2, w: W(), h: H(), pad: 0, res: 0.25, block: true,
      draw: (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        [[0, "rgba(40,140,225,.95)"], [0.3, "rgba(90,180,240,.45)"], [0.45, "rgba(255,255,255,0)"], [0.6, "rgba(30,20,5,0)"], [1, "rgba(30,20,5,.7)"]].forEach(([a, c]) => g.addColorStop(a, c));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
    });
    button("sound", W() - 36 * k, safe.top + 36 * k, 50, 50, "cream", actions.toggleSound, { iconName: data.sound ? "sound" : "sound-off" });
    const lg = board("logo", W() / 2, safe.top + 150 * k, 360, 170, logo);
    ui.popIn(lg);
    const y0 = H() - safe.bottom - 200 * k;
    const play = button("play", W() / 2, y0, 270, 92, "green", actions.play, { text: "MAIN", size: 38, sub: data.playSub, iconName: "play" });
    const levels = button("levels", W() / 2 - 69 * k, y0 + 96 * k, 132, 66, "cream", actions.levels, { text: "Level", size: 21, iconName: "grid" });
    const garage = button("garage", W() / 2 + 69 * k, y0 + 96 * k, 132, 66, "orange", actions.garage, { text: "Garasi", size: 21, iconName: "angkot" });
    ui.add({
      id: "note", x: W() / 2, y: H() - safe.bottom - 24 * k, w: 250 * k, h: 20 * k,
      draw: (ctx) => {
        ctx.scale(k, k);
        label(ctx, "Prototipe v0.1 · tanpa iklan", 125, 10, 12, { line: 3, drop: false });
      },
    });
    [play, levels, garage].forEach((n, i) => ui.popIn(n, 0.08 + i * 0.07));
    ui.animate((t) => {
      lg.dy = Math.sin(t * 2) * 4 * k;
      if (t > 0.6 && ui.pressed !== play) play.scale = 1 + Math.sin(t * 4) * 0.025;
      return false;
    });
  }

  // ---------- pilih level ----------
  function levels() {
    ui.add({
      id: "bg", x: W() / 2, y: H() / 2, w: W(), h: H(), pad: 0, res: 0.25, block: true,
      draw: (ctx, w, h) => {
        const g = ctx.createLinearGradient(0, 0, 0, h);
        g.addColorStop(0, "#3d9be6");
        g.addColorStop(1, "#1d4f8c");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      },
    });
    const top = safe.top + 44 * k;
    title("PILIH LEVEL", top);
    const rowH = 92 * k;
    const y0 = top + 56 * k + Math.max(0, (H() - safe.bottom - top - 140 * k - rowH * CITIES.length) / 2);
    CITIES.forEach((city, row) => {
      const sign = board(`city-${row}`, W() / 2, y0 + row * rowH, 150, 22, (ctx, w, h) => roadSign(ctx, 0, 0, w, h, city.name, 12));
      ui.popIn(sign, row * 0.03);
      for (let col = 0; col < LEVELS_PER_CITY; col++) {
        const n = row * LEVELS_PER_CITY + col + 1;
        const locked = n > data.unlocked;
        const hard = n >= 10 && n % 5 === 0;
        const c = locked ? PALETTE.grey : hard ? PALETTE.navy : n === data.unlocked ? PALETTE.green : PALETTE.cream;
        const cell = ui.add({
          id: `lv-${n}`, x: W() / 2 + (col - 2) * 67 * k, y: y0 + row * rowH + 45 * k, w: 58 * k, h: 60 * k, pad: 8 * k,
          onTap: locked ? null : () => actions.startLevel(n),
          block: true,
          draw: (ctx) => {
            ctx.scale(k, k);
            chunky(ctx, 0, 0, 58, 60, c, { r: 15 });
            if (locked) return icon(ctx, "lock", 29, 26, 24, { ink: c.ink });
            label(ctx, String(n), 29, 21, 24, { ink: c.ink });
            const got = data.stars[n] || 0;
            for (let i = 0; i < 3; i++) star(ctx, 14 + i * 15, i === 1 ? 42 : 40, 7, i < got);
          },
        });
        ui.popIn(cell, row * 0.03 + col * 0.02);
      }
    });
    button("back", W() / 2, H() - safe.bottom - 40 * k, 180, 54, "cream", actions.back, { text: "Kembali", size: 20, iconName: "prev" });
  }

  // ---------- garasi ----------
  function garage() {
    title("GARASI", safe.top + 46 * k, 250);
    const bottom = H() - safe.bottom;
    button("back", W() / 2, bottom - 44 * k, 200, 56, "cream", actions.back, { text: "Kembali", size: 21, iconName: "home" });
    const cy = bottom - 160 * k;
    hud.card = board("card", W() / 2, cy, 360, 148, (ctx, w, h) => {
      const i = data.garage;
      const t = ANGKOT_TYPES[i];
      panel(ctx, w, h);
      label(ctx, t.name, w / 2, 37, 27, { color: hex(t.body), ink: INK });
      label(ctx, `${t.origin} · kode ${t.code}`, w / 2, 64, 13, { color: "#1c7a6c", line: 0 });
      wrapLines(ctx, t.trait, 13, w - 130).slice(0, 3).forEach((line, j) => label(ctx, line, w / 2, 84 + j * 15, 13, { color: "#6b5330", line: 0 }));
      ANGKOT_TYPES.forEach((type, j) => {
        ctx.beginPath();
        ctx.arc(w / 2 + (j - 2.5) * 16, h - 17 - 8, j === i ? 6 : 4, 0, Math.PI * 2);
        ctx.fillStyle = j === i ? hex(type.body) : "#d8c49a";
        ctx.fill();
      });
    });
    button("prev", W() / 2 - 150 * k, cy, 46, 52, "orange", () => actions.garageGo(-1), { iconName: "prev" });
    button("next", W() / 2 + 150 * k, cy, 46, 52, "orange", () => actions.garageGo(1), { iconName: "next" });
  }

  // ---------- jeda ----------
  function pause() {
    buildHud(() => actions.resume());
    dim();
    const y = H() / 2;
    const p = board("panel", W() / 2, y + 16 * k, 300, 340, panel);
    ui.popIn(p);
    title("ISTIRAHAT", y - 156 * k);
    const items = [
      ["resume", "green", actions.resume, "Lanjut", "play"],
      ["restart", "orange", actions.restart, "Ulangi level", null],
      ["pause-levels", "cream", actions.levels, "Pilih level", "grid"],
    ];
    items.forEach(([id, color, fn, text, iconName], i) => ui.popIn(button(id, W() / 2, y + (-80 + i * 70) * k, 224, 60, color, fn, { text, size: 21, iconName }), 0.05 + i * 0.05));
    ui.popIn(button("pause-menu", W() / 2 - 44 * k, y + 136 * k, 62, 56, "cream", actions.home, { iconName: "home" }), 0.2);
    ui.popIn(button("sound", W() / 2 + 44 * k, y + 136 * k, 62, 56, "cream", actions.toggleSound, { iconName: data.sound ? "sound" : "sound-off" }), 0.22);
  }

  // ---------- menang ----------
  function confetti() {
    const count = 110;
    const mesh = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, depthTest: false, transparent: true }), count);
    mesh.renderOrder = 1000;
    mesh.frustumCulled = false;
    const bits = Array.from({ length: count }, (_, i) => {
      mesh.setColorAt(i, new THREE.Color(CONFETTI[i % CONFETTI.length]));
      return { x: Math.random() * W(), y: H() + Math.random() * H() * 0.7, v: (90 + Math.random() * 130) * k, sway: Math.random() * 6, spin: 2 + Math.random() * 6 };
    });
    const dummy = new THREE.Object3D();
    const place = (t) => {
      bits.forEach((b, i) => {
        dummy.position.set(b.x + Math.sin(t * 2 + b.sway) * 18 * k, b.y - b.v * t, 0);
        dummy.rotation.set(t * b.spin, 0, t * b.spin * 0.6 + b.sway);
        dummy.scale.set(8 * k, 13 * k, 1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    };
    place(0);
    ui.addObject(mesh);
    ui.animate((t) => {
      place(t);
      mesh.visible = t < 9;
      return t >= 9;
    });
  }

  function bigTitle(lines, y, color) {
    const node = board("big-title", W() / 2, y, 340, 130, (ctx, w) => lines.forEach((line, i) => label(ctx, line, w / 2, 34 + i * 58, 58, { color, line: 12 })));
    ui.popIn(node, 0.05);
    return node;
  }

  function win() {
    buildHud(null);
    dim();
    const y = H() / 2;
    const rays = board("rays", W() / 2, y - 150 * k, 420, 420, sunburst);
    rays.block = false;
    ui.animate((t) => {
      rays.rotation = t * 0.35;
      return false;
    });
    bigTitle(["SETORAN", "LUNAS!"], y - 188 * k, "#ffd23a");
    ui.popIn(board("panel", W() / 2, y + 70 * k, 310, 286, panel));
    for (let i = 0; i < 3; i++) {
      const r = i === 1 ? 37 : 30;
      const s = board(`star-${i}`, W() / 2 + (i - 1) * 76 * k, y + (i === 1 ? -20 : -8) * k, 80, 80, (ctx) => star(ctx, 40, 40, r, i < data.winStars));
      ui.popIn(s, 0.3 + i * 0.18);
    }
    ui.add({
      id: "win-text", x: W() / 2, y: y + 44 * k, w: 280 * k, h: 24 * k,
      draw: (ctx) => {
        ctx.scale(k, k);
        label(ctx, data.winText, 140, 12, 14, { color: "#7a5a2c", line: 0, maxWidth: 270 });
      },
    });
    ui.popIn(button("next-level", W() / 2, y + 98 * k, 240, 64, "green", actions.next, { text: data.nextText, size: 22, iconName: "next" }), 0.5);
    ui.popIn(button("win-levels", W() / 2, y + 168 * k, 190, 52, "cream", actions.levels, { text: "Pilih level", size: 18, iconName: "grid" }), 0.6);
    confetti();
  }

  // ---------- kalah ----------
  function lose() {
    buildHud(null);
    dim();
    const y = H() / 2;
    bigTitle(["MACET", "TOTAL!"], y - 160 * k, "#aee0ff");
    const extra = data.canExtra;
    const p = board("panel", W() / 2, y + 62 * k, 310, extra ? 236 : 160, panel);
    ui.popIn(p);
    const top = y + (extra ? -23 : 12) * k;
    ui.add({
      id: "lose-text", x: W() / 2, y: top, w: 280 * k, h: 24 * k,
      draw: (ctx) => {
        ctx.scale(k, k);
        label(ctx, data.loseText, 140, 12, 14, { color: "#7a5a2c", line: 0, maxWidth: 270 });
      },
    });
    if (extra) ui.popIn(button("extra-slot", W() / 2, y + 43 * k, 246, 78, "orange", actions.extraSlot, { text: "+1 JALUR", size: 27, sub: "Nanti lewat iklan · prototipe: gratis" }), 0.25);
    ui.popIn(button("retry", W() / 2, y + (extra ? 122 : 88) * k, 220, 62, "red", actions.restart, { text: "Ulangi level", size: 22 }), 0.35);
  }

  const SCREENS = {
    menu,
    levels,
    garage,
    pause,
    win,
    lose,
    play() {
      buildHud();
      if (data.hint) buildHint();
    },
  };

  function rebuild() {
    ui.clear();
    seats.clear();
    hintNode = null;
    toastNode = null;
    SCREENS[current]?.();
  }

  return {
    layer: ui,
    resize(width, height, ratio) {
      const css = getComputedStyle(document.body);
      safe = { top: parseFloat(css.paddingTop) || 0, bottom: parseFloat(css.paddingBottom) || 0 };
      k = Math.min(1.7, width / 390, height / 760);
      ui.resize(width, height, ratio);
      if (current) {
        rebuild();
        ui.update(10); // layar yang sama: jangan putar ulang animasi masuk
      }
    },
    show(name, values) {
      current = name;
      data = { ...data, ...values };
      rebuild();
    },
    setPassengers(n) {
      if (data.passengers === n) return;
      data.passengers = n;
      if (hud.counter && ui.nodes.includes(hud.counter)) {
        hud.counter.redraw();
        ui.punch(hud.counter, 0.1);
      }
    },
    setGarage(i) {
      data.garage = i;
      if (current !== "garage") return;
      hud.card.redraw();
      ui.punch(hud.card, 0.04);
    },
    hideHint() {
      data.hint = false;
      if (hintNode) hintNode.visible = false;
      hintNode = null;
    },
    toast(text) {
      if (!toastNode || !ui.nodes.includes(toastNode)) {
        toastNode = ui.add({
          id: "toast", x: W() / 2, y: H() - safe.bottom - 92 * k, w: 270 * k, h: 46 * k, order: 900,
          draw: (ctx) => {
            ctx.scale(k, k);
            chunky(ctx, 0, 0, 270, 46, PALETTE.red, { r: 23 });
            label(ctx, data.toast, 135, 20, 17, { ink: PALETTE.red.ink, maxWidth: 246 });
          },
        });
      }
      data.toast = text;
      toastNode.redraw();
      toastNode.visible = true;
      ui.popIn(toastNode);
      toastTime = 1.3;
    },
    // Gelembung "x/8" di atas angkot yang ngetem. list: [{key, x, y, text, color}]
    setSeats(list) {
      const used = new Set();
      for (const item of list) {
        used.add(item.key);
        let entry = seats.get(item.key);
        if (!entry) {
          entry = { text: item.text };
          entry.node = ui.add({
            id: `seat-${item.key}`, w: 44 * k, h: 26 * k, pad: 8 * k, order: -1,
            draw: (ctx) => {
              ctx.scale(k, k);
              rounded(ctx, 0, 0, 44, 26, 13);
              ctx.fillStyle = "#fff8e6";
              ctx.fill();
              ctx.lineWidth = 3.5;
              ctx.strokeStyle = item.color;
              ctx.stroke();
              label(ctx, entry.text, 22, 13, 14, { color: INK, line: 0 });
            },
          });
          seats.set(item.key, entry);
          ui.popIn(entry.node);
        } else if (entry.text !== item.text) {
          entry.text = item.text;
          entry.node.redraw();
          ui.punch(entry.node, 0.22);
        }
        entry.node.x = item.x;
        entry.node.y = item.y;
      }
      for (const [key, entry] of seats) {
        if (used.has(key)) continue;
        entry.node.visible = false;
      }
    },
    update(dt) {
      ui.update(dt);
      if (toastTime > 0 && (toastTime -= dt) <= 0 && toastNode) toastNode.visible = false;
    },
    busy: () => ui.pressed !== null,
    levelCount: LEVEL_COUNT,
  };
}
