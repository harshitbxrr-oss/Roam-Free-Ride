/* Models the wild animals and writes models/wild/animals.bin:   node tools/make-wild.mjs [name for a preview]
   Our own work from start to finish: each animal is sculpted here out of muscles and bones (rounded limbs melted together), then skinned
   with a smooth surface at two levels of detail. Coats (stripes, spots, fur) are painted by the game as it draws, see wild.js.
   Metres; the animal looks along +z, +x is its left, the ground is y = 0. */
import fs from "node:fs"; import zlib from "node:zlib"; import path from "node:path"; import { fileURLToPath } from "node:url";
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), step = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); };
const mixP = (a, b, t) => a.map((v, i) => lerp(v, b[i], t));

/* Limbs: 0 trunk of the body, 1-4 legs (front left, front right, hind left, hind right), 5 neck and head, 6 tail, 7 an elephant's trunk */
class Animal {
  constructor(o) { this.o = o; this.p = []; }
  /** A rounded limb from a to b, ra thick at a and rb at b. flat: squeezed sideways; k: how softly it melts into the rest. */
  add(a, b, ra, rb, m = {}) { const q = { a, b, ra, rb, k: 0.03, limb: 0, flat: 1, coat: 1, col: this.o.coat, ...m }; q.d = b.map((v, i) => v - a[i]); q.dd = q.d.reduce((s, v) => s + v * v, 0) || 1e-9; this.p.push(q); return this; }
  pair(a, b, ra, rb, m) { this.add(a, b, ra, rb, m); return this.add([-a[0], a[1], a[2]], [-b[0], b[1], b[2]], ra, rb, { ...m, limb: m?.limb && m.limb <= 4 ? m.limb + 1 : m?.limb || 0 }); }
  chain(pts, rs, m) { for (let i = 1; i < pts.length; i++) this.add(pts[i - 1], pts[i], rs[i - 1], rs[i], m); return this; }
  chains(pts, rs, m) { for (let i = 1; i < pts.length; i++) this.pair(pts[i - 1], pts[i], rs[i - 1], rs[i], m); return this; }
  one(q, x, y, z) {
    const f = q.flat, px = (x - q.a[0]) / f, dx = q.d[0] / f, py = y - q.a[1], pz = z - q.a[2], dd = f === 1 ? q.dd : dx * dx + q.d[1] ** 2 + q.d[2] ** 2 || 1e-9;
    const t = clamp((px * dx + py * q.d[1] + pz * q.d[2]) / dd), ex = px - dx * t, ey = py - q.d[1] * t, ez = pz - q.d[2] * t;
    return (Math.sqrt(ex * ex + ey * ey + ez * ez) - lerp(q.ra, q.rb, t)) * Math.min(1, f * 0.5 + 0.5);
  }
  dist(x, y, z) { let d = 9; for (const q of this.p) { const e = this.one(q, x, y, z), k = q.k; if (e - d > k) continue; const h = Math.max(k - Math.abs(d - e), 0) / k; d = Math.min(d, e) - h * h * k * 0.25; } return d; }
}

/* ---------- a four-legged animal from its measurements ---------- */
function beast(o) {
  const A = new Animal(o), H = o.h, L = o.len, W = o.w, T = o.leg, zs = L / 2, zh = -L / 2, back = H, belly = o.belly * H;
  const mid = (back + belly) / 2, R = (back - belly) / 2, chest = o.chest || 1, rump = o.rump || 1, k = 0.12 * H;
  const fl = W / R;                                                               // how narrow the body is for its depth
  A.add([0, mid - (chest - 1) * R * 0.5, zs * 0.72], [0, mid + R * 0.08, 0], R * chest, R * 0.96, { k, flat: fl });
  A.add([0, mid + R * 0.08, 0], [0, mid + R * (0.1 + (o.high || 0)), zh * 0.74], R * 0.93 * (o.waist || 1), R * 0.92 * rump, { k, flat: fl });
  if (o.hump) A.add([0, back + o.hump * 0.1, zs * o.humpZ - 0.1 * H], [0, back + o.hump * 0.1, zs * o.humpZ + 0.08 * H], o.hump, o.hump * 0.9, { k: 0.2 * H, flat: 0.75, ...(o.humpM || {}) });
  // legs: shoulder, elbow, wrist, fetlock, foot
  const f = o.foot || T * 1.15, lx = W * (o.stance || 0.62), leg = { k: 0.07 * H, col: o.legs || o.coat, coat: o.legCoat ?? 1 }, tf = o.thick || 1;
  const upper = { ...leg, col: o.coat, coat: 1, k: 0.1 * H }, P1 = [lx, belly + 0.02 * H, zs * 0.66];      // the shoulder and thigh wear the coat, the leg below its own colour
  A.pair([lx * 0.95, mid + R * 0.1, zs * 0.78], P1, T * 2.1 * tf, T * 1.5 * tf, { ...upper, limb: 1 }).chains([P1, [lx, H * 0.29, zs * 0.74], [lx, H * 0.075, zs * 0.72]], [T * 1.5 * tf, T * 1.0, T * 0.82], { ...leg, limb: 1 });
  A.pair([lx, H * 0.03 + f * 0.25, zs * 0.72], [lx, f * 0.55, zs * 0.72 + f * (o.paw || 0.9)], f * 0.8, f * 0.72, { k: 0.02 * H, limb: 1, col: o.hoof || o.coat, coat: 0 });
  const pil = o.pillar || 0, K1 = [lx * 1.02, belly, zh * lerp(0.62, 0.74, pil)], hz = zh * lerp(0.86, 0.78, pil);                  // heavy animals stand on pillars, the others on a bent hock
  A.pair([lx * 0.85, mid + R * 0.15, zh * 0.74], K1, T * lerp(2.7, 1.9, pil) * tf, T * lerp(1.7, 1.4, pil) * tf, { ...upper, limb: 3 }).chains([K1, [lx, H * 0.31, zh * lerp(0.95, 0.8, pil)], [lx, H * 0.075, hz]], [T * lerp(1.7, 1.4, pil) * tf, T * 1.05, T * lerp(0.85, 1, pil)], { ...leg, limb: 3 });
  A.pair([lx, H * 0.03 + f * 0.25, hz], [lx, f * 0.55, hz + f * (o.paw || 0.9)], f * 0.8, f * 0.72, { k: 0.02 * H, limb: 3, col: o.hoof || o.coat, coat: 0 });
  // neck and head: from the withers to the poll, then down the face to the nose
  const n0 = [0, back - R * 0.45, zs * 0.85], poll = [0, o.poll[0], zs + o.poll[1]], nose = [0, poll[1] - o.face[0], poll[2] + o.face[1]], hr = o.head, nk = { k: 0.1 * H, limb: 5, flat: o.neckFlat || 0.72 };
  A.chain([n0, mixP(n0, poll, 0.55).map((v, i) => (i === 1 ? v + (o.arch || 0) * H : v)), poll], [o.neck[0], o.neck[1], hr * 0.86], nk);
  const hf = { k: hr * 0.35, limb: 5 }, brow = mixP(poll, nose, 0.42);
  A.add(poll, brow, hr, hr * (o.brow || 0.86), { ...hf, flat: o.headFlat || 0.85 }).add(brow, nose, hr * (o.brow || 0.86) * 0.92, hr * o.muzzle, { ...hf, flat: 0.88, ...(o.snout ? { col: o.snout } : {}) });
  A.add(mixP(poll, nose, 0.5).map((v, i) => (i === 1 ? v - hr * 0.45 : v)), nose.map((v, i) => (i === 1 ? v - hr * 0.22 * (o.jaw || 1) : i === 2 ? v - hr * 0.12 : v)), hr * 0.5, hr * o.muzzle * 0.72, { ...hf, flat: 0.85, ...(o.chin ? { col: o.chin, coat: 0 } : {}) });      // the jaw
  const dir = [0, nose[1] - poll[1], nose[2] - poll[2]], dl = Math.hypot(dir[1], dir[2]), u = [0, dir[1] / dl, dir[2] / dl], up = [0, u[2], -u[1]], on = (t, h, x) => [x, poll[1] + dir[1] * t + up[1] * h, poll[2] + dir[2] * t + up[2] * h];
  A.add(on(1, hr * o.muzzle * 0.25, 0), on(1.04, hr * o.muzzle * 0.2, 0), hr * o.muzzle * 0.62, hr * o.muzzle * 0.5, { k: hr * 0.1, limb: 5, col: o.nose || "#1a1614", coat: 0 });
  const er = o.eye || hr * 0.13, ex = hr * (o.eyeX || 0.72) * (o.headFlat || 0.85); A.pair(on(0.36, hr * 0.32, ex), on(0.4, hr * 0.32, ex), er, er, { k: er * 0.3, limb: 5, col: o.iris || "#120d0a", coat: 0, eye: 1 });
  if (o.ear) { const [len, r, out, lift = 1] = o.ear, e0 = on(-0.02, hr * 0.72, hr * 0.55), e1 = [e0[0] + len * out, e0[1] + len * lift, e0[2] - len * 0.18]; A.pair(e0, e1, r, r * (o.earTip || 0.35), { k: r * 0.5, limb: 5, coat: 0, col: o.earCol || o.coat }); }
  if (o.tail) { const t0 = [0, mid + R * (0.55 + (o.high || 0)), zh * 0.98 - R * 0.35 * rump], [len, r, drop = 0.8, tuft = 0] = o.tail, t1 = [0, t0[1] - len * drop * 0.45, t0[2] - len * (1 - drop) * 0.6 - 0.05 * H], t2 = [0, t0[1] - len * drop, t0[2] - len * (1 - drop) - 0.03 * H];
    A.chain([t0, t1, t2], [r * 1.25, r, r * 0.8], { k: 0.04 * H, limb: 6, coat: o.tailCoat ?? 1, col: o.tailCol || o.coat }); if (tuft) A.add(t2, [0, t2[1] - tuft * 1.3, t2[2] - 0.01], tuft * 0.6, tuft * 0.3, { k: 0.02 * H, limb: 6, coat: 0, col: o.tuft || "#2a1d14" }); }
  Object.assign(A, { on, poll, nose, hr, n0, H, zs, zh, mid, R, belly, back, lx });
  A.rig = { h: H, hipF: mid + R * 0.05, hipH: mid + R * 0.1, zF: zs * 0.74, zH: zh * 0.76, knF: H * 0.29, knH: H * 0.31, neckY: n0[1], neckZ: n0[2] - R * 0.15, tailY: mid + R * 0.55, tailZ: zh, graze: o.graze ?? 0.9 };
  return A;
}
const BONE = "#d9cdb4", DARK = "#1d1713";
const horn = (A, pts, rs, m = {}) => A.chains(pts.map(([t, h, x]) => A.on(t, h, x)), rs, { k: 0.01, limb: 5, coat: 0, col: "#3a2f26", ...m });

const KINDS = {
  wolf: () => { const A = beast({ h: 0.8, len: 1.02, w: 0.15, belly: 0.5, leg: 0.036, foot: 0.045, chest: 1.12, waist: 0.86, stance: 0.62, neck: [0.15, 0.13], poll: [0.86, 0.27], face: [0.09, 0.26], head: 0.105, muzzle: 0.42, ear: [0.085, 0.042, 0.2], tail: [0.42, 0.06, 0.8, 0.05], tuft: "#2b2723", coat: "#7d756a", legs: "#a89c8a", hoof: "#8d8272", chin: "#d8d0c2", iris: "#b98a2c", eye: 0.014, graze: 0.55, under: "#cfc6b6", ridge: "#38332e" });
    return A.add([0, 0.69, 0.42], [0, 0.78, 0.62], 0.17, 0.14, { k: 0.08, limb: 5, flat: 0.8 }); },
  bear: () => beast({ h: 1.18, len: 1.5, w: 0.36, belly: 0.4, leg: 0.09, foot: 0.1, paw: 1.1, pillar: 0.55, thick: 1.15, chest: 1.05, rump: 1.05, hump: 0.2, humpZ: 0.75, stance: 0.62, neck: [0.32, 0.26], poll: [1.24, 0.36], face: [0.13, 0.36], head: 0.19, muzzle: 0.42, brow: 0.78, ear: [0.07, 0.055, 0.35], earTip: 0.9, eye: 0.018, tail: [0.1, 0.05], coat: "#5a3c26", legs: "#3b2719", hoof: "#241812", snout: "#8a6a4a", graze: 0.75, under: "#4a3120", ridge: "#6e4d32" }),
  boar: () => { const A = beast({ h: 0.86, len: 1.02, w: 0.19, belly: 0.4, leg: 0.036, foot: 0.036, hoof: DARK, chest: 1.16, rump: 0.86, hump: 0.13, humpZ: 0.7, neck: [0.24, 0.21], poll: [0.8, 0.22], face: [0.24, 0.36], head: 0.15, muzzle: 0.42, brow: 0.74, ear: [0.12, 0.05, 0.25], tail: [0.28, 0.014, 0.95, 0.025], coat: "#4b3d32", legs: "#2c241e", snout: "#5c4a3e", nose: "#7a5c50", eye: 0.012, graze: 0.45, under: "#3d3129", ridge: "#221b16" });
    A.add([0, 0.99, 0.12], [0, 0.96, 0.52], 0.05, 0.07, { k: 0.05, flat: 0.45, coat: 0, col: "#1f1814" });
    A.chains([A.on(0.86, -0.05, 0.055), A.on(0.9, -0.02, 0.085), A.on(0.84, 0.045, 0.098)], [0.013, 0.011, 0.005], { k: 0.006, limb: 5, coat: 0, col: BONE }); return A; },
  bison: () => { const A = beast({ h: 1.55, len: 2.1, w: 0.4, belly: 0.41, leg: 0.075, foot: 0.075, hoof: DARK, thick: 1.15, chest: 1.12, rump: 0.82, hump: 0.42, humpZ: 0.55, humpM: { coat: 0, col: "#4a321f" }, neck: [0.46, 0.36], poll: [1.36, 0.42], face: [0.42, 0.3], head: 0.24, muzzle: 0.5, ear: [0.14, 0.05, 1, 0.1], tail: [0.62, 0.028, 0.96, 0.05], coat: "#6b482c", legs: "#33231a", snout: "#2a1d15", eye: 0.022, graze: 0.6, under: "#4a3322", ridge: "#6f4e30" });
    A.add([0, 1.02, 1.22], [0, 0.78, 1.3], 0.2, 0.09, { k: 0.2, limb: 5, coat: 0, col: "#26190f" }); A.add([0, 1.3, 0.75], [0, 0.95, 0.85], 0.42, 0.34, { k: 0.16, flat: 0.8, coat: 0, col: "#3a2718" });
    A.add(A.on(0, 0.16, 0), A.on(0.15, 0.2, 0), 0.17, 0.14, { k: 0.08, limb: 5, coat: 0, col: "#2a1b11" });
    A.chains([[0.19, 1.5, 1.42], [0.34, 1.54, 1.42], [0.37, 1.72, 1.41]], [0.052, 0.042, 0.012], { k: 0.02, limb: 5, coat: 0, col: "#2b2622" }); return A; },
  stag: () => { const A = beast({ h: 1.36, len: 1.55, w: 0.23, belly: 0.56, leg: 0.045, foot: 0.045, hoof: DARK, chest: 1.08, waist: 0.93, neck: [0.21, 0.13], poll: [1.92, 0.42], face: [0.13, 0.34], head: 0.125, muzzle: 0.42, ear: [0.2, 0.055, 0.75, 0.55], tail: [0.13, 0.04], coat: "#8a5a36", legs: "#5b3d27", eye: 0.02, graze: 1.35, under: "#b99a76", ridge: "#6b432a" });
    A.add([0, 1.2, 0.72], [0, 1.62, 1.0], 0.23, 0.17, { k: 0.1, limb: 5, flat: 0.75, coat: 0, col: "#4d3321" });
    const h = "#8a7355", [x, y, z] = [0.05, 2.03, 1.17]; const m = { k: 0.012, limb: 5, coat: 0, col: h };
    A.chains([[x, y, z], [0.17, 2.22, 1.05], [0.34, 2.45, 0.93], [0.38, 2.72, 0.93], [0.3, 2.95, 0.98]], [0.032, 0.029, 0.026, 0.022, 0.012], m);
    for (const [a, b] of [[[0.08, 2.08, 1.15], [0.16, 2.14, 1.42]], [[0.17, 2.22, 1.05], [0.27, 2.32, 1.28]], [[0.34, 2.45, 0.93], [0.44, 2.6, 1.12]], [[0.38, 2.72, 0.93], [0.52, 2.88, 0.95]]]) A.pair(a, b, 0.022, 0.01, m); return A; },
  moose: () => { const A = beast({ h: 1.85, len: 1.95, w: 0.32, belly: 0.57, leg: 0.056, foot: 0.06, hoof: DARK, chest: 1.12, waist: 0.95, rump: 0.92, hump: 0.2, humpZ: 0.75, neck: [0.34, 0.26], poll: [2.12, 0.55], face: [0.36, 0.5], head: 0.18, muzzle: 0.66, brow: 0.7, jaw: 1.6, ear: [0.22, 0.06, 0.6, 0.75], tail: [0.1, 0.04], coat: "#45311f", legs: "#8b7a66", legCoat: 0, eye: 0.022, graze: 1.0, under: "#33241a", ridge: "#5b4229" });
    A.add([0, 1.8, 1.72], [0, 1.52, 1.75], 0.07, 0.035, { k: 0.05, limb: 5, coat: 0, col: "#2c1e14" });
    const m = { k: 0.03, limb: 5, coat: 0, col: "#a08d6e" }; A.chains([[0.1, 2.28, 1.62], [0.32, 2.34, 1.6], [0.52, 2.42, 1.5]], [0.04, 0.04, 0.05], m); A.chains([[0.52, 2.42, 1.62], [0.74, 2.54, 1.42], [0.86, 2.68, 1.2]], [0.07, 0.1, 0.08], { ...m, k: 0.08 });
    for (const [a, b] of [[[0.5, 2.42, 1.62], [0.5, 2.5, 1.9]], [[0.62, 2.46, 1.6], [0.72, 2.6, 1.82]], [[0.78, 2.56, 1.45], [0.98, 2.74, 1.58]], [[0.85, 2.64, 1.3], [1.1, 2.86, 1.32]], [[0.86, 2.7, 1.18], [1.04, 2.96, 1.08]]]) A.pair(a, b, 0.032, 0.013, m); return A; },
  ibex: () => { const A = beast({ h: 0.96, len: 1.1, w: 0.2, belly: 0.49, leg: 0.04, foot: 0.042, hoof: DARK, chest: 1.05, neck: [0.16, 0.12], poll: [1.24, 0.26], face: [0.13, 0.22], head: 0.105, muzzle: 0.45, ear: [0.13, 0.036, 0.9, 0.3], tail: [0.12, 0.03], coat: "#8d7355", legs: "#4a392b", eye: 0.015, iris: "#a9822f", graze: 1.05, under: "#c9b799", ridge: "#5a4634" });
    A.add([0, 1.06, 0.98], [0, 0.9, 0.98], 0.045, 0.015, { k: 0.03, limb: 5, coat: 0, col: "#33261c" });
    const p = []; for (let i = 0; i <= 9; i++) { const a = i / 9 * 2.5; p.push([0.045 + i * 0.012, 1.32 + Math.sin(a) * 0.3, 0.72 - (1 - Math.cos(a)) * 0.27]); } A.chains(p, p.map((_, i) => 0.042 - i * 0.0036 + (i % 2) * 0.004), { k: 0.012, limb: 5, coat: 0, col: "#4d4337" }); return A; },
  lion: () => { const A = beast({ h: 1.12, len: 1.55, w: 0.21, belly: 0.47, leg: 0.058, foot: 0.078, thick: 1.05, chest: 1.06, waist: 0.9, neck: [0.24, 0.21], poll: [1.24, 0.3], face: [0.1, 0.25], head: 0.165, muzzle: 0.56, ear: [0.07, 0.045, 0.45], earTip: 0.9, tail: [0.85, 0.027, 0.85, 0.05], tuft: "#2c1c11", coat: "#b98a52", hoof: "#b08350", chin: "#e6d6ba", iris: "#c08a2a", eye: 0.019, nose: "#5a3830", graze: 0.4, under: "#e0c79c", ridge: "#a3763f" });
    const m = { k: 0.09, limb: 5, coat: 0 }; A.add([0, 1.2, 0.82], [0, 1.02, 0.78], 0.3, 0.3, { ...m, flat: 0.85, col: "#5a3519" }).add([0, 1.32, 0.98], [0, 1.1, 0.98], 0.23, 0.25, { ...m, flat: 0.95, col: "#8a5626" }).add([0, 0.9, 0.86], [0, 0.72, 0.7], 0.2, 0.12, { ...m, flat: 0.7, col: "#3a2213" }); return A; },
  tiger: () => beast({ h: 1.04, len: 1.62, w: 0.21, belly: 0.46, leg: 0.06, foot: 0.08, thick: 1.08, chest: 1.05, waist: 0.92, neck: [0.24, 0.2], poll: [1.14, 0.32], face: [0.09, 0.24], head: 0.165, muzzle: 0.56, ear: [0.07, 0.048, 0.45], earTip: 0.9, earCol: "#2a2019", tail: [0.95, 0.036, 0.78], coat: "#c9762b", hoof: "#d8b98c", chin: "#f0e8d8", iris: "#c9a23a", eye: 0.019, nose: "#9a5f52", graze: 0.4, under: "#f2ead9", ridge: "#b5631f" }),
  leopard: () => beast({ h: 0.74, len: 1.2, w: 0.15, belly: 0.47, leg: 0.041, foot: 0.055, thick: 1.05, chest: 1.05, waist: 0.9, neck: [0.16, 0.14], poll: [0.86, 0.22], face: [0.06, 0.17], head: 0.115, muzzle: 0.56, ear: [0.05, 0.034, 0.45], earTip: 0.9, earCol: "#33271c", tail: [0.86, 0.027, 0.7], coat: "#c99a55", hoof: "#cda566", chin: "#f0e6d0", iris: "#b9a34a", eye: 0.014, nose: "#5b3b34", graze: 0.4, under: "#f0e4cb", ridge: "#b5823f" }),
  zebra: () => { const A = beast({ h: 1.36, len: 1.55, w: 0.25, belly: 0.5, leg: 0.05, foot: 0.055, hoof: DARK, chest: 1.0, rump: 1.05, neck: [0.24, 0.17], poll: [1.74, 0.46], face: [0.27, 0.37], head: 0.14, muzzle: 0.5, ear: [0.17, 0.042, 0.25], tail: [0.62, 0.028, 0.95, 0.05], tuft: DARK, coat: "#efe9dd", eye: 0.02, snout: "#8a8078", nose: DARK, graze: 1.3, under: "#f5f0e6", ridge: "#e6dfd1" });
    A.chain([[0, 1.36, 0.52], [0, 1.68, 0.85], [0, 1.9, 1.18], [0, 1.87, 1.3]], [0.03, 0.055, 0.06, 0.03], { k: 0.03, flat: 0.5, limb: 5, col: "#cfc7ba" }); return A; },
  giraffe: () => { const A = beast({ h: 2.75, len: 2.0, w: 0.38, belly: 0.62, high: -0.35, leg: 0.082, foot: 0.1, hoof: DARK, chest: 1.08, rump: 0.85, neck: [0.34, 0.2], poll: [4.55, 0.75], face: [0.28, 0.52], head: 0.17, muzzle: 0.48, ear: [0.24, 0.06, 0.95, 0.25], tail: [1.0, 0.032, 0.95, 0.07], tuft: DARK, coat: "#d9b983", legs: "#e2cba0", eye: 0.028, graze: 0.35, neckFlat: 0.75, under: "#ecdab6", ridge: "#cfa86c" });
    A.pair([0.07, 4.68, 1.72], [0.085, 4.92, 1.69], 0.035, 0.04, { k: 0.03, limb: 5, coat: 0, col: "#3a2719" }); return A; },
  elephant: () => { const A = beast({ h: 3.0, len: 3.0, w: 0.86, belly: 0.4, leg: 0.21, foot: 0.24, paw: 0.35, pillar: 1, thick: 1.0, chest: 1.0, rump: 0.96, stance: 0.55, neck: [0.62, 0.55], poll: [2.95, 0.5], face: [0.75, 0.42], head: 0.52, muzzle: 0.5, brow: 0.8, headFlat: 0.9, jaw: 0.6, tail: [1.35, 0.05, 0.96, 0.06], coat: "#7a736b", nose: "#7a736b", eye: 0.035, eyeX: 0.86, graze: 0.25, under: "#6b655e", ridge: "#8a8278", hoof: "#6a645c" });
    A.chain([[0, 2.35, 2.38], [0, 1.85, 2.68], [0, 1.2, 2.78], [0, 0.6, 2.72], [0, 0.32, 2.88]], [0.3, 0.215, 0.155, 0.115, 0.085], { k: 0.14, limb: 7 });
    A.chains([[0.27, 2.12, 2.4], [0.34, 1.8, 2.75], [0.33, 1.72, 3.12], [0.27, 1.82, 3.42]], [0.085, 0.075, 0.06, 0.02], { k: 0.03, limb: 5, coat: 0, col: BONE });
    const rim0 = [[0.86, 3.08, 1.5], [1.12, 2.86, 1.25], [1.18, 2.45, 1.15], [1.05, 2.05, 1.25], [0.78, 1.72, 1.5]], rim = rim0.flatMap((q, i) => (i < 4 ? [q, mixP(q, rim0[i + 1], 0.5)] : [q])), ear = { k: 0.16, limb: 5 };      // the ears: wide, thin, hung from the side of the head
    rim.forEach((q, i) => A.pair([0.4, 2.85 - i * 0.07, 1.95], q, 0.1, 0.075, ear)); for (const t of [0.35, 0.55, 0.78]) A.chains(rim.map((q, i) => mixP([0.4, 2.85 - i * 0.07, 1.95], q, t)), rim.map(() => 0.075), ear); A.chains(rim, rim.map(() => 0.06), ear); return A; },
  rhino: () => { const A = beast({ h: 1.7, len: 2.5, w: 0.55, belly: 0.36, leg: 0.12, foot: 0.14, paw: 0.45, pillar: 0.85, thick: 1.15, chest: 1.05, rump: 1.0, stance: 0.58, neck: [0.5, 0.4], poll: [1.48, 0.55], face: [0.5, 0.62], head: 0.29, muzzle: 0.66, brow: 0.78, ear: [0.2, 0.07, 0.35], tail: [0.6, 0.035, 0.96, 0.04], coat: "#77706a", nose: "#6d6660", eye: 0.024, graze: 0.35, under: "#686159", ridge: "#878078", hoof: "#5b554f" });
    A.chain([A.on(0.9, 0.17, 0), A.on(1.02, 0.42, 0), A.on(0.98, 0.72, 0)], [0.115, 0.075, 0.018], { k: 0.04, limb: 5, coat: 0, col: "#5a5148" }).chain([A.on(0.62, 0.22, 0), A.on(0.63, 0.42, 0)], [0.09, 0.02], { k: 0.04, limb: 5, coat: 0, col: "#5a5148" }); return A; },
  gazelle: () => { const A = beast({ h: 0.86, len: 0.95, w: 0.14, belly: 0.58, leg: 0.027, foot: 0.027, hoof: DARK, chest: 1.05, waist: 0.92, neck: [0.108, 0.07], poll: [1.2, 0.22], face: [0.09, 0.2], head: 0.082, muzzle: 0.42, ear: [0.15, 0.034, 0.6, 0.7], tail: [0.2, 0.02, 0.9, 0.02], tuft: DARK, coat: "#bd8a50", eye: 0.015, graze: 1.35, under: "#f6f0e4", ridge: "#a87439", legs: "#c99b63" });
    const m = { k: 0.008, limb: 5, coat: 0, col: "#2f2822" }; A.chains([[0.035, 1.27, 0.71], [0.06, 1.4, 0.65], [0.1, 1.53, 0.57], [0.085, 1.66, 0.55], [0.06, 1.74, 0.58]], [0.021, 0.019, 0.016, 0.012, 0.006], m); return A; },
  camel: () => { const A = beast({ h: 1.75, len: 1.75, w: 0.33, belly: 0.6, leg: 0.06, foot: 0.09, chest: 1.05, waist: 0.9, neck: [0.27, 0.17], poll: [2.18, 0.95], face: [0.1, 0.42], arch: -0.13, head: 0.145, muzzle: 0.6, ear: [0.08, 0.035, 0.5], earTip: 0.7, tail: [0.55, 0.03, 0.95, 0.04], coat: "#b98f5c", legs: "#a98152", hoof: "#8d6c46", eye: 0.022, graze: 0.95, under: "#c9a676", ridge: "#9a7343", hump: 0.27, humpZ: -0.02 });
    return A.add([0, 1.95, -0.05], [0, 2.14, -0.02], 0.2, 0.09, { k: 0.15, flat: 0.7, coat: 0, col: "#8f683a" }); },
  // the animals people keep
  cow: () => { const A = beast({ h: 1.36, len: 1.6, w: 0.31, belly: 0.47, leg: 0.052, foot: 0.055, hoof: DARK, chest: 1.05, waist: 0.98, rump: 0.96, hump: 0.17, humpZ: 0.72, neck: [0.26, 0.17], poll: [1.52, 0.36], face: [0.25, 0.34], head: 0.135, muzzle: 0.6, brow: 0.8, ear: [0.2, 0.05, 1, 0.05], tail: [0.85, 0.024, 0.97, 0.05], tuft: "#2a241f", coat: "#e4dccd", legs: "#d3c8b6", nose: "#3a322d", eye: 0.02, graze: 1.05, under: "#eee8db", ridge: "#c9bca6" });
    A.chain([[0, 1.16, 1.02], [0, 0.98, 0.98], [0, 0.78, 0.72]], [0.075, 0.07, 0.05], { k: 0.09, flat: 0.45, limb: 0, coat: 0, col: "#d8cdbb" });      // the loose fold under its throat
    A.pair([0.05, 0.6, -0.45], [0.05, 0.52, -0.45], 0.1, 0.05, { k: 0.08, coat: 0, col: "#d9b3a2" });
    A.chains([[0.09, 1.66, 1.13], [0.17, 1.78, 1.12], [0.19, 1.93, 1.15], [0.15, 2.04, 1.19]], [0.034, 0.03, 0.022, 0.008], { k: 0.012, limb: 5, coat: 0, col: "#4a4038" }); return A; },
  buffalo: () => { const A = beast({ h: 1.4, len: 1.85, w: 0.4, belly: 0.42, leg: 0.064, foot: 0.068, hoof: DARK, chest: 1.05, rump: 0.95, neck: [0.31, 0.22], poll: [1.36, 0.46], face: [0.26, 0.42], head: 0.165, muzzle: 0.62, brow: 0.82, ear: [0.22, 0.055, 1, -0.1], tail: [0.8, 0.026, 0.97, 0.045], coat: "#34302e", legs: "#2b2725", nose: "#1c1918", eye: 0.021, graze: 0.85, under: "#3b3634", ridge: "#292624" });
    A.chains([[0.12, 1.46, 1.36], [0.32, 1.5, 1.22], [0.46, 1.58, 1.02], [0.44, 1.7, 0.84], [0.34, 1.78, 0.76]], [0.055, 0.05, 0.042, 0.028, 0.01], { k: 0.015, limb: 5, coat: 0, col: "#45403c" }); return A; },
  yak: () => { const A = beast({ h: 1.42, len: 1.75, w: 0.4, belly: 0.4, leg: 0.06, foot: 0.066, hoof: DARK, thick: 1.15, chest: 1.1, rump: 0.96, hump: 0.26, humpZ: 0.62, neck: [0.36, 0.26], poll: [1.32, 0.42], face: [0.3, 0.32], head: 0.17, muzzle: 0.56, ear: [0.15, 0.05, 1, 0], tail: [0.85, 0.075, 0.95, 0.1], tuft: "#2b231d", coat: "#2d2521", legs: "#241d19", snout: "#77695d", nose: "#2a2421", eye: 0.02, graze: 0.75, under: "#1f1916", ridge: "#463a32" });
    for (const z of [-0.62, -0.28, 0.08, 0.44]) A.pair([0.3, 0.72, z], [0.33, 0.36, z - 0.02], 0.14, 0.055, { k: 0.14, flat: 0.6, coat: 0, col: "#1f1916" });      // the long hair hanging down its sides
    A.chains([[0.12, 1.47, 1.28], [0.3, 1.52, 1.26], [0.39, 1.68, 1.3], [0.35, 1.86, 1.34]], [0.046, 0.04, 0.03, 0.01], { k: 0.015, limb: 5, coat: 0, col: "#6b6158" }); return A; },
  goat: () => { const A = beast({ h: 0.7, len: 0.82, w: 0.15, belly: 0.5, leg: 0.028, foot: 0.03, hoof: DARK, chest: 1.05, neck: [0.12, 0.085], poll: [0.95, 0.2], face: [0.1, 0.18], head: 0.076, muzzle: 0.48, ear: [0.14, 0.03, 0.75, -0.45], tail: [0.1, 0.026, -0.6], coat: "#ece5d8", legs: "#d8ccba", eye: 0.012, iris: "#a9822f", graze: 1.05, under: "#f3eee4", ridge: "#cbbba4" });
    A.add([0, 0.82, 0.76], [0, 0.68, 0.76], 0.03, 0.01, { k: 0.02, limb: 5, coat: 0, col: "#cfc2ad" });
    A.chains([[0.03, 1.01, 0.59], [0.05, 1.11, 0.54], [0.08, 1.17, 0.45], [0.11, 1.17, 0.36]], [0.021, 0.018, 0.013, 0.006], { k: 0.01, limb: 5, coat: 0, col: "#5b5046" }); return A; },
  horse: () => { const A = beast({ h: 1.42, len: 1.6, w: 0.25, belly: 0.53, leg: 0.048, foot: 0.055, hoof: DARK, chest: 1.04, rump: 1.06, neck: [0.25, 0.16], poll: [1.86, 0.5], face: [0.32, 0.34], head: 0.135, muzzle: 0.52, ear: [0.13, 0.034, 0.25], tail: [0.95, 0.075, 0.93, 0.08], tuft: "#1d1511", tailCol: "#1d1511", tailCoat: 0, coat: "#6e4126", legs: "#2a1a12", eye: 0.02, nose: "#2a1f1a", graze: 1.35, under: "#7a4c2f", ridge: "#5a331d" });
    A.chain([[0, 1.44, 0.6], [0, 1.72, 0.88], [0, 1.95, 1.18], [0, 1.94, 1.32]], [0.04, 0.075, 0.07, 0.035], { k: 0.03, flat: 0.45, limb: 5, coat: 0, col: "#1d1511" }); return A; },
};

/* ---------- the skin: surface nets over a grid of distances, pulled exactly onto the surface ---------- */
function skin(A, cells) {
  const size = Math.max(...A.p.map((q) => Math.max(q.a[1], q.b[1]))), thin = Math.max(size, 1.3 * A.H) / cells * 0.85; A = Object.assign(Object.create(Animal.prototype), A, { p: A.p.map((q) => (q.eye ? q : { ...q, ra: Math.max(q.ra, thin), rb: Math.max(q.rb, thin) })) });      // nothing thinner than the grid can hold: tails and antlers stay whole
  const lo = [9, 9, 9], hi = [-9, -9, -9]; for (const q of A.p) for (const [c, r] of [[q.a, q.ra], [q.b, q.rb]]) for (let i = 0; i < 3; i++) { const e = r * (i === 0 ? q.flat : 1); lo[i] = Math.min(lo[i], c[i] - e); hi[i] = Math.max(hi[i], c[i] + e); }
  const s = Math.max(hi[1] - lo[1], hi[2] - lo[2]) / cells, pad = s * 2.5, N = [0, 1, 2].map((i) => Math.ceil((hi[i] - lo[i] + pad * 2) / s) + 1), at = (i, j, k) => i + N[0] * (j + N[1] * k), o = lo.map((v) => v - pad);
  const D = new Float32Array(N[0] * N[1] * N[2]); for (let k = 0; k < N[2]; k++) for (let j = 0; j < N[1]; j++) for (let i = 0; i < N[0]; i++) { const d = A.dist(o[0] + i * s, o[1] + j * s, o[2] + k * s); for (let n = Math.max(1, Math.floor(Math.abs(d) * 0.7 / s)); n > 0 && i < N[0]; n--) D[at(n > 1 ? i++ : i, j, k)] = d; }      // far from the skin it can take longer steps
  const id = new Int32Array(D.length).fill(-1), P = [], F = [];
  for (let k = 0; k < N[2] - 1; k++) for (let j = 0; j < N[1] - 1; j++) for (let i = 0; i < N[0] - 1; i++) {
    let n = 0, x = 0, y = 0, z = 0; const v = []; for (let c = 0; c < 8; c++) v.push(D[at(i + (c & 1), j + (c >> 1 & 1), k + (c >> 2))]);
    for (const [a, b] of [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]]) if (v[a] < 0 !== v[b] < 0) { const t = v[a] / (v[a] - v[b]); x += lerp(a & 1, b & 1, t); y += lerp(a >> 1 & 1, b >> 1 & 1, t); z += lerp(a >> 2, b >> 2, t); n++; }
    if (n) { id[at(i, j, k)] = P.length; P.push([o[0] + (i + x / n) * s, o[1] + (j + y / n) * s, o[2] + (k + z / n) * s]); }
  }
  const quad = (a, b, c, d, f) => (f ? F.push([a, b, c], [a, c, d]) : F.push([a, c, b], [a, d, c]));
  for (let k = 1; k < N[2] - 1; k++) for (let j = 1; j < N[1] - 1; j++) for (let i = 1; i < N[0] - 1; i++) { const a = D[at(i, j, k)] < 0;
    if (a !== D[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], a);
    if (a !== D[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], a);
    if (a !== D[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], a); }
  const e = s * 0.2, nrm = (p) => { const g = [0, 1, 2].map((i) => { const a = [...p], b = [...p]; a[i] += e; b[i] -= e; return A.dist(...a) - A.dist(...b); }), l = Math.hypot(...g) || 1; return g.map((v) => v / l); };
  const Nn = P.map((p) => { for (let t = 0; t < 2; t++) { const n = nrm(p), d = clamp(A.dist(...p), -s * 0.6, s * 0.6); for (let i = 0; i < 3; i++) p[i] -= n[i] * d; } return nrm(p); });
  return { P, N: Nn, F, s };
}
/** Colour, and which limb carries each point and how firmly. */
function dress(A, m) {
  const o = A.o, H = A.H, under = hex(o.under), ridge = hex(o.ridge), R = A.rig;
  m.C = []; m.B = [];
  m.P.forEach(([x, y, z], i) => {
    let near = 9, best = null, body = 9, own = {}, c = [0, 0, 0], coat = 0, sum = 0; const list = A.p.map((q) => [q, A.one(q, x, y, z)]); for (const [q, d] of list) if (d < near) { near = d; best = q; }
    for (const [q, d] of list) { const g = q.limb === 7 ? 7 : q.limb; own[g] = Math.min(own[g] ?? 9, d); const w = Math.exp(-(d - near) / (best.eye || q.eye ? 0.002 : best.coat && q.coat ? 0.03 * H : 0.012 * H)); if (w < 0.004) continue; const h = hex(q.col); for (let a = 0; a < 3; a++) c[a] += h[a] * w; coat += q.coat * w; sum += w; }
    c = c.map((v) => v / sum); coat /= sum; const n = m.N[i];
    if (best.coat && best.limb !== 7) { const lowT = best.limb === 0 || best.limb === 5 ? step(-0.25, -0.85, n[1]) : step(0.35, 0.95, best.limb < 5 ? -n[0] * Math.sign(best.a[0]) : 0) * 0.6, top = best.limb === 0 || best.limb === 5 ? step(0.55, 0.95, n[1]) * 0.75 : 0; c = c.map((v, a) => lerp(lerp(v, under[a], lowT * coat), ridge[a], top * coat)); }
    // limb and weight: grows from nothing where the limb leaves the body, so the skin stretches there and never tears
    let limb = best.limb, w = 0; const rest = Math.min(...Object.entries(own).filter(([g]) => +g !== limb).map(([, d]) => d)), free = step(0, 0.1 * H, rest - near);
    if (limb >= 1 && limb <= 4) { const hip = limb < 3 ? R.hipF : R.hipH; w = step(hip, hip - (hip - A.belly) * 1.15, y); w = Math.max(w * free, y < A.belly - 0.06 * H ? 1 : 0); }
    else if (limb === 5) { const d = [0, A.poll[1] - R.neckY, A.poll[2] - R.neckZ], t = ((y - R.neckY) * d[1] + (z - R.neckZ) * d[2]) / (d[1] ** 2 + d[2] ** 2); w = step(0.02, 0.62, t); }
    else if (limb === 6) w = step(0, 0.25 * H, Math.hypot(y - R.tailY, z - R.tailZ) - 0.02 * H) ; else if (limb === 7) w = 1; else if (own[5] !== undefined && z > R.neckZ) { const d = [0, A.poll[1] - R.neckY, A.poll[2] - R.neckZ], t = ((y - R.neckY) * d[1] + (z - R.neckZ) * d[2]) / (d[1] ** 2 + d[2] ** 2); w = step(0.02, 0.62, t); if (w) limb = 5; }
    m.C.push([...c.map(Math.round), Math.round(clamp(coat) * 255)]); m.B.push([best.eye ? 8 + limb : limb, Math.round(w * 255)]);
  });
  return m;
}
const want = process.argv[2], root = path.join(path.dirname(fileURLToPath(import.meta.url)), "../Roam Free Ride/models/wild"), out = [], head = []; let size = 0;
const put = (a) => { const b = Buffer.from(a.buffer, a.byteOffset, a.byteLength), pad = (4 - b.length % 4) % 4, at = size; out.push(b, Buffer.alloc(pad)); size += b.length + pad; return at; };
for (const [name, make] of Object.entries(KINDS)) {
  if (want && want !== name) continue; const A = make(), spec = { name, rig: A.rig, lod: [] }, thin = Math.min(...A.p.filter((q) => q.limb >= 1 && q.limb <= 4).map((q) => q.rb));
  let reach = 0; for (const q of A.p) for (const c of [q.a, q.b]) reach = Math.max(reach, Math.hypot(...c));
  spec.reach = +(reach * 1.15).toFixed(2);
  for (const cells of [78, 40]) {
    const m = dress(A, skin(A, cells)), n = m.P.length, k = 32000 / (reach * 1.2), p = new Int16Array(n * 4), nn = new Int8Array(n * 4), c = new Uint8Array(n * 4), b = new Uint8Array(n * 4);
    m.P.forEach((q, i) => { for (let a = 0; a < 3; a++) { p[i * 4 + a] = Math.round(q[a] * k); nn[i * 4 + a] = Math.round(m.N[i][a] * 127); } c.set(m.C[i], i * 4); b.set([m.B[i][0], m.B[i][1], 0, 0], i * 4); });
    spec.lod.push({ n, i: m.F.length * 3, k: 1 / k, p: put(p), nn: put(nn), c: put(c), b: put(b), f: put(new Uint16Array(m.F.flat())) });
  }
  head.push(spec); console.log(name.padEnd(9), spec.lod.map((l) => l.n + " points, " + l.i / 3 + " faces").join(" | "), "thinnest leg", (thin * 100).toFixed(1), "cm");
}
const json = Buffer.from(JSON.stringify(head)), H4 = Buffer.alloc(8); H4.write("WILD"); H4.writeUInt32LE(json.length, 4);
const raw = Buffer.concat([H4, json, Buffer.alloc((4 - json.length % 4) % 4), ...out]), zip = zlib.deflateSync(raw, { level: 9 });
const to = want ? process.argv[3] : path.join(root, "animals.bin"); fs.writeFileSync(to, zip); console.log(to, (zip.length / 1024).toFixed(0) + " KB");
