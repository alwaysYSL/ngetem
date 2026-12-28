// Copies the three.js runtime files and the UI font the game needs into
// vendor/ so the game runs as plain static files (GitHub Pages, Capacitor)
// without a bundler.
import { copyFileSync, mkdirSync } from "node:fs";

const files = [
  ["node_modules/three/build/three.module.js", "vendor/three/three.module.js"],
  ["node_modules/three/build/three.core.js", "vendor/three/three.core.js"],
  ["node_modules/three/examples/jsm/utils/BufferGeometryUtils.js", "vendor/three/addons/BufferGeometryUtils.js"],
  ["node_modules/three/LICENSE", "vendor/three/LICENSE"],
  ["node_modules/@fontsource/baloo-2/files/baloo-2-latin-800-normal.woff2", "vendor/fonts/baloo-2-latin-800-normal.woff2"],
  ["node_modules/@fontsource/baloo-2/LICENSE", "vendor/fonts/LICENSE"],
];

mkdirSync("vendor/three/addons", { recursive: true });
mkdirSync("vendor/fonts", { recursive: true });
for (const [from, to] of files) {
  copyFileSync(from, to);
  console.log(`${from} -> ${to}`);
}
