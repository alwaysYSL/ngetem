// Sistem animasi kecil: tween berbasis waktu dan animasi kustom per frame.
export const ease = {
  linear: (t) => t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutQuad: (t) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2),
  outBack: (t) => {
    const c1 = 1.70158;
    const c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  },
};

export class Animator {
  constructor() {
    this.items = [];
  }

  // update(k) dipanggil dengan k 0..1 yang sudah di-easing.
  tween({ duration, delay = 0, easing = ease.linear, update, done }) {
    let t = -delay;
    return this.custom((dt) => {
      t += dt;
      if (t < 0) return false;
      const k = Math.min(1, t / duration);
      update(easing(k), k);
      if (k >= 1) {
        done?.();
        return true;
      }
      return false;
    });
  }

  // fn(dt) mengembalikan true kalau sudah selesai.
  custom(fn) {
    const item = { fn, cancelled: false };
    this.items.push(item);
    return { cancel: () => (item.cancelled = true) };
  }

  delay(seconds, done) {
    return this.tween({ duration: seconds, update: () => {}, done });
  }

  tick(dt) {
    const items = this.items;
    this.items = [];
    const keep = [];
    for (const it of items) {
      if (it.cancelled) continue;
      if (!it.fn(dt)) keep.push(it);
    }
    this.items = keep.concat(this.items);
  }

  clear() {
    this.items = [];
  }
}

// Gerakkan objek menyusuri titik-titik {x,z}. Arah hadap ikut belokan.
export function followPath(animator, obj, points, { speed = 9, accel = 30, onPoint, done } = {}) {
  let seg = 0;
  let along = 0;
  let v = 0;
  const yawOf = (a, b) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
  return animator.custom((dt) => {
    v = Math.min(speed, v + accel * dt);
    let step = v * dt;
    while (step > 0 && seg < points.length - 1) {
      const a = points[seg];
      const b = points[seg + 1];
      const len = Math.hypot(b.x - a.x, b.z - a.z);
      const remain = len - along;
      if (step < remain) {
        along += step;
        step = 0;
      } else {
        step -= remain;
        seg++;
        along = 0;
        onPoint?.(seg);
      }
    }
    if (seg >= points.length - 1) {
      const last = points[points.length - 1];
      obj.position.x = last.x;
      obj.position.z = last.z;
      done?.();
      return true;
    }
    const a = points[seg];
    const b = points[seg + 1];
    const len = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    obj.position.x = a.x + ((b.x - a.x) * along) / len;
    obj.position.z = a.z + ((b.z - a.z) * along) / len;
    const target = yawOf(a, b);
    let diff = target - obj.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    obj.rotation.y += diff * Math.min(1, dt * 14);
    return false;
  });
}
