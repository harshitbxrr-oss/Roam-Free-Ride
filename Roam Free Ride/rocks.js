/* Along the mountain roads: rock that hangs out over the road, walls of old snow the road is cut through, and the stone wall that holds the road up where a stream goes over its edge. */
import * as THREE from "three";
import { laid } from "./road.js";
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
const spot = (way, z, far) => { const a = laid(far), t = -(way.x(z - 1) - way.x(z + 1)) / 2, c = 1 / Math.hypot(1, t); return [way.x(z) + c * a, z - c * t * a]; };
/** A surface over rows of points; at(k, j) → { p, uv, c }. up: a point it must look towards. */
function* skin(rows, cols, at, mat, seen) {
  const pos = [], uv = [], col = [], idx = [], W = cols + 1;
  for (let k = 0; k <= rows; k++) { for (let j = 0; j <= cols; j++) { const q = at(k, j); pos.push(...q.p); uv.push(...q.uv); col.push(...q.c); } if (k % 4 === 3) yield; }
  for (let k = 0; k < rows; k++) for (let j = 0; j < cols; j++) { const a = k * W + j; idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal, p = g.attributes.position; let s = 0; for (let k = 0; k <= rows; k += 3) { const e = seen(k); for (let j = 0; j <= Math.floor(cols * e[3]); j++) { const i = k * W + j; s += n.getX(i) * (e[0] - p.getX(i)) + n.getY(i) * (e[1] - p.getY(i)) + n.getZ(i) * (e[2] - p.getZ(i)); } }
  if (s < 0) { for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); g.computeVertexNormals(); }
  g.computeBoundingSphere(); const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m;
}
/* The cliff cut away for the road: from the foot of the wall up and out over the lanes, then back into the hill. [metres right of the middle on the hill's side, height] */
const ROOF = [[13.6, -1.2], [13.9, 1], [14.2, 2.6], [13.9, 4.2], [12.8, 5.8], [10.6, 7], [7.6, 7.9], [4.6, 8.6], [1.6, 9.2], [-1.4, 9.9], [-3.4, 11], [-4, 12.8], [-2.6, 15], [1, 17.4], [6, 19.6], [12, 21.4], [19, 22.6], [27, 23]];
export function* overhang(way, [from, to, whole0, whole1], land, noise, mat, tint) {
  const stops = way.stops(from, to, 1.6), side = way.hillSide((whole0 + whole1) / 2), s0 = way.along(whole0), s1 = way.along(whole1), fine = []; for (let i = 0; i + 1 < ROOF.length; i++) for (const t of [0, 0.5]) fine.push([mix(ROOF[i][0], ROOF[i + 1][0], t), mix(ROOF[i][1], ROOF[i + 1][1], t)]); fine.push(ROOF.at(-1), [36, 20]); const run = [0]; for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  return yield* skin(stops.length - 1, fine.length - 1, (k, j) => {
    const z = stops[k], s = way.along(z), end = Math.min(s - s0, s1 - s), out = smooth(-1, 17, end + 7 * (noise(s / 6, 3) - 0.5)), y0 = way.y(z), [a0, h0] = fine[j], over = smooth(4, 8, h0), last = j >= fine.length - 2;
    const n1 = noise(s / 7.3 + 11, j / 3.1) - 0.5, n2 = noise(s / 2.6, j / 1.4 + 30) - 0.5, n3 = noise(s / 12 + 40, 7) - 0.5, bulge = (n1 * 2.6 + n2 * 1.1) * (last ? 0 : 1);
    let a = mix(Math.max(13.7, a0), a0 + n3 * 5 * over, out), h = mix(Math.min(h0, 3 + h0 * 0.55), h0, out); a += Math.max(h0 < 4.5 ? -0.25 : -9, bulge * (h0 > 11 ? 1 : 0.35)); h += Math.abs(bulge) * (h0 > 5 ? 0.75 : 0); if (a < 12.6 && h0 > 4) h = Math.max(h, 6.6);
    const [x, zz] = spot(way, z, a * side); let y = y0 + h; if (last) y = Math.min(y, land(x, zz) - 1.5); else if (j === fine.length - 3) y = Math.max(y0 + h0 * 0.6, Math.min(y, land(x, zz) + 6));
    const shade = 1.55 * (0.62 + 0.55 * noise(s / 4.4, h0 / 2.2 + 9) + 0.25 * n2) * mix(0.72, 1.1, smooth(9, 14, h0)) * (1 - 0.35 * smooth(0.62, 0.8, noise(s / 2.1, h0 / 9 + 70))), warm = noise(s / 9 + 3, h0 / 5);
    return { p: [x, y, zz], uv: [s / 9 + 0.12 * n1, run[j] / 9 + 0.1 * n2], c: [shade * mix(1.02, 1.28, warm) * tint[0], shade * tint[1], shade * mix(0.95, 0.74, warm) * tint[2]] };
  }, mat, (k) => { const [x, z] = spot(way, stops[k], 0); return [x, way.y(stops[k]) + 2, z, 0.5]; });
}
let snow = null;
/* Melting snow close to: hollows, crust, streaks of grit running down it. */
function icy_(sh) {
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt_;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt_ = (modelMatrix * vec4(position, 1.0)).xyz;");
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
    varying vec3 vAt_; float hh_(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
    float nn_(vec3 p) { vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(mix(hh_(i), hh_(i + vec3(1, 0, 0)), f.x), mix(hh_(i + vec3(0, 1, 0)), hh_(i + vec3(1, 1, 0)), f.x), f.y), mix(mix(hh_(i + vec3(0, 0, 1)), hh_(i + vec3(1, 0, 1)), f.x), mix(hh_(i + vec3(0, 1, 1)), hh_(i + 1.0), f.x), f.y), f.z); }
    float lump_(vec3 p) { p = mod(p, 900.0); return nn_(p * vec3(1.9, 0.55, 1.9)) * 0.5 + nn_(p * vec3(4.6, 1.5, 4.6)) * 0.3 + nn_(p * 11.0) * 0.2 * (1.0 - smoothstep(10.0, 30.0, length(vViewPosition))) + 0.1 * smoothstep(10.0, 30.0, length(vViewPosition)); }`)
    .replace("#include <color_fragment>", "#include <color_fragment>\n  float lie_ = lump_(vAt_); diffuseColor.rgb *= mix(vec3(0.5, 0.58, 0.68), vec3(1.0), smoothstep(0.24, 0.56, lie_)); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.3, 0.27, 0.23), 0.5 * smoothstep(0.6, 0.78, nn_(mod(vAt_, 900.0) * vec3(2.3, 0.35, 2.3) + 40.0)) * smoothstep(0.35, 0.6, nn_(mod(vAt_, 900.0) * 7.0)));")
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n  { float near_ = 1.0 - smoothstep(8.0, 34.0, length(vViewPosition)); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt_ = dot(px, r1) * faceDirection; vec2 dh = clamp(vec2(dFdx(lie_), dFdy(lie_)) * 0.55, -0.1, 0.1) * near_; vec3 pn = abs(dt_) * normal - sign(dt_) * (dh.x * r1 + dh.y * r2); if (dot(pn, pn) > 1e-12) normal = normalize(pn); }");
}
/** Both walls of a cut through deep, half melted snow: fluted, with teeth along the top, grey and dripping at the foot. */
export function* snowWalls(way, [from, to, whole0, whole1], land, noise, low = null) {
  snow ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, envMapIntensity: 0.8 }); if (!snow.userData.grain) { snow.userData.grain = 1; snow.onBeforeCompile = icy_; snow.customProgramCacheKey = () => "snowwall1"; } const group = new THREE.Group(), stops = way.stops(from, to, low ? 1 : 0.55), s0 = way.along(whole0), s1 = way.along(whole1);
  const LINE = [[0, -0.12], [0.02, 0.1], [0.08, 0.3], [0.2, 0.5], [0.4, 0.7], [0.7, 0.88], [1.15, 1], [2, 0.94], [3.4, 1.02], [5.2, 0.9], [7.6, 0.72], [10.5, 0.35]];
  for (const side of [-1, 1]) group.add(yield* skin(stops.length - 1, LINE.length - 1, (k, j) => {
    const z = stops[k], s = way.along(z), end = Math.min(s - s0, s1 - s), own = side * 40, tall = low ? low(z) * (side === way.hillSide(z) ? 1.5 : 0.75) * (0.6 + 0.9 * noise(s / 7 + own, 2)) : (side > 0 ? 5.2 : 3.8) * (0.72 + 0.62 * noise(s / 19 + own, 2)) * smooth(0, 22, end), [o_, t] = LINE[j], o = low ? o_ * 0.42 : o_;
    const flute = Math.abs(noise(s / 1.3 + own, t * 1.6 + 5) - 0.5) * 2, big = noise(s / 5.5 + own, 9), tooth = !low && j >= 5 && j <= 9 ? (1 - Math.abs(noise(s / 0.95 + own, j * 2.3) * 2 - 1)) * 1.7 * smooth(1.5, 3.5, tall) : 0;
    const a = (low ? 12.45 : 12.75) + o * (0.85 + 0.5 * big) + (j && j < 7 ? (low ? 0.25 : 1) * (flute * 1.25 * smooth(0, 0.3, t) + big * 1.3) + 0.7 * (noise(s / 2.6 + own, t * 4 + 30) - 0.5) : 0), [x, zz] = spot(way, z, side * a), g = land(x, zz), foot = way.y(z), h = j === LINE.length - 1 ? g - 0.6 : low ? (tall < 0.06 ? Math.min(foot, g) - 0.8 : Math.max(foot + tall * t - 0.2, j > 6 ? g + 0.25 * tall * t : -1e3)) : Math.max(foot + tall * t + tooth - 0.25, j > 7 ? g + tall * t * 0.5 + tooth - 0.3 : -1e3);
    const dirt = (low ? 0.4 : 1) * (1 - smooth(0.05, 0.4, t)) * 0.45 + 0.28 * smooth(0.6, 0.85, noise(s / 3 + own, j / 2 + 20)) * (t < 0.9 ? 1 : 0.3), hole = 1 - 0.55 * flute * (j < 6 ? 1 : 0.35); return { p: [x, h, zz], uv: [s / 4, a / 4], c: [mix(0.9, 0.42, dirt) * hole, mix(0.94, 0.42, dirt) * hole, mix(1, 0.41, dirt) * Math.min(1, hole + 0.06)] };
  }, snow, (k) => { const [x, z] = spot(way, stops[k], 0); return [x, way.y(stops[k]) + 4, z, 0.6]; }));
  return group;
}
/** The wall of rough stones under the road's left edge at a crossing. */
export function* edgeWall(way, zf, level, mat, tint) {
  const COLS = 132, ROWS = 14, dice = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); }, deep = way.DROP + 2.2;
  return yield* skin(ROWS, COLS, (k, j) => { const s = (j / COLS * 2 - 1) * 72, t = Math.max(0, (k - 2) / (ROWS - 2)), d = k === 0 ? -12.6 : k === 1 ? -13.6 : -13.95 - 0.55 * t - 0.16 * dice(j, k), [x, z] = way.at(zf, s, d), stone = 0.42 + 0.5 * dice(Math.floor((j + (k % 2)) / 2), k * 3), wet = 0.62; return { p: [x, level - 0.2 - (k < 2 ? 0 : deep * t), z], uv: [s / 4, t * deep / 4], c: [stone * wet * tint[0], stone * wet * 0.97 * tint[1], stone * wet * 0.92 * tint[2]] }; }, mat, () => { const [x, z] = way.at(zf, 0, -40); return [x, level - 3, z, 1]; });
}
