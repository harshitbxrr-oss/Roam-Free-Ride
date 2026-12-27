/* Sun, moon and stars. By day and at golden hour the sun stands in the sky as a bright disc, where its light comes from; at night the moon does,
   with its dark seas and craters, and small stars of every brightness round it. Both are drawn within the sky itself, so mountains, trees and clouds stand before them. */
import * as THREE from "three";

/** A way to look: degrees to the right of straight ahead, and up. */
const way = (right, up) => { const a = right * Math.PI / 180, e = up * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
/* Where they stand: ahead of you, in the gap between the mountains (the peaks beside it reach up to 25 degrees), so that they are really seen. */
export const MOON = way(-12, 18.5), NOON = way(-10, 21), LOW = way(-12, 15);
/** Where the moon stands just now. By a lake it hangs over the water, just risen behind the mountains there. */
export const moon = MOON.clone(); const over = new THREE.Vector3();
let sky = null;      // how high the mountains reach (degrees), for every 3 degrees round the horizon
function skyline(mountains, eye) {
  const top = new Float32Array(120), v = new THREE.Vector3(); mountains.updateMatrixWorld(true);
  mountains.traverse((o) => { const p = o.geometry?.attributes?.position; if (!p) return; for (let k = 0; k < p.count; k++) { v.fromBufferAttribute(p, k).applyMatrix4(o.matrixWorld).sub(eye); const a = Math.round(Math.atan2(v.x, -v.z) * 180 / Math.PI / 3 + 120) % 120, e = Math.atan2(v.y, Math.hypot(v.x, v.z)) * 180 / Math.PI; if (e > top[a]) top[a] = e; } });
  return top;
}
/** out: null, or { x, z } the way out over the lake; near: how close we are to the lake place, 0 to 1. Tells whether the moon has moved. */
export function moveMoon(mountains, eye, out, near) {
  if (!out || near <= 0) { if (moon.angleTo(MOON) < 0.001) return false; moon.copy(MOON); return true; }
  sky ||= skyline(mountains, eye); const az = Math.atan2(out.x, -out.z) * 180 / Math.PI; let best = 0, low = 99;
  for (let d = -15; d <= 15; d += 3) { const a = az + d, h = sky[Math.round(a / 3 + 120) % 120]; if (h + Math.abs(d) * 0.25 < low) { low = h + Math.abs(d) * 0.25; best = d; } }      // over a saddle between two peaks
  over.copy(way(az + best, Math.min(26, sky[Math.round((az + best) / 3 + 120) % 120] + 2.6)));
  const a0 = Math.atan2(MOON.x, -MOON.z), a1 = Math.atan2(over.x, -over.z), e0 = Math.asin(MOON.y), e1 = Math.asin(over.y), k = near * near * (3 - 2 * near), a = a0 + Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * k, e = e0 + (e1 - e0) * k + 0.12 * Math.sin(Math.PI * k);
  over.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); if (moon.angleTo(over) < 0.0015) return false; moon.copy(over); return true;
}
/** The face of the moon, drawn once: pale highlands, dark seas, craters with bright rays. */
let face = null;
export function moonFace() {
  if (face) return face; const S = 512, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"), R = S / 2; let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  g.fillStyle = "#dcd9d0"; g.fillRect(0, 0, S, S);
  const spot = (x, y, w, tone, soft = 0.55) => { const q = g.createRadialGradient(x, y, w * soft, x, y, w); q.addColorStop(0, tone); q.addColorStop(1, tone.replace(/[\d.]+\)$/, "0)")); g.fillStyle = q; g.beginPath(); g.arc(x, y, w, 0, 7); g.fill(); };
  for (let i = 0; i < 260; i++) spot(r() * S, r() * S, 8 + r() * 34, r() < 0.5 ? "rgba(255,253,246,0.07)" : "rgba(120,118,112,0.08)", 0.1);
  for (const [x, y, w] of [[0.36, 0.3, 0.15], [0.3, 0.42, 0.13], [0.24, 0.53, 0.12], [0.56, 0.3, 0.085], [0.65, 0.38, 0.095], [0.74, 0.46, 0.07], [0.8, 0.33, 0.045], [0.4, 0.6, 0.075], [0.31, 0.68, 0.06], [0.52, 0.2, 0.05], [0.63, 0.5, 0.05]]) for (let k = 0; k < 7; k++) spot((x + (r() - 0.5) * w * 0.8) * S, (y + (r() - 0.5) * w * 0.8) * S, w * S * (0.55 + r() * 0.5), "rgba(92,94,102,0.16)", 0.35);
  for (const [x, y, w, long] of [[0.46, 0.83, 9, 120], [0.37, 0.47, 6, 46], [0.22, 0.41, 5, 34]]) { g.strokeStyle = "rgba(255,255,250,0.13)"; for (let k = 0; k < 26; k++) { const a = r() * 6.283, l = long * (0.35 + r() * 0.65); g.lineWidth = 1 + r() * 2.4; g.beginPath(); g.moveTo(x * S, y * S); g.lineTo(x * S + Math.cos(a) * l, y * S + Math.sin(a) * l); g.stroke(); } spot(x * S, y * S, w, "rgba(255,255,250,0.8)", 0.4); }
  for (let i = 0; i < 190; i++) { const x = r() * S, y = r() * S, w = 1.4 + Math.pow(r(), 3) * 11; spot(x + w * 0.25, y + w * 0.2, w, "rgba(255,254,248,0.28)", 0.6); spot(x, y, w * 0.85, "rgba(104,102,98,0.26)", 0.5); }
  face = new THREE.CanvasTexture(c); face.colorSpace = THREE.SRGBColorSpace; face.anisotropy = 4; return face;
}
export const heavenU = () => ({ uSunAt: { value: new THREE.Vector3(0, 1, 0) }, uSunTone: { value: new THREE.Color(0, 0, 0) }, uMoonOn: { value: 0 }, uMoonAt: { value: moon }, tMoon: { value: moonFace() } });
export const HEAVEN_HEAD = "uniform vec3 uSunAt, uSunTone, uMoonAt; uniform float uMoonOn; uniform sampler2D tMoon;";
/** Added to the sky's colour. d: the way one looks; clear_: how open the sky is, 0 to 1. */
export const HEAVEN = `
      gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.34, 0.62, 1.25), uMoonOn);      // night is a deep blue
      if (uSunTone.r > 0.0 && dot(d, uSunAt) > 0.9) { float a_ = length(cross(d, uSunAt)); gl_FragColor.rgb += uSunTone * clear_ * (smoothstep(0.0250, 0.0225, a_) * 9.0 + 0.3 * exp(-a_ * 46.0) + 0.05 * exp(-a_ * 10.0)); }
      if (uMoonOn > 0.0 && dot(d, uMoonAt) > 0.9) {
        vec3 side_ = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonAt)), up_ = cross(uMoonAt, side_); vec2 q_ = -vec2(dot(d, side_), -dot(d, up_)) / 0.0300; float r_ = length(q_), on_ = uMoonOn * clear_;
        vec3 n_ = vec3(q_, sqrt(max(0.0, 1.0 - r_ * r_))); float lit_ = smoothstep(-0.05, 0.35, dot(n_, normalize(vec3(0.42, 0.26, 0.87))));
        float in_ = smoothstep(1.0, 0.965, r_); gl_FragColor.rgb = mix(gl_FragColor.rgb, textureLod(tMoon, q_ * 0.49 + 0.5, 0.0).rgb * vec3(0.96, 0.98, 1.04) * (0.03 + 1.9 * lit_ * (0.72 + 0.28 * n_.z)), in_ * on_);
        gl_FragColor.rgb += vec3(0.55, 0.68, 1.0) * on_ * (1.0 - in_) * (0.16 * exp(-max(r_ - 1.0, 0.0) * 1.5) + 0.045 * exp(-max(r_ - 1.0, 0.0) * 0.32));
      }`;

/** Small stars: most of them faint, a few bright ones, white, bluish and warm; they twinkle, more so near the horizon. None before the moon. */
export function makeStars(n = 4200) {
  const p = new Float32Array(n * 3), l = new Float32Array(n * 2), t = new Float32Array(n * 3), v = new THREE.Vector3(), tones = [[1, 1, 1], [0.78, 0.87, 1], [1, 0.9, 0.74], [0.9, 0.95, 1]];
  for (let i = 0; i < n; i++) {
    do v.set(Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1); while (v.lengthSq() > 1 || v.lengthSq() < 0.01 || v.normalize().y < 0.03);
    v.multiplyScalar(2100).toArray(p, i * 3); const big = Math.pow(Math.random(), 7); l.set([1.15 + big * 1.9, 0.5 + 0.9 * Math.random() * Math.random() + big * 2.2], i * 2); t.set(tones[Math.floor(Math.random() * 4)], i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("look", new THREE.BufferAttribute(l, 2)); g.setAttribute("tone", new THREE.BufferAttribute(t, 3));
  const m = new THREE.ShaderMaterial({ uniforms: { uOn: { value: 0 }, uT: { value: 0 }, uDots: { value: 1 }, uMoon: { value: moon } }, transparent: true, depthWrite: false, fog: false, toneMapped: false, blending: THREE.AdditiveBlending,
    vertexShader: "attribute vec2 look; attribute vec3 tone; uniform float uT, uDots, uOn; uniform vec3 uMoon; varying vec3 vTone; void main() { float up = normalize(position).y, k = fract(position.x * 0.137 + position.z * 0.071) * 6.283; vTone = tone * look.y * uOn * (1.0 - (0.12 + 0.4 * (1.0 - smoothstep(0.05, 0.45, up))) * (0.5 + 0.5 * sin(uT * (1.6 + fract(k * 3.1) * 2.6) + k * 7.0))) * smoothstep(0.03, 0.14, up); gl_PointSize = dot(normalize(position), uMoon) > 0.9986 ? 0.0 : look.x * uDots; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 vTone; void main() { vec2 q = gl_PointCoord - 0.5; gl_FragColor = vec4(vTone * smoothstep(0.5, 0.12, length(q)), 1.0); }" });
  const s = new THREE.Points(g, m); s.frustumCulled = false; s.renderOrder = -2; return s;
}
