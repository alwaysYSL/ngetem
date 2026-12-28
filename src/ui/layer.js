// Lapisan UI game: semua tombol, papan, dan teks digambar sebagai sprite di
// canvas WebGL yang sama dengan dunia 3D (tanpa elemen HTML).
//
// Koordinat dalam piksel layar, (0,0) kiri atas, posisi node = titik tengah.
// Tiap node punya tekstur sendiri yang hanya digambar ulang kalau isinya
// berubah; animasi (muncul, ditekan, berdenyut) cukup mengubah transform.
import * as THREE from "three";

const quad = new THREE.PlaneGeometry(1, 1);

export class UINode {
  constructor(layer, opts) {
    this.layer = layer;
    const { id, x = 0, y = 0, w, h, pad = 12, res = 1, draw, onTap, block = false } = opts;
    Object.assign(this, { id, x, y, w, h, pad, res, drawFn: draw, onTap, block });
    this.scale = 1;
    this.rotation = 0;
    this.alpha = 1;
    this.visible = true;
    this.press = 1;
    this.dy = 0;
    this.canvas = document.createElement("canvas");
    this.texture = new THREE.CanvasTexture(this.canvas);
    this.texture.colorSpace = THREE.SRGBColorSpace;
    this.texture.generateMipmaps = false;
    this.texture.minFilter = THREE.LinearFilter;
    this.material = new THREE.MeshBasicMaterial({ map: this.texture, transparent: true, depthTest: false, depthWrite: false });
    this.mesh = new THREE.Mesh(quad, this.material);
    this.mesh.frustumCulled = false;
    this.redraw();
  }

  redraw() {
    const ratio = this.layer.ratio * this.res;
    const fullW = this.w + this.pad * 2;
    const fullH = this.h + this.pad * 2;
    this.canvas.width = Math.max(1, Math.ceil(fullW * ratio));
    this.canvas.height = Math.max(1, Math.ceil(fullH * ratio));
    const ctx = this.canvas.getContext("2d");
    ctx.scale(this.canvas.width / fullW, this.canvas.height / fullH);
    ctx.translate(this.pad, this.pad);
    this.drawFn(ctx, this.w, this.h);
    this.texture.dispose(); // ukuran bisa berubah
    this.texture.needsUpdate = true;
  }

  apply(height) {
    const s = this.scale * this.press;
    this.mesh.visible = this.visible && this.alpha > 0.001;
    this.mesh.position.set(this.x, height - this.y - this.dy, 0);
    this.mesh.scale.set((this.w + this.pad * 2) * s, (this.h + this.pad * 2) * s, 1);
    this.mesh.rotation.z = this.rotation;
    this.material.opacity = this.alpha;
  }

  contains(px, py) {
    return Math.abs(px - this.x) <= this.w / 2 + 4 && Math.abs(py - this.y - this.dy) <= this.h / 2 + 4;
  }

  dispose() {
    this.texture.dispose();
    this.material.dispose();
  }
}

export class UILayer {
  constructor() {
    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 1, 1, 0, -10, 10);
    this.nodes = [];
    this.objects = [];
    this.anims = [];
    this.width = 1;
    this.height = 1;
    this.ratio = 1;
    this.pressed = null;
    this.order = 0;
  }

  resize(width, height, ratio) {
    this.width = width;
    this.height = height;
    this.ratio = Math.min(3, ratio);
    Object.assign(this.camera, { left: 0, right: width, top: height, bottom: 0 });
    this.camera.updateProjectionMatrix();
  }

  add(opts) {
    const node = new UINode(this, opts);
    node.mesh.renderOrder = opts.order ?? ++this.order;
    this.nodes.push(node);
    this.scene.add(node.mesh);
    return node;
  }

  // Objek 3D tambahan di lapisan UI (mis. konfeti).
  addObject(obj) {
    this.objects.push(obj);
    this.scene.add(obj);
    return obj;
  }

  clear() {
    for (const n of this.nodes) n.dispose();
    for (const o of this.objects) {
      o.geometry.dispose();
      o.material.dispose();
      o.dispose?.();
    }
    this.objects = [];
    this.scene.clear();
    this.nodes = [];
    this.anims = [];
    this.pressed = null;
    this.order = 0;
  }

  // fn(t) dipanggil tiap frame dengan t = detik sejak mulai; true = selesai.
  animate(fn) {
    this.anims.push({ fn, t: 0 });
  }

  // Muncul memantul dengan sedikit jeda.
  popIn(node, delay = 0) {
    node.scale = 0;
    this.animate((t) => {
      const k = Math.min(1, Math.max(0, (t - delay) / 0.32));
      const c = 1.9;
      node.scale = k === 0 ? 0 : 1 + (c + 1) * Math.pow(k - 1, 3) + c * Math.pow(k - 1, 2);
      return k >= 1;
    });
  }

  punch(node, amount = 0.16) {
    this.animate((t) => {
      const k = Math.min(1, t / 0.22);
      node.scale = 1 + Math.sin(k * Math.PI) * amount;
      return k >= 1;
    });
  }

  fadeIn(node, to = 1, duration = 0.22) {
    node.alpha = 0;
    this.animate((t) => {
      node.alpha = to * Math.min(1, t / duration);
      return t >= duration;
    });
  }

  find(id) {
    return this.nodes.find((n) => n.id === id);
  }

  hit(px, py) {
    let best = null;
    for (const n of this.nodes) {
      if (!n.visible || !(n.onTap || n.block) || !n.contains(px, py)) continue;
      if (!best || n.mesh.renderOrder >= best.mesh.renderOrder) best = n;
    }
    return best;
  }

  // Mengembalikan true kalau sentuhan dipakai UI (tidak diteruskan ke dunia 3D).
  pointerDown(px, py) {
    const node = this.hit(px, py);
    if (!node) return false;
    if (node.onTap) {
      this.pressed = node;
      node.press = 0.91;
    }
    return true;
  }

  pointerUp(px, py) {
    const node = this.pressed;
    if (!node) return;
    this.pressed = null;
    node.press = 1;
    if (this.hit(px, py) === node) node.onTap(node);
  }

  cancel() {
    if (this.pressed) this.pressed.press = 1;
    this.pressed = null;
  }

  update(dt) {
    const running = this.anims;
    this.anims = [];
    const keep = running.filter((a) => !a.fn((a.t += dt), dt));
    this.anims = keep.concat(this.anims);
  }

  render(renderer) {
    for (const n of this.nodes) n.apply(this.height);
    renderer.autoClear = false;
    renderer.render(this.scene, this.camera);
    renderer.autoClear = true;
  }
}
