// Every built car's own dashboard: what stands round the instruments, the middle of the dash, the air vents, the band across it
// and the colour of its leather. Only for the cars built for this game; the cars you added yourself stay exactly as their files say.
import * as THREE from "three";
import { ROUND, LOOKS, roundDial } from "./dials.js";

const MID = { round: ["trio", "clock", "map", "trip"], lit: ["map", "force", "trip", "pulse"] }, VENTS = ["turbine", "slats", "square", "none", "twinring"], BAND = ["metal", "colour", "lines", "wood", "carbon", "glow"];
const LEATHER = ["#17181b", "#3a1210", "#1a2440", "#4a3320", "#232a22", "#d8cfbd", "#2b2e33", "#5a2c16", "#0f2c33", "#33203f", "#6b6e73"];
const order = Object.keys(LOOKS);
/** What this car has, worked out from its place in the list so that no two share the same dash. */
export function cabinFor(spec, look) {
  let i = order.indexOf(spec.id); if (i < 0) { i = 7; for (const c of spec.name) i = (i * 31 + c.charCodeAt(0)) % 997; }
  const r = ROUND.has(look.kind), light = LEATHER[(i * 7 + 3) % LEATHER.length];
  return { mid: (r ? MID.round : MID.lit)[(i + (i >> 2)) % 4], vents: VENTS[(i * 3 + 1) % 5], band: BAND[(i * 5 + 2) % 6], leather: light, look };
}
const made = new Map(), once = (k, f) => made.get(k) || (made.set(k, f()), made.get(k));
const std = (key, color, roughness, metalness, emissive) => once("m" + key + color, () => new THREE.MeshStandardMaterial({ color, roughness, metalness, side: THREE.DoubleSide, ...(emissive ? { emissive, emissiveIntensity: 1.6 } : {}) }));
const white = () => once("white", () => { const t = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t; });
/** A ring standing out towards the driver, lying in the plane z = 0. */
const ring = (r, deep, wall = 0.004, n = 40) => once(["r", r.toFixed(3), deep, wall].join(), () => new THREE.LatheGeometry([[r - wall, 0], [r - wall, deep * 0.92], [r - wall * 0.5, deep], [r, deep * 0.92], [r + wall * 0.6, 0]].map(([x, y]) => new THREE.Vector2(x, y)), n).rotateX(Math.PI / 2));
/** A frame with rounded corners round an opening w x h. */
function frame(w, h, wall, deep, round, top = 0) {
  return once(["f", w.toFixed(3), h.toFixed(3), wall, deep, round, top].join(), () => {
    const box = (P, a, b, r, up) => { P.moveTo(-a + r, -b); P.lineTo(a - r, -b); P.quadraticCurveTo(a, -b, a, -b + r); P.lineTo(a, b - r); P.quadraticCurveTo(a, b, a - r, b); if (up) P.quadraticCurveTo(0, b + up * 2, -a + r, b); else P.lineTo(-a + r, b); P.quadraticCurveTo(-a, b, -a, b - r); P.lineTo(-a, -b + r); P.quadraticCurveTo(-a, -b, -a + r, -b); };
    const s = new THREE.Shape(), o = new THREE.Path(); box(s, w / 2 + wall, h / 2 + wall, round + wall, top); box(o, w / 2, h / 2, round, 0); s.holes.push(o);
    return new THREE.ExtrudeGeometry(s, { depth: deep, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 10 });
  });
}
/* where the round dials stand on the 768 x 280 picture: x, y, radius */
const COWL = { twin: [[212, 142, 128], [556, 142, 128]], classic: [[206, 142, 124], [562, 142, 124], [384, 74, 48], [384, 196, 48]], five: [[384, 142, 132], [214, 146, 104], [554, 146, 104], [82, 160, 76], [686, 160, 76]], centre: [[384, 142, 134], [168, 156, 104], [600, 156, 104]], sport: [[384, 142, 134]] };

/** Puts the car's own dashboard in. cluster comes from buildCluster; model holds the car's surfaces. */
export function dressCabin(cluster, model, body, spec, look, wheelX) {
  if (!cluster || spec.own) return;
  const c = cabinFor(spec, look), m = cluster.mesh, rim = std("rim", look.rim, 0.24, 0.9), dark = std("dark", "#101113", 0.55, 0.1), hand = std("hand", look.hand === "#ffffff" ? look.rim : look.hand, 0.3, 0.4);
  body.updateMatrixWorld(true);
  const w = m.scale.x * m.geometry.parameters.width, h = m.scale.y * m.geometry.parameters.height, g = new THREE.Group(); g.position.copy(m.position); g.quaternion.copy(m.quaternion); g.name = "Dash_own"; m.parent.add(g);
  const put = (geo, mat, x = 0, y = 0, z = 0, to = g) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.userData.dash = true; to.add(o); return o; };
  const px = w / 768, py = h / 280;
  // round the instruments
  if (COWL[look.kind]) for (const [i, [x, y, r]] of COWL[look.kind].entries()) { const s = Math.min(px, py), big = r > 100, o = put(ring(r * s * 1.02, big ? 0.026 : 0.010, big ? 0.004 : 0.0025), i === 0 || look.kind === "twin" ? rim : dark, (x - 384) * px, (140 - y) * py, 0.001); if (look.kind === "sport") o.material = hand; }
  if (look.kind === "arc") put(frame(w, h, 0.007, 0.014, 0.012, 0.016), dark);
  else if (look.kind === "race") { put(frame(w, h, 0.010, 0.010, 0.003), dark); for (const x of [-1, 1]) for (const y of [-1, 1]) put(once("bolt", () => new THREE.CylinderGeometry(0.0034, 0.0034, 0.004, 6).rotateX(Math.PI / 2)), rim, x * (w / 2 + 0.005), y * (h / 2 + 0.005), 0.012); }
  else if (look.kind === "split") { put(frame(w, h, 0.005, 0.008, 0.004), dark); for (const x of [-1, 1]) { const o = put(once("wing" + h.toFixed(3), () => new THREE.BoxGeometry(0.006, h * 1.25, 0.034)), hand, x * (w / 2 + 0.010), 0, 0.012); o.rotation.z = -x * 0.16; } }
  else if (look.kind === "ring") { put(frame(w, h, 0.003, 0.006, h * 0.46), rim); }
  else if (look.kind === "tape") { put(frame(w, h, 0.004, 0.006, 0.006), rim); put(once("brow" + w.toFixed(3), () => new THREE.BoxGeometry(w * 1.10, 0.006, 0.046)), dark, 0, h / 2 + 0.010, 0.020); }
  else if (look.kind === "classic") put(frame(w, h, 0.006, 0.006, 0.02), std("woodframe", "#4a2814", 0.35, 0));
  // the middle of the dash
  const mid = cluster.centre;
  if (mid) {
    mid.kind = c.mid; mid.look = look;
    const q = mid.mesh, W = q.scale.x, H = q.scale.y, t = new THREE.Group(); t.position.copy(q.position); t.quaternion.copy(q.quaternion); q.parent.add(t);
    if (c.mid === "trio") for (const [x, y, r] of trioAt(W / H)) put(ring(r * H, 0.012, 0.003), rim, x * H, y * H, 0.001, t);
    else if (c.mid === "clock") put(ring(Math.min(W, H) * 0.47, 0.020, 0.005), rim, 0, 0, 0.001, t);
    else if (c.mid === "force") put(frame(W, H, 0.006, 0.010, 0.004), hand, 0, 0, 0, t);
    else if (c.mid === "pulse") put(frame(W, H, 0.003, 0.006, 0.020), rim, 0, 0, 0, t);
    else put(frame(W, H, 0.005, 0.008, 0.008), c.mid === "trip" ? dark : rim, 0, 0, 0, t);
  }
  band(c, look, model, body, m, mid, wheelX, { rim, dark, hand });
  // its own leather
  model.traverse((o) => { if (o.isMesh) for (const a of [].concat(o.material)) if (a.name === "Trim" && !a.userData.dyed) { a.userData.dyed = true; a.map = white(); a.color.set(c.leather); a.needsUpdate = true; } });
}
const trioAt = (r) => (r > 1.6 ? [[-0.62, 0, 0.30], [0, 0, 0.30], [0.62, 0, 0.30]].map(([x, y, q]) => [x * Math.min(1, r / 2), y, q]) : r > 0.8 ? [[-0.25 * r, 0.24, 0.225], [0.25 * r, 0.24, 0.225], [0, -0.24, 0.225]] : [[0, 0.33, 0.15], [0, 0, 0.15], [0, -0.33, 0.15]]);

/** The band across the dash with the vents in it: it follows the dash's own surface, found by looking at it from the seats. */
function band(c, look, model, body, m, mid, wheelX, mats) {
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), M = new THREE.Matrix4(), tris = [], a = new THREE.Vector3(), out = new THREE.Vector3(0, 0, 1).applyQuaternion(m.quaternion).setY(0).normalize(), s = Math.sign(out.z) || 1;
  const at = body.worldToLocal(m.getWorldPosition(new THREE.Vector3())), y0 = at.y - 0.115, z0 = at.z;
  model.traverse((o) => {
    if (!o.isMesh || !o.geometry.index && !o.geometry.attributes.position) return;
    if (/Steering|Wheel|Door/i.test(o.name) || o.userData.dash) return;
    const many = Array.isArray(o.material), P = o.geometry.attributes.position, I = o.geometry.index, n = I ? I.count : P.count; if (!many && !/Skin|Trim|Piano|Plastic|Wood|Gap|Carbon|Accent|Interior/.test(o.material.name)) return;
    M.multiplyMatrices(inv, o.matrixWorld); const e = M.elements, v = new Float32Array(P.count * 3);
    for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i).applyMatrix4(M); v[i * 3] = a.x; v[i * 3 + 1] = a.y; v[i * 3 + 2] = a.z; }
    for (let i = 0; i < n; i += 3) {
      const p = [0, 1, 2].map((k) => (I ? I.getX(i + k) : i + k) * 3), ys = p.map((q) => v[q + 1]), zs = p.map((q) => v[q + 2]);
      if (Math.max(...ys) < y0 - 0.05 || Math.min(...ys) > y0 + 0.05 || Math.min(...zs) > z0 + 0.45 || Math.max(...zs) < z0 - 0.45) continue;
      tris.push(p.map((q) => [v[q], v[q + 1], v[q + 2]]));
    }
  });
  const seen = (x, y) => {      // straight ahead from the seats: the nearest surface
    let best = null; const from = z0 + s * 0.16;
    for (const [A, B, C] of tris) {
      const d = (B[1] - C[1]) * (A[0] - C[0]) + (C[0] - B[0]) * (A[1] - C[1]); if (Math.abs(d) < 1e-9) continue;
      const u = ((B[1] - C[1]) * (x - C[0]) + (C[0] - B[0]) * (y - C[1])) / d, w = ((C[1] - A[1]) * (x - C[0]) + (A[0] - C[0]) * (y - C[1])) / d; if (u < 0 || w < 0 || u + w > 1) continue;
      const z = u * A[2] + w * B[2] + (1 - u - w) * C[2]; if (s * (from - z) < 0) continue; if (best === null || s * (z - best) > 0) best = z;
    } return best;
  };
  const N = 25, half = 0.60, hh = 0.017, line = [];
  for (let i = 0; i < N; i++) { const x = -half + 2 * half * i / (N - 1), z = [-hh, 0, hh].map((d) => seen(x, y0 + d)); if (z.every((q) => q !== null)) line.push([x, s * Math.max(...z.map((q) => s * q))]); }
  if (line.length < 14) return;
  const zs = line.map((q) => q[1]).sort((p, q) => p - q), usual = zs[zs.length >> 1], ok = line.filter((q) => Math.abs(q[1] - usual) < 0.09); if (ok.length < 12) return;
  // one easy curve through the points, never behind the dash
  const fit = (x) => { let t = 0, w = 0; for (const [X, z] of ok) { const k = Math.exp(-(((x - X) / 0.11) ** 2)); t += k * z; w += k; } return t / w; };
  let lift = 0; for (const [X, z] of ok) lift = Math.max(lift, s * (z - fit(X))); lift = Math.min(lift, 0.02) + 0.003;
  const g = new THREE.Group(); g.name = "Dash_band"; body.add(g); const x0 = ok[0][0], x1 = ok[ok.length - 1][0];
  const strip = (dy, hy, out_, mat) => {
    const K = 48, pos = [], idx = [], R = [[-1, -0.012], [-0.86, 0.6], [0, 1], [0.86, 0.6], [1, -0.012]];
    for (let i = 0; i <= K; i++) { const x = x0 + (x1 - x0) * i / K, z = fit(x) + s * lift, e = Math.min(1, Math.sin(Math.PI * i / K) * 6 + 0.25); for (const [q, d] of R) pos.push(x, y0 + dy + q * hy * e, z + s * out_ * d); }
    for (let i = 0; i < K; i++) for (let j = 0; j < R.length - 1; j++) { const p = i * R.length + j; idx.push(p, p + 1, p + R.length, p + 1, p + R.length + 1, p + R.length); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); geo.setIndex(idx); geo.computeVertexNormals(); const o = new THREE.Mesh(geo, mat); o.userData.dash = true; g.add(o);
  };
  const lit = look.hand === "#ffffff" ? "#cfe6ff" : look.hand;
  if (c.band === "metal") strip(0, 0.013, 0.004, mats.rim); else if (c.band === "colour") strip(0, 0.016, 0.004, mats.hand); else if (c.band === "wood") strip(0, 0.018, 0.004, std("wood", "#5b3218", 0.28, 0)); else if (c.band === "carbon") { strip(0, 0.017, 0.003, std("fibre", "#1b1d20", 0.3, 0.5)); strip(0.017, 0.0016, 0.004, mats.hand); }
  else if (c.band === "lines") for (const d of [-0.011, 0, 0.011]) strip(d, 0.0022, 0.004, mats.rim); else { strip(0, 0.013, 0.003, mats.dark); strip(0, 0.0018, 0.005, std("glow", "#0a0a0a", 0.4, 0, lit)); }
  if (c.vents === "none") return;
  const spots = [0.46, -0.46, -0.13].map((x) => (wheelX < 0 ? -x : x)).filter((x) => x > x0 + 0.05 && x < x1 - 0.05);
  for (const x of spots) {
    const v = new THREE.Group(); v.position.set(x, y0, fit(x) + s * (lift + 0.004)); if (s < 0) v.rotation.y = Math.PI; g.add(v); const put = (geo, mat, px = 0, py = 0, pz = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(px, py, pz); o.userData.dash = true; v.add(o); return o; };
    const disc = (r) => once("d" + r, () => new THREE.CircleGeometry(r, 32)), black = std("hole", "#040405", 0.8, 0);
    if (c.vents === "turbine" || c.vents === "twinring") for (const q of c.vents === "turbine" ? [0] : [-0.028, 0.028]) {
      const r = c.vents === "turbine" ? 0.032 : 0.024; put(ring(r, 0.010, 0.004), mats.rim, q); put(disc(r - 0.002), black, q, 0, 0.001);
      for (let k = 0; k < 3; k++) put(once("bar" + r, () => new THREE.BoxGeometry(r * 1.85, 0.0024, 0.004)), k === 0 ? mats.hand : mats.dark, q, 0, 0.005).rotation.z = k * Math.PI / 3 + 0.3;
      put(once("cap" + r, () => new THREE.CylinderGeometry(r * 0.2, r * 0.24, 0.006, 20).rotateX(Math.PI / 2)), mats.rim, q, 0, 0.007);
    } else { const W = c.vents === "square" ? 0.058 : 0.105, H = c.vents === "square" ? 0.046 : 0.024; put(frame(W, H, 0.003, 0.006, 0.004), mats.rim); put(once("p" + W, () => new THREE.PlaneGeometry(W, H)), black, 0, 0, 0.001); const n = c.vents === "square" ? 4 : 2; for (let k = 0; k < n; k++) put(once("sl" + W, () => new THREE.BoxGeometry(W, 0.0022, 0.005)), mats.dark, 0, H * ((k + 0.5) / n - 0.5), 0.004).rotation.x = 0.4; }
  }
}
/** What the middle shows on the cars without the map: three needles, a clock, the forces on the car, the engine's pulse or the trip. */
export function drawMid(s, d) {
  const c = s.ctx, W = s.cv.width, H = s.cv.height, k = s.look, T = (t, x, y, z, al = "center", col = "#f4f1ea", w = 700) => { c.fillStyle = col; c.textAlign = al; c.textBaseline = "middle"; c.font = `${w} ${Math.round(z)}px ${k.font}`; c.fillText(t, x, y); }, lit = k.hand === "#ffffff" ? "#ffb02e" : k.hand;
  c.globalAlpha = 1; c.fillStyle = "#08090b"; c.fillRect(0, 0, W, H);
  if (s.kind === "trio") {
    const what = [["OIL °C", 60 + d.warm * 45 + d.share * 12, 160, 40], ["BOOST", 0.2 + d.push * d.share * 1.6, 2, 0.5], ["WATER", 55 + d.warm * 35 + d.share * 5, 130, 30]];
    trioAt(W / H).forEach(([x, y, r], i) => { const [label, v, max, step] = what[i]; roundDial(c, k, W / 2 + x * H, H / 2 - y * H, r * H, { max, step, sub: 2, label, size: 0.2, labelY: 0.5 }, v); });
  } else if (s.kind === "clock") roundDial(c, k, W / 2, H / 2, Math.min(W, H) * 0.47, { max: 12, step: 3, sub: 3, from: -Math.PI / 2, to: Math.PI * 1.5, size: 0.17, label: d.weather }, null, d.minutes);
  else if (s.kind === "force") {
    const R = Math.min(W, H) * 0.36, x = W / 2, y = H * 0.47; c.strokeStyle = "rgba(255,255,255,.22)"; c.lineWidth = 2; for (const q of [0.33, 0.66, 1]) { c.beginPath(); c.arc(x, y, R * q, 0, 7); c.stroke(); } c.beginPath(); c.moveTo(x - R, y); c.lineTo(x + R, y); c.moveTo(x, y - R); c.lineTo(x, y + R); c.stroke();
    s.gx = (s.gx || 0) * 0.6 + d.side * 0.4; s.gy = (s.gy || 0) * 0.6 + d.pull * 0.4; const l = Math.max(1, Math.hypot(s.gx, s.gy)); c.fillStyle = lit; c.beginPath(); c.arc(x + s.gx / l * R, y - s.gy / l * R, R * 0.09, 0, 7); c.fill();
    T("G  " + (Math.hypot(s.gx, s.gy) * 1.2).toFixed(1), 18, H * 0.07, H * 0.085, "left", lit); T(d.clock, W - 18, H * 0.07, H * 0.085, "right"); T(d.place, W / 2, H * 0.93, H * 0.07);
  } else if (s.kind === "pulse") {
    s.log ||= new Array(48).fill(0); s.log.push(d.share); s.log.shift(); const n = s.log.length, w = (W - 36) / n; s.log.forEach((v, i) => { c.globalAlpha = 0.25 + 0.75 * i / n; c.fillStyle = v > 0.9 ? "#ff3b30" : lit; const q = Math.max(3, v * H * 0.5); c.fillRect(18 + i * w, H * 0.72 - q, w - 2, q); }); c.globalAlpha = 1;
    T(d.clock, 18, H * 0.10, H * 0.12, "left", "#f4f1ea", 800); T(d.weather, W - 18, H * 0.10, H * 0.075, "right"); T(d.place, 18, H * 0.87, H * 0.075, "left"); T(d.odo, W - 18, H * 0.87, H * 0.075, "right", lit);
  } else { const row = [["TIME", d.clock], ["TRIP", d.trip], ["ODO", d.odo], ["PLACE", d.place], ["SKY", d.weather]], h = H / (row.length + 0.4); row.forEach(([a, b], i) => { const y = h * (i + 0.7); c.fillStyle = i % 2 ? "rgba(255,255,255,.05)" : "transparent"; c.fillRect(0, y - h / 2, W, h); T(a, 18, y, h * 0.34, "left", lit); T(b, W - 18, y, h * 0.44, "right", "#f4f1ea", 800); }); }
}
