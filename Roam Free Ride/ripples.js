/* Real ripples: the water's surface near you is worked out as a field of heights that pull on each other (the wave equation), on the graphics card.
   Wheels, leaping fish, the bows of ships and raindrops push it; the rings spread, cross and die away by themselves. */
import * as THREE from "three";

const N = 512, MOST = 48;
export const ripU = { uRip: { value: null }, uRipAt: { value: new THREE.Vector4(0, 0, 1, 0) } };      // the field, and where it lies: middle x, middle z, breadth (m), 1 when there is one
let pair = null, scene, cam, mat, owed = 0, still = 99, size = 0;
const drops = [], black = new THREE.Color(0, 0, 0), kept = new THREE.Color();
function start() {
  const o = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, wrapS: THREE.ClampToEdgeWrapping, wrapT: THREE.ClampToEdgeWrapping };
  pair = [new THREE.WebGLRenderTarget(N, N, o), new THREE.WebGLRenderTarget(N, N, o)]; scene = new THREE.Scene(); cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  mat = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, uniforms: { uWas: { value: null }, uShift: { value: new THREE.Vector2() }, uPull: { value: 0.1 }, uFade: { value: 0.99 }, uDrops: { value: Array.from({ length: MOST }, () => new THREE.Vector4()) }, uMany: { value: 0 }, uRain: { value: 0 }, uSeed: { value: 0 } },
    vertexShader: "varying vec2 vQ; void main() { vQ = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
    fragmentShader: `uniform sampler2D uWas; uniform vec2 uShift; uniform float uPull, uFade, uRain, uSeed; uniform vec4 uDrops[${MOST}]; uniform int uMany; varying vec2 vQ;
      float hh(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main() { vec2 p = vQ + uShift, e = vec2(1.0 / ${N}.0, 0.0); vec2 s = texture2D(uWas, p).xy;      // x: height (m), y: how fast it rises
        float near_ = (texture2D(uWas, p + e).x + texture2D(uWas, p - e).x + texture2D(uWas, p + e.yx).x + texture2D(uWas, p - e.yx).x) * 0.2 + (texture2D(uWas, p + e.xx).x + texture2D(uWas, p - e.xx).x + texture2D(uWas, p + vec2(e.x, -e.x)).x + texture2D(uWas, p + vec2(-e.x, e.x)).x) * 0.05;
        s.y = (s.y + (near_ - s.x) * 4.0 * uPull) * uFade; s.x = (s.x + s.y) * 0.9995;
        for (int i = 0; i < ${MOST}; i++) { if (i >= uMany) break; vec4 d = uDrops[i]; float l = length(vQ - d.xy) / d.z; if (l < 3.0) s.y += d.w * (1.0 - l * l) * exp(-l * l); }      // pushed down in the middle, up round it: no water is made
        if (uRain > 0.0) { vec2 c = floor(vQ * ${N / 8}.0); float h = hh(c + uSeed); if (h < uRain) { float l = length(fract(vQ * ${N / 8}.0) - 0.5) * 6.0; s.y -= 0.004 * exp(-l * l); } }
        vec2 rim = min(p, 1.0 - p); s *= smoothstep(0.0, 0.05, min(rim.x, rim.y)); gl_FragColor = vec4(clamp(s, -3.0, 3.0), 0.0, 1.0); }` });
  mat.patient = true;                                              // it needn't be there the very moment it is first wanted
  scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)); scene.children[0].frustumCulled = false;
}
/** Something touches the water: where, how broad (m), how hard (m). */
export function touch(x, z, broad, power) { if (drops.length < 144) drops.push([x, z, broad, power]); }
/** One moment. at: { x, z, size, speed of the waves (m/s) } or null where there is no such water near. */
export function ripple(renderer, dt, at, rain = 0) {
  const A = ripU.uRipAt.value; if (!at) { A.w = 0; drops.length = 0; size = 0; return; } if (!pair) start(); const u = mat.uniforms, was = renderer.getRenderTarget(), auto = renderer.autoClear;
  const cell = at.size / N, x = Math.round(at.x / cell) * cell, z = Math.round(at.z / cell) * cell; let sx = 0, sz = 0;
  if (size !== at.size || Math.hypot(x - A.x, z - A.y) > at.size * 0.5) { renderer.getClearColor(kept); const a = renderer.getClearAlpha(); renderer.setClearColor(black, 0); for (const t of pair) { renderer.setRenderTarget(t); renderer.clear(true, false, false); } renderer.setClearColor(kept, a); size = at.size; still = 99; }
  else { sx = (x - A.x) / size; sz = (z - A.y) / size; }
  A.set(x, z, size, 1); if (drops.length || rain > 0) still = 0; else still += dt; owed = Math.min(owed + dt * 60, 12);
  if (still < 14 || sx || sz) {
    let steps = Math.floor(owed); owed -= steps; if (!steps && (sx || sz)) steps = 1; renderer.autoClear = false;
    for (let k = 0; k < steps; k++) {
      u.uWas.value = pair[0].texture; u.uShift.value.set(k ? 0 : sx, k ? 0 : sz); u.uPull.value = Math.min(0.12, (at.speed / 60 / cell) ** 2); u.uFade.value = at.fade || 0.99; u.uRain.value = rain * 0.012; u.uSeed.value = Math.random() * 91;
      const now = k ? [] : drops.splice(0, MOST); now.forEach(([a, b, r, p], i) => u.uDrops.value[i].set((a - x) / size + 0.5, (b - z) / size + 0.5, Math.max(r, cell * 1.6) / size, -p)); u.uMany.value = now.length;
      renderer.setRenderTarget(pair[1]); renderer.render(scene, cam); pair.reverse();
    }
    renderer.autoClear = auto; renderer.setRenderTarget(was);
  }
  ripU.uRip.value = pair[0].texture;
}
export const field = () => pair?.[0];
