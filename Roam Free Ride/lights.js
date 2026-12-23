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
  const y = lampY, z = lampZ + 0.12;                                           // at the lamps' own height, just behind their glass
  beam.map = low; beam.userData.low = low; beam.userData.high = high; beam.position.set(0, y, z); beam.target.position.set(0, y, z - 30); beam.userData.gain = (1.75 / (y + 0.15)) ** 0.9;
  if (shadows) { beam.castShadow = true; beam.shadow.mapSize.set(512, 512); beam.shadow.autoUpdate = false; beam.shadow.bias = -0.0015; beam.shadow.normalBias = 0.04; beam.shadow.camera.near = Math.max(0.3, Math.min(y * 1.3, z + length / 2 + 0.08)); /* past the car's own nose, yet before the first lit bit of road: nearer than this the beam's picture is not applied */ beam.shadow.radius = 1.5; }
  tail.material.polygonOffsetUnits = -6000;                                  // drawn over the road even where it slopes away from the car
  tail.position.set(0, 0.1, length / 2 + 0.9); tail.scale.set(4.6, 1, 4.2); tail.renderOrder = 1; tail.userData.lamp = true;      // a red pool on the road behind
  return { beam, tail };
}
/** Every frame. head: false, "low" or "high"; dark: 0 by day to 1 at night. */
export function setBeams(u, head, braking, dark) {
  if (u.rays) setRays(u.rays, head, dark);
  // Off means no strength rather than hidden: hiding a light makes every surface rebuild its shader, which stalls the game.
  if (!head) u.beam.intensity = 0;
  if (u.beam.castShadow) { u.beam.shadow.intensity = dark > 0.05 && u.beam.shadow.map ? 1 : 0; u.beam.shadow.needsUpdate = !!head && dark > 0.05 && (tick = !tick); }      // every other frame is enough
  if (head) { u.beam.map = u.beam.userData[head]; u.beam.intensity = (head === "high" ? 4200 : 3000) * (1.4 - 0.4 * dark) * u.beam.userData.gain; }
  if (u.tail) { const k = (braking ? 0.75 : head ? 0.2 : 0) * (0.15 + 0.85 * dark); u.tail.material.opacity = k; u.tail.visible = k > 0.01; }
}

/** The middle of each headlamp, left and right, in the car's own space (the car faces -z), found from the parts that light up. */
export function lampPlaces(body, size, mats) {
  body.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), m = new THREE.Matrix4(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), sides = [[], []];
  body.traverse((o) => {
    if (!o.isMesh || o.userData.lamp) return;
    const list = [].concat(o.material); if (!list.some((x) => mats.includes(x))) return;
    const p = o.geometry.attributes.position, ix = o.geometry.index, all = (ix || p).count, parts = Array.isArray(o.material) && o.geometry.groups.length ? o.geometry.groups.filter((g) => mats.includes(o.material[g.materialIndex])) : [{ start: 0, count: all }];
    m.multiplyMatrices(inv, o.matrixWorld);
    for (const g of parts) for (let t = g.start; t < Math.min(all, g.start + g.count); t += 3) {
      const v = (k, to) => to.fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(m); v(0, a); v(1, b); v(2, c);
      const x = (a.x + b.x + c.x) / 3, y = (a.y + b.y + c.y) / 3, z = (a.z + b.z + c.z) / 3;
      if (z > -size.z * 0.27 || Math.abs(x) < size.x * 0.18 || y > size.y * 0.75 || y < size.y * 0.2) continue;
      const area = n.crossVectors(b.sub(a), c.sub(a)).length();
      sides[x > 0 ? 1 : 0].push([x, y, z, area * x * x]);
    }
  });
  return sides.map((l) => {
    let w = 0, x = 0, y = 0, z = 0; for (const q of l) { w += q[3]; x += q[0] * q[3]; y += q[1] * q[3]; z += q[2] * q[3]; }
    if (!(w > 1e-7)) return null;
    x /= w; y /= w; z /= w;
    for (const q of l) if (Math.hypot(q[0] - x, q[1] - y) < 0.12) z = Math.min(z, q[2]);      // the front of the lamp
    return new THREE.Vector3(x, y, z - 0.03);
  });
}
/* What makes the beam visibly come out of the lamps: a bright glow on each lens, faint rays through the air, and light on the road that
   begins right in front of each lamp and runs into the main beam. */
let ray = null;
function rayKit() {
  if (ray) return ray;
  const star = soft(128, 128, (g) => { const im = g.createImageData(128, 128); for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const r = Math.hypot(x - 63.5, y - 63.5) / 63.5, s = Math.max(0, Math.exp(-((r / 0.16) ** 2)) + 0.16 * Math.exp(-((r / 0.42) ** 2)) - 0.001) * Math.min(1, Math.max(0, (1 - r) * 5)), v = 255 * Math.pow(Math.min(1, s), 1 / 2.2), i = (y * 128 + x) * 4; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); });
  const air = new THREE.ShaderMaterial({
    uniforms: { k: { value: 0 }, color: { value: new THREE.Color("#fff0da") } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: "varying vec3 n, e; varying float t; void main() { vec4 p = modelViewMatrix * vec4(position, 1.0); n = normalMatrix * normal; e = -p.xyz; t = 1.0 - uv.y; gl_Position = projectionMatrix * p; }",
    fragmentShader: "uniform float k; uniform vec3 color; varying vec3 n, e; varying float t; void main() { float f = abs(dot(n, e) / max(length(n) * length(e), 0.0001)); float a = (0.12 + f * f) * pow(max(1.0 - t, 0.0), 2.2) * min(1.0, length(e) * 0.4); gl_FragColor = vec4(color * a * k, 1.0);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}",
  });
  const L = 8, cone = new THREE.CylinderGeometry(0.06, 1.15, L, 28, 1, true).translate(0, -L / 2, 0).rotateX(Math.PI / 2 + 0.035).rotateY(0);      // the narrow end at the lamp, opening forwards and a touch down
  ray = { airCars: air.clone(), star: new THREE.SpriteMaterial({ map: star, color: new THREE.Color(9, 8.5, 7.5), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }), air, cone, road: added(glowKit().beam.map, new THREE.Color(1, 0.94, 0.84)) };
  return ray;
}
export function makeRays(body, places) {
  const k = rayKit(), all = new THREE.Group(), at = new THREE.Vector3(), way = new THREE.Vector3();
  for (const p of places) {
    const s = new THREE.Sprite(k.star); s.position.copy(p); s.scale.setScalar(0.85);
    s.onBeforeRender = (r, sc, cam) => { s.getWorldPosition(at); way.set(0, 0, -1).transformDirection(body.matrixWorld); const f = at.negate().add(cam.getWorldPosition(new THREE.Vector3())).normalize().dot(way); k.star.opacity = k.star.userData.k * (0.3 + 0.7 * Math.max(0, f)); };      // brightest looking into the lamp
    const c = new THREE.Mesh(k.cone, k.air); c.position.copy(p); c.position.z += 0.16;                 // the light through the air starts inside the lamp, behind its glass
    const road = new THREE.Mesh(glowKit().flat, k.road); road.position.set(p.x, 0.085, p.z - 7.6); road.scale.set(4.6, 1, 16);
    c.renderOrder = 3; s.renderOrder = 4; road.renderOrder = 1; all.add(s, c, road);
  }
  all.traverse((o) => { o.userData.lamp = true; }); body.add(all); return all;
}
function setRays(all, head, dark) {
  const k = rayKit(), high = head === "high" ? 1.35 : 1;
  all.visible = !!head; if (!head) return;
  k.star.userData.k = Math.min(1, (0.4 + 0.45 * dark) * high); k.air.uniforms.k.value = 0.17 * dark * dark * high; k.road.opacity = Math.min(1, 0.5 * dark * high);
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
  kit = { flat, up: new THREE.PlaneGeometry(1, 1), street: added(round, new THREE.Color(1, 0.66, 0.34)), beam: added(throwT, new THREE.Color(1, 0.94, 0.84)), front: added(round, new THREE.Color(5, 4.7, 4.2)), rear: added(round, new THREE.Color(2.2, 0.09, 0.045)) };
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
    add(k.up, k.front, p.x, p.y, p.z - 0.02, 0.5, 0.4, 1, Math.PI);
    const c = add(r.cone, r.airCars, p.x, p.y, p.z + 0.16, 1, 1, 1); c.renderOrder = 3; air.push(c);
    thrown.push(add(k.flat, k.beam, p.x, 0.08, p.z - 10.7, 6, 1, 22));
  }
  for (const s of [-1, 1]) { add(k.up, k.rear, s * size.x * 0.34, size.y * 0.56, size.z / 2 + 0.06, 0.5, 0.34, 1); }
  return (room) => { const l = Math.min(22, Math.max(1, room)); places.forEach((p, i) => { thrown[i].scale.z = l; thrown[i].position.z = p.z + 0.3 - l / 2; air[i].scale.z = Math.min(1, l / 8); }); };      // the light stops at whatever is in front of the car
}
/** How strongly the pools show: 0 by day to 1 at night. cars: the same for the other cars' lamps. */
export function setGlow(dark, cars) {
  const k = glowKit();
  k.street.opacity = dark * 0.5; k.beam.opacity = cars * 0.25; const air = rayKit().airCars; air.uniforms.k.value = 0.13 * cars * cars; air.visible = cars > 0.02; k.front.opacity = cars; k.rear.opacity = cars * 0.75;
  k.street.visible = dark > 0.02; k.beam.visible = k.front.visible = k.rear.visible = cars > 0.02;
}
