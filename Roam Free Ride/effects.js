/* Light, air and surfaces that make the world richer: haze lying in the hollows, shafts of sunlight, soft shade where things
   meet (GTAO), a blue-hour sky worked out from how air scatters light, living water, rooms behind the windows of the houses,
   weathered walls and roofs, and leaves that move. Everything is worked out here: no pictures are loaded for it. */
import * as THREE from "three";
import { Pass, FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";

const NOISE = `
  float eh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float en(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
    return mix(mix(eh(i), eh(i + vec2(1, 0)), f.x), mix(eh(i + vec2(0, 1)), eh(i + vec2(1, 1)), f.x), f.y); }
  float ef(vec2 p) { return en(p) * 0.55 + en(p * 2.13 + 7.7) * 0.3 + en(p * 4.7 + 3.1) * 0.15; }`;
const WORLD = `vec4 eW = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    eW = instanceMatrix * eW;
  #endif
  eW = modelMatrix * eW;`;
/** Adds to what a material's shader already does, instead of replacing it. */
function also(m, key, fn) {
  const before = m.onBeforeCompile, was = m.customProgramCacheKey.bind(m), old = Object.hasOwn(m, "onBeforeCompile") ? before.toString() : "";
  m.onBeforeCompile = (sh, r) => { before.call(m, sh, r); fn(sh); };
  m.customProgramCacheKey = () => (Object.hasOwn(m, "customProgramCacheKey") ? was() : "") + old + key;
  m.needsUpdate = true;
}

/* ---------------------------------------------------------------- air */
const VERT = "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
const DEPTH = `
  uniform sampler2D tDepth; uniform mat4 uInvProj; varying vec2 vUv;
  vec3 viewAt(vec2 uv) { vec3 n = vec3(uv, textureLod(tDepth, uv, 0.0).x) * 2.0 - 1.0; return vec3(n.xy * vec2(uInvProj[0][0], uInvProj[1][1]) + uInvProj[3].xy, uInvProj[3][2]) / (n.z * uInvProj[2][3] + uInvProj[3][3]); }`;
/** Drawn between the world and the glow. Shade and sunbeams are worked out at half size, smoothed, then laid over the picture. */
export class AirPass extends Pass {
  constructor(camera, sun) {
    super();
    this.camera = camera; this.sun = sun; this.quad = new FullScreenQuad(); this.shade = true; this.beams = true;
    const half = () => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false });
    this.a = half(); this.b = half();
    const inv = { value: camera.projectionMatrixInverse }, depth = (this.depth = { value: null });
    const shared = (this.u = { tDepth: depth, uInvProj: inv, uCamW: { value: new THREE.Matrix4() }, uProjY: { value: 1 }, uPx: { value: new THREE.Vector2() },
      tShadow: { value: null }, uShadowM: { value: new THREE.Matrix4() }, uSun: { value: new THREE.Vector3() }, uSunCol: { value: new THREE.Color() },
      uBeam: { value: 0 }, uAO: { value: 1 }, uSeed: { value: 0 }, uFew: { value: 0 } });
    const mk = (uniforms, fragmentShader, defines = {}) => new THREE.ShaderMaterial({ uniforms: { ...shared, ...uniforms }, vertexShader: VERT, fragmentShader, defines, depthTest: false, depthWrite: false, toneMapped: false });
    this.work = mk({}, `
      ${DEPTH}
      #include <packing>
      uniform mat4 uCamW, uShadowM; uniform vec2 uPx; uniform float uProjY, uBeam, uAO, uSeed, uFew; uniform sampler2D tShadow; uniform vec3 uSun;
      const float PI_ = 3.14159265;
      float ign(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
      void main() {
        float d = texture2D(tDepth, vUv).x; vec3 P = viewAt(vUv); float n0 = ign(gl_FragCoord.xy), dist = length(P), ao = 1.0, lit = 0.0;
        if (uAO > 0.001 && d < 1.0 && dist < 70.0) {                       // ground-truth ambient occlusion: how much of the sky each spot can see
          vec3 l = viewAt(vUv - vec2(uPx.x, 0.0)), r = viewAt(vUv + vec2(uPx.x, 0.0)), b = viewAt(vUv - vec2(0.0, uPx.y)), t = viewAt(vUv + vec2(0.0, uPx.y));
          vec3 dx = abs(l.z - P.z) < abs(r.z - P.z) ? P - l : r - P, dy = abs(b.z - P.z) < abs(t.z - P.z) ? P - b : t - P;
          vec3 N = normalize(cross(dx, dy)), V = -P / dist; if (dot(N, V) < 0.0) N = -N;
          float R = 1.1, span = clamp(R * uProjY * 0.5 / max(0.3, -P.z), uPx.y * 3.0, 0.12); vec2 asp = vec2(uPx.x / uPx.y, 1.0);
          float sum = 0.0, steps = uFew > 0.5 ? 3.0 : 4.0;
          for (int s = 0; s < 2; s++) {
            float phi = (float(s) + n0) * PI_ * 0.5; vec2 w = vec2(cos(phi), sin(phi));
            vec3 D = vec3(w, 0.0), O = D - dot(D, V) * V, A = normalize(cross(D, V)), pn = N - A * dot(N, A); float ln = max(length(pn), 1e-4);
            float g = sign(dot(O, pn)) * acos(clamp(dot(pn, V) / ln, -1.0, 1.0)); vec2 c = vec2(cos(g + PI_ * 0.5), cos(g - PI_ * 0.5));
            for (int k = 0; k < 4; k++) { if (float(k) >= steps) break;
              float f = (float(k) + fract(n0 * 7.13 + float(s) * 0.37)) / steps; vec2 o = w * asp * max(span * f * f, uPx.y * (float(k) + 1.0));
              vec3 q0 = viewAt(vUv + o) - P, q1 = viewAt(vUv - o) - P; float l0 = max(length(q0), 1e-4), l1 = max(length(q1), 1e-4);
              c.x = max(c.x, mix(c.x, dot(q0 / l0, V), smoothstep(R * 1.4, R * 0.35, l0)));
              c.y = max(c.y, mix(c.y, dot(q1 / l1, V), smoothstep(R * 1.4, R * 0.35, l1)));
            }
            vec2 h = vec2(acos(clamp(c.x, -1.0, 1.0)), -acos(clamp(c.y, -1.0, 1.0)));
            h.x = g + min(h.x - g, PI_ * 0.5); h.y = g + max(h.y - g, -PI_ * 0.5);
            vec2 arc = (cos(g) + 2.0 * h * sin(g) - cos(2.0 * h - g)) * 0.25; sum += ln * (arc.x + arc.y);
          }
          ao = mix(clamp(sum * 0.5, 0.0, 1.0), 1.0, smoothstep(35.0, 70.0, dist));
        }
        if (uBeam > 0.001) {                                // sunbeams: walk along the line of sight and ask the shadow map where the sun gets through
          float far = d < 1.0 ? min(dist, 60.0) : 60.0; vec3 from = uCamW[3].xyz, to = (uCamW * vec4(P / dist * far, 1.0)).xyz;
          float walk = uFew > 0.5 ? 7.0 : 14.0;                                   // a modest device takes half the steps; the smoothing after this hides it
          vec4 s0 = uShadowM * vec4(from, 1.0), s1 = uShadowM * vec4(to, 1.0);
          for (int k = 0; k < 14; k++) { if (float(k) >= walk) break;
            vec3 s = mix(s0, s1, (float(k) + n0) / walk).xyz; vec2 e = abs(s.xy - 0.5);
            lit += max(e.x, e.y) > 0.495 || s.z > 1.0 ? 0.75 : step(s.z - 0.002, unpackRGBAToDepth(texture2D(tShadow, s.xy)));
          }
          lit *= far / walk / 60.0;
        }
        gl_FragColor = vec4(ao, lit, -P.z, 1.0);
      }`);
    this.soft = mk({ tIn: { value: null }, uDir: { value: new THREE.Vector2() } }, `
      uniform sampler2D tIn; uniform vec2 uDir; varying vec2 vUv;
      void main() { vec4 c = texture2D(tIn, vUv); vec2 s = c.xy; float t = 1.0;
        for (int i = -3; i <= 3; i++) { if (i == 0) continue; vec4 q = texture2D(tIn, vUv + uDir * float(i)); float w = exp(-float(i * i) * 0.12) * step(abs(q.z - c.z), 0.12 + c.z * 0.05); s += q.xy * w; t += w; }
        gl_FragColor = vec4(s / t, c.zw); }`);
    this.mix = mk({ tDiffuse: { value: null }, tIn: { value: null }, uHaze: { value: 0 }, uBase: { value: 0 }, uTall: { value: 7 }, uFar: { value: 400 }, uMost: { value: 0.72 }, uHazeCol: { value: new THREE.Color() }, uGlow: { value: 0 } }, `
      ${DEPTH}
      uniform sampler2D tDiffuse, tIn; uniform mat4 uCamW; uniform vec3 uSun, uSunCol, uHazeCol; uniform float uBeam, uAO, uHaze, uBase, uTall, uGlow, uFar, uMost; uniform vec2 uPx;
      void main() {
        vec3 c = texture2D(tDiffuse, vUv).rgb; float d = texture2D(tDepth, vUv).x; vec3 P = viewAt(vUv); float dist = length(P); vec3 dir = mat3(uCamW) * (P / dist);
        vec2 a = vec2(0.0); float w = 0.0;                  // back to full size without smearing over edges
        for (int i = 0; i < 4; i++) { vec4 q = texture2D(tIn, vUv + (vec2(i & 1, i >> 1) - 0.5) * uPx); float k = 1.0 / (0.02 + abs(q.z + P.z) / (1.0 - P.z * 0.1)); a += q.xy * k; w += k; }
        a /= w;
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722)); c *= mix(1.0, mix(a.x, 1.0, smoothstep(0.7, 2.5, lum) * 0.6), uAO);       // sunlit and glowing things keep their light
        float toSun = max(dot(dir, uSun), 0.0);
        if (uHaze > 0.0) {                                  // mist that lies low: thick in the hollows and over water, thin higher up
          float thick = min(dist, uFar), y0 = uCamW[3].y - uBase, up = dir.y * thick / uTall, amount = uHaze * exp(-max(y0, -uTall) / uTall) * thick * (abs(up) > 1e-3 ? (1.0 - exp(-clamp(up, -4.0, 60.0))) / clamp(up, -4.0, 60.0) : 1.0);
          float f = (1.0 - exp(-amount)) * uMost; c = mix(c, uHazeCol + uSunCol * uGlow * pow(toSun, 6.0), f);
        }
        float g = 0.62, hg = (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * toSun, 1.5) * 0.08;                                     // air throws most light onwards: beams show best towards the sun
        vec3 b = uSunCol * (a.y * uBeam * hg * mix(1.0, 0.2, smoothstep(70.0, 480.0, dist)));      // the shafts stand among the trees, not as a white veil over the far mountains
        c += b / (1.0 + 1.6 * max(b.r, max(b.g, b.b)));                                        // never so strong that the view is lost in it
        gl_FragColor = vec4(c, 1.0);
      }`);
  }
  setSize(w, h) { const x = Math.max(1, w >> 1), y = Math.max(1, h >> 1); this.a.setSize(x, y); this.b.setSize(x, y); this.u.uPx.value.set(1 / x, 1 / y); }
  /** Switched by numbers, not by building the program anew: that would halt the picture for a moment. */
  parts(shade, beams) { this.shade = shade; this.beams = beams; }
  render(renderer, out, src) {
    const u = this.u, draw = (m, to) => { this.quad.material = m; renderer.setRenderTarget(to); this.quad.render(renderer); };
    this.depth.value = src.depthTexture; u.uCamW.value.copy(this.camera.matrixWorld); u.uProjY.value = this.camera.projectionMatrix.elements[5];
    u.tShadow.value = this.sun.shadow.map?.texture || null; u.uShadowM.value.copy(this.sun.shadow.matrix); u.uSunCol.value.copy(this.sun.color).multiplyScalar(this.sun.intensity);
    if (!this.shade) u.uAO.value = 0;
    if (!this.beams || !u.tShadow.value) u.uBeam.value = 0;
    draw(this.work, this.a);
    this.soft.uniforms.tIn.value = this.a.texture; this.soft.uniforms.uDir.value.set(u.uPx.value.x, 0); draw(this.soft, this.b);
    this.soft.uniforms.tIn.value = this.b.texture; this.soft.uniforms.uDir.value.set(0, u.uPx.value.y); draw(this.soft, this.a);
    this.mix.uniforms.tIn.value = this.a.texture; this.mix.uniforms.tDiffuse.value = src.texture; draw(this.mix, this.renderToScreen ? null : out);
  }
  dispose() { this.a.dispose(); this.b.dispose(); this.work.dispose(); this.soft.dispose(); this.mix.dispose(); this.quad.dispose(); }
}

/** A clear sky worked out from how air (Rayleigh), haze (Mie) and ozone treat sunlight. `sunDir` may lie below the horizon: that is the blue hour. */
export function scatterSky(sunDir, W = 128, H = 64) {
  const R0 = 6360, R1 = 6420, br = [5.8e-3, 13.5e-3, 33.1e-3], bm = 4e-3, bo = [0.65e-3, 1.88e-3, 0.085e-3], out = new Float32Array(W * H * 3), h16 = THREE.DataUtils.toHalfFloat;
  const ray = (y, mu, r) => -y * mu + Math.sqrt(Math.max(0, y * y * (mu * mu - 1) + r * r)), oz = (h) => Math.max(0, 1 - Math.abs(h - 25) / 15);
  for (let j = 0; j < H / 2; j++) for (let i = 0; i < W; i++) {
    const lat = Math.max(0.004, (0.5 - (j + 0.5) / H) * Math.PI), phi = ((i + 0.5) / W - 0.5) * Math.PI * 2, d = [Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat)];
    const len = ray(R0 + 0.05, d[1], R1), c = d[0] * sunDir.x + d[1] * sunDir.y + d[2] * sunDir.z, pr = 0.0597 * (1 + c * c), g = 0.76, pm = 0.119 * (1 - g * g) * (1 + c * c) / ((2 + g * g) * Math.pow(1 + g * g - 2 * g * c, 1.5));
    let tr = 0, tm = 0, to = 0; const sum = [0, 0, 0], N = 20;
    for (let k = 0, was = 0; k < N; k++) {
      const t = len * Math.pow((k + 1) / N, 2), dt = t - was, m = (t + was) / 2; was = t;
      const px = d[0] * m, py = R0 + 0.05 + d[1] * m, pz = d[2] * m, r = Math.hypot(px, py, pz), h = r - R0, er = Math.exp(-h / 8) * dt, em = Math.exp(-h / 1.2) * dt; tr += er; tm += em; to += oz(h) * dt;
      const mu = (px * sunDir.x + py * sunDir.y + pz * sunDir.z) / r; if (mu < 0 && r * Math.sqrt(1 - mu * mu) < R0) continue;        // the Earth is in the way
      const L = ray(r, mu, R1); let lr = 0, lm = 0, lo = 0;
      for (let q = 0, a0 = 0; q < 28; q++) { const a1 = L * Math.pow((q + 1) / 28, 1.6), s = (a0 + a1) / 2, ds = a1 - a0; a0 = a1; const hh = Math.sqrt(r * r + s * s + 2 * r * s * mu) - R0; if (hh < 0) { lr = 1e6; break; } lr += Math.exp(-hh / 8) * ds; lm += Math.exp(-hh / 1.2) * ds; lo += oz(hh) * ds; }
      for (let a = 0; a < 3; a++) sum[a] += Math.exp(-br[a] * (tr + lr) - bm * 1.1 * (tm + lm) - bo[a] * (to + lo)) * (br[a] * pr * er + bm * pm * em);
    }
    for (let a = 0; a < 3; a++) out[(j * W + i) * 3 + a] = sum[a];
  }
  // light that has bounced about the high air more than once: even, and blue, the more so the lower the sun
  const again = Math.min(1, Math.max(0, 0.12 - sunDir.y) * 4); let all = 0; for (let k = 0; k < W * H * 1.5; k++) all += out[k]; all /= W * H * 1.5;
  for (let j = 0; j < H / 2; j++) for (let i = 0; i < W; i++) { const up = 1 - j / (H / 2), k = (j * W + i) * 3; for (let a = 0; a < 3; a++) out[k + a] = Math.min(out[k + a], all * 9) * (1 - again * [0.72, 0.6, 0.4][a]) + all * again * [0.1, 0.5, 1.9][a] * (0.75 + 0.5 * (1 - up)); }
  let mean = 0; for (let k = 0; k < W * H * 1.5; k++) mean += out[k]; mean /= W * H * 1.5;
  const data = new Uint16Array(W * H * 4), one = h16(1), low = [0, 0, 0], j0 = H / 2 - 3, at = Math.atan2(sunDir.z, sunDir.x); let n = 0;
  for (let i = 0; i < W; i++) { if (Math.cos(((i + 0.5) / W - 0.5) * Math.PI * 2 - at) > 0.55) continue; n++; for (let a = 0; a < 3; a++) low[a] += out[(j0 * W + i) * 3 + a] / mean * 0.5; }      // the haze takes the colour of the sky away from the glow
  for (let a = 0; a < 3; a++) low[a] /= n;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const k = (j * W + i), sky = j < H / 2; for (let a = 0; a < 3; a++) data[k * 4 + a] = h16(Math.min(60, sky ? out[k * 3 + a] / mean * 0.5 + 0.004 : low[a] * 0.35)); data[k * 4 + 3] = one; }
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter);
  tex.colorSpace = THREE.LinearSRGBColorSpace; tex.flipY = true; tex.needsUpdate = true;
  return { tex, low: new THREE.Color(...low) };
}

/* -------------------------------------------------------------- water */
export const waterU = { uT: { value: 0 }, uFlow: { value: null }, uGlowSea: { value: 0 }, uDay: { value: 1 }, uGale: { value: 1 }, uFarMost: { value: 0.5 }, uHills: { value: 0 } };
/** A map of slow swirls: red and green say which way the water drifts at each spot. */
function flowMap() {
  const N = 64, a = new Uint8Array(N * N * 4), T = Math.PI * 2, h = (x, y) => Math.sin(T * (x + 2 * y) + 1) * 0.5 + Math.sin(T * (3 * x - y) + 2) * 0.3 + Math.sin(T * (2 * x + 3 * y)) * 0.2;
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const x = i / N, y = j / N, e = 0.01, k = (j * N + i) * 4; a[k] = 128 + (h(x, y + e) - h(x, y - e)) / e * 5; a[k + 1] = 128 - (h(x + e, y) - h(x - e, y)) / e * 5; a[k + 3] = 255; }
  const t = new THREE.DataTexture(a, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
/** The lakes, the seas and the rivers: real waves near the shore, currents, shallows you can see into with light dancing on the bottom, foam, and at night a sea that glows where it breaks. */
export function livingWater(m, river = false) {
  waterU.uFlow.value ||= flowMap();
  if (!river) m.transparent = true;
  also(m, "water" + river, (sh) => {
    Object.assign(sh.uniforms, waterU);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec3 sea; uniform float uT, uGale; varying vec3 vSea, vWP; varying vec2 vRiver;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        vSea = sea; vRiver = uv; vec2 wp0 = (modelMatrix * vec4(position, 1.0)).xz;
        transformed.y += sea.y * (0.6 + 0.4 * uGale) * (sin(wp0.x * 0.42 + wp0.y * 0.18 + uT * 1.15) * 0.07 + sin(wp0.x * 0.13 - wp0.y * 0.34 + uT * 0.9) * 0.08);      // the surface itself is lifted: displacement
        vWP = (modelMatrix * vec4(transformed, 1.0)).xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        uniform sampler2D uFlow, uRefl; uniform mat4 uReflM; uniform vec4 uLake; uniform float uReflOn, uT, uGlowSea, uDay, uFarMost, uHills; varying vec3 vSea, vWP; varying vec2 vRiver; ${NOISE}
        float spark(vec2 p) { vec2 c = floor(p); float s = eh(c); return smoothstep(0.16, 0.0, length(fract(p) - 0.25 - 0.5 * vec2(s, eh(c + 7.0)))) * smoothstep(0.75, 1.0, sin(uT * (0.7 + s) + s * 60.0)) * 2.0; }
        float caustic(vec2 p) { vec2 q = p; float c = 0.0; for (int i = 0; i < 3; i++) { float k = uT * 0.7 + float(i) * 2.1; q = p + vec2(cos(k - q.x * 1.3) + sin(k + q.y * 1.1), sin(k - q.y * 1.2) + cos(k + q.x * 1.4)) * 0.55; c += 1.0 / max(0.12, length(vec2(sin(q.x * 1.6 + k), cos(q.y * 1.6 + k)))); } return pow(clamp(c / 3.0 / 2.6, 0.0, 1.6), 3.0); }`)
      .replace("#include <normalmap_pars_fragment>", `#include <normalmap_pars_fragment>
        vec2 ripple(vec2 p, vec2 flow, float s) {            // two copies of the ripples slide along the current and hand over to each other, so they never stretch
          float a = fract(uT * s), b = fract(uT * s + 0.5);
          return mix(texture2D(normalMap, p - flow * a).xy, texture2D(normalMap, p - flow * b + 0.37).xy, abs(a * 2.0 - 1.0)) * 2.0 - 1.0; }`)
      .replace("#include <map_fragment>", `
        float deep = (1.0 - vSea.x) * 4.0, foam = 0.0, burn = 0.0; vec2 cur = (texture2D(uFlow, vWP.xz / 190.0).xy * 2.0 - 1.0);
        if (vSea.x > 0.001) {
          vec3 look = normalize(cameraPosition - vWP); vec2 bed = vWP.xz - look.xz / max(look.y, 0.25) * max(deep, 0.0) * 0.7;
          float near = smoothstep(0.0, 1.0, vSea.x), wash = ef(vWP.xz * 0.55 + cur * uT * 0.12), line = deep + (wash - 0.5) * 0.9 + sin(uT * 0.7 + vWP.z * 0.06) * 0.16;
          foam = smoothstep(0.42, 0.06, line) * smoothstep(0.3, 0.75, ef(vWP.xz * 2.3 + cur + uT * 0.1) * 0.6 + en(vWP.xz * 13.0 - uT * 0.3) * 0.25 + en(vWP.xz * 29.0) * 0.15) * 0.8;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.07, 0.23, 0.22), near * 0.7);
          diffuseColor.rgb += vec3(0.42, 0.55, 0.45) * caustic(bed * 0.85) * near * (1.0 - foam) * uDay * smoothstep(0.0, 0.5, deep) * 0.55;
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.8), foam);
          diffuseColor.a = max(mix(1.0, 0.42, smoothstep(0.25, 0.95, vSea.x)), foam) * smoothstep(-0.15, 0.12, deep);
          burn = foam + smoothstep(0.62, 0.8, ef(vWP.xz * 0.35 - cur * uT * 0.3)) * near * 0.35 + spark(vWP.xz * 2.4) * near;
        }`)
      .replace("#include <normal_fragment_maps>", `{
          vec2 rp = ${river ? "vRiver * vec2(0.5, 1.4)" : "vWP.xz * 0.12"}, fl = ${river ? "vec2(0.0, 0.7) * (1.0 - pow(abs(vRiver.x * 2.0 - 1.0), 2.0) * 0.75) + cur * 0.12" : "cur * 0.35 + vec2(0.05, 0.08)"};
          vec2 b = ripple(rp, fl, ${river ? "0.55" : "0.16"}) + ripple(rp * 2.7 + 0.2, fl * 1.6, ${river ? "0.8" : "0.23"}) * 0.6;
          vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz); nw = normalize(nw + vec3(b.x, 0.0, b.y) * normalScale.x * ${river ? "1.8" : "1.0"});
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz); }`)
      .replace("#include <fog_fragment>", THREE.ShaderChunk.fog_fragment.replace("fogColor, fogFactor );", "fogColor, min( fogFactor, uFarMost ) );"))      // far water stays water
      .replace("#include <opaque_fragment>", `float real_ = uReflOn * uLake.w * (1.0 - smoothstep(6.0, 16.0, abs(vWP.y - uLake.x - (vWP.z - uLake.z) * uLake.y))); vec3 mirrored_ = vec3(0.0);
          if (real_ > 0.01) { vec4 r_ = uReflM * vec4(vWP, 1.0); vec3 upR = normalize((vec4(normal, 0.0) * viewMatrix).xyz); vec2 at_ = r_.xy / max(r_.w, 0.001) + upR.xz * vec2(0.5, 0.9) * min(1.0, 6.0 / length(vViewPosition) + 0.12); real_ *= step(0.0, r_.w) * (1.0 - foam); mirrored_ = textureLod(uRefl, clamp(at_, 0.002, 0.998), 0.6).rgb; }
          if (uHills > 0.0) {      // the mountains round a lake lie mirrored in it: what the low sky would light, they darken, broken up by the ripples
          vec3 lookW = normalize(vWP - cameraPosition), upW = normalize((vec4(normal, 0.0) * viewMatrix).xyz), off_ = reflect(lookW, upW); float ridge = 0.2 + 0.1 * en(vec2(atan(off_.x, off_.z) * 7.0, 1.0)) + 0.05 * en(vec2(atan(off_.x, off_.z) * 23.0, 4.0)), hill = smoothstep(ridge + 0.05, ridge - 0.05, off_.y) * (1.0 - foam); vec3 shade_ = mix(vec3(0.17, 0.27, 0.22), vec3(0.36, 0.4, 0.43), smoothstep(0.03, 0.17, off_.y));
          outgoingLight *= mix(vec3(1.0), shade_, hill * uHills * (1.0 - min(real_, 1.0))); }
          if (real_ > 0.01) { float f_ = 0.04 + 0.96 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 3.0), k_ = clamp(f_ * real_, 0.0, 0.92); outgoingLight = mix(outgoingLight, mirrored_ * vec3(0.86, 0.95, 1.0), k_); diffuseColor.a = max(diffuseColor.a, k_); }
        #include <opaque_fragment>`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n        roughnessFactor = mix(roughnessFactor, 0.8, foam);")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n        totalEmissiveRadiance += vec3(0.02, 0.62, 0.9) * burn * uGlowSea;");
  });
}
/** Lake or sea beside the road: close-set points near the shore, where the waves and the shallows are, wide ones far out. `depthAt(x, z)`: water over the ground there. */
export function waterSheet(z0, z1, side, near, far, lift, at, depthAt) {
  const outs = [near, near + 2, near + 4, near + 6, near + 9, near + 12, near + 16, near + 21, near + 27, near + 35, near + 46, near + 62, near + 90, near + 150, far], step = 4, rows = Math.round((z0 - z1) / step), pos = [], sea = [], uv = [], idx = [], W = outs.length;
  for (let k = 0; k <= rows; k++) { const z = z0 - k * step, c = at(z);
    for (const o of outs) { const far_ = Math.min(1, Math.max(0, (o - near - 21) / 69)), x = c.x + (c.nx + (1 - c.nx) * far_) * o * side, zz = z + c.nz * (1 - far_) * o * side,      // (straight out from there on, so that its rows never cross in a bend)
      y = c.y + lift, d = depthAt(x, zz, y), calm = 1 - Math.min(1, Math.max(0, (o - near - 60) / 90));
      pos.push(x, y, zz); uv.push(o * side / 5, -z / 5); sea.push(Math.max(0, Math.min(1.5, 1 - d / 4)) * calm, Math.max(0, Math.min(1, d * 0.8)) * calm, 0); } }
  for (let k = 0; k < rows; k++) for (let i = 0; i < W - 1; i++) { const a = k * W + i, b = a + 1, c = a + W, d = c + 1; side > 0 ? idx.push(a, b, c, b, d, c) : idx.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("sea", new THREE.Float32BufferAttribute(sea, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* ------------------------------------------------------------ houses */
/** Painted plaster that has seen some winters: it flakes off in patches, most of it low down, and the brick shows. Each house has aged differently. */
export function peelingPaint(m) {
  also(m, "peel", (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vPW; varying vec3 vPH;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>\n{ ${WORLD} vPW = eW.xyz; vPH = vec3(position.y, 0.0, abs(normal.y));
        #ifdef USE_INSTANCING
          vPH.y = fract(sin(instanceMatrix[3].x * 12.7 + instanceMatrix[3].z * 3.1) * 437.5);
        #endif
        }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vPW; varying vec3 vPH; float bare = 0.0; vec2 lipN = vec2(0.0); ${NOISE}
        float flake(vec2 p, float k) { return smoothstep(k, k + 0.025, ef(p * 0.9) * 0.72 + en(p * 9.0) * 0.16 + en(p * 27.0) * 0.06); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        if (vPH.z < 0.5) {
          vec2 p = vMapUv * vec2(2.6, 2.6) + vPH.y * 40.0; float k = mix(0.74, 0.5, vPH.y) + smoothstep(0.25, 0.9, vPH.x) * 0.12;
          bare = flake(p, k); lipN = vec2(flake(p + vec2(0.02, 0.0), k) - bare, flake(p + vec2(0.0, 0.02), k) - bare);
          vec2 b = p * vec2(1.7, 5.2); b.x += mod(floor(b.y), 2.0) * 0.5; vec2 f = fract(b); float joint = max(smoothstep(0.06, 0.0, min(f.x, 1.0 - f.x) * 1.6), smoothstep(0.12, 0.0, min(f.y, 1.0 - f.y)));
          vec3 brick = mix(vec3(0.36, 0.17, 0.11), vec3(0.5, 0.27, 0.17), eh(floor(b))) * (0.75 + 0.5 * en(p * 14.0)); brick = mix(brick, vec3(0.42, 0.39, 0.35), joint);
          diffuseColor.rgb *= 1.0 - 0.22 * smoothstep(0.3, 0.0, vPH.x) - 0.1 * ef(p * vec2(3.0, 0.4));                      // splash marks at the foot, streaks from the rain
          diffuseColor.rgb = mix(diffuseColor.rgb, brick, bare) * (1.0 - 0.45 * clamp(-lipN.y, 0.0, 1.0));
        }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n        roughnessFactor = mix(roughnessFactor, 0.95, bare);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n        normal = normalize(normal + (viewMatrix * vec4(0.0, lipN.y * 0.5, 0.0, 0.0)).xyz);");
  });
}
/** Every clay tile its own shade, every roof its own mix, with moss where it stays damp. */
export function tileColours(m) {
  also(m, "tiles", (sh) => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vHouse;").replace("#include <begin_vertex>", `#include <begin_vertex>
        vHouse = 0.0;
        #ifdef USE_INSTANCING
          vHouse = fract(sin(instanceMatrix[3].x * 7.3 + instanceMatrix[3].z * 5.9) * 911.7);
        #endif`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying float vHouse; ${NOISE}`).replace("#include <color_fragment>", `#include <color_fragment>
        { vec2 t = vMapUv * vec2(27.0, 16.0); t.y += eh(vec2(floor(t.x), 3.0)); vec2 id = floor(t) + vHouse * 91.0; float a = eh(id), b = eh(id + 17.3);
          vec3 tone = a < 0.12 ? vec3(0.62, 0.56, 0.55) : a > 0.86 ? vec3(1.45, 1.2, 0.98) : mix(vec3(0.86, 0.8, 0.8), vec3(1.2, 1.06, 0.92), b);
          diffuseColor.rgb *= mix(vec3(1.0), tone, 0.75) * mix(vec3(1.0), vec3(1.0, 0.86, 0.74), vHouse * 0.6);
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.12, 0.15, 0.05), smoothstep(0.58, 0.8, ef(vMapUv * 3.0 + vHouse * 9.0)) * 0.55 * step(0.35, vHouse)); }`);
  });
}
/** Rooms behind the windows, though each window is one flat pane: the line of sight is followed into an imagined room and stops at its floor, walls, ceiling or back. */
export const roomU = { uOut: { value: new THREE.Color() } };
export function roomsBehind(m) {
  also(m, "rooms", (sh) => {
    sh.uniforms.uOut = roomU.uOut;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vAt, vEye, vSize; varying float vSeed;").replace("#include <begin_vertex>", `#include <begin_vertex>
        { mat4 im = mat4(1.0);
        #ifdef USE_INSTANCING
          im = instanceMatrix;
        #endif
        mat4 full = modelMatrix * im; vSize = vec3(length(full[0].xyz), length(full[1].xyz), length(full[2].xyz)); mat3 R = mat3(full[0].xyz / vSize.x, full[1].xyz / vSize.y, full[2].xyz / vSize.z);
        vAt = position * vSize; vEye = (cameraPosition - full[3].xyz) * R; vSeed = fract(sin(full[3].x * 3.7 + full[3].z * 1.9) * 331.7); }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vAt, vEye, vSize; varying float vSeed; uniform vec3 uOut; ${NOISE}`)
      .replace("#include <color_fragment>", `{
        bool onZ = abs(vAt.z) / vSize.z > 0.501; vec3 q = vAt, e = vEye; float wide = vSize.x, sgn = sign(onZ ? vAt.z : vAt.x);
        if (!onZ) { q = vec3(-vAt.z, vAt.y, vAt.x); e = vec3(-vEye.z, vEye.y, vEye.x); wide = vSize.z; }
        if (sgn < 0.0) { q.xz = -q.xz; e.xz = -e.xz; }
        vec2 pane = vec2(q.x / wide, q.y / vSize.y); float col = floor(pane.x / 0.3 + 0.5), row = step(0.6, pane.y);
        vec2 mid = vec2(col * 0.3, row > 0.5 ? 0.73 : 0.44), hf = vec2(0.065, row > 0.5 ? 0.07 : 0.08), f = (pane - mid) / hf;                         // -1..1 across the pane
        vec3 size = vec3(0.3 * wide, 0.27 * vSize.y, 3.6), d = normalize(q - e), o = vec3((pane.x - mid.x) * wide, (pane.y - (mid.y - 0.12)) * vSize.y, 0.0);   // from the room's own corner
        d.z = min(d.z, -0.02); vec3 far = vec3(d.x > 0.0 ? size.x * 0.5 : -size.x * 0.5, d.y > 0.0 ? size.y : 0.0, -size.z), t = (far - o) / (d + (1.0 - step(1e-4, abs(d))) * 2e-4);
        float k = min(t.x, min(t.y, t.z)); vec3 h = o + d * k; float id = eh(vec2(col + 3.0, row * 5.0 + sgn * 2.0 + (onZ ? 9.0 : 0.0)) + vSeed * 57.0);
        vec3 paper = mix(vec3(0.75, 0.62, 0.45), vec3(0.45, 0.55, 0.6), step(0.55, id)) * (0.8 + 0.3 * eh(vec2(id, 4.0))), c;
        if (k == t.y) c = d.y > 0.0 ? vec3(0.8) : vec3(0.36, 0.22, 0.13) * (0.8 + 0.3 * step(0.5, fract(h.x * 3.0)));
        else if (k == t.x) { c = paper * 0.82; float shelf = step(abs(h.z + 2.3), 0.7) * step(h.y, size.y * 0.78); vec3 books = mix(vec3(0.5, 0.16, 0.1), vec3(0.12, 0.25, 0.34), eh(floor(vec2(h.z * 14.0, h.y * 3.2)))); c = mix(c, fract(h.y * 3.2) > 0.86 ? vec3(0.2, 0.12, 0.07) : books, shelf * step(0.5, id)); }
        else { c = paper; vec2 p = vec2(h.x / size.x, h.y / size.y); float frame = step(abs(p.x - 0.12), 0.16) * step(abs(p.y - 0.62), 0.14), art = step(abs(p.x - 0.12), 0.13) * step(abs(p.y - 0.62), 0.11);
          c = mix(c, vec3(0.16, 0.1, 0.06), frame); c = mix(c, mix(vec3(0.25, 0.4, 0.5), vec3(0.7, 0.5, 0.2), en(p * 14.0 + id * 9.0)), art);
          float sofa = step(p.y, 0.3) * step(abs(p.x + 0.12), 0.3); c = mix(c, mix(vec3(0.34, 0.14, 0.12), vec3(0.16, 0.25, 0.22), step(0.4, id)), sofa); }
        #ifdef USE_COLOR
        vec3 paneTint = vColor.rgb;
        #else
        vec3 paneTint = vec3(0.035, 0.045, 0.06);                       // a pane with no colour of its own: dark glass
        #endif
        float on = step(0.3, paneTint.r); vec3 lamp = vec3(0.0, size.y - 0.35, -size.z * 0.5); float fall = 1.0 / (0.55 + dot(h - lamp, h - lamp) * 0.32);
        vec3 room = c * mix(uOut * (0.16 + 0.5 * exp(h.z * 0.9)), vec3(1.0, 0.62, 0.3) * fall * 2.1, on);
        room += vec3(2.6, 1.7, 0.85) * on * smoothstep(0.17, 0.13, length(cross(d, lamp - o)));                                                    // the lamp itself
        float drape = step(0.62 + 0.16 * eh(vec2(id, 8.0)), abs(f.x)); room = mix(room, mix(vec3(0.7, 0.62, 0.5), vec3(0.5, 0.2, 0.16), step(0.6, id)) * (0.7 + 0.3 * sin(f.x * 60.0)) * mix(uOut * 0.3, vec3(0.85, 0.5, 0.25), on), drape);
        float glass = 0.05 + 0.75 * pow(1.0 - abs(d.z), 4.0); room = mix(room, uOut, glass);
        float bar = max(step(0.88, max(abs(f.x), abs(f.y))), max(step(abs(f.x), 0.05), step(abs(f.y - 0.1), 0.04))); room = mix(room, uOut * 0.62, bar);        // the painted frame
        float away = smoothstep(90.0, 200.0, length(vEye - vAt)); diffuseColor.rgb = mix(room, paneTint, away); }`);
  });
}

/* ------------------------------------------------------------- plants */
/** Nearby trees, ferns and flowers move as the far ones and the grass do. `give`: how far a point one metre up is pushed (m), growing with the square of its height. */
/** Trees and plants stand still: nothing is done to their shapes any more. */
export const STILL = true;
export function sway(m, give, time, gust) {
  if (STILL) return;
  if (m.userData.sways) return; m.userData.sways = true;
  also(m, "sway", (sh) => {
    sh.uniforms.uWindT = time; sh.uniforms.uGustT = gust; sh.uniforms.uGive = { value: give };
    sh.vertexShader = "uniform float uWindT, uGustT, uGive;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      #ifdef USE_INSTANCING
      { vec2 at = instanceMatrix[3].xz; float k = min(position.y * position.y * uGive, 0.35) * (0.3 + uGustT), ph = at.x * 0.7 + at.y * 0.5;
        transformed.x += (sin(uWindT * 1.1 + at.x * 0.07 + at.y * 0.05) + 0.35 * sin(uWindT * 3.1 + ph + position.x * 1.3)) * k; transformed.z += (cos(uWindT * 0.9 + at.y * 0.06) * 0.6 + 0.3 * sin(uWindT * 2.7 + ph + position.z * 1.7)) * k; }
      #endif`);
  });
}
/** Fireflies: small living lights that drift over the verges on mild nights. */
export function fireflies(scene, n = 160, big = 1) {
  const p = new Float32Array(n * 3), s = new Float32Array(n); for (let i = 0; i < n; i++) { p.set([Math.random() * 70, Math.random(), Math.random() * 90], i * 3); s[i] = Math.random(); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("seed", new THREE.BufferAttribute(s, 1));
  const u = { uT: waterU.uT, uOn: { value: 0 }, uC: { value: new THREE.Vector3() }, uRoad: { value: new THREE.Vector4() }, uH: { value: 700 } };
  const pts = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: `attribute float seed; uniform float uT, uH; uniform vec3 uC; uniform vec4 uRoad; varying float vA;
      void main() { vec3 w; w.xz = mod(position.xz - uC.xz, vec2(70.0, 90.0)) - vec2(35.0, 45.0) + uC.xz; w.x += sin(uT * 0.4 + seed * 40.0) * 1.2; w.z += cos(uT * 0.33 + seed * 70.0) * 1.2;
        float off = w.x - (uRoad.x + (w.z - uC.z) * uRoad.y); w.y = uRoad.z + 0.7 + position.y * 2.2 + sin(uT * 0.6 + seed * 20.0) * 0.3 + (w.z - uC.z) * uRoad.w;
        vA = smoothstep(0.1, 0.9, sin(uT * (0.9 + seed) + seed * 50.0)) * step(6.4, abs(off)) * smoothstep(1.5, 5.0, length(w - cameraPosition));
        vec4 v = viewMatrix * vec4(w, 1.0); gl_Position = projectionMatrix * v; gl_PointSize = clamp(uH * ${(0.09 * big).toFixed(3)} / max(1.0, -v.z), 1.5, ${(9 * big).toFixed(1)}); }`,
    fragmentShader: `uniform float uOn; varying float vA; void main() { float r = length(gl_PointCoord - 0.5) * 2.0; gl_FragColor = vec4(vec3(1.6, 2.6, 0.55) * uOn * vA * pow(max(0.0, 1.0 - r), 2.0), 1.0); }` }));
  pts.frustumCulled = false; pts.visible = false; pts.layers.set(1); scene.add(pts); return pts;
}

/* ---------------------------------------------------------------- the picture */
/** Puts the picture together. Only the world itself is drawn into the large, smooth-edged target; everything after it needs a plain one.
    When `scale` is below 1 the world is drawn with fewer dots and brought to full size along its edges (the method of AMD's FSR 1), so lines
    stay sharp where simple stretching would blur them. */
/** Light in full range at half the memory of the usual kind: these pictures have no use for see-through values. */
export function lightFormat(rt) { rt.texture.format = THREE.RGBFormat; rt.texture.internalFormat = "R11F_G11F_B10F"; return rt; }
export class Picture extends EffectComposer {
  constructor(renderer, samples) {
    super(renderer, lightFormat(new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: false })));
    this.world = lightFormat(new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples }));
    this.world.depthTexture = new THREE.DepthTexture(1, 1, THREE.UnsignedIntType);      // how far away everything is, for the air and the shade
    this.small = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.scale = 1; this.hold = false; this.out = null; this.drawn = false;      // where the finished picture goes (null: the screen); whether the world is in it already
    this.up = new THREE.ShaderMaterial({ uniforms: { tIn: { value: null }, uSize: { value: new THREE.Vector2() }, uTime: { value: 0 }, uDown: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, fragmentShader: `
      uniform sampler2D tIn; uniform vec2 uSize; uniform float uTime, uDown; varying vec2 vUv;
      vec2 dir_; float len_; vec2 at_, len2_, turn_; float lob_, clp_, sumW; vec3 sumC;
      vec3 tap(ivec2 p) { return texelFetch(tIn, clamp(p, ivec2(0), ivec2(uSize) - 1), 0).rgb; }
      float lu(vec3 c) { return c.g + 0.5 * (c.r + c.b); }
      void look(float w, float a, float b, float c, float d, float e) {
        float x = d - b, y = e - a; dir_ += vec2(x, y) * w;
        float lx = clamp(abs(x) / max(max(abs(d - c), abs(c - b)), 1e-4), 0.0, 1.0), ly = clamp(abs(y) / max(max(abs(e - c), abs(c - a)), 1e-4), 0.0, 1.0);
        len_ += (lx * lx + ly * ly) * w; }
      void add(vec2 o, vec3 c) {
        o -= at_; vec2 v = vec2(dot(o, turn_), dot(o, vec2(-turn_.y, turn_.x))) * len2_; float d = min(dot(v, v), clp_), b = 0.4 * d - 1.0, a = lob_ * d - 1.0;
        float w = (1.5625 * b * b - 0.5625) * a * a; sumC += c * w; sumW += w; }
      void main() {
        vec4 plain = textureLod(tIn, vUv, 0.0); vec3 col;
        if (uDown > 1.0) { vec2 r = 0.5 * uDown / uSize; col = vec3(0.0); float all_ = 0.0;                    // drawn finer than the screen: every dot gathers all that lies in it
          for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { float w = (x == 0 ? 1.0 : 0.62) * (y == 0 ? 1.0 : 0.62); col += w * textureLod(tIn, vUv + vec2(x, y) * r * 0.95, 0.0).rgb; all_ += w; }
          gl_FragColor = vec4(col / all_, 1.0); return; }
        if (plain.a > 0.004) {
        vec2 pp = vUv * uSize - 0.5; ivec2 f0 = ivec2(floor(pp)); at_ = pp - vec2(f0);
        vec3 f = tap(f0), g = tap(f0 + ivec2(1, 0)), j = tap(f0 + ivec2(0, 1)), k = tap(f0 + ivec2(1, 1)), lo4 = min(min(f, g), min(j, k)), hi4 = max(max(f, g), max(j, k));
        if (lu(hi4 - lo4) < 0.035) col = mix(mix(f, g, at_.x), mix(j, k, at_.x), at_.y);                // sky, tarmac: nothing here has an edge to follow
        else {
        vec3 b = tap(f0 + ivec2(0, -1)), c = tap(f0 + ivec2(1, -1)), e = tap(f0 + ivec2(-1, 0)), h = tap(f0 + ivec2(2, 0));
        vec3 i = tap(f0 + ivec2(-1, 1)), l = tap(f0 + ivec2(2, 1)), n = tap(f0 + ivec2(0, 2)), o = tap(f0 + ivec2(1, 2));
        float lb = lu(b), lc = lu(c), le = lu(e), lf = lu(f), lg = lu(g), lh = lu(h), li = lu(i), lj = lu(j), lk = lu(k), ll = lu(l), ln = lu(n), lo = lu(o);
        dir_ = vec2(0.0); len_ = 0.0;
        look((1.0 - at_.x) * (1.0 - at_.y), lb, le, lf, lg, lj); look(at_.x * (1.0 - at_.y), lc, lf, lg, lh, lk);
        look((1.0 - at_.x) * at_.y, lf, li, lj, lk, ln); look(at_.x * at_.y, lg, lj, lk, ll, lo);
        float r = dot(dir_, dir_); turn_ = r < 3.0e-5 ? vec2(1.0, 0.0) : dir_ / sqrt(r);
        float t = len_ * 0.5; t *= t; float st = 1.0 / max(abs(turn_.x), abs(turn_.y)); len2_ = vec2(1.0 + (st - 1.0) * t, 1.0 - 0.5 * t); lob_ = 0.5 - 0.29 * t; clp_ = 1.0 / lob_;
        sumC = vec3(0.0); sumW = 0.0;
        add(vec2(0, -1), b); add(vec2(1, -1), c); add(vec2(-1, 0), e); add(vec2(0, 0), f); add(vec2(1, 0), g); add(vec2(2, 0), h);
        add(vec2(-1, 1), i); add(vec2(0, 1), j); add(vec2(1, 1), k); add(vec2(2, 1), l); add(vec2(0, 2), n); add(vec2(1, 2), o);
        col = clamp(sumC / sumW, lo4, hi4);
        } } else col = plain.rgb;
        float gr = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 517.0, vec2(12.9898, 78.233))) * 43758.5453);
        gl_FragColor = vec4(col * (1.0 + (gr - 0.5) * 0.013), 1.0);                                  // the film's grain, as fine as the screen
      }` });
    /* Smooth edges worked out from the finished picture (after FXAA), for when the graphics chip is spared from doing it four times over. */
    this.calm = new THREE.ShaderMaterial({ uniforms: { tIn: { value: null }, uPx: { value: new THREE.Vector2() }, uMark: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT, fragmentShader: `
      uniform sampler2D tIn; uniform vec2 uPx; uniform float uMark; varying vec2 vUv;
      vec3 at(vec2 o) { return textureLod(tIn, vUv + o * uPx, 0.0).rgb; } float lu(vec3 c) { return dot(c, vec3(0.299, 0.587, 0.114)); }
      void main() {
        vec3 c = at(vec2(0.0)); float m = lu(c), n = lu(at(vec2(0, 1))), s = lu(at(vec2(0, -1))), e = lu(at(vec2(1, 0))), w = lu(at(vec2(-1, 0)));
        float lo = min(m, min(min(n, s), min(e, w))), hi = max(m, max(max(n, s), max(e, w))), span = hi - lo;
        if (span < max(0.05, hi * 0.14)) { gl_FragColor = vec4(c, span < 0.016 ? 1.0 - uMark : 1.0); return; }        // (0: nothing here has an edge, which spares the next step its work; never on the way to the screen)
        float ne = lu(at(vec2(1, 1))), nw = lu(at(vec2(-1, 1))), se = lu(at(vec2(1, -1))), sw = lu(at(vec2(-1, -1)));
        float flat_ = abs(ne + nw - 2.0 * n) + 2.0 * abs(e + w - 2.0 * m) + abs(se + sw - 2.0 * s), tall = abs(ne + se - 2.0 * e) + 2.0 * abs(n + s - 2.0 * m) + abs(nw + sw - 2.0 * w);
        bool level = tall >= flat_; float a = level ? s : w, b = level ? n : e, ga = abs(a - m), gb = abs(b - m); vec2 across = level ? vec2(0, 1) : vec2(1, 0), along = level ? vec2(1, 0) : vec2(0, 1);
        if (ga >= gb) { across = -across; b = a; } float grad = max(ga, gb) * 0.25, mid = (m + b) * 0.5; vec2 at0 = across * 0.5; float d1 = 0.0, d2 = 0.0, l1 = 0.0, l2 = 0.0; bool done1 = false, done2 = false;
        for (int i = 0; i < 6; i++) { float step_ = i < 3 ? 1.0 : 2.0 * float(i - 2);
          if (!done1) { d1 += step_; l1 = lu(at(at0 - along * d1)) - mid; done1 = abs(l1) >= grad; }
          if (!done2) { d2 += step_; l2 = lu(at(at0 + along * d2)) - mid; done2 = abs(l2) >= grad; }
          if (done1 && done2) break; }
        float near = min(d1, d2), off = ((d1 < d2 ? l1 : l2) < 0.0) != (m - mid < 0.0) ? 0.5 - near / (d1 + d2) : 0.0;
        float sub = clamp(abs((2.0 * (n + s + e + w) + ne + nw + se + sw) / 12.0 - m) / span, 0.0, 1.0); sub = sub * sub * (3.0 - 2.0 * sub); off = max(off, sub * sub * 0.4);
        gl_FragColor = vec4(at(across * off), 1.0);
      }` });
    this.even = this.small.clone(); this.quad = new FullScreenQuad(this.up);
  }
  /** The last pass must be the lens: it is the one that goes to the screen. */
  render() {
    const r = this.renderer, on = this.passes.filter((p, i) => p.enabled && !(i === 0 && this.drawn)), was = r.getRenderTarget();
    let from = this.world, to = this.renderTarget1, spare = this.renderTarget2;
    on.forEach((p, n) => {
      if (n === on.length - 1) { p.renderToScreen = this.scale === 1 && this.world.samples > 0 && !this.hold; p.render(r, this.small, from, 0, false); return; }
      p.renderToScreen = false; p.render(r, to, from, 0, false);
      if (p.needsSwap) { from = to; to = spare; spare = from; }
    });
    let last = this.small;
    if (!this.world.samples) { const u = this.calm.uniforms; u.tIn.value = last.texture; u.uMark.value = this.scale === 1 ? 0 : 1; u.uPx.value.set(1 / last.width, 1 / last.height); this.quad.material = this.calm; last = this.even; r.setRenderTarget(this.scale === 1 ? this.out : last); this.quad.render(r); this.quad.material = this.up; }
    if (this.scale !== 1) { const u = this.up.uniforms; u.tIn.value = last.texture; u.uSize.value.set(this.small.width, this.small.height); u.uDown.value = this.scale > 1 ? this.scale : 0; u.uTime.value = performance.now() / 1000; r.setRenderTarget(this.out); this.quad.render(r); }
    r.setRenderTarget(was);
  }
  /** Finishes a part of another picture just as the last one was finished (the lens only). part(rt): keeps to that part. */
  finish(from, out, part) {
    const was = [this.world, this.out, this.drawn], on = this.passes.map((p) => p.enabled), all = [this.renderTarget1, this.renderTarget2, this.small, this.even, out];
    this.passes.forEach((p, i) => { p.enabled = i === this.passes.length - 1; }); this.world = from; this.out = out; this.drawn = true; for (const t of all) part(t);
    try { this.render(); } finally { [this.world, this.out, this.drawn] = was; this.passes.forEach((p, i) => { p.enabled = on[i]; }); for (const t of all) { t.scissorTest = false; t.scissor.set(0, 0, t.width, t.height); } }
  }
  setSize(w, h) { super.setSize(w, h); const x = Math.floor(w * this._pixelRatio), y = Math.floor(h * this._pixelRatio); this.world.setSize(x, y); this.small.setSize(x, y); this.even.setSize(x, y); }
  smooth(samples) { if (samples !== this.world.samples) { this.world.samples = samples; this.world.dispose(); } }
}
