/* The water serpent of the lakes. It lies still in the water off the end of the wooden drive. When a car drives on to the planks it wakes, turns head and tail
   in one half of an ∞ after the other, blowing shining water round and round into the sky, and then for 40 seconds
   swims, leaps up to 70 metres high and circles over the lake, another way each time; then it lies down again. Drive off, and it dives and goes back to its place.
   Its whole body follows the way its head has gone. Everything here is worked out by us: no model is loaded.
   Places are given as [a, y, f]: a metres to the left of the drive's middle line, y above the water, f beyond the end of the drive. */
import * as THREE from "three";
import { carSplash } from "./water.js";

export const SHOW = 40, DANCE = 14, TOP = 70;
const STEP = 0.5, LONG = 66, NECK = 5, REST = 15, TAU = Math.PI * 2, ALL = DANCE + SHOW;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smooth = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;

/* ---------------------------------------------------------------- its ways */
/** How it lies: from its tail to its head, three humps out of the water and the head raised. */
const BED = [[-38, -2.4, 14], [-30, 1.3, 19], [-22, -2.9, 23], [-13, 1.7, 25], [-4, -3, 25], [5, 1.9, 24], [13, -1.7, 23], [20, -0.6, 22], [24.5, 2.6, 19.4], [26, 5.2, 15.4], [26.8, 6.2, 11.2]];
/* Low over the water it keeps clear of the drive and of the big fish beside it, and over the planks it stays high. */
export const WAYS = [
  [[33, 5, 7], [44, -2, 3], [56, -4, 8], [54, -3, 20], [40, 10, 27], [24, 44, 30], [2, 70, 32], [-22, 46, 30], [-40, 8, 24], [-52, -5, 14], [-58, 0, 0], [-58, 15, -20], [-44, 26, -40], [-10, 34, -52], [28, 36, -46], [54, 32, -20], [56, 28, 14], [30, 24, 40], [-6, 22, 46], [-40, 16, 36], [-59, 4, 16], [-54, -3, 5]],      // a great leap, then a ring round the drive
  [[34, 4, 7], [48, -3, 5], [58, 2, -3], [62, 15, -20], [44, 21, -44], [6, 26, -54], [-34, 30, -42], [-52, 34, -8], [-42, 39, 26], [-8, 44, 42], [30, 50, 32], [44, 56, 2], [28, 62, -20], [0, 67, -24], [-20, 70, -6], [-14, 64, 13], [2, 40, 22], [12, 8, 21], [6, -7, 16], [-10, -8, 12], [-32, -5, 4], [-48, -3, 1], [-55, -2.5, 8], [-48, -2.5, 13]],      // up in a spiral, and head first back into the lake
  [[34, 4, 7], [48, -3, 5], [58, 2, -4], [54, 16, -23], [34, 28, -42], [0, 36, -50], [-34, 28, -42], [-54, 14, -22], [-58, -3, 0], [-48, -5, 16], [-34, 14, 26], [-18, 52, 30], [0, 70, 31], [18, 52, 30], [34, 14, 26], [48, -4, 16], [56, -3, 2], [54, 14, -18], [32, 27, -30], [0, 33, -30], [-30, 25, -26], [-52, 8, -10], [-58, -4, 3], [-50, -3, 13]],      // three leaps, two of them right over the drive
  [[36, 3, 6], [50, -3, 5], [56, 3, 16], [46, 18, 34], [18, 36, 36], [-14, 50, 18], [-42, 60, 16], [-56, 66, 34], [-38, 70, 50], [-8, 62, 38], [16, 52, 14], [42, 44, 8], [58, 38, 28], [40, 33, 46], [10, 29, 38], [-14, 25, 16], [-42, 21, 5], [-60, 14, -4], [-60, 3, -12], [-51, -3, -6], [-48, -4, 5]],      // an eight in the air
  [[36, 3, 6], [50, -3, 5], [57, -2, 14], [46, 4, 22], [22, 14, 25], [-6, 28, 27], [-24, 50, 29], [-16, 67, 31], [6, 70, 33], [20, 54, 35], [10, 34, 37], [-16, 24, 39], [-44, 18, 34], [-62, 15, 8], [-56, 18, -26], [-26, 26, -46], [14, 32, -46], [46, 26, -28], [58, 11, -10], [56, -4, 4], [42, -6, 12], [20, -7, 13], [-6, -7, 12], [-34, -5, 5], [-49, -4, 2], [-55, -3, 8], [-48, -2.6, 13]],      // a loop, head over tail
];
/** The ∞ it draws in the air at first: its body is as long as one half of it, so its head comes round to its tail. */
const MID = [0, 30, 34], EIGHT = [[30, 12, 8.5], [36, 20, 16], [37, 26, 27]]; for (let i = 0; i <= 22; i++) { const q = i / 24 * TAU, k = 34 / (1 + Math.sin(q) ** 2); EIGHT.push([k * Math.cos(q), MID[1] + k * Math.sin(q) * Math.cos(q), MID[2] + 3 * Math.sin(q)]); } EIGHT.push([39, 25, 28], [46, 20, 19], [49, 9, 11]);
/** Points → the way in steps of half a metre: places P and which side is up, N. was: how it was up at its beginning. */
function lay(points, was) {
  const c = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)), false, "centripetal"), M = points.length * 60, v = new THREE.Vector3(), raw = []; for (let i = 0; i <= M; i++) { c.getPoint(i / M, v); raw.push(v.x, v.y, v.z); }
  let all = 0; const run = [0]; for (let i = 1; i <= M; i++) run.push(all += Math.hypot(raw[i * 3] - raw[i * 3 - 3], raw[i * 3 + 1] - raw[i * 3 - 2], raw[i * 3 + 2] - raw[i * 3 - 1]));
  const n = Math.floor(all / STEP) + 1, P = new Float32Array(n * 3); for (let i = 0, k = 1; i < n; i++) { const s = i * STEP; while (k < M && run[k] < s) k++; const u = (s - run[k - 1]) / Math.max(1e-6, run[k] - run[k - 1]); for (let j = 0; j < 3; j++) P[i * 3 + j] = mix(raw[k * 3 - 3 + j], raw[k * 3 + j], u); }
  let top = 0; for (let i = 0; i < n; i++) top = Math.max(top, P[i * 3 + 1]); if (top > 60) for (let i = 0; i < n; i++) { const y = P[i * 3 + 1]; P[i * 3 + 1] = y * (1 + (TOP / top - 1) * smooth(20, top, y)); }
  return { P, N: upright(P, was), n, end: (n - 1) * STEP };
}
/** Which side of it is up at every step: carried along without a twist, and turning gently back upright wherever it does not climb steeply. */
function upright(P, was) {
  const n = P.length / 3, N = new Float32Array(n * 3), u = new THREE.Vector3(...(was || [0, 1, 0])), t = new THREE.Vector3(), w = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), s = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = Math.max(0, i - 3) * 3, b = Math.min(n - 1, i + 3) * 3; t.set(P[b] - P[a], P[b + 1] - P[a + 1], P[b + 2] - P[a + 2]).normalize(); u.addScaledVector(t, -u.dot(t)).normalize();
    w.copy(Y).addScaledVector(t, -t.y); const flat = w.length(); if (flat > 0.05) { w.divideScalar(flat); const turn = Math.atan2(s.crossVectors(u, w).dot(t), u.dot(w)); u.applyAxisAngle(t, turn * Math.min(1, 0.05 * flat * flat)); }
    N.set([u.x, u.y, u.z], i * 3);
  }
  return N;
}
/** When the head is where: seconds for every step, `long` in all. Slower at the top of a leap, and gently into and out of its rest. from: the first step that counts. */
function timed(w, from, long, start = true, stop = true) {
  const T = new Float32Array(w.n); let t = 0; for (let i = from + 1; i < w.n; i++) { const y = Math.max(0, w.P[i * 3 + 1]), v = (1 - 0.42 * Math.sqrt(y / TOP)) * (start ? mix(0.22, 1, smooth(0, 30, (i - from) * STEP)) : 1) * (stop ? mix(0.16, 1, smooth(0, 34, w.end - i * STEP)) : 1); T[i] = t += STEP / v; }
  if (long) for (let i = from; i < w.n; i++) T[i] *= long / t; w.T = T; w.from = from; w.long = long || t; return w;
}
/** The whole of one show: from the bed, the ∞ (DANCE seconds), round over the lake (SHOW seconds), and into the bed again. */
export const wayOf = (k) => {
  const bed = lay(BED), w = timed(lay([...BED, ...EIGHT, ...WAYS[k].slice(1), ...BED]), Math.floor(bed.end / STEP), 0); let cut = w.from; for (let i = w.from, best = 1e9; i < w.n * 0.6; i++) { const d = Math.hypot(w.P[i * 3] - 49, w.P[i * 3 + 1] - 9, w.P[i * 3 + 2] - 11); if (d < best) { best = d; cut = i; } }
  const t0 = w.T[cut], t1 = w.T[w.n - 1]; for (let i = w.from; i < w.n; i++) w.T[i] = w.T[i] < t0 ? w.T[i] / t0 * DANCE : DANCE + (w.T[i] - t0) / (t1 - t0) * SHOW; w.long = ALL; return w;
};

/* ---------------------------------------------------------------- its looks */
const BACK = [0.012, 0.045, 0.046], FLANK = [0.026, 0.112, 0.092], BELLY = [0.36, 0.33, 0.21], FIN = [0.028, 0.13, 0.135], HORN = [0.33, 0.27, 0.17], TIP = [0.36, 0.17, 0.045];
const blend = (a, b, k) => a.map((v, i) => mix(v, b[i], k));
function skinMaterial(shared) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.36, metalness: 0.08, side: THREE.DoubleSide });
  m.onBeforeCompile = (sh) => {                                     // skin: metres round it, metres along it, what it is (0 scales, 1 belly plates, 2 fin, 3 smooth: horn, tooth, eye), how much it glows at night
    Object.assign(sh.uniforms, shared);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 skin; varying vec4 vSkin;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vSkin = skin;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec4 vSkin; uniform float uNight, uNow, uAwake; vec2 lean_ = vec2(0.0); float sh1(vec2 p) { vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float sn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh1(i), sh1(i + vec2(1, 0)), f.x), mix(sh1(i + vec2(0, 1)), sh1(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float scaly = 1.0 - smoothstep(0.0, 0.3, vSkin.z), plate = smoothstep(0.7, 1.0, vSkin.z) * (1.0 - smoothstep(1.0, 1.3, vSkin.z)), finny = smoothstep(1.7, 2.0, vSkin.z) * (1.0 - smoothstep(2.0, 2.3, vSkin.z));
        vec2 sp = vSkin.xy * vec2(2.3, 1.75), a1 = floor(sp) + 0.5, a2 = floor(sp + 0.5), q1 = sp - a1, q2 = sp - a2, cq = dot(q1, q1) < dot(q2, q2) ? q1 : q2, cc = dot(q1, q1) < dot(q2, q2) ? a1 : a2;
        float near_ = 1.0 - smoothstep(0.12, 0.5, length(fwidth(sp))), rim_ = 1.0 - smoothstep(0.13, 0.27, dot(cq, cq)), own_ = sh1(cc + 40.0), big_ = sn(vSkin.xy * vec2(0.5, 0.22) + 7.0);
        diffuseColor.rgb *= mix(1.0, (0.35 + 0.75 * mix(0.75, rim_, near_)) * (0.72 + 0.5 * mix(0.5, own_, near_)) * (0.7 + 0.6 * big_), scaly);
        float pv = fract(vSkin.y * 1.25), line_ = smoothstep(0.0, 0.12, pv) * (1.0 - 0.35 * pv); diffuseColor.rgb *= mix(1.0, 0.45 + 0.62 * mix(0.7, line_, 1.0 - smoothstep(0.1, 0.5, fwidth(vSkin.y * 1.25))), plate);
        float ray_ = 0.5 + 0.5 * cos(vSkin.x * 25.13); diffuseColor.rgb *= mix(1.0, 0.6 + 0.65 * ray_ * ray_, finny);
        lean_ = (vec2(-3.4 * cq.x, -3.4 * cq.y + 0.5) * scaly + vec2(0.0, (0.5 - pv) * 1.1) * plate + vec2(-0.9 * sin(vSkin.x * 25.13), 0.0) * finny * 0.6) * near_;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor *= mix(1.0, 0.8 + 0.5 * (1.0 - rim_), scaly * near_);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n { vec3 gx = dFdx(-vViewPosition), gy = dFdy(-vViewPosition), n_ = normalize(normal); vec2 ux = dFdx(vSkin.xy), uy = dFdy(vSkin.xy); vec3 a_ = cross(gy, n_), b_ = cross(n_, gx), T_ = a_ * ux.x + b_ * uy.x, B_ = a_ * ux.y + b_ * uy.y; float most = max(dot(T_, T_), dot(B_, B_)); if (most > 0.0) { float k_ = inversesqrt(most) * sign(dot(cross(gx, gy), n_)); normal = normalize(n_ - (T_ * lean_.x + B_ * lean_.y) * k_ * 0.55); } }")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n { float g_ = max(0.0, vSkin.w); totalEmissiveRadiance += vSkin.z > 2.5 ? diffuseColor.rgb * g_ * (0.05 + 1.5 * uNight) : (vec3(0.02, 0.55, 0.6) * g_ + diffuseColor.rgb * 0.16) * uNight;
        // the shine over its whole body: a bright rim, waves of light that run from the head to the tail, and single scales that flash up
        float rimmed = pow(1.0 - clamp(dot(normalize(normal), normalize(vViewPosition)), 0.0, 1.0), 2.6), body_ = 1.0 - smoothstep(2.3, 2.6, vSkin.z), run1 = pow(0.5 + 0.5 * sin(vSkin.y * 0.52 - uNow * 3.4 + 0.5 * sin(vSkin.x * 1.3)), 7.0), run2 = pow(0.5 + 0.5 * sin(vSkin.y * 0.23 - uNow * 1.9 + 2.0), 12.0);
        float flash_ = pow(0.5 + 0.5 * sin(uNow * (1.6 + 2.4 * own_) + own_ * 91.0), 60.0) * near_ * exp(-9.0 * dot(cq, cq)), seam_ = mix(0.4, 1.0 - 0.88 * rim_, near_ * scaly), day_ = mix(0.8, 0.5, uNight);
        totalEmissiveRadiance += body_ * day_ * mix(0.3, 1.0, uAwake) * (vec3(0.10, 0.85, 0.95) * rimmed * 0.75 + vec3(0.03, 0.95, 0.85) * (run1 * 0.95 + run2 * 0.75) * seam_ * (1.0 - 0.6 * plate) + vec3(0.12, 0.9, 1.0) * flash_ * scaly * 1.3); }`);
  };
  m.customProgramCacheKey = () => "serpent2"; return m;
}
class Net {      // points, one after another, for a surface that does not bend
  constructor() { this.p = []; this.c = []; this.s = []; this.i = []; }
  get at() { return this.p.length / 3; }
  add(x, y, z, c, s) { this.p.push(x, y, z); this.c.push(...c); this.s.push(...s); }
  sheet(rows, cols, at, flip) { const o = this.at, W = cols + 1; for (let k = 0; k <= rows; k++) for (let j = 0; j <= cols; j++) this.add(...at(k / rows, j / cols)); for (let k = 0; k < rows; k++) for (let j = 0; j < cols; j++) { const a = o + k * W + j; if (flip) this.i.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); else this.i.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } }
  /** A bent horn, whisker or tooth along pts, r0 thick at its foot, ending in a point. */
  horn(pts, r0, col, tip, kind = 3, glow = 0, rows = 14, cols = 9) {
    const c = new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), v = new THREE.Vector3(), t = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), up = new THREE.Vector3(0.31, 0.9, 0.17);
    this.sheet(rows, cols, (k, j) => { c.getPoint(k, v); c.getTangent(k, t); a.crossVectors(up, t).normalize(); b.crossVectors(t, a); const r = r0 * (1 - k * 0.985) ** 0.75 * (kind === 3 && rows > 10 ? 1 + 0.06 * Math.sin(k * 60) : 1), f = j * TAU; return [v.x + (a.x * Math.cos(f) + b.x * Math.sin(f)) * r, v.y + (a.y * Math.cos(f) + b.y * Math.sin(f)) * r, v.z + (a.z * Math.cos(f) + b.z * Math.sin(f)) * r, blend(col, tip, k), [j, k * 3, kind, glow]]; });
  }
  done() { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(this.c, 3)); g.setAttribute("skin", new THREE.Float32BufferAttribute(this.s, 4)); g.setIndex(this.i); g.computeVertexNormals(); return g; }
}
const line = (keys, z) => { let k = 1; while (k < keys.length - 1 && keys[k][0] < z) k++; const a = keys[k - 1], b = keys[k], t = smooth(a[0], b[0], z); return a.map((v, i) => mix(v, b[i], t)); };
/** The skull with everything on it. z runs from the neck (0) to the snout. */
function headShape() {
  const n = new Net(), K = [[-1.2, 1.12, 1.18, -1.2], [0, 1.18, 1.22, -1.16], [1.1, 1.46, 1.32, -0.86], [2.2, 1.36, 1.28, -0.5], [3.2, 1.02, 0.92, -0.42], [4.4, 0.8, 0.62, -0.38], [5.5, 0.78, 0.6, -0.36], [6.2, 0.6, 0.42, -0.3], [6.62, 0.06, 0.06, -0.06]];      // z, half its width, top, underside
  const point = (z, f) => { const [, w, t, b] = line(K, z), s = Math.sin(f), c = Math.cos(f), x = Math.sign(s) * Math.abs(s) ** 0.85 * w, y = c > 0 ? c ** 0.9 * t : -((-c) ** 0.7) * -b;
    const brow = 0.34 * Math.exp(-(((z - 2.35) / 0.75) ** 2)) * Math.exp(-(((Math.abs(f) - 0.75) / 0.3) ** 2)), nose = 0.2 * Math.exp(-(((z - 5.75) / 0.32) ** 2)) * Math.exp(-(((Math.abs(f) - 0.62) / 0.3) ** 2)), ridge = 0.12 * Math.exp(-((f / 0.16) ** 2)) * smooth(6.2, 4.6, z), cheek = 0.24 * Math.exp(-(((z - 1.2) / 0.7) ** 2)) * Math.exp(-(((Math.abs(f) - 1.75) / 0.35) ** 2)), out = 1 + brow + nose + ridge + cheek; return [x * out, y * out, z]; };
  n.sheet(54, 48, (k, j) => { const z = mix(-1.2, 6.62, k), f = (j * 2 - 1) * Math.PI, p = point(z, f), low = smooth(1.75, 2.3, Math.abs(f)), c = blend(blend(BACK, FLANK, smooth(0.3, 1.4, Math.abs(f))), z > 1.2 ? [0.28, 0.05, 0.045] : BELLY, low); return [...p, c, [f * 1.9, z * 1.9, low > 0.5 && z > 1.2 ? 3 : low, 0.0]]; }, true);
  for (const e of [-1, 1]) {
    // the eye: amber, a slit in it, under the brow
    const at = [e * 1.17, 0.66, 2.62]; n.sheet(10, 16, (k, j) => { const a = k * Math.PI, b = j * TAU, d = [Math.cos(a) * e, Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)], slit = Math.abs(d[2]) < 0.17 && k < 0.42; return [at[0] + d[0] * 0.27, at[1] + d[1] * 0.3, at[2] + d[2] * 0.36, slit ? [0.004, 0.003, 0.002] : k < 0.1 ? [0.62, 0.36, 0.04] : [0.6, 0.2, 0.015], [0, 0, 3, slit ? 0 : 1.6]]; }, e > 0);
    n.horn([[e * 0.72, 1.12, 1.5], [e * 1.05, 2.0, 0.5], [e * 1.35, 2.55, -1.2], [e * 1.25, 3.1, -3.3]], 0.33, HORN, [0.7, 0.62, 0.45], 3, 0, 26, 12);                  // the great horns
    n.horn([[e * 1.2, 0.72, 1.2], [e * 1.8, 1.1, 0.4], [e * 2.25, 1.2, -0.9]], 0.2, HORN, [0.7, 0.62, 0.45]);
    n.horn([[e * 1.25, -0.2, 1.0], [e * 1.75, -0.35, 0.3], [e * 2.05, -0.5, -0.7]], 0.15, HORN, [0.7, 0.62, 0.45]);
    n.horn([[e * 0.62, 0.3, 5.9], [e * 1.5, 0.55, 5.8], [e * 2.4, 0.1, 4.2], [e * 2.7, -0.7, 1.8], [e * 2.3, -1.2, -1.4]], 0.09, FLANK, TIP, 3, 0.15, 30, 6);        // whiskers
    // a fan of skin behind the cheek
    n.sheet(12, 18, (k, j) => { const a = mix(-0.95, 1.05, j), l = k * (1.75 + 0.45 * Math.abs(Math.cos(j * 5.5 * Math.PI))), x = e * (1.12 + l * 0.72), y = 0.1 + Math.sin(a) * (0.7 + l * 0.95), z = 0.55 - l * 0.75 - 0.25 * Math.abs(a); return [x, y, z, blend(FIN, TIP, k * k * 0.8), [j * 5.5, k, 2, 0.25 * k]]; }, e < 0);
    for (let i = 0; i < 13; i++) { const z = 2.2 + i * 0.31, p = point(z, e * 1.85), tall = i === 11 || i === 9 ? 0.72 : 0.26 + 0.16 * ((i * 7) % 3) / 2; n.horn([[p[0] * 0.93, p[1] + 0.1, z], [p[0] * 0.95, p[1] - tall * 0.55, z + 0.03], [p[0] * 0.9, p[1] - tall, z - 0.06]], 0.085 + tall * 0.07, [0.72, 0.68, 0.52], [0.9, 0.88, 0.78], 3, 0, 6, 7); }      // teeth
    n.horn([[e * 0.33, 0.66, 5.86], [e * 0.36, 0.76, 5.9], [e * 0.36, 0.7, 5.98]], 0.1, [0.003, 0.01, 0.01], [0.003, 0.01, 0.01], 3, 0, 4, 7);
  }
  for (let i = 0; i < 6; i++) { const z = 3.6 - i * 0.85, y = line(K, z)[2] * 1.08; n.horn([[0, y - 0.1, z], [0, y + 0.3 + 0.07 * i, z - 0.3], [0, y + 0.42 + 0.13 * i, z - 0.8]], 0.17, FLANK, TIP); }      // a crest of spikes
  return n.done();
}
/** The lower jaw; it turns about its own beginning. */
function jawShape() {
  const n = new Net(), K = [[-0.5, 0.9, 0.5], [0.6, 1.16, 0.62], [2, 0.86, 0.46], [3.4, 0.68, 0.36], [4.3, 0.56, 0.32], [4.85, 0.05, 0.05]];
  n.sheet(30, 28, (k, j) => { const z = mix(-0.5, 4.85, k), [, w, h] = line(K, z), f = (j * 2 - 1) * Math.PI, s = Math.sin(f), c = Math.cos(f), top = c > 0; return [Math.sign(s) * Math.abs(s) ** 0.8 * w, top ? c * 0.06 * w - 0.05 * (1 - Math.abs(s)) : -((-c) ** 0.8) * h, z, top ? [0.3, 0.05, 0.05] : blend(FLANK, BELLY, smooth(0.35, 0.8, -c)), [f * 1.6, z * 1.9, top ? 3 : smooth(0.5, 0.75, -c), 0]]; }, true);
  for (const e of [-1, 1]) for (let i = 0; i < 11; i++) { const z = 1 + i * 0.34, w = line(K, z)[1] * 0.9, tall = i === 9 ? 0.6 : 0.24 + 0.14 * ((i * 5) % 3) / 2; n.horn([[e * w, -0.08, z], [e * w * 1.02, tall * 0.6, z + 0.03], [e * w * 0.95, tall, z - 0.05]], 0.08 + tall * 0.07, [0.72, 0.68, 0.52], [0.9, 0.88, 0.78], 3, 0, 6, 7); }
  n.horn([[0, 0.02, 0.4], [0, 0.18, 2], [0, 0.1, 3.4], [0, 0.32, 4.6]], 0.26, [0.4, 0.04, 0.05], [0.5, 0.05, 0.06], 3, 0, 14, 8);      // tongue
  for (let i = 0; i < 3; i++) n.horn([[0, -0.3, 3.4 - i * 0.9], [0, -0.75, 3.0 - i * 0.9], [0, -0.95 - 0.1 * i, 2.4 - i * 0.9]], 0.13, FLANK, TIP, 3, 0, 8, 7);
  return n.done();
}
const girth = (x) => 1.14 + 0.62 * smooth(2, 20, x) - 1.62 * smooth(24, LONG - 1, x) ** 1.15;
/** The body: rings along its length; every point knows its ring and where it stands in it. */
function bodyShape() {
  const at = []; for (let x = 0; x < LONG - NECK; x += 0.42) at.push(x); const R = at.length, own = [], idx = [], col = [], skin = [], put = (r, x, y, nx, ny, c, s) => { const l = Math.hypot(nx, ny) || 1; own.push(r, x, y, nx / l, ny / l); col.push(...c); skin.push(...s); };
  const grid = (rows, cols, base) => { const W = cols + 1; for (let k = 0; k < rows; k++) for (let j = 0; j < cols; j++) { const a = base + k * W + j; idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); } }, C = 26;
  for (let r = 0; r < R; r++) { const g = girth(at[r]); for (let j = 0; j <= C; j++) {      // j runs from its belly over one side, the back and the other side to the belly
    const f = (j / C * 2 - 1) * Math.PI, s = Math.sin(f), c = Math.cos(f), low = smooth(2.05, 2.4, Math.abs(f)), spot = Math.exp(-(((Math.abs(f) - 1.5) / 0.16) ** 2)) * smooth(0.62, 1, Math.cos(at[r] / 1.68 * TAU)); put(r, s * g * 0.93, c * g * (c < 0 ? 0.9 : 1.06), s, c, blend(blend(BACK, FLANK, smooth(0.25, 1.7, Math.abs(f)) * (0.8 + 0.2 * Math.sin(at[r] * 1.1))), BELLY, low), [f * 1.62, at[r], low, spot * 1.5]); } }
  grid(R - 1, C, 0);
  const strip = (from, to, cols, fn) => { const base = own.length / 5, a = at.findIndex((x) => x >= from), b = at.findLastIndex((x) => x <= to); for (let r = a; r <= b; r++) { const k = (at[r] - at[a]) / (at[b] - at[a]); for (let j = 0; j <= cols; j++) fn(r, at[r], k, j / cols); } grid(b - a, cols, base); };
  // the sail along its back: a spike every 1.7 m, skin between them; it grows into a blade at the tail
  strip(0.4, LONG - NECK, 5, (r, x, k, j) => { const wave = 0.5 + 0.5 * Math.cos(x / 1.68 * TAU), h = (0.45 + 0.95 * smooth(0, 9, x) - 0.75 * smooth(20, 44, x) + 2.0 * smooth(47, 56, x) * (1 - smooth(57, 61, x))) * (0.55 + 0.45 * wave); put(r, 0, girth(x) * 0.95 + j * h, -1, 0, blend(FIN, TIP, j * j * 0.75), [x / 1.68, j, 2, 0.17 * j]); });
  strip(46, LONG - NECK, 4, (r, x, k, j) => { const wave = 0.5 + 0.5 * Math.cos(x / 1.68 * TAU), h = 1.7 * smooth(47, 56, x) * (1 - smooth(57, 61, x)) * (0.6 + 0.4 * wave); put(r, 0, -girth(x) * 0.8 - j * h, 1, 0, blend(FIN, TIP, j * j * 0.75), [x / 1.68, j, 2, 0.17 * j]); });
  for (const e of [-1, 1]) for (const [from, long, out] of [[9.5, 6.5, 4.6], [31, 4.6, 2.9]])      // two pairs of fins, swept back
    strip(from, from + long, 8, (r, x, k, j) => { const l = out * Math.sin(Math.min(1, k * 1.9) * Math.PI / 2) ** 0.8 * (1 - smooth(0.52, 1, k) * 0.94) * (0.86 + 0.14 * Math.cos(k * 40)), g = girth(x) * 0.8, dy = -0.42 + 0.35 * j; put(r, e * (g + j * l), -g * 0.3 + dy * j * l, -dy, e, blend(FIN, TIP, j * j * 0.7), [k * 6 + j, j, 2, 0.17 * j]); });
  const N = own.length / 5, g = new THREE.BufferGeometry(); for (const n of ["position", "normal"]) g.setAttribute(n, new THREE.BufferAttribute(new Float32Array(N * 3), 3).setUsage(THREE.DynamicDrawUsage));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setAttribute("skin", new THREE.Float32BufferAttribute(skin, 4)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 50); return { g, own: new Float32Array(own), at, N };
}
/** White rings and froth where it goes in and out. */
function froth(n) {
  const g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], 3)); g.setIndex([0, 2, 1, 0, 3, 2]); const at = new THREE.InstancedBufferAttribute(new Float32Array(n * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute("spot", at); const tall = new THREE.InstancedBufferAttribute(new Float32Array(n), 1).setUsage(THREE.DynamicDrawUsage); g.setAttribute("tall", tall); g.instanceCount = n;
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -30, uniforms: { uTime: { value: 0 }, uSky: { value: 1 } },
    vertexShader: "attribute vec4 spot; attribute float tall; uniform float uTime; varying vec2 vQ, vW; varying float vAge, vBig; void main() { vAge = (uTime - spot.z) / (2.0 + spot.w * 0.32); vBig = spot.w; vQ = position.xz; float r = vAge > 0.0 && vAge < 1.0 ? spot.w * (0.35 + 1.25 * sqrt(vAge)) : 0.0; vec3 p = vec3(spot.x, 0.05 + tall, spot.y) + position * r; vW = p.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }",
    fragmentShader: `uniform float uTime, uSky; varying vec2 vQ, vW; varying float vAge, vBig; float h1(vec2 p) { vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      float vn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }
      void main() { float d = length(vQ), lace = 1.0 - abs(vn(vW * 1.3 + uTime * 0.15) + 0.5 * vn(vW * 3.7) + 0.25 * vn(vW * 9.0) - 0.875) * 2.0, ring = exp(-pow((d - 0.82) / 0.07, 2.0)) + 0.55 * exp(-pow((d - 0.55) / 0.08, 2.0)), boil = 1.0 - smoothstep(0.1, 0.8, d);
        float a = clamp(ring * (0.25 + 0.6 * lace) + boil * smoothstep(0.25 + vAge * 0.6, 1.0 + vAge * 0.3, lace), 0.0, 1.0) * (1.0 - smoothstep(0.35, 1.0, vAge)) * (1.0 - smoothstep(0.92, 1.0, d)) * 0.8; if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.7, 0.77, 0.79) * uSky, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` }));
  m.frustumCulled = false; m.renderOrder = 3; let next = 0, last = -99, now = 0; const u = m.material.uniforms;
  m.add = (x, y, z, size) => { at.setXYZW(next, x, z, now, size); tall.setX(next, y); tall.needsUpdate = true; next = (next + 1) % n; last = now; at.needsUpdate = true; }; m.tick = (dt, sky) => { now += dt; u.uTime.value = now; u.uSky.value = sky; m.visible = now - last < 12; }; return m;
}

/* ---------------------------------------------------------------- its life */
export function makeSerpent() {
  const shared = { uNight: { value: 0 }, uNow: { value: 0 }, uAwake: { value: 0 } }, mat = skinMaterial(shared), B = bodyShape(), group = new THREE.Group(), body = new THREE.Mesh(B.g, mat), head = new THREE.Mesh(headShape(), mat), jaw = new THREE.Mesh(jawShape(), mat), drops = carSplash(1500), jet = carSplash(5200, 7), ways = WAYS.map((_, k) => wayOf(k)), foam = froth(48);
  for (const m of [body, head, jaw]) { m.castShadow = m.receiveShadow = true; m.renderOrder = 4; } jaw.position.set(0, -0.5, 1.15); head.add(jaw); head.matrixAutoUpdate = false; group.add(body, head, foam); group.visible = false;
  const bed = lay(BED), R = B.at.length, mid = new Float32Array(R * 9), wet = new Int8Array(R), raw = new Float32Array(R), rise = new Float32Array(R), G = { x: 0, z: 0, c: 1, s: 0, wl: 0, level: null }, T = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3(), O = new THREE.Vector3();
  const me = { group, drops, jet, foam, mode: "rest", s: bed.end, t: 0, way: bed, turn: Math.floor(Math.random() * WAYS.length), lift: 0, rested: REST, place: null, top: 0, shows: 0, head: new THREE.Vector3(), out: 0 };
  /** Where a point of its way is, s metres along it. */
  const pick = (A, s, v) => { const q = clamp(s / STEP, 0, me.way.n - 1.001), i = Math.floor(q), k = q - i, a = i * 3; return v.set(mix(A[a], A[a + 3], k), mix(A[a + 1], A[a + 4], k), mix(A[a + 2], A[a + 5], k)); };
  const world = (v, to) => to.set(G.x + G.s * v.z + G.c * v.x, G.wl + v.y, G.z + G.c * v.z - G.s * v.x);
  const up = (x, z) => (G.level ? G.level(G.x + G.s * z + G.c * x, G.z + G.c * z - G.s * x) - G.wl : 0);
  /** Bends the body along its way. */
  function pose(sway) {
    const W = me.way, half = 1.5; let lo = 1e9, hi = -1e9, lx = 1e9, hx = -1e9, lz = 1e9, hz = -1e9;
    for (let r = 0; r < R; r += 8) { pick(W.P, me.s - NECK - B.at[r], O); rise[r] = up(O.x, O.z); }      // (the big lakes lie a little higher or lower from place to place, as the land does)
    for (let r = 0; r < R; r++) { const r8 = r & 7, r0 = r - r8; if (r8) rise[r] = r0 + 8 < R ? mix(rise[r0], rise[r0 + 8], r8 / 8) : rise[r0]; }
    for (let r = 0; r < R; r++) {
      const s = me.s - NECK - B.at[r]; pick(W.P, s + half, T); pick(W.P, s - half, O); T.sub(O).normalize(); pick(W.P, s, O); pick(W.N, s, U); U.addScaledVector(T, -U.dot(T)).normalize(); X.crossVectors(U, T);
      const w = sway * 0.55 * Math.sin(B.at[r] * 0.36 - me.t * 3.4) * smooth(0, 16, B.at[r]), low = O.y + me.lift + X.y * w, y = low + rise[r]; raw[r] = low; mid.set([O.x + X.x * w, y, O.z + X.z * w, X.x, X.y, X.z, U.x, U.y, U.z], r * 9);
      lo = Math.min(lo, y); hi = Math.max(hi, y); lx = Math.min(lx, O.x); hx = Math.max(hx, O.x); lz = Math.min(lz, O.z); hz = Math.max(hz, O.z);
    }
    const p = B.g.attributes.position.array, n = B.g.attributes.normal.array, o = B.own;
    for (let i = 0, j = 0, k = 0; i < B.N; i++, j += 5, k += 3) { const m = o[j] * 9, x = o[j + 1], y = o[j + 2], a = o[j + 3], b = o[j + 4]; p[k] = mid[m] + mid[m + 3] * x + mid[m + 6] * y; p[k + 1] = mid[m + 1] + mid[m + 4] * x + mid[m + 7] * y; p[k + 2] = mid[m + 2] + mid[m + 5] * x + mid[m + 8] * y; n[k] = mid[m + 3] * a + mid[m + 6] * b; n[k + 1] = mid[m + 4] * a + mid[m + 7] * b; n[k + 2] = mid[m + 5] * a + mid[m + 8] * b; }
    B.g.attributes.position.needsUpdate = B.g.attributes.normal.needsUpdate = true; B.g.boundingSphere.center.set((lx + hx) / 2, (lo + hi) / 2, (lz + hz) / 2); B.g.boundingSphere.radius = Math.hypot(hx - lx, hi - lo, hz - lz) / 2 + 6;
    // the head sits on the first ring and looks where it is going
    pick(W.P, me.s, T); pick(W.P, me.s - NECK - 1, O); T.sub(O).normalize(); pick(W.N, me.s - NECK, U); U.addScaledVector(T, -U.dot(T)).normalize(); X.crossVectors(U, T); head.matrix.makeBasis(X, U, T).setPosition(mid[0], mid[1], mid[2]); head.matrixWorldNeedsUpdate = true;
    O.set(mid[0] + T.x * 3, mid[1] + T.y * 3, mid[2] + T.z * 3); me.at = [O.x, O.y, O.z]; world(O, me.head); me.high = O.y - rise[0]; me.eye ||= new THREE.Vector3(); O.set(...MID); O.y += rise[0]; world(O, me.eye); me.eye.lerp(me.head, me.mode === "show" ? Math.max(1 - smooth(1.5, 4, me.t), smooth(DANCE - 2, DANCE + 1, me.t)) : 1);      // where one looks: at the whole ∞, then at the head
  }
  function burst(x, z, y0, size, up, o) {      // a wall of water where it breaks the surface
    const r_ = Math.random, wx = G.x + G.s * z + G.c * x, wz = G.z + G.c * z - G.s * x; foam.add(x, y0, z, size); o.touch?.(wx, wz, size * 0.5, 0.05 * Math.sqrt(size));
    for (let i = 0, n = Math.round(size * 24); i < n; i++) { const a = r_() * TAU, q = 1.2 + 1.6 * r_(), out = (1.2 + 5 * r_()) * Math.sqrt(size / 8), v = (4 + 13 * r_() * r_()) * up; drops.add(wx + Math.cos(a) * q, G.wl + y0 + 0.1, wz + Math.sin(a) * q, Math.cos(a) * out, v, Math.sin(a) * out, 1.1 + 1.1 * r_(), i % 3 ? 0 : 1); }
  }
  /** Where its body goes through the water, and what runs off it in the air. */
  function water(dt, v, o) {
    const r_ = Math.random; let holes = 0; for (let r = 0; r < R; r += 2) {
      const m = r * 9, y = raw[r], y0 = rise[r], g = girth(B.at[r]), under = y < 0 ? 1 : 0, x = mid[m], z = mid[m + 2];
      if (r === 0 && wet[0] !== under) { const fast = Math.min(1, v / 14); if (fast > 0.25) { burst(x, z, y0, 6 + 7 * fast, 0.55 + 0.5 * fast, o); o.sound?.(fast); } }
      wet[r] = under;
      if (r && r < R - 6 && wet[r - 2] !== under && Math.abs(y) < 3) { holes++; const n = Math.min(9, v * dt * 9 * g); for (let i = r_(); i < n; i++) { const a = r_() * TAU, q = g * (0.9 + 0.5 * r_()); drops.add(G.x + G.s * (z + Math.sin(a) * q) + G.c * (x + Math.cos(a) * q), G.wl + y0 + 0.1, G.z + G.c * (z + Math.sin(a) * q) - G.s * (x + Math.cos(a) * q), Math.cos(a) * 2.2, 1.5 + 4.5 * r_(), Math.sin(a) * 2.2, 0.8 + 0.7 * r_(), i % 4 < 1 ? 1 : 0); } if (r_() < dt * 1.3) { foam.add(x, y0, z, 2.5 + 2 * g); o.touch?.(G.x + G.s * z + G.c * x, G.z + G.c * z - G.s * x, 2.4, 0.09); } }
      else if (y > 2 && y < 45 && r_() < dt * 9 * (1 - y / 50)) drops.add(G.x + G.s * z + G.c * (x + (r_() - 0.5) * g), G.wl + y0 + y - g, G.z + G.c * z - G.s * (x + (r_() - 0.5) * g), 0, -1, 0, 1.4, 0);
    }
    me.holes = holes;
  }
  /** The water it blows out of its mouth: a strong jet that breaks up into drops and mist and comes down in a curve. */
  const M0 = new THREE.Vector3(), M1 = new THREE.Vector3(), F0 = new THREE.Vector3(); let fresh = false, owed = 0;
  function blow(dt, v) {
    const e = head.matrix.elements; F0.set(e[8] - e[4] * 0.2, e[9] - e[5] * 0.2, e[10] - e[6] * 0.2).normalize(); M1.set(e[12] + e[8] * 4.3 - e[4] * 0.62, e[13] + e[9] * 4.3 - e[5] * 0.62, e[14] + e[10] * 4.3 - e[6] * 0.62);      // (between its jaws)
    const on = me.mode === "show" && raw[0] > 0.8 && me.t > 0.8 && me.t < ALL - 2 && (me.t < DANCE || Math.sin(me.t * 0.85 + 0.6) > -0.72), sky = me.t < DANCE + 1; if (!on) { fresh = false; me.blows = 0; return; } if (!fresh) M0.copy(M1); fresh = true; me.blows = 1;
    const r_ = Math.random, n = Math.min(150, (owed += dt * (sky ? 880 : 820))); owed -= Math.floor(n); if (owed > 1) owed = 0;
    if (sky) {      // into the sky, round and round; it comes down on the lake again as a shower
      if (r_() < dt * 9) { const q = r_() * TAU, l = 3 + 15 * r_(), x = M1.x + Math.cos(q) * l, z = M1.z + Math.sin(q) * l; if (me.t > 4 && (z > 2 || Math.abs(x) > 9)) foam.add(x, rise[0], z, 0.8 + 1.3 * r_()); }
      for (let i = 0; i < Math.floor(n); i++) { const k = r_(), turn = (me.t - (1 - k) * dt) * 5.2 + (i % 3) * TAU / 3, lean = 0.42 + 0.1 * (r_() - 0.5), a = Math.cos(turn) * lean + F0.x * 0.22 + (r_() - 0.5) * 0.1, c = Math.sin(turn) * lean + F0.z * 0.22 + (r_() - 0.5) * 0.1, go = 14.5 + 5 * r_(), up_ = go * (0.92 + 0.1 * r_()), x = mix(M0.x, M1.x, k), y = mix(M0.y, M1.y, k), z = mix(M0.z, M1.z, k), ca = a * go + F0.x * v * 0.5, cc = c * go + F0.z * v * 0.5, X_ = G.s * cc + G.c * ca, Z_ = G.c * cc - G.s * ca; jet.add(G.x + G.s * z + G.c * x, G.wl + y, G.z + G.c * z - G.s * x, X_, up_, Z_, r_() < 0.06 ? 2 : 4.6 + 1.4 * r_(), i % 17 === 0 ? 1 : 3, (1 - k) * dt); }
      M0.copy(M1); return;
    }
    for (let i = 0; i < Math.floor(n); i++) { const k = r_(), mist = r_() < 0.13, w = mist ? 0.16 : 0.03 + 0.1 * r_() * r_(), go = (15 + 9 * r_()) * (mist ? 0.7 : 1) + v * 0.75, a = F0.x + (r_() - 0.5) * 2 * w, b = F0.y + (r_() - 0.5) * 2 * w, c = F0.z + (r_() - 0.5) * 2 * w, x = mix(M0.x, M1.x, k), y = mix(M0.y, M1.y, k), z = mix(M0.z, M1.z, k), A = 0.13;      // (it is seen from the moment it leaves the throat)
      const X_ = (G.s * c + G.c * a) * go, Z_ = (G.c * c - G.s * a) * go; jet.add(G.x + G.s * z + G.c * x - X_ * A, G.wl + y - b * go * A + 0.08, G.z + G.c * z - G.s * x - Z_ * A, X_, b * go, Z_, 1.3 + 0.9 * r_(), mist ? 1 : 0, A + (1 - k) * dt); }
    M0.copy(M1);
  }
  /** A friend's device woke it: the same way, as far along. */
  me.follow = (k, since) => { if (!me.place || !(since >= 0 && since < ALL - 3) || !ways[k]) return; if (me.mode === "show" && me.which === k && Math.abs(me.t - since) < 1.5) return; me.way = ways[k]; me.which = k; me.mode = "show"; me.lift = 0; me.t = since; me.i = me.way.from; while (me.i < me.way.n - 1 && me.way.T[me.i + 1] <= since) me.i++; me.s = me.i * STEP; me.top = 0; };
  function wake() { me.way = ways[me.turn]; me.which = me.turn; me.turn = (me.turn + 1 + Math.floor(Math.random() * (WAYS.length - 1))) % WAYS.length; me.mode = "show"; me.t = 0; me.i = me.way.from; me.top = 0; me.shows++; }
  /** The car has gone: down into the deep, from wherever it is just now. */
  function dive() {
    const W = me.way, a = Math.max(0, Math.floor((me.s - LONG - 6) / STEP)), b = Math.min(W.n - 1, Math.floor(me.s / STEP)), was = []; for (let i = a; i <= b; i++) was.push([W.P[i * 3], W.P[i * 3 + 1], W.P[i * 3 + 2]]);
    const p = was[was.length - 1], q = was[Math.max(0, was.length - 7)], l = Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) || 1, d = p.map((v, i) => (v - q[i]) / l), f = clamp(p[2] + d[2] * 16, -8, 22), side = Math.sign(p[0]) || 1, x = clamp(p[0] + d[0] * 16, -50, 50), ea = f < 9 ? side * Math.max(18, x * side) : x, start = p.map((v, i) => v + d[i] * 6), far = Math.sign(ea) || 1;
    const tail = lay([p, start, ...(p[1] > 14 ? [[mix(start[0], ea, 0.75), p[1] * 0.55, mix(start[2], f, 0.75)]] : []), [ea, Math.min(-3, p[1] * 0.1 - 4), f], [ea + far * 5, -15, f + 2], [ea + far * 22, -19, f], [ea + far * 100, -19, f]], [W.N[b * 3], W.N[b * 3 + 1], W.N[b * 3 + 2]]), n = was.length - 1, P = new Float32Array((n + tail.n) * 3), N = new Float32Array(P.length);
    for (let i = 0; i < n; i++) { P.set(was[i], i * 3); N.set(W.N.subarray((a + i) * 3, (a + i) * 3 + 3), i * 3); } P.set(tail.P, n * 3); N.set(tail.N, n * 3);
    me.way = { P, N, n: n + tail.n, end: (n + tail.n - 1) * STEP }; me.s = n * STEP; me.mode = "dive";
  }
  /** Places to keep in the picture: its head now and where that will be a little later, and the front of its body. */
  const seen = Array.from({ length: 4 }, () => new THREE.Vector3());
  me.sights = () => { const live = me.mode === "show"; [0, 16, 34].forEach((ahead, i) => { pick(me.way.P, Math.min(me.way.end, me.s + (live ? ahead : 0)), T); T.y = Math.max(0, T.y + me.lift) + rise[0]; world(T, seen[i]); }); T.fromArray(mid, 9 * 48); T.y = Math.max(0, T.y); world(T, seen[3]); return seen; };
  /** May it turn down here? Beside the drive or beyond its end, never above it, nor among the fish. */
  const free = () => { const [x, , z] = me.at; return z > 8 || (z > -12 && Math.abs(x) > 16); };
  /** p: { c: the lake's own number, x, z: the end of the drive, ux, uz: which way it runs, wl: the water's height there, level(x, z): its height elsewhere, if it isn't the same }; on: is the car on the planks? o: { night, sky, touch(x, z, broad, power), sound(k) } */
  me.tick = (dt, p, on, o) => {
    if (!p) { group.visible = false; me.place = null; me.out = 0; return; }
    if (me.place !== p.c) { me.place = p.c; Object.assign(G, { x: p.x, z: p.z, c: p.uz, s: p.ux, wl: p.wl, level: p.level }); group.position.set(p.x, p.wl, p.z); group.rotation.y = Math.atan2(p.ux, p.uz); me.way = bed; me.s = bed.end; me.lift = 0; me.mode = "rest"; me.rested = REST; me.still = false; me.t = 0; wet.fill(0); }
    group.visible = true; shared.uNight.value += (o.night - shared.uNight.value) * Math.min(1, dt * 2 + (me.still ? 0 : 1)); let v = 0, sway = 0;
    if (me.mode === "rest") { me.rested += dt; if (on && me.rested > REST && !o.hold) wake(); else if (!on) me.rested = Math.max(me.rested, REST); }
    if (me.mode === "show") {
      me.t += dt; const W = me.way; while (me.i < W.n - 1 && W.T[me.i + 1] <= me.t) me.i++; const was = me.s; me.s = me.i >= W.n - 1 ? W.end : (me.i + clamp((me.t - W.T[me.i]) / (W.T[me.i + 1] - W.T[me.i]), 0, 1)) * STEP; v = (me.s - was) / Math.max(dt, 1e-3); sway = smooth(0, 3, me.t) * smooth(ALL, ALL - 4, me.t);
      if (me.t >= ALL) { me.mode = "rest"; me.rested = 0; me.still = false; } else if (!on && me.t > 1.5 && me.t < ALL - 9 && me.at && free()) dive();
    } else if (me.mode === "dive") { me.t += dt; v = 19; sway = 1; me.s += v * dt; if (me.s >= me.way.end - 2) { me.mode = "rise"; me.way = bed; me.s = bed.end; me.lift = -13; sway = v = 0; } }
    else if (me.mode === "rise") { me.lift = Math.min(0, me.lift + dt * mix(0.5, 3.2, smooth(0, -5, me.lift))); if (me.lift === 0) { me.mode = "rest"; me.rested = REST; me.still = false; } }
    const moving = me.mode !== "rest"; if (moving || !me.still) { pose(sway); me.gape = mix(me.gape || 0, me.blows ? 1 : 0, 0.12); jaw.rotation.x = 0.08 + 0.42 * me.gape * (0.9 + 0.1 * Math.sin(me.t * 2.3)); me.still = !moving; }      // lying still it costs nothing
    if (v > 1) water(dt, v, o); if (moving) blow(dt, v); shared.uNow.value = (shared.uNow.value + dt * (moving ? 1 : 0.35)) % 6283.1853; shared.uAwake.value += ((moving ? 1 : 0) - shared.uAwake.value) * Math.min(1, dt * 1.5); me.top = Math.max(me.top, moving ? me.high : 0); me.out = me.mode === "show" ? smooth(1, 3.5, me.t) * smooth(ALL, ALL - 4, me.t) : 0; const lit = shared.uNight.value; drops.tick(dt, Math.max(o.sky, 0.3 * lit)); jet.material.uniforms.uTone.value.set(mix(0.62, 0.3, lit), mix(1.35, 1.5, lit), mix(1.5, 1.7, lit)); jet.tick(dt, Math.max(o.sky, 0.95 * lit)); foam.tick(dt, Math.max(o.sky, 0.25 * lit));      // (by night its own shine falls on the water)
  };
  return me;
}
