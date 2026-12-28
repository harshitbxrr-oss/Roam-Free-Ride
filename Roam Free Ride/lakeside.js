/* The lake places: here the barrier opens, and a level piece of ground lies between the road and the water. Drive off the road, park, and look
   out over the lake. A low wooden fence shows how far the car can go. Fish swim in the shallows and leap; a small pier runs out from the shore. */
import * as THREE from "three";
import { waterSheet } from "./effects.js";
import { HALF as ROAD } from "./road.js";
import { leapOf, LAKE_BEASTS } from "./bridges.js";
import { buildPlatform, levelled, lifted } from "./talkies.js";
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** Half the length of the opening along the road; how far from the road's middle the car can go; where the ground meets the water; how far the lake lies below the road. */
export const HALF = 31, OUT = 36, SHORE = 41, BELOW = 3;
const FALLS = 1.7;                          // the ground comes down this much on its way to the shore

/** Chooses the lake places of a route. w: { around, side, own, at: [z…] the spots to try, fine(z) }. own: the lake is dug there, else it lies there already. */
/** The wooden drive out into the lake: PIER.half to each side of its middle, wider at its end so that a car can turn round there. l: metres along it from the shore fence, w: sideways. */
export const PIER = { half: 3.4, endHalf: 7, endLong: 14 };
export function pierOf(p, spot) {
  if (p.pier?.c === p.c) return p.pier; const from = OUT - 1.4, to = p.own ? 136 : 142, [ax, az] = spot(p.c, p.side * from), [bx, bz] = spot(p.c, p.side * to), len = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / len, uz = (bz - az) / len;
  return (p.pier = { c: p.c, from, to, len, ux, uz, at: (x, z) => ({ l: (x - ax) * ux + (z - az) * uz, w: -(x - ax) * uz + (z - az) * ux }) });
}
/** Is this spot on it (room: that much beyond its edge counts too)? */
export function onPier(p, spot, x, z, room = 0) { if (p.cinema) return false; const P_ = pierOf(p, spot), { l, w } = P_.at(x, z); return l > -0.2 && l < P_.len + room && Math.abs(w) < (l > P_.len - PIER.endLong ? PIER.endHalf : PIER.half) + room; }
export function chooseLake(w) { for (const z of w.at) if (w.fine(z)) return { z, side: w.side, own: w.own, around: w.around, c: z }; return null; }
/** The lake place a stretch of road belongs to (p.c: its middle, on this lap), or null when z is more than `reach` from it. */
export function lakeNear(list, z, reach = 165) { for (const p of list) { const c = p.z + Math.round((z - p.z) / p.around) * p.around; if (Math.abs(z - c) < reach) { p.c = c; return p; } } return null; }

/** Height of the ground where the car may drive, d metres from the road's middle. road(z): the road's height. */
export const topAt = (p, z, d, road) => mix(road(z), road(p.c), smooth(14, 26, d)) - 0.02 + (p.cinema ? lifted(d) : -FALLS * smooth(15, 34, d));
/** The land with room for the place: from the land's height h to the height with it. s, d: metres along the road from its middle, and out from the road. */
export function shape(p, z, s, d, h, road, level) {
  if (d < ROAD + 0.2 || d > (p.own ? 460 : 190)) return h; if (p.cinema) return levelled(s, d, h, topAt(p, z, d, road) - lifted(d)); const a = Math.abs(s), wl = p.own ? road(p.c) - BELOW : level;
  if (p.own) {                                                    // a lake in a hollow under the mountain
    const e = Math.hypot((d - 113) / 79, s / 108);
    const gap = 42 + 0.3 * Math.max(0, d - 150); if (d > 120) h = Math.min(h, wl + 1.2 + 0.085 * Math.max(0, d - 190) + 260 * smooth(gap, gap + 130, a) * smooth(120, 210, d) + 60 * (1 - smooth(120, 210, d)));      // across the water the hills open into a side valley: through it one sees the far mountains, and the sun or the moon between them
    if (e < 1) h = wl - 1.3 * smooth(1, 0.94, e) - 7 * smooth(0.9, 0.5, e); else { const out = (e - 1) * 82; h = Math.min(h, wl + 0.7 + out * 1.05 + 5 * smooth(8, 40, out)); if (e < 1.3 && d > 24) h = Math.max(h, wl + 0.7 * smooth(1, 1.1, e)); }
  }
  const w = 1 - smooth(HALF + 5, HALF + (p.own ? 16 : 30), a); if (w <= 0) return h;
  const top = topAt(p, z, d, road), bed = d < OUT + 1 ? top - (a < HALF + 3 && d > ROAD + 1 ? 0.4 : 0.12) : d < 46 ? mix(top - 0.12, wl - 0.85, smooth(OUT + 1, 46, d)) : wl - 0.85 - 0.5 * smooth(46, 62, d) - 5 * smooth(62, 88, d);
  return h + (bed - h) * w * (1 - smooth(66, 96, d));
}

/** Raked gravel: pebbles of two sizes, paler and darker patches, wheel tracks, and grass creeping in at the edges. uv: metres out from the road, metres along it. */
export function lakeGravel(m) {
  m.defines = { USE_UV: "" };
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float edge; varying float vEdge;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vEdge = edge;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying float vEdge; float gh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float gn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(gh(i), gh(i + vec2(1, 0)), f.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), f.x), f.y); }
      vec4 stones(vec2 p) { vec2 c = floor(p), lean = vec2(0.0); float best = 9.0, id = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 q = c + vec2(i, j), o = vec2(gh(q), gh(q + 9.1)); vec2 k_ = mix(vec2(0.8, 1.2), vec2(1.2, 0.8), gh(q + 3.0)), v = (p - q - 0.15 - o * 0.7) * k_; float d = length(v); if (d < best) { best = d; id = gh(q + 5.5); lean = v * k_; } } float h = max(0.0, 1.0 - best * best * 1.9); return vec4(h, id, h > 0.0 ? lean * smoothstep(0.0, 0.3, h) : vec2(0.0)); }      // x how high, y which one, zw which way it slopes`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 gp = vUv; float gpx = length(fwidth(gp)), fineG = 1.0 - smoothstep(0.012, 0.05, gpx), midG = 1.0 - smoothstep(0.04, 0.16, gpx); vec4 s1 = stones(gp * 26.0), s2 = stones(gp * 8.5 + 4.0); s1 = mix(vec4(0.6, 0.5, 0.0, 0.0), s1, fineG); s2 = mix(vec4(0.6, 0.5, 0.0, 0.0), s2, midG);
        float big = 0.8 * smoothstep(0.7, 0.95, s2.y) * smoothstep(0.35, 0.6, s2.x) * midG, patch_ = gn(gp * 0.22) * 0.6 + gn(gp * 0.9 + 5.0) * 0.4; vec3 stone_ = mix(vec3(0.30, 0.275, 0.235), vec3(0.47, 0.44, 0.385), mix(0.5, s1.y, fineG)); stone_ *= mix(0.86, 0.45 + 0.65 * s1.x, fineG); stone_ = mix(stone_, mix(vec3(0.36, 0.33, 0.30), vec3(0.56, 0.54, 0.50), fract(s2.y * 7.0)) * (0.55 + 0.5 * s2.x), big);
        stone_ *= (0.78 + 0.42 * patch_) * vec3(0.56, 0.5, 0.41); float track = 0.0; for (int i = 0; i < 4; i++) { float at_ = -15.0 + 9.3 * float(i) + 1.3 * sin(gp.x * 0.13 + float(i)); track = max(track, smoothstep(0.3, 0.1, abs(abs(gp.y - at_) - 0.85)) * (0.5 + 0.5 * gn(gp * 1.7))); } stone_ *= 1.0 - 0.2 * track;
        float turf = smoothstep(0.35, 0.85, vEdge * 0.8 + 0.6 * (gn(gp * 1.6) * 0.6 + gn(gp * 6.0) * 0.4) - 0.1 + 0.12 * (gn(gp * 31.0) - 0.5) * fineG); vec3 grass_ = mix(vec3(0.10, 0.12, 0.035), vec3(0.2, 0.21, 0.07), gn(gp * 9.0)) * (0.7 + 0.5 * mix(0.5, gn(gp * vec2(60.0, 47.0)), fineG)); diffuseColor.rgb = mix(stone_, grass_, turf);`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n { vec3 gx = dFdx(-vViewPosition), gy = dFdy(-vViewPosition), n_ = normalize(normal); vec2 ux = dFdx(gp), uy = dFdy(gp); vec3 a_ = cross(gy, n_), b_ = cross(n_, gx), T_ = a_ * ux.x + b_ * uy.x, B_ = a_ * ux.y + b_ * uy.y; float most = max(dot(T_, T_), dot(B_, B_)); if (most > 0.0) { float k_ = inversesqrt(most) * sign(dot(cross(gx, gy), n_)); vec2 s_ = s1.zw * 1.0 * (1.0 - turf) + s2.zw * 1.3 * big; normal = normalize(n_ + (T_ * s_.x + B_ * s_.y) * k_); } }");
  };
  m.customProgramCacheKey = () => "lakegravel"; return m;
}
const WOODY = { color: "#7a5f45", roughness: 0.88 }; let mats = null;
function looks(gravel) {
  if (mats) return mats; const wood = new THREE.MeshStandardMaterial(WOODY);
  wood.onBeforeCompile = (sh) => {                                 // weathered wood: the grain runs along each piece, whichever way it lies, and no two pieces are quite the same shade
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWd; varying float vOwn;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vec3 long_ = vec3(1.0), at_ = vec3(0.0);\n #ifdef USE_INSTANCING\n long_ = vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)); at_ = instanceMatrix[3].xyz;\n #endif\n vec3 on_ = position * long_; vOwn = fract(sin(dot(floor(at_ * 7.0 + 0.5), vec3(12.9898, 39.425, 78.233))) * 4375.85); vWd = long_.z >= long_.y ? on_.xyz : on_.xzy; vWd.z += vOwn * 60.0;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWd; varying float vOwn; float wh(vec2 p) { vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float wn(vec2 p) { p += 200.0; vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }")
      .replace("#include <color_fragment>", "#include <color_fragment>\n float side_ = vWd.x + vWd.y * 1.3 + vOwn * 9.0, dot_ = fwidth(side_) + 1e-5, bend_ = 0.02 * sin(vWd.z * 1.7 + vOwn * 20.0);\n float fine_ = mix(0.5, wn(vec2((side_ + bend_) * 150.0, vWd.z * 2.6)), 1.0 - smoothstep(0.002, 0.007, dot_)), broad_ = mix(0.5, wn(vec2((side_ + bend_) * 34.0, vWd.z * 0.9)), 1.0 - smoothstep(0.01, 0.03, dot_));      // (finer than a dot of the screen: left out, or it would glitter)\n diffuseColor.rgb *= (0.62 + 0.3 * fine_ + 0.34 * broad_) * (0.86 + 0.28 * vOwn);");
  };
  const ground = gravel; ground.polygonOffset = true; ground.polygonOffsetFactor = -1; ground.polygonOffsetUnits = -4; ground.side = THREE.DoubleSide;
  return (mats = { wood, ground, box: new THREE.BoxGeometry(1, 1, 1), round: new THREE.CylinderGeometry(0.5, 0.56, 1, 9).translate(0, 0.5, 0) });
}
function signPicture() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 192; const x = c.getContext("2d"); x.fillStyle = "#17492f"; x.fillRect(0, 0, 512, 192); x.strokeStyle = "#f2efe2"; x.lineWidth = 8; x.strokeRect(12, 12, 488, 168);
  x.fillStyle = "#f2efe2"; x.textAlign = "center"; x.font = '700 74px Bahnschrift, "DIN Alternate", sans-serif'; x.fillText("LAKE VIEW", 256, 96); x.font = '500 36px Bahnschrift, "DIN Alternate", sans-serif'; x.fillText("Park and enjoy", 256, 148);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** What stands and lies there, for the piece of road from z0 to z1. o: { spot(z, d) → [x, z], road, level(z), ground, drawn, water, gravel, solid, yaw(z) }. */
export function* buildLake(p, group, z0, z1, o) {
  const M = looks(o.gravel), side = p.side, from = Math.min(z0, p.c + HALF), to = Math.max(z1, p.c - HALF), put = (m) => { m.castShadow = m.receiveShadow = true; group.add(m); return m; };
  if (p.own) {                                                    // its water
    const a = Math.min(z0, p.c + 122), b = Math.max(z1, p.c - 122);
    if (a - b > 3) { const n = Math.max(1, Math.round((a - b) / 4)) * 4, wl = o.road(p.c) - BELOW, sheet = new THREE.Mesh(waterSheet(a, a - n, side, 34, 206, 0, (z) => { const [x0, za] = o.spot(z, 0), [x1, zb] = o.spot(z, side); return { x: x0, y: wl, nx: (x1 - x0) * side, nz: (zb - za) * side }; }, (x, z, y) => y - o.ground(x, z)), o.water); sheet.renderOrder = -0.5; group.add(sheet); yield; }
  }
  if (from - to < 0.5) return;
  if (p.cinema) yield* buildPlatform(p, group, z0, z1, o, (z, d) => topAt(p, z, d, o.road)); else {                                                               // the gravel the cars stand on, with an uneven edge that sinks into the grass
    const rows = Math.max(1, Math.ceil((from - to) / 2)), outs = [ROAD - 0.05, ROAD + 1.4, ROAD + 2.9, 12.8, 14.9, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, OUT + 0.8, OUT + 2.6], pos = [], uv = [], edge = [], idx = [], W = outs.length;
    for (let r = 0; r <= rows; r++) { const z = from + (to - from) * r / rows, s = Math.abs(z - p.c), end = smooth(HALF - 0.2, HALF - 2.5, s);
      for (let k = 0; k < W; k++) { const d = outs[k], [x, zz] = o.spot(z, side * d), low = k === W - 1 ? 0.75 : k === W - 2 ? 0.1 : 0; pos.push(x, topAt(p, z, d, o.road) + (k ? 0 : 0.01) - low - (1 - end) * 0.5 * smooth(ROAD + 0.6, ROAD + 2.6, d), zz); uv.push(d, p.c - z); edge.push(Math.max(smooth(HALF - 5, HALF, s), smooth(OUT - 4, OUT + 0.5, d))); } if (r % 12 === 11) yield; }
    for (let r = 0; r < rows; r++) for (let k = 0; k < W - 1; k++) { const a = r * W + k, b = a + W; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 1)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, M.ground); m.receiveShadow = true; m.renderOrder = 4; group.add(m);
  }
  yield;
  const posts = [], beams = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), S = new THREE.Vector3(), here = (z) => z <= z0 && z > z1;
  const many = (geo, list) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, M.wood, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.computeBoundingSphere(); put(im); };
  const at = (s, d, up = 0) => { const z = p.c - s, [x, zz] = o.spot(z, side * d); return new THREE.Vector3(x, topAt(p, z, Math.min(d, OUT + 1), o.road) + up, zz); };
  const post = (a, tall, thick = 0.16) => posts.push(m4.compose(a, q.identity(), S.set(thick, tall, thick)).clone());
  const beam = (a, b, h, w) => { const d = v.subVectors(b, a), len = d.length(); q.setFromEuler(e.set(Math.asin(-d.y / len), Math.atan2(d.x, d.z), 0, "YXZ")); beams.push(m4.compose(a.clone().add(b).multiplyScalar(0.5), q, S.set(w, h, len + 0.05)).clone()); };
  const fence = (a, b, tall, rails) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4)); let was = null; for (let k = 0; k <= n; k++) { const s = mix(a[0], b[0], k / n), d = mix(a[1], b[1], k / n), g = at(s, d, -0.3); if (here(p.c - s)) post(g, tall + 0.3); if (was && here(p.c - s)) for (const h of rails) beam(was.clone().setY(was.y + 0.3 + h), g.clone().setY(g.y + 0.3 + h), 0.12, 0.07); was = g; } };
  fence([-HALF, ROAD + 1.2], [-HALF, OUT + 0.3], 0.95, [0.42, 0.8]); fence([HALF, ROAD + 1.2], [HALF, OUT + 0.3], 0.95, [0.42, 0.8]); if (p.cinema) { fence([-HALF, OUT + 0.4], [HALF, OUT + 0.4], 0.5, [0.38]); many(M.round, posts); many(M.box, beams); for (const s of [-HALF, HALF]) if (here(p.c - s)) { const [x, z] = o.spot(p.c - s, side * (ROAD + 1.1)); o.solid.push({ x, z, r: 0.22 }); } return; }
  fence([-HALF, OUT + 0.4], [-PIER.half - 0.3, OUT + 0.4], 0.5, [0.38]); fence([PIER.half + 0.3, OUT + 0.4], [HALF, OUT + 0.4], 0.5, [0.38]);      // low along the shore, so that nothing hides the water
  if (here(p.c)) {                                                // the drive out over the water: planks, kerbs, a low rail, and piles down into the lake
    const D = pierOf(p, o.spot), y = topAt(p, p.c, OUT, o.road) + 0.05, [ax_, az_] = o.spot(p.c, p.side * D.from), Q_ = (s, d, h) => { const l = (d - D.from) / (D.to - D.from) * D.len; return new THREE.Vector3(ax_ + D.ux * l - D.uz * s, h, az_ + D.uz * l + D.ux * s); },      // (square to itself, however the road bends here)
       wide_ = D.to - PIER.endLong; let n = 0;
    for (let d = D.from; d < D.to; d += 0.36) { const h = d > wide_ ? PIER.endHalf : PIER.half; beam(Q_(-h, d, y - 0.05), Q_(h, d, y - 0.05), 0.1, 0.35); if (++n % 60 === 0) yield; }
    beam(Q_(0, D.from + 0.2, y - 0.09), Q_(0, wide_, y - 0.09), 0.1, PIER.half * 2 + 0.1); beam(Q_(0, wide_ - 0.3, y - 0.09), Q_(0, D.to, y - 0.09), 0.1, PIER.endHalf * 2 + 0.1);      // boards underneath: no water shows through the seams
    const run = (s0, d0, s1, d1) => { const L_ = Math.hypot(s1 - s0, d1 - d0), m = Math.max(1, Math.round(L_ / 3.6)); beam(Q_(s0, d0, y + 0.1), Q_(s1, d1, y + 0.1), 0.18, 0.16); beam(Q_(s0, d0, y + 0.55), Q_(s1, d1, y + 0.55), 0.09, 0.09); for (let i = 0; i <= m; i++) { const s = mix(s0, s1, i / m), d = mix(d0, d1, i / m); post(Q_(s, d, y - 6), 6.62, 0.2); } };
    for (const e_ of [-1, 1]) { run(e_ * PIER.half, OUT + 0.8, e_ * PIER.half, wide_); run(e_ * PIER.half, wide_, e_ * PIER.endHalf, wide_); run(e_ * PIER.endHalf, wide_, e_ * PIER.endHalf, D.to); beam(Q_(e_ * PIER.half * 0.7, D.from + 1, y - 0.25), Q_(e_ * PIER.half * 0.7, D.to, y - 0.25), 0.3, 0.22); }
    run(-PIER.endHalf, D.to, PIER.endHalf, D.to); yield;
  }
  const wl = (z) => (p.own ? o.road(p.c) - BELOW : o.level(z)), pierS = HALF * 0.62;
  if (here(p.c - pierS)) {                                        // the pier
    const y = wl(p.c - pierS) + 0.62, P = (s, d, h) => at(s, d).setY(h);
    for (let d = OUT + 0.7; d < 58; d += 0.34) beam(P(pierS - 1.15, d, y), P(pierS + 1.15, d, y), 0.06, 0.29);
    for (const s of [-1.05, 1.05]) { beam(P(pierS + s * 0.8, OUT + 0.6, y - 0.13), P(pierS + s * 0.8, 58, y - 0.13), 0.18, 0.12); for (let d = OUT + 2; d < 59; d += 4) post(P(pierS + s * 1.1, d, y - 2.6), 3.35, 0.2); }
  }
  for (const s of [-15, -7.5, 8]) if (here(p.c - s)) {               // benches that look out over the water, outside the fence
    const d = OUT + 1.7, up = -0.25; for (const k of [-0.75, 0.75]) { post(at(s + k, d + 0.12, up - 0.3), 0.78, 0.11); post(at(s + k, d - 0.22, up - 0.3), 1.2, 0.11); }
    for (const [dd, h] of [[0.2, 0.46], [0.04, 0.46], [-0.12, 0.46], [-0.27, 0.66], [-0.27, 0.84]]) beam(at(s - 1, d + dd, up + h), at(s + 1, d + dd, up + h), h > 0.5 ? 0.14 : 0.05, h > 0.5 ? 0.05 : 0.14);
  }
  many(M.round, posts); many(M.box, beams); yield;
  for (const s of [-HALF, HALF]) if (here(p.c - s)) { const [x, z] = o.spot(p.c - s, side * (ROAD + 1.1)); o.solid.push({ x, z, r: 0.22 }); }
  if (here(p.c + HALF + 3)) {                                     // the sign, facing those who come
    const z = p.c + HALF + 3, [x, zz] = o.spot(z, side * (ROAD + 2.8)), y = o.drawn(x, zz), g = new THREE.Group(); g.position.set(x, y, zz); g.rotation.y = o.yaw(z) + side * -0.14; M.sign ||= new THREE.MeshStandardMaterial({ map: signPicture(), roughness: 0.55 });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), M.sign), back = new THREE.Mesh(M.box, M.wood); face.position.set(0, 2.05, 0.14); back.scale.set(2.5, 1.0, 0.06); back.position.y = 2.05; back.castShadow = true; g.add(face, back); for (const k of [-0.95, 0.95]) { const f = new THREE.Mesh(M.round, M.wood); f.scale.set(0.12, 2.7, 0.12); f.position.set(k, -0.2, -0.06); f.castShadow = true; g.add(f); } group.add(g); o.solid.push({ x, z: zz, r: 1.2 });
  }
}

const LEAP = 1.05, KINDS = ["koi", "carp", "rohu"];
/** The fish of one lake place: koi, golden carp and silver ones, in the shallows off the shore. L: the Lands with the models. */
export function stockLake(L, p, group, r) {
  const list = KINDS.map((name) => { const mine = Array.from({ length: 13 }, () => ({ s: (r() < 0.5 ? -1 : 1) * (8 + r() * (HALF - 11)), d: mix(SHORE + 3, 62, r()), h: r() * 6.28, own: r() * 40, v: 0.5 + r() * 0.8, k: 0.75 + r() * 0.6, leap: 6 + r() * 9 })), im = L.many(name, mine.map(() => [0, 0, 0, 0, 1, [1.5, 1.5, 1.5]]), "fish", false); if (!im) return null; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(im); return { im, mine }; }).filter(Boolean);
  if (list.length) (group.userData.lakes ||= []).push({ list, c: p.c, side: p.side, own: p.own, L, r });
}
const A = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), K = new THREE.Vector3();
/** One moment of their lives. */
export function swimLake(group, dt, t, z, o, splash) {
  for (const w of group.userData.lakes || []) {
    if (!w.big && w.L.g.orca) w.big = LAKE_BEASTS.map(([name, n, B], k) => {      // the big ones, as soon as their models are here
      const im = w.L.many(name, Array.from({ length: n }, () => [0, -50, w.c, 0, B.size]), "sea", true); if (!im) return null; im.frustumCulled = false; im.castShadow = true; im.renderOrder = 4; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(im);
      return { im, B, mine: Array.from({ length: n }, (_, i) => ({ at: k * 1.3 + i * (n > 2 ? 0.17 : 2.9), side: k % 2 ? 1 : -1, rs: w.own ? 13 + 1.5 * k : 20 + 3 * k + w.r() * 3, rd: w.own ? 9 + k : 13 + 2.6 * k, own: n > 2 ? i * 0.35 : w.r() * B.rest, dir: k % 2 ? 1 : -1 })) };
    }).filter(Boolean);
    if (w.big) { const near = Math.abs(z - w.c) < 260; for (const { im, B, mine } of w.big) {
      im.visible = near; if (!near) continue;
      mine.forEach((a, i) => {                                      // round and round over the deep water, leaping as they go
        const th = a.at + a.dir * t * B.v / ((a.rs + a.rd) / 2), at = (q) => o.spot(w.c - a.side * (w.own ? 34 : 62) - Math.cos(q) * a.rs, w.side * (98 + Math.sin(q) * a.rd)), [x, zq] = at(th), [xa, za] = at(th + a.dir * 0.03), l = leapOf(B, (t + a.own) % B.rest), y = w.own ? o.road(w.c) - BELOW : o.level(w.c);
        im.setMatrixAt(i, A.compose(P.set(x, y + l.y, zq), Q.setFromEuler(E.set(-l.up * (l.up < 0 ? 0.6 : 1), Math.atan2(xa - x, za - zq), 0, "YXZ")), K.setScalar(B.size)));
        const out = l.air > 0 && l.y > -B.long * 0.1; if (out !== a.was) { if (a.was !== undefined) splash?.(x, y, zq, B.long * (out ? 0.6 : 1), 0); a.was = out; }
      });
      im.instanceMatrix.needsUpdate = true;
    } }
    const near = Math.abs(z - w.c) < 230; for (const { im, mine } of w.list) {
      im.visible = near; if (!near) continue;
      mine.forEach((f, i) => {                                      // h: heading, 0 along the road the way we drive, a quarter turn out from the shore
        const q = (t + f.own) % f.leap, air = q < LEAP ? q / LEAP : 0, up = Math.sin(air * Math.PI); let want = f.h + Math.sin(t * 0.4 + f.own * 3) * 0.5;
        if (f.s > HALF - 3) want = Math.PI; else if (f.s < 3 - HALF) want = 0; if (f.d < SHORE + 3) want = Math.PI / 2; else if (f.d > 63) want = -Math.PI / 2; if (Math.abs(f.s) < 7) want = f.s > 0 ? 0 : Math.PI;      // never under or over the wooden drive
       
        if (!air) f.h += Math.atan2(Math.sin(want - f.h), Math.cos(want - f.h)) * Math.min(1, dt * 1.5); const v = f.v * (air ? 2.6 : 1 + 0.4 * Math.sin(t * 0.8 + f.own)); f.s += Math.cos(f.h) * v * dt; f.d += Math.sin(f.h) * v * dt;
        const zz = w.c - f.s, [x, zq] = o.spot(zz, w.side * f.d), [xa, za] = o.spot(zz - Math.cos(f.h), w.side * (f.d + Math.sin(f.h))), y = w.own ? o.road(w.c) - BELOW : o.level(zz);
        im.setMatrixAt(i, A.compose(P.set(x, y - 0.17 + up * (1.1 + 0.5 * Math.sin(f.own)), zq), Q.setFromEuler(E.set(air ? -Math.cos(air * Math.PI) * 0.95 : 0, Math.atan2(xa - x, za - zq), 0, "YXZ")), K.setScalar(f.k)));
        const out = up > 0.18; if (out !== !!f.was) { f.was = out; splash?.(x, y, zq, 0.7, 0); }
      });
      im.instanceMatrix.needsUpdate = true;
    }
  }
}
