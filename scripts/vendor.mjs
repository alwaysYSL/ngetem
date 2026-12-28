// Copies the three.js runtime files the game needs into vendor/ so the game
// runs as plain static files (GitHub Pages, Capacitor) without a bundler.
import { copyFileSync, mkdirSync } from "node:fs";

const files = [
  ["node_modules/three/build/three.module.js", "vendor/three/three.module.js"],
  ["node_modules/three/build/three.core.js", "vendor/three/three.core.js"],
  ["node_modules/three/examples/jsm/utils/BufferGeometryUtils.js", "vendor/three/addons/BufferGeometryUtils.js"],
  ["node_modules/three/LICENSE", "vendor/three/LICENSE"],
];

mkdirSync("vendor/three/addons", { recursive: true });
for (const [from, to] of files) {
  copyFileSync(from, to);
  console.log(`${from} -> ${to}`);
}
