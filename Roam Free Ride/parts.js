// Working parts: doors, bonnet and boot that open, wipers that sweep, lamps that light. Every car uses the pieces its own model has;
// a model made in one solid piece has no door to open. Nothing in the model files changes.
import * as THREE from "three";

const KIND = [
  ["door", /door/i, /hinge|handle_hole/i],
  ["bonnet", /bonnet|(^|_)hood|bodyhood|_hooda/i, /grille|grill1|grill2|badge_geo|wing/i],
  ["boot", /(^|_)boot(_|$|shape)|bootshape|boot_stitch|trunk|engine_cover/i, null],
  ["steer", /steer/i, /column|base|dash|handle/i],
  ["wiper", /wiper/i, /base/i],
];
/** Which moving part a piece belongs to, from its own name or the group it sits in. */
export function partKind(o) {
  for (let up = o; up; up = up.parent) for (const [kind, is, not] of KIND) if (up.name && is.test(up.name) && !(not && not.test(up.name))) return kind;
  return null;
}

/** Finds the doors, bonnet and boot of a car and hangs each on its hinge. The car's nose points to +z inside its model. */
/** Some cars are modelled with their doors shut into the body. Each door skin is still a piece of its own in there, so cut it free
    with its glass, mirror, handle and inner trim, as Door_L and Door_R, ready to be hung like any other door. */
const EDGE = new THREE.MeshStandardMaterial({ name: "Door_seal", color: "#08090a", roughness: 0.8, metalness: 0, side: THREE.DoubleSide });
/** The outline of a door seen from the side: how high and how low it reaches at each place along the car, and how far out it stands there. */
function outline(D, tris) {
  const N = 44, z0 = D.min.z + 0.012, z1 = D.max.z - 0.012, step = (z1 - z0) / N, top = new Float64Array(N + 1).fill(-9), low = new Float64Array(N + 1).fill(9), topX = new Float64Array(N + 1), lowX = new Float64Array(N + 1), seen = Array.from({ length: N + 1 }, () => []);
  for (const p of tris) {
    for (let e = 0; e < 3; e++) {
      const A = p[e], B = p[(e + 1) % 3], lo = Math.min(A[2], B[2]), hi = Math.max(A[2], B[2]); if (hi - lo < 1e-9) continue;
      for (let i = Math.max(0, Math.ceil((lo - z0) / step)); i <= N && z0 + i * step <= hi; i++) { const q = (z0 + i * step - A[2]) / (B[2] - A[2]), y = A[1] + (B[1] - A[1]) * q, x = A[0] + (B[0] - A[0]) * q; seen[i].push([y, x]); if (y > top[i]) { top[i] = y; topX[i] = x; } if (y < low[i]) { low[i] = y; lowX[i] = x; } }
    }
  }
  for (let i = 1; i <= N; i++) if (top[i] < -8) { top[i] = top[i - 1]; low[i] = low[i - 1]; topX[i] = topX[i - 1]; lowX[i] = lowX[i - 1]; }
  for (let i = N - 1; i >= 0; i--) if (top[i] < -8) { top[i] = top[i + 1]; low[i] = low[i + 1]; topX[i] = topX[i + 1]; lowX[i] = lowX[i + 1]; }
  for (const l of seen) l.sort((a, b) => a[0] - b[0]);
  // how far out the skin stands here: never more than at any place just above or below, so that nothing behind it can come through
  const skin = (i, y) => { let best = 9, up = null, down = null; for (let k = Math.max(0, i - 1); k <= Math.min(N, i + 1); k++) for (const [Y, x] of seen[k]) { if (Math.abs(Y - y) < 0.035) best = Math.min(best, x); if (k !== i) continue; if (Y <= y) down = x; else if (up === null) up = x; } return Math.min(best, up ?? 9, down ?? 9); };
  const IN = 0.012;
  // splits a polygon by a x + b y + c z + d >= 0: the piece inside goes on, the piece outside is kept by the body
  const split = (poly, h, out) => {
    const v = poly.map(h); if (v.every((q) => q >= -1e-7)) return poly; if (v.every((q) => q <= 1e-7)) { out.push(poly); return null; }
    const a = [], b = [];
    poly.forEach((p, i) => { const j = (i + 1) % poly.length, q = poly[j]; (v[i] >= 0 ? a : b).push(p); if (v[i] >= 0 !== v[j] >= 0) { const k = v[i] / (v[i] - v[j]), m = p.map((e, n) => e + (q[n] - e) * k); a.push(m); b.push(m); } });
    if (b.length > 2) out.push(b); return a.length > 2 ? a : null;
  };
  return {
    /** true: all of the door; false: all of the body; else the pieces of each. */
    cut(p, belt, wide, waist, high) {
      const zs = p.map((q) => q[2]), ys = p.map((q) => q[1]), xs = p.map((q) => q[0]);
      if (Math.max(...zs) <= z0 || Math.min(...zs) >= z1 || Math.max(...ys) <= D.min.y || Math.min(...ys) >= D.max.y || Math.max(...xs) <= Math.min(wide, waist, high)) return false;
      const keep = [], go = []; let poly = [[...p[0], 0, 0], [...p[1], 1, 0], [...p[2], 0, 1]];
      poly = split(poly, (q) => q[2] - z0, keep); if (poly) poly = split(poly, (q) => z1 - q[2], keep);
      const slope = (high - waist) / Math.max(0.05, D.max.y - belt), lean = (waist - wide) / Math.max(0.05, belt - D.min.y);
      if (poly) {
        const i0 = Math.max(0, Math.floor((Math.min(...poly.map((q) => q[2])) - z0) / step + 1e-6)), i1 = Math.min(N - 1, Math.ceil((Math.max(...poly.map((q) => q[2])) - z0) / step - 1e-6) - 1);
        for (let i = i0; i <= i1 && poly; i++) {
          const rest = []; let col = i < i1 ? split(poly, (q) => z0 + (i + 1) * step - q[2], rest) : poly; const next = i < i1 ? rest[0] || null : null;
          if (col) {
            const at = (T, q) => T[i] + (T[i + 1] - T[i]) * (q[2] - z0 - i * step) / step;
            col = split(col, (q) => at(top, q) - IN - q[1], keep); if (col) col = split(col, (q) => q[1] - at(low, q) - IN, keep);
            if (col) { const under = []; let over = split(col, (q) => q[1] - belt, under); if (over) over = split(over, (q) => q[0] - waist - slope * (q[1] - belt), keep); if (over) go.push(over); for (const u of under) { const w = split(u, (q) => q[0] - wide - lean * (q[1] - D.min.y), keep); if (w) go.push(w); } }
          }
          poly = next;
        }
      }
      return !go.length ? false : !keep.length && go.length === 1 ? true : { go, keep };
    },
    /** A band along the outline, reaching from the skin into the car: the thickness of the door, or the frame it shuts against. */
    ribbon(side, inset, deep, belt) {
      const loop = []; for (let i = 0; i <= N; i++) loop.push([topX[i], top[i] - inset, z0 + i * step]); for (let i = N; i >= 0; i--) loop.push([lowX[i], low[i] + inset, z0 + i * step]);
      const from = (z0 + z1) / 2, P = [], I = []; loop.forEach(([x, y, z], i) => { const e = i === 0 || i === loop.length - 1 ? 1 : i === N || i === N + 1 ? -1 : 0; z += e * (inset - 0.012); const d = y > belt ? deep * 0.6 : deep; P.push(side * (x - 0.004), y, z, side * (x - d), y, z); });
      // the straight front and back edges follow the skin as it curves in and out: a few points between the two corners
      const n = loop.length; for (let i = 0; i < n; i++) { const a = i * 2, b = ((i + 1) % n) * 2; I.push(a, a + 1, b, b, a + 1, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, EDGE);
    },
    /** The inner board of a door below its window: whatever is fixed to the door stands on it. */
    panel(side, deep, belt) {
      const P = [], I = [], R = 6; for (let i = 0; i <= N; i++) { const hi = Math.min(belt - 0.02, top[i] - 0.004), lo = low[i] + 0.004, h = Math.max(lo, hi) - lo; for (let j = 0; j <= R; j++) { const y = lo + h * j / R, x = skin(i, y); P.push(side * ((x > 8 ? lowX[i] : x) - (j === 0 ? deep * 0.6 : deep)), y, z0 + i * step); } }
      for (let i = 0; i < N; i++) for (let j = 0; j < R; j++) { const a = i * (R + 1) + j, b = a + R + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return new THREE.Mesh(g, EDGE);
    },
  };
}
// (no slope in the offset: seen along the car from some way off it would pull the dark inside out through the paint)
const CABIN = new THREE.MeshBasicMaterial({ name: "Cabin_lining", color: "#060607", side: THREE.BackSide, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2 });
const FLANGE = new THREE.MeshStandardMaterial({ name: "Door_seal", color: "#0b0c0e", roughness: 0.8, metalness: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 });
/** The outer skin is drawn only from outside, so from the seats any slit between two pieces of trim showed the road. This gives the skin round the cabin, and each door, a dark inside. */
export function lineCabin(model) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), doors = new THREE.Box3(), list = [];
  const inDoor = (o) => { for (let up = o; up; up = up.parent) if (/^Door_[LR]/.test(up.name)) return true; return false; };
  model.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && o.geometry.index && !/Wheel|Rim_|Steering|Aero|Bonnet|Engine|Boot|Lid/i.test(o.name + (o.parent?.name || ""))) list.push(o); });
  const place = (o, i) => v.fromBufferAttribute(o.geometry.attributes.position, i).applyMatrix4(m);
  for (const o of list) if (inDoor(o)) { m.multiplyMatrices(inv, o.matrixWorld); const n = o.geometry.attributes.position.count; for (let i = 0; i < n; i += 3) doors.expandByPoint(place(o, i)); }
  if (doors.isEmpty()) return;
  for (const name of ["Door_L", "Door_R"]) {                              // doors that came as parts of their own get the same board and edge
    const door = model.getObjectByName(name); if (!door || door.userData.boarded) continue; let has = false; door.traverse((o) => { if (o.material === EDGE) has = true; }); if (has) continue;
    const tris = [], D = new THREE.Box3(); let belt = 9;
    for (const o of list) { let up = o; while (up && up !== door) up = up.parent; if (!up) continue; m.multiplyMatrices(inv, o.matrixWorld); const ix = o.geometry.index;
      if (/^Glass/.test(o.material.name)) { for (let i = 0; i < ix.count; i++) belt = Math.min(belt, place(o, ix.getX(i)).y); continue; }
      if (!/^(Paint|Body_Color|Accent|Stripe)/.test(o.material.name)) continue;
      for (let t = 0; t < ix.count; t += 3) { const p = [0, 1, 2].map((k) => { place(o, ix.getX(t + k)); D.expandByPoint(v); return v.toArray(); }); tris.push(p); } }
    if (!tris.length || D.max.z - D.min.z < 0.6 || D.max.z - D.min.z > 1.9) continue;
    const side = D.min.x + D.max.x > 0 ? 1 : -1; for (const p of tris) for (const q of p) q[0] *= side; if (belt > 8) belt = D.max.y - 0.02;
    const line = outline(D, tris), g = new THREE.Group(); g.add(line.ribbon(side, 0.006, 0.07, belt), line.panel(side, 0.07, belt)); g.name = "Door_board";
    g.applyMatrix4(new THREE.Matrix4().copy(door.matrixWorld).invert().multiply(model.matrixWorld)); door.add(g);
  }
  for (const o of list) {
    const k = o.material; if (k.transparent || !/^(Paint|Body_Color|Accent|Stripe|Frit|Gap|Seal|Gloss_Black|Carbon|Satin|Tail_Panel)/.test(k.name)) continue;
    const ix = o.geometry.index, all = inDoor(o), I = [], J = all ? Array.from(ix.array) : I; m.multiplyMatrices(inv, o.matrixWorld);
    if (all) {                                                            // of a door only what faces outwards: the trim's own back would be seen from outside
      const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3();
      for (let t = 0; t < ix.count; t += 3) { a.copy(place(o, ix.getX(t))); b.copy(place(o, ix.getX(t + 1))); c.copy(place(o, ix.getX(t + 2))); const x = a.x + b.x + c.x; b.sub(a); c.sub(a); b.cross(c).normalize(); if (b.x * Math.sign(x) > -0.15) I.push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)); }
    }
    else for (let t = 0; t < ix.count; t += 3) { place(o, ix.getX(t)); if (v.y > doors.min.y - 0.02 && v.z > doors.min.z - 0.75 && v.z < doors.max.z + 0.95) I.push(ix.getX(t), ix.getX(t + 1), ix.getX(t + 2)); }
    if (!I.length) continue;
    const g = new THREE.BufferGeometry(); g.setAttribute("position", o.geometry.attributes.position); g.setIndex(I);
    // the turned-in edge round the side windows faces the driver: covered with trim, not bright paint
    if (/^(Paint|Body_Color|Accent|Stripe)/.test(k.name)) {
      const F = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), sill = doors.min.y + (doors.max.y - doors.min.y) * 0.62;
      for (let t = 0; t < J.length; t += 3) {
        a.copy(place(o, J[t])); b.copy(place(o, J[t + 1])); c.copy(place(o, J[t + 2])); const x = (a.x + b.x + c.x) / 3, z = (a.z + b.z + c.z) / 3;
        if (Math.min(a.y, b.y, c.y) < sill || Math.abs(x) < 0.3 || Math.abs(x) > 0.88 || z < doors.min.z - 0.05 || z > doors.max.z + 0.1) continue;
        b.sub(a); c.sub(a); b.cross(c).normalize(); const y = (a.y + place(o, J[t + 1]).y + place(o, J[t + 2]).y) / 3, tx = -x, ty = sill - y, tz = (doors.min.z + doors.max.z) / 2 - z;
        if (b.x * Math.sign(x) < -0.3 || (b.x * tx + b.y * ty + b.z * tz) > 0.22 * Math.hypot(tx, ty, tz)) F.push(J[t], J[t + 1], J[t + 2]);
      }
      if (F.length) { const f = new THREE.BufferGeometry(); f.setAttribute("position", o.geometry.attributes.position); f.setAttribute("normal", o.geometry.attributes.normal); f.setIndex(F); const e = new THREE.Mesh(f, FLANGE); e.name = "Lining"; e.userData.badge = true; e.position.copy(o.position); e.quaternion.copy(o.quaternion); e.scale.copy(o.scale); o.parent.add(e); }
    }
    const lining = new THREE.Mesh(g, CABIN); lining.name = "Lining"; lining.userData.badge = true; lining.position.copy(o.position); lining.quaternion.copy(o.quaternion); lining.scale.copy(o.scale); o.parent.add(lining);
  }
}
export function cutDoors(model) {
  let has = false; const bodies = [];
  model.traverse((o) => { if (/^Door_/.test(o.name)) has = true; if (o.isMesh && !/Wheel|Rim_|Steering|Aero/i.test(o.name + (o.parent?.name || ""))) bodies.push(o); });
  if (has) return false;
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), info = [];
  // Which points hang together. The painted layers (two-tone colours, stripes) count as one skin, so a door keeps all its colours.
  const skin = { up: [], seen: new Map(), parts: new Map() }, painted = [];
  const finder = (up) => { const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }; return root; };
  const measure = (f) => { for (let i = 0; i < f.at.length / 3; i++) { const r = f.root(i); let b = f.parts.get(r); if (!b) f.parts.set(r, b = new THREE.Box3()); b.expandByPoint(v.fromArray(f.at, i * 3)); } };
  for (const o of bodies) {
    const p = o.geometry.attributes.position, ix = o.geometry.index; if (!ix) continue;
    const name = o.material.name || "", paint = /^(Paint|Accent|Stripe)/.test(name), { up, seen, parts } = paint ? skin : { up: [], seen: new Map(), parts: new Map() };
    const at = new Float32Array(p.count * 3), base = up.length, find = finder(up), root = (i) => find(i + base); m4.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m4).toArray(at, i * 3);
      const k = Math.round(v.x * 2e5) + "," + Math.round(v.y * 2e5) + "," + Math.round(v.z * 2e5), first = seen.get(k);
      if (first === undefined) { seen.set(k, i + base); up.push(i + base); } else up.push(find(first));
    }
    for (let t = 0; t < ix.count; t += 3) { const a = root(ix.getX(t)); up[root(ix.getX(t + 1))] = a; up[root(ix.getX(t + 2))] = root(ix.getX(t)); }
    const f = { o, at, ix, root, parts, name }; info.push(f);
    if (paint) painted.push(f); else measure(f);
  }
  painted.forEach(measure);
  let cut = 0;
  for (const side of [1, -1]) {
    const inner = (b) => (side > 0 ? b.min.x : -b.max.x), outer = (b) => (side > 0 ? b.max.x : -b.min.x);
    let D = null;
    for (const f of info) if (/^Paint/.test(f.name)) for (const b of f.parts.values()) {
      const len = b.max.z - b.min.z;
      if (inner(b) > 0.35 && b.max.y - b.min.y > 0.5 && len > 0.85 && len < 1.75 && Math.abs(b.min.z + b.max.z) < 0.9 && (!D || len < D.max.z - D.min.z)) D = b;
    }
    if (!D) continue;
    let belt = D.min.y + 0.62;
    for (const f of info) if (f.name === "Glass") for (const b of f.parts.values()) if (inner(b) > 0.3 && b.min.z > D.min.z - 0.05 && b.max.z < D.max.z + 0.05) belt = b.min.y;
    const inBox = (b) => b.min.z > D.min.z - 0.04 && b.max.z < D.max.z + 0.04 && b.min.y > D.min.y - 0.02 && b.max.y < D.max.y + 0.02 && inner(b) > 0.45;
    const wide = outer(D) - 0.2, high = inner(D) - 0.05, door = new THREE.Group(); door.name = side > 0 ? "Door_L" : "Door_R";
    const tris = []; for (const f of info) if (/^(Paint|Accent|Stripe)/.test(f.name)) for (let t = 0; t < f.ix.count; t += 3) if (f.parts.get(f.root(f.ix.getX(t))) === D) tris.push([0, 1, 2].map((k) => { const i = f.ix.getX(t + k) * 3; return [side * f.at[i], f.at[i + 1], f.at[i + 2]]; }));
    let atBelt = 9; for (const p of tris) for (const q of p) if (Math.abs(q[1] - belt) < 0.05 && Math.abs(q[2] - (D.min.z + D.max.z) / 2) < 0.4) atBelt = Math.min(atBelt, q[0]); atBelt = Math.min(wide, (atBelt > 8 ? wide : atBelt) - 0.22);      // the door leans in towards its window: its lining does too
    const line = outline(D, tris), vent = (b) => b.max.z > D.max.z - 0.34 && b.max.z - b.min.z < 0.3 && b.min.y > belt - 0.34 && b.max.y < belt + 0.02 && inner(b) < atBelt + 0.03 && outer(b) < outer(D) - 0.07, rim = (b) => inner(b) > 0.45 && b.max.z - b.min.z > 0.6 && b.min.z < D.max.z && b.max.z > D.min.z, rail = (b) => inner(b) > 0.42 && b.max.z - b.min.z > 0.45 && b.min.z > D.min.z - 0.35 && b.max.z < D.max.z + 0.35 && b.min.y > D.min.y - 0.02 && b.max.y < D.max.y + 0.02;      // (a rail along the door that runs on a little at its ends)
    for (const f of info) {
      const whole = /^(Paint|Accent|Stripe|Glass|Handle|Mirror|Chrome)/.test(f.name), loose = /^(Skin|Gap|Seal|Piano|Frit|Trim|Speaker|Plastic|Carbon|Dark|Wood|Screen_Edge)/.test(f.name), keep = [], go = [], extra = [];
      if (!whole && !loose) continue;
      const shared = new Map();
      for (let t = 0; t < f.ix.count; t += 3) {
        const a = f.ix.getX(t), b = f.ix.getX(t + 1), c = f.ix.getX(t + 2), part = f.parts.get(f.root(a));
        let mine = part === D || inBox(part) && (!loose || outer(part) > wide) && !vent(part);      // (what stops short of the door belongs to the dashboard)
        if (!mine && loose && (inner(part) < 0.5 || vent(part)) && /^(Trim|Plastic|Piano|Wood|Carbon|Screen_Edge|Speaker)/.test(f.name)) { keep.push(a, b, c); continue; }
        if (!mine && (loose || /^Chrome/.test(f.name) && rim(part))) {                                           // a lining that runs on past the door is cut along the door's own outline
          const parted = line.cut([a, b, c].map((i) => [side * f.at[i * 3], f.at[i * 3 + 1], f.at[i * 3 + 2]]), belt, ...(rail(part) || !loose ? [0.3, 0.3, 0.3] : [wide, atBelt, Math.min(high, atBelt)]));
          if (parted === false) { keep.push(a, b, c); continue; }
          if (parted === true) { go.push(a, b, c); continue; }
          for (const [list, polys] of [[go, parted.go], [keep, parted.keep]]) for (const poly of polys) {
            const n = poly.map((q) => { const k = a + "," + b + "," + c + "," + q[3].toFixed(4) + "," + q[4].toFixed(4); let i = shared.get(k); if (i === undefined) { i = f.at.length / 3 + extra.length; extra.push([a, b, c, 1 - q[3] - q[4], q[3], q[4]]); shared.set(k, i); } return i; });
            for (let k = 1; k + 1 < n.length; k++) list.push(n[0], n[k], n[k + 1]);
          }
          continue;
        } else if (!mine && /^Mirror/.test(f.name)) { const x = side * f.at[a * 3]; mine = x > 0.5; }             // both mirrors in one piece of the file
        (mine ? go : keep).push(a, b, c);
      }
      if (!go.length) continue;
      const attrs = f.o.geometry.attributes, first = f.at.length / 3;
      const value = (from, i, e) => { if (i < first) return from.getComponent(i, e); const x = extra[i - first]; return from.getComponent(x[0], e) * x[3] + from.getComponent(x[1], e) * x[4] + from.getComponent(x[2], e) * x[5]; };
      const only = (list) => {                                           // only its own points, so its size can be measured
        const g = new THREE.BufferGeometry(), used = [...new Set(list)], slot = new Map(used.map((i, n) => [i, n]));
        for (const k in attrs) { const from = attrs[k], n = from.itemSize, to = new Float32Array(used.length * n); used.forEach((i, j) => { for (let e = 0; e < n; e++) to[j * n + e] = value(from, i, e); }); g.setAttribute(k, new THREE.BufferAttribute(to, n)); }
        g.setIndex(list.map((i) => slot.get(i))); return g;
      };
      const g = only(go), part = new THREE.Mesh(g, f.o.material); part.name = "Door_part_" + f.name; f.o.matrixWorld.decompose(part.position, part.quaternion, part.scale); part.applyMatrix4(inv); door.add(part);
      let rest;
      if (extra.length) {                                               // (the pieces keep the numbering of the points they came from, for the other door)
        rest = new THREE.BufferGeometry(); const N = first + extra.length;
        for (const k in attrs) { const from = attrs[k], n = from.itemSize, to = new Float32Array(N * n); for (let i = 0; i < N; i++) for (let e = 0; e < n; e++) to[i * n + e] = value(from, i, e); rest.setAttribute(k, new THREE.BufferAttribute(to, n)); }
        const at = new Float32Array(N * 3); at.set(f.at); extra.forEach((x, j) => { for (let e = 0; e < 3; e++) at[(first + j) * 3 + e] = f.at[x[0] * 3 + e] * x[3] + f.at[x[1] * 3 + e] * x[4] + f.at[x[2] * 3 + e] * x[5]; }); f.at = at;
        const old = f.root, from = extra.map((x) => x[0]); f.root = (i) => old(i < first ? i : from[i - first]);
      } else { rest = new THREE.BufferGeometry(); for (const k in attrs) rest.setAttribute(k, attrs[k]); }
      rest.setIndex(keep); f.o.geometry = rest; f.ix = rest.index;
    }
    { const jamb = line.ribbon(side, -0.006, 0.11, belt); jamb.name = "Jamb"; model.add(jamb); door.add(line.ribbon(side, 0.004, 0.075, belt), line.panel(side, 0.075, belt)); }
    model.add(door); cut++;
  }
  return cut > 0;
}
/** Joins to a lid the pieces that stand on it but were modelled as part of the body, such as a wing on an engine cover. */
export function joinToLid(model, lid, belongs) {
  const L = model.getObjectByName(lid); if (!L) return;
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), list = [];
  model.traverse((o) => { if (o.isMesh && o.geometry.index && !/Wheel|Door|Bonnet|Steering/.test(o.name + (o.parent?.name || ""))) { let up = o; while (up && up !== L) up = up.parent; if (!up) list.push(o); } });
  for (const o of list) {
    const p = o.geometry.attributes.position, ix = o.geometry.index, keep = [], go = []; m.multiplyMatrices(inv, o.matrixWorld);
    const is = (i) => belongs(v.fromBufferAttribute(p, i).applyMatrix4(m));
    for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); (is(a) && is(b) && is(c) ? go : keep).push(a, b, c); }
    if (!go.length) continue;
    const part = (list) => { const g = new THREE.BufferGeometry(); for (const k in o.geometry.attributes) g.setAttribute(k, o.geometry.attributes[k]); g.setIndex(list); return g; };
    const w = new THREE.Mesh(part(go).toNonIndexed(), o.material); w.name = "On_" + lid; o.matrixWorld.decompose(w.position, w.quaternion, w.scale); L.attach(w); o.geometry = part(keep);
  }
}
export function rigOpenings(model, style = {}) {
  model.updateMatrixWorld(true);
  const found = [], box = new THREE.Box3(), c = new THREE.Vector3(), inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  model.traverse((o) => {
    const own = KIND.slice(0, 3).find(([, is, not]) => o.name && is.test(o.name) && !(not && not.test(o.name)));
    if (own && !found.some((f) => { for (let up = o.parent; up; up = up.parent) if (up === f.o) return true; return false; })) found.push({ o, kind: own[0] });
  });
  const groups = new Map();
  const boxOf = (o) => { const b = new THREE.Box3(), v = new THREE.Vector3(), m = new THREE.Matrix4();
    o.traverse((k) => { if (!k.isMesh) return; const p = k.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 3000)); m.multiplyMatrices(inv, k.matrixWorld);
      for (let i = 0; i < p.count; i += step) b.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m)); });
    return b; };
  for (const f of found) {
    const b = boxOf(f.o); if (b.isEmpty()) continue;
    b.getCenter(c);
    const rear = /_R[LR](_|$)/.test(f.o.name) ? "2" : "";
    const key = f.kind === "door" ? "door" + rear + (c.x > 0 ? "L" : "R") : f.kind;
    const g = groups.get(key) || groups.set(key, { kind: f.kind, objs: [], box: new THREE.Box3() }).get(key);
    g.objs.push(f.o); g.box.union(b);
  }
  const out = [];
  for (const [key, g] of groups) {
    if (style[g.kind] === false) continue;                                     // a loose trim piece, not a lid
    const b = g.box, s = b.getSize(new THREE.Vector3()), at = b.getCenter(new THREE.Vector3()), side = at.x > 0 ? 1 : -1, turn = new THREE.Vector3();
    let angle;
    if (g.kind === "door") {
      if (s.z < 0.5 || s.y < 0.3) continue;                                   // not a whole door
      const how = style.doors || "out", outer = g.objs[0].userData.outer ?? (side > 0 ? b.max.x : b.min.x);
      if (how === "gull") { at.set(side * Math.min(Math.abs(b.min.x), Math.abs(b.max.x)), b.max.y, at.z); turn.set(0, 0, side); angle = 1.15; }        // hinged along the roof
      else if (how === "up") { at.set(outer - side * 0.12, b.min.y + s.y * 0.45, b.max.z - 0.08); turn.set(1, 0, side * 0.35).normalize(); angle = 0.95; }   // up and a little outwards
      else { at.set(outer - side * 0.09, at.y, b.max.z - 0.03); turn.set(0, -side, 0); angle = 1.05; }
    } else {
      if (s.x < 0.5 || s.z < 0.25) continue;
      const front = g.kind === "bonnet" ? !(style.hood === "rear") && at.z > 0 : at.z > 0;
      const hingeFront = style[g.kind] === "front";                             // a clamshell that tips forward
      at.set(0, b.max.y - 0.02, front !== hingeFront ? b.min.z + 0.03 : b.max.z - 0.03);
      turn.set(front !== hingeFront ? -1 : 1, 0, 0); angle = g.kind === "bonnet" ? 0.85 : 0.95;
    }
    const pivot = new THREE.Group(); pivot.position.copy(at); model.add(pivot); pivot.updateMatrixWorld(true);
    for (const o of g.objs) pivot.attach(o);
    out.push({ key, kind: g.kind, pivot, axis: turn, max: angle, a: 0, want: 0 });
  }
  return out;
}
/** A mirror picture laid over a mirror moves with the door or lid that mirror is fixed to. */
export function hangMirrors(list, mirrors) {
  const v = new THREE.Vector3();
  for (const m of mirrors) {
    if (m.side === "C") continue;
    m.mesh.updateWorldMatrix(true, false);
    const g = m.mesh.geometry.attributes.position, pts = []; for (let i = 0; i < g.count; i += Math.max(1, Math.floor(g.count / 8))) pts.push(new THREE.Vector3().fromBufferAttribute(g, i).applyMatrix4(m.mesh.matrixWorld));
    let best = 0.06, on = null;
    for (const o of list) { o.pivot.updateWorldMatrix(true, true); o.pivot.traverse((k) => {
      if (!k.isMesh) return;
      const q = k.geometry.attributes.position;
      for (let i = 0; i < q.count; i += 2) { v.fromBufferAttribute(q, i).applyMatrix4(k.matrixWorld); if (Math.abs(v.x - pts[0].x) > 0.3) continue; for (const p of pts) { const d = p.distanceTo(v); if (d < best) { best = d; on = o; } } }
    }); }
    if (on) on.pivot.attach(m.mesh);
  }
}
export function moveOpenings(list, dt) {
  for (const p of list) {
    if (Math.abs(p.want - p.a) < 0.0005) continue;
    p.a += Math.sign(p.want - p.a) * Math.min(Math.abs(p.want - p.a), dt * 1.5);        // about two thirds of a second to open
    const t = p.a * p.a * (3 - 2 * p.a);
    p.pivot.quaternion.setFromAxisAngle(p.axis, p.max * t);
  }
}

/** Lamps on cars you supplied: the model's own lamp surfaces glow when lit and go back to exactly what the file says when off. */
const LAMP = [["reverse", /reverse/i], ["brake", /^(?!glass).*(tail_?light|thirdlight|brake_?light|rearlight|lens_backface_red)|emissive_ID_rear|red_glass|^r_light_int$/i],
  ["head", /^(?!glass).*(head_?light)|^f_light_int$|^f_bulb$/i], ["panel", /gauge_emissive|^screen$|^stereo$|^SW_E$|^Int_E$/i]];
const GLOW = { reverse: [new THREE.Color(1, 1, 1), 2.5], brake: [new THREE.Color(1, 0.035, 0.02), 5], tail: [new THREE.Color(1, 0.035, 0.02), 0.9], head: [new THREE.Color(1, 0.95, 0.85), 8], panel: [new THREE.Color(1, 1, 1), 0.9], turn: [new THREE.Color(1, 0.45, 0.02), 5] };
export function rigLamps(model, named = {}) {
  const made = new Map(), out = [], extra = Object.entries(named).map(([k, is]) => [k, new RegExp(is)]);
  let where = "";
  const swap = (m0) => {
    const kind = { Lamp_front: "head", Lamp_rear: "brake", Turn_L: "turnL", Turn_R: "turnR" }[where] || [...extra, ...LAMP].find(([, is]) => is.test(m0.name))?.[0];
    if (!kind || !m0.emissive) return m0;
    const m = m0, id = where + m.uuid;
    if (!made.has(id)) {
      const k = m.clone(), dark = k.emissive.getHex() === 0;
      if (dark && !k.emissiveMap) k.emissiveMap = k.map;                       // unlit it is black either way
      made.set(id, k);                                                        // (a big cover glass only glimmers: the lamp behind it is what shines)
      out.push({ m: k, kind, was: k.emissive.clone(), wasI: k.emissiveIntensity, now: "", dim: kind === "head" && /lens/i.test(m.name) ? 0.05 : /^glass$/i.test(m.name) ? 0.35 : 1 });
    }
    return made.get(id);
  };
  model.traverse((o) => { if (!o.isMesh) return; where = /^(Lamp_|Turn_)/.test(o.parent?.name) ? o.parent.name : ""; o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material); });
  return out;
}
export function setLamps(list, { head, brake, reverse, left, right }) {
  for (const l of list) {
    const now = l.kind === "brake" ? (brake ? "brake" : head ? "tail" : "") : l.kind === "head" ? (head ? "head" : "") : l.kind === "panel" ? "panel" : l.kind === "turnL" ? (left ? "turn" : "") : l.kind === "turnR" ? (right ? "turn" : "") : reverse ? "reverse" : "";
    if (now === l.now) continue;
    l.now = now;
    if (now) { l.m.emissive.copy(GLOW[now][0]); l.m.emissiveIntensity = GLOW[now][1] * l.dim; } else { l.m.emissive.copy(l.was); l.m.emissiveIntensity = l.wasI; }
  }
}

/** Where a straight line from in front of (or behind) the car first touches it: a place for a small lamp. */
export function lampSpot(model, x, y, fromZ) {
  const hit = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), m = new THREE.Matrix4(), inv = new THREE.Matrix4().copy(model.matrixWorld).invert();
  let best = null;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count; m.multiplyMatrices(inv, o.matrixWorld);
    const e = m.elements, X = (i) => e[0] * p.getX(i) + e[4] * p.getY(i) + e[8] * p.getZ(i) + e[12];
    for (let t = 0; t < n; t += 3) {
      const i = ix ? ix.getX(t) : t, xa = X(i); if (Math.abs(xa - x) > 0.4) continue;
      a.fromBufferAttribute(p, i).applyMatrix4(m); if (Math.abs(a.y - y) > 0.4) continue;
      b.fromBufferAttribute(p, ix ? ix.getX(t + 1) : t + 1).applyMatrix4(m); c.fromBufferAttribute(p, ix ? ix.getX(t + 2) : t + 2).applyMatrix4(m);
      const d = (b.y - c.y) * (a.x - c.x) + (c.x - b.x) * (a.y - c.y); if (Math.abs(d) < 1e-9) continue;
      const u = ((b.y - c.y) * (x - c.x) + (c.x - b.x) * (y - c.y)) / d, v = ((c.y - a.y) * (x - c.x) + (a.x - c.x) * (y - c.y)) / d;
      if (u < 0 || v < 0 || u + v > 1) continue;
      const z = u * a.z + v * b.z + (1 - u - v) * c.z;
      if (best === null || (fromZ > 0 ? z > best : z < best)) best = z;
    }
  });
  return best === null ? null : hit.set(x, y, best);
}

/** The windscreen as a surface: which way it faces (n), and how high it stands above a flat plane, point by point. Null if there is none. */
export function windscreen(model) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m = new THREE.Matrix4(), all = [], e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  const top = new THREE.Box3().setFromObject(model).applyMatrix4(inv).max.y;
  model.traverse((o) => {
    if (!o.isMesh || o.visible === false || Array.isArray(o.material)) return;
    const k = o.material, clear = k.transparent || k.opacity < 1 || k.transmission > 0 || /glass|wind/i.test(k.name);
    if (!clear || /lens|light|lamp|led|badge|emblem|mirror|^screen|:screen|shadow/i.test(k.name)) return;
    m.multiplyMatrices(inv, o.matrixWorld);
    const g = o.geometry, p = g.attributes.position, ix = g.index, n = (ix || p).count, P = [], id = [], up = [], seen = new Map(), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m), q = Math.round(v.x * 2000) + "," + Math.round(v.y * 2000) + "," + Math.round(v.z * 2000); P.push(v); let s = seen.get(q); if (s === undefined) { seen.set(q, s = up.length); up.push(s); } id.push(s); }
    const bits = new Map();
    for (let t = 0; t < n; t += 3) {
      const [a, b, c] = [0, 1, 2].map((q) => (ix ? ix.getX(t + q) : t + q)), A = P[a], B = P[b], C = P[c], N = e1.subVectors(B, A).cross(e2.subVectors(C, A)), area = N.length() / 2; if (area < 1e-9) continue;
      N.divideScalar(area * 2); if (N.y < 0) N.negate();
      if (N.y < 0.12 || N.z < 0.12 || Math.abs(N.x) > 0.75 || (A.y + B.y + C.y) / 3 < top * 0.5 || (A.z + B.z + C.z) / 3 < -0.6) continue;
      const r = root(id[a]); up[root(id[b])] = r; up[root(id[c])] = root(r); bits.set(t, { id: id[a], A, B, C, N: N.clone(), area });
    }
    const groups = new Map(); for (const b of bits.values()) { const r = root(b.id); let q = groups.get(r); if (!q) groups.set(r, q = { tris: [], area: 0, box: new THREE.Box3() }); q.tris.push(b); q.area += b.area; q.box.expandByPoint(b.A).expandByPoint(b.B).expandByPoint(b.C); }
    all.push(...groups.values());
  });
  const best = all.filter((q) => q.box.max.x - q.box.min.x > 0.6 && Math.abs(q.box.max.x + q.box.min.x) < 0.3).sort((a, b) => b.area - a.area)[0]; if (!best || best.area < 0.25) return null;
  const n = new THREE.Vector3(), c = best.box.getCenter(new THREE.Vector3()); for (const t of best.tris) n.addScaledVector(t.N, t.area); n.x = 0; n.normalize();
  const U = new THREE.Vector3(1, 0, 0), V = new THREE.Vector3().crossVectors(n, U).normalize(); if (V.y < 0) V.negate();
  const CELL = 0.02, NU = 100, NV = 100, H = new Float32Array(NU * NV).fill(NaN), uv = (p) => { const d = p.clone().sub(c); return [d.dot(U) / CELL + NU / 2, d.dot(V) / CELL + NV / 2, d.dot(n)]; };
  for (const t of best.tris) {
    const [a, b, d] = [uv(t.A), uv(t.B), uv(t.C)], D = (b[1] - d[1]) * (a[0] - d[0]) + (d[0] - b[0]) * (a[1] - d[1]); if (Math.abs(D) < 1e-9) continue;
    for (let i = Math.max(0, Math.floor(Math.min(a[0], b[0], d[0]))); i <= Math.min(NU - 1, Math.ceil(Math.max(a[0], b[0], d[0]))); i++) for (let j = Math.max(0, Math.floor(Math.min(a[1], b[1], d[1]))); j <= Math.min(NV - 1, Math.ceil(Math.max(a[1], b[1], d[1]))); j++) {
      const s = ((b[1] - d[1]) * (i - d[0]) + (d[0] - b[0]) * (j - d[1])) / D, q = ((d[1] - a[1]) * (i - d[0]) + (a[0] - d[0]) * (j - d[1])) / D, w = 1 - s - q; if (s < -0.02 || q < -0.02 || w < -0.02) continue;
      const h = s * a[2] + q * b[2] + w * d[2], k = j * NU + i; if (!(H[k] >= h)) H[k] = h;
    }
  }
  const at = (i, j) => (i < 0 || j < 0 || i >= NU || j >= NV ? NaN : H[j * NU + i]);
  /** How far a point stands off the glass; NaN beside it. */
  const off = (p) => { const [a, b, w] = uv(p), i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j; const h = (at(i, j) * (1 - f) + at(i + 1, j) * f) * (1 - g) + (at(i, j + 1) * (1 - f) + at(i + 1, j + 1) * f) * g; return w - (Number.isNaN(h) ? at(Math.round(a), Math.round(b)) : h); };
  const facing = (p, r) => { const s = new THREE.Vector3(); for (const t of best.tris) if (e1.copy(t.A).add(t.B).add(t.C).divideScalar(3).distanceTo(p) < r) s.addScaledVector(t.N, t.area); return s.lengthSq() > 1e-6 ? s.normalize() : n.clone(); };
  /** Height at (u, v) metres across and up the glass from its middle, and the lowest and highest glass at u. */
  const height = (u, v) => at(Math.round(u / CELL + NU / 2), Math.round(v / CELL + NV / 2));
  const edge = (u) => { for (let j = 0; j < NV; j++) { const h = at(Math.round(u / CELL + NU / 2), j); if (!Number.isNaN(h)) return (j - NV / 2) * CELL; } return NaN; };
  const roof = (u) => { for (let j = NV - 1; j >= 0; j--) { const h = at(Math.round(u / CELL + NU / 2), j); if (!Number.isNaN(h)) return (j - NV / 2) * CELL; } return NaN; };
  return { n, U, V, c, tris: best.tris, box: best.box, off, facing, height, edge, roof };
}

const WIPER_BLACK = new THREE.MeshStandardMaterial({ name: "Wiper", color: "#0c0d0f", roughness: 0.58, metalness: 0.1 }), WIPER_RUBBER = new THREE.MeshStandardMaterial({ name: "Wiper_rubber", color: "#060606", roughness: 0.92 });
/** A run of four-sided rings along x as one solid: each ring is [x, y0, y1, halfWidthBelow, halfWidthAbove, z]. */
function strip(rings) {
  const P = [], q = (a, b, c, d) => P.push(...a, ...b, ...c, ...a, ...c, ...d), ring = ([x, y0, y1, b, t, z = 0]) => [[x, y0, z - b], [x, y0, z + b], [x, y1, z + t], [x, y1, z - t]], L = rings.map(ring);
  for (let i = 0; i + 1 < L.length; i++) for (let k = 0; k < 4; k++) { const n = (k + 1) % 4; q(L[i][k], L[i][n], L[i + 1][n], L[i + 1][k]); }
  q(L[0][3], L[0][2], L[0][1], L[0][0]); const e = L[L.length - 1]; q(e[0], e[1], e[2], e[3]);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
}
/** New wipers for a car whose own ones are only a stub under a bar: spindle, tapered arm and a long bent blade, laid along the foot of its glass. `seats`: where the old ones stood. */
/** `apart`: a bonnet scoop stands in the middle, so each arm sits beside it and its blade points outwards. */
function makeWipers(glass, seats, apart) {
  const flat = (p) => { const d = p.clone().sub(glass.c); return [d.dot(glass.U), d.dot(glass.V), d.dot(glass.n)]; }, solid = (u, v, w) => glass.c.clone().addScaledVector(glass.U, u).addScaledVector(glass.V, v).addScaledVector(glass.n, w);
  let half = 0; for (let u = 0; u < 0.95; u += 0.02) { if (!(glass.edge(u) < glass.edge(0) + 0.3)) break; half = u; } if (half < 0.4) return [];
  const [su, sv, sw] = flat(seats[0]), lift = Math.max(0, sv - glass.edge(su)), rise = sw - glass.height(su, Math.max(sv, glass.edge(su) + 0.02)) || 0, foot = (u) => glass.edge(u) + lift + 0.03, out = [];
  for (const [u, far, side = 1] of apart ? [[-0.23, 0.74, 1], [0.23, 0.74, -1]] : seats.length > 1 ? [[half * 0.6, 0.92], [-half * 0.1, 0.84]] : [[su, 1.02]]) {
    const v = glass.edge(u) + lift, hinge = solid(u, v, glass.height(u, Math.max(v, glass.edge(u) + 0.02)) + Math.max(-0.01, Math.min(0.02, rise)));
    let reach = Math.min(half * far, glass.roof(u) - v - 0.05), th = 0, ok = false;
    for (; reach > 0.3 && !ok; reach *= ok ? 1 : 0.96) for (th = -0.15; th < 0.9 && !ok; th += 0.02) { ok = true; for (let s = 0.3; s <= 1.001 && ok; s += 0.05) { const x = u - side * Math.cos(th) * s * reach, y = v + Math.sin(th) * s * reach; if (!(y > foot(x)) || Number.isNaN(glass.height(x, y))) ok = false; } }
    if (!ok) continue;
    const axis = glass.facing(hinge.clone().addScaledVector(glass.V, reach * 0.55), reach * 0.6), dir = new THREE.Vector3().addScaledVector(glass.U, -side * Math.cos(th)).addScaledVector(glass.V, Math.sin(th)); dir.addScaledVector(axis, -dir.dot(axis)).normalize();
    // how far the middle of the glass stands above a straight blade, on average over the sweep
    const b0 = reach * 0.24, sag = []; for (let a = 0.1; a < 1.9; a += 0.15) { const h = [b0, (b0 + reach) / 2, reach].map((s) => glass.height(u - side * Math.cos(th + a) * s, v + Math.sin(th + a) * s)); if (!h.some(Number.isNaN)) sag.push(h[1] - (h[0] + h[2]) / 2); }
    const bow = sag.length ? Math.max(0, Math.min(0.03, sag.reduce((x, y) => x + y, 0) / sag.length)) : 0, N = 18, t = (i) => -1 + 2 * i / N, X = (i) => b0 + (reach - b0) * i / N, Y = (i) => bow * (1 - t(i) ** 2), slim = (i) => 0.45 + 0.55 * Math.sqrt(Math.max(0, 1 - Math.abs(t(i)) ** 5));
    const at = reach * 0.62, top = bow + 0.019, spine = [], rubber = [], arm = []; for (let i = 0; i <= N; i++) { spine.push([X(i), Y(i) + 0.006, Y(i) + 0.006 + 0.008 * slim(i), 0.0065 * slim(i) + 0.001, 0.0025]); rubber.push([X(i), Y(i), Y(i) + 0.0065, 0.0012, 0.003]); }
    for (let i = 0; i <= 8; i++) { const k = i / 8; arm.push([at * k, 0.012 + (top - 0.014) * k + 0.008 * Math.sin(Math.PI * k), 0.021 + (top - 0.017) * k + 0.007 * Math.sin(Math.PI * k), 0.011 - 0.006 * k, 0.008 - 0.004 * k]); }
    const hub = new THREE.CylinderGeometry(0.0125, 0.016, 0.034, 20).toNonIndexed(); hub.translate(0, 0.009, 0); hub.deleteAttribute("uv");
    const clip = strip([[at - 0.03, bow + 0.008, top + 0.003, 0.0085, 0.005], [at + 0.03, bow + 0.008, top, 0.0085, 0.005]]);
    const frame = new THREE.Matrix4().makeBasis(dir, axis, new THREE.Vector3().crossVectors(dir, axis)).setPosition(hinge), parts = [[strip(spine), WIPER_BLACK], [strip(arm), WIPER_BLACK], [hub, WIPER_BLACK], [clip, WIPER_BLACK], [strip(rubber), WIPER_RUBBER]].map(([g, k]) => { g.applyMatrix4(frame); return new THREE.Mesh(g, k); });
    out.push({ made: parts, hinge, pts: parts.flatMap((o) => { const A = o.geometry.attributes.position; return Array.from({ length: A.count }, (_, i) => new THREE.Vector3().fromBufferAttribute(A, i)); }) });
  }
  return out;
}

/** Wipers: each arm is split off the bodywork, turns about its spindle square to the glass, stays on the glass over its curve, and stops
    at the glass's edge. `named` (your own cars): one { parts: [[x0,y0,z0,x1,y1,z1], …], hinge: [x,y,z] } per wiper, as their files
    don't say which pieces are one: every piece that lies inside one of those boxes is part of it. */
const v3 = new THREE.Vector3();
export function rigWipers(model, named, name) {
  const apart = name === "hammerhead";
  const glass = windscreen(model); model.userData.screen = glass; if (!glass) return [];
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m = new THREE.Matrix4(), bits = [], boxes = named?.flatMap((w, i) => w.parts.map((b) => Object.assign(new THREE.Box3(new THREE.Vector3(...b.slice(0, 3)), new THREE.Vector3(...b.slice(3))).expandByScalar(0.0015), { of: i })));
  if (named && !named.length) return [];
  const list = [], twin = []; model.traverse((o) => { if (!o.isMesh || Array.isArray(o.material)) return; const n = o.name + " " + (o.parent?.name || ""); if (/WindshieldWipers\d*$/.test(o.name)) twin.push(o); if (named ? !/^(Wheel|Steering)/.test(o.parent?.name || "") : o.material.name === "Wiper" || (/wiper/i.test(n) && !/base/i.test(n))) list.push(o); });
  for (const o of list) {
    const g = o.geometry, p = g.attributes.position, ix = g.index, n = (ix || p).count; m.multiplyMatrices(inv, o.matrixWorld);
    if (boxes) { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox.clone().applyMatrix4(m); if (!boxes.some((q) => q.intersectsBox(b))) continue; }
    // joined pieces: corners at the same place belong together
    const at = new Map(), up = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, id = [], pts = [];
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m), k = Math.round(v.x * 5000) + "," + Math.round(v.y * 5000) + "," + Math.round(v.z * 5000); let s = at.get(k); if (s === undefined) { at.set(k, s = up.length); up.push(s); } id.push(s); pts.push(v); }
    const T = (t) => (ix ? ix.getX(t) : t), here = new Map();
    for (let t = 0; t < n; t += 3) { const a = root(id[T(t)]); up[root(id[T(t + 1)])] = a; up[root(id[T(t + 2)])] = root(a); }
    for (let t = 0; t < n; t += 3) { const k = root(id[T(t)]); let b = here.get(k); if (!b) here.set(k, b = { o, T, tris: [], pts, box: new THREE.Box3() }); b.tris.push(t); for (let q = 0; q < 3; q++) b.box.expandByPoint(pts[T(t + q)]); }
    bits.push(...here.values());
  }
  const below = (b) => { let hi = -Infinity; for (const t of b.tris) for (let k = 0; k < 3; k++) { const h = glass.off(b.pts[b.T(t + k)]); if (Number.isNaN(h)) return false; if (h > hi) hi = h; } return hi < -0.006; };      // dashboard vents under the glass are no wiper
  let arms;
  if (twin.length && !named) {                               // two blades on one double arm (Apex and its sisters): one piece, on the spindle at its outer end
    const mine = bits.filter((b) => twin.includes(b.o) && b.box.min.z > 1 && b.box.max.z < 1.5 && b.box.min.y > 0.6), last = mine.reduce((x, b) => (!x || b.box.max.x > x.box.max.x ? b : x), null);
    arms = last ? [{ bits: mine, hinge: last.box.getCenter(new THREE.Vector3()) }] : [];
  } else if (boxes) {
    arms = named.map((w) => ({ bits: [], hinge: new THREE.Vector3(...w.hinge), after: w.after }));
    for (const b of bits) { const q = boxes.filter((k) => k.containsBox(b.box)).sort((k, l) => k.getSize(v3).length() - l.getSize(v3).length())[0]; if (q && !below(b)) arms[q.of].bits.push(b); }
  }
  else {
    arms = []; const near = (a, b) => a.box.clone().expandByScalar(0.012).intersectsBox(b.box);                 // bits that touch make one arm
    for (const b of bits) { const hit = arms.filter((a) => a.bits.some((q) => near(q, b))), one = { bits: [b] }; for (const h of hit) { one.bits.push(...h.bits); arms.splice(arms.indexOf(h), 1); } arms.push(one); }
  }
  arms = arms.filter((a) => a.bits.length).map((a) => { const box = new THREE.Box3(); a.bits.forEach((b) => box.union(b.box)); return { ...a, box, s: box.getSize(new THREE.Vector3()) }; });
  if (!boxes && !twin.length) arms = arms.filter((a) => a.s.length() > 0.28 && a.s.x < 1.1 && a.box.max.z > 0 && a.box.getCenter(new THREE.Vector3()).distanceTo(glass.c) < 1.3);
  let old = [];
  if (!arms.length && !boxes && !twin.length) {              // the file has only loose bits of a wiper (Titan): a proper pair at the foot of the glass
    const v = glass.edge(0) + 0.015, foot = glass.c.clone().addScaledVector(glass.V, v).addScaledVector(glass.n, glass.height(0, v + 0.02) || 0);
    arms = makeWipers(glass, [foot, foot.clone()], apart);
    if (arms.length && bits.length) old = [{ bits }];
  }
  if (!arms.length || arms.length > 3) return [];
  if (!boxes && !twin.length && !arms[0].made) {
    const seats = arms.map((a) => {                            // the foot of the old stub: the point furthest from the line of its blade
      const P = a.bits.flatMap((b) => b.tris.flatMap((t) => [0, 1, 2].map((k) => b.pts[b.T(t + k)]))), far = (o) => P.reduce((x, p) => (p.distanceToSquared(o) > x.distanceToSquared(o) ? p : x), P[0]), A = far(P[0]), B = far(A), L = new THREE.Line3(A, B), c = new THREE.Vector3();
      return P.reduce((x, p) => { const d = L.closestPointToPoint(p, false, c).distanceTo(p); return d > x[1] ? [p, d] : x; }, [A, 0])[0].clone();
    }).sort((a, b) => a.x - b.x), made = makeWipers(glass, seats, apart);
    if (made.length) { old = arms; arms = made; }
  }
  const out = [], q = new THREE.Quaternion(), q2 = new THREE.Quaternion(), v = new THREE.Vector3();
  for (const a of arms) {
    const used = a.pts || []; if (!a.pts) for (const b of a.bits) for (const t of b.tris) for (let k = 0; k < 3; k++) used.push(b.pts[b.T(t + k)]);
    if (!a.hinge) {                                          // the spindle: the end further down the screen
      const mid = used.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(used.length), far = used.reduce((x, p) => (p.distanceToSquared(mid) > x.distanceToSquared(mid) ? p : x), used[0]), other = used.reduce((x, p) => (p.distanceToSquared(far) > x.distanceToSquared(far) ? p : x), used[0]);
      const L = far.distanceTo(other), end = (e) => { const l = used.filter((p) => p.distanceTo(e) < L * 0.06); return l.reduce((s, p) => s.add(p), new THREE.Vector3()).divideScalar(l.length); }, A = end(far), B = end(other);
      a.hinge = A.dot(glass.V) < B.dot(glass.V) ? A : B;
    }
    const tip = used.reduce((x, p) => (p.distanceToSquared(a.hinge) > x.distanceToSquared(a.hinge) ? p : x), used[0]).clone(), reach = tip.distanceTo(a.hinge);
    const mid = a.hinge.clone().addScaledVector(glass.V, reach * 0.55), axis = glass.facing(mid, reach * 0.6), dir = tip.clone().sub(a.hinge), inPlane = dir.clone().addScaledVector(axis, -dir.dot(axis)).normalize();
    const upright = inPlane.dot(glass.V) > 0.85, across = new THREE.Vector3().crossVectors(axis, inPlane), sweep = across.dot(glass.V) > 0 ? 1 : -1, outer = [...new Map(used.filter((p) => p.distanceTo(a.hinge) > reach * 0.45).map((p) => [`${Math.round(p.x * 500)},${Math.round(p.y * 500)},${Math.round(p.z * 500)}`, p])).values()].sort((p, q) => p.dot(axis) - q.dot(axis));
    // the rubber edge decides where the blade touches: for every centimetre of length, its lowest points
    const slots = new Map(); for (const p of outer) { const k = Math.round(p.distanceTo(a.hinge) * 100), s = slots.get(k); if (!s) slots.set(k, [p]); else if (s.length < 6) s.push(p); }
    const blade = [...slots.values()].flat();
    // a small tilt at every angle keeps the blade on the curved glass
    const poses = (sign) => {
      const tilt = a.made ? [] : [0]; let on = false, last = 0, d = 0;
      for (let k = a.made ? 0 : 1; k <= 44; k++) {
        const ang = k * 0.05; let hits = 0; const D0 = d;
        for (let it = 0; it < 4; it++) {
          q.setFromAxisAngle(axis, sign * ang).multiply(q2.setFromAxisAngle(across, -d)); let low = Infinity, r = reach; hits = 0;
          for (const p of blade) { const h = glass.off(v.copy(p).sub(a.hinge).applyQuaternion(q).add(a.hinge)); if (Number.isNaN(h)) continue; hits++; if (h < low) { low = h; r = v.distanceTo(a.hinge); } }
          if (!hits) break; d = Math.max(-0.35, Math.min(0.35, d + (0.002 - low) / r));
        }
        const share = hits / blade.length; if (share > 0.97) on = true; if (on && share < 0.9) { d = D0; break; } if (!on && k > 24) break;
        tilt.push(d); last = ang; if (last > (apart ? 1.4 : arms.length > 1 ? 1.75 : 2.1)) break;
      }
      return { tilt, max: on ? Math.max(0, last - 0.05) : 0 };
    };
    out.push({ a, axis, across, sweep, upright, go: poses(sweep), back: upright ? poses(-sweep) : null, reach, tip, after: a.after || 1 });
  }
  const same = out.length > 1 && out.every((w) => w.sweep === out[0].sweep); if (same) { const least = Math.min(...out.map((w) => w.go.max)); if (least > 1) for (const w of out) w.go.max = least; }
  const taken = new Map(); for (const a of old.length ? old : out.map((w) => w.a)) for (const b of a.bits || []) { let s = taken.get(b.o); if (!s) taken.set(b.o, s = new Set()); b.tris.forEach((t) => s.add(t)); }
  const piece = (g, T, tris) => { const k = new THREE.BufferGeometry(); for (const [name, A] of Object.entries(g.attributes)) { const d = new Float32Array(tris.length * 3 * A.itemSize); let w = 0; for (const t of tris) for (let c = 0; c < 3; c++) for (let e = 0; e < A.itemSize; e++) d[w++] = A.getComponent(T(t + c), e); k.setAttribute(name, new THREE.BufferAttribute(d, A.itemSize)); } return k; };
  for (const w of out) {
    const pivot = w.pivot = new THREE.Group(); pivot.name = "Wiper_arm"; pivot.position.copy(w.a.hinge); model.add(pivot); pivot.updateMatrixWorld(true);
    if (w.a.made) for (const o of w.a.made) { o.name = "Wiper_part"; model.add(o); o.updateMatrixWorld(true); pivot.attach(o); }
    else for (const o of new Set(w.a.bits.map((b) => b.o))) {
      const mine = w.a.bits.filter((b) => b.o === o), arm = new THREE.Mesh(piece(o.geometry, mine[0].T, mine.flatMap((b) => b.tris)), o.material); arm.name = "Wiper_part";
      arm.applyMatrix4(m.multiplyMatrices(inv, o.matrixWorld)); model.add(arm); arm.updateMatrixWorld(true); pivot.attach(arm); arm.castShadow = false;
    }
    delete w.a;
  }
  for (const [o, gone] of taken) {                            // what is left stays where it is
    const g = o.geometry, ix = g.index, n = (ix || g.attributes.position).count, rest = [], T = (t) => (ix ? ix.getX(t) : t); for (let t = 0; t < n; t += 3) if (!gone.has(t)) rest.push(T(t), T(t + 1), T(t + 2));
    const k = new THREE.BufferGeometry(); for (const name in g.attributes) k.setAttribute(name, g.attributes[name]); k.setIndex(rest); k.userData.mine = true; o.geometry = k;
  }
  return out;
}
const wq = new THREE.Quaternion();
export function moveWipers(list, phase) {
  for (const w of list) {
    let p = w.go, sign = w.sweep, a = Math.pow((1 - Math.cos(phase)) / 2, w.after) * p.max;                  // `after`: of two that cross, the lower one follows the upper
    if (w.upright) { const s = Math.sin(phase); if (s < 0) { p = w.back; sign = -sign; } a = Math.abs(s) * p.max; }         // one that rests in the middle sweeps to both sides
    w.now = p === w.back ? -a : a;
    const k = a / 0.05, i = Math.min(p.tilt.length - 1, Math.floor(k)), j = Math.min(p.tilt.length - 1, i + 1), d = p.tilt[i] + (p.tilt[j] - p.tilt[i]) * (k - i);
    w.pivot.quaternion.setFromAxisAngle(w.axis, sign * a).multiply(wq.setFromAxisAngle(w.across, -d));
  }
}

/** Finds a steering wheel nobody named: a ring 30 to 43 cm across, in front of a front seat, tilted like a wheel. Returns the triangles that belong to it. */
export function findWheel(W, at) {
  const out = new Map(); let named = false;
  W.traverse((o) => { if (o.isMesh && partKind(o) === "steer") named = true; });
  if (named && !at) return out;
  const bits = [], a = new THREE.Vector3(), zone = new THREE.Box3(new THREE.Vector3(-0.72, 0.4, -0.45), new THREE.Vector3(0.72, 1.12, 0.95)), box = new THREE.Box3();
  W.updateMatrixWorld(true);
  W.traverse((o) => {
    if (!o.isMesh) return;
    const g = o.geometry, p = g.attributes.position, ix = g.index, n = (ix || p).count; if (!box.setFromObject(o).intersectsBox(zone)) return;
    const ids = new Map(), up = [], where = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, tris = [];
    for (let t = 0; t < n; t += 3) {
      const c = [];
      for (let k = 0; k < 3; k++) {
        a.fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(o.matrixWorld);
        if (!zone.containsPoint(a)) break;
        const key = (Math.round((a.x + 1) * 1000) * 4096 + Math.round(a.y * 1000)) * 4096 + Math.round((a.z + 1) * 1000);
        let id = ids.get(key); if (id === undefined) { ids.set(key, id = up.length); up.push(id); where.push(a.x, a.y, a.z); }
        c.push(id);
      }
      if (c.length < 3) continue;
      const r = root(c[0]); up[root(c[1])] = r; up[root(c[2])] = root(r); tris.push(t / 3, c[0]);
    }
    const mine = new Map();
    for (let k = 0; k < tris.length; k += 2) { const r = root(tris[k + 1]); (mine.get(r) || mine.set(r, { o, tris: [], box: new THREE.Box3() }).get(r)).tris.push(tris[k]); }
    for (let i = 0; i < up.length; i++) { const b = mine.get(root(i)); if (b) b.box.expandByPoint(a.fromArray(where, i * 3)); }
    for (const b of mine.values()) { b.s = b.box.getSize(new THREE.Vector3()); b.c = b.box.getCenter(new THREE.Vector3()); bits.push(b); }
  });
  const mark = (inside) => { for (const b of bits) if (inside.containsBox(b.box)) { let f = out.get(b.o); if (!f) out.set(b.o, f = new Uint8Array((b.o.geometry.index || b.o.geometry.attributes.position).count / 3)); for (const t of b.tris) f[t] = 1; } return out; };
  if (at) return mark(new THREE.Box3(new THREE.Vector3(at[0], at[1], at[2]), new THREE.Vector3(at[3], at[4], at[5])));      // a wheel that isn't a ring: where it is, from cars.json
  const ring = bits.filter((b) => b.s.x > 0.3 && b.s.x < 0.43 && Math.hypot(b.s.y, b.s.z) > 0.28 && Math.hypot(b.s.y, b.s.z) < 0.46 && b.s.y > 0.2 && b.s.z < 0.28 && Math.abs(b.c.x) > 0.2 && Math.abs(b.c.x) < 0.52 && b.tris.length > 100)
    .sort((x, y) => Math.abs(x.s.x - 0.365) + x.s.z * 0.3 - Math.abs(y.s.x - 0.365) - y.s.z * 0.3)[0];
  if (!ring) return out;
  const inside = ring.box.clone().expandByScalar(0.012);
  for (const b of bits) if (inside.containsBox(b.box)) { let f = out.get(b.o); if (!f) out.set(b.o, f = new Uint8Array((b.o.geometry.index || b.o.geometry.attributes.position).count / 3)); for (const t of b.tris) f[t] = 1; }
  return out;
}

/** Door mirrors on models that don't name their mirror glass: the loose, flat, backward-facing pane on each side; where the model has none,
    a pane laid on the back of the mirror housing. Corners are given in the car body's own space. */
export function mirrorPatches(model, body, size, inboard) {
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), m = new THREE.Matrix4(), v = [0, 1, 2].map(() => new THREE.Vector3()), e = new THREE.Vector3(), f = new THREE.Vector3(), bits = [];
  model.traverse((o) => {
    if (!o.isMesh || o.parent?.name?.startsWith("Wheel")) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix || p).count, ids = new Map(), up = [], flat = [], tris = [];
    const root = (up, i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, join = (up, c) => { const r = root(up, c[0]); up[root(up, c[1])] = r; up[root(up, c[2])] = root(up, r); };
    m.multiplyMatrices(inv, o.matrixWorld);
    for (let t = 0; t < n; t += 3) {
      const c = [];
      for (let k = 0; k < 3; k++) {
        v[k].fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(m);
        const mid = Math.abs(v[k].x) < size.x * 0.12 && v[k].y > size.y * 0.72;      // where the inside mirror hangs
        if ((!mid && Math.abs(v[k].x) < size.x * (inboard ? 0.2 : 0.33)) || v[k].y < size.y * 0.5 || v[k].y > size.y * 0.95 || v[k].z < -size.z * 0.25 || v[k].z > size.z * 0.06) break;
        const key = ((Math.round((v[k].x + 2) * 2000) * 8192) + Math.round(v[k].y * 2000)) * 16384 + Math.round((v[k].z + 3) * 2000);
        let id = ids.get(key); if (id === undefined) { ids.set(key, id = up.length); up.push(id); flat.push(id); }
        c.push(id);
      }
      if (c.length < 3) continue;
      join(up, c);
      f.crossVectors(e.subVectors(v[1], v[0]), f.subVectors(v[2], v[0]));
      const nz = Math.abs(f.z) / (f.length() || 1);
      if (nz > 0.7) join(flat, c);                          // glass moulded in one piece with its housing is told apart by facing backwards
      tris.push({ c: c[0], a: f.length() / 2, nz, p: v.map((q) => q.clone()) });
    }
    for (const [links, pane] of [[up, false], [flat, true]]) {
      const mine = new Map();
      for (const t of tris) {
        if (pane && t.nz <= 0.7) continue;
        const r = root(links, t.c); let b = mine.get(r); if (!b) { mine.set(r, b = { pane, area: 0, pts: [], box: new THREE.Box3() }); bits.push(b); }
        b.area += t.a; for (const q of t.p) { b.pts.push(q); b.box.expandByPoint(q); }
      }
    }
  });
  const out = {}, s = new THREE.Vector3();
  const inner = bits.filter((b) => { b.box.getSize(s); return b.pane && Math.abs(b.box.min.x + b.box.max.x) < 0.16 && b.box.max.x < size.x * 0.2 && b.box.min.x > -size.x * 0.2 && s.x > 0.14 && s.x < 0.34 && s.y > 0.03 && s.y < 0.11 && s.z < 0.1 && b.area > s.x * s.y * 0.55 && b.area < s.x * s.y * 1.5; })
    .sort((a, b) => b.box.max.z - a.box.max.z)[0];           // the one facing the driver
  if (inner) out.C = inner.pts;
  for (const side of ["L", "R"]) {
    const mine = bits.filter((b) => (b.box.min.x < 0 ? "L" : "R") === side), here = mine.filter((b) => Math.max(-b.box.min.x, b.box.max.x) > size.x * 0.4);
    const pane = (b) => { b.box.getSize(s); return b.pane && s.x > 0.08 && s.x < 0.34 && s.y > 0.05 && s.y < 0.26 && s.z < 0.14 && b.area > s.x * s.y * 0.5 && b.area < s.x * s.y * 1.5 && b.box.min.y > size.y * 0.55; };
    let panes = here.filter(pane);
    if (inboard) panes = mine.filter((b) => b.box.min.y > size.y * 0.66 && pane(b) && Math.abs(s.x - s.y) < 0.05);     // older cars: a small round one close to the windscreen
    if (panes.length) { out[side] = panes.sort((a, b) => b.area - a.area)[0].pts; continue; }
    // no pane: find the housing, the mirror-sized piece that reaches furthest out from the car
    const house = here.filter((b) => { b.box.getSize(s); return !b.pane && Math.max(-b.box.min.x, b.box.max.x) > size.x * 0.47 && b.box.max.z < size.z * 0.02 && b.box.min.y > size.y * 0.6 && s.x > 0.1 && s.x < 0.42 && s.y > 0.07 && s.y < 0.32 && s.z > 0.03 && s.z < 0.4; })
      .sort((a, b) => Math.max(Math.abs(b.box.min.x), Math.abs(b.box.max.x)) - Math.max(Math.abs(a.box.min.x), Math.abs(a.box.max.x)))[0];
    if (!house || inboard) continue;
    const { min, max } = house.box, rim = new Map();       // its rear outline, in 14 directions around the middle
    const out2 = side === "L" ? min.x : max.x, w = Math.min(max.x - min.x, 0.24), x0 = side === "L" ? out2 : out2 - w, x1 = x0 + w;
    const head = house.pts.filter((q) => q.x >= x0 && q.x <= x1), hb = new THREE.Box3().setFromPoints(head), mid = hb.getCenter(new THREE.Vector3());
    for (const q of head) { const k = Math.floor((Math.atan2(q.y - mid.y, q.x - mid.x) / Math.PI + 1) * 7) % 14, d = Math.hypot(q.x - mid.x, q.y - mid.y); if (!rim.has(k) || rim.get(k).d < d) rim.set(k, { d, q }); }
    if (rim.size < 8) continue;
    const ring = [...rim.entries()].sort((a, b) => a[0] - b[0]).map(([, r]) => new THREE.Vector3(mid.x + (r.q.x - mid.x) * 0.84, mid.y + (r.q.y - mid.y) * 0.84, hb.max.z + 0.004)), c = new THREE.Vector3(mid.x, mid.y, hb.max.z + 0.004);
    out[side] = ring.flatMap((q, i) => [c, q, ring[(i + 1) % ring.length]]);
    out[side].made = true;
  }
  return out.L || out.R || inboard ? out : { ...out, ...mirrorPatches(model, body, size, true) };
}

/** The flat screens inside a car (surface "Screens"): each one's middle, size and direction, in the car body's own space. */
export function screenPanels(model, body) {
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), m = new THREE.Matrix4(), out = [], e = new THREE.Vector3(), f = new THREE.Vector3();
  model.traverse((o) => {
    if (!o.isMesh || o.material?.name !== "Screens") return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix || p).count, ids = new Map(), up = [], at = [], tris = [];
    const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    m.multiplyMatrices(inv, o.matrixWorld);
    for (let t = 0; t < n; t += 3) {
      const c = [0, 1, 2].map((k) => {
        const q = new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(m), key = q.toArray().map((v) => Math.round(v * 1000)).join();
        if (!ids.has(key)) { ids.set(key, up.length); up.push(up.length); at.push(q); }
        return ids.get(key);
      });
      up[root(c[1])] = root(c[0]); up[root(c[2])] = root(c[0]); tris.push(c);
    }
    const mine = new Map();
    for (const c of tris) {
      const r = root(c[0]), b = mine.get(r) || mine.set(r, { pts: [], n: new THREE.Vector3() }).get(r), q = c.map((i) => at[i]);
      f.crossVectors(e.subVectors(q[1], q[0]), f.subVectors(q[2], q[0])); if (f.z < 0) f.negate();
      b.n.add(f); b.pts.push(...q);
    }
    for (const b of mine.values()) {
      const z = b.n.normalize(), x = new THREE.Vector3(0, 1, 0).cross(z).normalize(), y = new THREE.Vector3().crossVectors(z, x);
      const lo = [1e9, 1e9, -1e9], hi = [-1e9, -1e9, -1e9];
      for (const q of b.pts) { [x, y, z].forEach((a, i) => { const d = q.dot(a); if (i < 2) lo[i] = Math.min(lo[i], d); hi[i] = Math.max(hi[i], d); }); }
      const w = hi[0] - lo[0], h = hi[1] - lo[1];
      if (w < 0.08 || h < 0.05) continue;
      out.push({ w, h, turn: new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z)),
        at: new THREE.Vector3().addScaledVector(x, (lo[0] + hi[0]) / 2).addScaledVector(y, (lo[1] + hi[1]) / 2).addScaledVector(z, hi[2] + 0.003) });
    }
  });
  return out;
}

/* A door or lid for a car whose body was made in one piece. The body is split along the outline of the panel (corners in metres: z and y
   seen from the side, or x and z seen from above), in memory only: shut, the car looks exactly as its file says. The part that opens gets
   an inner side and edges, so it is a solid panel and not a thin sheet. Each outline must bulge outwards everywhere; a door and the window
   above it are two outlines that touch. */
const LINING = new THREE.MeshStandardMaterial({ name: "Panel_lining", color: "#17181a", roughness: 0.82, metalness: 0.1, side: THREE.DoubleSide });
export function cutPanel(model, { name, outlines, side = 0, deep = 0.22, from = -9, thick = 0.045, skip = /(?!)/ }) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), panel = new THREE.Group(); panel.name = name;
  const U = side ? 2 : 0, V2 = side ? 1 : 2, D = side ? 0 : 1, s = side || 1;                      // across, up, and the way the panel faces
  const shapes = outlines.map((outline) => {
    const turned = outline.reduce((a, [x, y], i) => { const [p, q] = outline[(i + 1) % outline.length]; return a + x * q - p * y; }, 0) < 0, pts = turned ? [...outline].reverse() : outline;
    return pts.map(([x, y], i) => { const [p, q] = pts[(i + 1) % pts.length], l = Math.hypot(p - x, q - y); return { a: -(q - y) / l, b: (p - x) / l, c: ((q - y) * x - (p - x) * y) / l }; });
  }), pts = outlines.flat();
  const lo = [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1]))], hi = [Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
  // how far out the skin reaches at each place over the panel: only what lies close under it belongs to the panel
  const N = 24, top = new Float32Array(N * N).fill(-9), cell = (u, w) => { const i = Math.floor((u - lo[0]) / (hi[0] - lo[0]) * N), j = Math.floor((w - lo[1]) / (hi[1] - lo[1]) * N); return i < 0 || j < 0 || i >= N || j >= N ? -1 : j * N + i; };
  const list = [];
  model.traverse((o) => { if (o.isMesh && !skip.test(o.name) && !/^(Wheel|Steering|Wiper|Door_|Bonnet|Boot|Engine)/.test(o.parent?.name || "") && !o.userData.lamp) list.push(o); });
  const read = (o) => { const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix || p).count, at = new Float32Array(p.count * 3); m4.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(m4).toArray(at, i * 3); return { at, n, id: (k) => (ix ? ix.getX(k) : k) }; };
  const seen = new Map();
  for (const o of list) {
    const r = read(o); seen.set(o, r);
    for (let t = 0; t < r.n; t += 3) {
      const c = [0, 1, 2].map((k) => r.id(t + k) * 3), g = (k, e) => r.at[c[k] + e], step = Math.min(12, 1 + Math.ceil(Math.max(Math.abs(g(1, U) - g(0, U)), Math.abs(g(2, U) - g(0, U)), Math.abs(g(1, V2) - g(0, V2)), Math.abs(g(2, V2) - g(0, V2))) / 0.05));
      for (let i = 0; i <= step; i++) for (let j = 0; j <= step - i; j++) { const a = i / step, b = j / step, w = 1 - a - b, mix = (e) => w * g(0, e) + a * g(1, e) + b * g(2, e), k = cell(mix(U), mix(V2)); if (k >= 0) top[k] = Math.max(top[k], s * mix(D)); }
    }
  }
  let outer = -9;
  for (let j = 0; j < N; j++) {                              // a mirror or handle stands out from the panel: the panel itself is as far out as most of its row
    const row = [...top.subarray(j * N, j * N + N)].filter((x) => x > -9).sort((a, b) => a - b); if (!row.length) continue;
    const mid = row[row.length >> 1]; outer = Math.max(outer, mid); for (let i = 0; i < N; i++) top[j * N + i] = Math.min(top[j * N + i], mid + 0.04);
  }
  const holds = (u, w) => shapes.some((lines) => lines.every((l) => l.a * u + l.b * w + l.c > -0.03));
  /** Loose fittings (mirrors, handles, badges) go whole with the panel or stay whole: 1 goes, 2 stays, 0 is bodywork to be split. */
  const fittings = ({ at, n, id }) => {
    const ids = new Map(), up = [], of = new Int32Array(n / 3), root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
    for (let t = 0; t < n; t += 3) { let r = -1; for (let k = 0; k < 3; k++) { const i = id(t + k) * 3, key = Math.round(at[i] * 1000) + "," + Math.round(at[i + 1] * 1000) + "," + Math.round(at[i + 2] * 1000); let q = ids.get(key); if (q === undefined) { ids.set(key, q = up.length); up.push(q); } q = root(q); if (r < 0) r = q; else up[q] = r; } of[t / 3] = r; }
    const box = new Map();
    for (let t = 0; t < of.length; t++) { const r = root(of[t]); let b = box.get(r); if (!b) box.set(r, b = new THREE.Box3()); for (let k = 0; k < 3; k++) b.expandByPoint(v.fromArray(at, id(t * 3 + k) * 3)); }
    const say = new Map(); for (const [r, b] of box) { const w = b.max.toArray(), l = b.min.toArray(), small = w[U] - l[U] < 0.42 && w[V2] - l[V2] < 0.34; say.set(r, !small ? 0 : (s > 0 ? l[D] : -w[D]) > outer - 0.34 && holds((w[U] + l[U]) / 2, (w[V2] + l[V2]) / 2) ? 1 : 2); }
    return (t) => say.get(root(of[t / 3]));
  };
  const skinT = [], edge = [];
  for (const o of list) {
    const { at, n, id } = seen.get(o), loose = fittings(seen.get(o)), A = Object.entries(o.geometry.attributes), sizes = A.map(([, a]) => a.itemSize), glass = /glass|window|windwo/i.test(o.material.name || "") || o.material.transparent;
    const keep = [], go = []; let touched = false;
    const corner = (i) => ({ p: [at[i * 3], at[i * 3 + 1], at[i * 3 + 2]], a: A.map(([, a]) => { const r = []; for (let e = 0; e < a.itemSize; e++) r.push(a.getComponent(i, e)); return r; }) });
    const between = (x, y, t) => ({ p: x.p.map((q, e) => q + (y.p[e] - q) * t), a: x.a.map((r, k) => r.map((q, e) => q + (y.a[k][e] - q) * t)) });
    const fan = (poly, to) => { for (let i = 2; i < poly.length; i++) to.push(poly[0], poly[i - 1], poly[i]); };
    for (let t = 0; t < n; t += 3) {
      const i0 = id(t), i1 = id(t + 1), i2 = id(t + 2), is = loose(t); if (is) { (is === 1 ? go : keep).push(corner(i0), corner(i1), corner(i2)); touched ||= is === 1; continue; }
      const three = [i0, i1, i2], mean = (e) => (at[i0 * 3 + e] + at[i1 * 3 + e] + at[i2 * 3 + e]) / 3;
      const out = Math.max(...three.map((i) => at[i * 3 + U])) < lo[0] || Math.min(...three.map((i) => at[i * 3 + U])) > hi[0] || Math.max(...three.map((i) => at[i * 3 + V2])) < lo[1] || Math.min(...three.map((i) => at[i * 3 + V2])) > hi[1];
      const k = out ? -1 : cell(Math.min(hi[0] - 1e-4, Math.max(lo[0], mean(U))), Math.min(hi[1] - 1e-4, Math.max(lo[1], mean(V2))));
      if (out || k < 0 || s * mean(D) < Math.max(from, top[k] - deep)) { keep.push(corner(i0), corner(i1), corner(i2)); continue; }
      let left = [three.map(corner)];
      for (const lines of shapes) { const next = []; for (let poly of left) {
      for (const l of lines) {
        const d = poly.map((q) => l.a * q.p[U] + l.b * q.p[V2] + l.c), inn = [], rest = [];
        for (let i = 0; i < poly.length; i++) {
          const j = (i + 1) % poly.length;
          (d[i] >= 0 ? inn : rest).push(poly[i]);
          if ((d[i] >= 0) !== (d[j] >= 0)) { const x = between(poly[i], poly[j], d[i] / (d[i] - d[j])); x.cut = l; inn.push(x); rest.push(x); }
        }
        if (rest.length > 2) next.push(rest);
        poly = inn; if (poly.length < 3) break;
      }
      if (poly.length < 3) continue;
      touched = true; fan(poly, go);
      if (!glass && s * mean(D) > top[k] - 0.05) { fan(poly, skinT); for (let i = 0; i < poly.length; i++) { const x = poly[i], y = poly[(i + 1) % poly.length]; if (lines.some((l) => Math.abs(l.a * x.p[U] + l.b * x.p[V2] + l.c) < 1e-4 && Math.abs(l.a * y.p[U] + l.b * y.p[V2] + l.c) < 1e-4) && shapes.filter((q) => q.every((l) => l.a * (x.p[U] + y.p[U]) / 2 + l.b * (x.p[V2] + y.p[V2]) / 2 + l.c > -2e-3)).length < 2) edge.push(x.p, y.p); } }
      } left = next; }
      for (const poly of left) fan(poly, keep);
    }
    if (!touched) continue;
    const build = (c) => { const g = new THREE.BufferGeometry(); A.forEach(([key, a], k) => { const f = new Float32Array(c.length * sizes[k]); c.forEach((q, i) => f.set(q.a[k], i * sizes[k])); g.setAttribute(key, new THREE.BufferAttribute(f, sizes[k])); }); return g; };
    const part = new THREE.Mesh(build(go), o.material); part.name = name + "_part"; part.castShadow = o.castShadow; part.receiveShadow = o.receiveShadow;
    m4.multiplyMatrices(inv, o.matrixWorld).decompose(part.position, part.quaternion, part.scale); panel.add(part);
    if (keep.length) o.geometry = build(keep); else o.removeFromParent();
  }
  if (!panel.children.length) return null;
  const P = [], push = (p, back) => { const q = [...p]; if (back) q[D] -= s * thick; P.push(...q); };
  for (const q of skinT) push(q.p, true);
  for (let i = 0; i < edge.length; i += 2) { const [a, b] = [edge[i], edge[i + 1]]; push(a); push(b); push(b, true); push(a); push(b, true); push(a, true); }
  if (P.length) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); const inner = new THREE.Mesh(g, LINING); inner.name = name + "_lining"; panel.add(inner); }
  panel.userData.outer = s * outer; model.add(panel);
  return panel;
}

/* The bonnet and boot of cars modelled with both shut into the body. Each lid's skin is a piece of its own in there, so it is cut free with
   whatever stands on it, given an inner side, and the space under it is walled in and filled: an engine where this car has its engine, a
   luggage space where it hasn't. layout: "front", "rear", "mid" (its engine is already in the model) or "electric". */
const BAY = new THREE.MeshStandardMaterial({ name: "Bay", color: "#0d0e10", roughness: 0.9, side: THREE.DoubleSide });
const CARPET = new THREE.MeshStandardMaterial({ name: "Bay_carpet", color: "#1b1b1e", roughness: 1, side: THREE.DoubleSide });
export function cutLids(model, layout = "front") {
  let has = false; const all = [];
  model.traverse((o) => { if (/^(Bonnet|Boot|Engine_Cover)$/.test(o.name)) has = true; if (o.isMesh && o.geometry.index && !/Wheel|Rim_|Steering|Door/i.test(o.name + (o.parent?.name || ""))) all.push(o); });
  if (has) return false;
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m4 = new THREE.Matrix4(), v = new THREE.Vector3(), info = [];
  const skin = { up: [], seen: new Map(), box: new Map() };
  for (const o of all) {
    const paint = /^(Paint|Accent|Stripe)/.test(o.material.name || ""), S = paint ? skin : { up: [], seen: new Map(), box: new Map() }, p = o.geometry.attributes.position, ix = o.geometry.index, at = new Float32Array(p.count * 3), id = new Int32Array(p.count);
    const root = (i) => { while (S.up[i] !== i) i = S.up[i] = S.up[S.up[i]]; return i; };
    m4.multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(m4).toArray(at, i * 3);
      const k = Math.round(v.x * 2e4) + "," + Math.round(v.y * 2e4) + "," + Math.round(v.z * 2e4); let q = S.seen.get(k); if (q === undefined) { S.seen.set(k, q = S.up.length); S.up.push(q); } id[i] = q;
    }
    for (let t = 0; t < ix.count; t += 3) { const a = root(id[ix.getX(t)]); S.up[root(id[ix.getX(t + 1)])] = a; S.up[root(id[ix.getX(t + 2)])] = root(a); }
    info.push({ o, S, at, id, root, paint });
  }
  for (const f of info) for (let i = 0; i < f.id.length; i++) { const r = f.root(f.id[i]); let b = f.S.box.get(r); if (!b) f.S.box.set(r, b = new THREE.Box3()); b.expandByPoint(v.fromArray(f.at, i * 3)); }
  const lids = [...skin.box.values()].filter((b) => Math.abs(b.min.x + b.max.x) < 0.03 && b.max.x - b.min.x > 0.85 && b.max.x - b.min.x < 1.74 && b.max.z - b.min.z > 0.24 && b.min.y > 0.48);
  const front = lids.filter((b) => b.min.z > 0.4).sort((a, b) => b.max.z - b.min.z - a.max.z + a.min.z)[0], back = lids.filter((b) => b.max.z < -0.9).sort((a, b) => b.max.z - b.min.z - a.max.z + a.min.z)[0];
  for (const [L, name] of [[front, "Bonnet"], [back, "Boot"]]) {
    if (!L) continue;
    const lid = new THREE.Group(), tris = []; lid.name = name;
    for (const f of info) {
      const { o, at } = f, ix = o.geometry.index, keep = [], go = [];
      // what stands on the lid goes with it: scoops, vents and spoilers, and on a deep boot lid its plate and lamps too
      const on = new Map(), what = o.material.name || "", never = /^(Gap|Under|Arch|Chassis|Glass|Frit|Wiper|Seal|Engine|Mouth)/i.test(what), stands = /^(Paint|Accent|Stripe|Piano|Plastic|Mesh|Grille|Carbon|Trim)/i.test(what), body = /^(Paint|Accent|Carbon|Piano|Alu)/i.test(what);
      const fits = (b) => {
        if (b === L) return true;
        if (never || b.min.y < L.min.y - 0.03) return false;
        const t = ((b.min.z + b.max.z) / 2 - L.min.z) / (L.max.z - L.min.z), y = L.max.y - 0.3 * (name === "Bonnet" ? t : 1 - t) - 0.1, wide = b.min.x < L.min.x - 0.01 || b.max.x > L.max.x + 0.01;
        if (name === "Bonnet") return stands && !wide && b.min.z > L.min.z - 0.01 && b.max.z < L.max.z + 0.12 && b.max.y > y;
        if (b.max.z > L.max.z + 0.03 || b.min.z < L.min.z - 0.16) return false;
        if (!wide && L.max.y - L.min.y > 0.25 && b.max.z < L.min.z + 0.2) return true;
        return wide ? body && b.max.y > L.min.y + 0.12 && b.max.z < L.min.z + 0.55 : stands && b.max.y > y;
      };
      const mine = (r) => { let y = on.get(r); if (y === undefined) on.set(r, y = fits(f.S.box.get(r))); return y; };
      for (let t = 0; t < ix.count; t += 3) { const a = ix.getX(t), b = ix.getX(t + 1), c = ix.getX(t + 2); (mine(f.root(f.id[a])) ? go : keep).push(a, b, c); }
      if (!go.length) continue;
      const g = new THREE.BufferGeometry(), used = [...new Set(go)], slot = new Map(used.map((i, n) => [i, n]));
      for (const k in o.geometry.attributes) { const from = o.geometry.attributes[k], n = from.itemSize, to = new Float32Array(used.length * n); used.forEach((i, j) => { for (let e = 0; e < n; e++) to[j * n + e] = from.getComponent(i, e); }); g.setAttribute(k, new THREE.BufferAttribute(to, n)); }
      g.setIndex(go.map((i) => slot.get(i)));
      const part = new THREE.Mesh(g, o.material); part.name = "Lid_part_" + o.material.name; part.castShadow = o.castShadow; part.receiveShadow = o.receiveShadow;
      m4.multiplyMatrices(inv, o.matrixWorld).decompose(part.position, part.quaternion, part.scale); lid.add(part);
      if (f.paint) for (let t = 0; t < go.length; t += 3) if (f.S.box.get(f.root(f.id[go[t]])) === L) tris.push([go[t], go[t + 1], go[t + 2]].map((i) => ({ i: f.id[i], p: [f.at[i * 3], f.at[i * 3 + 1], f.at[i * 3 + 2]] })));
      const rest = new THREE.BufferGeometry(); for (const k in o.geometry.attributes) rest.setAttribute(k, o.geometry.attributes[k]); rest.setIndex(keep); o.geometry = rest;
    }
    // the rim of the lid: every edge that belongs to one triangle only
    const edges = new Map(); for (const t of tris) for (let k = 0; k < 3; k++) { const a = t[k], b = t[(k + 1) % 3], key = Math.min(a.i, b.i) + "_" + Math.max(a.i, b.i); if (edges.has(key)) edges.set(key, null); else edges.set(key, [a.p, b.p]); }
    // …unless the lid carries on on both sides of it (where a painted stripe meets the paint)
    const covers = (x, z) => tris.some(([a, b, c]) => { const e = (p, q) => (q.p[0] - p.p[0]) * (z - p.p[2]) - (q.p[2] - p.p[2]) * (x - p.p[0]), i = e(a, b), j = e(b, c), k = e(c, a); return (i >= 0 && j >= 0 && k >= 0) || (i <= 0 && j <= 0 && k <= 0); });
    const rim = [...edges.values()].filter((e) => { if (!e) return false; const [a, b] = e, dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1, mx = (a[0] + b[0]) / 2, mz = (a[2] + b[2]) / 2; return l < 0.004 || !(covers(mx - dz / l * 0.012, mz + dx / l * 0.012) && covers(mx + dz / l * 0.012, mz - dx / l * 0.012)); }), mesh = (P, mat, n) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(P), 3)); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.name = n; m.receiveShadow = true; return m; };
    const inner = [], walls = [], cx = 0, cz = (L.min.z + L.max.z) / 2, shrink = (p, k, y) => [cx + (p[0] - cx) * k, y, cz + (p[2] - cz) * k];
    for (const t of tris) for (const q of t) inner.push(...shrink(q.p, 0.985, q.p[1] - 0.028));
    for (const [a, b] of rim) { const A = shrink(a, 0.985, a[1] - 0.028), B = shrink(b, 0.985, b[1] - 0.028); inner.push(...a, ...b, ...B, ...a, ...B, ...A); }
    lid.add(mesh(inner, LINING, "Lid_lining"));
    const engine = name === "Bonnet" ? layout === "front" : layout === "rear" || layout === "mid", floor = Math.max(0.3, L.min.y - (engine ? 0.36 : layout === "electric" ? 0.2 : 0.3));
    {
      const back = L.min.z + (name === "Boot" && L.max.y - L.min.y > 0.25 ? 0.16 : 0.02), clear = (p) => [p[0], p[1], Math.max(p[2], back)];      // a lid that folds down over the tail: the space stays inside the bumper
      for (const [a, b] of rim) {
        const a0 = shrink(a, 0.985, a[1] - 0.03), b0 = shrink(b, 0.985, b[1] - 0.03), A = clear(a0), B = clear(b0), C = clear(shrink(a, 0.95, floor)), D = clear(shrink(b, 0.95, floor));
        if (a0[2] !== A[2] || b0[2] !== B[2]) walls.push(...a0, ...b0, ...B, ...a0, ...B, ...A);
        walls.push(...A, ...B, ...D, ...A, ...D, ...C, ...C, ...D, cx, floor, cz);
      }
      model.add(mesh(walls, engine ? BAY : CARPET, "Bay_walls"));
      if (engine) model.add(makeEngine(L, floor, layout));
    }
    model.add(lid);
  }
  return !!(front || back);
}
const metal = (color, roughness, metalness = 1) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
let engineMats;
/** An engine to fill the bay: block, heads with covers, intake with its pipes, pulleys and belt, hoses, and the tanks beside it. */
function makeEngine(L, floor, layout) {
  const M = engineMats ||= { alu: metal("#b9bdc2", 0.38), dark: metal("#3a3d42", 0.55, 0.8), black: metal("#141517", 0.6, 0.2), red: metal("#8f1420", 0.35, 0.5), steel: metal("#d8dade", 0.2), blue: new THREE.MeshStandardMaterial({ color: "#c9d2d6", roughness: 0.5, transparent: true, opacity: 0.75 }), cap: metal("#d9a514", 0.5, 0.1) };
  const G = new THREE.Group(); G.name = "Engine"; const W = L.max.x - L.min.x, D = L.max.z - L.min.z, top = L.min.y + (layout === "rear" ? 0.06 : 0.04), h = top - floor;
  const add = (geo, mat, x, y, z, rx = 0, ry = 0, rz = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.rotation.set(rx, ry, rz); m.castShadow = m.receiveShadow = true; G.add(m); return m; };
  const box = (x, y, z) => new THREE.BoxGeometry(x, y, z), tube = (r, l, n = 18) => new THREE.CylinderGeometry(r, r, l, n), hose = (pts, r, mat) => add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 24, r, 10), mat, 0, 0, 0);
  if (layout === "mid") {                                    // the engine sits further forward, under the glass: here are the gearbox and silencers
    add(box(W * 0.3, h * 0.5, D * 0.6), M.alu, 0, floor + h * 0.26, D * 0.16); for (let i = 0; i < 5; i++) add(box(W * 0.31, 0.014, 0.014), M.dark, 0, floor + h * 0.52, D * (-0.08 + i * 0.12));
    add(new THREE.CapsuleGeometry(0.1, W * 0.5, 8, 22), M.steel, 0, floor + h * 0.42, -D * 0.28, 0, 0, Math.PI / 2);
    for (const s of [-1, 1]) { hose([[s * W * 0.12, floor + h * 0.42, -D * 0.24], [s * W * 0.3, floor + h * 0.55, -D * 0.05], [s * W * 0.3, floor + h * 0.4, D * 0.42]], 0.034, M.steel); add(tube(0.045, 0.16), M.black, s * W * 0.34, floor + h * 0.35, D * 0.05); }
    G.position.set(0, 0, (L.min.z + L.max.z) / 2); return G;
  }
  const len = Math.min(D * 0.62, 0.72), half = len / 2, w = W * 0.2, y0 = floor + h * 0.42;
  add(box(W * 0.34, h * 0.75, len), M.dark, 0, floor + h * 0.36, 0);                                         // block
  for (const s of [-1, 1]) {
    add(box(W * 0.15, h * 0.2, len * 0.98), M.alu, s * w, y0 + h * 0.2, 0, 0, 0, -s * 0.42);                    // heads
    add(box(W * 0.125, h * 0.14, len * 0.92), M.red, s * (w + 0.018), y0 + h * 0.36, 0, 0, 0, -s * 0.42);         // covers
    for (let i = 0; i < 5; i++) add(tube(0.008, W * 0.1, 6), M.steel, s * (w + 0.03), y0 + h * 0.445, -half * 0.8 + i * len * 0.2, 0, 0, Math.PI / 2 - s * 0.42);   // ribs on the covers
    for (let i = 0; i < 4; i++) hose([[s * 0.045, top - h * 0.12, -half * 0.66 + i * len * 0.22], [s * w * 0.55, top - h * 0.06, -half * 0.66 + i * len * 0.22], [s * w * 0.86, y0 + h * 0.3, -half * 0.66 + i * len * 0.22]], 0.017, M.alu);   // intake pipes
    hose([[s * w * 1.2, y0, half * 0.7], [s * w * 1.7, y0 - h * 0.1, half * 0.9], [s * W * 0.3, floor + h * 0.2, D * 0.4]], 0.02, M.black);
  }
  add(new THREE.CapsuleGeometry(0.062, len * 0.7, 6, 18), M.alu, 0, top - h * 0.12, 0, Math.PI / 2);                  // intake
  add(tube(0.05, 0.1), M.black, 0, top - h * 0.12, half * 0.86 + 0.03, Math.PI / 2);
  const nose = half + 0.03; for (const [x, y, r] of [[0, y0 - h * 0.12, 0.075], [-0.12, y0 + h * 0.1, 0.045], [0.12, y0 + h * 0.08, 0.05], [0, y0 + h * 0.24, 0.036]]) { add(tube(r, 0.035, 24), M.black, x, y, nose, Math.PI / 2); add(tube(r * 0.55, 0.045, 20), M.steel, x, y, nose, Math.PI / 2); }
  hose([[-0.165, y0 + h * 0.1, nose], [-0.07, y0 - h * 0.24, nose], [0.07, y0 - h * 0.24, nose], [0.17, y0 + h * 0.08, nose], [0.03, y0 + h * 0.32, nose], [-0.1, y0 + h * 0.23, nose], [-0.165, y0 + h * 0.1, nose]], 0.007, M.black);   // belt
  if (W > 1.1) {
    add(box(0.17, h * 0.42, 0.24), M.black, -W * 0.37, floor + h * 0.4, -D * 0.27); add(box(0.15, 0.014, 0.2), M.alu, -W * 0.37, floor + h * 0.62, -D * 0.27);     // battery
    add(new THREE.SphereGeometry(0.075, 18, 12), M.blue, W * 0.37, floor + h * 0.5, -D * 0.26); add(tube(0.03, 0.03), M.cap, W * 0.37, floor + h * 0.5 + 0.078, -D * 0.26);
    add(tube(0.075, 0.2), M.black, W * 0.35, floor + h * 0.45, D * 0.18, Math.PI / 2); hose([[W * 0.35, floor + h * 0.45, D * 0.24], [W * 0.24, top - h * 0.12, D * 0.33], [0, top - h * 0.12, half + 0.08]], 0.04, M.black);
    add(box(W * 0.66, h * 0.55, 0.05), M.dark, 0, floor + h * 0.32, D * 0.43); for (let i = 0; i < 9; i++) add(box(W * 0.64, 0.006, 0.012), M.alu, 0, floor + h * (0.1 + i * 0.055), D * 0.43 - 0.03);   // radiator
    add(tube(0.013, W * 0.8, 12), M.steel, 0, top - 0.005, -D * 0.36, 0, 0, Math.PI / 2);                                 // brace
  }
  G.position.set(0, 0, (L.min.z + L.max.z) / 2 - (layout === "front" ? D * 0.03 : 0)); if (layout === "rear") G.rotation.y = Math.PI;
  return G;
}
