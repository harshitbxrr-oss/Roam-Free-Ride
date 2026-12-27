// Falling rain, the splashes it makes on the road, and the clouds it falls from.
import * as THREE from "three";

/* Rain. Every drop is a thin soft streak as long as the drop moves while a camera's shutter is open, so it stands almost upright when you
   are still and slants towards you when you drive. Drops hang in the world, not on the camera; they take their light from the sky and shine
   in the headlights. Two depths: a few drops close by and a dense veil further away. All of the movement is done by the graphics chip. */
const RAIN_VERT = `
  attribute vec4 seed; uniform vec3 uOff, uSlant, uLampAt, uLampTo; uniform float uBox, uTall, uPx, uShut, uLamp, uMany, uWide; uniform mat4 uCar; uniform vec3 uCarBox;
  varying vec2 vUv; varying float vA, vLit, vDrop;
  void main() {
    vec3 box = vec3(uBox, uTall, uBox), at = mod(seed.xyz * box + uOff, box) - box * vec3(0.5, 0.36, 0.5), wp = at + modelMatrix[3].xyz;
    vec3 toEye = cameraPosition - wp; float far = length(toEye), len = length(uSlant);
    vec3 along = uSlant / max(len, 0.001), side = cross(along, toEye / max(far, 0.001)); side /= max(length(side), 0.05);
    float px = far * uPx, drop = fract(seed.w * 7.31), w = max(uWide * (0.55 + 0.9 * drop * drop), px * 1.05);
    vec3 p = wp + along * position.y * min(len * uShut, 1.5) * (0.6 + 0.7 * drop) + side * position.x * w;
    vUv = position.xy; vDrop = seed.w;
    vec2 q = wp.xz + uOff.xz; float sheet = sin(q.x * 0.19 + q.y * 0.07) * sin(q.y * 0.16 - q.x * 0.05 + uOff.y * 0.05);      // rain comes in sheets, thicker here and thinner there
    vA = (0.72 + 0.55 * sheet) * (0.6 + 0.7 * drop) * pow(uWide / w, 0.5) * smoothstep(0.7, 2.6, far) * (1.0 - smoothstep(uBox * 0.34, uBox * 0.5, far)) * step(seed.w, uMany);
    vec3 c = abs((uCar * vec4(wp, 1.0)).xyz) - uCarBox; if (max(c.x, max(c.y, c.z)) < 0.0) vA = 0.0;      // none falls inside the car
    vec3 l = wp - uLampAt; float d = length(l); vLit = uLamp * smoothstep(0.86, 0.985, dot(l / max(d, 0.01), uLampTo)) / (1.0 + d * d * 0.012) * smoothstep(0.2, 1.5, d);
    gl_Position = vA < 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const RAIN_FRAG = `
  uniform vec3 uLight; uniform float uAlpha; varying vec2 vUv; varying float vA, vLit, vDrop;
  void main() {
    float across = 1.0 - vUv.x * vUv.x * 4.0, ends = smoothstep(0.5, 0.12, abs(vUv.y));
    float a = across * ends * vA * uAlpha * (0.82 + 0.18 * sin(vUv.y * 46.0 + vDrop * 40.0));      // a falling drop trembles, so its streak is never even
    gl_FragColor = vec4(uLight + vec3(1.0, 0.93, 0.8) * vLit * 5.0, a * (1.0 + vLit * 1.6));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
const SPLASH_VERT = `
  attribute vec4 spot; attribute float seedling; uniform float uNow, uPx; varying vec2 vUv; varying float vAge, vA, vS;
  void main() {
    vAge = (uNow - spot.w) / (0.2 + 0.14 * seedling); vS = seedling; vUv = position.xy;
    vec3 c = spot.xyz, toEye = cameraPosition - c; float far = length(toEye); vec3 side = normalize(vec3(toEye.z, 0.0, -toEye.x));
    float s = (0.09 + 0.08 * seedling) * max(1.0, far * uPx * 38.0);
    vA = 1.0 - smoothstep(16.0, 30.0, far);
    vec3 p = c + side * position.x * s + vec3(0.0, (position.y + 0.42) * s * 0.75, 0.0);
    gl_Position = vAge > 1.0 || vAge < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const SPLASH_FRAG = `
  uniform vec3 uLight; uniform float uAlpha; varying vec2 vUv; varying float vAge, vA, vS;
  void main() {
    float a = 0.0, t = vAge;
    for (int i = 0; i < 6; i++) {                                              // little drops thrown up and out, falling back
      float k = float(i), r = fract(sin((k + 1.0) * 12.9 + vS * 78.2) * 4375.5), out_ = (k - 2.5) / 2.5;
      vec2 q = vec2(out_ * 0.42 * t * (0.6 + r * 0.5), -0.4 + (1.5 + r * 1.5) * t * (1.0 - t));
      a += exp(-dot(vUv - q, vUv - q) * 1500.0);
    }
    float ring = abs(length((vUv + vec2(0.0, 0.4)) * vec2(1.0, 4.5)) - 0.42 * t);                          // and the ring it leaves
    a += 0.35 * exp(-ring * ring * 900.0) * (1.0 - t);
    a *= (1.0 - t * t) * vA * uAlpha; if (a < 0.004) discard;
    gl_FragColor = vec4(uLight * 1.25, min(a, 1.0));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
/* Water thrown up by the tyres on a wet road: single drops that fly off and fall back, and the thin, ragged mist left hanging behind the car. */
const SPRAY_VERT = `
  attribute vec4 spot, fling; uniform float uNow, uPx; uniform vec3 uVel; varying vec2 vUv; varying float vAge, vA, vS, vMist, vUp;
  void main() {
    vS = fract(fling.w); vMist = 1.0 - step(1.0, fling.w); float t = uNow - spot.w; vAge = t / mix(0.26 + 0.26 * vS, 0.25 + 0.25 * vS, vMist);
    float glide = (1.0 - exp(-3.0 * t)) / 3.0;
    vec3 v = vMist > 0.5 ? fling.xyz * exp(-3.0 * t) : fling.xyz - vec3(0.0, 9.8 * t, 0.0);
    vec3 c = spot.xyz + (vMist > 0.5 ? fling.xyz * glide : fling.xyz * t - vec3(0.0, 4.9 * t * t, 0.0));
    vec3 toEye = cameraPosition - c; float far = length(toEye); toEye /= max(far, 0.001);
    vec3 right = normalize(vec3(toEye.z, 0.0, -toEye.x)), up = cross(toEye, right); vec2 q = position.xy;
    vec3 p; if (vMist > 0.5) { float s = 0.12 + 0.34 * pow(max(vAge, 0.0), 0.75); p = c + (right * q.x * 1.25 + up * q.y) * s; vA = smoothstep(1.2, 4.5, far); }
    else { vec3 slip = v - uVel; float l = length(slip); slip /= max(l, 0.01); vec3 side = cross(slip, toEye); side /= max(length(side), 0.05); float w = max(0.006 + 0.006 * vS, far * uPx * 1.1);
      p = c + slip * q.y * min(l / 60.0, 0.5) + side * q.x * w; vA = min(1.0, 0.011 / w + 0.25) * smoothstep(0.6, 2.0, far); }
    vUv = q; vUp = p.y - spot.y + 0.12;
    gl_Position = vAge > 1.0 || vAge < 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
  }`;
const SPRAY_FRAG = `
  uniform vec3 uLight; uniform float uAmount; varying vec2 vUv; varying float vAge, vA, vS, vMist, vUp;
  float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1.0, 0.0)), f.x), mix(h(i + vec2(0.0, 1.0)), h(i + vec2(1.0, 1.0)), f.x), f.y); }
  void main() {
    float a, t = vAge;
    if (vMist > 0.5) {
      vec2 p = vUv * 3.4 + vS * 57.0; float k = n(p) * 0.55 + n(p * 2.3 + 9.0) * 0.3 + n(p * 5.1 + 4.0) * 0.15, d = 1.0 - smoothstep(0.08, 0.5, length(vUv));
      a = d * smoothstep(0.3, 0.75, k) * 0.13 * smoothstep(0.0, 0.08, t) * (1.0 - t) * (1.0 - t) * smoothstep(0.0, 0.3, vUp);
    } else a = (1.0 - vUv.x * vUv.x * 4.0) * smoothstep(0.5, 0.15, abs(vUv.y)) * 0.5 * (1.0 - t * t);
    a *= vA * uAmount; if (a < 0.003) discard;
    gl_FragColor = vec4(uLight, a);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
export function makeSpray() {
  const N = 640, quad = new THREE.PlaneGeometry(1, 1), g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute("position", quad.attributes.position);
  const spot = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage), fling = new THREE.InstancedBufferAttribute(new Float32Array(N * 4), 4).setUsage(THREE.DynamicDrawUsage);
  g.setAttribute("spot", spot); g.setAttribute("fling", fling); g.instanceCount = N;
  const u = { uNow: { value: 0 }, uPx: { value: 0.002 }, uVel: { value: new THREE.Vector3() }, uLight: { value: new THREE.Color() }, uAmount: { value: 0 } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: SPRAY_VERT, fragmentShader: SPRAY_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  m.frustumCulled = false; m.renderOrder = 4; m.visible = false; let now = 0, next = 0, owed = 0, last = -9;
  /** wheels: where the rear tyres meet the road; back: the way the road runs away behind the car; speed in metres a second; wet 0 to 1 */
  m.update = (dt, camera, high, sky, wheels, back, speed, wet) => {
    now += dt; const on = wet > 0.35 && speed > 5 && dt > 0;
    if (on) {
      last = now; const k = Math.min(1, speed / 32); u.uAmount.value = Math.min(1, wet * 1.3) * (0.35 + 0.65 * k); owed = Math.min(60, owed + dt * (70 + 300 * k));
      for (; owed >= 1; owed--) {
        const p = wheels[next % wheels.length], i = next * 4, mist = Math.random() < 0.1, r = Math.random, along = r() * speed * dt, f = -speed * (mist ? 0.3 + 0.35 * r() : 0.25 + 0.4 * r());
        spot.array[i] = p.x + (r() - 0.5) * 0.26 + back.x * along; spot.array[i + 1] = p.y + 0.04 + r() * 0.12; spot.array[i + 2] = p.z + (r() - 0.5) * 0.26 + back.z * along; spot.array[i + 3] = now - r() * dt;
        fling.array[i] = back.x * f + (r() - 0.5) * (mist ? 1.6 : 3) * (0.5 + k); fling.array[i + 1] = (mist ? 0.2 + 0.6 * r() : 0.6 + 2.0 * r()) * (0.4 + 0.8 * k); fling.array[i + 2] = back.z * f + (r() - 0.5) * (mist ? 1.6 : 3) * (0.5 + k); fling.array[i + 3] = r() * 0.999 + (mist ? 0 : 1);
        next = (next + 1) % N;
      }
      spot.needsUpdate = fling.needsUpdate = true; u.uVel.value.copy(back).multiplyScalar(-speed);
    }
    m.visible = now - last < 1.2; u.uNow.value = now; u.uLight.value.copy(sky); u.uPx.value = 2 * Math.tan(camera.fov * Math.PI / 360) / Math.max(300, high);
  };
  return m;
}

export function makeRain() {
  const all = new THREE.Group(), light = { value: new THREE.Color() }, px = { value: 0.002 }, slant = { value: new THREE.Vector3(0, -8, 0) };
  const shared = { uLight: light, uPx: px, uSlant: slant, uShut: { value: 1 / 36 }, uLampAt: { value: new THREE.Vector3() }, uLampTo: { value: new THREE.Vector3(0, 0, -1) }, uLamp: { value: 0 }, uCar: { value: new THREE.Matrix4() }, uCarBox: { value: new THREE.Vector3(0.95, 1.25, 2.3) }, uMany: { value: 1 } };
  const quad = new THREE.PlaneGeometry(1, 1);
  const layer = (n, box, tall, wide) => {
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute("position", quad.attributes.position);
    const s = new Float32Array(n * 4); for (let i = 0; i < s.length; i++) s[i] = Math.random();
    g.setAttribute("seed", new THREE.InstancedBufferAttribute(s, 4)); g.instanceCount = n;
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...shared, uOff: { value: new THREE.Vector3() }, uBox: { value: box }, uTall: { value: tall }, uWide: { value: wide }, uAlpha: { value: 0 } }, vertexShader: RAIN_VERT, fragmentShader: RAIN_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
    m.frustumCulled = false; m.renderOrder = 5; all.add(m); return m;
  };
  const near = layer(2600, 16, 12, 0.0045), veil = layer(12000, 58, 26, 0.0085);
  const N = 900, sg = new THREE.InstancedBufferGeometry(); sg.index = quad.index; sg.setAttribute("position", quad.attributes.position);
  const spots = new THREE.InstancedBufferAttribute(new Float32Array(N * 4).fill(-99), 4).setUsage(THREE.DynamicDrawUsage), sd = new Float32Array(N); for (let i = 0; i < N; i++) sd[i] = Math.random();
  sg.setAttribute("spot", spots); sg.setAttribute("seedling", new THREE.InstancedBufferAttribute(sd, 1)); sg.instanceCount = N;
  const splash = new THREE.Mesh(sg, new THREE.ShaderMaterial({ uniforms: { uLight: light, uPx: px, uNow: { value: 0 }, uAlpha: { value: 0 } }, vertexShader: SPLASH_VERT, fragmentShader: SPLASH_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  splash.frustumCulled = false; splash.renderOrder = 2; all.add(splash);
  const fallen = [new THREE.Vector3(), new THREE.Vector3()], was = new THREE.Vector3(), vel = new THREE.Vector3(), look = new THREE.Vector3(), v = new THREE.Vector3(); let now = 0, first = true;
  /** o: camera, dt, amount 0 to 1, storm, wind, sky (its colour), ground(x, z) → height or null, car, lamps ({ at, to } or null), high (picture height) */
  all.update = (o) => {
    all.visible = o.amount > 0.02 && !o.hide; if (!all.visible) { first = true; return; }
    const c = o.camera.position, dt = Math.max(o.dt, 0.001); now += o.dt;
    v.copy(c).sub(was).divideScalar(dt); if (first || v.lengthSq() > 14400) v.set(0, 0, 0); if (o.dt > 0) vel.lerp(v, first ? 1 : 0.25); was.copy(c); first = false;
    all.position.copy(c);
    const gust = o.wind * (0.9 + 0.35 * Math.sin(now * 0.7) + 0.2 * Math.sin(now * 1.9)), fall = 8.2 + 1.3 * o.storm;
    [near, veil].forEach((m, i) => { const f = fallen[i], u = m.material.uniforms, b = u.uBox.value, h = u.uTall.value; f.x += gust * dt; f.y -= fall * (i ? 0.92 : 1) * dt; f.z += gust * 0.35 * dt; u.uOff.value.set((f.x - c.x) % b, (f.y - c.y) % h, (f.z - c.z) % b); });
    slant.value.set(gust, -fall, gust * 0.35).sub(vel);
    px.value = 2 * Math.tan(o.camera.fov * Math.PI / 360) / Math.max(300, o.high);
    light.value.copy(o.sky); shared.uMany.value = 0.35 + 0.65 * o.amount;
    near.material.uniforms.uAlpha.value = 0.62 * Math.min(1, o.amount * 1.6); veil.material.uniforms.uAlpha.value = 0.9 * Math.min(1, o.amount * 1.5); splash.material.uniforms.uAlpha.value = 0.8 * Math.min(1, o.amount * 1.6);
    shared.uCar.value.copy(o.car.matrixWorld).invert(); const e = shared.uCar.value.elements; e[13] -= 0.3;
    shared.uLamp.value = o.lamps ? o.lamps.power : 0; if (o.lamps) { shared.uLampAt.value.copy(o.lamps.at); shared.uLampTo.value.copy(o.lamps.to); }
    // splashes: each lands somewhere on the road in view, lives a moment, and lands again elsewhere
    splash.material.uniforms.uNow.value = now; const a = spots.array, live = Math.round(N * (0.35 + 0.65 * o.amount)); let moved = false;
    o.camera.getWorldDirection(look); const turn = Math.atan2(look.x, look.z);
    for (let i = 0; i < live; i++) {
      if (now - a[i * 4 + 3] < 0.2 + 0.14 * sd[i] + 0.12 * ((i * 7) % 5) / 5) continue;
      const r = 2 + 27 * Math.random() ** 1.3, t = turn + (Math.random() - 0.5) * 1.9, x = c.x + Math.sin(t) * r, z = c.z + Math.cos(t) * r, y = o.ground(x, z);
      a[i * 4] = x; a[i * 4 + 1] = y ?? -999; a[i * 4 + 2] = z; a[i * 4 + 3] = now; moved = true;
    }
    if (moved) spots.needsUpdate = true;
  };
  return all;
}

/* Clouds. A real layer of cloud with height and depth: light is followed through it towards the sun, so the tops are bright and the undersides
   and the thick parts are dark. That is far too much work for every picture, so the whole sky is drawn into a round map a small tile at a time,
   and the map is laid over the sky; when a new one is ready it takes over from the last gradually, while both drift with the wind. */
const SIZE = 1536, TILE = 128, RE = 900;                 // RE: the bend of the earth, in km (stronger than real: clouds reach the horizon sooner)
const COMMON = `
  const float RE = ${RE}.0;
  float reach(float y, float h) { return -RE * y + sqrt(RE * RE * y * y + 2.0 * RE * h + h * h); }      // how far to the height h, looking up at y
`;
/** Tiling noise in three dimensions: billows in red, fine curls in green. Made a part at a time, so that nothing stalls. */
async function cloudNoise() {
  const S = 64, N = S * S * S, rand = (n) => { const s = Math.sin(n * 12.9898 + 4.1) * 43758.5453; return s - Math.floor(s); }, rest = () => new Promise((r) => setTimeout(r, 0));
  const near = (n, seed) => {                                                  // how close the nearest of n x n x n scattered points is (1: on it)
    const d = new Float32Array(N).fill(1), c = S / n; let q = seed * 7919;
    for (let k = 0; k < n; k++) for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) {
      const x = (i + rand(q++)) * c, y = (j + rand(q++)) * c, z = (k + rand(q++)) * c;
      for (let w = Math.ceil(z - c); w <= z + c; w++) for (let v = Math.ceil(y - c); v <= y + c; v++) {
        const e = ((w - z) ** 2 + (v - y) ** 2) / (c * c), row = ((w + S) % S * S + (v + S) % S) * S; if (e >= 1) continue;
        for (let u = Math.ceil(x - c); u <= x + c; u++) { const f = e + (u - x) * (u - x) / (c * c), at = row + (u + S) % S; if (f < d[at]) d[at] = f; }
      }
    }
    for (let i = 0; i < N; i++) d[i] = 1 - Math.sqrt(d[i]); return d;
  };
  const hills = (n, seed) => {                                                 // smooth hills between random heights
    const p = new Float32Array(n * n * n), out = new Float32Array(N), lo = new Uint8Array(S), hi = new Uint8Array(S), f = new Float32Array(S); for (let i = 0; i < p.length; i++) p[i] = rand(i + seed * 7919);
    for (let i = 0; i < S; i++) { const x = i / S * n, k = Math.floor(x), t = x - k; lo[i] = k; hi[i] = (k + 1) % n; f[i] = t * t * (3 - 2 * t); }
    for (let z = 0, at = 0; z < S; z++) for (let y = 0; y < S; y++) {
      const a = (lo[z] * n + lo[y]) * n, b = (lo[z] * n + hi[y]) * n, c = (hi[z] * n + lo[y]) * n, d = (hi[z] * n + hi[y]) * n, wa = (1 - f[y]) * (1 - f[z]), wb = f[y] * (1 - f[z]), wc = (1 - f[y]) * f[z], wd = f[y] * f[z];
      for (let x = 0; x < S; x++) { const l = lo[x], h = hi[x], t = f[x]; out[at++] = (p[a + l] * wa + p[b + l] * wb + p[c + l] * wc + p[d + l] * wd) * (1 - t) + (p[a + h] * wa + p[b + h] * wb + p[c + h] * wc + p[d + h] * wd) * t; }
    }
    return out;
  };
  const made = []; for (const [f, n] of [[near, 4], [near, 9], [near, 18], [hills, 4], [hills, 8], [hills, 16]]) { made.push(f(n, made.length + 1)); await rest(); }
  const [w1, w2, w3, g1, g2, g3] = made, a = new Uint8Array(N * 2);
  for (let i = 0; i < N; i++) { a[i * 2] = 255 * Math.min(1, (g1[i] * 0.55 + g2[i] * 0.3 + g3[i] * 0.15) * 0.5 + (w1[i] * 0.62 + w2[i] * 0.26 + w3[i] * 0.12) * 0.62); a[i * 2 + 1] = 255 * (w2[i] * 0.45 + w3[i] * 0.55); }
  const t = new THREE.Data3DTexture(a, S, S, S); t.format = THREE.RGFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const MARCH = `
  precision highp sampler3D; uniform sampler3D uNoise; uniform vec3 uSun; uniform vec2 uBlown; uniform float uCover, uTurn; varying vec2 vUv;
  ${COMMON}
  float base, top;
  float height(vec3 p) { return p.y + dot(p.xz, p.xz) / (2.0 * RE); }
  float thick(vec3 p, bool fine) {
    float h = (height(p) - base) / (top - base); if (h < 0.0 || h > 1.0) return 0.0;
    vec3 q = p; q.xz += uBlown;
    float wide = textureLod(uNoise, vec3(q.xz * 0.021, 0.37), 0.0).r, n = textureLod(uNoise, q * vec3(0.115, 0.17, 0.115), 0.0).r;
    float cover = mix(0.47, 0.8, uCover) + (wide - 0.55) * mix(0.75, 0.35, uCover);
    float round_ = smoothstep(0.0, 0.1, h) * (1.0 - smoothstep(mix(0.25, 0.55, uCover), 1.0, h) * 0.75);
    float d = (n * (0.55 + 0.45 * round_) - (1.0 - cover)) * 3.2 * smoothstep(0.0, 0.07, h) * smoothstep(1.0, 0.85, h); if (d <= 0.0) return 0.0;
    if (fine) d -= (1.0 - textureLod(uNoise, q * 0.62 + vec3(0.0, uTurn * 0.004, 0.0), 0.0).g) * 0.42 * (1.0 - min(d, 1.0));
    return clamp(d, 0.0, 1.0);
  }
  void main() {
    vec2 m = (vUv * 2.0 - 1.0) * 1.01; float r2 = dot(m, m); if (r2 > 1.02) { gl_FragColor = vec4(0.0); return; }
    vec3 d = normalize(vec3(2.0 * m.x, 1.0 - r2, 2.0 * m.y)); d.y = max(d.y, 0.0);
    base = 1.5 - 0.3 * uCover; top = base + mix(1.3, 1.7, uCover);
    float s0 = reach(d.y, base), s1 = min(reach(d.y, top), s0 + 9.0), ds = (s1 - s0) / 44.0;
    float s = s0 + ds * fract(52.9829189 * fract(dot(gl_FragCoord.xy + uTurn * 5.588, vec2(0.06711056, 0.00583715)))), T = 1.0; vec2 L = vec2(0.0);
    vec3 sun = normalize(vec3(uSun.x, max(uSun.y, 0.16), uSun.z));
    for (int i = 0; i < 44; i++) {
      vec3 p = d * s; float k = thick(p, true);
      if (k > 0.001) {
        float tau = 0.0, l = 0.06; vec3 q = p;
        for (int j = 0; j < 5; j++) { q += sun * l; tau += thick(q, j < 2) * l; l *= 1.75; }
        float h = clamp((height(p) - base) / (top - base), 0.0, 1.0), lit = 0.72 * exp(-tau * 9.0) + 0.28 * exp(-tau * 2.0), a = 1.0 - exp(-k * ds * 15.0);
        L += T * a * vec2(lit * (1.0 - 0.45 * exp(-k * 5.0)), 0.42 + 0.58 * h); T *= 1.0 - a; if (T < 0.015) break;
      }
      s += ds;
    }
    gl_FragColor = vec4(L, 0.0, 1.0 - T);
  }`;
const DOME = `
  precision highp sampler3D; uniform sampler3D uNoise; uniform sampler2D uOld, uNew; uniform vec3 uSun, uSky; uniform vec2 uBlown, uFromOld, uFromNew; uniform float uGlow, uCover, uMix, uGap; varying vec3 vDir;
  ${COMMON}
  vec2 place(vec2 at) { vec3 q = normalize(vec3(at.x, max(2.0 - dot(at, at) / (2.0 * RE), 0.0), at.y)); return q.xz / (1.0 + q.y) / 1.01 * 0.5 + 0.5; }
  void main() {
    vec3 d = normalize(vDir); if (d.y < 0.004) discard;
    vec2 at = d.xz * reach(d.y, 2.0);
    vec4 c = mix(texture2D(uOld, place(at + uFromOld)), texture2D(uNew, place(at + uFromNew)), uMix);
    vec2 ground = at + uBlown; float clear = exp(-length(at) * 0.05);
    float edge = c.a * (1.0 - c.a) * 4.0, bent = textureLod(uNoise, vec3(ground * 0.31, 0.5), 0.0).r; vec2 g2 = ground + vec2(bent, -bent) * 1.6;
    float curl = (textureLod(uNoise, vec3(g2 * 0.37, 0.5), 0.0).g - 0.45) * 1.1 + (textureLod(uNoise, vec3(g2.yx * 0.83, 0.2), 0.0).r - 0.55) * 0.9;
    float keep = clamp(1.0 + curl * edge * 1.5 * clear * (1.0 - uCover), 0.0, 1.6); keep = min(keep, 1.0 / max(c.a, 0.001)); c *= keep;      // crisp wisps along the edges
    float toSun = max(dot(d, uSun), 0.0), heavy = uCover * uCover;
    vec3 pale = mix(vec3(dot(uSky, vec3(0.3, 0.6, 0.1))), uSky, 0.5);      // cloud is white: it takes only part of the horizon's colour
    vec3 sunlit = pale * vec3(1.85, 1.6, 1.38) * (0.85 + 1.3 * pow(toSun, 10.0) * uGlow + 0.35 * pow(toSun, 2.0)) * (1.0 - 0.72 * heavy);
    vec3 shade = pale * vec3(0.6, 0.64, 0.76) * (1.0 - 0.42 * heavy);
    vec3 col = sunlit * c.r + shade * c.g + vec3(1.6, 1.1, 0.7) * pow(toSun, 24.0) * c.a * (1.0 - c.a) * 3.0 * uGlow * (1.0 - heavy);
    float relief = textureLod(uNoise, vec3(ground * 0.045, 0.61), 0.0).r * 0.6 + textureLod(uNoise, vec3(ground.yx * 0.13, 0.33), 0.0).r * 0.4;      // a closed sky still hangs in dark and light folds
    col *= mix(1.0, clamp(1.0 + (relief - 0.56) * 3.2, 0.45, 1.6), smoothstep(0.25, 0.9, uCover)) * (1.0 + 2.2 * uCover * (1.0 - uCover));
    float haze = 1.0 - exp(-length(at) * 0.02); col = mix(col, uSky * (1.0 - 0.45 * heavy) * c.a, haze * mix(0.85, 0.6, uCover));
    // high ice cloud: thin combed streaks far above
    vec2 hi = d.xz * reach(d.y, 8.0) + uBlown * 0.6; hi = mat2(0.86, -0.5, 0.5, 0.86) * hi;
    float comb = textureLod(uNoise, vec3(hi * vec2(0.012, 0.05), 0.8), 0.0).r, fine = textureLod(uNoise, vec3(hi * vec2(0.05, 0.24) + comb, 0.15), 0.0).g;
    float ice = smoothstep(0.5, 0.85, comb) * (0.35 + 0.65 * fine) * 0.42 * (1.0 - uCover) * smoothstep(0.02, 0.2, d.y) * (1.0 - c.a);
    col += uSky * vec3(1.5, 1.36, 1.24) * (0.8 + pow(toSun, 6.0) * uGlow) * ice;
    float low = smoothstep(0.004, 0.05, d.y); gl_FragColor = vec4(col, min(c.a + ice, 1.0)) * low * (1.0 - uGap * (1.0 - uCover) * smoothstep(0.965, 0.988, dot(d, uSun)));      // seen from a lake, the clouds part before the sun and the moon
  }`;
/** u: the shared values uSun (a direction) and uSky (the horizon's colour). */
export function makeClouds(uSun, uSky) {
  const rt = () => new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, generateMipmaps: false });
  const maps = [rt(), rt(), rt()], when = [new THREE.Vector2(), new THREE.Vector2(), new THREE.Vector2()], drawn = new THREE.Vector3(), blown = new THREE.Vector2(3.1, 5.7), tiles = [];
  for (let y = 0; y < SIZE; y += TILE) for (let x = 0; x < SIZE; x += TILE) { const f = (v) => Math.max(0, Math.abs(v + TILE / 2 - SIZE / 2) - TILE / 2) / (SIZE / 2); if (Math.hypot(f(x), f(y)) < 1.01) tiles.push([x, y]); }
  const mat = new THREE.ShaderMaterial({ uniforms: { uNoise: { value: null }, uOld: { value: maps[0].texture }, uNew: { value: maps[1].texture }, uSun: { value: uSun }, uSky: { value: uSky }, uBlown: { value: blown }, uFromOld: { value: new THREE.Vector2() }, uFromNew: { value: new THREE.Vector2() }, uGlow: { value: 1 }, uCover: { value: 0 }, uMix: { value: 1 }, uGap: { value: 0 }, uTime: { value: 0 } },
    vertexShader: "varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: DOME, transparent: true, premultipliedAlpha: true, depthWrite: false, side: THREE.BackSide, fog: false });
  const dome = new THREE.Mesh(new THREE.SphereGeometry(2200, 48, 24), mat); dome.renderOrder = -1; dome.frustumCulled = false; dome.visible = false;
  const march = new THREE.ShaderMaterial({ uniforms: { uNoise: { value: null }, uSun: { value: drawn }, uBlown: { value: new THREE.Vector2() }, uCover: { value: 0 }, uTurn: { value: 0 } }, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: MARCH, depthTest: false, depthWrite: false });
  const flat = new THREE.Scene(), eye = new THREE.Camera(), page = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), march); page.frustumCulled = false; flat.add(page);
  let n = 0, full = 0, turn = 0, due = 0;
  cloudNoise().then((t) => { mat.uniforms.uNoise.value = march.uniforms.uNoise.value = t; });
  /** Every picture: wind moves the clouds, and the next tiles of the new map are drawn. */
  dome.update = (renderer, dt, wind, pace = 45) => {
    if (!mat.uniforms.uNoise.value) return;
    due = Math.min(4, due + Math.max(dt, 0.004) * pace); const some = Math.floor(due); due -= some;      // a new sky about every three seconds, however fast the pictures come (nine where the chip has its hands full: the old one is blended into the new all the while)
    const u = mat.uniforms, m = march.uniforms, step = dt * (0.007 + 0.006 * wind); blown.x += step; blown.y += step * 0.35;
    const jump = drawn.distanceTo(uSun) > 0.02 || Math.abs(m.uCover.value - u.uCover.value) > 0.35; if (jump && full) { n = 0; full = 1; }      // another hour of day: begin again, and quickly
    if (n === 0) { drawn.copy(uSun); m.uCover.value = u.uCover.value; when[2].copy(blown); m.uBlown.value.copy(blown); m.uTurn.value = ++turn % 64; }
    const was = renderer.getRenderTarget(), auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.autoClear = false; renderer.shadowMap.autoUpdate = false; const target = maps[2]; target.scissorTest = true;
    for (let k = full < 2 ? 16 : some; k > 0 && n < tiles.length; k--, n++) { target.scissor.set(tiles[n][0], tiles[n][1], TILE, TILE); renderer.setRenderTarget(target); renderer.render(flat, eye); }
    renderer.setRenderTarget(was); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh;
    if (n >= tiles.length) { const first = full < 2; maps.push(maps.shift()); when.push(when.shift()); n = 0; full = 2; if (first) { u.uOld.value = maps[1].texture; when[0].copy(when[1]); dome.old = 1; } else dome.old = 0; dome.visible = true; }
    if (full) { const o = dome.old || 0; u.uOld.value = maps[o].texture; u.uNew.value = maps[1].texture; u.uFromOld.value.copy(blown).sub(when[o]); u.uFromNew.value.copy(blown).sub(when[1]); u.uMix.value = full < 2 ? 1 : n / tiles.length; }
  };
  return dome;
}
