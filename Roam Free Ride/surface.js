// What the built cars are made of, seen close up: flakes in the paint, woven carbon, grained and pierced leather, carpet, moulded
// plastic, cast metal and turned brake discs. It is worked out in metres on the car itself, so it is equally fine on every model, and
// it fades away before it would be smaller than a dot of the screen. The cars you added yourself are never given any of it.
import * as THREE from "three";

const KIND = { paint: 1, carbon: 2, leather: 3, pierced: 4, cloth: 5, plastic: 6, metal: 7, disc: 8, alloy: 9 };
/* material name -> what it is, how strong it shows */
const IS = [
  [/^(Paint|Body_Color|Roof_|Stripe_|Accent_)/, "paint", 1],
  [/^(Carbon|Engine_Cover|Weave_|Aero_X)/, "carbon", 1],
  [/^(Seat_Insert|Interior 3)/, "pierced", 1],
  [/^(Seat|Trim$|Interior|Panel Sides)/, "leather", 1],
  [/^Skin$/, "leather", 0.7],
  [/^(Carpet|Boot_Carpet|Floormat|Headliner)/, "cloth", 1],
  [/^(Plastic|Dark$|Mirror_Case|Under|Arch|Grille_Frame|Speaker|Screen_Edge|Door_seal|Panel_lining|Wiper)/, "plastic", 1],
  [/^(Steel|Cast|Exhaust|Engine_Block|Engine_Alu|Alu$|Mechanical|Hardware|Disc_Hat|Pedal)/, "metal", 1],
  [/^Disc$/, "disc", 1],
  [/^Alloy_(New|Lip|Black)/, "alloy", 1],
];

/* ---------- two small tiling pictures, made here ---------- */
const made = {};
function pack(h, S, strength) {                                  // slopes in red and green, height in blue
  const d = new Uint8Array(S * S * 4), at = (x, y) => h[((y + S) % S) * S + (x + S) % S];
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const k = (y * S + x) * 4, a = (at(x - 1, y) - at(x + 1, y)) * strength, b = (at(x, y - 1) - at(x, y + 1)) * strength; d[k] = Math.max(0, Math.min(255, 127.5 + a * 127)); d[k + 1] = Math.max(0, Math.min(255, 127.5 + b * 127)); d[k + 2] = Math.max(0, Math.min(255, at(x, y) * 255)); d[k + 3] = 255; }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
const rnd = (i, j, o) => { const x = Math.sin(i * 127.1 + j * 311.7 + o * 74.7) * 43758.5453; return x - Math.floor(x); };
function hide() {                                                // leather: little pads of all shapes with creases between them
  const S = 256, C = 20, h = new Float32Array(S * S), px = [], py = [];
  for (let j = 0; j < C; j++) for (let i = 0; i < C; i++) { px.push(i + 0.12 + 0.76 * rnd(i, j, 1)); py.push(j + 0.12 + 0.76 * rnd(i, j, 2)); }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = x / S * C, Y = y / S * C, I = Math.floor(X), J = Math.floor(Y); let a = 9, b = 9;
    for (let v = -1; v < 2; v++) for (let u = -1; u < 2; u++) { const i = I + u, j = J + v, k = ((j + C) % C) * C + (i + C) % C, dx = px[k] - k % C + i - X, dy = py[k] - Math.floor(k / C) + j - Y, d = Math.sqrt(dx * dx + dy * dy); if (d < a) { b = a; a = d; } else if (d < b) b = d; }
    const e = Math.min(1, (b - a) / 0.34); h[y * S + x] = e * e * (3 - 2 * e) * (0.86 + 0.14 * rnd(x, y, 5));
  }
  return pack(h, S, 1.5);
}
function grit() {                                                // even grain at two sizes
  const S = 256, h = new Float32Array(S * S);
  for (const [n, amp, o] of [[64, 0.6, 3], [128, 0.4, 4]]) for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = x / S * n, Y = y / S * n, i = Math.floor(X), j = Math.floor(Y), u = X - i, v = Y - j, q = (a, b) => rnd((i + a) % n, (j + b) % n, o), s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
    h[y * S + x] += amp * ((q(0, 0) * (1 - s) + q(1, 0) * s) * (1 - t) + (q(0, 1) * (1 - s) + q(1, 1) * s) * t);
  }
  return pack(h, S, 1.8);
}
const pictures = () => { made.hide ||= { value: hide() }; made.grit ||= { value: grit() }; return made; };

const VARY = "varying vec3 vSfP; varying vec3 vSfN;";
const HEAD = `${VARY}
  uniform vec4 uSurf; uniform sampler2D uHide, uGrit;
  vec3 sfHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }`;
const BODY = `
  {
    int sfK = int(uSurf.x + 0.5); vec3 sfA, sfB, sfAbs = abs(vSfN), sfDx = dFdx(vSfP), sfDy = dFdy(vSfP); vec2 sfQ, sfX, sfY, sfT = vec2(0.0); float sfW = max(length(sfDx), length(sfDy));
    if (sfAbs.y >= sfAbs.x && sfAbs.y >= sfAbs.z) { sfQ = vSfP.xz; sfX = sfDx.xz; sfY = sfDy.xz; sfA = vec3(1, 0, 0); sfB = vec3(0, 0, 1); }
    else if (sfAbs.x >= sfAbs.z) { sfQ = vSfP.zy; sfX = sfDx.zy; sfY = sfDy.zy; sfA = vec3(0, 0, 1); sfB = vec3(0, 1, 0); }
    else { sfQ = vSfP.xy; sfX = sfDx.xy; sfY = sfDy.xy; sfA = vec3(1, 0, 0); sfB = vec3(0, 1, 0); }
    if (sfK == 1 || sfK == 9) {                                  // flakes, each about a dot wide wherever you stand, tilted its own way; seen along the panel the colour deepens
      float s = 0.0006 * exp2(ceil(log2(max(1.0, sfW * 1.1 / 0.0006)))), near = 1.0 - smoothstep(sfK == 1 ? 0.0012 : 0.004, sfK == 1 ? 0.006 : 0.022, sfW); vec3 h = sfHash(floor(vSfP / s) + 61.0);
      float amount = uSurf.y * near * mix(1.0, sfK == 1 ? 0.10 : 1.0, smoothstep(0.22, 0.6, dot(diffuseColor.rgb, vec3(0.3, 0.55, 0.15))));      // (white and pale paint is plain, not metallic)
      float face = abs(dot(normal, normalize(vViewPosition))); normal = normalize(normal + (h - 0.5) * (sfK == 1 ? 0.03 : 0.022) * amount);
      if (sfK == 1) roughnessFactor = max(roughnessFactor, 0.40);      // the colour itself lies soft under the lacquer; only the lacquer mirrors, and that is smooth
      diffuseColor.rgb *= mix(0.74, 1.05, smoothstep(0.0, 0.75, face)) * (1.0 + (h.x - 0.5) * (sfK == 1 ? 0.10 : 0.07) * amount);
    } else if (sfK == 2) {                                       // 2 x 2 twill
      vec2 p = sfQ / 0.0085, w = (abs(sfX) + abs(sfY)) / 0.0085, c = floor(p), f = fract(p) - 0.5; float up = step(mod(c.x + c.y, 4.0), 1.5), see = 1.0 - smoothstep(0.4, 1.2, max(w.x, w.y)), gap = up > 0.5 ? f.x : f.y, run = up > 0.5 ? f.y : f.x;
      float shade = mix(0.30, 1.0, up) * (1.0 - 0.7 * pow(abs(gap) * 2.0, 5.0)) * (1.0 - 0.9 * run * run) * (0.9 + 0.1 * sin(gap * 62.0));
      diffuseColor.rgb = uSurf.yzw * mix(0.62, shade * 1.25, see); sfT = (up > 0.5 ? vec2(f.x, 0.0) : vec2(0.0, f.y)) * 0.8 * see;
    } else if (sfK == 3 || sfK == 4) {
      vec4 t = textureGrad(uHide, sfQ / 0.050, sfX / 0.050, sfY / 0.050); float see = 1.0 - smoothstep(0.0012, 0.005, sfW);
      sfT = (t.xy * 2.0 - 1.0) * 0.42 * uSurf.y * see; diffuseColor.rgb *= mix(1.0, 0.66 + 0.42 * t.z, uSurf.y * (0.35 + 0.65 * see)); roughnessFactor = clamp(roughnessFactor + (0.55 - t.z) * 0.22 * see, 0.2, 1.0);
      if (sfK == 4) { vec2 p = sfQ / 0.0095; p.x += 0.5 * mod(floor(p.y), 2.0); vec2 f = fract(p) - 0.5; float d = length(f), a = max(sfW / 0.0095, 0.03), hole = 1.0 - smoothstep(0.17 - a, 0.17 + a, d); hole *= 1.0 - smoothstep(0.35, 0.9, sfW / 0.0095); diffuseColor.rgb *= 1.0 - 0.88 * hole; sfT += f / max(d, 0.05) * smoothstep(0.30, 0.18, d) * (1.0 - hole) * 0.35 * see; }
    } else if (sfK == 5) {
      vec4 t = textureGrad(uGrit, sfQ / 0.11, sfX / 0.11, sfY / 0.11), t2 = textureGrad(uGrit, sfQ.yx / 0.037, sfX.yx / 0.037, sfY.yx / 0.037); sfT = (t.xy + t2.xy - 1.0) * 0.5; diffuseColor.rgb *= 0.78 + 0.44 * (t.z * 0.6 + t2.z * 0.4);
    } else if (sfK == 6) {
      vec4 t = textureGrad(uGrit, sfQ / 0.070, sfX / 0.070, sfY / 0.070); sfT = (t.xy * 2.0 - 1.0) * 0.32; roughnessFactor = clamp(roughnessFactor + (t.z - 0.5) * 0.25, 0.15, 1.0);
    } else if (sfK == 7) {
      vec4 t = textureGrad(uGrit, sfQ / 0.085, sfX / 0.085, sfY / 0.085); sfT = (t.xy * 2.0 - 1.0) * 0.30; roughnessFactor = clamp(roughnessFactor + (t.z - 0.5) * 0.35, 0.12, 1.0); diffuseColor.rgb *= 0.84 + 0.32 * t.z;
    } else if (sfK == 8) {                                       // turned on a lathe, and polished by the pads: fine rings round the hub
      float r = length(vSfP.yz); vec2 g = vec2(r / 0.055, 0.37); float gx = length(vec2(dot(vSfP.yz, sfDx.yz), dot(vSfP.yz, sfDy.yz))) / max(r, 0.01) / 0.055; vec4 t = textureGrad(uGrit, g, vec2(gx, 0.0), vec2(0.0));
      float flatFace = smoothstep(0.6, 0.9, sfAbs.x); vec3 out_ = vec3(0.0, vSfP.yz / max(r, 0.01)); normal = normalize(normal + normalize(normalMatrix * out_) * (t.x - 0.5) * 0.55 * flatFace);
      diffuseColor.rgb *= mix(1.0, 0.72 + 0.6 * t.z, flatFace); roughnessFactor = clamp(roughnessFactor + (t.z - 0.5) * 0.3 * flatFace, 0.12, 1.0);
    }
    if (sfT != vec2(0.0)) normal = normalize(normal + normalMatrix * (sfA * sfT.x + sfB * sfT.y));
  }`;
const done = new WeakMap();
/** Gives one material its surface. Its own small pictures go: they were stretched differently on every part. */
function give(m, kind, strong) {
  const p = pictures(), u = { value: new THREE.Vector4(KIND[kind], strong, 0, 0) }; done.set(m, u);
  if (kind === "carbon") { m.map = m.normalMap = null; m.color.set("#ffffff"); m.userData.flat = [0.036, 0.038, 0.043]; u.value.set(KIND.carbon, 0.050, 0.053, 0.060); m.roughness = 0.34; m.metalness = 0.45; }
  else if (kind === "paint" || kind === "alloy") { m.normalMap = null; if (m.clearcoatNormalMap) m.clearcoatNormalMap = null; }
  else m.normalMap = null;                                       // (a colour picture stays: it carries the tint)
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSurf = u; sh.uniforms.uHide = p.hide; sh.uniforms.uGrit = p.grit;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + VARY).replace("#include <begin_vertex>", `#include <begin_vertex>
      { vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vSfP = position * s; vSfN = normal / s; }`);
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + (/uniform mat3 normalMatrix/.test(sh.fragmentShader) ? "" : "uniform mat3 normalMatrix;\n") + HEAD).replace("#include <clearcoat_normal_fragment_maps>", "#include <clearcoat_normal_fragment_maps>\n" + BODY);
  };
  m.customProgramCacheKey = () => "surface";
  m.needsUpdate = true;
}
/** Dresses every material of a built car. Safe to call again after some have been copied: a copy is dressed anew. */
export function dressSurfaces(root) {
  root.traverse((o) => {
    if (!o.isMesh || o.userData.badge) return;
    for (const m of [].concat(o.material)) {
      if (!m?.isMeshStandardMaterial || done.has(m) || m.transparent || m.transmission > 0) continue;
      const is = IS.find(([re]) => re.test(m.name)); if (is) give(m, is[1], is[2]);
    }
  });
}
