/* Movie Talkies: the open-air cinema of a private drive, beside the road in Goa. Friends park side by side before a big screen and see a film together
   (film.js brings the film). Here: how the ground lies there, the screen and all that stands round it, and the panel with which the film is run. */
import * as THREE from "three";
const smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t;
export const NAME = "Movie Talkies";
/** How far from the road's middle the screen stands; how wide and high its picture is, and how high above the ground. */
export const FAR = 57, WIDE = 32, HIGH = 18, FOOT = 5.2;
/** The place beside the road: like a lake place (lakeside.js), with level ground in place of the lake. */
export const talkiesAt = (w) => { for (const z of w.at) if (w.fine(z)) return { z, c: z, side: w.side, own: false, around: w.around, cinema: true }; return null; };
/** The platform the cars stand on: RISE metres above the ground round it, with a ramp up to it from the road. */
export const RISE = 0.7; const HALF = 31, FROM = 13.2, UP = 19.4, END = 37;
export const lifted = (d) => (d > END + 0.4 ? 0 : RISE * smooth(FROM, UP, d));
function floorLook(m) {
  m.onBeforeCompile = (sh) => {                                    // uv: metres along the road from its middle, metres out from the road
    sh.uniforms.uNight = floorNight; sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec2 spot; attribute float wall; varying vec2 vS; varying float vWall;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vS = spot; vWall = wall;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
      varying vec2 vS; varying float vWall; uniform float uNight; float shine_ = 0.0, paint_ = 0.0, joint_ = 0.0; vec3 lamp_ = vec3(0.0);
      float fh(vec2 p) { vec3 q = fract(p.xyx * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); } float fn(vec2 p) { p += 300.0; vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(fh(i), fh(i + vec2(1, 0)), f.x), mix(fh(i + vec2(0, 1)), fh(i + vec2(1, 1)), f.x), f.y); }
      float bar(float v, float half_, float w) { return 1.0 - smoothstep(half_ - w, half_ + w, abs(v)); } float in_(float v, float a, float b, float w) { return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v)); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 s = vS; float wx = fwidth(s.x) * 0.7 + 0.004, wz = fwidth(s.y) * 0.7 + 0.004, fine = 1.0 - smoothstep(0.01, 0.06, max(wx, wz));
          vec2 slab = vec2(s.x / 3.1, (s.y - 19.4) / 2.93), cell = floor(slab), in2 = fract(slab); float grain = fn(s * 42.0) * 0.5 + fn(s * 150.0) * 0.5, cloud = fn(s * 0.45) * 0.6 + fn(s * 1.9 + 7.0) * 0.4;
          vec3 floor_ = mix(vec3(0.225, 0.222, 0.215), vec3(0.30, 0.295, 0.28), cloud) * (0.93 + 0.12 * fh(cell)) * mix(1.0, 0.82 + 0.36 * grain, fine);
          joint_ = max(1.0 - smoothstep(0.012, 0.012 + wx * 1.4, min(in2.x, 1.0 - in2.x) * 3.1), 1.0 - smoothstep(0.012, 0.012 + wz * 1.4, min(in2.y, 1.0 - in2.y) * 2.93)) * step(19.4, s.y); floor_ *= 1.0 - 0.5 * joint_;
          float ramp = 1.0 - smoothstep(19.2, 19.4, s.y); floor_ = mix(floor_, floor_ * (0.75 + 0.25 * step(0.5, fract(s.y * 3.2))), ramp * fine);      // ribs on the ramp, for grip
          float bays = 0.0; for (int i = -3; i <= 3; i++) bays = max(bays, bar(s.x - float(i) * 10.0 + 0.0, 0.07, wx) * step(-2.5, float(i)) * step(float(i), 2.5)); bays *= in_(s.y, 20.4, 30.6, wz);
          float ends = bar(s.y - 30.6, 0.07, wz) * in_(s.x, -20.07, 20.07, wx); bays = max(bays, ends);
          float edge = max(bar(abs(s.x) - 30.35, 0.13, wx) * in_(s.y, 19.6, 36.4, wz), bar(s.y - 36.4, 0.13, wz) * in_(s.x, -30.4, 30.4, wx)); float lip = bar(s.y - 19.55, 0.12, wz) * in_(s.x, -30.4, 30.4, wx);
          float arrow = 0.0; for (int k = 0; k < 2; k++) { vec2 a = vec2(abs(s.x - (k == 0 ? -24.8 : 24.8)), s.y - 25.0); arrow = max(arrow, max(in_(a.y, -2.2, 0.4, wz) * (1.0 - smoothstep(0.14 - wx, 0.14 + wx, a.x)), in_(a.y, 0.4, 1.9, wz) * (1.0 - smoothstep(-wx, wx, a.x - (1.9 - a.y) * 0.45)))); }
          float worn = 0.72 + 0.28 * smoothstep(0.25, 0.6, fn(s * 6.0)); paint_ = max(max(bays, arrow), 0.0) * worn; floor_ = mix(floor_, vec3(0.72, 0.71, 0.66), paint_ * 0.9); float gold_ = max(edge, lip) * worn; floor_ = mix(floor_, vec3(0.78, 0.44, 0.05), gold_ * 0.9); paint_ = max(paint_, gold_);
          vec2 stud = vec2(mod(s.x + 1.55, 3.1) - 1.55, s.y - 36.75); float dot1 = 1.0 - smoothstep(0.07, 0.10 + wx, length(stud)); vec2 stud2 = vec2(abs(s.x) - 30.72, mod(s.y, 2.0) - 1.0); dot1 = max(dot1, 1.0 - smoothstep(0.07, 0.10 + wx, length(stud2))); lamp_ = vec3(1.0, 0.66, 0.28) * dot1 * step(19.4, s.y); floor_ = mix(floor_, vec3(0.75, 0.7, 0.6), dot1);
          vec3 side_ = vec3(0.50, 0.46, 0.39) * (0.85 + 0.2 * fn(s * 3.0)); diffuseColor.rgb = mix(floor_, side_, step(0.5, vWall)); }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n roughnessFactor = mix(0.82, 0.55, paint_);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n totalEmissiveRadiance += lamp_ * uNight * 5.0;");
  }; m.customProgramCacheKey = () => "talkiesfloor"; return m;
}
export const floorNight = { value: 0 }; let floorMat = null;
/** The platform between z0 and z1 (it is built with the road it stands beside). o: as for buildLake; top(z, d): the height on it. */
export function* buildPlatform(p, group, z0, z1, o, top) {
  const a = Math.min(z0, p.c + HALF), b = Math.max(z1, p.c - HALF); if (a - b < 0.2) return; floorMat ||= floorLook(new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.82, metalness: 0, side: THREE.DoubleSide }));
  const outs = [11.35, 12.2, 13.2, 14.4, 15.6, 16.9, 18.2, 19.4, 22, 25, 28, 31, 34, END], rows = Math.max(1, Math.ceil((a - b) / 2)), pos = [], spot = [], wall = [], idx = [], add = (z, d, h, w) => { const [x, zz] = o.spot(z, p.side * d); pos.push(x, h, zz); spot.push(p.c - z, d); wall.push(w); return pos.length / 3 - 1; };
  const quad = (i, j, k, l) => idx.push(i, j, k, j, l, k);
  let was = null; for (let r = 0; r <= rows; r++) { const z = a + (b - a) * r / rows, now = outs.map((d) => add(z, d, top(z, d), 0)); now.push(add(z, END, top(z, END), 1), add(z, END + 0.02, top(z, END) - 2, 1)); if (was) { for (let k = 0; k < outs.length - 1; k++) quad(was[k], was[k + 1], now[k], now[k + 1]); const n = outs.length; quad(was[n], was[n + 1], now[n], now[n + 1]); } was = now; if (r % 8 === 7) yield; }
  for (const s of [-HALF, HALF]) { const z = p.c - s; if (!(z <= z0 && z > z1)) continue; let w = null; for (const d of outs) { const n = [add(z, d, top(z, d), 1), add(z, d, top(z, d) - (d < 12.5 ? 0.3 : 2), 1)]; if (w) quad(w[0], w[1], n[0], n[1]); w = n; } }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("spot", new THREE.Float32BufferAttribute(spot, 2)); g.setAttribute("wall", new THREE.Float32BufferAttribute(wall, 1)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) if (!wall[i] && n.getY(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i));
  if (n.getY(0) >= 0) { let up = 0; const P = g.attributes.position, v = [0, 1, 2].map((k) => new THREE.Vector3().fromBufferAttribute(P, idx[k])); up = v[1].sub(v[0]).cross(v[2].sub(v[0])).y; if (up < 0) for (let i = 0; i < idx.length; i += 3) { const t = idx[i + 1]; idx[i + 1] = idx[i + 2]; idx[i + 2] = t; } g.setIndex(idx); }      // the upper side is the front
  const m = new THREE.Mesh(g, floorMat); m.receiveShadow = true; m.renderOrder = 1; group.add(m); yield;
}
/** The land with room for it. s, d: metres along the road from its middle, and out from the road; top: how high the car park lies there; h: the land without it. */
export function levelled(s, d, h, top) { const a = Math.abs(s), k = (1 - smooth(37, 74, a)) * (1 - smooth(74, 128, d)); return k <= 0 ? h : mix(h, top - (a < 31.5 && d > 12 && d < 37 ? 0.4 : 0.1), k); }

/* ---------------------------------------------------------------- the picture */
/* The world's picture is given a film's look at the very end; the cinema's screen is led round that, so that a film has its own colours. */
const UNDO = `uniform float uExp; vec3 undone(vec3 c) {
    const mat3 I = mat3(0.59719, 0.07600, 0.02840, 0.35458, 0.90834, 0.13383, 0.04823, 0.01566, 0.83777), O = mat3(1.60475, -0.10208, -0.00327, -0.53108, 1.10813, -0.07276, -0.07367, -0.00605, 1.07602);
    vec3 y = clamp(inverse(O) * c, 0.0, 0.93), A = 1.0 - 0.983729 * y, B = 0.0245786 - 0.4329510 * y, C = 0.000090537 + 0.238081 * y; return max(inverse(I) * ((-B + sqrt(B * B + 4.0 * A * C)) / (2.0 * A)), 0.0) * 0.6 / uExp; }`;
function posterPicture() {
  const c = document.createElement("canvas"); c.width = 1280; c.height = 720; const x = c.getContext("2d"), g = x.createLinearGradient(0, 0, 0, 720); g.addColorStop(0, "#2b1147"); g.addColorStop(0.55, "#a3274f"); g.addColorStop(1, "#f0863a"); x.fillStyle = g; x.fillRect(0, 0, 1280, 720);
  x.save(); x.translate(640, 560); for (let i = 0; i < 26; i++) { x.rotate(Math.PI * 2 / 26); x.fillStyle = "rgba(255,214,130,0.10)"; x.beginPath(); x.moveTo(0, 0); x.lineTo(-60, -1000); x.lineTo(60, -1000); x.fill(); } x.restore();
  x.fillStyle = "#ffd98a"; x.beginPath(); x.arc(640, 560, 120, Math.PI, 0); x.fill(); x.fillStyle = "#1b0d2c"; x.fillRect(0, 560, 1280, 160);
  const palm = (px, py, k) => { x.strokeStyle = x.fillStyle = "#140a22"; x.lineWidth = 11 * k; x.beginPath(); x.moveTo(px, py); x.quadraticCurveTo(px + 16 * k, py - 120 * k, px + 46 * k, py - 230 * k); x.stroke(); for (let i = 0; i < 9; i++) { const a = -Math.PI * (0.02 + i * 0.12); x.save(); x.translate(px + 46 * k, py - 230 * k); x.rotate(a); x.beginPath(); x.moveTo(0, 0); x.quadraticCurveTo(66 * k, -30 * k, 125 * k, 26 * k); x.quadraticCurveTo(62 * k, -6 * k, 0, 9 * k); x.fill(); x.restore(); } };
  palm(120, 570, 1.25); palm(235, 575, 0.85); palm(1035, 575, 1.0); palm(1130, 570, 1.35);
  x.textAlign = "center"; x.shadowColor = "rgba(0,0,0,.6)"; x.shadowBlur = 18; x.fillStyle = "#fff4d8"; x.font = '700 132px Bahnschrift, "DIN Alternate", sans-serif'; x.fillText("MOVIE TALKIES", 640, 250); x.shadowBlur = 8; x.font = '600 44px Bahnschrift, "DIN Alternate", sans-serif'; x.fillText("G O A", 640, 318); x.shadowBlur = 0; x.fillStyle = "#ffe7b8"; x.font = '500 38px Bahnschrift, "DIN Alternate", sans-serif'; x.fillText("Park here, add your film and see it together", 640, 655);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}
function signPicture(words, small) {
  const c = document.createElement("canvas"); c.width = 2048; c.height = 256; const x = c.getContext("2d"); x.fillStyle = "#0f2f39"; x.fillRect(0, 0, 2048, 256); x.strokeStyle = "#f3c46b"; x.lineWidth = 10; x.strokeRect(14, 14, 2020, 228); x.textAlign = "center"; x.textBaseline = "middle"; x.fillStyle = "#fff1cf"; x.font = `700 ${small ? 96 : 188}px Bahnschrift, "DIN Alternate", sans-serif`; x.letterSpacing = small ? "14px" : "34px"; x.fillText(words, 1024, 138, 1900);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** All that stands there; +z looks towards the road, the middle of the ground under the screen is (0, 0, 0). film: from film.js. */
export function makeTalkies(film) {
  const g = new THREE.Group(), U = { uTime: { value: 0 }, uNight: { value: 0 }, uExp: { value: 1 }, uPic: { value: null }, uPoster: { value: posterPicture() }, uShown: { value: 0 }, uFit: { value: new THREE.Vector2(1, 1) } }, V = new THREE.VideoTexture(film.el); V.colorSpace = THREE.NoColorSpace; V.minFilter = V.magFilter = THREE.LinearFilter; V.generateMipmaps = false; U.uPic.value = V;
  const cream = "#e9dcc0", teal = "#1f7f86", coral = "#d9644a", gold = "#d6a044", dark = "#23262b", box = new THREE.BoxGeometry(1, 1, 1), parts = [], m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const put = (x, y, z, w, h, d, tone, turn = 0, lean = 0) => parts.push([m4.compose(new THREE.Vector3(x, y, z), q.setFromEuler(e.set(lean, turn, 0)), new THREE.Vector3(w, h, d)).clone(), tone]);
  const mid = FOOT + HIGH / 2, top = FOOT + HIGH;
  // the wall behind the picture, its frame, and the steel that holds it up
  put(0, mid, -0.55, WIDE + 1.6, HIGH + 1.6, 0.7, "#17181b"); for (const s of [-1, 1]) { put(s * (WIDE / 2 + 0.55), mid, 0, 0.7, HIGH + 1.8, 0.9, gold); put(0, mid + s * (HIGH / 2 + 0.55), 0, WIDE + 1.8, 0.7, 0.9, gold); }
  for (let i = -3; i <= 3; i++) { put(i * 5, (top + 0.6) / 2, -1.5, 0.45, top + 0.6, 0.45, dark); put(i * 5, top * 0.36, -4.2, 0.3, top * 0.86, 0.3, dark, 0, 0.42); put(i * 5, 0.2, -7.4, 1.5, 0.7, 1.5, "#8b8d8e"); } for (const y of [3, 9, 15, 21]) put(0, y, -1.75, 31, 0.28, 0.28, dark);
  // the base: a long low stage
  put(0, 1.5, 0.4, WIDE + 9, 3, 3, cream); put(0, 3.12, 0.5, WIDE + 9.6, 0.32, 3.5, teal); put(0, 0.35, 0.9, WIDE + 10, 0.7, 3.4, coral); for (let i = -9; i <= 9; i++) put(i * 2.05, 1.75, 1.97, 0.5, 2.1, 0.14, i % 2 ? teal : coral);
  // a stepped tower on either side, as the old picture palaces had them
  for (const s of [-1, 1]) { const X = s * (WIDE / 2 + 4); put(X, 11.5, -0.2, 4.6, 23, 3.4, cream); put(X, 25, -0.2, 3.4, 4.4, 2.8, cream); put(X, 28.6, -0.2, 2.1, 3.4, 2.1, teal); put(X, 31.6, -0.2, 0.7, 3.6, 0.7, gold); for (const k of [-1, 0, 1]) put(X + k * 1.15, 13.5, 1.6, 0.42, 21 - Math.abs(k) * 3, 0.5, k ? coral : gold); for (const y of [23.1, 27.2, 30.2]) put(X, y, -0.2, y > 30 ? 2.5 : y > 27 ? 3.8 : 5.1, 0.3, y > 30 ? 2.5 : 3.7, teal); }
  // the board above, with its name
  put(0, top + 3.4, -0.3, 27, 3.9, 1.1, teal); put(0, top + 5.6, -0.3, 20, 0.5, 1.3, gold); put(0, top + 1.2, -0.3, 30, 0.4, 1.3, gold);
  // the booth the films are shown from, and lamps on posts round the car park
  const back = FAR - 14.4; put(-28.2, 1.5, back - 2, 3.4, 3, 3.2, cream); put(-28.2, 3.15, back - 2, 4, 0.3, 3.8, coral); put(-28.2, 1.9, back - 3.65, 1.3, 0.8, 0.12, "#111417"); for (const s of [-1, 1]) for (const z of [17.5, 29, 41]) put(s * 33.4, 3, z, 0.16, 6, 0.16, dark);
  const im = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.72, metalness: 0.05 }), parts.length), tint = new THREE.Color(); parts.forEach(([m, tone], i) => { im.setMatrixAt(i, m); im.setColorAt(i, tint.set(tone)); }); im.castShadow = im.receiveShadow = true; g.add(im);
  // bulbs: round the board and the picture, and on the wires over the car park; their light runs along
  const bulbs = [], bulb = (x, y, z, warm = 1) => bulbs.push([x, y, z, warm]); for (let x = -13; x <= 13; x += 0.8) { bulb(x, top + 5.15, 0.4); bulb(x, top + 1.65, 0.4); } for (let y = top + 2.2; y < top + 5; y += 0.8) for (const s of [-1, 1]) bulb(s * 13.2, y, 0.4); for (let y = 4; y < 30; y += 0.9) for (const s of [-1, 1]) bulb(s * (WIDE / 2 + 1.9), Math.min(y, 24), 1.5);
  const wire = []; for (const s of [-1, 1]) for (const [a, b] of [[17.5, 29], [29, 41]]) for (let k = 0; k <= 12; k++) { const t = k / 12, y = 5.95 - 1.1 * Math.sin(t * Math.PI), z = mix(a, b, t); bulb(s * 33.4, y - 0.12, z, 2 + (k % 4)); if (k < 12) { const t2 = (k + 1) / 12; wire.push(s * 33.4, y, z, s * 33.4, 5.95 - 1.1 * Math.sin(t2 * Math.PI), mix(a, b, t2)); } }
  const lit = new THREE.MeshBasicMaterial({ color: "#ffffff" }); lit.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, U); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float kind; varying float vKind, vNo;").replace("#include <begin_vertex>", "#include <begin_vertex>\n vKind = kind; vNo = float(gl_InstanceID);"); sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vKind, vNo; uniform float uTime, uNight;").replace("#include <color_fragment>", "#include <color_fragment>\n { vec3 c_ = vKind < 1.5 ? vec3(1.0, 0.72, 0.34) : vKind < 2.5 ? vec3(1.0, 0.3, 0.22) : vKind < 3.5 ? vec3(0.3, 0.85, 0.5) : vKind < 4.5 ? vec3(0.35, 0.6, 1.0) : vec3(1.0, 0.8, 0.3); float run_ = vKind < 1.5 ? 0.35 + 0.65 * smoothstep(0.1, 0.9, 0.5 + 0.5 * cos((vNo * 0.25 - uTime * 0.9) * 6.283)) : 0.8 + 0.2 * sin(uTime * 1.3 + vNo); diffuseColor.rgb = c_ * run_ * mix(0.9, 4.2, uNight); }"); }; lit.customProgramCacheKey = () => "talkiesbulb";
  const bg = new THREE.SphereGeometry(0.13, 8, 6), bm = new THREE.InstancedMesh(bg, lit, bulbs.length); bg.setAttribute("kind", new THREE.InstancedBufferAttribute(new Float32Array(bulbs.map((b) => b[3])), 1)); bulbs.forEach(([x, y, z], i) => bm.setMatrixAt(i, m4.makeTranslation(x, y, z))); g.add(bm);
  const wg = new THREE.BufferGeometry(); wg.setAttribute("position", new THREE.Float32BufferAttribute(wire, 3)); g.add(new THREE.LineSegments(wg, new THREE.LineBasicMaterial({ color: "#15171a" })));
  const board = (pic, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: pic, emissive: "#ffffff", emissiveMap: pic, emissiveIntensity: 0.25, roughness: 0.6 })); m.position.set(x, y, z); g.add(m); return m.material; };
  const boards = [board(signPicture("MOVIE TALKIES"), 25.2, 3.15, 0, top + 3.4, 0.28), board(signPicture("GOA  ·  FILMS UNDER THE STARS", true), 21, 2.1, 0, 1.75, 2.06)];
  // the numbers of the four bays, painted on the platform
  { const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const x = c.getContext("2d"); x.fillStyle = "#d8d4c6"; x.textAlign = "center"; x.textBaseline = "middle"; x.font = '700 220px Bahnschrift, "DIN Alternate", sans-serif'; ["1", "2", "3", "4"].forEach((t, i) => x.fillText(t, 128 + i * 256, 138)); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
    const mat = new THREE.MeshStandardMaterial({ map: t, transparent: true, opacity: 0.85, roughness: 0.6, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6 }); for (let i = 0; i < 4; i++) { const g1 = new THREE.PlaneGeometry(2.2, 2.2).rotateX(-Math.PI / 2), uv = g1.attributes.uv; for (let k = 0; k < 4; k++) uv.setX(k, (uv.getX(k) + i) / 4); const m = new THREE.Mesh(g1, mat); m.position.set(-15 + i * 10, RISE + 0.02, FAR - 29.2); m.receiveShadow = true; m.renderOrder = 2; g.add(m); } }
  // the picture itself
  const PICK = `uniform sampler2D uPic, uPoster; uniform float uShown; uniform vec2 uFit; vec3 lin(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
    vec3 film(vec2 p) { vec2 q = (p - 0.5) / uFit + 0.5; float in_ = step(0.0, q.x) * step(q.x, 1.0) * step(0.0, q.y) * step(q.y, 1.0); return mix(textureLod(uPoster, p, 0.0).rgb, lin(texture2D(uPic, q).rgb) * in_, uShown); }`;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(WIDE, HIGH), new THREE.ShaderMaterial({ uniforms: U, vertexShader: "varying vec2 vQ; void main() { vQ = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: `varying vec2 vQ; ${PICK} ${UNDO} void main() { gl_FragColor = vec4(undone(film(vQ)), 1.0); }` })); screen.position.set(0, mid, 0.06); g.add(screen);
  // its light on the ground before it
  const spill = new THREE.Mesh(new THREE.PlaneGeometry(64, 46).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8, vertexShader: "varying vec3 vP; void main() { vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: `varying vec3 vP; uniform float uNight; ${PICK} void main() { vec3 c = vec3(0.0); for (int i = 0; i < 3; i++) for (int j = 0; j < 2; j++) c += film(vec2(clamp(0.5 + vP.x / 90.0, 0.2, 0.8) + (float(i) - 1.0) * 0.17, 0.3 + 0.4 * float(j))); float z = vP.z + 23.0; vec3 to = vec3(-vP.x * 0.6, 12.0, -z - 3.0); float k = 34.0 * 12.0 * (z + 3.0) / pow(dot(to, to), 1.5); gl_FragColor = vec4(min(c / 6.0 * k * 0.03, vec3(0.32)) * mix(0.12, 1.0, uNight) * smoothstep(32.0, 20.0, abs(vP.x)) * smoothstep(46.0, 34.0, z) * smoothstep(1.5, 6.0, z), 1.0); }` })); spill.position.set(0, RISE + 0.05, 26); spill.renderOrder = 5; g.add(spill);
  return { group: g, screen, tick(dt, night, exposure) {
    U.uTime.value = (U.uTime.value + dt) % 3600; floorNight.value = U.uNight.value += (night - U.uNight.value) * Math.min(1, dt * 2); U.uExp.value = exposure || 1; U.uShown.value += ((film.seen ? 1 : 0) - U.uShown.value) * Math.min(1, dt * 3); for (const b of boards) b.emissiveIntensity = mix(0.12, 1.5, U.uNight.value);
    if (film.seen) { const a = film.el.videoWidth / film.el.videoHeight, s = WIDE / HIGH; U.uFit.value.set(Math.min(1, a / s), Math.min(1, s / a)); }
  } };
}

/* ---------------------------------------------------------------- the panel */
const clock = (s) => { s = Math.max(0, Math.floor(s || 0)); const h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; return (h ? h + ":" + String(m).padStart(2, "0") : m) + ":" + String(s % 60).padStart(2, "0"); };
const pic = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PLAY = pic('<path d="M7 4.500v15l12-7.500z" fill="currentColor"/>'), PAUSE = pic('<path d="M8 5v14M16 5v14" stroke-width="3.200"/>');
/** on: { film, who(id) → a friend's name, view() → 0 to 2, look(), vol(v?) } */
export function talkiesPanel(root, on) {
  const { film } = on; root.innerHTML = `<div class="tk-top"><b>${NAME}</b><span id="tkName"></span></div><p id="tkNote" role="status"></p><div class="tk-row"><button type="button" id="tkAdd">Add a film</button><button type="button" id="tkRun" aria-label="Play or pause"></button><input type="range" id="tkSeek" min="0" max="1000" value="0" step="1" aria-label="Place in the film"><span id="tkTime"></span></div><div class="tk-row"><label>Film sound <input type="range" id="tkVol" min="0" max="100" step="1" aria-label="Film sound"></label><button type="button" id="tkLook"></button><button type="button" id="tkNext">Next film</button><button type="button" id="tkStop">Stop</button></div>`;
  const $ = (id) => root.querySelector("#" + id); let held = false; const done = (e) => e.currentTarget.blur();
  $("tkAdd").onclick = (e) => { film.choose(); done(e); }; $("tkRun").onclick = (e) => { film.toggle(); done(e); }; $("tkLook").onclick = (e) => { on.look(); draw(); done(e); }; $("tkNext").onclick = (e) => { film.show((film.at + 1) % film.list.length); done(e); }; $("tkStop").onclick = (e) => { film.stop(); done(e); };
  $("tkSeek").oninput = () => { held = true; $("tkTime").textContent = clock($("tkSeek").value / 1000 * film.long) + " / " + clock(film.long); }; $("tkSeek").onchange = (e) => { film.seek(e.target.value / 1000 * film.long); held = false; e.target.blur(); }; $("tkVol").oninput = (e) => on.vol(e.target.value / 100); $("tkVol").onchange = (e) => e.target.blur();
  const text = (el, v) => { if (el.textContent !== v) el.textContent = v; };
  function draw() {
    if (root.hidden) return; const t = film.now(), run = !film.paused(); text($("tkName"), film.on ? film.name + (film.mine ? "" : " · from " + on.who(film.by)) : "No film yet");
    text($("tkNote"), film.held ? "Click or press a key to start the film" : film.note || (film.on ? (film.seen || film.failed ? "" : "The film is on its way…") : "Choose a film on this device. Your friends see and hear it with you; the file stays here."));
    const b = $("tkRun"), want = run ? "1" : "0"; if (b.dataset.run !== want) { b.dataset.run = want; b.innerHTML = run ? PAUSE : PLAY; } b.hidden = $("tkSeek").hidden = $("tkTime").hidden = !film.on; $("tkStop").hidden = !film.mine; $("tkNext").hidden = !(film.mine && film.list.length > 1); text($("tkAdd"), film.mine ? "Add another" : "Add a film");
    if (film.on && !held) { $("tkSeek").value = film.long ? t / film.long * 1000 : 0; text($("tkTime"), clock(t) + " / " + clock(film.long)); } text($("tkLook"), ["Watch the screen", "Screen only", "Back to the car"][on.view()]); if (document.activeElement !== $("tkVol")) $("tkVol").value = Math.round(on.vol() * 100);
  }
  setInterval(draw, 500); return { draw, show(yes) { if (root.hidden === yes) { root.hidden = !yes; draw(); } } };
}
