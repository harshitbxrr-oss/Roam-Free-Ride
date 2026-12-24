// A steering wheel of its own for each of the game's cars, drawn in code: rim shape, spokes, centre pad, leather, buttons and gear
// paddles, with the car's emblem in the middle. Built facing the driver: x to the right, y up, z towards the driver, the hub at 0,0,0.
// It turns with the front wheels; the paddles are pulled on each gear change and the centre pad sinks when the horn sounds.
// Cars you added yourself keep the wheel in their own file.
import * as THREE from "three";
import { drawBadge } from "./badges.js";

/* rim:    round, flat (flat bottom), square (soft square), dcut (flat top and bottom), yoke (open top)
   spokes: tee, wye, cross, two, split (doubled side bars), drilled (steel with holes), wire (thin rods), blade (wide side wings)
   pad:    round, shield, hex, bar, bowl (small classic horn button) */
const w = (rim, spokes, pad, leather, grip, accent, metal, more = {}) => ({ rim, spokes, pad, leather, grip, accent, metal, r: 0.182, t: 0.0155, ...more });
const WHEELS = {
  Viper:       w("round", "tee", "round", "#17181a", "#17181a", "#2f7d4f", "#b9bec4", { paddles: "slim" }),
  Venom:       w("flat", "wye", "shield", "#141416", "#26262a", "#e5a80a", "#2a2c30", { paddles: "tall", buttons: 4, dial: 1 }),
  Cobra:       w("round", "drilled", "bowl", "#4a2214", "#4a2214", "#c9a25a", "#cfd3d8", { r: 0.192, t: 0.0125 }),
  Python:      w("round", "split", "bar", "#151517", "#151517", "#d2500c", "#8d9298", { r: 0.19, t: 0.0165, buttons: 4 }),
  Mamba:       w("dcut", "blade", "hex", "#0d0e10", "#1d1f23", "#4f8f3a", "#1b1c1f", { paddles: "tall", buttons: 6, leds: 1 }),
  Apex:        w("square", "two", "hex", "#151517", "#a3161c", "#d50000", "#33363b", { r: 0.175, screen: 1, paddles: "slim" }),
  Valkyrie:    w("round", "two", "bar", "#e4dfd5", "#b9b2a4", "#7fb2d9", "#d9dde2", { r: 0.187, buttons: 4 }),
  Phoenix:     w("flat", "tee", "round", "#5b2f1a", "#3a1d10", "#ff7a2a", "#c59a6a", { paddles: "tall", dial: 1, buttons: 2 }),
  Orion:       w("round", "wye", "shield", "#1a1b1e", "#1a1b1e", "#c6cacf", "#c2c7cd", { r: 0.186, buttons: 4, paddles: "slim" }),
  Titan:       w("round", "cross", "bar", "#2a1b12", "#7a4a26", "#c9a25a", "#d8c08a", { r: 0.198, t: 0.0165, wood: 1, buttons: 4 }),
  Maelstrom:   w("dcut", "blade", "round", "#101214", "#0f5a6e", "#3fb3cf", "#b98a3a", { r: 0.17, paddles: "tall", buttons: 8, leds: 1, dial: 2 }),
  Leviathan:   w("flat", "tee", "bar", "#6b3f22", "#6b3f22", "#c9ced6", "#dfe3e8", { r: 0.186, t: 0.0165, paddles: "slim", dial: 1 }),
  Behemoth:    w("flat", "split", "hex", "#121214", "#1d2a29", "#00b8a0", "#24262a", { r: 0.184, paddles: "tall", buttons: 4, dial: 1 }),
  Seabreeze:   w("round", "wire", "bowl", "#efe6cf", "#7fd0c8", "#7fd0c8", "#f1f3f5", { r: 0.204, t: 0.0105, hornRing: 1 }),
  Hammerhead:  w("round", "drilled", "bowl", "#6a3b1d", "#6a3b1d", "#efeee8", "#e3e6ea", { r: 0.198, t: 0.0125, wood: 1, holes: 5 }),
  Thunderjack: w("round", "tee", "bowl", "#111113", "#111113", "#f2b705", "#c8ccd1", { r: 0.194, t: 0.014, holes: 3, deep: 1 }),
  Blackout:    w("round", "two", "bar", "#0c0c0d", "#1c1c1f", "#7b8087", "#1a1b1d", { r: 0.19, t: 0.0165, buttons: 2 }),
  Ronin:       w("flat", "wye", "round", "#131315", "#6d747b", "#d11a1a", "#1e2023", { r: 0.176, t: 0.0165, paddles: "slim", buttons: 2 }),
  Kitsune:     w("round", "cross", "round", "#17131f", "#5a1fb0", "#d7a63a", "#d7a63a", { r: 0.176, deep: 1, holes: 2 }),
  Raiden:      w("dcut", "split", "hex", "#111113", "#d4101c", "#f1f2f3", "#d4101c", { r: 0.166, paddles: "tall", buttons: 8, leds: 1 }),
  Shinobi:     w("flat", "tee", "shield", "#2a2d28", "#c7b492", "#b8925e", "#b8925e", { r: 0.18, paddles: "slim", buttons: 4 }),
  Wyvern:      w("square", "wye", "shield", "#131214", "#7d0a12", "#e04450", "#2b2c30", { r: 0.176, paddles: "slim", screen: 1 }),
  Nimbus:      w("square", "two", "bar", "#c9b99a", "#e9e4d8", "#5fd8ff", "#dfe5ea", { r: 0.178, screen: 1 }),
  Fenrir:      w("flat", "blade", "shield", "#101012", "#d81420", "#d81420", "#3b3e44", { r: 0.176, paddles: "tall", buttons: 6, screen: 1 }),
  Tesseract:   w("yoke", "blade", "hex", "#101114", "#1b1e24", "#ff6a1f", "#24262b", { r: 0.182, screen: 1, buttons: 4, leds: 1 }),
  Levanter:    w("round", "split", "bowl", "#5a2f1c", "#5a2f1c", "#1557c0", "#d4d8dd", { r: 0.18, t: 0.0145, paddles: "tall", dial: 2, exposed: 1 }),
  Hydra:       w("yoke", "blade", "bar", "#101113", "#0b3fd6", "#e8ecef", "#17181a", { r: 0.172, paddles: "tall", buttons: 10, leds: 1, screen: 1, dial: 2 }),
  Quasar:      w("dcut", "blade", "hex", "#0e100f", "#0e5a34", "#c8f01e", "#1f2220", { r: 0.172, screen: 1, buttons: 6, dial: 2, leds: 1 }),
  Nemesis:     w("yoke", "two", "shield", "#111210", "#2a2c14", "#d6e600", "#2a2c2e", { r: 0.176, buttons: 6, paddles: "slim", leds: 1 }),
  Minotaur:    w("flat", "cross", "hex", "#121212", "#231610", "#e8590c", "#4a4d52", { r: 0.178, paddles: "tall", buttons: 4, dial: 1 }),
  Vajra:       w("dcut", "blade", "hex", "#141416", "#2b1f0e", "#d98a1e", "#8a5a1a", { r: 0.172, paddles: "tall", buttons: 8, leds: 1, dial: 2 }),
  Agni:        w("flat", "wye", "shield", "#141112", "#4a0b08", "#c4120a", "#1d1e21", { r: 0.178, paddles: "tall", buttons: 4, dial: 1 }),
  Garuda:      w("round", "tee", "bar", "#2a1512", "#4a2018", "#c9ced6", "#dfe3e8", { r: 0.186, t: 0.0165, paddles: "slim", dial: 1 }),
  Toofan:      w("yoke", "blade", "hex", "#101114", "#0a4fd0", "#e8f000", "#1a1c20", { r: 0.17, paddles: "tall", buttons: 10, leds: 1, screen: 1, dial: 2 }),
  Bijli:       w("yoke", "two", "bar", "#0d1114", "#dfe6ea", "#19c8ff", "#22282d", { r: 0.18, screen: 1, buttons: 4, leds: 1 }),
  Rudra:       w("flat", "cross", "round", "#15130f", "#3a2a18", "#c98a3a", "#b8925e", { r: 0.176, t: 0.0165, paddles: "slim", buttons: 2, dial: 1 }),
  Airavat:     w("round", "split", "bar", "#e6dfd2", "#0b2f8a", "#0b2f8a", "#dfe5ea", { r: 0.19, t: 0.0165, buttons: 4, dial: 1 }),
  Shesha:      w("dcut", "wye", "shield", "#0d0f0d", "#1c2a14", "#7bff3c", "#1a1b1d", { r: 0.172, paddles: "tall", buttons: 6, leds: 1 }),
  Trishul:     w("flat", "blade", "hex", "#111111", "#d4101c", "#f5c400", "#26272b", { r: 0.17, paddles: "tall", buttons: 8, leds: 1, dial: 1 }),
  Tarkash:     w("round", "wye", "round", "#1a1322", "#4a1585", "#b890ff", "#c8ccd4", { r: 0.18, paddles: "slim", buttons: 4 }),
  Zephyrion:   w("square", "two", "bar", "#dfe8ee", "#7fb4d6", "#7fb4d6", "#e6edf2", { r: 0.178, screen: 1, buttons: 2 }),
  Obsidia:     w("dcut", "split", "shield", "#141416", "#2a1610", "#ff4a12", "#2a2c31", { r: 0.172, paddles: "tall", buttons: 6, leds: 1, dial: 2 }),
  Novastrike:  w("yoke", "blade", "bar", "#111113", "#ff6a13", "#ff6a13", "#17181a", { r: 0.168, paddles: "tall", buttons: 10, leds: 1, screen: 1, dial: 2 }),
  Ghostwing:   w("round", "cross", "shield", "#efe9df", "#c9c2b4", "#5a6068", "#c9ced6", { r: 0.18, paddles: "slim", buttons: 4 }),
  Skyrazor:    w("flat", "split", "hex", "#101414", "#063a38", "#00c8bf", "#1f2324", { r: 0.176, paddles: "tall", buttons: 4, dial: 1 }),
  Nightfall:   w("square", "blade", "shield", "#101318", "#1c2740", "#5b78c8", "#23262c", { r: 0.176, paddles: "tall", buttons: 4, screen: 1 }),
  Ravager:     w("dcut", "drilled", "round", "#121212", "#d8330a", "#f4c400", "#3a3d42", { r: 0.17, paddles: "tall", buttons: 6, leds: 1 }),
  Halcyon:     w("round", "wire", "round", "#f0e6d4", "#7a5636", "#b9a27c", "#e6d9ba", { r: 0.192, t: 0.0135, wood: 1 }),
  Stormglass:  w("square", "blade", "hex", "#101513", "#3b6d57", "#c8f01e", "#2a322e", { r: 0.178, screen: 1, buttons: 6, leds: 1 }),
  Ironclad:    w("flat", "tee", "hex", "#141414", "#4b5157", "#c8101c", "#5a6067", { r: 0.186, t: 0.0165, paddles: "tall", buttons: 4, dial: 2 }),
};
export const hasWheel = (name) => name in WHEELS;

/** Leather grain: fine pits, drawn once per wheel. */
function grain() {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d");
  g.fillStyle = "#909090"; g.fillRect(0, 0, 128, 128);
  let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 1500; i++) { const v = 90 + r() * 110 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.ellipse(r() * 128, r() * 128, 1 + r() * 2.2, 0.8 + r() * 1.4, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(26, 3); return t;
}
function woodGrain() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 64; const g = c.getContext("2d");
  g.fillStyle = "#8a4d23"; g.fillRect(0, 0, 512, 64);
  for (let i = 0; i < 60; i++) { g.strokeStyle = i % 3 ? "rgba(60,26,8,.35)" : "rgba(196,128,70,.4)"; g.lineWidth = 0.6 + (i % 4) * 0.5; g.beginPath(); for (let x = 0; x <= 512; x += 16) g.lineTo(x, i * 1.1 + Math.sin(x * 0.0123 * (1 + i % 5) + i) * 2.4); g.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1); return t;
}

/** Where the rim runs, at angle a (0 = right, 90° = top). */
function rimPoint(d, a) {
  const c = Math.cos(a), s = Math.sin(a), R = d.r;
  if (d.rim === "square") { const k = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2); return [c * k * R * 1.02, s * k * R * 0.86]; }
  let y = s * R; const soft = (v, at) => { const a = -v, b = at + (a - at) * 0.12, k = R * 0.2, h = Math.max(k - Math.abs(a - b), 0) / k; return a < 0 ? v : -(Math.min(a, b) - h * h * k / 4); };      // flat, with a rounded corner into it
  if (d.rim === "flat" || d.rim === "dcut" || d.rim === "yoke") y = soft(y, R * 0.72);
  if (d.rim === "dcut") y = -soft(-y, R * 0.76);
  return [c * R * (d.rim === "dcut" ? 1.03 : 1), y];
}
class RimCurve extends THREE.Curve {
  constructor(d, a0, a1) { super(); this.d = d; this.a0 = a0; this.a1 = a1; }
  getPoint(t, out = new THREE.Vector3()) { const [x, y] = rimPoint(this.d, this.a0 + (this.a1 - this.a0) * t); return out.set(x, y, 0); }
}
const poly = (pts) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const plate = (shape, depth, bevel = 0.0022) => new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 3, curveSegments: 20 });
function padShape(kind, k = 1) {
  const s = new THREE.Shape(), q = (list) => { list.forEach((p, i) => { const n = list[(i + 1) % list.length], m = [(p[0] + n[0]) / 2 * k, (p[1] + n[1]) / 2 * k]; if (!i) { const l = list[list.length - 1]; s.moveTo((l[0] + p[0]) / 2 * k, (l[1] + p[1]) / 2 * k); } s.bezierCurveTo(...[0.72, 0.72].flatMap((e, j) => { const o = j ? n : p, f = j ? list[i] : list[(i + list.length - 1) % list.length]; const a = [(f[0] + p[0]) / 2 * k, (f[1] + p[1]) / 2 * k]; return j ? [p[0] * k * e + m[0] * (1 - e), p[1] * k * e + m[1] * (1 - e)] : [p[0] * k * e + a[0] * (1 - e), p[1] * k * e + a[1] * (1 - e)]; }), ...m); }); return s; };
  if (kind === "shield") return q([[-0.062, 0.036], [0.062, 0.036], [0.05, -0.022], [0, -0.066], [-0.05, -0.022]]);
  if (kind === "hex") return q([[-0.042, 0.042], [0.042, 0.042], [0.066, 0], [0.042, -0.044], [-0.042, -0.044], [-0.066, 0]]);
  if (kind === "bar") return q([[-0.074, 0.036], [0.074, 0.036], [0.068, -0.036], [-0.068, -0.036]]);
  s.absarc(0, 0, (kind === "bowl" ? 0.031 : 0.05) * k, 0, Math.PI * 2); return s;
}

/** Builds the wheel for the named car. userData: paddles [left, right], pad. */
export function buildWheel(name) {
  const d = WHEELS[name], W = new THREE.Group(); W.name = "Wheel_of_" + name.replace(/\s/g, "");
  const M = (o) => new THREE.MeshStandardMaterial(o), bump = grain();
  const leather = M({ color: d.leather, roughness: 0.62, bumpMap: bump, bumpScale: 0.6 }), grip = M({ color: d.grip, roughness: 0.78, bumpMap: bump, bumpScale: 0.9 });
  const metal = M({ color: d.metal, roughness: 0.28, metalness: 0.95 }), accent = M({ color: d.accent, roughness: 0.4, metalness: 0.2 }), black = M({ color: "#0b0b0d", roughness: 0.35, metalness: 0.2 });
  const rimMat = d.wood ? new THREE.MeshPhysicalMaterial({ map: woodGrain(), roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.08 }) : leather;
  const add = (geo, mat, x = 0, y = 0, z = 0, to = W) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); to.add(m); return m; };
  const deg = Math.PI / 180, T = d.t, back = d.deep ? -0.062 : -0.034;             // the hub sits this far behind the rim

  // rim: leather all round, thumb grips at the sides, stitching on the inside edge and a mark at the top
  const open = d.rim === "yoke", from = open ? 128 : 90, to = open ? 412 : 450;
  const tube = (a, b, r, mat, seg = Math.ceil(Math.abs(b - a) / 3)) => add(new THREE.TubeGeometry(new RimCurve(d, a * deg, b * deg), seg, r, 16, false), mat);
  tube(from, to, T, rimMat);
  if (!d.wood && T > 0.013) for (const [a, b] of [[-32, 38], [142, 212]]) { const g = tube(a, b, T * 1.13, grip); g.position.z = 0.0006; }
  if (open) for (const a of [from, to]) { const [x, y] = rimPoint(d, a * deg); add(new THREE.SphereGeometry(T, 16, 12), accent, x, y); }
  else if (!d.wood) tube(85.5, 94.5, T * 1.05, accent, 6);
  {
    const inner = { ...d, r: d.r - T * 0.99 }, c = new RimCurve(inner, from * deg, to * deg), n = open ? 90 : 120;      // the seam: small stitches
    const st = new THREE.InstancedMesh(new THREE.CapsuleGeometry(0.0007, 0.0035, 2, 6), accent, n), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    if (!d.wood) { for (let i = 0; i < n; i++) { const p = c.getPoint((i + 0.5) / n), t = c.getTangent((i + 0.5) / n); q.setFromEuler(e.set(0, 0, Math.atan2(t.y, t.x) - 0.9)); m4.compose(p.setZ(0.002), q, new THREE.Vector3(1, 1, 1)); st.setMatrixAt(i, m4); } W.add(st); }
  }

  // spokes: each reaches from under the pad right into the rim, so nothing hangs loose
  const spokeMat = d.spokes === "blade" || (!d.wood && d.pad !== "bowl" && !d.exposed && d.spokes === "two") ? black : metal, z0 = back;
  const spoke = (a, w0, w1, mat = spokeMat, holes = 0, shift = 0) => {
    const [ex, ey] = rimPoint(d, a * deg), len = Math.hypot(ex, ey), s = poly([[0, -w0 / 2], [len * 0.55, -(w0 + w1) / 4 * 0.86], [len, -w1 / 2], [len, w1 / 2], [len * 0.55, (w0 + w1) / 4 * 0.86], [0, w0 / 2]]);
    for (let i = 0; i < holes; i++) { const h = new THREE.Path(), t = 0.36 + i * (0.5 / holes); h.absarc(len * t, 0, w0 * (0.27 - i * 0.02), 0, Math.PI * 2, true); s.holes.push(h); }
    const g = plate(s, 0.0035), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const t = Math.min(1, Math.max(0, p.getX(i) / len)), e = t * t * (3 - 2 * t); p.setZ(i, p.getZ(i) + z0 + (-0.002 - z0) * e); }   // rises from the hub to the rim
    g.computeVertexNormals();
    const m = add(g, mat); m.rotation.z = Math.atan2(ey, ex); m.translateY(shift); return m;
  };
  const S = d.spokes, H = d.holes || 0;
  if (S === "tee") { for (const a of [0, 180]) spoke(a, 0.034, 0.026, undefined, H); spoke(270, 0.036, 0.026, undefined, H); }
  if (S === "wye") { for (const a of [14, 166]) spoke(a, 0.036, 0.026, undefined, H); spoke(270, 0.05, 0.034, undefined, H); }
  if (S === "cross") for (const a of [24, 156, 218, 322]) spoke(a, 0.03, 0.022, undefined, H);
  if (S === "two") for (const a of [-6, 186]) spoke(a, 0.05, 0.036);
  if (S === "split") { for (const a of [0, 180]) for (const o of [-0.013, 0.013]) spoke(a, 0.011, 0.01, metal, 0, o); for (const o of [-0.013, 0.013]) spoke(270, 0.011, 0.01, metal, 0, o); }
  if (S === "drilled") { for (const a of [0, 180, 270]) spoke(a, 0.03, 0.022, metal, H || 4); }
  if (S === "blade") { for (const a of [0, 180]) spoke(a, 0.074, 0.05); if (d.rim !== "yoke") for (const a of [250, 290]) spoke(a, 0.02, 0.018, metal); }
  if (S === "wire") for (const a of [0, 180, 270]) for (const o of [-0.011, 0, 0.011]) {
    const [ex, ey] = rimPoint(d, a * deg), n = [-Math.sin(a * deg) * o, Math.cos(a * deg) * o];
    const c = new THREE.CatmullRomCurve3([new THREE.Vector3(n[0], n[1], z0 + 0.004), new THREE.Vector3(ex * 0.6 + n[0], ey * 0.6 + n[1], z0 * 0.45), new THREE.Vector3(ex + n[0], ey + n[1], -0.001)]);
    add(new THREE.TubeGeometry(c, 16, 0.0021, 8), metal);
  }
  if (d.hornRing) add(new THREE.TorusGeometry(0.092, 0.003, 10, 64), metal, 0, 0, z0 * 0.5);

  // hub, column, centre pad and emblem
  const hub = new THREE.CylinderGeometry(d.pad === "bowl" ? 0.04 : 0.046, 0.034, 0.03, 40).rotateX(Math.PI / 2); add(hub, black, 0, 0, z0 - 0.012);
  add(new THREE.CylinderGeometry(0.024, 0.03, 0.12, 28).rotateX(Math.PI / 2), black, 0, 0, z0 - 0.08);
  const pad = new THREE.Group(); W.add(pad);
  if (d.pad === "bowl") {
    add(new THREE.TorusGeometry(0.036, 0.0042, 12, 48), metal, 0, 0, z0 + 0.008, pad);
    for (let i = 0; i < 6; i++) add(new THREE.CylinderGeometry(0.0028, 0.0028, 0.004, 6).rotateX(Math.PI / 2), metal, Math.cos(i * 60 * deg) * 0.0445, Math.sin(i * 60 * deg) * 0.0445, z0 + 0.006);
    add(plate(padShape("bowl"), 0.008, 0.003), black, 0, 0, z0 + 0.002, pad);
  } else {
    add(plate(padShape(d.pad, 1.05), 0.006, 0.002), metal, 0, 0, z0 - 0.001, pad);
    add(plate(padShape(d.pad), 0.014, 0.006), d.pad === "round" ? leather : M({ color: d.leather, roughness: 0.55, bumpMap: bump, bumpScale: 0.4 }), 0, 0, z0 + 0.003, pad);
  }
  const badge = new THREE.CanvasTexture(drawBadge(name, 256)); badge.colorSpace = THREE.SRGBColorSpace; badge.anisotropy = 8;
  const front = z0 + (d.pad === "bowl" ? 0.0135 : 0.0235), size = d.pad === "bowl" ? 0.05 : 0.042, high = d.screen ? -0.014 : 0;
  add(new THREE.PlaneGeometry(size, size), M({ map: badge, transparent: true, roughness: 0.35, metalness: 0.3, polygonOffset: true, polygonOffsetFactor: -2 }), 0, high, front, pad);

  // controls: only what this kind of car would have
  const side = (i) => (i % 2 ? 1 : -1), bz = z0 * 0.42 + 0.004, colours = ["#d9292f", "#2f9e4a", "#e2b01d", "#2f6fd6", "#e8eaec", d.accent];
  for (let i = 0; i < (d.buttons || 0); i++) {
    const row = i >> 1, x = side(i) * (d.r * 0.54 + (row % 2) * 0.021), y = 0.014 - Math.floor(row / 2) * 0.02;
    if (i < 2 && d.spokes !== "blade") { const L = d.r * 0.54 + (d.buttons > 2 ? 0.034 : 0.013), a = [[0, -0.013], [L * 0.6, -0.004], [L, 0.002], [L, 0.026], [L * 0.6, 0.027], [0, 0.02]]; add(plate(poly(x > 0 ? a : a.map(([u, v]) => [-u, v]).reverse()), 0.004, 0.0015), black, 0, 0, bz - 0.007); }      // the arm that carries them, out from the hub
    const race = d.buttons >= 6; add(new THREE.CylinderGeometry(0.0056, 0.0064, 0.007, 18).rotateX(Math.PI / 2), race ? M({ color: colours[i % 6], roughness: 0.45 }) : metal, x, y, bz + 0.004);
    add(new THREE.CylinderGeometry(0.0082, 0.0088, 0.006, 18).rotateX(Math.PI / 2), black, x, y, bz);
  }
  for (let i = 0; i < (d.dial || 0); i++) {
    const wide = d.spokes === "blade" && d.rim !== "yoke", x = d.dial === 1 ? 0.036 : side(i) * (wide ? 0.066 : 0.034), y = wide ? -0.058 : -d.r * 0.44, k = add(new THREE.CylinderGeometry(0.0105, 0.012, 0.012, 14).rotateX(Math.PI / 2), accent, x, y, z0 + 0.012);
    add(new THREE.BoxGeometry(0.0026, 0.016, 0.003), black, 0, 0.002, 0.0068, k); add(new THREE.CylinderGeometry(0.015, 0.016, 0.01, 22).rotateX(Math.PI / 2), black, x, y, z0 + 0.003);
    const s = plate(poly([[-0.007, 0], [0.007, 0], [0.007, Math.hypot(x, y)], [-0.007, Math.hypot(x, y)]]), 0.003, 0.001), m = add(s, black, x, y, z0 - 0.004); m.rotation.z = Math.atan2(x, Math.abs(y));    // its bracket, down from the hub
  }
  if (d.screen) {
    const cv = document.createElement("canvas"); cv.width = 256; cv.height = 96; const g = cv.getContext("2d");
    g.fillStyle = "#04070a"; g.fillRect(0, 0, 256, 96); g.strokeStyle = d.accent; g.lineWidth = 3; g.strokeRect(4, 4, 248, 88); g.fillStyle = d.accent; for (let i = 0; i < 12; i++) g.fillRect(16 + i * 19, 14, 14, 10 + i * 1.5);
    g.fillStyle = "#e9f1f7"; g.font = "700 30px system-ui, sans-serif"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(name.toUpperCase(), 128, 64);
    const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
    add(new THREE.PlaneGeometry(0.056, 0.021), new THREE.MeshBasicMaterial({ map: t, polygonOffset: true, polygonOffsetFactor: -2 }), 0, 0.0205, front, pad);
  }
  if (d.leds) for (let i = 0; i < 9; i++) {
    const c = i < 3 ? "#28d35a" : i < 6 ? "#ffb020" : "#ff2d2d", x = (i - 4) * 0.0098;
    add(new THREE.CylinderGeometry(0.003, 0.003, 0.003, 12).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: c }), x, 0.0565, z0 + 0.0115);
    if (!i) add(plate(poly([[-0.047, 0.03], [0.047, 0.03], [0.049, 0.063], [-0.049, 0.063]]), 0.008, 0.002), black, 0, 0, z0);
  }
  // gear paddles behind the spokes, each on its own hinge by the hub
  const paddles = [];
  if (d.paddles) for (const s of [-1, 1]) {
    const tall = d.paddles === "tall", p = new THREE.Group(); p.position.set(s * 0.04, 0, z0 - 0.012); W.add(p);
    const L = d.r * 0.62, shape = tall ? [[0, -0.01], [L * 0.55, -0.02], [L * 0.86, -0.052], [L, -0.046], [L * 1.02, 0.05], [L * 0.86, 0.072], [L * 0.55, 0.026], [0, 0.012]] : [[0, -0.009], [L * 0.6, -0.016], [L * 0.94, -0.022], [L, 0.026], [L * 0.62, 0.03], [0, 0.012]];
    add(plate(poly(s > 0 ? shape : shape.map(([x, y]) => [-x, y]).reverse()), 0.003, 0.0012), metal, 0, 0, 0, p); paddles.push(p);
  }
  W.traverse((o) => { if (o.isMesh) o.castShadow = false; });
  W.userData = { paddles, pad, pull: [0, 0] };
  return W;
}

/** Puts the car's own wheel on its steering column, in place of the shared one. sw is what rigSteeringWheel returned. */
export function fitWheel(sw, name) {
  if (!sw || !hasWheel(name)) return null;
  for (const o of [...sw.pivot.children]) o.removeFromParent();
  const W = buildWheel(name), n = new THREE.Vector3(0, 0, 1).applyQuaternion(sw.pivot.quaternion), x = new THREE.Vector3(0, 1, 0).cross(n).normalize(), y = new THREE.Vector3().crossVectors(n, x);
  W.quaternion.copy(sw.pivot.quaternion).invert().multiply(new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n)));      // upright, facing the driver
  W.scale.setScalar(1 / sw.pivot.getWorldScale(new THREE.Vector3()).x);      // real size, whatever scale the model was saved in
  if (["Apex", "Nimbus", "Wyvern", "Nemesis", "Bijli", "Stormglass", "Obsidia"].includes(name)) W.position.z = 0.05 * W.scale.x;      // this body's column cover is long: seat the wheel in front of it
  if (WHEELS[name].deep) W.position.z = 0.03 * W.scale.x;      // a deep dish: its hub must still clear the column
  sw.pivot.add(W);
  return W;
}

/** Every frame: a paddle is pulled on each gear change (right up, left down) and springs back; the pad sinks while the horn sounds. */
export function moveWheel(W, gear, horn, dt) {
  const u = W.userData;
  if (u.gear !== undefined && gear !== u.gear) u.pull[gear > u.gear ? 1 : 0] = 1;
  u.gear = gear;
  u.paddles.forEach((p, i) => { u.pull[i] = Math.max(0, u.pull[i] - dt * 4.5); p.rotation.y = (i ? -1 : 1) * 0.16 * Math.sin(Math.PI * Math.min(1, u.pull[i])); });
  u.pad.position.z += ((horn ? -0.004 : 0) - u.pad.position.z) * Math.min(1, dt * 20);
}
