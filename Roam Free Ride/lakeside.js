/* The lake places: here the barrier opens, and a level piece of ground lies between the road and the water. Drive off the road, park, and look
   out over the lake. A low wooden fence shows how far the car can go. Fish swim in the shallows and leap; a small pier runs out from the shore. */
import * as THREE from "three";
import { waterSheet } from "./effects.js";
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
/** Half the length of the opening along the road; how far from the road's middle the car can go; where the ground meets the water; how far the lake lies below the road. */
export const HALF = 31, OUT = 36, SHORE = 41, BELOW = 3;
const FALLS = 1.7;                          // the ground comes down this much on its way to the shore

/** Chooses the lake places of a route. w: { around, side, own, at: [z…] the spots to try, fine(z) }. own: the lake is dug there, else it lies there already. */
export function chooseLake(w) { for (const z of w.at) if (w.fine(z)) return { z, side: w.side, own: w.own, around: w.around, c: z }; return null; }
/** The lake place a stretch of road belongs to (p.c: its middle, on this lap), or null when z is more than `reach` from it. */
export function lakeNear(list, z, reach = 140) { for (const p of list) { const c = p.z + Math.round((z - p.z) / p.around) * p.around; if (Math.abs(z - c) < reach) { p.c = c; return p; } } return null; }

/** Height of the ground where the car may drive, d metres from the road's middle. road(z): the road's height. */
export const topAt = (p, z, d, road) => mix(road(z), road(p.c), smooth(14, 26, d)) - 0.02 - FALLS * smooth(15, 34, d);
/** The land with room for the place: from the land's height h to the height with it. s, d: metres along the road from its middle, and out from the road. */
export function shape(p, z, s, d, h, road, level) {
  if (d < 5.2 || d > 190) return h; const a = Math.abs(s), wl = p.own ? road(p.c) - BELOW : level;
  if (p.own) {                                                    // a lake in a hollow under the mountain
    const e = Math.hypot((d - 100) / 63, s / 88);
    if (e < 1) h = wl - 1.3 * smooth(1, 0.94, e) - 7 * smooth(0.9, 0.5, e); else { const out = (e - 1) * 68; h = Math.min(h, wl + 0.7 + out * 1.05 + 5 * smooth(8, 40, out)); if (e < 1.3 && d > 24) h = Math.max(h, wl + 0.7 * smooth(1, 1.1, e)); }
  }
  const w = 1 - smooth(HALF + 5, HALF + (p.own ? 16 : 30), a); if (w <= 0) return h;
  const top = topAt(p, z, d, road), bed = d < OUT + 1 ? top - (a < HALF + 3 && d > 6 ? 0.4 : 0.12) : d < 46 ? mix(top - 0.12, wl - 0.85, smooth(OUT + 1, 46, d)) : wl - 0.85 - 0.5 * smooth(46, 62, d) - 5 * smooth(62, 88, d);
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
      vec3 stones(vec2 p) { vec2 c = floor(p); float best = 9.0, id = 0.0; for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 q = c + vec2(i, j), o = vec2(gh(q), gh(q + 9.1)); float d = length((p - q - 0.15 - o * 0.7) * mix(vec2(0.8, 1.2), vec2(1.2, 0.8), gh(q + 3.0))); if (d < best) { best = d; id = gh(q + 5.5); } } return vec3(max(0.0, 1.0 - best * best * 1.9), id, best); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec2 gp = vUv; float gpx = length(fwidth(gp)), fineG = 1.0 - smoothstep(0.012, 0.05, gpx), midG = 1.0 - smoothstep(0.04, 0.16, gpx); vec3 s1 = fineG > 0.0 ? stones(gp * 26.0) : vec3(0.6, 0.5, 0.5), s2 = midG > 0.0 ? stones(gp * 8.5 + 4.0) : vec3(0.6, 0.5, 0.5);
        float big = 0.8 * smoothstep(0.7, 0.95, s2.y) * smoothstep(0.35, 0.6, s2.x) * midG, patch_ = gn(gp * 0.22) * 0.6 + gn(gp * 0.9 + 5.0) * 0.4; vec3 stone_ = mix(vec3(0.30, 0.275, 0.235), vec3(0.47, 0.44, 0.385), mix(0.5, s1.y, fineG)); stone_ *= mix(0.86, 0.45 + 0.65 * s1.x, fineG); stone_ = mix(stone_, mix(vec3(0.36, 0.33, 0.30), vec3(0.56, 0.54, 0.50), fract(s2.y * 7.0)) * (0.55 + 0.5 * s2.x), big);
        stone_ *= (0.78 + 0.42 * patch_) * vec3(0.56, 0.5, 0.41); float track = 0.0; for (int i = 0; i < 4; i++) { float at_ = -15.0 + 9.3 * float(i) + 1.3 * sin(gp.x * 0.13 + float(i)); track = max(track, smoothstep(0.3, 0.1, abs(abs(gp.y - at_) - 0.85)) * (0.5 + 0.5 * gn(gp * 1.7))); } stone_ *= 1.0 - 0.2 * track;
        float turf = smoothstep(0.35, 0.85, vEdge * 0.8 + 0.6 * (gn(gp * 1.6) * 0.6 + gn(gp * 6.0) * 0.4) - 0.1 + 0.12 * (gn(gp * 31.0) - 0.5) * fineG); vec3 grass_ = mix(vec3(0.10, 0.12, 0.035), vec3(0.2, 0.21, 0.07), gn(gp * 9.0)) * (0.7 + 0.5 * mix(0.5, gn(gp * vec2(60.0, 47.0)), fineG)); diffuseColor.rgb = mix(stone_, grass_, turf);`)
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n { float h_ = s1.x * 0.012 * fineG * (1.0 - turf) + big * s2.x * 0.03; vec3 gx = dFdx(-vViewPosition), gy = dFdy(-vViewPosition), r1 = cross(gy, normal), r2 = cross(normal, gx); float dt_ = dot(gx, r1); normal = normalize(abs(dt_) * normal - sign(dt_) * (dFdx(h_) * r1 + dFdy(h_) * r2)); }");
  };
  m.customProgramCacheKey = () => "lakegravel"; return m;
}
const WOODY = { color: "#7a5f45", roughness: 0.88 }; let mats = null;
function looks(gravel) {
  if (mats) return mats; const wood = new THREE.MeshStandardMaterial(WOODY);
  wood.onBeforeCompile = (sh) => {                                 // weathered wood: grain along each piece, darker cracks
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWd;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vWd = position;\n #ifdef USE_INSTANCING\n vWd = position * vec3(length(instanceMatrix[0].xyz), length(instanceMatrix[1].xyz), length(instanceMatrix[2].xyz)) + instanceMatrix[3].xyz * 0.7;\n #endif");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWd; float wh(vec2 p) { return fract(sin(dot(p, vec2(12.7, 78.2))) * 43758.5); } float wn(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wh(i), wh(i + vec2(1, 0)), f.x), mix(wh(i + vec2(0, 1)), wh(i + vec2(1, 1)), f.x), f.y); }")
      .replace("#include <color_fragment>", "#include <color_fragment>\n float g_ = wn(vec2(dot(vWd.xz, vec2(1.0, 0.8)) * 3.0, vWd.y * 40.0)) * 0.6 + wn(vWd.xz * 34.0) * 0.4; diffuseColor.rgb *= 0.62 + 0.62 * g_;");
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
    const a = Math.min(z0, p.c + 100), b = Math.max(z1, p.c - 100);
    if (a - b > 3) { const n = Math.max(1, Math.round((a - b) / 4)) * 4, wl = o.road(p.c) - BELOW, sheet = new THREE.Mesh(waterSheet(a, a - n, side, 34, 176, 0, (z) => { const [x0, za] = o.spot(z, 0), [x1, zb] = o.spot(z, side); return { x: x0, y: wl, nx: (x1 - x0) * side, nz: (zb - za) * side }; }, (x, z, y) => y - o.ground(x, z)), o.water); sheet.renderOrder = -0.5; group.add(sheet); yield; }
  }
  if (from - to < 0.5) return;
  {                                                               // the gravel the cars stand on, with an uneven edge that sinks into the grass
    const rows = Math.max(1, Math.ceil((from - to) / 2)), outs = [4.95, 6.6, 8.6, 10.7, 12.8, 14.9, 17, 19, 21, 23, 25, 27, 29, 31, 33, 35, OUT + 0.8, OUT + 2.6], pos = [], uv = [], edge = [], idx = [], W = outs.length;
    for (let r = 0; r <= rows; r++) { const z = from + (to - from) * r / rows, s = Math.abs(z - p.c), end = smooth(HALF - 0.2, HALF - 2.5, s);
      for (let k = 0; k < W; k++) { const d = outs[k], [x, zz] = o.spot(z, side * d), low = k === W - 1 ? 0.75 : k === W - 2 ? 0.1 : 0; pos.push(x, topAt(p, z, d, o.road) + (k ? 0 : 0.01) - low - (1 - end) * 0.5 * smooth(5.6, 7.6, d), zz); uv.push(d, p.c - z); edge.push(Math.max(smooth(HALF - 5, HALF, s), smooth(OUT - 4, OUT + 0.5, d))); } if (r % 12 === 11) yield; }
    for (let r = 0; r < rows; r++) for (let k = 0; k < W - 1; k++) { const a = r * W + k, b = a + W; if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 1)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, M.ground); m.receiveShadow = true; m.renderOrder = 4; group.add(m);
  }
  yield;
  const posts = [], beams = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), S = new THREE.Vector3(), here = (z) => z <= z0 && z > z1;
  const at = (s, d, up = 0) => { const z = p.c - s, [x, zz] = o.spot(z, side * d); return new THREE.Vector3(x, topAt(p, z, Math.min(d, OUT + 1), o.road) + up, zz); };
  const post = (a, tall, thick = 0.16) => posts.push(m4.compose(a, q.identity(), S.set(thick, tall, thick)).clone());
  const beam = (a, b, h, w) => { const d = v.subVectors(b, a), len = d.length(); q.setFromEuler(e.set(Math.asin(-d.y / len), Math.atan2(d.x, d.z), 0, "YXZ")); beams.push(m4.compose(a.clone().add(b).multiplyScalar(0.5), q, S.set(w, h, len + 0.05)).clone()); };
  const fence = (a, b, tall, rails) => { const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2.4)); let was = null; for (let k = 0; k <= n; k++) { const s = mix(a[0], b[0], k / n), d = mix(a[1], b[1], k / n), g = at(s, d, -0.3); if (here(p.c - s)) post(g, tall + 0.3); if (was && here(p.c - s)) for (const h of rails) beam(was.clone().setY(was.y + 0.3 + h), g.clone().setY(g.y + 0.3 + h), 0.12, 0.07); was = g; } };
  fence([-HALF, 6.2], [-HALF, OUT + 0.3], 0.95, [0.42, 0.8]); fence([HALF, 6.2], [HALF, OUT + 0.3], 0.95, [0.42, 0.8]); fence([-HALF, OUT + 0.4], [HALF, OUT + 0.4], 0.5, [0.38]);      // low along the shore, so that nothing hides the water
  const wl = (z) => (p.own ? o.road(p.c) - BELOW : o.level(z)), pierS = HALF * 0.62;
  if (here(p.c - pierS)) {                                        // the pier
    const y = wl(p.c - pierS) + 0.62, P = (s, d, h) => at(s, d).setY(h);
    for (let d = OUT + 0.7; d < 58; d += 0.34) beam(P(pierS - 1.15, d, y), P(pierS + 1.15, d, y), 0.06, 0.29);
    for (const s of [-1.05, 1.05]) { beam(P(pierS + s * 0.8, OUT + 0.6, y - 0.13), P(pierS + s * 0.8, 58, y - 0.13), 0.18, 0.12); for (let d = OUT + 2; d < 59; d += 4) post(P(pierS + s * 1.1, d, y - 2.6), 3.35, 0.2); }
  }
  for (const s of [-15, -4, 7]) if (here(p.c - s)) {               // benches that look out over the water, outside the fence
    const d = OUT + 1.7, up = -0.25; for (const k of [-0.75, 0.75]) { post(at(s + k, d + 0.12, up - 0.3), 0.78, 0.11); post(at(s + k, d - 0.22, up - 0.3), 1.2, 0.11); }
    for (const [dd, h] of [[0.2, 0.46], [0.04, 0.46], [-0.12, 0.46], [-0.27, 0.66], [-0.27, 0.84]]) beam(at(s - 1, d + dd, up + h), at(s + 1, d + dd, up + h), h > 0.5 ? 0.14 : 0.05, h > 0.5 ? 0.05 : 0.14);
  }
  const many = (geo, list) => { if (!list.length) return; const im = new THREE.InstancedMesh(geo, M.wood, list.length); list.forEach((x, i) => im.setMatrixAt(i, x)); im.computeBoundingSphere(); put(im); };
  many(M.round, posts); many(M.box, beams); yield;
  for (const s of [-HALF, HALF]) if (here(p.c - s)) { const [x, z] = o.spot(p.c - s, side * 6.1); o.solid.push({ x, z, r: 0.22 }); }
  if (here(p.c + HALF + 3)) {                                     // the sign, facing those who come
    const z = p.c + HALF + 3, [x, zz] = o.spot(z, side * 7.8), y = o.drawn(x, zz), g = new THREE.Group(); g.position.set(x, y, zz); g.rotation.y = o.yaw(z) + side * -0.14; M.sign ||= new THREE.MeshStandardMaterial({ map: signPicture(), roughness: 0.55 });
    const face = new THREE.Mesh(new THREE.PlaneGeometry(2.4, 0.9), M.sign), back = new THREE.Mesh(M.box, M.wood); face.position.set(0, 2.05, 0.14); back.scale.set(2.5, 1.0, 0.06); back.position.y = 2.05; back.castShadow = true; g.add(face, back); for (const k of [-0.95, 0.95]) { const f = new THREE.Mesh(M.round, M.wood); f.scale.set(0.12, 2.7, 0.12); f.position.set(k, -0.2, -0.06); f.castShadow = true; g.add(f); } group.add(g); o.solid.push({ x, z: zz, r: 1.2 });
  }
}

const LEAP = 1.05, KINDS = ["koi", "carp", "rohu"];
/** The fish of one lake place: koi, golden carp and silver ones, in the shallows off the shore. L: the Lands with the models. */
export function stockLake(L, p, group, r) {
  const list = KINDS.map((name) => { const mine = Array.from({ length: 13 }, () => ({ s: (r() * 2 - 1) * (HALF - 3), d: mix(SHORE + 3, 62, r()), h: r() * 6.28, own: r() * 40, v: 0.5 + r() * 0.8, k: 0.75 + r() * 0.6, leap: 6 + r() * 9 })), im = L.many(name, mine.map(() => [0, 0, 0, 0, 1, [1.5, 1.5, 1.5]]), "fish", false); if (!im) return null; im.frustumCulled = false; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); group.add(im); return { im, mine }; }).filter(Boolean);
  if (list.length) (group.userData.lakes ||= []).push({ list, c: p.c, side: p.side, own: p.own });
}
const A = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), K = new THREE.Vector3();
/** One moment of their lives. */
export function swimLake(group, dt, t, z, o, splash) {
  for (const w of group.userData.lakes || []) {
    const near = Math.abs(z - w.c) < 230; for (const { im, mine } of w.list) {
      im.visible = near; if (!near) continue;
      mine.forEach((f, i) => {                                      // h: heading, 0 along the road the way we drive, a quarter turn out from the shore
        const q = (t + f.own) % f.leap, air = q < LEAP ? q / LEAP : 0, up = Math.sin(air * Math.PI); let want = f.h + Math.sin(t * 0.4 + f.own * 3) * 0.5;
        if (f.s > HALF - 3) want = Math.PI; else if (f.s < 3 - HALF) want = 0; if (f.d < SHORE + 3) want = Math.PI / 2; else if (f.d > 63) want = -Math.PI / 2;
        if (!air) f.h += Math.atan2(Math.sin(want - f.h), Math.cos(want - f.h)) * Math.min(1, dt * 1.5); const v = f.v * (air ? 2.6 : 1 + 0.4 * Math.sin(t * 0.8 + f.own)); f.s += Math.cos(f.h) * v * dt; f.d += Math.sin(f.h) * v * dt;
        const zz = w.c - f.s, [x, zq] = o.spot(zz, w.side * f.d), [xa, za] = o.spot(zz - Math.cos(f.h), w.side * (f.d + Math.sin(f.h))), y = w.own ? o.road(w.c) - BELOW : o.level(zz);
        im.setMatrixAt(i, A.compose(P.set(x, y - 0.17 + up * (1.1 + 0.5 * Math.sin(f.own)), zq), Q.setFromEuler(E.set(air ? -Math.cos(air * Math.PI) * 0.95 : 0, Math.atan2(xa - x, za - zq), 0, "YXZ")), K.setScalar(f.k)));
        const out = up > 0.18; if (out !== !!f.was) { f.was = out; splash?.(x, y, zq, 0.7, 0); }
      });
      im.instanceMatrix.needsUpdate = true;
    }
  }
}
