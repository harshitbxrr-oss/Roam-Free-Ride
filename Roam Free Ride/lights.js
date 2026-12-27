// Light thrown by lamps: the shape of the car's own headlight beam, tail-light glow behind it, and the pools of light that street
// lamps and other cars' headlights leave on the road.
import * as THREE from "three";

/* The beam's picture, seen from the lamp. Low beam: a sharp cut-off just below level, rising to the right, brightest far down the road
   and weaker close to the car, so the road is lit evenly. High beam: no cut-off, a strong long centre. apart: how far each lamp is to the side,
   measured in lamp heights. On the road the light therefore leaves each of the two lamps on its own and runs together further on. */
const HALF = 0.62;                                      // half the beam's width, in radians
function beamPicture(high, apart) {
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), im = g.createImageData(N, N), t = Math.tan(HALF), deg = 180 / Math.PI;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = Math.atan((x / (N - 1) * 2 - 1) * t) * deg, v = Math.atan((y / (N - 1) * 2 - 1) * t) * deg;          // degrees right, degrees below level
    const tx = (x / (N - 1) * 2 - 1) * t, off = apart * Math.max(0, (y / (N - 1) * 2 - 1) * t), slim = 1 - 0.45 * Math.min(1, Math.max(0, v / 16));
    const lamp = (a) => 0.62 * Math.exp(-((a / 13 / slim) ** 2)) + 0.38 * Math.exp(-((a / 24 / slim) ** 2)), near = Math.pow(3.2 / Math.max(3.2, v), 1.2), wide = Math.min(1, (lamp(Math.atan(tx - off) * deg) + lamp(Math.atan(tx + off) * deg)) * (off > 0.001 ? 0.5 + 0.35 * Math.min(1, off * 2) : 0.5));
    let l;
    if (high) l = Math.max(near * wide * Math.min(1, Math.max(0, (v + 9) / 8)), 0.8 * Math.exp(-((h / 10) ** 2) - (((v - 1.2) / (v < 1.2 ? 2.6 : 4)) ** 2)));
    else { const cut = 1.1 - Math.min(2.2, Math.max(0, h - 1) * 0.26), k = Math.min(1, Math.max(0, (v - cut + 0.35) / 0.9)); l = near * wide * k * k * (3 - 2 * k) + 0.006 * Math.exp(-((h / 20) ** 2) - ((v / 14) ** 2)); }
    const edge = Math.min(1, Math.max(0, (HALF * deg - Math.hypot(h, v)) / 20)) ** 1.5, s = Math.round(255 * Math.pow(Math.min(1, l * edge), 1 / 2.2)), i = (y * N + x) * 4;
    im.data[i] = s; im.data[i + 1] = s; im.data[i + 2] = s; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; return tex;
}
let tick = false; const pictures = new Map();
/** The car's headlight beam and the red glow behind it. shadows: whether things in the beam throw shadows. lampY, lampZ, lampX: where
    this car's own headlamps are; the light starts inside them. */
export function makeBeams(length, shadows, lampY = 0.7, lampZ = -length / 2, lampX = 0.65) {
  const apart = Math.round(lampX / lampY * 5) / 5; if (!pictures.has(apart)) pictures.set(apart, [beamPicture(false, apart), beamPicture(true, apart)]); const [low, high] = pictures.get(apart);
  const beam = new THREE.SpotLight("#fff0da", 400, 130, HALF, 0.25, 1.2), tail = new THREE.Mesh(glowKit().flat, added(glowKit().street.map, new THREE.Color(1, 0.07, 0.035)));
  const y = lampY, z = Math.min(lampZ, -length / 2 - 0.02);                    // level with the bulbs. Between the two lamps it has to clear the nose, which it would light up
  beam.map = low; beam.userData.low = low; beam.userData.high = high; beam.position.set(0, y, z); beam.target.position.set(0, y, z - 30); beam.userData.gain = (1.75 / (y + 0.15)) ** 0.9;
  if (shadows) { beam.castShadow = true; beam.shadow.mapSize.set(512, 512); beam.shadow.autoUpdate = false; beam.shadow.bias = -0.0015; beam.shadow.normalBias = 0.04; beam.shadow.camera.near = 0.1; beam.shadow.radius = 1.5; }
  tail.material.polygonOffsetUnits = -6000;                                  // drawn over the road even where it slopes away from the car
  tail.position.set(0, 0.1, length / 2 + 0.9); tail.scale.set(4.6, 1, 4.2); tail.renderOrder = 1; tail.userData.lamp = true;      // a red pool on the road behind
  return { beam, tail };
}
/** The red lamps at the back, each where it really is on this car (found from the parts that light up): a glow laid over every one of them. mats: those parts'
    surfaces; or places: [x, y, half width, half height] by hand. Returns what setTail needs. */
/** ring: for a car whose tail lamp is a thin line that its model leaves out: points around the right-hand one. */
export function makeTail(body, size, mats, ring, bedded) {
  body.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), C = 0.055, cells = new Map(), all = new THREE.Group(); all.userData.lamp = true;
  body.traverse((o) => {
    if (!o.isMesh || o.userData.lamp) return; const list = [].concat(o.material); if (!list.some((x) => mats.includes(x))) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix || p).count, parts = Array.isArray(o.material) && o.geometry.groups.length ? o.geometry.groups.filter((g) => mats.includes(o.material[g.materialIndex])) : [{ start: 0, count: n }]; m.multiplyMatrices(inv, o.matrixWorld);
    for (const g of parts) for (let t = g.start; t + 2 < Math.min(n, g.start + g.count); t += 3) { const q = [0, 1, 2].map((e) => new THREE.Vector3().fromBufferAttribute(p, ix ? ix.getX(t + e) : t + e).applyMatrix4(m)); if ((q[0].z + q[1].z + q[2].z) / 3 < size.z * 0.27) continue;
      const face = bedded && q[1].clone().sub(q[0]).cross(q[2].clone().sub(q[0]));
      const long = Math.max(q[0].distanceTo(q[1]), q[1].distanceTo(q[2]), q[2].distanceTo(q[0])), k = Math.min(24, Math.ceil(long / C)); for (let a = 0; a <= k; a++) for (let b = 0; b <= k - a; b++) { v.set(0, 0, 0).addScaledVector(q[0], (k - a - b) / k).addScaledVector(q[1], a / k).addScaledVector(q[2], b / k); const key = Math.floor(v.x / C) + "," + Math.floor(v.y / C); const c = cells.get(key) || { x: 0, y: 0, z: -9, n: 0, out: bedded && new THREE.Vector3() }; if (face && face.z > 0) c.out.add(face); c.x += v.x; c.y += v.y; c.n++; c.z = Math.max(c.z, v.z); cells.set(key, c); } }
  });
  const kit = glowKit(), near = tailMat || (tailMat = tailGlow(kit.rear.map)); let spots = [...cells.values()].map((c) => ({ x: c.x / c.n, y: c.y / c.n, z: c.z, out: c.out }));
  if (ring) spots = ring.flatMap(([x, y, z], i) => { const [X, Y, Z] = ring[(i + 1) % ring.length], n = Math.max(1, Math.round(Math.hypot(X - x, Y - y) / 0.03)); return Array.from({ length: n }, (_, k) => k / n).flatMap((t) => [1, -1].map((s) => ({ x: s * (x + (X - x) * t), y: y + (Y - y) * t, z: z + (Z - z) * t }))); });
  if (!spots.length) return null;
  if (bedded) lampBed(body, mats, inv, spots.filter((q) => q.y < size.y * 0.72 && q.out.lengthSq()));
  const back = Math.max(...spots.map((q) => q.z)); spots = spots.filter((q) => q.z > back - 0.75 && q.y > 0.2);
  const im = new THREE.InstancedMesh(kit.up, near, spots.length), w = new THREE.Matrix4(); spots.forEach((q, i) => im.setMatrixAt(i, w.makeScale(ring ? 0.12 : 0.2, ring ? 0.1 : 0.17, 1).setPosition(q.x, q.y, q.z + 0.03)));      // many small glows, side by side: together they take the shape of the lamp
  im.renderOrder = 4; im.frustumCulled = false; im.visible = false; im.userData.lamp = true; all.add(im); body.add(all); return { im, near, many: spots.length };
}
/** Some lamps sit straight on the paint. This puts the black tray of a real lamp behind them, following the bodywork, so that they glow red on any colour of paint. */
let bedMat = null;
function lampBed(body, mats, inv, spots) {
  if (!spots.length) return;
  const at = [], ix = [], PAD = 0.045, ROWS = 6, near = (x, y) => {                  // where the bodywork is at this point
    let z = -9; for (const [p, q, r, d] of skin) { const s = ((q.y - r.y) * (x - r.x) + (r.x - q.x) * (y - r.y)) / d, t = ((r.y - p.y) * (x - r.x) + (p.x - r.x) * (y - r.y)) / d; if (s >= -1e-4 && t >= -1e-4 && s + t <= 1.0001) z = Math.max(z, s * p.z + t * q.z + (1 - s - t) * r.z); }
    if (z < 0) { const c = spots.reduce((m, q) => (Math.hypot(q.x - x, q.y - y) < Math.hypot(m.x - x, m.y - y) ? q : m)); z = c.z - 0.008; } return z + 0.0045;
  };
  const skin = [], M = new THREE.Matrix4(), box = [Math.min(...spots.map((q) => q.x)) - 0.1, Math.max(...spots.map((q) => q.x)) + 0.1, Math.min(...spots.map((q) => q.y)) - 0.1, Math.max(...spots.map((q) => q.y)) + 0.1, Math.min(...spots.map((q) => q.z)) - 0.25];
  body.traverse((o) => {                                    // the painted metal around the lamps
    if (!o.isMesh || o.userData.lamp || [].concat(o.material).some((m) => mats.includes(m) || m.transparent)) return;
    const p = o.geometry.attributes.position, ids = o.geometry.index, n = (ids || p).count; M.multiplyMatrices(inv, o.matrixWorld);
    for (let t = 0; t + 2 < n; t += 3) {
      const q = [0, 1, 2].map((e) => new THREE.Vector3().fromBufferAttribute(p, ids ? ids.getX(t + e) : t + e).applyMatrix4(M)), xs = q.map((v) => v.x), ys = q.map((v) => v.y);
      if (Math.max(q[0].z, q[1].z, q[2].z) < box[4] || Math.max(...xs) < box[0] || Math.min(...xs) > box[1] || Math.max(...ys) < box[2] || Math.min(...ys) > box[3]) continue;
      const d = (q[1].y - q[2].y) * (q[0].x - q[2].x) + (q[2].x - q[1].x) * (q[0].y - q[2].y); if (Math.abs(d) > 1e-9) skin.push([...q, d]);
    }
  });
  spots.forEach((q) => q.out.normalize()); spots = spots.filter((q) => q.out.z > 0.4).sort((p, q) => p.x - q.x);
  const sets = []; for (const q of spots) { const last = sets.at(-1); if (last && q.x - last.at(-1).x < 0.25) last.push(q); else sets.push([q]); }      // left and right, or one across
  for (const set of sets) {
    const x0 = set[0].x - PAD, x1 = set.at(-1).x + PAD, cols = Math.max(12, Math.round((x1 - x0) / 0.02)), first = at.length / 3;
    const edge = Array.from({ length: cols + 1 }, (_, i) => { const x = x0 + (x1 - x0) * i / cols, close = set.filter((q) => Math.abs(q.x - x) < 0.11), l = close.length ? close : [i < cols / 2 ? set[0] : set.at(-1)]; return [Math.min(...l.map((q) => q.y)) - PAD, Math.max(...l.map((q) => q.y)) + PAD]; });
    for (let i = 0; i <= cols; i++) {
      const x = x0 + (x1 - x0) * i / cols, l = edge.slice(Math.max(0, i - 4), i + 5), lo = l.reduce((t, e) => t + e[0], 0) / l.length, hi = l.reduce((t, e) => t + e[1], 0) / l.length, e = Math.max(0, Math.min(1, Math.min(x - x0, x1 - x) / 0.04)), r = 0.04 * (1 - Math.sqrt(1 - (1 - e) ** 2));      // rounded corners
      for (let j = 0; j <= ROWS; j++) { const y = lo + r + (hi - lo - 2 * r) * j / ROWS, z = near(x, y); at.push(x, y, z); if (i < cols && j < ROWS) { const p = first + i * (ROWS + 1) + j, q = p + ROWS + 1; ix.push(p, q, p + 1, q, q + 1, p + 1); } }
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(at, 3)); g.setIndex(ix); g.computeVertexNormals();
  body.add(new THREE.Mesh(g, bedMat ||= new THREE.MeshStandardMaterial({ name: "Lamp tray", color: 0x060607, roughness: 0.35, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })));
}
let tailMat = null;
function tailGlow(map) {
  const m = added(map, new THREE.Color(1.9, 0.05, 0.02)); m.polygonOffset = false; m.onBeforeCompile = (s) => { s.vertexShader = NEARER.replace("0.3 /", "0.12 /") + s.vertexShader.replace("#include <project_vertex>", "#include <project_vertex>\ngl_Position.z = nearer(mvPosition);"); }; return m;
}
/** on: how strongly they shine, 0 to 1. */
export function setTail(t, on) { if (!t) return; t.im.visible = on > 0.01; if (t.im.visible) t.near.opacity = on; }

/** Every frame. head: false, "low" or "high"; dark: 0 by day to 1 at night. */
export function setBeams(u, head, braking, dark) {
  if (u.rays) setRays(u.rays, head, dark);
  // Off means no strength rather than hidden: hiding a light makes every surface rebuild its shader, which stalls the game.
  if (!head) u.beam.intensity = 0;
  if (u.beam.castShadow) { u.beam.shadow.intensity = dark > 0.05 && u.beam.shadow.map ? 1 : 0; u.beam.shadow.needsUpdate = !!head && dark > 0.05 && (tick = !tick); }      // every other frame is enough
  if (head) { u.beam.map = u.beam.userData[head]; u.beam.intensity = (head === "high" ? 4200 : 3000) * (1.4 - 0.4 * dark) * u.beam.userData.gain; }
  if (u.tail) { const k = (braking ? 0.75 : head ? 0.2 : 0) * (0.15 + 0.85 * dark); u.tail.material.opacity = k; u.tail.visible = k > 0.01; }
}

/** The same lamp on the other side of the car. */
export const otherSide = (p) => Object.assign(p.clone(), { x: -p.x, r: p.r, more: (p.more || []).map(otherSide) });
/** The bulb inside each headlamp, left and right, in the car's own space (the car faces -z), found from the parts that light up. Those parts
    are sorted into separate lamps (a light strip in the bumper is not part of the headlamp above it); the main lamp's middle is where the bulb
    is, a little behind its lens. r: how large that lamp is; more: the bulbs next to it, where a car has two or three headlamps on each side. */
export function lampPlaces(body, size, mats) { const steps = lampSteps(body, size, mats); let r; do r = steps.next(); while (!r.done); return r.value; }
/** The same, a little at a time. */
export function* lampSteps(body, size, mats) {
  body.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), m = new THREE.Matrix4(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], sides = [[], []], every = []; body.traverse((o) => every.push(o)); let n = 0;
  for (const o of every) {
    if (!o.isMesh || o.userData.lamp) continue;
    const list = [].concat(o.material); if (!list.some((x) => mats.includes(x))) continue;
    const p = o.geometry.attributes.position, ix = o.geometry.index, all = (ix || p).count, parts = Array.isArray(o.material) && o.geometry.groups.length ? o.geometry.groups.filter((g) => mats.includes(o.material[g.materialIndex])) : [{ start: 0, count: all, materialIndex: 0 }];
    m.multiplyMatrices(inv, o.matrixWorld);
    for (const g of parts) for (let t = g.start; t < Math.min(all, g.start + g.count); t += 3) {
      if (++n % 1500 === 0) yield;
      v.forEach((q, k) => q.fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(m));
      const x = (v[0].x + v[1].x + v[2].x) / 3, y = (v[0].y + v[1].y + v[2].y) / 3, z = (v[0].z + v[1].z + v[2].z) / 3;
      if (z > -size.z * 0.27 || Math.abs(x) < size.x * 0.18 || y > size.y * 0.75 || y < size.y * 0.2) continue;
      sides[x > 0 ? 1 : 0].push({ bulb: /projector|bulb/i.test((list[g.materialIndex] || list[0]).name), v: v.map((q) => q.toArray()) });
    }
  }
  yield;
  const mid = (q) => [(q.lo[0] + q.hi[0]) / 2, (q.lo[1] + q.hi[1]) / 2], apart = (some, least) => {      // the round ones, one for each place, all of about one size
    const kept = [];
    for (const q of some) { const s = Math.max(q.w, q.h); if (Math.min(q.w, q.h) < s * 0.62 || s < Math.max(0.03, least * 0.4)) continue; if (kept.every((o) => Math.hypot(mid(o)[0] - mid(q)[0], mid(o)[1] - mid(q)[1]) > Math.max(o.w, o.h, s) * 0.7) && (!kept.length || s > Math.max(kept[0].w, kept[0].h) * 0.6)) kept.push(q); }
    return kept;
  };
  const found = sides.map((tris) => {
    const lamps = (some, C = 0.035) => {
      const up = new Map(), root = (k) => { while (up.get(k) !== k) k = up.get(k); return k; }, key = (q) => q.map((n) => Math.floor(n / C)).join();
      for (const t of some) { const k = t.v.map(key); for (const q of k) if (!up.has(q)) up.set(q, q); up.set(root(k[0]), root(k[1])); up.set(root(k[1]), root(k[2])); t.k = k[0]; }
      for (const k of [...up.keys()]) { const [x, y, z] = k.split(",").map(Number); for (let i = 0; i < 27; i++) { const n = [x + i % 3 - 1, y + Math.floor(i / 3) % 3 - 1, z + Math.floor(i / 9) - 1].join(); if (up.has(n)) up.set(root(n), root(k)); } }
      const out = new Map();
      for (const t of some) { const r = root(t.k), l = out.get(r) || { lo: [9, 9, 9], hi: [-9, -9, -9], v: [], t: [] }; l.t.push(t); for (const q of t.v) { l.v.push(q); q.forEach((n, i) => { l.lo[i] = Math.min(l.lo[i], n); l.hi[i] = Math.max(l.hi[i], n); }); } out.set(r, l); }
      for (const l of out.values()) { l.w = l.hi[0] - l.lo[0]; l.h = l.hi[1] - l.lo[1]; l.y = (l.lo[1] + l.hi[1]) / 2; l.score = Math.min(l.w, 0.3) * Math.min(l.h, 0.3) * (0.4 + l.y / size.y); }
      return [...out.values()].sort((p, q) => q.score - p.score);
    };
    const bulbs = tris.filter((t) => t.bulb), own = bulbs.length ? lamps(bulbs) : [], every = own[0] && Math.min(own[0].w, own[0].h) > 0.03 ? own : tris.length ? lamps(tris) : [], l = every[0];
    if (!l) return null;
    const middle = (l) => {
    const x = (l.lo[0] + l.hi[0]) / 2, y = l.y; let z = 9;
    for (const q of l.v) if (Math.hypot(q[0] - x, q[1] - y) < Math.max(0.06, Math.min(l.w, l.h) * 0.6)) z = Math.min(z, q[2]);      // the front of the lamp there
    const at = new THREE.Vector3(x, y, (z > 8 ? (l.lo[2] + l.hi[2]) / 2 : z) + 0.05); at.r = Math.min(0.13, Math.max(0.05, Math.min(l.w, l.h) / 2)); at.score = l.score; return at;
    };
    // several headlamps side by side (or one above the other): the others are about as large and as round as the first
    // (lamps that nearly touch were taken for one: looked at more closely, they come apart)
    const set = new Set(l.t), fine = (l.w > l.h * 1.5 || l.h > l.w * 1.5) ? [bulbs.filter((t) => set.has(t)), l.t].map((some) => apart(some.length ? lamps(some, 0.011) : [], Math.min(l.w, l.h))).find((some) => some.length > 1) : null;
    if (fine) { const [first, ...rest] = fine.slice(0, 3).map(middle); first.more = rest; first.score = l.score; first.every = fine.map((q) => [(q.lo[0] + q.hi[0]) / 2, q.y, q.w, q.h, q.score]); return first; }
    const at = middle(l), size1 = Math.max(l.w, l.h), roundish = (q) => Math.max(q.w, q.h) < Math.min(q.w, q.h) * 2.1;
    at.every = every.slice(0, 5).map((q) => [(q.lo[0] + q.hi[0]) / 2, q.y, q.w, q.h, q.score]);
    at.more = !roundish(l) ? [] : every.slice(1).filter((q) => { const s2 = Math.max(q.w, q.h) / size1, dx = Math.abs(q.lo[0] + q.hi[0] - l.lo[0] - l.hi[0]) / 2, dy = Math.abs(q.y - l.y); return roundish(q) && s2 > 0.6 && s2 < 1.6 && Math.hypot(dx, dy) > size1 * 0.8 && dx < 0.45 && dy < 0.3 && q.lo[0] * l.lo[0] > 0; });
    at.more = at.more.slice(0, 2).map(middle);
    return at;
  });
  const [l, r] = found;                                                        // the two lamps of a car are alike
  if (l && r && Math.hypot(l.x + r.x, l.y - r.y, l.z - r.z) > 0.06) { const good = l.score > r.score ? l : r, other = good === l ? r : l; other.set(-good.x, good.y, good.z); other.r = good.r; other.more = good.more.map(otherSide); }
  return found;
}
/* What makes the beam visibly come out of the lamps: a bright glow on each lens, faint rays through the air, and light on the road that
   begins right in front of each lamp and runs into the main beam. */
let ray = null;
/* The bulb sits inside the lamp, behind its lens and reflector: its light is drawn over what is within a hand's breadth in front of it, but not
   through the rest of the car. */
const NEARER = "float nearer(vec4 p) { vec4 q = projectionMatrix * vec4(p.xyz * max(0.05, 1.0 - 0.3 / max(length(p.xyz), 0.001)), 1.0); vec4 o = projectionMatrix * p; return q.z / q.w * o.w; }\n";
function starLike(map) {
  const m = new THREE.SpriteMaterial({ map, color: new THREE.Color(9, 8.5, 7.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
  m.onBeforeCompile = (s) => {                                                 // brightest looking into the lamp, gone from behind it
    s.vertexShader = s.vertexShader.replace("void main() {", "varying float vFace;\n" + NEARER + "void main() {\nvFace = smoothstep(-0.25, 0.9, dot(normalize(cameraPosition - modelMatrix[3].xyz), normalize(-modelMatrix[2].xyz)));").replace("gl_Position = projectionMatrix * mvPosition;", "gl_Position = projectionMatrix * mvPosition; gl_Position.z = nearer(mvPosition);");
    s.fragmentShader = s.fragmentShader.replace("void main() {", "varying float vFace;\nvoid main() {").replace("vec4( diffuse, opacity )", "vec4( diffuse, opacity * vFace )");
  };
  return m;
}
function rayKit() {
  if (ray) return ray;
  const star = soft(128, 128, (g) => { const im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const r = Math.hypot(x - 63.5, y - 63.5) / 63.5, s = Math.max(0, Math.exp(-((r / 0.16) ** 2)) + 0.05 * Math.exp(-((r / 0.4) ** 2)) - 0.0001) * Math.min(1, Math.max(0, (1 - r) * 5)), v = 255 * Math.pow(Math.min(1, s), 1 / 2.2), i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  const air = new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 }, color: { value: new THREE.Color("#fff0da") } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 n, e; varying float t;\n" + NEARER + "void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -p.xyz; t = 1.0 - uv.y; gl_Position = projectionMatrix * p; gl_Position.z = nearer(p); }",
    fragmentShader: "uniform float k; uniform vec3 color; varying vec3 n, e; varying float t; void main() { float f = abs(dot(n, e) / max(length(n) * length(e), 0.0001)); float a = (0.03 + 1.1 * f * f) * pow(max(1.0 - t, 0.0), 2.2) * min(1.0, length(e) * 0.4); gl_FragColor = vec4(color * a * k, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
  });
  const L = 8, cone = new THREE.CylinderGeometry(0.035, 1.15, L, 28, 1, true).translate(0, -L / 2, 0).rotateX(Math.PI / 2 + 0.035).rotateY(0);      // the narrow end at the lamp, opening forwards and a touch down
  ray = { airCars: air.clone(), star: starLike(star), starCars: starLike(star), air, cone, road: added(glowKit().beam.map, new THREE.Color(1, 0.94, 0.84)) };
  return ray;
}
const starSize = (p) => 0.25 + (p.r || 0.08) * 3;                              // the glow fills the lamp and no more
/** The same where several bulbs sit together: small enough that each is seen as a light of its own. */
const starAmong = (p, all) => all.reduce((s, q) => (q === p ? s : Math.min(s, Math.max(0.11, p.distanceTo(q) * 2.1))), starSize(p));
export function makeRays(body, places) {
  const k = rayKit(), all = new THREE.Group();
  for (const p of places) {
    const lamps = [p, ...(p.more || [])], x = lamps.reduce((s, q) => s + q.x, 0) / lamps.length;
    for (const [i, q] of lamps.entries()) {
      const s = new THREE.Sprite(k.star); s.position.copy(q); s.scale.setScalar(starAmong(q, lamps)); s.renderOrder = 4; all.add(s); if (i > 1) continue;      // (two shafts of light a side are enough: the rest would lie on top of them)
      const c = new THREE.Mesh(k.cone, k.air); c.position.copy(q); c.renderOrder = 3; all.add(c);
    }
    const road = new THREE.Mesh(glowKit().flat, k.road); road.position.set(x, 0.085, p.z - 7.6); road.scale.set(4.6, 1, 16);
    road.renderOrder = 1; all.add(road);
  }
  all.traverse((o) => { o.userData.lamp = true; }); body.add(all); return all;
}
function setRays(all, head, dark) {
  const k = rayKit(), high = head === "high" ? 1.35 : 1;
  all.visible = !!head; if (!head) return;
  k.star.opacity = Math.min(1, (0.45 + 0.5 * dark) * high); k.air.uniforms.k.value = 0.17 * dark * dark * high; k.road.opacity = Math.min(1, 0.5 * dark * high);
}

/* Pools of light on the ground, as a soft picture laid just above the road and added to what is there. */
function soft(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const added = (map, color) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -2000 });
let kit = null;
function glowKit() {
  if (kit) return kit;
  const round = soft(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "#fff"); r.addColorStop(0.35, "#8a8a8a"); r.addColorStop(0.7, "#2a2a2a"); r.addColorStop(1, "#000"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const throwT = soft(128, 256, (g) => { const im = g.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const d = 1 - y / 255, w = 0.05 + Math.sqrt(d) * 0.42, s = Math.exp(-(((x / 127 - 0.5) / w) ** 2) * 2.2) * Math.min(1, d * 9) ** 1.5 * Math.pow(1 - d, 1.3) * Math.min(1, Math.min(x, 127 - x) / 14), v = 255 * Math.pow(s, 1 / 2.2), i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  kit = { flat, up: new THREE.PlaneGeometry(1, 1), street: added(round, new THREE.Color(1, 0.66, 0.34)), beam: added(throwT, new THREE.Color(1, 0.94, 0.84)), rear: added(round, new THREE.Color(2.2, 0.09, 0.045)) };
  kit.street.userData.floor = true;      // it lies on the road itself (see floors in between.js)
  return kit;
}
/** Street lamps: a warm pool under each. spots: [x, y, z] on the ground. */
export function streetPools(spots) {
  const k = glowKit(), im = new THREE.InstancedMesh(k.flat, k.street, spots.length), m = new THREE.Matrix4();
  spots.forEach(([x, y, z], i) => im.setMatrixAt(i, m.makeScale(15, 1, 15).setPosition(x, y + 0.07, z)));
  im.renderOrder = 1; return im;
}
/** Another car's lamps: its light on the road ahead, bright spots at the front, red ones behind. The car faces -z; places: its two headlamps. */
export function carGlow(g, size, places) {
  const k = glowKit(), add = (geo, mat, x, y, z, sx, sy, sz, turn = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = turn; m.renderOrder = 2; m.userData.lamp = m.userData.glow = true; g.add(m); return m; };
  const r = rayKit(), thrown = [], air = [];
  for (const p of places) {                                  // from inside each lamp: its glow, the light through the air, and the light on the road
    const near = [p, ...(p.more || [])]; for (const [i, q] of near.entries()) {
    const s = new THREE.Sprite(r.starCars); s.position.copy(q); s.scale.setScalar(starAmong(q, near)); s.renderOrder = 4; s.userData.lamp = s.userData.glow = true; g.add(s); if (i > 1) continue;
    const c = add(r.cone, r.airCars, q.x, q.y, q.z, 1, 1, 1); c.renderOrder = 3; air.push(c);
    }
    thrown.push(add(k.flat, k.beam, p.x, 0.08, p.z - 10.7, 6, 1, 22));
  }
  for (const s of [-1, 1]) { add(k.up, k.rear, s * size.x * 0.34, size.y * 0.56, size.z / 2 + 0.06, 0.5, 0.34, 1); }
  return (room) => { const l = Math.min(22, Math.max(1, room)); places.forEach((p, i) => { thrown[i].scale.z = l; thrown[i].position.z = p.z + 0.3 - l / 2; }); for (const c of air) c.scale.z = Math.min(1, l / 8); };      // the light stops at whatever is in front of the car
}
/** How strongly the pools show: 0 by day to 1 at night. cars: the same for the other cars' lamps. */
export function setGlow(dark, cars) {
  const k = glowKit();
  k.street.opacity = dark * 0.5; k.beam.opacity = cars * 0.25; const air = rayKit().airCars; air.uniforms.k.value = 0.13 * cars * cars; air.visible = cars > 0.02; const star = rayKit().starCars; star.opacity = 0.95 * cars; star.visible = cars > 0.02; k.rear.opacity = cars * 0.75;
  k.street.visible = dark > 0.02; k.beam.visible = k.rear.visible = cars > 0.02;
}
