// Alat bantu membuat model low poly dari potongan bentuk sederhana.
// Semua potongan diberi warna per-vertex lalu digabung menjadi satu geometry,
// jadi satu angkot = 2 draw call (cat + lampu). Penting untuk performa di HP.
import * as THREE from "three";
import { mergeGeometries } from "three/addons/BufferGeometryUtils.js";

export const MATERIALS = {
  paint: new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
};

const tmpColor = new THREE.Color();
const tmpMatrix = new THREE.Matrix4();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

export class PartBuilder {
  constructor() {
    this.groups = { paint: [], glow: [] };
  }

  // opts: { pos:[x,y,z], rot:[x,y,z] (radian), scale:[x,y,z], glow:boolean }
  add(geometry, color, opts = {}) {
    let geo = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(geo.attributes)) {
      if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    }
    const [px, py, pz] = opts.pos ?? [0, 0, 0];
    const [rx, ry, rz] = opts.rot ?? [0, 0, 0];
    const [sx, sy, sz] = opts.scale ?? [1, 1, 1];
    tmpQuat.setFromEuler(tmpEuler.set(rx, ry, rz));
    tmpMatrix.compose(new THREE.Vector3(px, py, pz), tmpQuat, new THREE.Vector3(sx, sy, sz));
    geo.applyMatrix4(tmpMatrix);

    tmpColor.set(color);
    const count = geo.attributes.position.count;
    const colors = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      colors[i * 3] = tmpColor.r;
      colors[i * 3 + 1] = tmpColor.g;
      colors[i * 3 + 2] = tmpColor.b;
    }
    geo.setAttribute("color", new THREE.BufferAttribute(colors, 3));
    this.groups[opts.glow ? "glow" : "paint"].push(geo);
    return this;
  }

  box(w, h, d, color, pos, opts = {}) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, { ...opts, pos });
  }

  // Silinder tegak (sumbu Y). Pakai rot untuk memutar.
  cyl(rTop, rBottom, h, segments, color, pos, opts = {}) {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, segments), color, { ...opts, pos });
  }

  blob(radius, color, pos, opts = {}) {
    return this.add(new THREE.IcosahedronGeometry(radius, 0), color, { ...opts, pos });
  }

  build() {
    const out = {};
    for (const [key, list] of Object.entries(this.groups)) {
      out[key] = list.length ? mergeGeometries(list, false) : null;
      list.forEach((g) => g.dispose());
    }
    return out;
  }
}

// Mesh dari hasil PartBuilder.build(); geometry dibagi (shared), jangan di-dispose per instance.
export function meshFromParts(parts, { castShadow = true, receiveShadow = false } = {}) {
  const group = new THREE.Group();
  if (parts.paint) {
    const m = new THREE.Mesh(parts.paint, MATERIALS.paint);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    group.add(m);
  }
  if (parts.glow) group.add(new THREE.Mesh(parts.glow, MATERIALS.glow));
  return group;
}
