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
    for (const f of info) {
      const whole = /^(Paint|Accent|Stripe|Glass|Handle|Mirror|Chrome)/.test(f.name), loose = /^(Skin|Gap|Seal|Piano|Frit|Trim|Speaker|Plastic|Carbon|Dark|Wood|Screen_Edge)/.test(f.name), keep = [], go = [];
      if (!whole && !loose) continue;
      for (let t = 0; t < f.ix.count; t += 3) {
        const a = f.ix.getX(t), b = f.ix.getX(t + 1), c = f.ix.getX(t + 2), part = f.parts.get(f.root(a));
        let mine = part === D || inBox(part);
        if (!mine && loose) {
          const x = side * (f.at[a * 3] + f.at[b * 3] + f.at[c * 3]) / 3, y = (f.at[a * 3 + 1] + f.at[b * 3 + 1] + f.at[c * 3 + 1]) / 3, z = (f.at[a * 3 + 2] + f.at[b * 3 + 2] + f.at[c * 3 + 2]) / 3;
          mine = z > D.min.z + 0.015 && z < D.max.z - 0.015 && y > D.min.y + 0.02 && y < D.max.y - 0.015 && x > (y < belt ? wide : wide + (high - wide) * Math.min(1, (y - belt) / Math.max(0.05, D.max.y - belt)));
        } else if (!mine && /^Mirror/.test(f.name)) { const x = side * f.at[a * 3]; mine = x > 0.5; }             // both mirrors in one piece of the file
        (mine ? go : keep).push(a, b, c);
      }
      if (!go.length) continue;
      const g = new THREE.BufferGeometry(), used = [...new Set(go)], slot = new Map(used.map((i, n) => [i, n]));      // only its own points, so its size can be measured
      for (const k in f.o.geometry.attributes) {
        const from = f.o.geometry.attributes[k], n = from.itemSize, to = new Float32Array(used.length * n);
        used.forEach((i, j) => { for (let e = 0; e < n; e++) to[j * n + e] = from.getComponent(i, e); });
        g.setAttribute(k, new THREE.BufferAttribute(to, n));
      }
      g.setIndex(go.map((i) => slot.get(i))); const part = new THREE.Mesh(g, f.o.material); part.name = "Door_part_" + f.name; f.o.matrixWorld.decompose(part.position, part.quaternion, part.scale); part.applyMatrix4(inv); door.add(part);
      if (loose) {                                                    // trim the torn edge flush with the door skin
        part.updateMatrix(); const p = g.attributes.position, back = part.matrix.clone().invert();
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(part.matrix); v.z = Math.min(D.max.z - 0.012, Math.max(D.min.z + 0.012, v.z)); v.y = Math.min(D.max.y - 0.012, Math.max(D.min.y + 0.012, v.y)); v.applyMatrix4(back); p.setXYZ(i, v.x, v.y, v.z); }
      }
      const rest = new THREE.BufferGeometry(); for (const k in f.o.geometry.attributes) rest.setAttribute(k, f.o.geometry.attributes[k]); rest.setIndex(keep); f.o.geometry = rest; f.ix = rest.index;
    }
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
      const how = style.doors || "out", outer = side > 0 ? b.max.x : b.min.x;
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
const GLOW = { reverse: [new THREE.Color(1, 1, 1), 2.5], brake: [new THREE.Color(1, 0.035, 0.02), 5], tail: [new THREE.Color(1, 0.035, 0.02), 0.9], head: [new THREE.Color(1, 0.95, 0.85), 3], panel: [new THREE.Color(1, 1, 1), 0.9], turn: [new THREE.Color(1, 0.45, 0.02), 5] };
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
      made.set(id, k); out.push({ m: k, kind, was: k.emissive.clone(), wasI: k.emissiveIntensity, now: "" });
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
    if (now) { l.m.emissive.copy(GLOW[now][0]); l.m.emissiveIntensity = GLOW[now][1]; } else { l.m.emissive.copy(l.was); l.m.emissiveIntensity = l.wasI; }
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

/** Wipers: each arm is split off the wiper piece and turns about its lower end, in the plane of the windscreen. */
export function rigWipers(model) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), m = new THREE.Matrix4(), out = [];
  const list = []; model.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && (o.material.name === "Wiper" || /wiper/i.test(o.name)) && !/base/i.test(o.name)) list.push(o); });
  for (const o of list) {
    const g = o.geometry, p = g.attributes.position, ix = g.index, n = ix ? ix.count : p.count; m.multiplyMatrices(inv, o.matrixWorld);
    // joined pieces: corners at the same place belong together
    const at = new Map(), up = [], root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, id = [], pts = [];
    for (let i = 0; i < p.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(m), k = v.toArray().map((q) => Math.round(q * 200)).join(); if (!at.has(k)) { at.set(k, up.length); up.push(up.length); } id.push(at.get(k)); pts.push(v); }
    const T = (t) => (ix ? ix.getX(t) : t);
    for (let t = 0; t < n; t += 3) { const a = root(id[T(t)]); up[root(id[T(t + 1)])] = a; up[root(id[T(t + 2)])] = root(a); }
    const bits = new Map();
    for (let t = 0; t < n; t += 3) { const k = root(id[T(t)]); const b = bits.get(k) || bits.set(k, { tris: [], box: new THREE.Box3() }).get(k); b.tris.push(t); for (let q = 0; q < 3; q++) b.box.expandByPoint(pts[T(t + q)]); }
    const near = (a, b) => a.box.clone().expandByScalar(0.012).intersectsBox(b.box);
    const arms = [];                                                             // bits that touch make one arm
    for (const b of bits.values()) { const hit = arms.filter((a) => a.bits.some((q) => near(q, b))); const one = { bits: [b] }; for (const h of hit) { one.bits.push(...h.bits); arms.splice(arms.indexOf(h), 1); } arms.push(one); }
    const good = arms.map((a) => { const box = new THREE.Box3(); a.bits.forEach((b) => box.union(b.box)); return { ...a, box, s: box.getSize(new THREE.Vector3()) }; })
      .filter((a) => a.s.x > 0.25 && a.box.getCenter(new THREE.Vector3()).z > 0 && a.s.x < 1.1);
    if (!good.length || good.length > 3) continue;
    const moved = new Set(good.flatMap((a) => a.bits.flatMap((b) => b.tris)));
    const piece = (tris) => { const k = new THREE.BufferGeometry(); for (const [name, A] of Object.entries(g.attributes)) { const d = new Float32Array(tris.length * 3 * A.itemSize); let w = 0; for (const t of tris) for (let q = 0; q < 3; q++) for (let c = 0; c < A.itemSize; c++) d[w++] = A.getComponent(T(t + q), c); k.setAttribute(name, new THREE.BufferAttribute(d, A.itemSize)); } return k; };
    for (const a of good) {
      const ends = [Infinity, -Infinity].map(() => new THREE.Vector3()), used = [];
      for (const b of a.bits) for (const t of b.tris) for (let q = 0; q < 3; q++) used.push(pts[T(t + q)]);
      const cut = a.s.x * 0.12, mean = (l) => l.reduce((s, v) => s.add(v), new THREE.Vector3()).divideScalar(l.length || 1);
      ends[0] = mean(used.filter((v) => v.x < a.box.min.x + cut)); ends[1] = mean(used.filter((v) => v.x > a.box.max.x - cut));
      const low = ends[0].y - ends[0].z < ends[1].y - ends[1].z ? 0 : 1, hinge = ends[low], tip = ends[1 - low];
      const axis = new THREE.Vector3(0, 0.86, 0.5), sweep = tip.x > hinge.x ? 1 : -1;                            // out of the glass
      const pivot = new THREE.Group(); pivot.position.copy(hinge); model.add(pivot); pivot.updateMatrixWorld(true);
      const arm = new THREE.Mesh(piece(a.bits.flatMap((b) => b.tris)), o.material); arm.applyMatrix4(m); model.add(arm); model.updateMatrixWorld(true); pivot.attach(arm);
      arm.castShadow = false; out.push({ pivot, axis, sweep });
    }
    const rest = []; for (let t = 0; t < n; t += 3) if (!moved.has(t)) rest.push(t);
    o.geometry = piece(rest); o.geometry.userData.mine = true;
  }
  return out;
}
export function moveWipers(list, phase) {
  const a = (1 - Math.cos(phase)) / 2 * 1.45;
  for (const w of list) w.pivot.quaternion.setFromAxisAngle(w.axis, w.sweep * a);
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
