/* The great bridges of the two new maps: how the road rises to them and the water spreads beneath, their decks, cables and lights, and what
   moves on the water: ships, whales, dolphins and sharks. The towers, ships and animals are our own models (tools/lands/sea.py, models/lands/sea.bin). */
import * as THREE from "three";
import { sheet } from "./water.js";

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mod = (n, m) => ((n % m) + m) % m, mix = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2, G = 9.81;
const DOWN = 100, EDGE = 16.3;                                    // the road's height in the tower models, and half the breadth of a deck (m)
/* z: its middle · hb: half its length · tall: how high the road runs over the water · sea: 1 the open sea lies on its right */
export const SPANS = {
  valley: [{ z: -1330, hb: 200, kind: "teal", name: "The teal gorge bridge", tall: 26, ramp: 240 }, { z: -2340, hb: 330, kind: "red", name: "The great red bridge", tall: 27, ramp: 250 }, { z: -3640, hb: 330, kind: "white", name: "The white needles", tall: 28, ramp: 250 }],
  india: [{ z: -5560, hb: 215, kind: "yellow", name: "The golden gorge bridge", tall: 48, ramp: 120, gorge: 1 }, { z: -7850, hb: 300, kind: "white", name: "The white needles", tall: 26, ramp: 250, below: 13 }, { z: -9380, hb: 330, kind: "long", name: "The long bridge of Kutch", tall: 22, ramp: 240, below: 9 },
    { z: -10560, hb: 270, kind: "red", name: "The red sea link", tall: 26, ramp: 240, below: 4, sea: 1 }, { z: -13860, hb: 300, kind: "teal", name: "The teal sea bridge", tall: 26, ramp: 270, below: 4, sea: 1 }],
};
/* tower: its model and how high it stands over the road · at: where the towers stand (share of hb, or metres) · lanes: how far from the middle the ships pass, near the bridge and out on the water */
const KINDS = {
  red: { tower: "towerred", top: 70.4, at: (b) => [-0.62 * b.hb, 0.62 * b.hb], cable: "#d8d4c8", rope: "#dcdad2", deck: "#b9b6ac", rail: "#e6e3da", light: "#ffd9a0", lanes: [78, 112] },
  teal: { tower: "towerteal", top: 64.2, at: (b) => [-0.62 * b.hb, 0.62 * b.hb], cable: "#3fc0b6", rope: "#8fd6cf", deck: "#4aa9a2", rail: "#d6ebe8", light: "#a8fff2", lanes: [54, 86] },
  yellow: { tower: "toweryellow", top: 59.4, at: (b) => [-0.62 * b.hb, 0.62 * b.hb], cable: "#ece9e0", rope: "#e4e1d8", deck: "#8c8f8e", rail: "#eceae2", light: "#ffd27a", lanes: [54, 86], truss: "#7c8488" },
  white: { tower: "pylon", top: 70, at: (b) => (b.hb > 280 ? [-0.75, -0.25, 0.25, 0.75].map((q) => q * b.hb) : [-0.5 * b.hb, 0.5 * b.hb]), stays: 1, rope: "#f2f4f5", deck: "#d9dcdc", rail: "#f3f4f4", light: "#cfe4ff", lanes: [-0.5, -0.5] },
  long: { tower: "viapylon", top: 50, at: () => [-85, 85], stays: 2, rope: "#e9e7de", deck: "#c9c5b8", rail: "#dedbd0", light: "#ffe6b8", lanes: [48, 92], piers: 1 },
};
export function planSpans(way, sp) {
  return SPANS[sp].map((s) => ({ ...s, K: KINDS[s.kind] }));
}

/* ---------------------------------------------------------------- building */
let mats = null;
function looks() {
  if (mats) return mats; const deck = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.72, side: THREE.DoubleSide });
  deck.onBeforeCompile = (sh) => {      // rain streaks and joints, so the long sides are not one flat colour
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt; float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5); } float n1(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y); }")
      .replace("#include <color_fragment>", "#include <color_fragment>\n{ float near_ = 1.0 - smoothstep(0.05, 0.4, fwidth(vAt.z) + fwidth(vAt.x)); diffuseColor.rgb *= 0.80 + 0.26 * n1(vec2(vAt.z * 0.9 + vAt.x, vAt.y * 0.35)) + 0.12 * (n1(vec2(vAt.z, vAt.x) * 5.0) - 0.5) * near_; float seam = abs(fract(vAt.z / 12.0) - 0.5) * 12.0; diffuseColor.rgb *= 1.0 - 0.45 * smoothstep(0.09, 0.03, seam) * near_; }");
  }; deck.customProgramCacheKey = () => "deck1";
  const bar = new THREE.MeshStandardMaterial({ roughness: 0.42, metalness: 0.35 }), bead = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uOn: { value: 0 } },
    vertexShader: "attribute vec4 glow; uniform float uOn; varying vec3 vC; varying float vA; void main() { vC = glow.rgb; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; float px = glow.a * projectionMatrix[1][1] * 1500.0 / max(1.0, -mv.z); gl_PointSize = uOn > 0.5 ? clamp(px, 3.0, 46.0) : 0.0; vA = min(1.0, px / 3.0 + 0.25) * exp(mv.z / 900.0); if (uOn < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0); }",
    fragmentShader: "varying vec3 vC; varying float vA; void main() { float d = length(gl_PointCoord - 0.5) * 2.0; if (d > 1.0) discard; float core = smoothstep(0.42, 0.18, d), halo = (1.0 - d) * (1.0 - d); gl_FragColor = vec4((mix(vC, vec3(1.0), 0.55) * core * 2.6 + vC * halo * 0.9) * vA, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n }" });
  const rod = new THREE.CylinderGeometry(1, 1, 1, 6, 1, true), post = new THREE.BoxGeometry(1, 1, 1), none = 0;
  return (mats = { deck, bar, bead, rod, post });
}
export const nightLights = (on) => { if (mats) mats.bead.uniforms.uOn.value = on; };
const M = new THREE.Matrix4(), P = new THREE.Vector3(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), E = new THREE.Euler(), UP = new THREE.Vector3(0, 1, 0), D = new THREE.Vector3(), C = new THREE.Color();
function instances(g, mat, list, shadow) {
  if (!list.length) return null; const im = new THREE.InstancedMesh(g, mat, list.length); list.forEach(([m, c], i) => { im.setMatrixAt(i, m); im.setColorAt(i, C.set(c)); });
  im.computeBoundingSphere(); im.userData.keep = true; im.castShadow = im.receiveShadow = !!shadow; return im;
}
const stick = (a, b, r) => { D.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]); const l = D.length(); return new THREE.Matrix4().compose(P.set((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2), Q.setFromUnitVectors(UP, D.divideScalar(l)), S.set(r, l, r)); };
/** The part of a bridge between z0 and z1. zb: where its middle is on this lap. */
export function buildBridge(L, way, b, zb, z0, z1, group) {
  const K = b.K, U = looks(), hb = b.hb, from = Math.min(z0, zb + hb + 14), to = Math.max(z1, zb - hb - 14), rods = [], posts = [], beads = [], put = (o) => { if (o) group.add(o); return o; }; if (from <= to) return;
  const at = (z, a, y) => { const [x, zz] = way.at(z, 0, a); return [x, way.y(z) + y, zz]; }, yaw = (z) => Math.atan2(-(way.x(z - 1) - way.x(z + 1)) / 2, 1), own = (z) => z <= z0 && z > z1, stops = way.stops(from, to, 5);
  // a shape drawn along the road: ring [[a, y]...], each side with its own colour
  const along = (ring, cols, closed = false) => {
    const pos = [], col = [], idx = [], n = closed ? ring.length : ring.length - 1;
    for (let k = 0; k < n; k++) { const p = ring[k], q = ring[(k + 1) % ring.length], o = pos.length / 3; C.set(cols[k % cols.length]); for (const z of stops) { pos.push(...at(z, p[0], p[1]), ...at(z, q[0], q[1])); col.push(C.r, C.g, C.b, C.r, C.g, C.b); } for (let i = 0; i + 1 < stops.length; i++) { const a = o + i * 2; idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
  };
  const deep = K.truss ? 1.5 : 3.5, dark = "#6d7172", half = [[11.43, 0.045], [15.05, 0.03], [15.05, 0.34], [15.55, 0.34], [15.55, -0.45], [EDGE, -0.6], [EDGE, -1.25], [9.4, -deep]], ring = [...half, ...half.map(([a, y]) => [-a, y]).reverse()];
  const hue = ["#a3a19a", K.rail, K.rail, K.deck, K.deck, K.deck, K.deck, dark, K.deck, K.deck, K.deck, K.deck, K.rail, K.rail, "#a3a19a"], deck = put(new THREE.Mesh(along(ring, hue), U.deck)); deck.castShadow = deck.receiveShadow = true;
  for (const s of [-1, 1]) for (const [y, w] of [[0.7, 0.05], [1.05, 0.05], [1.42, 0.085]]) { const a = s * 15.3, m = put(new THREE.Mesh(along([[a - w, y - w], [a + w, y - w], [a + w, y + w], [a - w, y + w]], [K.rail], true), U.deck)); m.castShadow = y > 1.2; }
  for (const z of stops) if (own(z)) for (const s of [-1, 1]) { const p = at(z, s * 15.3, 0.87); posts.push([new THREE.Matrix4().compose(P.set(...p), Q.setFromAxisAngle(UP, yaw(z)), S.set(0.12, 1.1, 0.16)), K.rail]); }
  if (K.truss) { const list = way.stops(from, to, 7.5); for (let i = 0; i < list.length; i++) for (const s of [-1, 1]) { const z = list[i], n = list[i + 1]; rods.push([stick(at(z, s * 15.6, -1.1), at(z, s * 15.6, -7.4), 0.2), K.truss]); if (s > 0) rods.push([stick(at(z, -15.6, -7.4), at(z, 15.6, -7.4), 0.2), K.truss], [stick(at(z, -15.6, -7.4), at(z, 0, -1.5), 0.16), K.truss], [stick(at(z, 15.6, -7.4), at(z, 0, -1.5), 0.16), K.truss]); if (n === undefined) continue; rods.push([stick(at(z, s * 15.6, -7.4), at(n, s * 15.6, -7.4), 0.3), K.truss], [i % 2 ? stick(at(z, s * 15.6, -7.4), at(n, s * 15.6, -1.1), 0.17) : stick(at(z, s * 15.6, -1.1), at(n, s * 15.6, -7.4), 0.17), K.truss]); } }
  // towers and piers, each on its island where it stands in the water
  const towers = K.at(b), models = [], feet = [], piers = [], small = [], lamps = [], wet = (d) => Math.abs(d) < hb - 0.85 * (b.deck - b.wl) + 4;
  for (const d of towers) { const z = zb + d; if (!own(z)) continue; const [x, y, zz] = at(z, 0, 0); models.push([x, y - DOWN, zz, yaw(z), 1]); if (wet(d)) feet.push([x, b.wl, zz, yaw(z), 1]); }
  const stand = []; if (K.piers) for (let d = 125; d < hb; d += 40) stand.push(d, -d); stand.push(hb - 6, 6 - hb); if (K.cable) stand.push(hb + 9, -hb - 9);
  for (const d of stand) { const z = zb + d; if (!own(z)) continue; const [x, y, zz] = at(z, 0, 0); piers.push([x, y - DOWN, zz, yaw(z), 1]); if (wet(d)) small.push([x, b.wl, zz, yaw(z), 1]); }
  put(L.many(K.tower, models, "tower")); put(L.many("towerfoot", feet, "tower")); put(L.many("pier", piers, "tower")); put(L.many("pierfoot", small, "tower"));
  for (let d = -hb + 10; d <= hb; d += 40) { const z = zb + d; if (!own(z) || towers.some((q) => Math.abs(q - d) < 8)) continue; for (const s of [-1, 1]) { const p = at(z, s * 14.5, 0); lamps.push([p[0], p[1], p[2], yaw(z) + (s < 0 ? Math.PI : 0), 1]); } }
  put(L.many("bridgelamp", lamps, "", false)); if (K.piers) { const z = zb + 205; if (own(z)) { const p = at(z, 0, 0); put(L.many("gantry", [[p[0], p[1], p[2], yaw(z), 1]])); } }
  // cables
  if (K.cable) {
    const T = towers[1], end = hb + 9, top = way.y(zb + T) + K.top, low = way.y(zb) + 3.2, high = (d) => { const a = Math.abs(d); if (a <= T) return low + (top - low) * (a / T) ** 2; const q = (a - T) / (end - T), foot = way.y(zb + Math.sign(d) * end) + 0.6; return mix(top, foot, q) - 7 * 4 * q * (1 - q) * 0.5; };
    const list = [], a0 = Math.max(-end, z1 - zb), a1 = Math.min(end, z0 - zb), n = Math.max(1, Math.round((a1 - a0) / 5)); for (let i = 0; i <= n; i++) list.push(a0 + (a1 - a0) * i / n);
    for (const s of [-1, 1]) {
      const pos = [], nor = [], idx = [], N = 9; list.forEach((d) => { const [x, , zz] = at(zb + d, s * 16.5, 0), y = high(d), slope = (high(d + 0.5) - high(d - 0.5)), k = 1 / Math.hypot(1, slope); for (let j = 0; j < N; j++) { const t = j / N * TAU, u = Math.cos(t), v = Math.sin(t); pos.push(x + u * 0.46, y + v * 0.46 * k, zz - v * 0.46 * slope * k); nor.push(u, v * k, -v * slope * k); } });
      for (let i = 0; i + 1 < list.length; i++) for (let j = 0; j < N; j++) { const a = i * N + j, c = i * N + (j + 1) % N; idx.push(a, a + N, c, c, a + N, c + N); }
      const g = new THREE.BufferGeometry(), count = pos.length / 3; C.set(K.cable); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(Array.from({ length: count }, () => [C.r, C.g, C.b]).flat(), 3)); g.setIndex(idx); put(new THREE.Mesh(g, U.deck)).castShadow = true;
      for (let d = Math.ceil(-hb / 9) * 9; d <= hb; d += 9) { const z = zb + d, y = high(d) - way.y(z); if (!own(z) || y < 1.6 || towers.some((q) => Math.abs(q - d) < 4)) continue; for (const e of [-0.22, 0.22]) rods.push([stick(at(z + e, s * 16.5, y), at(z + e, s * 16.1, -0.6), 0.055), K.rope]); }
      for (let d = Math.ceil(-end / 5) * 5; d <= end; d += 5) { const z = zb + d; if (!own(z)) continue; const p = at(z, s * 16.5, 0); beads.push([p[0], high(d) + 0.75, p[2], 0.8]); }
    }
  }
  if (K.stays) for (const d of towers) {
    const z = zb + d, near = Math.min(...towers.filter((q) => q !== d).map((q) => Math.abs(q - d)), 1e9), reach = Math.min(near / 2 - 3, hb - Math.abs(d) - 4, 78), n = 11; if (z - 90 > z0 || z + 90 < z1) continue;
    for (const s of [-1, 1]) for (const f of [-1, 1]) for (let i = 1; i <= n; i++) { const e = 9 + (Math.max(reach, 30) - 9) * i / n, foot = z + f * e; if (!own(foot)) continue; const y = K.stays === 1 ? 46 + 22 * i / n : 26 + 22 * i / n, side = K.stays === 1 ? 0.9 : 16.9 - 1.2 * y / 52, a = at(z, s * side, y), c = at(foot, s * 15.9, 0.3); rods.push([stick(a, c, 0.1), K.rope]); for (const q of [0.25, 0.5, 0.75]) beads.push([mix(a[0], c[0], q), mix(a[1], c[1], q), mix(a[2], c[2], q), 0.5]); }
  }
  for (const z of way.stops(from, to, 7)) if (own(z)) for (const s of [-1, 1]) beads.push([...at(z, s * (EDGE + 0.2), -0.9), 0.55]);
  put(instances(U.rod, U.bar, rods, true)); put(instances(U.post, U.bar, posts)); for (const [x, y, z, w] of lamps) beads.push([x - 3 * Math.cos(w), y + 9.5, z + 3 * Math.sin(w), 1.5]);
  if (beads.length) { const g = new THREE.BufferGeometry(); C.set(K.light); g.setAttribute("position", new THREE.Float32BufferAttribute(beads.flatMap((q) => q.slice(0, 3)), 3)); g.setAttribute("glow", new THREE.Float32BufferAttribute(beads.flatMap((q) => [C.r, C.g, C.b, q[3]]), 4)); g.computeBoundingSphere(); const lit = put(new THREE.Points(g, U.bead)); lit.renderOrder = 9; }
}
/** The broad water under a bridge, between z0 and z1. land(x, z): the ground as drawn. */
export function spanWater(way, b, zb, z0, z1, land) {
  const from = Math.min(z0, zb + b.hb + 30), to = Math.max(z1, zb - b.hb - 30); if (from <= to) return null; const rows = Math.max(1, Math.round((from - to) / 8)), xs = []; for (let x = -432; x <= 432; x += 12) xs.push(b.cx + x); if (b.sea) for (let x = 460; x <= 1240; x += 60) xs.push(b.cx + x);
  return sheet(rows, xs.length - 1, (k, j) => { const x = xs[j], z = mix(from, to, k / rows), g = Math.abs(x - b.cx) > 430 ? b.wl - 9 : land(x, z), open = b.sea && x > b.cx + 30 ? 1 - smooth(b.hb - 40, b.hb + 26, Math.abs(z - zb)) : 1, stir = Math.sin(x * 0.021 + 1) * Math.sin(z * 0.033 + x * 0.006); return { p: [x, b.wl, z], u: z, v: x, foam: 0.05 + 0.14 * Math.max(0, stir), edge: open, deep: Math.min(1, Math.max(0, (b.wl - g) / 1.6)) }; }, 1.3);
}

/* ---------------------------------------------------------------- what moves on the water */
/* long: its length in the game (m) · leap: how high its middle rises · dip: how deep it dives before it · rest: seconds between leaps · v: its speed · lie: how deep its middle lies while it cruises · blow: it breathes out a cloud */
const BEASTS = {
  humpback: { size: 1.7, long: 24, leap: 7.6, dip: 8, rest: 13, v: 5.2, lie: 1.1, blow: 1, roll: 1 }, bluewhale: { size: 1.35, long: 31, leap: 0, dip: 0, rest: 17, v: 5.5, lie: 0.95, blow: 1.3 }, graywhale: { size: 1.6, long: 21, leap: 6, dip: 7, rest: 19, v: 4.6, lie: 1.0, blow: 0.9, roll: -1 },
  orca: { size: 1.75, long: 13, leap: 5.4, dip: 3.4, rest: 7.5, v: 7.5, lie: 0.8 }, commondolphin: { size: 2.3, long: 5.6, leap: 3.8, dip: 1.3, rest: 3.6, v: 7.6, lie: 0.45 }, bottlenose: { size: 2.3, long: 6.4, leap: 4.2, dip: 1.4, rest: 4.4, v: 7, lie: 0.5 }, greatwhite: { size: 1.9, long: 10.6, leap: 4, dip: 3, rest: 10, v: 6, lie: 0.85 },
};
const HERD = [["humpback", 2], ["bluewhale", 1], ["graywhale", 1], ["orca", 3], ["commondolphin", 7], ["bottlenose", 5], ["greatwhite", 3]], FLEET = [["cargoship", 5.2, 86, 2.7, 14.4], ["ferry", 6.4, 58, 2.0, 12], ["trawler", 4.4, 21, 1.2, 6], ["trawler", 3.8, 21, 1.2, 6]];
/** Where an animal is in its leap at a moment: how high its middle is over the water and how steeply it points up. */
export function leapOf(B, q) {
  const all = B.leap + B.dip, long = all ? 2 * Math.sqrt(2 * all / G) : 0, t = q - (B.rest - long - 0.6); if (!all || t < 0 || t > long) { const k = all ? Math.min(1, Math.min(q / 2.2, Math.max(0, B.rest - long - 0.6 - q) / 1.6)) : 1; return { y: mix(-B.dip || -B.lie, -B.lie, k * k * (3 - 2 * k)) + (k > 0.99 ? 0.12 * Math.sin(q * 1.3) : 0), up: 0, air: 0 }; }
  const u = t / long, vy = G * long / 2 * (1 - 2 * u); return { y: -B.dip + all * 4 * u * (1 - u), up: Math.atan2(vy, B.v), air: Math.sin(u * Math.PI), u };
}
/** Sets the ships and the animals of one bridge going (they belong to the piece of road its middle stands on). */
export function seaLife(L, way, b, zb, group, water, r) {
  const wide = b.K.lanes, near = wide[0] < 0 ? b.hb * -wide[0] : wide[0], far = wide[0] < 0 ? near : wide[1], sphere = () => new THREE.Sphere(new THREE.Vector3(b.cx, b.wl, zb), 460), REACH = 232, put = (im) => { im.boundingSphere = sphere(); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.renderOrder = 4; group.add(im); return im; };
  // the ships' round: under the bridge on one side, about, and back under it on the other
  const pts = [], lane = (x) => near + (far - near) * smooth(70, 190, Math.abs(x)); for (let x = -REACH; x <= REACH; x += 6) pts.push([x, lane(x)]); for (let i = 1; i < 30; i++) { const t = i / 30 * Math.PI; pts.push([REACH + Math.sin(t) * far * 0.85, Math.cos(t) * far]); } for (let x = REACH; x >= -REACH; x -= 6) pts.push([x, -lane(x)]); for (let i = 1; i < 30; i++) { const t = i / 30 * Math.PI; pts.push([-REACH - Math.sin(t) * far * 0.85, -Math.cos(t) * far]); }
  const sum = [0]; for (let i = 0; i < pts.length; i++) { const a = pts[i], c = pts[(i + 1) % pts.length]; sum.push(sum[i] + Math.hypot(a[0] - c[0], a[1] - c[1])); } const total = sum[pts.length], spot = (s) => { s = mod(s, total); let lo = 0, hi = pts.length; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (sum[m] <= s) lo = m; else hi = m; } const q = (s - sum[lo]) / (sum[lo + 1] - sum[lo]), a = pts[lo], c = pts[(lo + 1) % pts.length]; return [mix(a[0], c[0], q), mix(a[1], c[1], q)]; };
  const pace = 5.2, ships = FLEET.map(([name, , long, draught, beam], i) => {      // all at one pace, evenly spaced, so none ever runs into another
    const im = L.many(name, [[b.cx, b.wl, zb, 0, 1]]); put(im); const wake = new THREE.Mesh(water.wakeShape, water.wake); wake.matrixAutoUpdate = false; wake.frustumCulled = false; wake.renderOrder = 6; wake.userData.keep = true; group.add(wake); return { im, wake, long, draught, beam, from: (0.02 + i / FLEET.length) * total };
  });
  const beasts = HERD.map(([name, n], k) => {
    const B = BEASTS[name], small = B.long < 7, side = k % 2 ? 1 : -1, band = Math.max(8, near - (small ? 16 : 22)), im = put(L.many(name, Array.from({ length: n }, () => [b.cx, b.wl, zb, 0, B.size]), "sea", true)); im.castShadow = true;
    const mid = side * (small ? 70 : 108) + (k - 3) * 6, rx = small ? 44 : 78, rz = Math.min(band * 0.8, 34), way_ = r() < 0.5 ? 1 : -1;
    return { im, B, mine: Array.from({ length: n }, (_, i) => ({ cx: b.cx + mid + (r() - 0.5) * 8, cz: zb + (r() - 0.5) * (band - rz) + (wide[0] < 0 ? (k % 3 - 1) * near * 0 : 0), rx: rx + (r() - 0.5) * 12, rz: rz * (0.7 + 0.5 * r()), at: small ? i * (0.1 + 0.04 * r()) : i * 2.4 + r(), own: small ? i * 0.37 + r() * 0.3 : r() * B.rest, dir: way_, was: 0, blown: 0 })) };
  });
  return { ships, spot, total, pace, beasts, wl: b.wl, cx: b.cx, zb };
}
/** One moment on the water. splash(x, y, z, size, kind): throws up water (kind 0), or a whale's breath (1). */
export function sail(sea, t, splash, eye) {
  const turned = (im, i, x, y, z, tip, yaw, roll, k) => im.setMatrixAt(i, M.compose(P.set(x, y, z), Q.setFromEuler(E.set(tip, yaw, roll, "YXZ")), S.setScalar(k)));
  for (const s of sea.ships) {
    const at = s.from + t * sea.pace, [x, d] = sea.spot(at), [x2, d2] = sea.spot(at + s.long * 0.35), [x1, d1] = sea.spot(at - s.long * 0.35), yaw = Math.atan2(x2 - x1, d2 - d1), heave = Math.sin(t * 0.7 + s.from) * (s.long < 30 ? 0.22 : 0.08), roll = Math.sin(t * 0.55 + s.from * 2) * (s.long < 30 ? 0.035 : 0.008);
    turned(s.im, 0, sea.cx + x, sea.wl - s.draught + heave, sea.zb + d, Math.sin(t * 0.6 + s.from) * (s.long < 30 ? 0.03 : 0.004), yaw, roll, 1); s.im.instanceMatrix.needsUpdate = true; if ((s.told = (s.told || 0) + 1) % 5 === 0) splash(sea.cx + x + Math.sin(yaw) * s.long * 0.46, sea.wl, sea.zb + d + Math.cos(yaw) * s.long * 0.46, s.beam, 2);
    s.wake.matrix.compose(P.set(sea.cx + x, sea.wl + 0.1, sea.zb + d), Q.setFromAxisAngle(UP, yaw), S.set(s.beam * 4.4, 1, s.long * 2.6)); s.wake.matrixWorldNeedsUpdate = true;
  }
  for (const { im, B, mine } of sea.beasts) {
    mine.forEach((a, i) => {
      const round = Math.PI * (3 * (a.rx + a.rz) - Math.sqrt((3 * a.rx + a.rz) * (a.rx + 3 * a.rz))), th = a.at + a.dir * t * B.v / round * TAU, x = a.cx + Math.cos(th) * a.rx, z = a.cz + Math.sin(th) * a.rz, yaw = Math.atan2(-Math.sin(th) * a.rx * a.dir, Math.cos(th) * a.rz * a.dir), q = mod(t + a.own, B.rest), l = leapOf(B, q);
      let up = l.up, roll = 0; if (B.roll && l.u !== undefined) { roll = B.roll * smooth(0.3, 0.95, l.u) * 1.5; if (up < 0) up *= 0.35; else up *= 0.92; }      // a whale falls back on its side
      turned(im, i, x, sea.wl + l.y, z, -up, yaw, roll, B.size);
      const out = l.air > 0 && l.y > -B.long * 0.12 ? 1 : 0; if (out !== a.was) { if (a.was !== undefined && Math.hypot(x - eye.x, z - eye.z) < 330) splash(x + Math.sin(yaw) * B.long * 0.2 * (out ? 1 : 0.6), sea.wl, z + Math.cos(yaw) * B.long * 0.2 * (out ? 1 : 0.6), B.long * (out ? 0.6 : 1), 0); a.was = out; }
      if (!l.air && l.y > -B.long * 0.09 && ((a.told = (a.told || 0) + 1) + i * 3) % 14 === 0) splash(x + Math.sin(yaw) * B.long * 0.3, sea.wl, z + Math.cos(yaw) * B.long * 0.3, B.long * 0.12, 2);
      if (B.blow && !l.air) { const n = Math.floor((t + a.own) / 5.3); if (n !== a.blown) { a.blown = n; if (q > 2.5 && Math.hypot(x - eye.x, z - eye.z) < 330) splash(x + Math.sin(yaw) * B.long * 0.3, sea.wl + 0.6, z + Math.cos(yaw) * B.long * 0.3, B.blow, 1); } }
    });
    im.instanceMatrix.needsUpdate = true;
  }
}
/** Dolphins that travel up and down the ordinary river beside the road. */
/** The big ones of the lakes one can park beside: they leap often, and not far out. */
export const LAKE_BEASTS = [["humpback", 1, { ...BEASTS.humpback, size: 1.0, leap: 5, rest: 14, long: 14, v: 4 }], ["orca", 2, { ...BEASTS.orca, size: 1.15, leap: 4.2, rest: 8, long: 8.5, v: 5.5 }], ["commondolphin", 5, { ...BEASTS.commondolphin, size: 1.6, leap: 3.2, rest: 4.4, v: 5.5 }], ["bottlenose", 3, { ...BEASTS.bottlenose, size: 1.7, leap: 3.4, rest: 5.2, v: 5.2 }], ["greatwhite", 1, { ...BEASTS.greatwhite, size: 1.15, leap: 3, rest: 11, long: 6.4, v: 4.5 }]];
export const RIVER_BEASTS = { commondolphin: { ...BEASTS.commondolphin, size: 1.5, leap: 2.6, rest: 6 }, bottlenose: { ...BEASTS.bottlenose, size: 1.4, leap: 2.8, rest: 7.5 } };
