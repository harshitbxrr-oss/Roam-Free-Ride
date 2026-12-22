// Light thrown by lamps: the shape of the car's own headlight beam, tail-light glow behind it, and the pools of light that street
// lamps and other cars' headlights leave on the road.
import * as THREE from "three";

/* The beam's picture, seen from the lamp. Low beam: a sharp cut-off just below level, rising to the right, brightest far down the road
   and weaker close to the car, so the road is lit evenly. High beam: no cut-off, a strong long centre. */
const HALF = 0.62;                                      // half the beam's width, in radians
function beamPicture(high) {
  const N = 512, c = document.createElement("canvas"); c.width = c.height = N; const g = c.getContext("2d"), im = g.createImageData(N, N), t = Math.tan(HALF), deg = 180 / Math.PI;
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const h = Math.atan((x / (N - 1) * 2 - 1) * t) * deg, v = Math.atan((y / (N - 1) * 2 - 1) * t) * deg;          // degrees right, degrees below level
    const near = Math.pow(3.2 / Math.max(3.2, v), 1.45), wide = 0.62 * Math.exp(-((h / 13) ** 2)) + 0.38 * Math.exp(-((h / 24) ** 2));
    let l;
    if (high) l = Math.max(near * wide * Math.min(1, Math.max(0, (v + 9) / 8)), 0.8 * Math.exp(-((h / 10) ** 2) - (((v - 1.2) / (v < 1.2 ? 2.6 : 4)) ** 2)));
    else { const cut = 1.1 - Math.min(2.2, Math.max(0, h - 1) * 0.26), k = Math.min(1, Math.max(0, (v - cut + 0.35) / 0.9)); l = near * wide * k * k * (3 - 2 * k) + 0.006 * Math.exp(-((h / 20) ** 2) - ((v / 14) ** 2)); }
    const edge = Math.min(1, Math.max(0, (HALF * deg - Math.hypot(h, v)) / 9)), s = Math.round(255 * Math.pow(Math.min(1, l * edge), 1 / 2.2)), i = (y * N + x) * 4;
    im.data[i] = s; im.data[i + 1] = s; im.data[i + 2] = s; im.data[i + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; return tex;
}
let low = null, high = null, tick = false;
/** The car's headlight beam and the red glow behind it. shadows: whether things in the beam throw shadows. */
export function makeBeams(length, shadows) {
  low ||= beamPicture(false); high ||= beamPicture(true);
  const beam = new THREE.SpotLight("#fff0da", 400, 130, HALF, 0.25, 1.2), tail = new THREE.Mesh(glowKit().flat, added(glowKit().street.map, new THREE.Color(1, 0.07, 0.035)));
  beam.map = low; beam.position.set(0, 1.75, -length / 2 - 0.1); beam.target.position.set(0, 1.75, -length / 2 - 30);      // a little above the lamps, so the road is not lit too flatly
  if (shadows) { beam.castShadow = true; beam.shadow.mapSize.set(512, 512); beam.shadow.autoUpdate = false; beam.shadow.bias = -0.0015; beam.shadow.normalBias = 0.04; beam.shadow.camera.near = 0.6; beam.shadow.radius = 1.5; }
  tail.material.polygonOffsetUnits = -6000;                                  // drawn over the road even where it slopes away from the car
  tail.position.set(0, 0.1, length / 2 + 0.9); tail.scale.set(4.6, 1, 4.2); tail.renderOrder = 1; tail.userData.lamp = true;      // a red pool on the road behind
  return { beam, tail };
}
/** Every frame. head: false, "low" or "high"; dark: 0 by day to 1 at night. */
export function setBeams(u, head, braking, dark) {
  // Off means no strength rather than hidden: hiding a light makes every surface rebuild its shader, which stalls the game.
  if (!head) u.beam.intensity = 0;
  if (u.beam.castShadow) u.beam.shadow.needsUpdate = !!head && dark > 0.05 && (tick = !tick);      // every other frame is enough
  if (head) { u.beam.map = head === "high" ? high : low; u.beam.intensity = (head === "high" ? 4200 : 3000) * (1.4 - 0.4 * dark); }
  if (u.tail) { const k = (braking ? 0.75 : head ? 0.2 : 0) * (0.15 + 0.85 * dark); u.tail.material.opacity = k; u.tail.visible = k > 0.01; }
}

/* Pools of light on the ground, as a soft picture laid just above the road and added to what is there. */
function soft(w, h, draw) { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const added = (map, color) => new THREE.MeshBasicMaterial({ map, color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -2000 });
let kit = null;
function glowKit() {
  if (kit) return kit;
  const round = soft(128, 128, (g) => { const r = g.createRadialGradient(64, 64, 0, 64, 64, 64); r.addColorStop(0, "#fff"); r.addColorStop(0.35, "#8a8a8a"); r.addColorStop(0.7, "#2a2a2a"); r.addColorStop(1, "#000"); g.fillStyle = r; g.fillRect(0, 0, 128, 128); });
  const throwT = soft(128, 256, (g) => { const im = g.createImageData(128, 256); for (let y = 0; y < 256; y++) for (let x = 0; x < 128; x++) { const d = 1 - y / 255, w = 0.16 + d * 0.3, s = Math.exp(-(((x / 127 - 0.5) / w) ** 2) * 2.2) * Math.min(1, (d + 0.01) * 14) * Math.pow(1 - d, 1.3) * Math.min(1, Math.min(x, 127 - x) / 14), v = 255 * Math.pow(s, 1 / 2.2), i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  kit = { flat, up: new THREE.PlaneGeometry(1, 1), street: added(round, new THREE.Color(1, 0.66, 0.34)), beam: added(throwT, new THREE.Color(1, 0.94, 0.84)), front: added(round, new THREE.Color(5, 4.7, 4.2)), rear: added(round, new THREE.Color(2.2, 0.09, 0.045)) };
  return kit;
}
/** Street lamps: a warm pool under each. spots: [x, y, z] on the ground. */
export function streetPools(spots) {
  const k = glowKit(), im = new THREE.InstancedMesh(k.flat, k.street, spots.length), m = new THREE.Matrix4();
  spots.forEach(([x, y, z], i) => im.setMatrixAt(i, m.makeScale(15, 1, 15).setPosition(x, y + 0.07, z)));
  im.renderOrder = 1; return im;
}
/** Another car's lamps: its light on the road ahead, bright spots at the front, red ones behind. The car faces -z. */
export function carGlow(g, size) {
  const k = glowKit(), add = (geo, mat, x, y, z, sx, sy, sz, turn = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.scale.set(sx, sy, sz); m.rotation.y = turn; m.renderOrder = 2; m.userData.lamp = true; g.add(m); };
  add(k.flat, k.beam, 0, 0.08, -size.z / 2 - 11, 9, 1, 22);
  for (const s of [-1, 1]) { add(k.up, k.front, s * size.x * 0.34, size.y * 0.47, -size.z / 2 - 0.06, 0.55, 0.4, 1, Math.PI); add(k.up, k.rear, s * size.x * 0.34, size.y * 0.56, size.z / 2 + 0.06, 0.5, 0.34, 1); }
}
/** How strongly the pools show: 0 by day to 1 at night. */
export function setGlow(dark) {
  const k = glowKit();
  k.street.opacity = dark * 0.5; k.beam.opacity = dark * 0.4; k.front.opacity = 0.25 + dark * 0.75; k.rear.opacity = 0.15 + dark * 0.6;
  k.street.visible = k.beam.visible = dark > 0.02;
}
