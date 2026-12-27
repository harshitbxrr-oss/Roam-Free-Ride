// Paint finishes chosen in the Garage: metallic, glossy and carbon fibre. They are drawn by the paint itself, measured on the
// car in metres, so they look the same size on every model whether or not it has a picture on its bodywork.
export const FINISHES = [["", "Factory"], ["metallic", "Metallic"], ["gloss", "Glossy"], ["fibre", "Fibre"]];
export const isFinish = (f) => FINISHES.some((x) => x[0] === f);
/** Fibre with no colour chosen: bare carbon. */
export const BARE_FIBRE = "#3a3d42";

const LOOK = {
  metallic: { rough: 0.3, metal: 0.86, coat: 1, coatRough: 0.03, env: 1.35 },
  gloss: { rough: 0.16, metal: 0, coat: 1, coatRough: 0, env: 1.3 },
  fibre: { rough: 0.34, metal: 0.55, coat: 1, coatRough: 0.015, env: 1.25 },
};

const VARY = "varying vec3 vFinP; varying vec3 vFinN;";
const HEAD = `${VARY}
  uniform mat3 normalMatrix;
  vec3 finHash(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
  // the two directions in which the cloth lies on this part of the body
  void finAxes(out vec2 q, out vec3 a, out vec3 b) {
    vec3 n = abs(vFinN);
    if (n.y >= n.x && n.y >= n.z) { q = vFinP.xz; a = vec3(1, 0, 0); b = vec3(0, 0, 1); }
    else if (n.x >= n.z) { q = vFinP.zy; a = vec3(0, 0, 1); b = vec3(0, 1, 0); }
    else { q = vFinP.xy; a = vec3(1, 0, 0); b = vec3(0, 1, 0); }
  }
  // 2 x 2 twill: x the shade of the thread on top, y and z how it is rounded, w how clearly it can be seen from here
  vec4 finWeave(vec2 q) {
    vec2 p = q / 0.0095, w = fwidth(p), c = floor(p), f = fract(p) - 0.5;
    float up = step(mod(c.x + c.y, 4.0), 1.5), see = 1.0 - smoothstep(0.35, 1.1, max(w.x, w.y));
    float gap = up > 0.5 ? f.x : f.y, run = up > 0.5 ? f.y : f.x;
    float shade = mix(0.34, 1.0, up) * (1.0 - 0.62 * pow(abs(gap) * 2.0, 5.0)) * (1.0 - 0.22 * run * run * 4.0);
    return vec4(mix(0.6, shade, see), up > 0.5 ? f.x : 0.0, up > 0.5 ? 0.0 : f.y, see);
  }
  float finMask = 1.0;
`;
const COLOUR = { metallic: "", gloss: "", fibre: `
  vec2 finQ; vec3 finA, finB; finAxes(finQ, finA, finB); vec4 finW = finWeave(finQ);
  diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * finW.x * 1.15 + 0.002, finMask);` };
const NORMAL = {
  metallic: `{
    // flakes: each a pixel or two wide wherever you stand, tilted its own way
    float w = max(length(fwidth(vFinP)), 1e-5), s = 0.0006 * exp2(ceil(log2(max(1.0, w * 1.1 / 0.0006))));
    vec3 h = finHash(floor(vFinP / s) + 61.0) - 0.5;
    normal = normalize(normal + h * 0.04 * finMask * (1.0 - smoothstep(0.0012, 0.006, w)));
  }`,
  gloss: "",
  fibre: "normal = normalize(normal + (normalMatrix * (finA * finW.y + finB * finW.z)) * 0.75 * finW.w * finMask);",
};
const num = (v) => v.toFixed(3);

/** Adds a finish to a material's own drawing. `whole`: the material is nothing but paint, so its own numbers say how rough and
    metallic it is (dust can dull them); otherwise its repainting lowers finMask wherever there is no paint. */
export function finishShader(sh, kind, whole) {
  const L = LOOK[kind];
  sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + VARY)
    .replace("#include <begin_vertex>", `#include <begin_vertex>
      { vec3 s = vec3(length(modelMatrix[0].xyz), length(modelMatrix[1].xyz), length(modelMatrix[2].xyz)); vFinP = position * s; vFinN = normal / s; }`);
  sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + HEAD)
    .replace("#include <alphamap_fragment>", COLOUR[kind] + "\n#include <alphamap_fragment>")
    .replace("#include <metalnessmap_fragment>", whole ? "#include <metalnessmap_fragment>" : `#include <metalnessmap_fragment>
      roughnessFactor = mix(roughnessFactor, ${num(L.rough)}, finMask); metalnessFactor = mix(metalnessFactor, ${num(L.metal)}, finMask);`)
    .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + NORMAL[kind])
    .replace("#include <lights_physical_fragment>", `#include <lights_physical_fragment>
      material.clearcoat *= finMask;`);
}

/** A copy of a material that can carry a finish (a clear coat needs the fuller kind of material). */
export function finishCopy(THREE, m, kind, whole) {
  const L = LOOK[kind], p = new THREE.MeshPhysicalMaterial();
  if (m.isMeshPhysicalMaterial) p.copy(m); else { THREE.MeshStandardMaterial.prototype.copy.call(p, m); p.defines = { STANDARD: "", PHYSICAL: "" }; }
  p.clearcoat = L.coat; p.clearcoatRoughness = L.coatRough; p.clearcoatMap = p.clearcoatRoughnessMap = p.clearcoatNormalMap = null;
  if (whole) { p.roughness = L.rough; p.metalness = L.metal; p.normalMap = null; }      // (the showroom paint's own flakes go)
  p.envMapIntensity = L.env; p.userData = {};
  return p;
}

/* Tyres are black on every car: yours, the game's own and the traffic. A plain surface becomes black rubber; one with a
   picture on it (tread, lettering) keeps the picture, darkened until the rubber in it is black. Rubber hardly mirrors the
   sky either: that shine is what makes a black tyre look grey in daylight. */
const RUBBER = 0.0035, dimmed = new WeakMap();                // how much light black rubber gives back
const toLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
function mapLevel(tex) {                                     // the middle brightness of a picture, 0 to 1
  if (dimmed.has(tex)) return dimmed.get(tex);
  let level = 0.03;
  try {
    const c = document.createElement("canvas"); c.width = c.height = 32;
    const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(tex.image, 0, 0, 32, 32);
    const d = x.getImageData(0, 0, 32, 32).data, v = [];
    for (let i = 0; i < d.length; i += 4) v.push(toLinear(Math.max(d[i], d[i + 1], d[i + 2]) / 255));
    level = v.sort((a, b) => a - b)[v.length >> 1];
  } catch { /* a packed picture can't be measured: take it as dark grey */ }
  dimmed.set(tex, level);
  return level;
}
export function blackTyres(root, tyre = /tyre|tire|tread|sidewall/i) {
  const rubber = new Map();
  const black = (m) => {
    if (!m?.color || !tyre.test(m.name)) return m;
    if (rubber.has(m)) return rubber.get(m);
    const now = Math.max(m.color.r, m.color.g, m.color.b) * (m.map ? mapLevel(m.map) : 1), b = m.clone();
    if (now > RUBBER) { if (m.map) b.color.multiplyScalar(RUBBER / now); else b.color.setRGB(RUBBER, RUBBER, RUBBER); }
    b.metalness = 0; b.roughness = m.roughnessMap ? 1 : Math.max(b.roughness, 0.9); b.envMapIntensity = 0.3;
    if (b.specularIntensity !== undefined) { b.specularIntensity = Math.min(b.specularIntensity, 0.4); b.specularColor.set(1, 1, 1); }
    if (b.clearcoat) b.clearcoat = 0;
    if (b.sheen) b.sheen = 0;
    rubber.set(m, b);
    return b;
  };
  root.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(black) : black(o.material); });
}
