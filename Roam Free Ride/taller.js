// Some of the built cars had a low windscreen. Everything from the foot of the screen upwards - glass, pillars, doors, roof, headrests,
// wing - is stretched by the same few centimetres, evenly, so all of it stays joined. The files are not changed, nor is a car you added yourself.
import * as THREE from "three";

/* car -> [foot of the screen, top of the roof, how much is added], metres */
export const TALL = {
  "rear-engine-sports-coupe": [0.918, 1.259, 0.04],
};
const lift = ([foot, top, more], y) => (y <= foot ? y : y >= top ? y + more : foot + (y - foot) * (1 + more / (top - foot)));
export function raiseScreen(model, name) {
  const T = TALL[name]; if (!T) return;
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), to = new THREE.Matrix4(), back = new THREE.Matrix4(), nm = new THREE.Matrix3(), nb = new THREE.Matrix3(), v = new THREE.Vector3(), k = 1 + T[2] / (T[1] - T[0]);
  model.traverse((o) => {
    if (!o.isMesh) return; for (let p = o; p && p !== model; p = p.parent) if (/^Wheel|^Rim_|Steering/i.test(p.name)) return;
    to.multiplyMatrices(inv, o.matrixWorld); const box = new THREE.Box3().setFromBufferAttribute(o.geometry.attributes.position).applyMatrix4(to); if (box.max.y <= T[0]) return;
    back.copy(to).invert(); nm.getNormalMatrix(to); nb.getNormalMatrix(back);
    const g = o.geometry = o.geometry.clone(), p = g.attributes.position, n = g.attributes.normal, P = new Float32Array(p.count * 3), N = n && new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(to); const y = v.y; v.y = lift(T, y); v.applyMatrix4(back).toArray(P, i * 3);
      if (!n) continue; v.fromBufferAttribute(n, i); if (y > T[0] && y < T[1]) { v.applyMatrix3(nm); v.y /= k; v.applyMatrix3(nb).normalize(); } v.toArray(N, i * 3);
    }
    g.setAttribute("position", new THREE.BufferAttribute(P, 3)); if (n) g.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    g.boundingBox = g.boundingSphere = null; g.computeBoundingBox(); g.computeBoundingSphere();
  });
}
/** The same for the small stand-in the Garage shows while the car is fetched; its heights are kept as 0-65535 of its own height. */
export function raisePreview(name, p, points) {
  const T = TALL[name]; if (!T) return;
  const lo = p.lo[1], was = p.span[1], now = lift(T, lo + was) - lo;
  for (let i = 1; i < points.length; i += 3) points[i] = Math.round((lift(T, lo + points[i] / 65535 * was) - lo) / now * 65535);
  p.span[1] = now;
}
