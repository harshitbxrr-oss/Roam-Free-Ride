/* Water that runs and falls: the broad waterfalls of every land, the river, the sheet of water lying over the road at a crossing,
   and the bed of small loose stones that takes the place of the road before and after it. */
import * as THREE from "three";
import { ripU } from "./ripples.js";
import { waterU } from "./effects.js";
const TAU = Math.PI * 2, smooth = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); }, mix = (a, b, t) => a + (b - a) * t, G = 9.81;
const dice = (seed) => { let s = (Math.abs(Math.round(seed)) * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
export const FALL_W = 100;                                        // every waterfall is this broad (m)

/* One picture, tiling both ways, that all the water is drawn with. r: lumps, g: long threads, b: lace of foam, a: fine grain. */
let picture = null;
function waterPicture() {
  if (picture) return picture; const N = 256, data = new Uint8Array(N * N * 4), r = dice(4711), table = Float32Array.from({ length: 65536 }, r);
  const noise = (x, y, px, py, own) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, g = y - j; f = f * f * (3 - 2 * f); g = g * g * (3 - 2 * g); const at = (a, b) => table[((((a % px) + px) % px) * 251 + (((b % py) + py) % py) * 1543 + own * 7919) & 65535]; return mix(mix(at(i, j), at(i + 1, j), f), mix(at(i, j + 1), at(i + 1, j + 1), f), g); };
  const layers = (u, v, a, b, n, own) => { let s = 0, k = 0.5, all = 0; for (let o = 0; o < n; o++, k *= 0.55, a *= 2, b *= 2) { s += k * noise(u * a, v * b, a, b, own + o); all += k; } return s / all; };
  const cells = (u, v, n, own) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let d1 = 9, d2 = 9; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = (i + a + n) % n, q = (j + b + n) % n, dx = i + a + table[(p * 251 + q * 1543 + own) & 65535] - x, dy = j + b + table[(p * 733 + q * 397 + own + 99) & 65535] - y, d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; } return 1 - smooth(0.02, 0.42, d2 - d1); };
  const even = (v, k) => Math.max(0, Math.min(1, 0.5 + (v - 0.5) * k));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, a = layers(u, v, 4, 4, 5, 1), wu = u + (a - 0.5) * 0.12, wv = v + (layers(u, v, 5, 5, 3, 20) - 0.5) * 0.12, o = (j * N + i) * 4;
    data[o] = 255 * even(a, 2.2); data[o + 1] = 255 * even(layers(u + (a - 0.5) * 0.02, v, 24, 3, 4, 40), 2.0); data[o + 2] = 255 * Math.max(cells((wu + 1) % 1, (wv + 1) % 1, 9, 5), 0.7 * cells((wu + 1) % 1, (wv + 1) % 1, 21, 77)); data[o + 3] = 255 * even(layers(u, v, 32, 32, 3, 60), 1.8);
  }
  picture = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); picture.wrapS = picture.wrapT = THREE.RepeatWrapping; picture.magFilter = THREE.LinearFilter; picture.minFilter = THREE.LinearMipmapLinearFilter; picture.generateMipmaps = true; picture.anisotropy = 8; picture.needsUpdate = true; return picture;
}
/* The second picture. r: froth, bubbles of three sizes with holes between them, g: fine strands hanging down, b: single drops, each its own size, a: soft billows. */
let froth = null;
function frothPicture() {
  if (froth) return froth; const N = 256, data = new Uint8Array(N * N * 4), r = dice(9203), table = Float32Array.from({ length: 65536 }, r), at = (i, j, own) => table[(i * 251 + j * 1543 + own * 7919) & 65535];
  const noise = (u, v, a, b, own) => { const x = u * a, y = v * b, i = Math.floor(x), j = Math.floor(y); let p = x - i, q = y - j; p = p * p * (3 - 2 * p); q = q * q * (3 - 2 * q); const i1 = (i + 1) % a, j1 = (j + 1) % b, i0 = i % a, j0 = j % b; return mix(mix(at(i0, j0, own), at(i1, j0, own), p), mix(at(i0, j1, own), at(i1, j1, own), p), q); };
  const near = [0, 0]; const cells = (u, v, n, own) => { const x = u * n, y = v * n, i = Math.floor(x), j = Math.floor(y); let d1 = 9, size = 0; for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = (i + a + n) % n, q = (j + b + n) % n, dx = i + a + 0.1 + 0.8 * at(p, q, own) - x, dy = j + b + 0.1 + 0.8 * at(p, q, own + 1) - y, d = dx * dx + dy * dy; if (d < d1) { d1 = d; size = at(p, q, own + 2); } } near[0] = Math.sqrt(d1); near[1] = size; return near; };
  const wrap = (v) => v - Math.floor(v), clip = (v) => 255 * Math.max(0, Math.min(1, v));
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const u = i / N, v = j / N, o = (j * N + i) * 4, b1 = noise(u, v, 5, 5, 3), b2 = noise(u, v, 11, 11, 4), b3 = noise(u, v, 23, 23, 5), b4 = noise(u, v, 47, 47, 6), wu = wrap(u + 0.05 * (b2 - 0.5)), wv = wrap(v + 0.05 * (b3 - 0.5));
    let c = cells(wu, wv, 10, 20); const h1 = smooth(0.12, 0.62, c[0]); c = cells(wu, wv, 23, 30); const h2 = smooth(0.1, 0.6, c[0]); c = cells(u, v, 51, 40); const h3 = smooth(0.1, 0.6, c[0]);
    data[o] = clip(0.36 * h1 + 0.3 * h2 + 0.2 * h3 + 0.34 * (b1 * 0.6 + b2 * 0.4) - 0.06);
    const s1 = noise(u, v, 18, 2, 50), s2 = noise(u, v, 41, 4, 51), s3 = noise(u, v, 87, 9, 52); data[o + 1] = clip(0.5 + 1.7 * (0.42 * s1 + 0.34 * s2 + 0.24 * s3 - 0.5));
    c = cells(u, v, 22, 60); const d1 = (1 - smooth(0.05, 0.12 + 0.3 * c[1] * c[1], c[0])) * (c[1] > 0.25 ? 1 : 0); c = cells(u, v, 47, 70); data[o + 2] = clip(Math.max(d1, (1 - smooth(0.05, 0.34, c[0])) * (c[1] > 0.45 ? 0.85 : 0)));
    data[o + 3] = clip(0.5 + 1.7 * (0.5 * b1 + 0.27 * b2 + 0.15 * b3 + 0.08 * b4 - 0.5));
  }
  froth = new THREE.DataTexture(data, N, N, THREE.RGBAFormat); froth.wrapS = froth.wrapT = THREE.RepeatWrapping; froth.magFilter = THREE.LinearFilter; froth.minFilter = THREE.LinearMipmapLinearFilter; froth.generateMipmaps = true; froth.anisotropy = 8; froth.needsUpdate = true; return froth;
}
let U = null, mirror_ = null;
/** shared: uTime and uWaterTone, the clock and the colour of the water here. */
export function waterLook(shared, mirrored) { mirror_ = mirrored; U = { ...shared, uPic: { value: waterPicture() }, uFroth: { value: frothPicture() }, uDay: waterU.uDay, uGlowSea: waterU.uGlowSea, uSwirl: waterU.uFlow }; const flow = flowMaterial(), fall = fallMaterial(), spray = sprayMaterial(); return { flow, fall, spray, wake: wakeMaterial(), wakeShape: new THREE.PlaneGeometry(1, 1, 8, 24).rotateX(-Math.PI / 2).translate(0, 0, -0.3) }; }

/* The white water a ship leaves behind: a boiling strip in the middle and a wave going out from the bow on either side. */
function wakeMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -30, uniforms: { uTime: U.uTime, uFroth: U.uFroth, uDay: U.uDay },
    vertexShader: "varying vec2 vQ; varying vec3 vW; varying float vFar; void main() { vQ = vec2(position.x * 2.0, 0.2 - position.z); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; vec4 mv = viewMatrix * w; vFar = -mv.z; gl_Position = projectionMatrix * mv; }",
    fragmentShader: `uniform sampler2D uFroth; uniform float uTime, uDay; varying vec2 vQ; varying vec3 vW; varying float vFar;
      void main() { float back = vQ.y, x = abs(vQ.x), lace = texture2D(uFroth, vW.xz / 7.0 + vec2(uTime * 0.012, 0.0)).r * 0.6 + texture2D(uFroth, vW.zx / 2.6 - vec2(0.0, uTime * 0.02)).r * 0.4;
        float arm = 0.2 + back * 0.72, wave = smoothstep(0.10 + back * 0.05, 0.0, abs(x - arm)) * (1.0 - smoothstep(0.25, 0.85, back)), side_ = smoothstep(0.31, 0.22, x) * smoothstep(0.0, 0.03, back) * (1.0 - smoothstep(0.38, 0.46, back)), boil = smoothstep(0.24 + back * 0.2, 0.02, x) * smoothstep(0.36, 0.42, back) * (1.0 - smoothstep(0.45, 1.0, back));
        float want = max(max(wave * 0.8, side_ * 0.95), boil * 1.05), a = smoothstep(0.95 - want, 1.35 - want * 0.85, lace) * smoothstep(0.03, 0.2, want) * 0.85 * (1.0 - smoothstep(380.0, 620.0, vFar)); if (a < 0.01) discard;
        gl_FragColor = vec4(vec3(0.62, 0.68, 0.70) * (0.10 + 0.9 * uDay), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}

/* ---------------------------------------------------------------- water running over the ground */
/* run: x how white it is, y 0 at its edge to 1, z how fast (m/s), w how deep (0: every stone shows through) */
export const hullU = { uHull: { value: new THREE.Matrix4() }, uHullHalf: { value: new THREE.Vector2() } };
function flowMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, roughness: 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -20 });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, mirror_, ripU, hullU);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 run; varying vec4 vRun; varying vec2 vFlow; varying vec3 vWP;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRun = run; vFlow = uv; vWP = (modelMatrix * vec4(position, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        uniform float uTime; uniform vec3 uWaterTone; uniform sampler2D uPic, uFroth, uSwirl, uRefl; uniform mat4 uReflM; uniform float uReflOn, uReflY, uDay, uGlowSea; varying vec4 vRun; varying vec2 vFlow; varying vec3 vWP; float foamy; vec2 slope_, rip_ = vec2(0.0); uniform sampler2D uRip; uniform vec4 uRipAt; uniform mat4 uHull; uniform vec2 uHullHalf; const float RE = 1.0 / 512.0;
        float caustic(vec2 p) { vec2 q = p; float c = 0.0; for (int i = 0; i < 3; i++) { float k = uTime * 0.9 + float(i) * 2.1; q = p + vec2(cos(k - q.x * 1.3) + sin(k + q.y * 1.1), sin(k - q.y * 1.2) + cos(k + q.x * 1.4)) * 0.55; c += 1.0 / max(0.12, length(vec2(sin(q.x * 1.6 + k), cos(q.y * 1.6 + k)))); } return pow(clamp(c / 7.8, 0.0, 1.6), 3.0); }
        // stones lie still under the water: it heaps up over each and breaks white behind it
        float stone_(vec2 p) { return smoothstep(0.6, 0.86, texture2D(uPic, vec2(p.x / 9.0, p.y / 11.0) + 0.31).r * 0.55 + texture2D(uFroth, vec2(p.x / 5.0 + 0.2, p.y / 6.0)).a * 0.45); }
        float waves(vec2 a, vec2 b) { return texture2D(uPic, a).r * 0.55 + texture2D(uPic, b).r * 0.3 + texture2D(uPic, b * 2.7 + 0.4).a * 0.15; }`)
      .replace("#include <map_fragment>", `
        { vec2 in_ = abs((uHull * vec4(vWP, 1.0)).xz); if (in_.x < uHullHalf.x && in_.y < uHullHalf.y) discard; }      // none inside our own car
        // two sheets of ripples drawn along by the water, one a little faster than the other: they never move as one stiff picture
        float go = uTime * vRun.z; vec2 qa = vec2(vFlow.x, (vFlow.y - go) * 0.6) / 7.3, qb = vec2(vFlow.x + 1.7, (vFlow.y - go * 0.72) * 0.7) / 3.1;
        float h0 = waves(qa, qb), hx = waves(qa + vec2(0.02, 0.0), qb + vec2(0.047, 0.0)), hy = waves(qa + vec2(0.0, 0.012), qb + vec2(0.0, 0.033)), close = 1.0 - smoothstep(0.1, 0.9, fwidth(vFlow.x) + fwidth(vFlow.y));
        float still = 1.0 - smoothstep(0.35, 0.75, vRun.w), up0 = stone_(vFlow), up1 = stone_(vFlow - vec2(0.0, 0.55)), up2 = stone_(vFlow - vec2(0.12, 1.3)), up3 = stone_(vFlow - vec2(-0.1, 2.3)), wake = max(up1 * 0.95, max(up2 * 0.75, up3 * 0.5)) * still;
        slope_ = vec2(h0 - hx, h0 - hy) * (2.4 + 1.6 * vRun.x) * (0.45 + 0.55 * close) + vec2(up0 - stone_(vFlow + vec2(0.12, 0.0)), up0 - up1) * vec2(1.1, 0.7) * still;
        // foam: a froth of bubbles, thick where the water is torn, drawn out thin and full of holes further down, never two moments alike
        vec2 bend_ = (texture2D(uPic, vec2(vFlow.x, vFlow.y - go * 0.5) / 19.0).ra - 0.5) * 0.7; float patch_ = texture2D(uFroth, vec2(vFlow.x / 13.0, (vFlow.y - go * 0.8) / 27.0)).a, thread = texture2D(uPic, vec2((vFlow.x + bend_.x) / 11.0, (vFlow.y - go) / 34.0)).g;
        // a map of slow swirls carries it along: two copies hand over to each other, so the froth opens, closes and is never dragged as one picture
        vec2 swirl = (texture2D(uSwirl, vec2(vFlow.x, vFlow.y - go * 0.3) / 37.0).xy * 2.0 - 1.0) * 1.5, pf = vec2(vFlow.x, (vFlow.y - go) * 0.78) + bend_; float a_ = fract(uTime * 0.31), b_ = fract(uTime * 0.31 + 0.5);
        float lace = mix(texture2D(uFroth, (pf - swirl * a_) / 4.3).r, texture2D(uFroth, (pf - swirl * b_) / 4.3 + 0.37).r, abs(a_ * 2.0 - 1.0)) * 0.56 + texture2D(uFroth, (vec2(vFlow.x + 3.0, (vFlow.y - go * 0.84) * 0.72) - bend_) / 1.55).r * 0.44;
        vec3 see = normalize(cameraPosition - vWP); float facing_ = abs(dot(normalize(vNormal), normalize(vViewPosition))), metres = max(0.0, vRun.w * 1.6 + (h0 - 0.5) * 0.05), way_ = metres / max(facing_, 0.3), shore = (1.0 - smoothstep(0.0, 0.11, metres + (lace - 0.5) * 0.1 + 0.03 * sin(uTime * 0.8 + vFlow.y * 0.25)));
        vec2 rq = (vWP.xz - uRipAt.xy) / uRipAt.z + 0.5; if (uRipAt.w > 0.5 && all(greaterThan(rq, vec2(0.01))) && all(lessThan(rq, vec2(0.99)))) { rip_ = vec2(texture2D(uRip, rq + vec2(RE, 0.0)).x - texture2D(uRip, rq - vec2(RE, 0.0)).x, texture2D(uRip, rq + vec2(0.0, RE)).x - texture2D(uRip, rq - vec2(0.0, RE)).x) / (2.0 * RE * uRipAt.z); rip_ = clamp(rip_, -0.9, 0.9); }      // the slope of the ripples worked out in ripples.js
        float w = vRun.x, want = clamp(w * 1.12 - 0.27 + shore * 0.55 + (patch_ - 0.5) * 0.75 + (thread - 0.5) * 0.7 + wake * (0.42 + 0.4 * w) + 0.6 * smoothstep(0.12, 0.7, length(rip_)), 0.0, 1.25); foamy = smoothstep(1.0 - want, 1.46 - want * 0.98, lace + 0.12 * (h0 - 0.5)) * smoothstep(0.02, 0.25, want) * mix(0.82, 1.0, w);
        // clear water takes the red out of the light first: turquoise where it is shallow, deep blue where the line of sight runs far through it
        vec3 left_ = exp(-way_ * vec3(1.25, 0.5, 0.42)), shallow = vec3(0.045, 0.098, 0.092) * uWaterTone, deep = vec3(0.012, 0.042, 0.062) * uWaterTone; float clear_ = 1.0 - dot(left_, vec3(0.3333)), rim_ = pow(1.0 - facing_, 5.0);
        diffuseColor.rgb = mix(shallow, deep, 1.0 - exp(-way_ * 0.55)) + vec3(0.02, 0.055, 0.05) * smoothstep(0.58, 0.95, h0) * uDay * (0.3 + 0.7 * close); diffuseColor.rgb *= 0.9 + 0.22 * texture2D(uPic, vWP.xz / 211.0).r; diffuseColor.rgb *= 1.0 + 1.3 * clamp(rip_.x * 0.6 - rip_.y * 0.8, -0.55, 0.9);                 // light shines through the crests
        diffuseColor.a = clamp(max(clear_, 0.1) + 0.75 * rim_, 0.0, 0.96);
        float close2 = 1.0 - smoothstep(25.0, 70.0, length(cameraPosition - vWP)); if (close2 > 0.0 && uDay > 0.02) { vec2 bed = vWP.xz - see.xz / max(see.y, 0.3) * metres * 0.7 + slope_ * (0.4 + metres); diffuseColor.rgb += vec3(0.52, 0.62, 0.52) * caustic(bed * 1.7) * left_.g * close2 * uDay * 0.42 / max(diffuseColor.a, 0.25) * (1.0 - foamy); }
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.60, 0.65, 0.66) * (0.55 + 0.72 * lace), foamy); diffuseColor.a = mix(diffuseColor.a, 0.93, foamy);
        diffuseColor.a *= smoothstep(0.0, 0.45, vRun.y + (lace - 0.5) * 0.8 * (1.0 - vRun.y)) * smoothstep(0.0, 0.07, metres);`)
      .replace("#include <emissivemap_fragment>", "totalEmissiveRadiance += vec3(0.02, 0.55, 0.8) * (foamy * mix(0.3, 0.8, close) + (0.1 + 0.5 * smoothstep(0.62, 0.8, h0)) * smoothstep(0.35, 0.8, patch_)) * uGlowSea * 0.6 * mix(0.12, 1.0, close * (1.0 - smoothstep(25.0, 90.0, length(vViewPosition))));")
      .replace("#include <opaque_fragment>", `{ // the world above, mirrored in it: the more the flatter one looks along it
          float on_ = uReflOn * (1.0 - smoothstep(0.25, 0.9, abs(vWP.y - uReflY))) * (1.0 - foamy); if (on_ > 0.01) { vec4 r_ = uReflM * vec4(vWP, 1.0); float f_ = 0.03 + 0.97 * pow(1.0 - clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), 4.0), k_ = clamp(f_ * on_, 0.0, 0.85); outgoingLight = mix(outgoingLight, textureLod(uRefl, r_.xy / r_.w + slope_ * vec2(0.05, 0.09) + rip_ * 0.12, 1.0).rgb, k_); diffuseColor.a = max(diffuseColor.a, k_); } }
        #include <opaque_fragment>`)
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.07, 0.75, foamy);")
      .replace("#include <normal_fragment_maps>", `{
          vec3 dx_ = dFdx(vViewPosition), dy_ = dFdy(vViewPosition); vec2 ux = dFdx(vFlow), uy = dFdy(vFlow); vec3 tu = dx_ * uy.y - dy_ * ux.y, tv = dy_ * ux.x - dx_ * uy.x; float big_ = max(dot(tu, tu), dot(tv, tv));
          if (big_ > 1e-16) { float s_ = inversesqrt(big_) * sign(ux.x * uy.y - uy.x * ux.y); normal = normalize(normal - (tu * slope_.x + tv * slope_.y) * s_); } normal = normalize(normal - (viewMatrix * vec4(rip_.x, 0.0, rip_.y, 0.0)).xyz * sign(dot(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz))); }`);
  };
  m.customProgramCacheKey = () => "flow10"; m.envMapIntensity = 0.45; return m;
}

/* ---------------------------------------------------------------- water falling */
/* fallen: x how long it has been falling (s), y 0 at its edge to 1, z which sheet (0 the body of the water, 1 the lumps thrown clear of it), w how far down (0 to 1) */
function fallMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", transparent: true, roughness: 0.8, metalness: 0, side: THREE.DoubleSide, depthWrite: false });
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 fallen; varying vec4 vFallen; varying float vU, vFlat, vDown; uniform float uTime; uniform sampler2D uPic;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvFallen = fallen; vU = uv.x; vDown = uv.y; vFlat = abs(normalize(mat3(modelMatrix) * normal).y); { float lump = textureLod(uPic, vec2(uv.x / 15.0 + fallen.z * 0.37, (fallen.x - uTime) * 0.5), 2.0).r; transformed += normal * (lump - 0.4) * min(1.0, fallen.x * 0.6) * (0.45 + 0.75 * fallen.z) * fallen.y; }      // the water bulges and thins as it comes down");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", `#include <common>
        varying vec4 vFallen; varying float vU, vFlat, vDown; uniform float uTime; uniform vec3 uWaterTone; uniform sampler2D uPic, uFroth; float side_;
        // strands: they lengthen as they fall, because they are laid out by how long the water has been falling
        float strands_(float u, float v) { u += 0.5 * (texture2D(uPic, vec2(u / 23.0, v * 0.16)).r - 0.5); return texture2D(uFroth, vec2(u / 7.7 + vFallen.z * 0.37, v * 0.34)).g * 0.46 + texture2D(uFroth, vec2(u / 3.1 + 0.3, v * 0.62)).g * 0.32 + texture2D(uFroth, vec2(u / 5.9 + 0.7, v * 0.45)).a * 0.22; }
        // surges: the water comes down in bursts, each with a dense, sharp head and a long thin tail drawn out behind it
        float surge_(float u, float v, float wide, float often, float own) { u += 1.1 * (texture2D(uPic, vec2(u / 17.0 + own, v * 0.21)).r - 0.5) * wide; float c = u / wide + own * 7.3, i = floor(c), x = (c - i) * 2.0 - 1.0, k = fract(sin(i * 91.7 + own * 13.1) * 4375.5), f = fract(v * often * (0.8 + 0.4 * k) + k * 9.0 - 0.10 * x * x); return f * f * (1.0 - smoothstep(0.93, 1.0, f)) * (1.0 - x * x * x * x) * (0.55 + 0.45 * fract(k * 37.0)); }`)
      .replace("#include <map_fragment>", `
        float v_ = vFallen.x - uTime, s0 = strands_(vU, v_), s1 = strands_(vU + 0.12, v_), torn = smoothstep(0.0, 0.9, vFallen.x);
        float surge = max(surge_(vU, v_, 2.6, 0.85, 0.13), max(surge_(vU, v_ * 1.07, 1.5, 1.2, 0.57), 0.85 * surge_(vU, v_ * 0.94, 4.3, 0.6, 0.81))), drops = texture2D(uFroth, vec2(vU / 2.1, v_ * 1.25)).b, big_ = texture2D(uPic, vec2(vU / 29.0 + vFallen.z * 0.4, v_ * 0.17)).r;
        // on the shelves and where it lands it is churned to froth
        float churn = texture2D(uFroth, vec2(vU, vDown - uTime * 5.0) / 3.7).r * 0.55 + texture2D(uFroth, vec2(vU + 1.0, vDown - uTime * 6.3) / 1.45).r * 0.45, flat_ = max(smoothstep(0.5, 0.85, vFlat) * torn, 0.8 * smoothstep(0.86, 1.0, vFallen.w)); side_ = (s0 - s1) * (1.0 - flat_);
        float thick = mix(s0 * 0.66 + surge * 0.5 + (big_ - 0.5) * 0.46, churn * 0.72 + surge * 0.2 + (big_ - 0.5) * 0.3 + 0.15, flat_), fringe = vFallen.y + (s0 - 0.5) * 1.1 * (1.0 - vFallen.y);
        float some = mix(0.30 * smoothstep(0.1, 0.3, thick) + 0.68 * smoothstep(0.27, 0.5, thick), smoothstep(0.5, 0.74, thick) * (0.55 + 0.45 * smoothstep(0.1, 0.5, s0 + 0.5 * drops)), vFallen.z), bright = smoothstep(0.26, 0.86, thick);
        vec3 glass_ = vec3(0.12, 0.2, 0.205) * (0.6 + 0.4 * uWaterTone), veil_ = vec3(0.35, 0.405, 0.415), white_ = vec3(0.72, 0.755, 0.76); diffuseColor.rgb = mix(mix(mix(glass_, veil_, 0.35 + 0.65 * torn), veil_, bright), white_, bright * bright * 0.35 + bright * 0.65);
        diffuseColor.a = some * smoothstep(0.0, 0.5, fringe);`)
      .replace("#include <normal_fragment_maps>", "normal = normalize(normal + vec3(clamp(side_ * 3.2, -0.6, 0.6), 0.0, 0.0));");
  };
  m.customProgramCacheKey = () => "fall6"; m.envMapIntensity = 0.4; return m;
}
/* Water in the air. Each piece is a handful of drops that fly, spread and thin out together, drawn out along the way they fly, or a billow of mist.
   born: x when (0 to 1; from the car: the moment), y its own number, z how long it lives (s), w 0 drops thrown up, 1 mist, 2 drops falling clear of the rock. fling: how it starts (m/s). */
function sprayMaterial(car = false) {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, defines: car ? { CAR: 1, BIG: "1.7" } : { BIG: "1.0" }, uniforms: { uTime: car ? { value: 0 } : U.uTime, uFroth: U.uFroth, uSky: { value: 1 }, uTone: { value: new THREE.Vector3(1, 1, 1) }, ...(car ? { uCar: { value: new THREE.Matrix4() }, uGlass: { value: new THREE.Vector4() }, uRoom: { value: new THREE.Vector3() } } : {}) },
    vertexShader: `attribute vec4 born; attribute vec3 fling; uniform float uTime;
      #ifdef CAR
        uniform mat4 uCar; varying vec3 vIn;
      #endif
      varying vec2 vQ; varying float vA, vKind, vOwn, vT;
      void main() {
        #ifdef CAR
          float t = (uTime - born.x) / born.z; if (t < 0.0 || t > 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
        #else
          float t = fract(uTime / born.z + born.x);
        #endif
        float s = t * born.z, mist = born.w > 0.5 && born.w < 1.5 ? 1.0 : 0.0, falls = step(1.5, born.w), g = 9.0 * (1.0 - mist); vec3 p = position + fling * s, now = fling; p.y -= 0.5 * g * s * s; now.y -= g * s; vKind = mist; vOwn = born.y; vQ = uv; vT = t;
        float size = mix(mix((0.32 + 0.75 * born.y) * (0.45 + 1.2 * t) * BIG, (0.35 + 0.6 * born.y) * (born.w > 2.5 ? 0.55 : 1.0), falls), (3.0 + 4.2 * born.y) * (0.55 + 0.9 * t), mist);
        vec4 mv = viewMatrix * modelMatrix * vec4(p, 1.0); vec2 run_ = (viewMatrix * vec4(now, 0.0)).xy, q = (uv - 0.5) * size; float fast = length(run_); vec2 dir = mix(run_ / max(fast, 0.01), vec2(0.0, 1.0), max(mist, 1.0 - smoothstep(0.0, 0.6, fast)));
        mv.xy += dir * q.y * mix(1.0 + fast * mix(0.09, 0.24, falls), 0.72, mist) + vec2(dir.y, -dir.x) * q.x;
        #ifdef CAR
          vIn = (uCar * inverse(viewMatrix) * mv).xyz;
        #endif
        vA = mix(mix(smoothstep(0.0, 0.07, t) * pow(1.0 - t, 0.6), 0.8 * smoothstep(0.0, 0.12, t) * (1.0 - smoothstep(0.82, 1.0, t)), falls) * (1.0 - smoothstep(110.0, 210.0, -mv.z)), 0.15 * sin(3.1416 * t) * smoothstep(3.0, 14.0, -mv.z), mist); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform sampler2D uFroth; uniform float uSky, uTime; uniform vec3 uTone; varying vec2 vQ; varying float vA, vKind, vOwn, vT;
      #ifdef CAR
        uniform vec4 uGlass; uniform vec3 uRoom; varying vec3 vIn;
      #endif
      #ifdef CAR
        float dH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
        vec3 drops(vec2 p, float n, float s, float t) {      // x how much water is here, y the light in it, z its bright spot
          vec2 g = p * n, c = floor(g), f = fract(g) - 0.5; float h = dH(c + s), k = dH(c + s + 17.0), r = 0.1 + 0.26 * k * k; if (h > 0.78 - 0.34 * t) return vec3(0.0); vec2 q = (f - (vec2(k, dH(c + s + 5.0)) - 0.5) * 0.5) / r; float d = length(q), w = fwidth(g.x) / r;
          return vec3(1.0 - smoothstep(1.0 - min(0.8, w + 0.15), 1.0, d), 0.45 + 0.55 * smoothstep(-0.9, 0.9, q.y) - 0.3 * smoothstep(0.6, 1.0, d), smoothstep(0.42, 0.1, length(q - vec2(-0.25, 0.35)))); }
      #endif
      void main() {
        #ifdef CAR
          float in_ = dot(uGlass.xyz, vIn) + uGlass.w; if (in_ < 0.0 && in_ > -uRoom.z && abs(vIn.x) < uRoom.x && vIn.y < uRoom.y) discard;      // the water stays outside: none behind the windscreen, in the cabin
        #endif
        float d = length(vQ - 0.5) * 2.0, a, lit = 1.0; if (d > 1.0) discard; vec2 own = vec2(vOwn * 7.31, vOwn * 3.17);
        if (vKind > 0.5) a = (1.0 - smoothstep(0.1, 1.0, d)) * smoothstep(0.2, 0.75, texture2D(uFroth, vQ * 0.24 + own + vec2(0.0, -vT * 0.05)).a);
        #ifdef CAR
        else {
          vec3 A = drops(vQ, 9.0, vOwn * 91.0, vT), B = drops(vQ + 0.37, 19.0, vOwn * 47.0, vT); if (B.x > A.x) A = B; float soft = 1.0 - smoothstep(0.3, 1.0, d), veil = texture2D(uFroth, vQ * 0.2 + own).a;
          a = soft * max(A.x * (0.42 + 0.5 * A.z), 0.5 * veil * soft * (1.0 - vT)); lit = mix(1.0, A.y + 0.75 * A.z, A.x);
        }
        #else
        else { float drop = max(texture2D(uFroth, vQ * 0.34 + own).b, 0.8 * texture2D(uFroth, vQ * 0.17 + own.yx).b), soft = 1.0 - smoothstep(0.35, 1.0, d); a = soft * smoothstep(0.12 + 0.4 * vT, 0.6 + 0.4 * vT, drop) + 0.2 * soft * soft * (1.0 - vT); }
        #endif
        a *= vA; if (a < 0.004) discard; gl_FragColor = vec4(vec3(0.80, 0.86, 0.885) * uTone * uSky * lit, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
/** list: [x, y, z, its speed x, y, z, how long it lives, kind, when, own number] each */
export function sprayOf(list, mat) {
  const n = list.length, g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1), pos = new Float32Array(n * 3), born = new Float32Array(n * 4), fling = new Float32Array(n * 3), box = new THREE.Box3(), pt = new THREE.Vector3();
  g.setIndex(q.index); g.setAttribute("uv", q.attributes.uv); list.forEach(([x, y, z, a, b, c, life, kind, when, own], i) => { pos.set([x, y, z], i * 3); fling.set([a, b, c], i * 3); born.set([when, own, life, kind], i * 4); box.expandByPoint(pt.set(x, y, z)); });
  g.setAttribute("position", new THREE.InstancedBufferAttribute(pos, 3)); g.setAttribute("born", new THREE.InstancedBufferAttribute(born, 4)); g.setAttribute("fling", new THREE.InstancedBufferAttribute(fling, 3)); g.instanceCount = n; g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingSphere.radius += 10;
  const m = new THREE.Mesh(g, mat); m.renderOrder = 10; return m;
}
/** The water the tyres throw out of a ford: fans of drops to both sides. add(x, y, z, a, b, c, life, kind) */
export function carSplash(N = 420, lasts = 2.2) {
  const list = Array.from({ length: N }, () => [0, 0, 0, 0, 0, 0, 1, 0, -99, 0]), m = sprayOf(list, sprayMaterial(true)), at = (n) => m.geometry.attributes[n], u = m.material.uniforms; for (const n of ["position", "born", "fling"]) at(n).setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.visible = false; let next = 0, last = -9, now = 0;
  m.add = (x, y, z, a, b, c, life, kind = 0, age = 0) => {      // age: how long ago (s) it was thrown up
    at("position").setXYZ(next, x, y, z); at("fling").setXYZ(next, a, b, c); at("born").setXYZW(next, now - age, Math.random(), life, kind); next = (next + 1) % N; last = now; for (const n of ["position", "born", "fling"]) at(n).needsUpdate = true; };
  /** glass: the windscreen of the car being driven (see makeScreen), or null. */
  m.cabin = (glass) => { const p = glass?.userData.plane; if (!p) { u.uRoom.value.set(0, 0, 0); return; } glass.updateWorldMatrix(true, false); u.uCar.value.copy(glass.matrixWorld).invert(); u.uGlass.value.copy(p.at); u.uRoom.value.copy(p.room); };
  m.tick = (dt, sky) => { now += dt; u.uTime.value = now; u.uSky.value = sky; m.visible = now - last < lasts; }; return m;
}
const atOnce = (steps) => { let r; do r = steps.next(); while (!r.done); return r.value; }, net = (...all) => atOnce(netSteps(...all));
/** A net of points, `rows` by `cols`, as a surface. at(k, j) gives [x, y, z]; more: { name: [size, (k, j) => values] } */
function* netSteps(rows, cols, at, more, flip) {
  const pos = [], idx = [], extra = Object.fromEntries(Object.keys(more).map((n) => [n, []])), W = cols + 1;
  for (let k = 0; k <= rows; k++) for (let j = 0; j <= cols; j++) { if (j % 24 === 23) yield; pos.push(...at(k, j)); for (const n in more) extra[n].push(...more[n][1](k, j)); }
  for (let k = 0; k < rows; k++) for (let j = 0; j < cols; j++) { const a = k * W + j; if (flip) idx.push(a, a + 1, a + W, a + 1, a + W + 1, a + W); else idx.push(a, a + W, a + 1, a + 1, a + W, a + W + 1); }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); for (const n in more) g.setAttribute(n, new THREE.Float32BufferAttribute(extra[n], more[n][0])); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
}
let lump_ = null;
/** One rough block of stone, for the shader of the rock faces (it wants a place in the picture and a colour). */
function boulder() {
  if (lump_) return lump_; const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position, v = new THREE.Vector3(), uv = [], col = [], own = new Map(), r = dice(77);
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map((q) => q.toFixed(3)).join(); if (!own.has(k)) own.set(k, 0.84 + 0.2 * r()); const cut = Math.min(1, 0.72 / Math.max(Math.abs(v.x * 0.8 + v.y * 0.6), Math.abs(v.y * 0.8 - v.z * 0.6), Math.abs(v.z * 0.9 + v.x * 0.43), 0.01)); v.multiplyScalar(own.get(k) * (0.35 + 0.65 * cut) * 1.1); p.setXYZ(i, v.x, v.y, v.z); uv.push((v.x + v.z * 0.6) * 0.35, (v.y + v.z * 0.5) * 0.35); col.push(1, 1, 1); }
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.computeVertexNormals(); return (lump_ = g);
}
/** Turns a surface over if its middle looks away from the point given. */
function facing(g, x, y, z) {
  const p = g.attributes.position, n = g.attributes.normal; let s = 0; for (let i = 0; i < p.count; i += 7) s += n.getX(i) * (x - p.getX(i)) + n.getY(i) * (y - p.getY(i)) + n.getZ(i) * (z - p.getZ(i));
  if (s < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i + 1]; q[i + 1] = q[i + 2]; q[i + 2] = t; } g.computeVertexNormals(); } return g;
}
/* The rock face of a waterfall comes down in STEPS: a drop, a sloping shelf, the next drop. How far from the road (m) it stands at s metres along and t of the way down. */
const STEPS = 4, stairs = (t) => { const q = Math.min(STEPS - 1e-4, Math.max(0, t) * STEPS), i = Math.floor(q); return (i + 0.18 * (q - i) + 0.82 * smooth(0.62, 0.98, q - i)) / STEPS; };
const faceD = (F, s, t) => { const w = F.noise, run = F.run || 9, own = t + 0.13 * (w(s / 15, 3) - 0.5) * (t < 1 ? 1 : 0); return F.d + run * (1 - (t >= 1 ? 1 : stairs(own))) + 7 * smooth(50, 70, Math.abs(s)) + 4.6 * (w(s / 21 + 5, 1) - 0.5) + 2.6 * (w(s / 6.5, t * 5) - 0.5) + 1.1 * (w(s / 2.4, t * 13) - 0.5); };
/** The height of the top edge s metres along: highest in the middle, where the stream comes out of the mountain. */
const edgeOf = (F, s, f) => f + Math.max(3, F.top - f) * (1 - (F.fan ? 0.82 * smooth(26, FALL_W / 2 + 20, Math.abs(s)) : 0.8 * smooth(FALL_W / 2 - 2, FALL_W / 2 + 20, Math.abs(s)))) + 2.2 * (F.noise(s / 9, 40) - 0.5) * smooth(F.fan ? 30 : FALL_W / 2 - 8, FALL_W / 2 + 4, Math.abs(s));
/** About how high the rock stands s metres along and d metres off the road's middle. */
export const slopeOf = (F, s, d) => { const f = F.foot(s), t = 1 - (d - F.d - 2) / (F.run || 9); return mix(edgeOf(F, s, f), f, Math.min(1, Math.max(0, t))) + Math.max(0, d - F.d - (F.run || 9) - F.back) * 1.2; };
/** F: { d how far off the road's middle its foot is, at(s, d) → [x, z], foot(s) the ground at its foot, top its height above the sea, noise, seed, tint, snow } → the rock, the water before it, and the spray. */
export function* buildFall(F, mats, rockMat) {
  { const low = new Map(), foot = F.foot; F = { ...F, foot: (s) => { let y = low.get(s); if (y === undefined) low.set(s, y = foot(s)); return y; } }; }      // the ground at its foot is asked for hundreds of times at the same few places: found out once each
  const group = new THREE.Group(), w = F.noise, half = FALL_W / 2, ROWS = 46, BACK = 5, COLS = 70, REACH = half + 20, mid = F.at(0, 0), midY = F.foot(0) + 4;
  const topAt = (s) => edgeOf(F, s, F.foot(s)), spread = (t) => 0.66 + 0.34 * Math.pow(t, 0.75);      // it spreads as it comes down: broadest where it lands
  const face = (s, t, off = 0) => { const [x, z] = F.at(s, faceD(F, s, t) - off), f = F.foot(s); return [x, mix(topAt(s), f, t), z]; };
  const back = (s, u, lift = 0) => { const [x, z] = F.at(s, faceD(F, s, 0) + u * F.back); return [x, topAt(s) + lift + u * 1.5, z]; };      // the level ground behind the edge, running back into the hill
  const col = new THREE.Color(), rowAt = (k) => (k - BACK) / (ROWS - BACK) * 1.12;
  const rock = yield* netSteps(ROWS, COLS, (k, j) => { const s = -REACH + 2 * REACH * j / COLS; if (k < BACK) { const p = back(s, 1 - k / BACK); p[1] -= 0.25; return p; } const t = rowAt(k); return face(s, t); }, {
    uv: [2, (k, j) => [(-REACH + 2 * REACH * j / COLS) / 9, k < BACK ? -k : rowAt(k) * (F.top - F.foot(0)) / 9]],
    color: [3, (k, j) => { const s = -REACH + 2 * REACH * j / COLS, t = rowAt(k), wide_ = half * spread(Math.min(1, Math.max(0, t))), wet = 1 - smooth(wide_ - 3, wide_ + 5, Math.abs(s)), n = w(s / 5, k * 0.8 + 60), g = (0.62 + 0.6 * n) * mix(1.15, 0.5, wet); col.setRGB(g * F.tint[0], g * F.tint[1] * (1 + 0.1 * (1 - wet)), g * F.tint[2]); if (wet < 0.7 && t < 0.06) F.snow > 0.3 ? col.setRGB(2.2, 2.3, 2.5) : F.tint[2] < 0.86 * F.tint[0] ? 0 : col.lerp(new THREE.Color(0.3, 0.52, 0.16), 0.75 * (1 - wet)); return [col.r, col.g, col.b]; }] });
  const stone = new THREE.Mesh(facing(rock, mid[0], midY, mid[1]), rockMat); stone.castShadow = stone.receiveShadow = true; group.add(stone);
  const rib = (s, t) => smooth(0.33, 0.5, w(s / 8.5 + F.seed % 50, t * 3.2 + 5) + 0.35 * smooth(0.14, 0, t) + 0.3 * smooth(0.86, 1, t));      // where the bare rock stands through it
  // the water, in two sheets: the body of it on the rock, and lumps thrown clear in front; it spreads as it comes down
  for (const layer of [0, 1]) {
    const R = 50, LIP = 5, C = 64, tOf = (k) => (k < LIP ? 0 : (k - LIP) / (R - LIP));
    const sOf = (k, j) => (j / C * 2 - 1) * (half + 1) * spread(tOf(k)), H = F.top - F.foot(0), downTo = [0]; for (let k = 1; k <= R; k++) { const at = (n) => (n < LIP ? back(0, (1 - n / LIP) * 0.95) : face(0, tOf(n))), a = at(k - 1), b = at(k); downTo.push(downTo[k - 1] + Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])); }
    const g = yield* netSteps(R, C, (k, j) => { const s = sOf(k, j), t = tOf(k); if (k < LIP) return back(s, (1 - k / LIP) * 0.95, 0.3 + 0.15 * layer); const p = face(s, t, 0.45 + layer * (0.5 + 0.9 * t)); if (!t) p[1] += 0.3 + 0.15 * layer; return p; }, {
      uv: [2, (k, j) => [(j / C * 2 - 1) * half * 0.8, downTo[k]]],
      fallen: [4, (k, j) => { const t = tOf(k), v0 = 2.2; return [k < LIP ? (k - LIP) * 0.5 : (Math.sqrt(v0 * v0 + 2 * G * 0.8 * H * t) - v0) / (G * 0.8), Math.min(1, (1 - Math.abs(j / C * 2 - 1)) * 7) * (k ? 1 : 0) * (layer && k < LIP ? 0 : 1) * (k < LIP ? 1 : rib(sOf(k, j), t)), layer, t]; }] });
    const m = new THREE.Mesh(facing(g, mid[0], midY, mid[1]), mats.fall); m.renderOrder = 7 + layer; m.receiveShadow = !layer; group.add(m);
  }
  // boulders standing in the water and beside it: it breaks white round them
  { const r = dice(F.seed + 9), N = 170, b = boulder(), im = new THREE.InstancedMesh(b, rockMat, N), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    for (let i = 0; i < N; i++) { if (i % 8 === 7) yield; let t, s, n = 0; do { t = 0.1 + 0.88 * Math.pow(r(), 0.7); s = (r() * 2 - 1) * (half * spread(t) + 5); } while (rib(s, t) > 0.55 && r() < 0.97 && n++ < 30); const k = 0.4 + 1.5 * r() * r() + (r() < 0.06 ? 1.1 : 0), p = face(s, t, k * 0.42 + 0.25); im.setMatrixAt(i, m.compose(new THREE.Vector3(...p), q.setFromEuler(e.set(r() * 6, r() * 6, r() * 6)), new THREE.Vector3(k * (0.9 + 0.5 * r()), k * (0.7 + 0.3 * r()), k))); const g = 0.42 + 0.4 * r(); im.setColorAt(i, c.setRGB(g * F.tint[0], g * F.tint[1], g * F.tint[2])); }
    im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); }
  // drops thrown up at its foot and off every shelf, strands falling clear of the rock, and mist drifting off
  const r = dice(F.seed), list = [], dirAt = (s, t, p) => { const o = F.at(s, faceD(F, s, t) - 6), l = Math.hypot(o[0] - p[0], o[1] - p[2]) || 1; return [(o[0] - p[0]) / l, (o[1] - p[2]) / l]; }, tall = F.top - F.foot(0);
  for (let i = 0; i < 640; i++) {
    if (i % 32 === 31) yield;
    const shelf = r() < 0.5 ? [0.25, 0.5, 0.75][Math.floor(r() * 3)] : 1, s = (r() * 2 - 1) * (half - 2) * spread(shelf); if (rib(s, Math.min(0.98, shelf)) < 0.35) continue;
    const p = face(s, shelf, 0.9), [ox, oz] = dirAt(s, shelf, p), out = 0.8 + r() * (shelf < 1 ? 2.4 : 3.8), k = r() * r(); list.push([p[0], p[1] + 0.1, p[2], ox * out + (r() - 0.5) * 2.4, 1.2 + 5.2 * k, oz * out + (r() - 0.5) * 2.4, 0.55 + 0.7 * k + 0.3 * r(), 0, r(), r()]);
  }
  for (let i = 0; i < 420; i++) {
    if (i % 32 === 31) yield;
    const from = [0.02, 0.27, 0.52, 0.76][Math.floor(r() * 4)], s = (r() * 2 - 1) * (half - 2) * spread(from); if (rib(s, from + 0.05) < 0.4) continue;
    const p = face(s, from, 0.7), [ox, oz] = dirAt(s, from, p), out = 1.4 + r() * 2.2, h = tall / STEPS; list.push([p[0], p[1] + 0.2, p[2], ox * out + (r() - 0.5) * 0.6, -r() * 1.5, oz * out + (r() - 0.5) * 0.6, Math.sqrt(2 * h / 9) * (0.85 + 0.2 * r()), 2, r(), r()]);
  }
  for (let i = 0; i < 64; i++) {
    const shelf = i < 40 ? 1 : [0.5, 0.75][i & 1], s = (r() * 2 - 1) * (half - 3) * spread(shelf), p = face(s, shelf, 2), [ox, oz] = dirAt(s, shelf, p), out = 0.5 + r() * 1.4; list.push([p[0], p[1] + 1 + r() * 2, p[2], ox * out + (r() - 0.5), 0.3 + r() * 0.6, oz * out + (r() - 0.5), 4 + r() * 4, 1, r(), r()]);
  }
  const spray = sprayOf(list, mats.spray); group.add(spray); group.userData.spray = spray;
  return group;
}
export const footOf = (F, s) => faceD(F, s, 1);
/** Water going over an edge, as a surface for the falling-water material. at(k, j) → { p, u, edge, fallen (s), t (0 to 1) }; layer 0 the body of it, 1 the lumps in front */
export function veil(rows, cols, at, layer, from) { return facing(net(rows, cols, (k, j) => at(k, j).p, { uv: [2, (k, j) => [at(k, j).u, at(k, j).t * 4]], fallen: [4, (k, j) => { const q = at(k, j); return [q.fallen, q.edge, layer, q.t]; }] }), ...from); }
/** A sheet of running water over a net of points: at(k, j) → { p: [x, y, z], u, v (metres across and along the flow), foam, edge, deep }. */
export function sheet(rows, cols, at, speed) {
  const all = []; for (let k = 0; k <= rows; k++) for (let j = 0; j <= cols; j++) all.push(at(k, j)); const o = (k, j) => all[k * (cols + 1) + j];
  const g = net(rows, cols, (k, j) => o(k, j).p, { uv: [2, (k, j) => [o(k, j).u, o(k, j).v]], run: [4, (k, j) => { const q = o(k, j); return [q.foam, q.edge, speed, q.deep]; }] }), n = g.attributes.normal; let up = 0; for (let i = 0; i < n.count; i++) up += n.getY(i);
  if (up < 0) { const q = g.index.array; for (let i = 0; i < q.length; i += 3) { const t = q[i + 1]; q[i + 1] = q[i + 2]; q[i + 2] = t; } g.computeVertexNormals(); } return g;
}

/* ---------------------------------------------------------------- the bed of loose stones */
const PATCH = 8, WIDE = 5.7; let beds = null;
/** One stone, rounded by the water; fine: with more corners. */
function pebble(fine, seed) {
  const g = new THREE.IcosahedronGeometry(1, fine ? 1 : 0), p = g.attributes.position, key = new Map(), r = dice(seed), v = new THREE.Vector3(), n = [];
  for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const k = v.toArray().map((q) => q.toFixed(2)).join(); if (!key.has(k)) key.set(k, 0.78 + 0.36 * r()); v.multiplyScalar(key.get(k)); p.setXYZ(i, v.x, v.y * 0.72, v.z); }
  g.computeVertexNormals(); const f = g.attributes.normal; for (let i = 0; i < p.count; i++) { v.set(p.getX(i), p.getY(i) * 1.6, p.getZ(i)).normalize().multiplyScalar(0.55); v.x += f.getX(i) * 0.45; v.y += f.getY(i) * 0.45; v.z += f.getZ(i) * 0.45; v.normalize(); n.push(v.x, v.y, v.z); }
  g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.deleteAttribute("uv"); return g;
}
/** The stones of one stretch of 8 m, made once and laid again and again, turned about so no two neighbours are alike. */
function stoneBeds(uniforms) {
  const mat = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.88 }); beds = { mat, kinds: [] };
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, uniforms);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute vec4 lie, look; varying vec3 vTone, vStone; varying float vAlong;")
      .replace("#include <beginnormal_vertex>", "#include <beginnormal_vertex>\n{ float c = cos(look.x), s = sin(look.x); objectNormal.y /= look.y; objectNormal = normalize(vec3(objectNormal.x * c + objectNormal.z * s, objectNormal.y, objectNormal.z * c - objectNormal.x * s)); }")
      .replace("#include <begin_vertex>", "float c_ = cos(look.x), s_ = sin(look.x); vec3 q_ = position * lie.w; q_.y *= look.y; vec3 transformed = vec3(q_.x * c_ + q_.z * s_, q_.y, q_.z * c_ - q_.x * s_) + lie.xyz; vStone = position * lie.w * 3.0 + look.z * 7.0; vTone = mix(mix(vec3(0.20, 0.195, 0.185), vec3(0.33, 0.29, 0.235), look.w), vec3(0.42, 0.41, 0.39), step(0.86, look.z)) * (0.6 + 0.8 * fract(look.z * 9.7)) * (0.55 + 0.45 * smoothstep(-0.6, 0.5, position.y)); vAlong = (modelMatrix * vec4(transformed, 1.0)).z;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vTone, vStone; varying float vAlong; uniform vec2 uFord; uniform sampler2D uBed; float soak_;")
      .replace("#include <map_fragment>", "vec3 grain = texture2D(uBed, vStone.xz * 0.35 + vStone.y * 0.21).rgb; soak_ = 1.0 - smoothstep(50.0, 62.0, min(abs(vAlong - uFord.x), abs(vAlong - uFord.y))); diffuseColor.rgb = vTone * (0.55 + 1.1 * dot(grain, vec3(0.45))) * (1.0 - 0.5 * soak_);")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(0.9, 0.22, soak_);");
  };
  for (let kind = 0; kind < 2; kind++) {
    const r = dice(97 + kind * 31), make = (n, fine, size) => {
      const lie = new Float32Array(n * 4), look = new Float32Array(n * 4), sizes = Array.from({ length: n }, size).sort((a, b) => b - a);
      sizes.forEach((k, i) => { const flat = 0.6 + r() * 0.4; lie.set([(r() * 2 - 1) * WIDE, 0.034 + k * flat * (0.12 + 0.3 * r()), (r() - 0.5) * PATCH, k], i * 4); look.set([r() * TAU, flat, r(), r()], i * 4); });
      const of = (count) => { const s = pebble(fine, 5 + kind), g = new THREE.InstancedBufferGeometry(); g.setAttribute("position", s.attributes.position); g.setAttribute("normal", s.attributes.normal); g.setAttribute("lie", L); g.setAttribute("look", K); g.instanceCount = count; g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 14); return g; }, L = new THREE.InstancedBufferAttribute(lie, 4), K = new THREE.InstancedBufferAttribute(look, 4); return of;
    };
    const big = make(230, true, () => 0.13 + 0.17 * r() * r()), small = make(2300, false, () => 0.035 + 0.085 * r()); beds.kinds.push({ big: big(230), small: small(2300), few: small(520) });
  }
}
/** Lays the stones for the road from z0 to z1 (rough(z) > 0). at(z, a): the point a metres right of the road's middle. */
export function layStones(group, stops, rough, at, height, uniforms) {
  if (!beds) stoneBeds(uniforms); const list = [];
  for (let i = 0; i + 1 < stops.length; i++) {
    const za = stops[i], zb = stops[i + 1], z = (za + zb) / 2; if (rough(z) < 0.3) continue; const k = Math.round(-z), turn = (k * 7 + 3) % 5 < 2 ? -1 : 1, a = at(za, 0), b = at(zb, 0), right = at(z, 1), mid = at(z, 0), ya = height(za), yb = height(zb), m = new THREE.Matrix4(), l = PATCH;
    m.set((right[0] - mid[0]) * turn, 0, (a[0] - b[0]) / l * turn, (a[0] + b[0]) / 2, 0, 1, (ya - yb) / l * turn, (ya + yb) / 2 * 0.5 + height(z) * 0.5, (right[1] - mid[1]) * turn, 0, (a[1] - b[1]) / l * turn, (a[1] + b[1]) / 2, 0, 0, 0, 1);
    const kind = beds.kinds[(k * 5 + (k >> 2)) & 1], put = (g) => { const o = new THREE.Mesh(g, beds.mat); o.matrixAutoUpdate = false; o.matrix.copy(m); o.userData.keep = true; o.receiveShadow = true; o.renderOrder = 4; o.visible = false; group.add(o); return o; };
    list.push({ x: mid[0], z: mid[1], big: put(kind.big), small: put(kind.small), few: put(kind.few) });
  }
  group.userData.stones = list;
}
/** Only the stones near enough to be told apart are drawn, and all the small ones only close by. */
export function showStones(group, x, z) { for (const s of group.userData.stones || []) { const d = Math.hypot(x - s.x, z - s.z); s.big.visible = d < 95; s.small.visible = d < 34; s.few.visible = d < 125 && d >= 34; } }
/** How far a tyre is lifted by the loose stones under it (m): lumps as long as a car, and single stones. */
const lump = (x, z) => { const i = Math.floor(x), j = Math.floor(z), f = x - i, g = z - j, h = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); }, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g); return mix(mix(h(i, j), h(i + 1, j), u), mix(h(i, j + 1), h(i + 1, j + 1), u), v) - 0.5; };
export const stoneUnder = (x, z) => 0.075 * lump(x / 1.7, z / 2.3) + 0.06 * lump(x / 0.45 + 9, z / 0.5) + 0.05 * lump(x / 5 + 3, z / 7);
/** How the stones roll away under the tyres and pull the car aside: slow, never the same twice, 0 on the whole (-1 to 1). */
export const wander = (along) => 1.3 * (lump(along / 17, 2.5) * 1.1 + lump(along / 7, 7.5) * 0.7);
