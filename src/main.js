import * as THREE from "three";
import { Game, DIRS } from "./game/state.js";
import { generateLevel, LEVEL_COUNT, LEVELS_PER_CITY, CITIES, BASE_SLOTS } from "./game/levels.js";
import { ANGKOT_TYPES } from "./game/types.js";
import { createAngkot, createHitProxy, createDirectionArrow } from "./render/angkot.js";
import { Crowd, passengerSpec } from "./render/people.js";
import { buildWorld } from "./render/world.js";
import { createLayout, MAX_SLOTS } from "./render/layout.js";
import { Animator, ease, followPath } from "./tween.js";
import { sfx } from "./audio.js";
import { loadProgress, saveProgress } from "./progress.js";
import { setupRenderer, makeLights, applyEnvironment } from "./render/stage.js";
import { createUI } from "./ui/screens.js";

const params = new URLSearchParams(location.search);
const BOARD_INTERVAL = 0.075;
const PITCH = THREE.MathUtils.degToRad(58);
const YAW = { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 };

// ---------- renderer & scene ----------
const canvas = document.getElementById("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
// Resolusi render diturunkan otomatis kalau HP tidak kuat (lihat tunePixelRatio).
let pixelRatio = Math.min(window.devicePixelRatio || 1, 2);
renderer.setPixelRatio(pixelRatio);
setupRenderer(renderer);
applyEnvironment(renderer);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6fb24a);
const sun = makeLights(scene);
const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 300);
const crowd = new Crowd();
scene.add(crowd.mesh);

// ---------- state ----------
const S = {
  mode: "menu",
  progress: loadProgress(),
  levelN: 1,
  level: null,
  game: null,
  layout: null,
  world: null,
  group: null,
  lotCars: new Map(),
  slotCars: new Array(MAX_SLOTS).fill(null),
  passengers: new Map(),
  hintRings: [],
  anim: new Animator(),
  boardTimer: 0,
  flying: 0,
  usedExtra: false,
  endShown: false,
  paused: false,
  time: 0,
};
sfx.setEnabled(S.progress.sound);

// ---------- kamera ----------
function fitCamera(cam, bounds, { topPx = 20, bottomPx = 20, sidePx = 12, farHeight = 2.2 } = {}) {
  const w = window.innerWidth;
  const h = window.innerHeight;
  cam.aspect = w / h;
  cam.updateProjectionMatrix();
  const ndcTop = 1 - (topPx / h) * 2;
  const ndcBottom = -1 + (bottomPx / h) * 2;
  const ndcSide = 1 - (sidePx / w) * 2;
  const pts = [];
  for (const x of [bounds.minX, bounds.maxX]) {
    pts.push(new THREE.Vector3(x, 0, bounds.maxZ), new THREE.Vector3(x, farHeight, bounds.minZ), new THREE.Vector3(x, 0, bounds.minZ));
  }
  let cx = (bounds.minX + bounds.maxX) / 2;
  let cz = (bounds.minZ + bounds.maxZ) / 2;
  const v = new THREE.Vector3();
  const place = (d) => {
    cam.position.set(cx, Math.sin(PITCH) * d, cz + Math.cos(PITCH) * d);
    cam.lookAt(cx, 0, cz);
    cam.updateMatrixWorld();
  };
  const bbox = () => {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const p of pts) {
      v.copy(p).project(cam);
      minX = Math.min(minX, v.x); maxX = Math.max(maxX, v.x);
      minY = Math.min(minY, v.y); maxY = Math.max(maxY, v.y);
    }
    return { minX, maxX, minY, maxY };
  };
  for (let iter = 0; iter < 5; iter++) {
    let lo = 1, hi = 250;
    for (let i = 0; i < 32; i++) {
      const mid = (lo + hi) / 2;
      place(mid);
      const b = bbox();
      const fits = b.maxX - b.minX <= ndcSide * 2 && b.maxY - b.minY <= ndcTop - ndcBottom;
      if (fits) hi = mid; else lo = mid;
    }
    place(hi);
    const b = bbox();
    const delta = (b.maxY + b.minY) / 2 - (ndcTop + ndcBottom) / 2;
    const k = (bounds.maxZ - bounds.minZ) / Math.max(0.01, b.maxY - b.minY);
    cz -= delta * k * 0.9;
  }
}

function fitGameCamera() {
  if (!S.layout) return;
  const playing = S.mode === "play" || S.mode === "pause" || S.mode === "win" || S.mode === "lose";
  fitCamera(camera, S.layout.bounds(), { topPx: playing ? 92 : 40, bottomPx: playing ? 64 : 40 });
  const b = S.layout.bounds();
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  sun.position.set(cx - 8, 16, cz + 5);
  sun.target.position.set(cx, 0, cz);
  const ext = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.72 + 2;
  Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
  renderer.shadowMap.needsUpdate = true;
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  ui.resize(window.innerWidth, window.innerHeight, pixelRatio);
  fitGameCamera();
  if (garage.built) garage.fit();
}
window.addEventListener("resize", resize);

// ---------- level ----------
function clearLevel() {
  S.anim.clear();
  if (S.group) scene.remove(S.group);
  if (S.world) S.world.dispose();
  crowd.clear();
  S.lotCars.clear();
  S.passengers.clear();
  S.slotCars = new Array(MAX_SLOTS).fill(null);
  S.hintRings = [];
  S.flying = 0;
  S.boardTimer = 0;
}

function loadLevel(n, { animateIn = true } = {}) {
  clearLevel();
  S.levelN = n;
  S.level = generateLevel(n);
  S.game = new Game(S.level);
  S.layout = createLayout(S.level.cols, S.level.rows);
  S.usedExtra = false;
  S.endShown = false;
  S.group = new THREE.Group();
  scene.add(S.group);

  S.world = buildWorld(S.layout, S.level.city.terminal, n, crowd);
  S.world.setUnlockedSlots(BASE_SLOTS);
  S.group.add(S.world.group);

  S.level.cars.forEach((car, i) => {
    const root = createAngkot(car.type);
    const p = S.layout.carCenter(car);
    root.position.set(p.x, 0, p.z);
    root.rotation.y = YAW[car.dir];
    const hit = createHitProxy(car.len);
    hit.userData.carId = car.id;
    root.add(hit);
    const arrow = createDirectionArrow(car.type);
    root.add(arrow);
    S.group.add(root);
    S.lotCars.set(car.id, { root, hit, arrow, busy: false });
    if (animateIn) {
      root.position.y = 2.5;
      S.anim.tween({
        duration: 0.32, delay: 0.1 + i * 0.025, easing: ease.outCubic,
        update: (k) => (root.position.y = 2.5 * (1 - k)),
        done: () => squash(root, 0.1),
      });
    }
  });

  syncQueue(true);
  fitGameCamera();
  updateHints();
}

function syncQueue(initial = false) {
  const g = S.game;
  const L = S.layout;
  for (let k = 0; k < L.queueVisible; k++) {
    const idx = g.queueIndex + k;
    if (idx >= g.queue.length) break;
    let p = S.passengers.get(idx);
    const pos = L.queuePos(k);
    if (!p) {
      p = crowd.add(passengerSpec(g.queue[idx], (idx * 2654435761) >>> 7));
      p.position.set(pos.x, L.sidewalkY, pos.z);
      p.rotation.y = standYaw(pos);
      if (!initial) {
        p.scale.setScalar(0.01);
        S.anim.tween({ duration: 0.25, easing: ease.outBack, update: (t) => p.scale.setScalar(Math.max(0.01, t)) });
      }
      S.passengers.set(idx, p);
    }
    p.userData.target = pos;
  }
}

// Saat diam, penumpang menghadap jalan, sedikit menoleh ke arah antrean maju.
function standYaw(pos) {
  return Math.PI + 0.35 * pos.facing;
}

function updatePassengers(dt) {
  for (const p of S.passengers.values()) {
    const t = p.userData.target;
    if (!t) continue;
    const dx = t.x - p.position.x;
    const dz = t.z - p.position.z;
    const dist = Math.hypot(dx, dz);
    const body = p.userData.body;
    if (dist > 0.01) {
      const step = Math.min(dist, 2.6 * dt);
      p.position.x += (dx / dist) * step;
      p.position.z += (dz / dist) * step;
      p.rotation.y = Math.atan2(-dx, -dz);
      body.position.y = Math.abs(Math.sin(S.time * 16 + p.id)) * 0.05;
    } else {
      body.position.y = 0;
      p.rotation.y = standYaw(t);
    }
  }
}

// ---------- interaksi ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
canvas.addEventListener("pointerdown", (e) => {
  sfx.unlock();
  wake();
  if (ui.layer.pointerDown(e.clientX, e.clientY)) return;
  if (S.mode === "garage") garage.swipeStart = e.clientX;
  if (S.mode !== "play" || S.paused) return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects([...S.lotCars.values()].map((c) => c.hit), false);
  if (hits.length) tapCar(hits[0].object.userData.carId);
});

canvas.addEventListener("pointerup", (e) => {
  wake();
  ui.layer.pointerUp(e.clientX, e.clientY);
  if (S.mode === "garage" && garage.swipeStart !== null) {
    const dx = e.clientX - garage.swipeStart;
    if (Math.abs(dx) > 40) garage.go(dx < 0 ? 1 : -1);
  }
  garage.swipeStart = null;
});
canvas.addEventListener("pointercancel", () => {
  ui.layer.cancel();
  garage.swipeStart = null;
});

function tapCar(id) {
  const entry = S.lotCars.get(id);
  if (!entry || entry.busy) return;
  const res = S.game.tap(id);
  if (res.type === "blocked") return bump(id, res);
  if (res.type === "noSlot") {
    ui.toast("Jalur ngetem penuh!");
    sfx.horn();
    return shake(entry.root);
  }
  if (res.type !== "exit") return;

  S.lotCars.delete(id);
  entry.root.remove(entry.hit);
  entry.root.remove(entry.arrow);
  const slotIndex = res.slotIndex;
  const slot = { root: entry.root, carId: id, type: res.car.type, seats: 0, label: false };
  S.slotCars[slotIndex] = slot;
  sfx.go();
  entry.root.position.y = 0;
  const route = S.layout.exitRoute(res.car, slotIndex);
  followPath(S.anim, entry.root, route.points, {
    speed: 11,
    done: () => {
      entry.root.rotation.y = 0;
      S.game.markReady(slotIndex);
      squash(entry.root, 0.1);
      slot.label = true;
    },
  });
  updateHints();
  ui.hideHint();
}

function bump(id, res) {
  const entry = S.lotCars.get(id);
  const car = S.game.cars.get(id);
  const d = DIRS[car.dir];
  const dist = S.layout.bumpDistance(res.freeCells);
  const ox = entry.root.position.x;
  const oz = entry.root.position.z;
  entry.busy = true;
  S.anim.tween({
    duration: 0.06 + dist * 0.05, easing: (t) => t * t,
    update: (k) => entry.root.position.set(ox + d.dc * dist * k, 0, oz + d.dr * dist * k),
    done: () => {
      sfx.horn();
      const blocker = S.lotCars.get(res.blockerId);
      if (blocker) shake(blocker.root);
      S.anim.tween({
        duration: 0.22 + dist * 0.04, easing: ease.outCubic,
        update: (k) => entry.root.position.set(ox + d.dc * dist * (1 - k), 0, oz + d.dr * dist * (1 - k)),
        done: () => (entry.busy = false),
      });
    },
  });
}

function shake(root) {
  const body = root.userData.body;
  S.anim.tween({ duration: 0.35, update: (k) => (body.rotation.z = Math.sin(k * 40) * 0.07 * (1 - k)), done: () => (body.rotation.z = 0) });
}

function squash(root, amount) {
  const body = root.userData.body;
  S.anim.tween({
    duration: 0.25,
    update: (k) => {
      const s = Math.sin(k * Math.PI) * amount;
      body.scale.set(1 + s * 0.5, 1 - s, 1 + s * 0.5);
    },
    done: () => body.scale.set(1, 1, 1),
  });
}

// ---------- boarding & berangkat ----------
function updateBoarding(dt) {
  S.boardTimer += dt;
  while (S.boardTimer >= BOARD_INTERVAL) {
    S.boardTimer -= BOARD_INTERVAL;
    const ev = S.game.boardOne();
    if (!ev) {
      S.boardTimer = 0;
      break;
    }
    onBoard(ev);
  }
}

function onBoard(ev) {
  const p = S.passengers.get(ev.passengerIndex);
  S.passengers.delete(ev.passengerIndex);
  const slot = S.slotCars[ev.slotIndex];
  const to = S.layout.slotPos(ev.slotIndex);
  syncQueue();
  ui.setPassengers(S.game.remainingPassengers());
  if (!p) return;
  p.userData.target = null;
  const from = p.position.clone();
  S.flying++;
  S.anim.tween({
    duration: 0.3, easing: ease.inOutQuad,
    update: (k) => {
      p.position.set(from.x + (to.x - from.x) * k, 0.1 + Math.sin(k * Math.PI) * 0.9 + k * 0.3, from.z + (to.z - from.z) * k);
      p.scale.setScalar(1 - k * 0.55);
    },
    done: () => {
      S.flying--;
      crowd.remove(p);
      slot.seats = ev.seats;
      sfx.board(ev.seats);
      squash(slot.root, 0.05);
      if (ev.departs) depart(ev.slotIndex, slot);
    },
  });
}

function depart(slotIndex, slot) {
  sfx.full();
  slot.label = false;
  S.anim.delay(0.18, () => {
    sfx.depart();
    let released = false;
    followPath(S.anim, slot.root, S.layout.departRoute(slotIndex), {
      speed: 12,
      onPoint: (seg) => {
        if (seg >= 1 && !released) {
          released = true;
          S.game.release(slotIndex);
          if (S.slotCars[slotIndex] === slot) S.slotCars[slotIndex] = null;
        }
      },
      done: () => S.group.remove(slot.root),
    });
  });
}

const projV = new THREE.Vector3();
const seatList = [];
function updateLabels() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  seatList.length = 0;
  if (S.mode === "play") {
    for (const slot of S.slotCars) {
      if (!slot?.label) continue;
      projV.set(slot.root.position.x, 1.35, slot.root.position.z).project(camera);
      seatList.push({
        key: slot.carId,
        x: ((projV.x + 1) / 2) * w,
        y: ((1 - projV.y) / 2) * h - 13,
        text: `${slot.seats}/${S.game.capacity}`,
        color: "#" + ANGKOT_TYPES[slot.type].body.toString(16).padStart(6, "0"),
      });
    }
  }
  ui.setSeats(seatList);
}

// ---------- petunjuk (level awal) ----------
const ringGeo = new THREE.RingGeometry(0.55, 0.72, 24);
const ringMat = new THREE.MeshBasicMaterial({ color: 0xffd166, transparent: true, opacity: 0.85, depthWrite: false });
function updateHints() {
  S.hintRings.forEach((r) => S.group.remove(r));
  S.hintRings = [];
  if (S.levelN > 2) return;
  for (const [id, entry] of S.lotCars) {
    if (S.game.blockerOf(id)) continue;
    const r = new THREE.Mesh(ringGeo, ringMat);
    r.rotation.x = -Math.PI / 2;
    r.scale.set(1, 1.5, 1);
    r.position.set(entry.root.position.x, 0.03, entry.root.position.z);
    if (entry.root.rotation.y !== 0 && Math.abs(entry.root.rotation.y) !== Math.PI) r.rotation.z = Math.PI / 2;
    S.group.add(r);
    S.hintRings.push(r);
  }
}

// ---------- menang / kalah ----------
function checkEnd() {
  if (S.mode !== "play" || S.endShown) return;
  const st = S.game.status();
  if (st === "won" && S.flying === 0 && S.slotCars.every((s) => s === null)) {
    S.endShown = true;
    S.anim.delay(0.4, showWin);
  } else if (st === "lost" && S.flying === 0) {
    S.endShown = true;
    S.anim.delay(0.5, showLose);
  }
}

function showWin() {
  const n = S.levelN;
  const stars = S.usedExtra ? 2 : 3;
  const p = S.progress;
  p.unlocked = Math.max(p.unlocked, Math.min(LEVEL_COUNT, n + 1));
  p.stars[n] = Math.max(p.stars[n] || 0, stars);
  if (n === LEVEL_COUNT) p.finished = true;
  saveProgress(p);
  sfx.win();
  setMode("win", {
    winStars: stars,
    winText: `Level ${n} selesai · ${S.level.queue.length} penumpang terangkut`,
    nextText: n < LEVEL_COUNT ? "Level berikutnya" : "Tamat! Ke menu",
  });
}

function showLose() {
  const canExtra = !S.usedExtra && S.game.slots.length < MAX_SLOTS;
  const left = S.game.cars.size + S.slotCars.filter(Boolean).length;
  sfx.lose();
  setMode("lose", { canExtra, loseText: `Jalur ngetem penuh · tinggal ${left} angkot lagi` });
}

// ---------- layar ----------
// Nilai yang ditampilkan UI, diambil dari keadaan game saat ini.
function uiValues() {
  const n = S.progress.unlocked;
  return {
    level: S.levelN,
    hard: S.level?.hard,
    city: S.level ? `${S.level.city.terminal} · ${S.level.city.name}` : "",
    passengers: S.game?.remainingPassengers() ?? 0,
    hint: S.levelN <= 2 && S.game?.moves === 0,
    unlocked: n,
    stars: S.progress.stars,
    sound: S.progress.sound,
    playSub: `Level ${n} · ${CITIES[Math.floor((n - 1) / LEVELS_PER_CITY)].name}`,
    garage: garage.index,
  };
}

function setMode(mode, extra) {
  S.mode = mode;
  S.paused = mode === "pause";
  if (mode === "garage") garage.show();
  else garage.hide();
  fitGameCamera();
  ui.show(mode, { ...uiValues(), ...extra });
  renderer.shadowMap.needsUpdate = true;
  wake();
}

function startLevel(n) {
  loadLevel(n);
  setMode("play");
}

// ---------- garasi (showroom satu angkot) ----------
const garage = (() => {
  const gScene = new THREE.Scene();
  gScene.background = new THREE.Color(0xffe2a6);
  const gSun = makeLights(gScene);
  const gCam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const SPACING = 4;
  const cars = [];
  const api = { built: false, scene: gScene, camera: gCam, active: false, index: 0, swipeStart: null };
  let camX = 0;

  function build() {
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 40), new THREE.MeshLambertMaterial({ color: 0xf6dca4 }));
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    gScene.add(floor);
    const platMat = new THREE.MeshLambertMaterial({ color: 0x5b6069 });
    const rimMat = new THREE.MeshLambertMaterial({ color: 0xf5c431 });
    ANGKOT_TYPES.forEach((t, i) => {
      const x = i * SPACING;
      const plat = new THREE.Mesh(new THREE.CylinderGeometry(1.35, 1.4, 0.14, 40), platMat);
      plat.position.set(x, 0.07, 0);
      plat.receiveShadow = true;
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(1.44, 1.5, 0.1, 40), rimMat);
      rim.position.set(x, 0.04, 0);
      gScene.add(rim, plat);
      const car = createAngkot(i);
      car.position.set(x, 0.14, 0);
      car.rotation.y = -2.3;
      gScene.add(car);
      cars.push(car);
    });
    gSun.position.set(-4, 10, 6);
    Object.assign(gSun.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 1, far: 40 });
    api.built = true;
  }

  api.go = (delta) => {
    api.index = (api.index + delta + ANGKOT_TYPES.length) % ANGKOT_TYPES.length;
    ui.setGarage(api.index);
    wake();
  };
  api.fit = () => {
    gCam.aspect = window.innerWidth / window.innerHeight;
    // jarak kamera supaya lebar sekitar 3.4 unit (angkot + panggung) muat di layar
    const halfH = Math.tan(THREE.MathUtils.degToRad(gCam.fov / 2));
    const halfW = halfH * gCam.aspect;
    gCam.userData.dist = Math.max(1.6 / halfW, 1.5 / halfH);
    gCam.updateProjectionMatrix();
  };
  api.show = () => {
    if (!api.built) build();
    api.active = true;
    camX = api.index * SPACING;
    api.fit();
  };
  api.hide = () => (api.active = false);
  api.update = (dt) => {
    const target = api.index * SPACING;
    camX += (target - camX) * Math.min(1, dt * 7);
    const d = gCam.userData.dist || 6;
    gCam.position.set(camX, d * 0.5, d * 0.866);
    gCam.lookAt(camX, 0.1, 1.1);
    cars[api.index].rotation.y += dt * 0.6;
  };

  return api;
})();

// ---------- UI ----------
function backToMenu() {
  if (S.levelN !== S.progress.unlocked || S.game?.moves) loadLevel(S.progress.unlocked, { animateIn: false });
  setMode("menu");
}

// Semua tombol berbunyi "klik" sebelum menjalankan aksinya.
const withClick = (actions) =>
  Object.fromEntries(Object.entries(actions).map(([key, fn]) => [key, (...args) => (sfx.click(), fn(...args))]));

const ui = createUI(
  withClick({
    play: () => startLevel(S.progress.unlocked),
    levels: () => setMode("levels"),
    garage: () => setMode("garage"),
    garageGo: (d) => garage.go(d),
    toggleSound: () => {
      S.progress.sound = !S.progress.sound;
      sfx.setEnabled(S.progress.sound);
      saveProgress(S.progress);
      setMode(S.mode);
    },
    back: backToMenu,
    home: () => {
      loadLevel(S.progress.unlocked, { animateIn: false });
      setMode("menu");
    },
    pause: () => setMode("pause"),
    resume: () => setMode("play"),
    restart: () => startLevel(S.levelN),
    startLevel: (n) => startLevel(n),
    next: () => {
      if (S.levelN < LEVEL_COUNT) return startLevel(S.levelN + 1);
      loadLevel(S.progress.unlocked, { animateIn: false });
      setMode("menu");
    },
    extraSlot: () => {
      S.usedExtra = true;
      const n = S.game.addSlot() + 1;
      S.world.setUnlockedSlots(n);
      S.endShown = false;
      setMode("play");
    },
  }),
);

// ---------- loop ----------
// Saat tidak ada yang bergerak cepat, render cukup 30 fps (hemat baterai).
let last = performance.now();
let awakeUntil = 0;
let skip = false;
const samples = { time: 0, frames: 0 };

function wake(seconds = 0.6) {
  awakeUntil = Math.max(awakeUntil, performance.now() + seconds * 1000);
}

function frame(now) {
  requestAnimationFrame(frame);
  const idle = now > awakeUntil && !S.anim.items.length && !S.flying && !garage.active;
  skip = idle && !skip;
  if (skip) return;
  const elapsed = (now - last) / 1000;
  last = now;
  tickOnce(Math.min(0.05, elapsed));
  if (!idle) tunePixelRatio(elapsed);
}

// Turunkan resolusi kalau rata-rata di bawah ~45 fps saat sedang bergerak.
function tunePixelRatio(elapsed) {
  if (elapsed > 0.2) return; // tab baru aktif lagi
  samples.time += elapsed;
  if (++samples.frames < 90) return;
  const average = samples.time / samples.frames;
  samples.time = samples.frames = 0;
  if (average > 0.022 && pixelRatio > 1) {
    pixelRatio = Math.max(1, pixelRatio - 0.25);
    renderer.setPixelRatio(pixelRatio); // UI tidak perlu dibangun ulang
  }
}

function tickOnce(dt, render = true) {
  S.time += dt;
  ui.update(dt);
  if (garage.active) {
    garage.update(dt);
    renderer.shadowMap.needsUpdate = true;
    if (render) renderer.render(garage.scene, garage.camera);
  } else {
    S.world?.update(dt, S.time);
    if (!S.paused) {
      // bayangan hanya dihitung ulang saat ada angkot yang bergerak
      if (S.anim.items.length) renderer.shadowMap.needsUpdate = true;
      S.anim.tick(dt);
      if (S.mode === "play" || S.mode === "win" || S.mode === "lose") updateBoarding(dt);
      updatePassengers(dt);
      checkEnd();
      const pulse = 0.55 + Math.sin(S.time * 6) * 0.3;
      ringMat.opacity = pulse;
    }
    updateLabels();
    if (render) {
      crowd.sync();
      renderer.render(scene, camera);
    }
  }
  if (render) ui.layer.render(renderer);
}

// ---------- mulai ----------
// Papan nama digambar ke canvas memakai font UI, jadi tunggu font siap dulu
// (maksimal 1,5 detik supaya game tetap jalan kalau font gagal dimuat).
const fontReady = document.fonts.load('800 32px "Baloo 2"').catch(() => {});
await Promise.race([fontReady, new Promise((r) => setTimeout(r, 1500))]);
const startN = Math.min(LEVEL_COUNT, Math.max(1, parseInt(params.get("level") || "0", 10) || S.progress.unlocked));
resize();
loadLevel(startN, { animateIn: params.has("level") });
setMode(params.has("level") ? "play" : params.get("screen") === "garage" ? "garage" : "menu");
requestAnimationFrame(frame);
fontReady.then(() => resize()); // gambar ulang UI kalau font telat datang

// Hook untuk pengujian otomatis (?debug=1)
if (params.has("debug")) {
  window.__ngetem = {
    S,
    renderer,
    camera,
    ui,
    tapCar,
    loadLevel,
    startLevel,
    setMode,
    // Majukan waktu game secara manual (untuk screenshot otomatis).
    step(seconds, fps = 30) {
      for (let i = 0; i < seconds * fps; i++) tickOnce(1 / fps, false);
    },
  };
}
