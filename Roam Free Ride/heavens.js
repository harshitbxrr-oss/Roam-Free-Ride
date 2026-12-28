/* Sun, moon and stars. By day and at golden hour the sun stands in the sky as a bright disc, where its light comes from; at night the moon does,
   with its seas, craters and rays, and small stars of every brightness round it. Both are drawn within the sky itself, so mountains, trees and clouds stand before them. */
import * as THREE from "three";

/** A way to look: degrees to the right of straight ahead, and up. */
const way = (right, up) => { const a = right * Math.PI / 180, e = up * Math.PI / 180; return new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); };
/* Where they stand: ahead of you, in the gap between the mountains (the peaks beside it reach up to 25 degrees), so that they are really seen. */
export const MOON = way(-12, 20.5), NOON = way(-10, 21), LOW = way(-12, 15);
/** Where the moon stands just now. By a lake it hangs over the water, just risen behind the mountains there. */
export const moon = MOON.clone();
let sky = null;      // how high the mountains reach (as a slope), for every 3 degrees round the horizon
function skyline(mountains) {
  const top = new Float32Array(120);
  mountains.traverse((o) => { const p = o.geometry?.attributes?.position; if (!p) return; for (let k = 0; k < p.count; k++) { const x = p.getX(k), z = p.getZ(k), a = Math.round(Math.atan2(x, -z) * 180 / Math.PI / 3 + 120) % 120, e = p.getY(k) / Math.hypot(x, z); if (e > top[a]) top[a] = e; } });
  return top;
}
const TURN = 180 / Math.PI, azimuth = (v) => Math.atan2(v.x, -v.z);
/** Where the sun or the moon, which stands at `from` over the road, is seen from a lake: low in the gap between two peaks across the water. out: { x, z } the way out over the lake;
    near: 0 on the road, 1 at the lake; tall: how high the mountains stand just now. lift: so many degrees higher still. Gives how far (rad) it has been carried round. */
export function overLake(from, mountains, out, near, tall, to, least = 0, lift = 0) {
  if (!out || near <= 0) { to.copy(from); return 0; }
  sky ||= skyline(mountains); const az = azimuth(out) * TURN, at = (d) => Math.atan(sky[Math.round((az + d) / 3 + 120) % 120] * tall) * TURN; let best = 0, low = 99;
  for (let d = -15; d <= 15; d += 3) { const h = at(d) + Math.abs(d) * 0.25; if (h < low) { low = h; best = d; } }
  const a0 = azimuth(from), a1 = (az + best) / TURN, e0 = Math.asin(from.y), e1 = Math.min(28, Math.max(least, Math.max(at(best - 3), at(best), at(best + 3)) + 1.9) + lift) / TURN, k = near * near * (3 - 2 * near), turned = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)) * k, a = a0 + turned, e = e0 + (e1 - e0) * k + 0.12 * Math.sin(Math.PI * k);
  to.set(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)); return turned;
}
/** The face of the moon, worked out once on the ball itself, so that all of it draws together towards the rim: seas where they lie in life, highlands full of craters, bright rays.
    Of every spot: r how pale, g and b which way it slopes (right, up), a how warm its colour is. */
let face = null;
const SEAS = [[-0.25, 0.53, 0.33, 1], [0.29, 0.46, 0.21, 1], [0.47, 0.15, 0.23, 1.1], [0.36, 0.05, 0.13, 0.9], [0.83, 0.29, 0.125, 1.1], [0.75, -0.07, 0.17, 0.85], [0.54, -0.26, 0.105, 0.8], [-0.64, 0.33, 0.27, 0.95], [-0.72, 0.08, 0.25, 0.9], [-0.55, -0.08, 0.2, 0.75], [-0.6, -0.41, 0.125, 1], [-0.25, -0.35, 0.21, 0.8], [-0.36, -0.16, 0.14, 0.8], [0.06, 0.24, 0.085, 0.8], [-0.2, 0.83, 0.12, 0.7], [0.05, 0.83, 0.11, 0.7], [0.3, 0.78, 0.09, 0.6], [-0.42, 0.79, 0.09, 0.65]];
const RAYED = [[-0.14, -0.68, 0.047, 1.05, 1], [-0.33, 0.17, 0.05, 0.36, 0.75], [-0.61, 0.14, 0.022, 0.22, 0.7], [-0.67, 0.4, 0.025, 0.16, 1.1], [0.79, 0.27, 0.014, 0.2, 0.5], [0.53, 0.72, 0.02, 0.24, 0.4], [0.83, -0.32, 0.03, 0.3, 0.45]];      // x, y, how wide, how far its rays reach, how bright
const S = 768;
export function moonFace() {
  if (face) return face; const out = new Uint8Array(S * S * 4); for (let q = 0; q < out.length; q += 4) out.set([176, 128, 128, 128], q);
  face = new THREE.DataTexture(out, S, S); face.magFilter = THREE.LinearFilter; face.minFilter = THREE.LinearMipmapLinearFilter; face.generateMipmaps = true; face.needsUpdate = true;
  const steps = drawFace(out), go = () => { const end = performance.now() + 4; let q; do q = steps.next(); while (!q.done && performance.now() < end); if (q.done) face.needsUpdate = true; else setTimeout(go, 16); }; setTimeout(go, 300); return face;      // drawn in small pieces beside everything else, so that nobody waits for it
}
function* drawFace(out) {
  const N = S * S, pale = new Float32Array(N), high = new Float32Array(N), warm = new Float32Array(N); let seed = 7; const r = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const G = 64, grid = Float32Array.from({ length: G * G }, r), noise = (x, y) => { x += 640; y += 640; const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), p = (j & 63) * G, q = (j + 1 & 63) * G, k = i & 63, l = i + 1 & 63; return (grid[p + k] * (1 - u) + grid[p + l] * u) * (1 - v) + (grid[q + k] * (1 - u) + grid[q + l] * u) * v; };
  const step = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, at = (k) => ((k + 0.5) / S * 2 - 1) / 0.98;
  for (let j = 0; j < S; j++) { if (j % 4 === 3) yield; for (let i = 0; i < S; i++) {
    const x = at(i), y = at(j), d = x * x + y * y; if (d > 1.04) continue; const o = j * S + i, z = Math.sqrt(Math.max(0, 1 - d)), k = 1 / (0.55 + 0.45 * z), X = x * k, Y = y * k;
    const n0 = noise(X * 3.4 + 21, Y * 3.4 + 5) - 0.5, n1 = noise(X * 3.1, Y * 3.1) - 0.5, n2 = noise(X * 7.3 + 9, Y * 7.3) - 0.5, n3 = noise(X * 17 + 4, Y * 17 + 8) - 0.5, n4 = noise(X * 41, Y * 41 + 3) - 0.5, n5 = noise(X * 97 + 5, Y * 97) - 0.5; let sea = 0;
    for (const [sx, sy, w, deep] of SEAS) { const ex = x - sx + n1 * 0.17 + n2 * 0.07, ey = y - sy + n0 * 0.17 - n2 * 0.06, reach = w * 1.4; if (ex > reach || ex < -reach || ey > reach || ey < -reach) continue; const e = Math.hypot(ex, ey) / w + n2 * 0.34 + n3 * 0.2 + n4 * 0.1; sea = 1 - (1 - sea) * (1 - 0.92 * Math.min(1, deep) * step(1.2, 0.62, e)); }
    pale[o] = 0.76 + n1 * 0.1 + n2 * 0.1 + n3 * 0.13 + n4 * 0.1 + n5 * 0.07 - Math.min(1, sea) * (0.4 + n2 * 0.18 - n3 * 0.1); high[o] = (n3 * 0.5 + n4 * 0.34 + n5 * 0.2) * 0.03 * (1 - 0.82 * Math.min(1, sea)); warm[o] = 0.5 + 0.35 * n1 + 0.3 * n2 - 0.22 * sea * step(-0.1, 0.5, x);
  } }
  /** A crater round the spot (x, y) as wide as w: its floor, its wall, what was thrown out of it. */
  const crater = (x, y, w, fresh) => { const d = x * x + y * y; if (d > 0.985) return; const z = Math.sqrt(1 - d), i0 = Math.max(0, Math.floor(((x - w * 2) * 0.98 + 1) / 2 * S)), i1 = Math.min(S - 1, Math.ceil(((x + w * 2) * 0.98 + 1) / 2 * S)), j0 = Math.max(0, Math.floor(((y - w * 2) * 0.98 + 1) / 2 * S)), j1 = Math.min(S - 1, Math.ceil(((y + w * 2) * 0.98 + 1) / 2 * S));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const X = at(i), Y = at(j), q = X * X + Y * Y; if (q > 1) continue; const e = Math.hypot(X - x, Y - y, Math.sqrt(1 - q) - z) / w; if (e > 2) continue; const o = j * S + i; high[o] += w * 0.26 * (e < 1 ? -0.75 + 1.3 * step(0.55, 1, e) + (w > 0.03 ? 0.3 * step(0.22, 0, e) : 0) : 0.55 * (2 - e) * (2 - e)); pale[o] += fresh * (e < 1 ? 0.13 * step(0.6, 1, e) - 0.03 : 0.12 * (2 - e)); } };
  for (let k = 0; k < 1000; k++) { if (k % 12 === 0) yield; const x = r() * 2 - 1, y = r() * 2 - 1, d = x * x + y * y; if (d > 0.97) continue; const o = Math.floor((y * 0.98 + 1) / 2 * S) * S + Math.floor((x * 0.98 + 1) / 2 * S), flat = pale[o] < 0.6; if (flat && r() < 0.8) continue; crater(x, y, 0.006 + 0.046 * Math.pow(r(), flat ? 7 : 4.4), r() < 0.14 ? 1 : 0.25); }
  for (const [x, y, w, long, bright] of RAYED) { yield; crater(x, y, w, 1.1 * bright); const rays = Array.from({ length: 13 }, () => [r() * 6.283, 0.35 + 0.65 * r(), 0.025 + 0.05 * r()]);
    const i0 = Math.max(0, Math.floor(((x - long) * 0.98 + 1) / 2 * S)), i1 = Math.min(S - 1, Math.ceil(((x + long) * 0.98 + 1) / 2 * S)), j0 = Math.max(0, Math.floor(((y - long) * 0.98 + 1) / 2 * S)), j1 = Math.min(S - 1, Math.ceil(((y + long) * 0.98 + 1) / 2 * S));
    for (let j = j0; j <= j1; j++) { if (j % 12 === 0) yield; for (let i = i0; i <= i1; i++) { const X = at(i) - x, Y = at(j) - y, e = Math.hypot(X, Y); if (e > long || e < w * 0.8) continue; const f = Math.atan2(Y, X); let v = 0.5 * step(w * 4.5, w, e); for (const [g, l, thin] of rays) { let q = Math.abs(f - g); if (q > Math.PI) q = Math.abs(q - 6.2832); if (q < thin * 2) v = Math.max(v, (1 - q / thin / 2) * step(long * l, long * l * 0.2, e)); } if (v > 0) pale[j * S + i] += v * bright * 0.24 * (0.55 + 0.9 * noise(at(i) * 26, at(j) * 26)); } } }
  const byte = (v) => Math.max(0, Math.min(255, Math.round(v * 255)));
  for (let j = 0; j < S; j++) { if (j % 16 === 0) yield; for (let i = 0; i < S; i++) { const o = j * S + i, q = o * 4, l = i ? o - 1 : o, m = i < S - 1 ? o + 1 : o, u = j < S - 1 ? o + S : o, v = j ? o - S : o; out[q] = byte(pale[o]); out[q + 1] = byte(0.5 + (high[m] - high[l]) * S / 4 * 0.5); out[q + 2] = byte(0.5 + (high[u] - high[v]) * S / 4 * 0.5); out[q + 3] = byte(warm[o]); } }
}
export const heavenU = () => ({ uSunAt: { value: new THREE.Vector3(0, 1, 0) }, uSunTone: { value: new THREE.Color(0, 0, 0) }, uMoonOn: { value: 0 }, uMoonAt: { value: moon }, tMoon: { value: moonFace() } });
export const HEAVEN_HEAD = "uniform vec3 uSunAt, uSunTone, uMoonAt; uniform float uMoonOn; uniform sampler2D tMoon;";
/** Added to the sky's colour. d: the way one looks; clear_: how open the sky is, 0 to 1. */
export const HEAVEN = `
      gl_FragColor.rgb *= mix(vec3(1.0), vec3(0.34, 0.62, 1.25), uMoonOn);      // night is a deep blue
      if (uSunTone.r > 0.0 && dot(d, uSunAt) > 0.9) { float a_ = length(cross(d, uSunAt)); gl_FragColor.rgb += uSunTone * clear_ * (smoothstep(0.0250, 0.0225, a_) * 9.0 + 0.3 * exp(-a_ * 46.0) + 0.05 * exp(-a_ * 10.0)); }
      float dot_ = length(fwidth(d));
      if (uMoonOn > 0.0 && dot(d, uMoonAt) > 0.86) {
        const float BIG = 0.0275; vec3 side_ = normalize(cross(vec3(0.0, 1.0, 0.0), uMoonAt)), up_ = cross(uMoonAt, side_); vec2 q_ = vec2(-dot(d, side_), dot(d, up_)) / BIG; float r_ = length(q_), on_ = uMoonOn * clear_, px_ = dot_ / BIG;
        float low_ = 1.0 - smoothstep(0.1, 0.5, uMoonAt.y); vec3 air_ = mix(vec3(0.97, 0.985, 1.03), vec3(1.07, 0.97, 0.83), low_);      // low over the horizon it is a little golden
        float in_ = 1.0 - smoothstep(1.0 - 0.75 * px_, 1.0 + 0.75 * px_, r_);
        if (in_ > 0.0) {
          vec4 m_ = textureLod(tMoon, q_ * 0.49 + 0.5, max(0.0, log2(px_ * 0.49 * 768.0) - 0.35)); vec3 n_ = vec3(q_, sqrt(max(0.0, 1.0 - r_ * r_))), sun_ = normalize(vec3(0.60, 0.30, 0.74));
          vec3 rough_ = normalize(n_ - vec3(m_.g - 0.502, m_.b - 0.502, 0.0) * 1.7); float ball_ = dot(n_, sun_), lit_ = max(0.0, mix(ball_, dot(rough_, sun_), 0.9)) * smoothstep(-0.03, 0.10, ball_); lit_ = 1.75 * lit_ / (lit_ + 0.55 * n_.z + 0.32);      // dust throws light back: the ball looks nearly flat, and only near the edge of night do its mountains stand out
          vec3 tone_ = m_.r * m_.r * mix(vec3(0.90, 0.97, 1.08), vec3(1.09, 0.99, 0.87), m_.a) * air_;
          gl_FragColor.rgb = mix(gl_FragColor.rgb, gl_FragColor.rgb * 0.6 + vec3(0.46, 0.60, 1.0) * 0.07 + tone_ * (1.62 * lit_ + vec3(0.012, 0.018, 0.030)), in_ * on_);      // the dark part shows faintly, in the light of the earth
        }
        float far_ = max(r_ - 1.0, 0.0), way_ = 0.75 + 0.25 * dot(q_ / max(r_, 0.001), vec2(0.89, 0.45));
        gl_FragColor.rgb += on_ * (1.0 - in_) * way_ * (vec3(0.80, 0.86, 1.0) * air_ * 0.20 * exp(-far_ * 2.6) + vec3(0.46, 0.60, 1.0) * 0.085 * exp(-far_ * 0.62) + vec3(0.30, 0.45, 0.95) * 0.030 * exp(-far_ * 0.17));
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
    vertexShader: "attribute vec2 look; attribute vec3 tone; uniform float uT, uDots, uOn; uniform vec3 uMoon; varying vec3 vTone; void main() { float up = normalize(position).y, k = fract(position.x * 0.137 + position.z * 0.071) * 6.283; vTone = tone * look.y * uOn * (1.0 - (0.12 + 0.4 * (1.0 - smoothstep(0.05, 0.45, up))) * (0.5 + 0.5 * sin(uT * (1.6 + fract(k * 3.1) * 2.6) + k * 7.0))) * smoothstep(0.03, 0.14, up); gl_PointSize = dot(normalize(position), uMoon) > 0.9992 ? 0.0 : look.x * uDots; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
    fragmentShader: "varying vec3 vTone; void main() { vec2 q = gl_PointCoord - 0.5; gl_FragColor = vec4(vTone * smoothstep(0.5, 0.12, length(q)), 1.0); }" });
  const s = new THREE.Points(g, m); s.frustumCulled = false; s.renderOrder = -2; return s;
}
