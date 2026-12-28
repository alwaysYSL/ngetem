// Pengaturan renderer, cahaya, dan pantulan langit yang dipakai bersama
// oleh game, garasi, dan halaman pratinjau.
import * as THREE from "three";
import { MATERIALS } from "./kit.js";

export function setupRenderer(renderer) {
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // Peta bayangan hanya dihitung ulang kalau diminta (needsUpdate).
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
}

// Matahari sore yang hangat + cahaya langit. Mengembalikan lampu matahari.
export function makeLights(scene) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0xb9a98a, 1.5));
  const sun = new THREE.DirectionalLight(0xfff1d6, 1.9);
  sun.castShadow = true;
  sun.shadow.mapSize.set(1536, 1536);
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.025;
  sun.shadow.radius = 2.5;
  scene.add(sun, sun.target);
  return sun;
}

// Peta pantulan kecil: langit biru, cakrawala terang, tanah hangat, dan dua
// "awan" putih yang memberi kilap di atap dan kaca angkot.
// Dipasang hanya di material mengilap (cat mobil, kaca); material doff tetap
// diterangi lampu saja supaya warnanya tidak pucat.
let envTexture = null;
export function applyEnvironment(renderer) {
  if (envTexture) return;
  const env = new THREE.Scene();
  const geo = new THREE.SphereGeometry(20, 24, 16);
  const colors = [];
  const top = new THREE.Color(0x6fb6ff);
  const horizon = new THREE.Color(0xf4f9ff);
  const ground = new THREE.Color(0x9a8f7c);
  const c = new THREE.Color();
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const t = pos.getY(i) / 20;
    if (t >= 0) c.copy(horizon).lerp(top, Math.pow(t, 0.6));
    else c.copy(horizon).lerp(ground, Math.min(1, -t * 4));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  env.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const cloud = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 3.2, 3.2) });
  for (const [x, y, z, s] of [[-6, 14, 5, 7], [9, 12, -6, 5], [0, 16, -12, 6]]) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(s, 12, 8), cloud);
    m.position.set(x, y, z);
    m.scale.y = 0.35;
    env.add(m);
  }
  const pmrem = new THREE.PMREMGenerator(renderer);
  envTexture = pmrem.fromScene(env, 0.03).texture;
  pmrem.dispose();
  geo.dispose();
  MATERIALS.car.envMap = envTexture;
  MATERIALS.gloss.envMap = envTexture;
  MATERIALS.glass.envMap = envTexture;
  MATERIALS.pane.envMap = envTexture;
}
