/* The little canals beside the road on the two new maps: the water comes out from under the road, runs along beside it between a low stone edge
   and a grassy bank set with stones, then bends and runs back under the road. Clear water, and small fish that swim and leap in it.
   Only a low barrier stands between them and the road, so the fish can be seen from the car. */
import * as THREE from "three";
import { sheet } from "./water.js";
import { laid } from "./road.js";
const TAU = Math.PI * 2, mod = (a, b) => ((a % b) + b) % b, mix = (a, b, t) => a + (b - a) * t, smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metres from the road's middle (as planned, see road.js): the canal's two walls, and how far the new bank reaches behind it. */
export const IN = 12.55, OUT = 19.05, THICK = 0.43, BANK = 33, PAD = 13, LEVEL = -0.34, DEEP = 1.5, BEND = OUT - IN;

/** Chooses where the canals run. dry(z): the ground there is free for one; side(z): on which side; fords: the water crossings. Each: { a, b, side, len }, from a on towards b (a > b). */
export function chooseCanals(way) {
  const { fords, around, dry, side, REACH, y, valley } = way, list = [];
  const free = (a, b) => list.every((c) => { const m = mod(c.a - a + around / 2, around) - around / 2; return m + 60 < 0 - (c.a - c.b) + 0 || m > (a - b) + 60 || (m < 0 ? -m > (c.a - c.b) + 60 : false); });
  const add = (a, b) => { const s = side((a + b) / 2); if (a - b < 30 || !free(a, b)) return false; for (let z = a; z >= b; z -= 4) if (side(z) !== s) return false; list.push({ a, b, side: s, len: a - b }); return true; };
  /** The longest dry piece of [from, to], at most `most` long, nearest to `from` or, back, to `to`. */
  const piece = (from, to, most, back) => { let best = null, start = null; for (let z = from; z >= to - 0.01; z -= 4) { const ok = dry(z) && Math.abs(y(z) - y(z - 4)) < 0.42; if (ok && start === null) start = z; if (start !== null && (!ok || z - 4 < to - 0.01)) { const end = ok ? z : z + 4; if (!best || start - end > best[0] - best[1] + 8) best = [start, end]; start = null; } } if (!best) return null; const long = Math.min(most, best[0] - best[1]); return back ? [best[1] + long, best[1]] : [best[0], best[0] - long]; };
  for (const f of fords) { const p = piece(f + REACH - 24, f + 88, 110, true), q = piece(f - 88, f - REACH + 24, 110, false); if (p) add(...p); if (q) add(...q); }      // one before and one after every crossing
  for (let z = valley ? -120 : -330, k = 0; z > -around + 160; z -= valley ? 290 : 640, k++) { const p = piece(z, z - 170, 90 + (k % 3) * 20, false); if (p) add(...p); }      // and now and then along the rest of the road
  return list;
}

/** The point d metres to the canal's side of the road's middle. */
const spot = (way, z, far, side) => { const d = laid(far), t = -(way.x(z - 1) - way.x(z + 1)) / 2, c = 1 / Math.hypot(1, t); return [way.x(z) + side * c * d, z - side * c * t * d]; };
const rowsOf = (from, to, step) => { const n = Math.max(1, Math.ceil((from - to) / step)); return Array.from({ length: n + 1 }, (_, k) => from + (to - from) * k / n); };

/** The far edge of the water at z, metres from the road's middle: it wanders a little, and bends in to the road at both ends, where the water comes from under it and goes back. */
function edgeOf(a, b, z) {
  const p = a - BEND, q = b + BEND, bend = (s) => IN + Math.sqrt(Math.max(0, BEND * BEND - s * s));
  if (z >= p) return z > a ? mix(IN, OUT, smooth(0, 7, z - a)) : bend(z - p);
  if (z <= q) return z < b ? mix(IN, OUT, smooth(0, 7, b - z)) : bend(q - z);
  return OUT + (0.5 * Math.sin((a - z) * 0.23) + 0.3 * Math.sin((a - z) * 0.57 + 1)) * smooth(0, 7, p - z) * smooth(0, 7, z - q);
}
const ARC = Array.from({ length: 10 }, (_, k) => k * Math.PI / 18);      // the bends, in steps of ten degrees

/** The bank around a canal: a finer piece of land with a hole for the water. top(x, z): its height, low(x, z): the land as drawn. Returns { pos, idx }, or null. */
export function bankNet(way, c, a, b, z0, z1, top, low) {
  const from = Math.min(z0, a + PAD), to = Math.max(z1, b - PAD); if (from - to < 0.5) return null;
  const bends = ARC.flatMap((t) => [a - BEND + BEND * Math.sin(t), b + BEND - BEND * Math.sin(t)]), straight = rowsOf(from, to, 2.2).filter((z, k, l) => !k || k === l.length - 1 || bends.every((q) => Math.abs(q - z) > 0.25));
  const zs = [...new Set([...straight, ...bends].filter((z) => z <= from && z >= to))].sort((p, q) => q - p), pos = [], idx = [], w = 13;
  for (const z of zs) {
    const E = edgeOf(a, b, z), wet = z <= a && z >= b, ds = [0, 0.25, 0.5, 0.75, 1].map((e) => mix(IN - 0.1, E, e)).concat([0.07, 0.17, 0.3, 0.44, 0.58, 0.72, 0.86, 1].map((e) => mix(E, BANK, e)));
    ds.forEach((d, k) => { const [x, zz] = spot(way, z, d, c.side), rim = d === BANK || z >= a + PAD - 0.01 || z <= b - PAD + 0.01, h = rim ? low(x, zz) - 0.15 : Math.max(top(x, zz), low(x, zz)) + 0.04; pos.push(x, wet && k === 4 ? Math.min(h, way.y(z) + 0.04) : h, zz); });      // the grass comes down to the water
  }
  for (let r = 0; r < zs.length - 1; r++) for (let k = 0; k < w - 1; k++) { if (k < 4 && zs[r] <= a + 0.01 && zs[r + 1] >= b - 0.01) continue; const p = r * w + k, q = p + w; if (c.side > 0) idx.push(p, p + 1, q, p + 1, q + 1, q); else idx.push(p, q, p + 1, p + 1, q, q + 1); }
  return { pos, idx };
}

/** Walls, bed, water and fish of one canal, as far as it lies in the piece of road from z0 to z1. L: the Lands with the fish models. */
export function buildCanal(L, way, c, a, b, z0, z1, flow, r, names) {
  const p0 = a - BEND, q0 = b + BEND, from = Math.min(z0, p0), to = Math.max(z1, q0), first = p0 <= z0 && p0 > z1, last = q0 <= z0 && q0 > z1; if (from - to < 1 && !first && !last) return null;
  const at = (z, d, h) => { const [x, zz] = spot(way, z, d, c.side); return [x, way.y(z) + h, zz]; }, O = [way.x((from + to) / 2), way.y((from + to) / 2), (from + to) / 2];
  const pos = [], nor = [], col = [], what = [], more = [], A = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), V = (p) => new THREE.Vector3(...p);
  /** One flat piece with corners p, q, s, t (in turn), seen from the side `eye` points to. */
  const quad = (p, q, s, t, eye, tone, kind, ao) => { let P = [p, q, s, t].map(V); N.crossVectors(A.subVectors(P[2], P[0]), B.subVectors(P[3], P[1])).normalize(); if (N.dot(eye) < 0) { P.reverse(); N.negate(); } for (const i of [0, 1, 2, 0, 2, 3]) { pos.push(P[i].x - O[0], P[i].y - O[1], P[i].z - O[2]); nor.push(N.x, N.y, N.z); col.push(...tone); what.push(kind / 10.2); more.push(P[i].y < way.y(P[i].z) - 1 ? ao : 1, 0, 0, 0); } };
  const stone = [0.44, 0.43, 0.37], cope = [0.47, 0.47, 0.4], sand = [0.55, 0.6, 0.5], dark = [0.05, 0.055, 0.055], up = new THREE.Vector3(0, 1, 0), IN2 = IN + THICK;
  // the water's way, row by row: on(e): [z, metres from the road's middle] at e of its width (0 by the road, 1 the far bank); v: metres along the stream
  const run = [], mean = BEND / 2, UNDER = 4, mouth = (z, s, t) => (e) => [z + s * e * BEND * Math.sin(t), IN2 + (e * BEND - THICK * e) * Math.cos(t)];
  if (first) { for (const u of [UNDER, UNDER / 2]) run.push({ on: (e) => [p0 + e * BEND, IN2 - u], v: -p0 - mean * Math.PI / 2 - u, w: 1, under: 1 }); for (const t of [...ARC].reverse()) run.push({ on: mouth(p0, 1, t), v: -p0 - mean * t, w: smooth(0.4, 1.4, t), bend: 1 }); }
  if (from - to >= 0.05) rowsOf(from, to, 2.2).forEach((z, k) => { if (true) run.push({ on: (e) => [z, mix(IN2, edgeOf(a, b, z), e)], v: -z, w: 0, z }); });
  if (last) { for (const t of ARC) run.push({ on: mouth(q0, -1, t), v: -q0 + mean * t, w: smooth(0.4, 1.4, t), bend: 1, end: 1 }); for (const u of [UNDER / 2, UNDER]) run.push({ on: (e) => [q0 - e * BEND, IN2 - u], v: -q0 + mean * Math.PI / 2 + u, w: 1, under: 1, end: 1 }); }
  const lvl = (s) => LEVEL - (s.end ? 0.24 * s.w : 0), pt = (s, e, h) => { const [z, d] = s.on(e); return at(z, d, h); };
  for (let k = 0; k < run.length - 1; k++) {
    const s = run[k], t = run[k + 1], face = (e) => { const p = pt(s, e, 0), q = pt(s, 1 - e, 0); return new THREE.Vector3(q[0] - p[0], 0, q[2] - p[2]); }, wall = (e, lo, hi, tone) => quad(pt(s, e, lo), pt(t, e, lo), pt(t, e, hi), pt(s, e, hi), face(e), tone, 1, 0.45), in_ = s.under || t.under;
    wall(1, -DEEP - 0.1, in_ ? -0.05 : 0.05, in_ ? dark : stone); quad(pt(s, 0, -DEEP), pt(t, 0, -DEEP), pt(t, 1, -DEEP), pt(s, 1, -DEEP), up, in_ ? dark : sand, 5, 0.8);      // the far side and the bed
    if (in_) { wall(0, -DEEP - 0.1, -0.05, dark); quad(pt(s, 0, -0.07), pt(t, 0, -0.07), pt(t, 1, -0.07), pt(s, 1, -0.07), up.clone().negate(), dark, 0); continue; }
    if (s.bend || t.bend || s.z === undefined || t.z === undefined) continue;
    const z = s.z ?? p0, w = t.z ?? q0, strip = (d, h, e, i, eye, tone, kind) => quad(at(z, d, h), at(w, d, h), at(w, e, i), at(z, e, i), eye, tone, kind, 0.45), out = face(0);
    strip(IN, -0.4, IN, 0.06, out.clone().negate(), stone, 1); strip(IN, 0.06, IN2, 0.06, up, cope, 0); strip(IN2, 0.06, IN2, -DEEP - 0.1, out, stone, 1);
  }
  // where it comes from under the road and goes back: a low arch of old stone in the side of the road
  const spots = [[], [], []], drop = (z, d, h, k) => spots[Math.floor(r() * 3)].push([...at(z, d, h), r() * TAU, k]);
  for (const [z, s, here] of [[p0, 1, first], [q0, -1, last]]) if (here) {
    const M_ = 12, top = 0.52, A0 = -0.42, wide = BEND + 0.9, zAt = (e) => z + s * (-0.45 + e * wide), soffit = (e) => { const u = ((e * wide - 0.45) / BEND) * 2 - 1; return Math.abs(u) >= 1 ? -DEEP : A0 + (0.24 - A0) * Math.sqrt(1 - u * u); }, out = new THREE.Vector3(...at(z, IN + 1, 0)).sub(new THREE.Vector3(...at(z, IN, 0))), back = out.clone().negate(), F = IN2 + 0.04, K = IN - 0.12;
    const es = [0, 0.45 / wide, ...Array.from({ length: M_ - 1 }, (_, k) => (0.45 + BEND * (k + 1) / M_) / wide), (0.45 + BEND) / wide, 1];
    for (let k = 0; k < es.length - 1; k++) { const e = es[k], f = es[k + 1], [za, zb] = [zAt(e), zAt(f)], [ha, hb] = [soffit(e), soffit(f)].map((h, i) => (k === 0 || k === es.length - 2 ? -DEEP : h < -DEEP + 0.01 ? A0 : h));
      quad(at(za, F, ha), at(zb, F, hb), at(zb, F, top), at(za, F, top), out, stone, 1); quad(at(za, K, -0.4), at(zb, K, -0.4), at(zb, K, top), at(za, K, top), back, stone, 1); quad(at(za, K, top), at(zb, K, top), at(zb, F, top), at(za, F, top), up, cope, 0); if (k && k < es.length - 2) quad(at(za, F, ha), at(zb, F, hb), at(zb, K, hb), at(za, K, ha), up.clone().negate(), dark, 0); }
    for (const e of [0, 1]) { const zz = zAt(e), eye = new THREE.Vector3(...at(zz, IN, 0)).sub(new THREE.Vector3(...at(zAt(0.5), IN, 0))).multiplyScalar(1); quad(at(zz, K, -0.6), at(zz, F, -0.6), at(zz, F, top), at(zz, K, top), eye, cope, 0); quad(at(zz, K, -0.6), at(zz, F, -0.6), at(zz, F, top), at(zz, K, top), eye.clone().negate(), cope, 0); }
    for (let k = 0; k < es.length - 1; k++) { const [za, zb] = [zAt(es[k]), zAt(es[k + 1])]; quad(at(za, K + 0.02, -0.5), at(zb, K + 0.02, -0.5), at(zb, K + 0.02, 0.35), at(za, K + 0.02, 0.35), out, dark, 0); }      // dark behind the arch
    for (let k = 0; k < 7; k++) { const t = 0.5 + r() * 1.05, q = BEND + 0.15 + r() * 0.7; drop(z + s * q * Math.sin(t), IN + q * Math.cos(t), -0.02, 0.45 + r() * 0.5); }      // stones about the mouth
  }
  for (let z = from; z > to; z -= 0.7 + r() * 1.5) drop(z, edgeOf(a, b, z) + 0.05 + r() * 0.45, -0.06, 0.22 + r() * r() * 0.6);      // and along the far bank
  for (let z = from; z > to; z -= 3 + r() * 6) drop(z, mix(IN2 + 0.8, OUT - 0.8, r()), -DEEP + 0.1, 0.3 + r() * 0.3);
  const g = new THREE.BufferGeometry(), put = (n, list, size) => g.setAttribute(n, new THREE.Float32BufferAttribute(list, size)); put("position", pos, 3); put("normal", nor, 3); put("color", col, 3); put("what", what, 1); put("more", more, 4);
  const walls = new THREE.Mesh(g, L.mat("")); walls.position.set(...O); walls.castShadow = walls.receiveShadow = true;
  const COLS = 8, water = new THREE.Mesh(sheet(run.length - 1, COLS, (k, j) => { const s = run[k], e = j / COLS, [z, d] = s.on(e); return { p: at(z, d + (s.bend || s.under ? 0 : (e - 0.5) * 0.04), lvl(s)), u: IN2 + e * BEND, v: s.v, foam: mix(-1.1, 0.02, s.w), edge: 1, deep: 0.22 }; }, 0.7), flow); water.receiveShadow = true; water.renderOrder = 6;
  // the fish: small ones of three kinds, plain and gold, red and silver
  const long = from - to, tints = [null, [2.1, 1.25, 0.55], [2.2, 0.85, 0.45], [1.9, 1.9, 1.85], [2.0, 1.6, 0.7]], shoals = [];
  const shade = [[0.42, 0.4, 0.35], [0.36, 0.38, 0.3], [0.5, 0.46, 0.4]], stones = spots.map((list, k) => { const size = L.info["stone" + (k + 1)]; return list.length && L.many("stone" + (k + 1), list.map(([x, y, z, h, s]) => [x, y, z, h, s / Math.max(size?.d || 1, size?.w || 1, 0.2), shade[Math.floor(Math.abs(x * 7 + z * 3)) % 3]]), ""); }).filter(Boolean);
  if (long > 3) names.forEach((name, n) => {
    const size = L.info[name].d || 1, mine = Array.from({ length: Math.max(4, Math.round(long * 0.2)) }, () => ({ z: to + r() * long, d: mix(IN + 1, OUT - 1, r()), go: r() < 0.5 ? 1 : -1, h: 0, own: r() * 40, v: 0.45 + r() * 0.7, k: (0.68 + r() * 0.42) / size, long: size, leap: 3.5 + r() * 6, tint: tints[Math.floor(r() * tints.length)] })); for (const f of mine) f.h = f.go > 0 ? 0 : Math.PI;
    const im = L.many(name, mine.map((f) => [...at(f.z, f.d, LEVEL - 0.14), 0, f.k, f.tint || [1.3, 1.3, 1.3]]), "fish", false); if (!im) return; im.boundingSphere.radius += 8; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); shoals.push({ im, mine, canal: c, from: from - 0.8, to: to + 0.8 });
  });
  return { walls, water, shoals, stones };
}

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), LEAP = 0.95;
/** One moment of the fish of one canal. t: the time (s), z: where the car is, splash(x, y, z, size, kind): throws up water. */
export function swim(way, s, dt, t, z, splash) {
  if (z !== undefined && (z < s.to - 170 || z > s.from + 60)) return;
  const side = s.canal.side;
  s.mine.forEach((f, i) => {
    const q = (t + f.own) % f.leap, air = q < LEAP ? q / LEAP : 0;
    if (f.z > s.from && f.go > 0) f.go = -1; if (f.z < s.to && f.go < 0) f.go = 1;
    const mid = (IN + OUT) / 2, aside = Math.sin(t * 0.35 + f.own * 3) * 0.5 - (Math.abs(f.d - mid) > 1.9 ? Math.sign(f.d - mid) * 0.8 : 0), want = f.go > 0 ? aside : Math.PI - aside;      // heading: 0 back along the road, a half turn the way we drive
    if (!air) f.h += Math.atan2(Math.sin(want - f.h), Math.cos(want - f.h)) * Math.min(1, dt * 1.8);
    const v = f.v * (air ? 2.2 : 1 + 0.35 * Math.sin(t * 0.9 + f.own)); f.z = Math.min(s.from + 0.3, Math.max(s.to - 0.3, f.z + Math.cos(f.h) * v * dt)); f.d = Math.min(OUT - 0.75, Math.max(IN + 0.75, f.d + Math.sin(f.h) * v * dt));
    const slant = -(way.x(f.z - 1) - way.x(f.z + 1)) / 2, c = 1 / Math.hypot(1, slant), x = way.x(f.z) + side * c * f.d, zz = f.z - side * c * slant * f.d, level = way.y(f.z) + LEVEL, up = Math.sin(air * Math.PI), dx = Math.cos(f.h) * slant * c + Math.sin(f.h) * side * c, dz = Math.cos(f.h) * c - Math.sin(f.h) * side * c * slant;
    s.im.setMatrixAt(i, M.compose(P.set(x, level - 0.07 + up * (1.05 + 0.35 * Math.sin(f.own)), zz), Q.setFromEuler(E.set(air ? -Math.cos(air * Math.PI) * 0.95 : 0, Math.atan2(dx, dz), 0, "YXZ")), S.setScalar(f.k)));
    const out = up > 0.2; if (out !== !!f.was) { f.was = out; splash?.(x, level, zz, 0.36, 0); }
  });
  s.im.instanceMatrix.needsUpdate = true;
}
