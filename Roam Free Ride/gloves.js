// The driver's gloved hands, seen from the driver's seat. They hold the rim of whichever steering wheel the car has (its size is
// measured), turn with it and slide along it when it is turned far. Each glove is one smooth skin drawn round simple bones.
import * as THREE from "three";

export const GLOVES = { black: ["#1b1c1f", "#4a4e55"], tan: ["#80502b", "#54301a"], red: ["#8e1b1d", "#1d1d20"] };      // leather, knuckle pads
const T = 0.015, DEG = Math.PI / 180;                 // the rim the glove is shaped round: half its thickness (m)

/* The right hand at three o'clock: x away from the hub, y up along the rim, z towards the driver, the rim's middle at 0,0,0. */
const round = (deg, y, r) => [Math.cos(deg * DEG) * r, y, Math.sin(deg * DEG) * r];
const WRIST = [T + 0.034, -0.03, 0.084];
function bones() {
  const palm = [], fingers = [], pads = [];
  const Y = [0.035, 0.0125, -0.0098, -0.0305], thick = [0.0098, 0.0102, 0.0098, 0.0086], reach = [-172, -184, -180, -160];
  Y.forEach((y, i) => {
    const r = thick[i], knuckle = round(-8, y, T + 0.0165), at = [knuckle, round(-58, y, T + r + 0.0035), round(-116, y * 0.97, T + r), round(reach[i], y * 0.95, T + r)];
    fingers.push(at.slice(1).map((p, k) => [at[k], p, r * (1.04 - k * 0.05), r * (0.99 - k * 0.06)]));
    palm.push([knuckle, [WRIST[0] - 0.002, WRIST[1] + (1.5 - i) * 0.0125, WRIST[2] - 0.012], r * 1.08, 0.0135]);
    pads.push([round(-4, y, T + 0.0245), round(16, y - 0.001, T + 0.0275), 0.0062, 0.0052]);
  });
  const ball = [T + 0.013, -0.012, 0.048], joint = [0.007, 0.018, T + 0.0135], bend = [-0.0035, 0.044, T + 0.0115], tip = [-0.0065, 0.066, T + 0.0088];
  const thumb = [[ball, joint, 0.0165, 0.0128], [joint, bend, 0.0124, 0.0108], [bend, tip, 0.0107, 0.0086]];
  palm.push([ball, WRIST, 0.0175, 0.0225], [[T + 0.012, 0, 0.012], [T + 0.024, -0.012, 0.045], 0.0125, 0.016]);
  return { palm, fingers, thumb, pads };
}
/** How far a point is from a bone whose thickness changes along it. */
function away(x, y, z, [a, b, ra, rb]) {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = x - a[0], py = y - a[1], pz = z - a[2];
  const k = Math.max(0, Math.min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz)));
  return Math.hypot(px - bx * k, py - by * k, pz - bz * k) - (ra + (rb - ra) * k);
}
const melt = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };      // two shapes run into each other

let skin = null;
/** The glove's surface: a net of points laid where the distance to the bones is nothing. */
function gloveSkin() { if (skin) return skin; const work = skinSteps(); while (!work.next().done); return skin; }
/** The same worked out bit by bit while the drive goes on, so that it never stops for it. */
export const glovesReady = () => !!skin;
export function* skinSteps() {
  if (skin) return;
  const B = bones(), group = (list, k, x, y, z) => list.reduce((d, b) => melt(d, away(x, y, z, b), k), 1);
  const padAt = (x, y, z) => B.pads.reduce((d, b) => Math.min(d, away(x, y, z, b)), 1);
  const field = (x, y, z) => {
    let hand = 1; for (const f of B.fingers) hand = melt(hand, group(f, 0.004, x, y, z), 0.0022);
    hand = melt(hand, group(B.palm, 0.012, x, y, z), 0.009);
    hand = melt(hand, group(B.thumb, 0.006, x, y, z), 0.0075);
    return melt(hand, padAt(x, y, z), 0.0022);
  };
  const lo = [-0.04, -0.082, -0.046], hi = [0.088, 0.084, 0.13], S = 0.0025, n = lo.map((v, i) => Math.ceil((hi[i] - v) / S) + 1), [nx, ny, nz] = n;
  const D = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
  D.fill(1);
  for (let K = 0; K < nz; K += 4) for (let J = 0; J < ny; J += 4) for (let I = 0; I < nx; I += 4) {
    if (!I) yield;
    const mid = field(lo[0] + (I + 1.5) * S, lo[1] + (J + 1.5) * S, lo[2] + (K + 1.5) * S), far = Math.abs(mid) > 0.0135;      // nowhere near the surface: the whole block is in or out
    for (let k = K; k < Math.min(nz, K + 4); k++) for (let j = J; j < Math.min(ny, J + 4); j++) for (let i = I; i < Math.min(nx, I + 4); i++) D[id(i, j, k)] = far ? mid : field(lo[0] + i * S, lo[1] + j * S, lo[2] + k * S);
  }
  const at = new Int32Array(D.length).fill(-1), P = [], N = [], C = [], U = [], I = [];
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    if (!i) yield;
    let sx = 0, sy = 0, sz = 0, c = 0;
    const edge = (a, b, c1, d, e, f) => { const p = D[id(i + a, j + b, k + c1)], q = D[id(i + d, j + e, k + f)]; if (p < 0 === q < 0) return; const t = p / (p - q); sx += a + (d - a) * t; sy += b + (e - b) * t; sz += c1 + (f - c1) * t; c++; };
    for (let u = 0; u < 2; u++) for (let v = 0; v < 2; v++) { edge(0, u, v, 1, u, v); edge(u, 0, v, u, 1, v); edge(u, v, 0, u, v, 1); }
    if (!c) continue;
    const x = lo[0] + (i + sx / c) * S, y = lo[1] + (j + sy / c) * S, z = lo[2] + (k + sz / c) * S, h = 0.0006;
    const gx = field(x + h, y, z) - field(x - h, y, z), gy = field(x, y + h, z) - field(x, y - h, z), gz = field(x, y, z + h) - field(x, y, z - h), g = Math.hypot(gx, gy, gz) || 1;
    at[id(i, j, k)] = P.length / 3; P.push(x, y, z); N.push(gx / g, gy / g, gz / g); U.push(y * 20, (x + z) * 20); C.push(padAt(x, y, z) < 0.0011 ? 1 : 0);
  }
  const quad = (a, b, c, d, flip) => { if (flip) I.push(a, c, b, a, d, c); else I.push(a, b, c, a, c, d); };
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const inside = D[id(i, j, k)] < 0;
    if (inside !== D[id(i + 1, j, k)] < 0) quad(at[id(i, j - 1, k - 1)], at[id(i, j, k - 1)], at[id(i, j, k)], at[id(i, j - 1, k)], !inside);
    if (inside !== D[id(i, j + 1, k)] < 0) quad(at[id(i - 1, j, k - 1)], at[id(i - 1, j, k)], at[id(i, j, k)], at[id(i, j, k - 1)], !inside);
    if (inside !== D[id(i, j, k + 1)] < 0) quad(at[id(i - 1, j - 1, k)], at[id(i, j - 1, k)], at[id(i, j, k)], at[id(i - 1, j, k)], !inside);
  }
  skin = { P, N, C, U, I };
}
function gloveShape(side, look) {
  const s = gloveSkin(), g = new THREE.BufferGeometry(), P = new Float32Array(s.P), N = new Float32Array(s.N), I = s.I.slice();
  if (side < 0) { for (let i = 0; i < P.length; i += 3) { P[i] *= -1; N[i] *= -1; } for (let i = 0; i < I.length; i += 3) { const t = I[i]; I[i] = I[i + 1]; I[i + 1] = t; } }      // the left hand is its mirror image
  const [a, b] = GLOVES[look].map((c) => new THREE.Color(c)), col = new Float32Array(P.length);
  s.C.forEach((pad, i) => (pad ? b : a).toArray(col, i * 3));
  g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("normal", new THREE.BufferAttribute(N, 3)); g.setAttribute("color", new THREE.BufferAttribute(col, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(s.U, 2)); g.setIndex(I); return g;
}
/** Fine leather or cloth, as a height picture. */
function weave(cloth) {
  const c = document.createElement("canvas"); c.width = c.height = 128; const g = c.getContext("2d"); g.fillStyle = "#808080"; g.fillRect(0, 0, 128, 128);
  let s = 11; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  if (cloth) for (let i = 0; i < 128; i += 4) for (let j = 0; j < 128; j += 4) { const v = (i + j) % 8 ? 100 : 156; g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, j, 3, 3); }
  else for (let i = 0; i < 1300; i++) { const v = 88 + r() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.5)`; g.beginPath(); g.ellipse(r() * 128, r() * 128, 1.2 + r() * 2.4, 1 + r() * 1.6, r() * 3, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
}

/** Where the wheel's rim is, all the way round: its outer edge, its depth and its thickness, from its own shape. */
function measureRim(sw, frame) {
  const turned = sw.pivot.quaternion.clone(), bins = Array.from({ length: 72 }, () => []), v = new THREE.Vector3(), toFrame = new THREE.Matrix4();
  sw.pivot.quaternion.copy(sw.base); sw.pivot.updateMatrixWorld(true); frame.updateMatrixWorld(true); toFrame.copy(frame.matrixWorld).invert();
  sw.pivot.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh) return;
    const p = o.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 12000));
    for (let i = 0; i < p.count; i += step) { v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld).applyMatrix4(toFrame); const r = Math.hypot(v.x, v.y); if (r > 0.11 && r < 0.26) bins[Math.floor((Math.atan2(v.y, v.x) / Math.PI + 1) * 36) % 72].push([r, v.z]); }
  });
  sw.pivot.quaternion.copy(turned); sw.pivot.updateMatrixWorld(true);
  const rim = bins.map((b) => { if (b.length < 3) return null; const R = Math.max(...b.map((q) => q[0])), z = b.filter((q) => q[0] > R - 0.02).map((q) => q[1]), lo = Math.min(...z), hi = Math.max(...z); return { R, z: (lo + hi) / 2, t: Math.max(0.011, Math.min(0.02, (hi - lo) / 2)) }; });
  const known = rim.filter(Boolean); if (known.length < 20) return null;
  const mid = (k) => known.map((q) => q[k]).sort((a, b) => a - b)[known.length >> 1], typical = { R: mid("R"), z: mid("z"), t: mid("t") };
  return rim.map((q) => (q && Math.abs(q.R - typical.R) < 0.05 && Math.abs(q.z - typical.z) < 0.03 ? q : typical));
}

/** Two gloved hands for this car's wheel, or null when its rim can't be found. body: the part of the car they move with. */
export function makeHands(sw, body, look) {
  body.updateMatrixWorld(true);
  const frame = new THREE.Group(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), n = new THREE.Vector3(0, 0, 1).applyQuaternion(sw.base).transformDirection(new THREE.Matrix4().copy(body.matrixWorld).invert().multiply(sw.pivot.parent.matrixWorld));
  const x = up.clone().cross(n).normalize(), y = new THREE.Vector3().crossVectors(n, x);
  frame.position.copy(body.worldToLocal(sw.pivot.getWorldPosition(new THREE.Vector3()))); frame.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n));
  body.add(frame);
  const rim = measureRim(sw, frame);
  if (!rim) { frame.removeFromParent(); return null; }
  const leather = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.56, bumpMap: weave(false), bumpScale: 0.7 }), strap = new THREE.MeshStandardMaterial({ color: GLOVES[look][1], roughness: 0.5 });
  const cloth = new THREE.MeshStandardMaterial({ color: "#1b2333", roughness: 0.95, bumpMap: weave(true), bumpScale: 0.8 }), steel = new THREE.MeshStandardMaterial({ color: "#c3c8ce", metalness: 0.9, roughness: 0.3 });
  cloth.bumpMap.repeat.set(9, 14);
  const sleeve = new THREE.LatheGeometry([[0.0305, 0.03], [0.0335, 0.033], [0.0345, 0.04], [0.0335, 0.048], [0.036, 0.075], [0.0375, 0.11], [0.0425, 0.16], [0.047, 0.22], [0.051, 0.32]].map(([r, h]) => new THREE.Vector2(r, h)), 40).rotateX(Math.PI / 2);
  const cuff = new THREE.LatheGeometry([[0.0235, -0.012], [0.0275, -0.004], [0.0292, 0.012], [0.0305, 0.03], [0.0318, 0.04], [0.03, 0.041]].map(([r, h]) => new THREE.Vector2(r, h)), 40).rotateX(Math.PI / 2);
  const band = new THREE.LatheGeometry([[0.0285, 0.004], [0.0305, 0.005], [0.0312, 0.012], [0.0308, 0.0195], [0.0288, 0.0205]].map(([r, h]) => new THREE.Vector2(r, h)), 40).rotateX(Math.PI / 2);
  const cuffLeather = new THREE.MeshStandardMaterial({ color: GLOVES[look][0], roughness: 0.56, bumpMap: leather.bumpMap, bumpScale: 0.7 });
  for (const m of [cloth, cuffLeather, strap]) m.side = THREE.DoubleSide;
  const arms = [1, -1].map((side) => {
    const hand = new THREE.Group(), arm = new THREE.Group(), glove = new THREE.Mesh(gloveShape(side, look), leather);
    hand.add(glove);
    arm.add(new THREE.Mesh(sleeve, cloth), new THREE.Mesh(cuff, cuffLeather), new THREE.Mesh(band, strap));
    const snap = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 16, 10), steel); snap.scale.y = 0.45; snap.position.set(side * -0.008, 0.0302, 0.0125); arm.add(snap);
    frame.add(hand, arm);
    return { side, hand, arm };
  });
  const elbow = new THREE.Vector3(), wrist = new THREE.Vector3(), dir = new THREE.Vector3(), ahead = new THREE.Vector3(0, 0, 1), back = frame.quaternion.clone().invert();
  frame.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = false; } });
  return {
    frame, look,
    dispose() { frame.removeFromParent(); frame.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.bumpMap?.dispose(); o.material.dispose(); } }); },
    /** turn: how far the wheel is turned (radians, left is positive). */
    move(turn) {
      const slide = 0.95 * Math.tanh(turn / 0.95);                    // turned further than the arms like, the hands let the rim run through
      for (const { side, hand, arm } of arms) {
        const a = side * 0.7 + slide, on = side > 0 ? a : Math.PI + a, r = rim[(((Math.floor(((on - turn) / Math.PI + 1) * 36)) % 72) + 72) % 72];
        const k = r.t / T, d = r.R - r.t;
        hand.R = hand.R === undefined ? d : hand.R + (d - hand.R) * 0.3; hand.Z = hand.Z === undefined ? r.z : hand.Z + (r.z - hand.Z) * 0.3;      // over a corner of the rim without a jump
        hand.rotation.z = a; hand.position.set(Math.cos(on) * hand.R, Math.sin(on) * hand.R, hand.Z); hand.scale.setScalar(Math.max(0.94, Math.min(1.08, k)));
        hand.updateMatrix();
        wrist.set(side * WRIST[0], WRIST[1], WRIST[2]).applyMatrix4(hand.matrix);
        elbow.set(side * 0.27, -0.21, 0.34).applyQuaternion(back);
        dir.subVectors(elbow, wrist).normalize();
        arm.position.copy(wrist); arm.quaternion.setFromUnitVectors(ahead, dir);
      }
    },
  };
}
