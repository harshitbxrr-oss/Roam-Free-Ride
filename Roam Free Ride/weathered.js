// What the weather leaves behind: snow lying on everything that faces the sky, wet surfaces, beads of rain on the car, and the windscreen,
// which collects drops and snow that only the wipers clear.
import * as THREE from "three";

/* Shared by every lit surface of the game: x snow lying (0 to 1), y wetness, z w the middles of the two nearest tunnels, where neither gets in. */
export const LAND = new Float32Array([0, 0, 1e6, 1e6]);
/* The player's car: x snow, y wetness, z w which way it points (its windscreen is looked after below). */
export const CAR = new Float32Array([0, 0, 0, -1]);
const NOISE = `
  float wxH(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float wxN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(wxH(i), wxH(i + vec2(1, 0)), f.x), mix(wxH(i + vec2(0, 1)), wxH(i + vec2(1, 1)), f.x), f.y); }`;
{
  // WXIN: a surface under a roof, or one with weather of its own (road, land). WXCAR: the player's paint and glass.
  const S = THREE.ShaderLib.physical; S.uniforms.uWx = { value: LAND }; S.uniforms.uWxCar = { value: CAR };
  S.vertexShader = S.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWxP;").replace("#include <fog_vertex>", "#include <fog_vertex>\n\tvWxP = transformed * length( modelMatrix[ 0 ].xyz );");
  S.fragmentShader = S.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWxP; uniform vec4 uWx, uWxCar;\n" + NOISE);
  THREE.ShaderChunk.lights_physical_fragment = `
#if defined( STANDARD ) && ! defined( WXIN )
  if ( uWx.x + uWx.y + uWxCar.x + uWxCar.y > 0.004 ) {
    vec3 wxUp = inverseTransformDirection( normal, viewMatrix );
    #ifdef WXCAR
      float wxS = uWxCar.x, wxW = uWxCar.y; bool wxGlass = diffuseColor.a < 0.95; if ( wxGlass && abs( dot( wxUp.xz, uWxCar.zw ) ) > 0.12 && abs( wxUp.y ) > 0.12 ) wxS = wxW = 0.0;
    #else
      float wxZ = cameraPosition.z - ( vec4( vViewPosition, 0.0 ) * viewMatrix ).z, wxOut = step( 80.0, min( abs( wxZ - uWx.z ), abs( wxZ - uWx.w ) ) ), wxS = uWx.x * wxOut, wxW = uWx.y * wxOut;
    #endif
    if ( wxW > 0.01 ) {
      float wet = wxW * smoothstep( 0.1, 0.8, wxUp.y );
      #ifdef WXCAR
        vec2 q = vec2( vWxP.x + vWxP.z * 0.13, vWxP.z + vWxP.y * 1.3 ) * 62.0, c = floor( q ), f = fract( q ) - 0.5; float h = wxH( c ), r = 0.16 + 0.24 * h, d = length( f - ( vec2( h, wxH( c + 7.0 ) ) - 0.5 ) * 0.4 );
        float bead = smoothstep( r, r * 0.55, d ) * step( h, 0.35 + 0.5 * wxW ) * wxW * ( 1.0 - smoothstep( 0.25, 0.8, fwidth( q.x ) + fwidth( q.y ) ) );
        vec2 lean = wxGlass ? vec2( 0.0 ) : ( f / r ) * bead * 0.42; normal = normalize( normal + vec3( lean, 0.0 ) );
        #ifdef USE_CLEARCOAT
          clearcoatNormal = normalize( clearcoatNormal + vec3( lean, 0.0 ) );
        #endif
        if ( ! wxGlass ) diffuseColor.rgb *= 1.0 - 0.14 * wxW + 0.2 * bead;      // (drops on see-through glass would show as dark spots from inside: there are none)
      #else
        diffuseColor.rgb *= 1.0 - 0.28 * wet; roughnessFactor *= 1.0 - 0.4 * wet;
      #endif
    }
    if ( wxS > 0.004 ) {
      vec2 at = vWxP.xz + vWxP.y * 0.37; float n = wxN( at * 5.0 ) * 0.6 + wxN( at * 23.0 ) * 0.4;
      float lies = smoothstep( 1.0 - wxS * 0.72, 1.16 - wxS * 0.72, wxUp.y + ( n - 0.5 ) * 0.55 ) * smoothstep( 0.0, 0.12, wxS );
      diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.8, 0.85, 0.93 ) * ( 0.9 + 0.2 * n ), lies ); roughnessFactor = mix( roughnessFactor, 0.92, lies ); metalnessFactor *= 1.0 - lies;
      if ( diffuseColor.a < 0.99 ) diffuseColor.a = mix( diffuseColor.a, 1.0, lies * 0.94 );
      #ifdef WXCAR
        #ifdef USE_CLEARCOAT
          wxLies = lies;
        #endif
      #endif
    }
  }
#endif
` + THREE.ShaderChunk.lights_physical_fragment + `
#if defined( WXCAR ) && defined( USE_CLEARCOAT )
  material.clearcoat *= 1.0 - wxLies;
#endif
`;
  S.fragmentShader = S.fragmentShader.replace("#include <lights_physical_fragment>", "#if defined( WXCAR ) && defined( USE_CLEARCOAT )\n\tfloat wxLies = 0.0;\n\t#endif\n\t#include <lights_physical_fragment>");
}
const mark = (m, on) => { if (!m?.defines || !m.isMeshStandardMaterial || on in m.defines) return; delete m.defines.WXIN; delete m.defines.WXCAR; m.defines[on] = 1; m.needsUpdate = true; };
/** This surface has weather of its own, or none. */
export const sheltered = (...list) => { for (const m of list) mark(m, "WXIN"); };
/** Tells the outside of a car (its paint, and its glass) from the inside. */
export function weatherCar(u) {
  u.body.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) mark(m, m === u.paint || (m.transparent || m.transmission > 0) && /glass|wind/i.test(m.name) ? "WXCAR" : "WXIN"); });
}

/* ---------- the windscreen ---------- */
const BINS = 64;
const VERT = "varying vec2 vAt; void main() { vAt = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const FRAG = `
  uniform vec3 uSky; uniform float uRain, uSnow, uAge, uNow, uFlow, uSince, uHit; uniform vec4 uArm[3], uSweep[3]; uniform sampler2D uWiped; uniform int uArms; varying vec2 vAt;
  ${NOISE}
  vec3 beads(vec2 p, float size, float age, float wait, float s) {                         // drops that have landed since the glass was last wiped: xy how the drop leans, z how much of it is here
    vec2 g = p / size, c = floor(g), f = fract(g) - 0.5; float h = wxH(c + s), k = wxH(c + s + 31.0), r = (0.15 + 0.25 * k * k) * smoothstep(h * wait, h * wait + 0.12, age);
    vec2 q = (f - (vec2(k, wxH(c + s + 11.0)) - 0.5) * 0.45) * vec2(1.0, 0.86); float d = length(q); return r < 0.02 ? vec3(0.0) : vec3(q / r, smoothstep(r, r * 0.78, d)); }
  void main() {
    float age = uAge, edge = 0.0;
    for (int i = 0; i < 3; i++) { if (i >= uArms) break;
      vec2 q = vAt - uArm[i].xy; float r = length(q), a = (atan(q.y, q.x) - uSweep[i].x) * uSweep[i].y; a = mod(a + 3.14159, 6.28318) - 3.14159;
      float f = (a + uSweep[i].z) / (uSweep[i].z + uSweep[i].w); if (f < 0.0 || f > 1.0 || r < uArm[i].z || r > uArm[i].w) { if (f > -0.03 && f < 1.03 && r > uArm[i].z) edge = max(edge, smoothstep(0.03, 0.0, r - uArm[i].w)); continue; }
      age = min(age, texture2D(uWiped, vec2((floor(f * ${BINS - 1}.0) + 0.5) / ${BINS}.0, (float(i) + 0.5) / 3.0)).r); }
    vec3 col = vec3(0.0); float al = 0.0;
    if (uRain > 0.02) {
      float wait = 7.0 / (0.3 + uRain); vec3 b = beads(vAt, 0.021, age, wait, 0.0), b2 = beads(vAt + 3.7, 0.0105, age, wait * 0.7, 50.0); if (b2.z > b.z) b = b2;
      float run = uFlow > 0.5 ? 1.0 : -1.0, lane = floor(vAt.x / 0.034), h = wxH(vec2(lane, 3.0)), y = vAt.y * run + sin(vAt.y * 31.0 + h * 40.0) * 0.004, go = uNow * (0.05 + 0.16 * h + 0.35 * uFlow) + h * 9.0, len = 0.5;      // some grow heavy and run: down when slow, up in the wind
      float head = fract(go / len + wxH(vec2(lane, 9.0))) * len, below = mod(head - mod(y + 10.0, len) + len, len), side = (fract(vAt.x / 0.034) - 0.5) * 0.034 + sin(vAt.y * 24.0 + h * 20.0) * 0.004;
      float trail = smoothstep(0.0035, 0.0015, abs(side)) * smoothstep(0.17, 0.0, below) * step(h, 0.55 * uRain) * smoothstep(0.4, 1.4, age); vec2 hq = vec2(side, below - 0.005) / 0.0062; float drop = smoothstep(1.0, 0.75, length(hq)) * step(h, 0.55 * uRain) * smoothstep(0.4, 1.0, age);
      vec3 w = drop > b.z ? vec3(hq * vec2(1.0, -run), drop) : b;
      float lit = 0.5 - 0.5 * w.y, rim = smoothstep(0.45, 1.0, length(w.xy)); col = uSky * (0.3 + 1.1 * lit * lit + 0.9 * smoothstep(0.35, 0.1, length(w.xy - vec2(-0.3, 0.4)))) * (1.0 - 0.45 * rim); al = w.z * (0.34 + 0.26 * rim) * smoothstep(0.12, 0.3, age);
      float film = max(trail * 0.3, 0.09 * smoothstep(1.2, 8.0, age) + 0.12 * edge * uRain); col = mix(uSky * 0.95, col, clamp(al / (al + film * (1.0 - al) + 0.001), 0.0, 1.0)); al = al + film * (1.0 - al);
    }
    if (uHit > 0.01 && age >= uSince) {                                                      // a burst of road water: gone where a blade has passed since
      vec3 b = beads(vAt + 9.1, 0.052, 9.0, 1.0, 90.0); float on = step(wxH(floor((vAt + 9.1) / 0.052) + 5.0), uHit * 0.8) * b.z, sheet = smoothstep(0.62, 0.8, wxN(vAt * vec2(26.0, 7.0) + uSince * vec2(0.0, 0.7))) * uHit * smoothstep(1.6, 0.1, uSince);
      float k = max(on * 0.55, sheet * 0.6); col = mix(col, uSky * (0.55 + 0.7 * (0.5 - 0.5 * b.y)), k); al = max(al, k);
    }
    if (uSnow > 0.02) {
      vec3 b = beads(vAt + 1.3, 0.03, age, 6.5 / uSnow, 20.0), b2 = beads(vAt + 6.3, 0.016, age, 5.0 / uSnow, 70.0); float n = wxN(vAt * 34.0) * 0.6 + wxN(vAt * 90.0) * 0.4;
      float lay = smoothstep(0.42, 0.72, n * 0.62 + min(age * uSnow / 16.0, 1.0) * 0.72 + edge * 0.35), k = max(max(b.z, b2.z) * (0.45 + 0.4 * n), lay * 0.93);
      col = mix(col, uSky * (1.0 + 0.35 * n), k / max(k + al * (1.0 - k), 0.001)); al = k + al * (1.0 - k);
    }
    if (al < 0.004) discard; gl_FragColor = vec4(min(col, vec3(12.0)), min(al, 0.97));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;
/** A thin skin over the car's windscreen. `glass` is what parts.js found, `arms` its wipers. */
export function makeScreen(model, glass, arms) {
  if (!glass) return null;
  const T = glass.tris, pos = new Float32Array(T.length * 9), at = new Float32Array(T.length * 6), v = new THREE.Vector3(), flat = (p) => { v.copy(p).sub(glass.c); return [v.dot(glass.U), v.dot(glass.V)]; };
  T.forEach((t, i) => [t.A, t.B, t.C].forEach((p, k) => { const q = flat(p); pos.set([p.x + t.N.x * 0.0035, p.y + t.N.y * 0.0035, p.z + t.N.z * 0.0035], i * 9 + k * 3); at.set(q, i * 6 + k * 2); }));
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setAttribute("uv", new THREE.BufferAttribute(at, 2));
  const data = new Float32Array(BINS * 3).fill(60), tex = new THREE.DataTexture(data, BINS, 3, THREE.RedFormat, THREE.FloatType); tex.needsUpdate = true;
  const V4 = () => [0, 1, 2].map(() => new THREE.Vector4()), u = { uSky: { value: new THREE.Color() }, uRain: { value: 0 }, uSnow: { value: 0 }, uAge: { value: 0 }, uNow: { value: 0 }, uFlow: { value: 0 }, uSince: { value: 99 }, uHit: { value: 0 }, uArm: { value: V4() }, uSweep: { value: V4() }, uWiped: { value: tex }, uArms: { value: 0 } };
  const inv = new THREE.Matrix4(), list = arms.slice(0, 3); model.updateMatrixWorld(true); inv.copy(model.matrixWorld).invert();
  list.forEach((w, i) => {
    const hinge = flat(w.pivot.position), m = new THREE.Matrix4(); let far = 0, dir = 0;
    w.pivot.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position; m.multiplyMatrices(inv, o.matrixWorld); for (let k = 0; k < p.count; k += p.count > 3000 ? 5 : 1) { const q = flat(v.fromBufferAttribute(p, k).applyMatrix4(m).clone()), x = q[0] - hinge[0], y = q[1] - hinge[1], r = Math.hypot(x, y); if (r > far) { far = r; dir = Math.atan2(y, x); } } });
    u.uArm.value[i].set(hinge[0], hinge[1], far * 0.1, far * 1.12); u.uSweep.value[i].set(dir, w.sweep * (w.axis.dot(glass.n) < 0 ? -1 : 1), (w.upright ? w.back.max : 0.001) + 0.05, w.go.max + 0.14);
  });
  u.uArms.value = list.length;
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false }));
  {      // where the cabin is, behind the glass
    g.computeBoundingBox(); const b = g.boundingBox, n = glass.n.clone(), k = 1 / Math.max(1e-6, model.getWorldScale(new THREE.Vector3()).x);
    mesh.userData.plane = { at: new THREE.Vector4(n.x, n.y, n.z, -n.dot(glass.c)), room: new THREE.Vector3(Math.max(Math.abs(b.min.x), Math.abs(b.max.x)) + 0.12 * k, b.max.y + 0.06 * k, 2.4 * k) };
  }
  mesh.name = "Weather_on_glass"; mesh.renderOrder = 6; mesh.visible = false; mesh.userData.lamp = true; mesh.castShadow = false; model.add(mesh);
  const last = list.map((w) => w.now || 0); let clear = 9, nextHit = 1;
  /** o: dt, rain, snow (0 to 1, none under a roof), sky, speed, splash (0 to 1: how much road water is about), now */
  mesh.userData.left = 0;      // how much is still on the glass now that nothing more falls: the wipers go on until it is gone
  mesh.userData.update = (o) => {
    const wet = o.rain > 0.12 || o.snow > 0.12; mesh.userData.left = !wet && mesh.visible ? Math.max(u.uRain.value, u.uSnow.value) : 0; clear = wet ? 0 : clear + o.dt;
    mesh.visible = clear < 25 && (wet || u.uRain.value + u.uSnow.value > 0.03); if (!mesh.visible) { u.uAge.value = 0; u.uHit.value = 0; data.fill(0); return; }
    const k = Math.min(1, o.dt * (o.wave ? 8 : wet ? 1.5 : 0.45)); u.uRain.value += (o.rain - u.uRain.value) * k; u.uSnow.value += (o.snow - u.uSnow.value) * k;
    if (!wet) { const off = o.dt / 2.6; u.uRain.value = Math.max(0, u.uRain.value - off); u.uSnow.value = Math.max(0, u.uSnow.value - off); u.uHit.value = Math.max(0, u.uHit.value - off); }      // it has stopped: within five seconds the glass is clear, with the wipers or without
    u.uSky.value.copy(o.sky); u.uNow.value = (u.uNow.value + o.dt) % 900; u.uFlow.value += (Math.min(1, Math.max(0, o.speed - 9) / 30) - u.uFlow.value) * Math.min(1, o.dt * 2); u.uAge.value = Math.min(60, u.uAge.value + (wet ? o.dt : 0));
    for (let i = 0; i < data.length; i++) data[i] = Math.min(60, data[i] + (wet ? o.dt : 0));
    list.forEach((w, i) => { const s = u.uSweep.value[i], b = (a) => Math.round((a + s.z) / (s.z + s.w) * (BINS - 1)), now = w.now || 0; if (Math.abs(now - last[i]) > 1e-4) { const a = b(last[i]), end = w.go.max * 0.94, c = now > end ? BINS - 1 : now < 0.04 && !w.upright ? 0 : b(now); for (let j = Math.max(0, Math.min(a, c)); j <= Math.min(BINS - 1, Math.max(a, c)); j++) data[i * BINS + j] = 0; } last[i] = now; });
    tex.needsUpdate = true; u.uSince.value += o.dt; nextHit -= o.dt; if (o.wave) nextHit = Math.min(nextHit, 0.45);
    if (o.splash > 0.1 && nextHit <= 0) { u.uHit.value = o.splash; u.uSince.value = 0; nextHit = 1.2 + 2.5 * Math.random(); } else if (u.uSince.value > 5) u.uHit.value *= Math.exp(-o.dt);
  };
  return mesh;
}
