/* The wild animals beside the road: our own models (made by tools/make-wild.mjs, unpacked from models/wild/animals.bin).
   All animals of one kind are drawn together, near ones finely and far ones simply, so a hundred of them cost about as much as a few.
   They have no skeleton: each point knows its limb, and the graphics chip swings legs, neck, tail and trunk as it draws. */
import * as THREE from "three";

/* The painted coat, worked out for every dot from where it lies on the animal (p, in metres), so it is sharp however close you come. */
const COAT = {
  tiger: `float w = n2(p.yz * 5.0) * 0.9 + n2(p.yz * 13.0) * 0.3; float s = sin((p.z * 1.0 + abs(p.x) * 0.5) * 38.0 + w * 5.0 + p.y * 4.0); float gap = n2(vec2(p.z * 7.0 + 4.0, p.y * 3.0 + sign(p.x) * 9.0));
    pat = smoothstep(0.42, 0.62, s * 0.62 + gap * 0.62) * smoothstep(0.12, 0.3, p.y); ink = vec3(0.012, 0.009, 0.008);`,
  zebra: `float bend = n2(p.yz * 2.6) * 1.1, leg = smoothstep(0.72, 0.56, p.y), rump = smoothstep(-0.25, -0.75, p.z);
    float a = mix((p.z + p.y * 0.12) * 47.0, (p.z * 0.55 - p.y * 0.6) * 47.0 + 23.6, rump), b = p.y * -78.0 + (p.z > 0.0 ? 79.0 : 55.0), neck = smoothstep(0.62, 1.0, p.z); a = mix(a, (p.z * 0.75 + p.y * 0.62) * 45.0 - 16.0, neck);
    pat = smoothstep(-0.16, 0.16, sin(mix(a + bend * 3.2, b + bend, leg)) + 0.06); ink = vec3(0.012, 0.011, 0.012);`,
  leopard: `vec2 q = vec2(p.z, p.y * 1.05 + abs(p.x) * 0.9) * (p.y < 0.36 || p.z > 0.72 ? 26.0 : 15.5); vec3 c = cell(q); float r = c.x + (n2(q * 2.3) - 0.5) * 0.22, open = step(p.y, 0.36) + step(0.72, p.z);
    float ring = smoothstep(0.47, 0.4, r) * (open > 0.5 ? 1.0 : smoothstep(0.17, 0.25, r) * smoothstep(0.2, 0.34, n2(q * 1.7 + c.yz * 7.0) + 0.02)); pat = ring; ink = vec3(0.02, 0.014, 0.01); if (open < 0.5) tone = mix(tone, tone * vec3(0.78, 0.66, 0.52), smoothstep(0.3, 0.2, r));`,
  giraffe: `vec2 q = vec2(p.z + abs(p.x) * 0.5, p.y + abs(p.x) * 0.3) * mix(5.4, 3.6, smoothstep(1.3, 2.2, p.y) * smoothstep(3.6, 2.7, p.y)); q += (vec2(n2(q * 1.7), n2(q * 1.7 + 5.0)) - 0.5) * 0.55; float e = edge(q);
    pat = smoothstep(0.05, 0.1, e) * smoothstep(0.75, 1.15, p.y) * smoothstep(4.75, 4.5, p.y); ink = mix(vec3(0.26, 0.105, 0.035), vec3(0.16, 0.058, 0.02), smoothstep(0.1, 0.45, e));`,
  gazelle: `float side = smoothstep(0.055, 0.02, abs(p.y - 0.6 - p.z * 0.09 + (n2(p.yz * 14.0) - 0.5) * 0.02)) * smoothstep(0.42, 0.16, abs(p.z)); pat = side * 0.92; ink = vec3(0.05, 0.026, 0.014);`,
  elephant: `float c = edge(p.zy * vec2(9.0, 11.0) + n2(p.yz * 7.0)); tone *= mix(0.72, 1.0, smoothstep(0.0, 0.12, c)) * (0.82 + 0.36 * n2(p.yz * 2.2)); pat = 0.0;`,
  rhino: `float c = edge(p.zy * vec2(12.0, 13.0) + n2(p.yz * 9.0)); tone *= mix(0.74, 1.0, smoothstep(0.0, 0.12, c)) * (0.8 + 0.4 * n2(p.yz * 2.6)); pat = 0.0;`,
};
const NOISE = `
  float h2(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float n2(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
  vec3 cell(vec2 p) { vec2 i = floor(p), b = vec2(0.0); float m = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = i + vec2(x, y), o = 0.2 + 0.6 * vec2(h2(g), h2(g + 17.0)); float d = length(g + o - p); if (d < m) { m = d; b = g; } } return vec3(m, b); }
  float edge(vec2 p) { vec2 i = floor(p); float a = 9.0, b = 9.0; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 g = i + vec2(x, y), o = 0.12 + 0.76 * vec2(h2(g), h2(g + 17.0)); float d = length(g + o - p); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return b - a; }`;

/* gait: x how far through the stride, y how much it moves, z head down to graze, w walk 0 … gallop 1 */
const BEND = `
  attribute vec4 limb; attribute vec4 gait; uniform vec4 uHip, uKnee, uNeck; uniform float uTime; varying vec3 vRest;
  vec2 swing(vec2 yz, vec2 o, float a) { vec2 d = yz - o; float c = cos(a), s = sin(a); return o + vec2(d.x * c + d.y * s, d.y * c - d.x * s); }
  void bend(inout vec3 p, inout vec3 n) {
    float id = mod(limb.x + 0.5, 8.0) - 0.5, w = limb.y, seed = instanceMatrix[3].x * 0.37 + instanceMatrix[3].z * 0.21;
    if (id > 0.5 && id < 4.5) {
      bool front = id < 2.5, left = mod(id + 0.5, 2.0) > 1.0; vec2 hip = front ? uHip.xy : uHip.zw; float knee = front ? uKnee.x : uKnee.y;
      float walk = (front ? 0.25 : 0.0) + (left ? 0.0 : 0.5), run = (front ? 0.52 : 0.0) + (left ? 0.0 : 0.13), ph = gait.x + 6.2832 * mix(walk, run, gait.w);
      float a = sin(ph) * mix(0.34, 0.62, gait.w) * gait.y, lift = max(0.0, cos(ph)) * mix(0.75, 1.35, gait.w) * gait.y, low = smoothstep(knee + uKnee.z, knee - uKnee.z, p.y) * w;
      vec2 k = vec2(knee, hip.y); float turn = -lift * low; p.yz = swing(p.yz, k, turn); n.yz = swing(n.yz, vec2(0.0), turn);
      a = (a + lift * 0.28) * w; p.yz = swing(p.yz, hip, a); n.yz = swing(n.yz, vec2(0.0), a);
    } else if (id > 4.5 && id < 5.5 || id > 6.5) {
      float a = -(gait.z * uNeck.z + sin(gait.x * 2.0) * 0.05 * gait.y + sin(uTime * 0.7 + seed) * 0.03) * w, side = sin(uTime * 0.45 + seed) * 0.35 * (1.0 - gait.y) * (1.0 - gait.z) * w;
      if (id > 6.5) { float t = clamp((uHip.x * 1.1 - p.y) / uHip.x, 0.0, 1.0); p.z += sin(uTime * 1.1 + seed) * 0.28 * t * t; p.x += sin(uTime * 0.8 + seed * 2.0) * 0.25 * t * t; }
      p.yz = swing(p.yz, uNeck.xy, a); n.yz = swing(n.yz, vec2(0.0), a);
      float c = cos(side), s = sin(side), z = p.z - uNeck.y; p.xz = vec2(p.x * c + z * s, z * c - p.x * s + uNeck.y); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s);
    } else if (id > 5.5) { float a = sin(uTime * 2.3 + seed) * 0.3 * w + sin(gait.x) * 0.12 * w; p.x += a * (uNeck.w - p.y); p.z -= gait.w * gait.y * w * (uNeck.w - p.y) * 0.6; }
  }`;
const time = { value: 0 };

function surface(kind, rig, tint) {
  const u = { uTime: time, uHip: { value: new THREE.Vector4(rig.hipF, rig.zF, rig.hipH, rig.zH) }, uKnee: { value: new THREE.Vector4(rig.knF, rig.knH, rig.h * 0.05, 0) }, uNeck: { value: new THREE.Vector4(rig.neckY, rig.neckZ, rig.graze, rig.tailY) }, uTint: { value: new THREE.Vector4(...(tint || [1, 1, 1, 0])) }, uFur: { value: 1 / rig.h }, uCoat: { value: Object.keys(COAT).indexOf(kind) } };
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92, metalness: 0 }), shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + BEND + "\nattribute float coat; varying float vCoat, vEye;")
      .replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize(normal); vec3 bent = position; vRest = position; vCoat = coat; vEye = step(7.5, limb.x); bend(bent, objectNormal);").replace("#include <begin_vertex>", "vec3 transformed = bent;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vRest; varying float vCoat, vEye; uniform vec4 uTint; uniform float uFur; uniform int uCoat; float furry;\n" + NOISE)
      .replace("#include <color_fragment>", `{
        vec3 p = vRest, tone = pow(vColor.rgb, vec3(2.2)), ink = vec3(0.0); float pat = 0.0;
        tone = mix(tone, uTint.rgb * (0.55 + 0.45 * smoothstep(0.0, 0.1, dot(tone, vec3(0.33)))), uTint.a * step(0.004, dot(tone, vec3(0.33))));
        ${Object.values(COAT).map((coat, i) => `if (uCoat == ${i}) { ${coat} }`).join("\n        ")}      // all the patterns in one program: one is made at the start instead of one for each kind
        float close = 1.0 - smoothstep(0.004, 0.02, fwidth(p.z) + fwidth(p.y)), lie = p.y * 1.4 + p.z + n2(p.yz * 9.0) * 0.12;                    // hairs lie back and down
        furry = (n2(vec2(lie * 36.0, (p.y - p.z * 0.6 + p.x) * 210.0)) - 0.5) * close + (n2(p.yz * 6.0 * uFur + p.x * 5.0) - 0.5) * 0.5;
        tone = mix(tone, ink, pat * vCoat) * (1.0 + furry * mix(0.55, 0.2, vEye));
        diffuseColor.rgb = tone; }`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, vEye);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n{ vec2 g = vec2(dFdx(furry), dFdy(furry)); normal = normalize(normal - vec3(g, 0.0) * 0.5 * (1.0 - vEye)); }");
  };
  mat.customProgramCacheKey = () => "wild";
  shade.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + BEND).replace("#include <begin_vertex>", "vec3 transformed = position, turned = vec3(0.0, 1.0, 0.0); vRest = position; bend(transformed, turned);"); };
  shade.customProgramCacheKey = () => "wildshade";
  return { mat, shade };
}

/* near / spread: how close to the barrier and how far from it they live (m). pack: how far they keep from one another. */
export const WILD = {
  wolf: { name: "Wolf", height: 0.8, near: 2, spread: 14, pack: 3 }, bear: { name: "Brown bear", height: 1.2, near: 4, spread: 15, pack: 6 }, polar: { of: "bear", tint: [0.86, 0.82, 0.72, 0.94], name: "Polar bear", height: 1.2, near: 4, spread: 15, pack: 6 },
  boar: { name: "Wild boar", height: 0.86, near: 2, spread: 12, pack: 2.5 }, bison: { name: "Bison", height: 1.7, near: 5, spread: 18, pack: 5 }, stag: { name: "Red stag", height: 1.6, near: 3, spread: 16, pack: 4 }, moose: { name: "Moose", height: 2, near: 5, spread: 18, pack: 7 },
  ibex: { name: "Ibex", height: 1, near: 2, spread: 14, pack: 3 }, lion: { name: "Lion", height: 1.15, near: 3, spread: 14, pack: 4 }, tiger: { name: "Tiger", height: 1.05, near: 3, spread: 14, pack: 6 }, leopard: { name: "Leopard", height: 0.8, near: 2, spread: 12, pack: 5 },
  zebra: { name: "Zebra", height: 1.5, near: 3, spread: 16, pack: 3.5 }, giraffe: { name: "Giraffe", height: 3.4, near: 6, spread: 20, pack: 7 }, elephant: { name: "Elephant", height: 3, near: 8, spread: 20, pack: 8 }, rhino: { name: "Rhinoceros", height: 1.7, near: 6, spread: 18, pack: 7 },
  gazelle: { name: "Gazelle", height: 0.95, near: 2, spread: 14, pack: 2.5 }, camel: { name: "Camel", height: 2, near: 5, spread: 17, pack: 4.5 },
  cow: { name: "Cow", height: 1.4, near: 3, spread: 12, pack: 3, tame: 1 }, ox: { of: "cow", tint: [0.33, 0.17, 0.09, 0.9], name: "Brown cow", height: 1.4, near: 3, spread: 12, pack: 3, tame: 1 }, buffalo: { name: "Water buffalo", height: 1.4, near: 3, spread: 12, pack: 3, tame: 1 }, yak: { name: "Yak", height: 1.5, near: 3, spread: 14, pack: 4, tame: 1 },
  goat: { name: "Goat", height: 0.8, near: 2, spread: 10, pack: 2, tame: 1 }, kid: { of: "goat", tint: [0.09, 0.055, 0.04, 0.9], name: "Black goat", height: 0.8, near: 2, spread: 10, pack: 2, tame: 1 }, horse: { name: "Horse", height: 1.6, near: 3, spread: 14, pack: 4, tame: 1 },
  gaur: { of: "bison", tint: [0.05, 0.035, 0.028, 0.75], name: "Gaur", height: 1.7, near: 5, spread: 18, pack: 5 }, snowleopard: { of: "leopard", tint: [0.62, 0.6, 0.56, 0.85], name: "Snow leopard", height: 0.8, near: 2, spread: 12, pack: 5 },
};
WILD.camel.tame = 1;
/** Hunters and the giants: never within sight of a house or of people. Every other wild animal only keeps a little away from them. */
for (const k of ["wolf", "bear", "polar", "lion", "tiger", "leopard", "snowleopard", "elephant", "rhino"]) WILD[k].fierce = 1;
/** Who lives where: only animals that really belong in such a country. */
export const HOMES = {
  "Pine Forest": ["bear", "wolf", "moose", "stag", "boar"],
  "Lakeside": ["moose", "stag", "boar", "bear"],
  "Hill Village": ["cow", "goat", "horse", "ox", "kid", "stag"],
  "Coast Road": ["goat", "cow", "kid", "horse", "boar"],
  "Desert Canyon": ["camel", "gazelle", "goat", "ibex", "wolf"],
  "Snowy Pass": ["polar", "wolf", "moose", "ibex", "bison"],
  "Autumn Woods": ["stag", "bear", "boar", "wolf", "bison"],
  "Highland Moor": ["stag", "cow", "goat", "horse", "ox"],
  "Savanna": ["elephant", "giraffe", "zebra", "lion", "rhino", "gazelle", "leopard"],
  "Island Causeway": ["buffalo", "cow", "boar", "goat", "stag"],
};
/** The same for the foxes, and for the deer and the cat among your own animals. */
export const HOMES_OF = {
  fox: ["Pine Forest", "Lakeside", "Hill Village", "Coast Road", "Desert Canyon", "Snowy Pass", "Autumn Woods", "Highland Moor"],
  deer: ["Pine Forest", "Lakeside", "Hill Village", "Autumn Woods", "Highland Moor", "Coast Road"],
  cat: ["Hill Village"],
};

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, "YXZ"), V = new THREE.Vector3(), ONE = new THREE.Vector3();
export class Wild {
  constructor(scene) { this.scene = scene; this.kinds = {}; this.room = 40; }
  static async load(scene, bytes) {
    const raw = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate"))).arrayBuffer(), len = new DataView(raw).getUint32(4, true), specs = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, len))), from = 8 + len + (4 - len % 4) % 4;
    const w = new Wild(scene), by = Object.fromEntries(specs.map((s) => [s.name, s]));
    for (const [id, k] of Object.entries(WILD)) { const s = by[k.of || id]; if (s) { w.make(id, k, s, raw, from); await new Promise((go) => setTimeout(go, 12)); } }
    return w;
  }
  make(id, k, s, raw, from) {
    const own = k.of ? this.kinds[k.of] : null, { mat, shade } = surface(k.of || id, s.rig, k.tint);
    const lods = s.lod.map((l, i) => {
      const g = new THREE.BufferGeometry(), A = (n, T, at, norm) => g.setAttribute(n, new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new T(raw, from + at, l.n * 4), 4), n === "limb" ? 4 : 3, 0, norm));
      if (own) for (const n of ["position", "normal", "color", "coat", "limb"]) g.setAttribute(n, own.lods[i].geometry.attributes[n]);
      else {
        const p = new Int16Array(raw, from + l.p, l.n * 4), real = new Float32Array(l.n * 3); for (let v = 0; v < l.n; v++) for (let a = 0; a < 3; a++) real[v * 3 + a] = p[v * 4 + a] * l.k;
        g.setAttribute("position", new THREE.BufferAttribute(real, 3)); A("normal", Int8Array, l.nn, true); A("color", Uint8Array, l.c, true); A("limb", Uint8Array, l.b, false); g.setAttribute("coat", new THREE.InterleavedBufferAttribute(g.attributes.color.data, 1, 3, true));
        const b = g.attributes.limb.data.array, f = new Float32Array(l.n * 4); for (let v = 0; v < l.n; v++) { f[v * 4] = b[v * 4]; f[v * 4 + 1] = b[v * 4 + 1] / 255; } g.setAttribute("limb", new THREE.BufferAttribute(f, 4));
      }
      g.setIndex(own ? own.lods[i].geometry.index : new THREE.BufferAttribute(new Uint16Array(raw, from + l.f, l.i), 1));
      const gait = new THREE.InstancedBufferAttribute(new Float32Array(this.room * 4), 4); gait.setUsage(THREE.DynamicDrawUsage); g.setAttribute("gait", gait);
      const m = new THREE.InstancedMesh(g, mat, this.room); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.customDepthMaterial = shade; m.castShadow = i === 0; m.receiveShadow = true; m.frustumCulled = false; m.count = 0; m.visible = false; m.layers.set(1); m.name = "wild-" + id; this.scene.add(m); return m;
    });
    const b = lods[1].geometry; b.computeBoundingBox(); const reach = Math.max(b.boundingBox.max.z, -b.boundingBox.min.z), wide = Math.max(0.6, b.boundingBox.max.x * 0.8);
    this.kinds[id] = { lods, rig: s.rig, a: { ...k, id, reach, wide } };      // how far it sticks out ahead and to the side: it keeps that much off the barrier
  }
  begin(t) { time.value = t; for (const k in this.kinds) for (const m of this.kinds[k].lods) m.count = 0; }
  put(id, x, y, z, yaw, tilt, roll, size, step, go, graze, run, near) {
    const m = this.kinds[id].lods[near ? 0 : 1], n = m.count; if (n >= this.room) return;
    E.set(tilt, yaw, roll); M.compose(V.set(x, y, z), Q.setFromEuler(E), ONE.setScalar(size)); m.setMatrixAt(n, M); m.geometry.attributes.gait.setXYZW(n, step, go, graze, run); m.count++;
  }
  end() { for (const k in this.kinds) for (const m of this.kinds[k].lods) { m.visible = m.count > 0; if (!m.count) continue; for (const a of [m.instanceMatrix, m.geometry.attributes.gait]) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * a.itemSize); a.needsUpdate = true; } } }
}
