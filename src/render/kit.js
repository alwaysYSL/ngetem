// Alat bantu membuat model dari potongan bentuk sederhana.
// Semua potongan diberi warna per-vertex lalu digabung per material, jadi
// satu model hanya beberapa draw call. Penting untuk performa di HP.
//
// Material:
//   paint : doff (bangunan, orang, tanaman, barang)
//   gloss : cat mobil mengilap, memantulkan langit
//   glass : kaca gelap yang sangat mengilap
//   pane  : kaca tembus pandang (atap kanopi terminal)
//   glow  : lampu, tidak terpengaruh cahaya
//   car   : gabungan cat, kaca, doff, dan lampu dalam SATU material, supaya
//           satu angkot hanya satu draw call (lihat build({ car: true })).
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "three/addons/BufferGeometryUtils.js";

export const MATERIALS = {
  paint: new THREE.MeshLambertMaterial({ vertexColors: true }),
  gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.0, envMapIntensity: 0.5, shadowSide: THREE.DoubleSide }),
  glass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.05, metalness: 0.0, envMapIntensity: 1.25 }),
  pane: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.08, metalness: 0.0, envMapIntensity: 0.9, transparent: true, opacity: 0.68, depthWrite: false }),
  glow: new THREE.MeshBasicMaterial({ vertexColors: true }),
  car: createCarMaterial(),
};

// Sifat permukaan tiap bagian mobil: [kekasaran, kuat pantulan, menyala].
const SURFACES = { paint: [1, 0, 0], gloss: [0.32, 0.5, 0], glass: [0.05, 1.25, 0], glow: [1, 0, 1] };

// Material standar yang membaca sifat permukaan dari atribut per-vertex.
function createCarMaterial() {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, shadowSide: THREE.DoubleSide });
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 surf;\nvarying vec3 vSurf;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSurf = surf;");
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vSurf;")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = vSurf.x;")
      // kuat pantulan per bagian: skala sumbangan environment map saja
      .replace("#include <lights_fragment_maps>", "vec3 baseIrradiance = irradiance;\n#include <lights_fragment_maps>\nirradiance = mix(baseIrradiance, irradiance, vSurf.y);\n#ifdef USE_ENVMAP\nradiance *= vSurf.y;\n#endif")
      .replace("#include <opaque_fragment>", "if (vSurf.z > 0.5) outgoingLight = diffuseColor.rgb;\n#include <opaque_fragment>");
  };
  mat.customProgramCacheKey = () => "ngetem-car";
  return mat;
}

// Gabungkan vertex yang identik (diindeks) supaya GPU menghitung lebih sedikit.
function weld(list) {
  const merged = mergeGeometries(list, false);
  list.forEach((g) => g.dispose());
  const out = mergeVertices(merged);
  merged.dispose();
  return out;
}

const tmpColor = new THREE.Color();
const tmpMatrix = new THREE.Matrix4();
const tmpQuat = new THREE.Quaternion();
const tmpEuler = new THREE.Euler();

// Gelapkan / campur warna. Dihitung di ruang sRGB supaya hasilnya sesuai
// dengan yang terlihat (bukan ruang linear milik three.js).
export function shade(hex, k) {
  return tint(hex, 1 - k, 0x000000);
}

export function tint(hex, k, toward = 0xffffff) {
  const mix = (sh) => Math.round(((hex >> sh) & 255) * (1 - k) + ((toward >> sh) & 255) * k);
  return (mix(16) << 16) | (mix(8) << 8) | mix(0);
}

// Kotak dengan sudut membulat dan normal halus. k = jumlah ruas di tiap sudut.
export function roundedBoxGeometry(w, h, d, r, k = 2) {
  const half = [w / 2, h / 2, d / 2];
  r = Math.min(r, half[0], half[1], half[2]);
  const n = 2 * k + 1;
  const geo = new THREE.BoxGeometry(w, h, d, n, n, n).toNonIndexed();
  const pos = geo.attributes.position;
  const nor = geo.attributes.normal;
  const p = [0, 0, 0];
  const inner = [0, 0, 0];
  for (let i = 0; i < pos.count; i++) {
    p[0] = pos.getX(i);
    p[1] = pos.getY(i);
    p[2] = pos.getZ(i);
    for (let a = 0; a < 3; a++) {
      const hf = half[a];
      const idx = Math.round(((p[a] / hf + 1) * n) / 2);
      let v;
      if (idx <= k) v = -hf + (r * idx) / k;
      else v = hf - (r * (n - idx)) / k;
      p[a] = v;
      inner[a] = Math.max(-(hf - r), Math.min(hf - r, v));
    }
    let dx = p[0] - inner[0];
    let dy = p[1] - inner[1];
    let dz = p[2] - inner[2];
    const len = Math.hypot(dx, dy, dz);
    if (len > 1e-9) {
      dx /= len;
      dy /= len;
      dz /= len;
      pos.setXYZ(i, inner[0] + dx * r, inner[1] + dy * r, inner[2] + dz * r);
      nor.setXYZ(i, dx, dy, dz);
    }
  }
  return geo;
}

export class PartBuilder {
  constructor(defaultMat = "paint") {
    this.groups = {};
    this.defaultMat = defaultMat;
    this.stack = [];
  }

  // Semua potongan yang ditambahkan di dalam fn ikut dipindah/diputar (sumbu Y).
  at(x, y, z, rotY, fn) {
    this.stack.push(new THREE.Matrix4().makeRotationY(rotY).setPosition(x, y, z));
    fn();
    this.stack.pop();
    return this;
  }

  // opts: { pos:[x,y,z], rot:[x,y,z] (radian), scale:[x,y,z], mat, glow:boolean }
  add(geometry, color, opts = {}) {
    const geo = geometry.index ? geometry.toNonIndexed() : geometry;
    for (const name of Object.keys(geo.attributes)) {
      if (name !== "position" && name !== "normal") geo.deleteAttribute(name);
    }
    const [px, py, pz] = opts.pos ?? [0, 0, 0];
    const [rx, ry, rz] = opts.rot ?? [0, 0, 0];
    const [sx, sy, sz] = opts.scale ?? [1, 1, 1];
    tmpQuat.setFromEuler(tmpEuler.set(rx, ry, rz));
    tmpMatrix.compose(new THREE.Vector3(px, py, pz), tmpQuat, new THREE.Vector3(sx, sy, sz));
    for (let i = this.stack.length - 1; i >= 0; i--) tmpMatrix.premultiply(this.stack[i]);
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
    const mat = opts.glow ? "glow" : (opts.mat ?? this.defaultMat);
    (this.groups[mat] ??= []).push(geo);
    return this;
  }

  // Segitiga mentah: positions & normals berupa array angka (xyz berurutan).
  raw(positions, normals, color, opts = {}) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
    return this.add(geo, color, opts);
  }

  box(w, h, d, color, pos, opts = {}) {
    return this.add(new THREE.BoxGeometry(w, h, d), color, { ...opts, pos });
  }

  // Kotak membulat. r = jari-jari sudut. Sudut yang sangat kecil tidak
  // terlihat di layar, jadi dipakai kotak biasa (12 segitiga, bukan 108).
  rbox(w, h, d, r, color, pos, opts = {}) {
    if (r < 0.022 && !opts.k) return this.box(w, h, d, color, pos, opts);
    return this.add(roundedBoxGeometry(w, h, d, r, opts.k ?? 1), color, { ...opts, pos });
  }

  // Silinder tegak (sumbu Y). Pakai rot untuk memutar.
  cyl(rTop, rBottom, h, segments, color, pos, opts = {}) {
    return this.add(new THREE.CylinderGeometry(rTop, rBottom, h, segments), color, { ...opts, pos });
  }

  ball(radius, color, pos, opts = {}) {
    return this.add(new THREE.SphereGeometry(radius, opts.ws ?? 10, opts.hs ?? 7), color, { ...opts, pos });
  }

  // Gumpalan organik (daun, karung): ikosahedron halus.
  blob(radius, color, pos, opts = {}) {
    const geo = new THREE.IcosahedronGeometry(radius, opts.detail ?? 1);
    const p = geo.attributes.position;
    const n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) n.setXYZ(i, p.getX(i) / radius, p.getY(i) / radius, p.getZ(i) / radius);
    return this.add(geo, color, { ...opts, pos });
  }

  // Kulit yang menyambung deretan cincin titik (tiap cincin: array [x,y,z],
  // jumlah titik sama, melingkar). pick(i, j) menentukan warna dan material
  // petak di antara cincin i..i+1 dan titik j..j+1: { color, mat } atau null.
  // Normal dihitung halus antarpetak supaya bentuknya membulat.
  loft(rings, pick) {
    const n = rings[0].length;
    const m = rings.length;
    const P = (i, j) => rings[i][j % n];
    const normals = new Float32Array(m * n * 3);
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const fn = new THREE.Vector3();
    // arah putaran: normal petak pertama harus menjauh dari pusat cincin
    const centre = new THREE.Vector3();
    for (const p of rings[0]) centre.add(c.set(p[0], p[1], p[2]));
    centre.multiplyScalar(1 / n);
    let flip = false;
    for (let j = 0; j < n; j++) {
      a.fromArray(P(0, j));
      b.fromArray(P(0, j + 1)).sub(a);
      c.fromArray(P(1, j)).sub(a);
      fn.crossVectors(b, c);
      if (fn.lengthSq() < 1e-12) continue;
      flip = fn.dot(a.addScaledVector(b, 0.5).sub(centre)) < 0;
      break;
    }
    const quad = (i, j) => {
      const q = [[i, j], [i, j + 1], [i + 1, j + 1], [i + 1, j]];
      return flip ? q.reverse() : q;
    };
    const d = new THREE.Vector3();
    for (let i = 0; i < m - 1; i++) {
      for (let j = 0; j < n; j++) {
        const q = quad(i, j);
        a.fromArray(P(...q[0]));
        b.fromArray(P(...q[1])).sub(a);
        c.fromArray(P(...q[2])).sub(a);
        d.fromArray(P(...q[3])).sub(a);
        fn.crossVectors(b, c).add(b.crossVectors(c, d)); // dua segitiga, berbobot luas
        for (const [qi, qj] of q) {
          const k = (qi * n + (qj % n)) * 3;
          normals[k] += fn.x;
          normals[k + 1] += fn.y;
          normals[k + 2] += fn.z;
        }
      }
    }
    for (let k = 0; k < normals.length; k += 3) {
      const len = Math.hypot(normals[k], normals[k + 1], normals[k + 2]) || 1;
      normals[k] /= len;
      normals[k + 1] /= len;
      normals[k + 2] /= len;
    }
    const buckets = new Map();
    for (let i = 0; i < m - 1; i++) {
      for (let j = 0; j < n; j++) {
        const info = pick(i, j);
        if (!info) continue;
        const key = `${info.mat ?? ""}:${info.color}`;
        let bucket = buckets.get(key);
        if (!bucket) buckets.set(key, (bucket = { info, pos: [], nor: [] }));
        const q = quad(i, j);
        for (const t of [0, 1, 2, 0, 2, 3]) {
          const [qi, qj] = q[t];
          bucket.pos.push(...P(qi, qj));
          const k = (qi * n + (qj % n)) * 3;
          bucket.nor.push(normals[k], normals[k + 1], normals[k + 2]);
        }
      }
    }
    for (const { info, pos, nor } of buckets.values()) this.raw(pos, nor, info.color, { mat: info.mat });
    return this;
  }

  // Tutup rata untuk ujung loft: kipas segitiga dari titik tengah cincin.
  cap(ring, normal, color, opts = {}) {
    const n = ring.length;
    const cx = ring.reduce((s, p) => s + p[0], 0) / n;
    const cy = ring.reduce((s, p) => s + p[1], 0) / n;
    const cz = ring.reduce((s, p) => s + p[2], 0) / n;
    const pos = [];
    const nor = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    for (let j = 0; j < n; j++) {
      const p = ring[j];
      const q = ring[(j + 1) % n];
      a.set(p[0] - cx, p[1] - cy, p[2] - cz);
      b.set(q[0] - cx, q[1] - cy, q[2] - cz);
      const facing = a.cross(b).dot(new THREE.Vector3(...normal)) >= 0;
      if (facing) pos.push(cx, cy, cz, ...p, ...q);
      else pos.push(cx, cy, cz, ...q, ...p);
      for (let t = 0; t < 3; t++) nor.push(...normal);
    }
    return this.raw(pos, nor, color, opts);
  }

  build({ car = false } = {}) {
    if (car) {
      const all = [];
      for (const [key, list] of Object.entries(this.groups)) {
        const surface = SURFACES[key];
        for (const geo of list) {
          const data = new Float32Array(geo.attributes.position.count * 3);
          for (let i = 0; i < data.length; i += 3) data.set(surface, i);
          geo.setAttribute("surf", new THREE.BufferAttribute(data, 3));
          all.push(geo);
        }
      }
      return { car: weld(all) };
    }
    const out = {};
    for (const [key, list] of Object.entries(this.groups)) out[key] = list.length ? weld(list) : null;
    return out;
  }
}

// Mesh dari hasil PartBuilder.build(); geometry dibagi (shared), jangan di-dispose per instance.
export function meshFromParts(parts, { castShadow = true, receiveShadow = false } = {}) {
  const group = new THREE.Group();
  for (const key of ["car", "paint", "gloss", "glass"]) {
    if (!parts[key]) continue;
    const m = new THREE.Mesh(parts[key], MATERIALS[key]);
    m.castShadow = castShadow;
    m.receiveShadow = receiveShadow;
    group.add(m);
  }
  if (parts.pane) {
    const m = new THREE.Mesh(parts.pane, MATERIALS.pane);
    m.renderOrder = 1;
    group.add(m);
  }
  if (parts.glow) group.add(new THREE.Mesh(parts.glow, MATERIALS.glow));
  return group;
}
