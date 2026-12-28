import * as THREE from "three";
import { Game, DIRS } from "./game/state.js";
import { generateLevel, LEVEL_COUNT, LEVELS_PER_CITY, CITIES, BASE_SLOTS } from "./game/levels.js";
import { ANGKOT_TYPES } from "./game/types.js";
import { createAngkot, createHitProxy, createDirectionArrow } from "./render/angkot.js";
import { createPassenger } from "./render/people.js";
import { buildWorld } from "./render/world.js";
import { createLayout, MAX_SLOTS } from "./render/layout.js";
import { Animator, ease, followPath } from "./tween.js";
import { sfx } from "./audio.js";
import { loadProgress, saveProgress } from "./progress.js";
import { setupRenderer, makeLights, applyEnvironment } from "./render/stage.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const BOARD_INTERVAL = 0.075;
const PITCH = THREE.MathUtils.degToRad(61);
const YAW = { N: 0, S: Math.PI, E: -Math.PI / 2, W: Math.PI / 2 };

// ---------- renderer & scene ----------
const canvas = $("scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
setupRenderer(renderer);
applyEnvironment(renderer);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x6fb24a);
const sun = makeLights(scene);
const camera = new THREE.PerspectiveCamera(26, 1, 1, 300);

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
function fitCamera(cam, bounds, { topPx = 20, bottomPx = 20, sidePx = 0, farHeight = 2.0 } = {}) {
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
  // Atap terminal boleh berada di belakang HUD, seperti di gambar referensi.
  fitCamera(camera, S.layout.bounds(), { topPx: playing ? 34 : 20, bottomPx: playing ? 10 : 0 });
  const b = S.layout.bounds();
  const cx = (b.minX + b.maxX) / 2;
  const cz = (b.minZ + b.maxZ) / 2;
  sun.position.set(cx - 8, 16, cz + 5);
  sun.target.position.set(cx, 0, cz);
  const ext = Math.max(b.maxX - b.minX, b.maxZ - b.minZ) * 0.72 + 2;
  Object.assign(sun.shadow.camera, { left: -ext, right: ext, top: ext, bottom: -ext, near: 1, far: 60 });
  sun.shadow.camera.updateProjectionMatrix();
}

function resize() {
  renderer.setSize(window.innerWidth, window.innerHeight, false);
  fitGameCamera();
  if (garage.built) garage.fit();
}
window.addEventListener("resize", resize);

// ---------- level ----------
function clearLevel() {
  S.anim.clear();
  if (S.group) scene.remove(S.group);
  if (S.world) S.world.dispose();
  $("labels").innerHTML = "";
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

  S.world = buildWorld(S.layout, S.level.city.terminal, n);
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
  updateHud();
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
      p = createPassenger(g.queue[idx], (idx * 2654435761) >>> 7);
      p.position.set(pos.x, L.sidewalkY, pos.z);
      p.rotation.y = standYaw(pos);
      if (!initial) {
        p.scale.setScalar(0.01);
        S.anim.tween({ duration: 0.25, easing: ease.outBack, update: (t) => p.scale.setScalar(Math.max(0.01, t)) });
      }
      S.group.add(p);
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
  if (S.mode !== "play" || S.paused) return;
  pointer.set((e.clientX / window.innerWidth) * 2 - 1, -(e.clientY / window.innerHeight) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hits = raycaster.intersectObjects([...S.lotCars.values()].map((c) => c.hit), false);
  if (hits.length) tapCar(hits[0].object.userData.carId);
});

function tapCar(id) {
  const entry = S.lotCars.get(id);
  if (!entry || entry.busy) return;
  const res = S.game.tap(id);
  if (res.type === "blocked") return bump(id, res);
  if (res.type === "noSlot") {
    toast("Jalur ngetem penuh!");
    sfx.horn();
    return shake(entry.root);
  }
  if (res.type !== "exit") return;

  S.lotCars.delete(id);
  entry.root.remove(entry.hit);
  entry.root.remove(entry.arrow);
  const slotIndex = res.slotIndex;
  const slot = { root: entry.root, carId: id, type: res.car.type, seats: 0, label: makeSeatLabel(res.car.type) };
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
      slot.label.classList.remove("hidden");
    },
  });
  updateHints();
  $("hint").classList.add("hidden");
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
  updateHud();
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
      S.group.remove(p);
      slot.seats = ev.seats;
      slot.label.textContent = `${ev.seats}/${S.game.capacity}`;
      sfx.board(ev.seats);
      squash(slot.root, 0.05);
      if (ev.departs) depart(ev.slotIndex, slot);
    },
  });
}

function depart(slotIndex, slot) {
  sfx.full();
  slot.label.remove();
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

function makeSeatLabel(type) {
  const el = document.createElement("div");
  el.className = "seat-label hidden";
  el.style.setProperty("--c", "#" + ANGKOT_TYPES[type].body.toString(16).padStart(6, "0"));
  el.textContent = `0/${S.game.capacity}`;
  $("labels").appendChild(el);
  return el;
}

const projV = new THREE.Vector3();
function updateLabels() {
  const w = window.innerWidth;
  const h = window.innerHeight;
  S.slotCars.forEach((slot, i) => {
    if (!slot || !slot.label.isConnected) return;
    projV.set(slot.root.position.x, 1.45, slot.root.position.z).project(camera);
    slot.label.style.left = `${((projV.x + 1) / 2) * w}px`;
    slot.label.style.top = `${((1 - projV.y) / 2) * h}px`;
  });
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

const STAR = '<svg viewBox="0 0 16 16" class="CLS"><polygon points="8,1 10.1,5.6 15,6 11.3,9.3 12.4,14.4 8,11.8 3.6,14.4 4.7,9.3 1,6 5.9,5.6" fill="FILL" stroke="STROKE" stroke-width="1" stroke-linejoin="round"/></svg>';
function starSvg(on, cls = "") {
  return STAR.replace("CLS", cls).replace("FILL", on ? "#ffbe0b" : "#e2e2e2").replace("STROKE", on ? "#c98300" : "#bbb");
}

function showWin() {
  const n = S.levelN;
  const stars = S.usedExtra ? 2 : 3;
  const p = S.progress;
  p.unlocked = Math.max(p.unlocked, Math.min(LEVEL_COUNT, n + 1));
  p.stars[n] = Math.max(p.stars[n] || 0, stars);
  if (n === LEVEL_COUNT) p.finished = true;
  saveProgress(p);
  $("win-stars").innerHTML = starSvg(true) + starSvg(true, "mid") + starSvg(stars === 3);
  $("win-text").textContent = `Level ${n} selesai · ${S.level.queue.length} penumpang terangkut`;
  $("btn-next").textContent = n < LEVEL_COUNT ? "Level berikutnya" : "Tamat! Kembali ke menu";
  sfx.win();
  setMode("win");
}

function showLose() {
  const canExtra = !S.usedExtra && S.game.slots.length < MAX_SLOTS;
  $("btn-extra-slot").classList.toggle("hidden", !canExtra);
  const left = S.game.cars.size + S.slotCars.filter(Boolean).length;
  $("lose-text").textContent = `Jalur ngetem penuh · tinggal ${left} angkot lagi`;
  sfx.lose();
  setMode("lose");
}

// ---------- HUD & layar ----------
function updateHud() {
  if (!S.game) return;
  const badge = $("hud-level");
  badge.textContent = S.level.hard ? `LEVEL ${S.levelN} · SULIT` : `LEVEL ${S.levelN}`;
  badge.classList.toggle("hard", S.level.hard);
  $("hud-city").textContent = `${S.level.city.terminal} · ${S.level.city.name}`;
  $("hud-passengers").querySelector("span").textContent = S.game.remainingPassengers();
}

let toastTimer = null;
function toast(text) {
  const el = $("toast");
  el.textContent = text;
  el.classList.remove("hidden");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.add("hidden"), 1300);
}

const SCREENS = ["menu", "levels", "garage", "pause", "win", "lose"];
function setMode(mode) {
  S.mode = mode;
  S.paused = mode === "pause";
  for (const s of SCREENS) $(`screen-${s}`).classList.toggle("hidden", s !== mode);
  const inGame = mode === "play" || mode === "pause" || mode === "win" || mode === "lose";
  $("hud").classList.toggle("hidden", !inGame);
  $("labels").classList.toggle("hidden", !inGame);
  $("hint").classList.toggle("hidden", !(mode === "play" && S.levelN <= 2 && S.game && S.game.moves === 0));
  if (mode === "garage") garage.show();
  else garage.hide();
  if (mode === "menu") refreshMenu();
  if (mode === "levels") buildLevelGrid();
  fitGameCamera();
}

function startLevel(n) {
  loadLevel(n);
  setMode("play");
}

function refreshMenu() {
  const n = S.progress.unlocked;
  $("play-sub").textContent = `Level ${n} · ${CITIES[Math.floor((n - 1) / LEVELS_PER_CITY)].name}`;
  $("btn-sound").textContent = `Suara: ${S.progress.sound ? "Nyala" : "Mati"}`;
}

function buildLevelGrid() {
  const grid = $("level-grid");
  grid.innerHTML = "";
  for (let n = 1; n <= LEVEL_COUNT; n++) {
    const b = document.createElement("button");
    const locked = n > S.progress.unlocked;
    const hard = n >= 10 && n % 5 === 0;
    b.className = `level-cell${locked ? " locked" : ""}${hard && !locked ? " hard" : ""}${(n - 1) % LEVELS_PER_CITY === 0 ? " city" : ""}`;
    if ((n - 1) % LEVELS_PER_CITY === 0) b.dataset.city = CITIES[(n - 1) / LEVELS_PER_CITY].name;
    const stars = S.progress.stars[n] || 0;
    b.innerHTML = `${n}<span class="s">${locked ? "" : "★".repeat(stars)}</span>`;
    b.disabled = locked;
    b.addEventListener("click", () => {
      sfx.click();
      startLevel(n);
    });
    grid.appendChild(b);
  }
}

// ---------- garasi (showroom satu angkot) ----------
const garage = (() => {
  const gScene = new THREE.Scene();
  gScene.background = new THREE.Color(0xffe2a6);
  const gSun = makeLights(gScene);
  const gCam = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const SPACING = 4;
  const cars = [];
  const api = { built: false, scene: gScene, camera: gCam, active: false, index: 0 };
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
    const dots = $("garage-dots");
    dots.innerHTML = ANGKOT_TYPES.map((t) => `<i style="--c:#${t.body.toString(16).padStart(6, "0")}"></i>`).join("");
    api.built = true;
  }

  function render() {
    const t = ANGKOT_TYPES[api.index];
    $("garage-name").innerHTML = `${t.name}<small>${t.origin} · kode ${t.code}</small>`;
    $("garage-trait").textContent = t.trait;
    [...$("garage-dots").children].forEach((d, i) => d.classList.toggle("on", i === api.index));
  }

  api.go = (delta) => {
    api.index = (api.index + delta + ANGKOT_TYPES.length) % ANGKOT_TYPES.length;
    render();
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
    render();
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

  // geser kiri/kanan untuk ganti angkot
  let sx = null;
  canvas.addEventListener("pointerdown", (e) => api.active && (sx = e.clientX));
  canvas.addEventListener("pointerup", (e) => {
    if (!api.active || sx === null) return;
    const dx = e.clientX - sx;
    if (Math.abs(dx) > 40) api.go(dx < 0 ? 1 : -1);
    sx = null;
  });
  return api;
})();

// ---------- tombol ----------
function on(id, fn) {
  $(id).addEventListener("click", () => {
    sfx.unlock();
    sfx.click();
    fn();
  });
}
on("btn-play", () => startLevel(S.progress.unlocked));
on("btn-levels", () => setMode("levels"));
on("btn-garage", () => setMode("garage"));
on("garage-prev", () => garage.go(-1));
on("garage-next", () => garage.go(1));
on("btn-sound", () => {
  S.progress.sound = !S.progress.sound;
  sfx.setEnabled(S.progress.sound);
  saveProgress(S.progress);
  refreshMenu();
});
document.querySelectorAll("[data-back]").forEach((b) =>
  b.addEventListener("click", () => {
    sfx.click();
    if (S.levelN !== S.progress.unlocked || S.game?.moves) loadLevel(S.progress.unlocked, { animateIn: false });
    setMode("menu");
  }),
);
on("btn-pause", () => setMode("pause"));
on("btn-resume", () => setMode("play"));
on("btn-restart", () => startLevel(S.levelN));
on("btn-pause-levels", () => setMode("levels"));
on("btn-pause-menu", () => {
  loadLevel(S.progress.unlocked, { animateIn: false });
  setMode("menu");
});
on("btn-next", () => {
  if (S.levelN < LEVEL_COUNT) startLevel(S.levelN + 1);
  else {
    loadLevel(S.progress.unlocked, { animateIn: false });
    setMode("menu");
  }
});
on("btn-win-levels", () => setMode("levels"));
on("btn-retry", () => startLevel(S.levelN));
on("btn-extra-slot", () => {
  S.usedExtra = true;
  const n = S.game.addSlot() + 1;
  S.world.setUnlockedSlots(n);
  S.endShown = false;
  setMode("play");
});

// ---------- loop ----------
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  tickOnce(dt);
  requestAnimationFrame(frame);
}

function tickOnce(dt, render = true) {
  S.time += dt;
  if (garage.active) {
    garage.update(dt);
    if (render) renderer.render(garage.scene, garage.camera);
  } else {
    S.world?.update(dt, S.time);
    if (!S.paused) {
      S.anim.tick(dt);
      if (S.mode === "play" || S.mode === "win" || S.mode === "lose") updateBoarding(dt);
      updatePassengers(dt);
      checkEnd();
      const pulse = 0.55 + Math.sin(S.time * 6) * 0.3;
      ringMat.opacity = pulse;
    }
    updateLabels();
    if (render) renderer.render(scene, camera);
  }
}

// ---------- mulai ----------
// Papan nama digambar ke canvas memakai font UI, jadi tunggu font siap dulu
// (maksimal 1,5 detik supaya game tetap jalan kalau font gagal dimuat).
await Promise.race([document.fonts.load('800 32px "Baloo 2"').catch(() => {}), new Promise((r) => setTimeout(r, 1500))]);
const startN = Math.min(LEVEL_COUNT, Math.max(1, parseInt(params.get("level") || "0", 10) || S.progress.unlocked));
resize();
loadLevel(startN, { animateIn: params.has("level") });
setMode(params.has("level") ? "play" : params.get("screen") === "garage" ? "garage" : "menu");
requestAnimationFrame(frame);

// Hook untuk pengujian otomatis (?debug=1)
if (params.has("debug")) {
  window.__ngetem = {
    S,
    renderer,
    camera,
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
