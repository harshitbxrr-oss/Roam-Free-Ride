// The far mountains: real ranges of bare, broken rock all round the horizon, dark forest at their feet and ice caps on the peaks.
import * as THREE from "three";

/* A tiling picture of broken rock, made once: which way each bit of the surface leans (red, green), how high it stands (blue) and how deep
   in a crack it lies (alpha). Laid over the mountains at three sizes it gives them ledges, ribs and gullies far finer than their shape. */
function crags() {
  const N = 512, h = new Float32Array(N * N), rnd = new Float32Array(4096); let seed = 7; for (let i = 0; i < 4096; i++) { seed = (seed * 16807) % 2147483647; rnd[i] = seed / 2147483647; }
  const fold = (a, m) => ((a % m) + m) % m;
  let amp = 0.5, held = new Float32Array(N * N).fill(1);
  for (let o = 0, F = 5; o < 6; o++, F *= 2, amp *= 0.54) {
    const at = (a, b) => rnd[(fold(a, F) * 131 + fold(b, F) * 977 + o * 517) & 4095];
    for (let y = 0; y < N; y++) { const fy = y / N * F, yi = Math.floor(fy), v = fy - yi, sv = v * v * (3 - 2 * v);
      for (let xi = 0; xi < F; xi++) { const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1), x0 = Math.ceil(xi * N / F), x1 = Math.min(N, Math.ceil((xi + 1) * N / F));
        for (let x = x0; x < x1; x++) { const u = x / N * F - xi, su = u * u * (3 - 2 * u), n = (a + (b - a) * su) * (1 - sv) + (c + (d - c) * su) * sv; let r = 1 - Math.abs(n * 2 - 1); r = r * r * held[y * N + x]; held[y * N + x] = Math.min(1, r * 2 + 0.25); h[y * N + x] += r * amp; }
      } }
  }
  let lo = 9, hi = 0; for (const v of h) { lo = Math.min(lo, v); hi = Math.max(hi, v); }
  const px = new Uint8Array(N * N * 4), H = (x, y) => (h[fold(y, N) * N + fold(x, N)] - lo) / (hi - lo);
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const c = H(x, y), i = (y * N + x) * 4, dx = (H(x + 1, y) - H(x - 1, y)) * 9, dy = (H(x, y + 1) - H(x, y - 1)) * 9, round = (H(x + 6, y) + H(x - 6, y) + H(x, y + 6) + H(x, y - 6)) / 4;
    px[i] = 127.5 + 127.5 * Math.max(-1, Math.min(1, dx)); px[i + 1] = 127.5 + 127.5 * Math.max(-1, Math.min(1, dy)); px[i + 2] = 255 * c; px[i + 3] = 255 * Math.max(0, Math.min(1, 0.72 + (c - round) * 3.2));
  }
  const t = new THREE.DataTexture(px, N, N); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

/** The height of the ranges at x, z (from the middle of the ring); far: 0 at the inner edge to 1 at the outer one. */
export function peakAt(x, z, far, { vnoise, ridged, smooth }) {
  const wx = x + 90 * (vnoise(x / 260 + 11, z / 260) - 0.5), wz = z + 90 * (vnoise(x / 260 - 5, z / 260 + 31) - 0.5);      // bent a little, so no ridge runs straight
  const env = smooth(0, 0.2, far) * (0.4 + 0.6 * smooth(0.12, 0.55, far)) * (1 - smooth(0.86, 1, far) * 0.6);                        // low hills in front, the great peaks behind
  const ridge = ridged(wx / 560, wz / 560, 7), mass = vnoise(x / 760 + 3, z / 760 - 7), tall = 0.42 + 0.75 * mass * mass * 1.35;
  return { h: -60 + env * (90 + 690 * Math.pow(ridge, 1.18) * tall), ridge };
}

/** kit: the game's own noise and helpers, rock (a rock photo) and haze (the colour of far air, kept up to date by the game). */
export function makeMountains(kit) {
  const { smooth, small } = kit, SEG = small ? 600 : 840, RINGS = small ? 44 : 60, R0 = 700, R1 = 2100, pos = new Float32Array((SEG + 1) * (RINGS + 1) * 3), lie = new Float32Array((SEG + 1) * (RINGS + 1)), idx = [];
  for (let j = 0, k = 0; j <= RINGS; j++) {
    const far = j / RINGS, R = R0 + (R1 - R0) * Math.pow(far, 1.25);
    for (let i = 0; i <= SEG; i++, k++) {
      const a = (i % SEG / SEG) * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R, { h, ridge } = peakAt(x, z, far, kit);
      pos[k * 3] = x; pos[k * 3 + 1] = h; pos[k * 3 + 2] = z; lie[k] = ridge;
      if (i < SEG && j < RINGS) idx.push(k, k + SEG + 1, k + 1, k + 1, k + SEG + 1, k + SEG + 2);
    }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("lie", new THREE.BufferAttribute(lie, 1)); g.setIndex(idx); g.computeVertexNormals();
  const n = g.attributes.normal; for (let j = 0; j <= RINGS; j++) { const a = j * (SEG + 1), b = a + SEG, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; for (const q of [a, b]) n.setXYZ(q, x / l, y / l, z / l); }      // no seam where the ring closes
  const m = new THREE.MeshStandardMaterial({ roughness: 0.93, fog: false });
  m.userData.u = { uHaze: { value: kit.haze }, uSnowLine: { value: 300 }, uAir: { value: 1 }, uThick: { value: 0 }, uDust: { value: 0 }, uRockTex: { value: kit.rock }, uCrag: { value: crags() } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = "attribute float lie; varying float vLie; varying vec3 vMW; varying vec3 vMN;\n" + sh.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvMW = position; vMN = normal; vLie = lie;");
    sh.fragmentShader = `uniform vec3 uHaze; uniform float uSnowLine, uAir, uDust, uThick; uniform sampler2D uRockTex, uCrag; varying vec3 vMW; varying vec3 vMN; varying float vLie; vec3 peakN;
      // the broken rock seen from above and from the two sides, so it never smears down a cliff
      vec4 crag(vec3 p, vec3 w, out vec3 lean) {
        vec4 a = texture2D(uCrag, p.xz), b = texture2D(uCrag, vec2(p.z, p.y * 0.62) + 0.31), c = texture2D(uCrag, vec2(p.x, p.y * 0.62) + 0.67); vec2 la = a.xy * 2.0 - 1.0, lb = b.xy * 2.0 - 1.0, lc = c.xy * 2.0 - 1.0;
        lean = vec3(-la.x, 0.0, -la.y) * w.y + vec3(0.0, -lb.y, -lb.x) * w.x + vec3(-lc.x, -lc.y, 0.0) * w.z; return a * w.y + b * w.x + c * w.z; }
      // the finest detail is read once, from the side the ground faces most
      vec4 fine(vec3 p, vec3 w, out vec3 lean) {
        bool top = w.y > w.x && w.y > w.z, side = w.x > w.z; vec2 at = top ? p.xz : side ? vec2(p.z, p.y * 0.62) + 0.31 : vec2(p.x, p.y * 0.62) + 0.67; vec4 a = texture2D(uCrag, at); vec2 l = a.xy * 2.0 - 1.0;
        lean = top ? vec3(-l.x, 0.0, -l.y) : side ? vec3(0.0, -l.y, -l.x) : vec3(-l.x, -l.y, 0.0); return a; }\n` + sh.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 mn = normalize(vMN), w3 = pow(abs(mn), vec3(3.0)); w3 /= w3.x + w3.y + w3.z; vec3 l1, l2, l3;
        vec4 c1 = crag(vMW / 430.0, w3, l1), c2 = crag(vMW.zyx / 131.0 + 0.4, w3.zyx, l2), c3 = fine(vMW / 41.0, w3, l3); l2 = l2.zyx;
        float steep = 1.0 - mn.y; peakN = normalize(mn + (l1 * 0.85 + l2 * 0.75 + l3 * 0.45) * (0.45 + 0.75 * smoothstep(0.05, 0.4, steep)));
        float stand = c1.b * 0.5 + c2.b * 0.35 + c3.b * 0.15, crack = c1.a * 0.4 + c2.a * 0.35 + c3.a * 0.25;
        vec3 photo = texture2D(uRockTex, (w3.y > w3.x && w3.y > w3.z ? vMW.xz : w3.x > w3.z ? vMW.zy : vMW.xy) / 47.0).rgb; float grain = dot(photo, vec3(0.333));
        float bed = vMW.y * 0.045 + vMW.x * 0.006 + c1.b * 2.2, strata = 0.5 + 0.5 * sin(bed * 6.2832) * sin(bed * 2.17 + 1.3);                     // the layers it was laid down in
        vec3 rock = mix(vec3(0.105, 0.102, 0.104), vec3(0.265, 0.245, 0.222), clamp(stand * 1.1 + (strata - 0.5) * 0.45, 0.0, 1.0)); rock = mix(rock, rock * vec3(1.5, 1.08, 0.74), uDust);
        rock *= (0.55 + 1.1 * grain) * mix(0.42, 1.12, smoothstep(0.35, 0.95, crack)) * (0.72 + 0.4 * smoothstep(0.15, 0.6, vLie));
        float low = vMW.y + (c2.b - 0.5) * 120.0 + (c1.b - 0.5) * 90.0, trees = (1.0 - smoothstep(70.0, 190.0, low)) * smoothstep(0.42, 0.62, peakN.y) * (1.0 - uDust);
        vec3 scree = rock * vec3(1.12, 1.08, 1.0) * 1.12; rock = mix(rock, scree, smoothstep(0.7, 0.9, peakN.y) * (1.0 - trees));
        diffuseColor.rgb = mix(rock, mix(vec3(0.014, 0.023, 0.013), vec3(0.036, 0.05, 0.026), c3.b), trees * 0.92);
        // ice and snow: thick on the tops, lying on every ledge below them, running down the gullies, blown off the steepest faces
        float up = vMW.y - uSnowLine + (c1.b - 0.5) * 120.0 + (c2.b - 0.5) * 70.0 + (0.72 - crack) * 90.0, cap = smoothstep(-55.0, 75.0, up), holds = smoothstep(0.30, 0.52, peakN.y + clamp((vMW.y - uSnowLine) / 620.0, 0.0, 0.26) + (c3.b - 0.5) * 0.12);
        float snow = cap * holds; vec3 ice = mix(vec3(0.60, 0.72, 0.86), vec3(0.90, 0.93, 0.97), smoothstep(0.35, 0.85, crack * 0.6 + peakN.y * 0.45));
        diffuseColor.rgb = mix(diffuseColor.rgb, ice * (0.93 + 0.14 * grain), snow);`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.62, snow);")
      .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nnormal = normalize((viewMatrix * vec4(mix(peakN, normalize(peakN + mn), snow * 0.7), 0.0)).xyz);")
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        float dist = length(vMW.xz), air = 1.0 - exp(-uAir * (0.05 + 0.62 * smoothstep(620.0, 2300.0, dist)) * (1.15 - 0.45 * smoothstep(0.0, 520.0, vMW.y)) - uThick * (0.95 + 0.35 * smoothstep(620.0, 2300.0, dist)));      // in fog the far ranges are always paler than the hills before them
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, air);                                                                    // the air between: more of it far off and low down`);
  };
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 6;                                  // behind everything: only what still shows of them is worked out
  return mesh;
}
