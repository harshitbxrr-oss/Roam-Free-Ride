/* Smooth motion for a device that can't draw a full picture for every turn of the screen.
   A full picture is then drawn in several goes. In every turn between, the last full one is laid over anew, dot by dot, to where each thing
   stands now: the ground and the scenery by how the camera moved, each car (with its shadow) by how that car moved. */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const MOST = 10;                                                          // cars followed on their own
const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

export class Between {
  constructor() {
    this.picture = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.deep = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, format: THREE.RGFormat, type: THREE.HalfFloatType });
    this.ready = false; this.poses = []; this.lag = 0; this.last = 0; this.pose = null; this.at = { cam: new THREE.Matrix4(), proj: new THREE.Matrix4(), cars: [] };
    const plain = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT };
    const mats = (n) => Array.from({ length: n }, () => new THREE.Matrix4());
    this.sort = new THREE.ShaderMaterial({ ...plain, uniforms: { tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uN: { value: 0 }, uBox: { value: mats(MOST) }, uHalf: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) }, uSun: { value: new THREE.Vector3() }, uLit: { value: 1 } }, fragmentShader: `
      uniform highp sampler2D tDepth; uniform mat4 uInv, uBox[${MOST}]; uniform vec3 uHalf[${MOST}], uSun; uniform int uN; uniform float uLit; varying vec2 vUv;
      float away(float d) { vec4 p = uInv * vec4(0.0, 0.0, d * 2.0 - 1.0, 1.0); return d >= 1.0 ? 60000.0 : -p.z / p.w; }
      void main() {                                                       // how far each dot is, and which car it belongs to (0: the world)
        float d = 1.0, mine = texture2D(tDepth, vUv).x; vec2 at = vUv, px = 1.0 / vec2(textureSize(tDepth, 0));
        for (int i = 0; i < 9; i++) { vec2 o = vUv + vec2(i % 3 - 1, i / 3 - 1) * px * 2.0; float e = texture2D(tDepth, o).x; if (e < d) { d = e; at = o; } }      // the nearest thing hereabouts: the gaps between leaves go with the leaves
        if (away(mine) < away(d) * 1.12) { d = mine; at = vUv; }          // (on one and the same surface every dot keeps its own distance)
        vec4 p = uInv * vec4(vec3(at, d) * 2.0 - 1.0, 1.0); p /= p.w; float id = 0.0;
        if (d < 1.0 && -p.z < 130.0) for (int i = 0; i < uN; i++) {
          vec3 a = (uBox[i] * p).xyz, h = uHalf[i];
          if (all(lessThan(abs(a), h))) { id = float(i + 1); break; }
          if (uLit > 0.5) {                                            // in its shadow: towards the sun the car is in the way
            vec3 s = (uBox[i] * vec4(uSun, 0.0)).xyz; s = mix(s, vec3(1e-4), vec3(lessThan(abs(s), vec3(1e-4)))); vec3 t0 = (-h - a) / s, t1 = (h - a) / s, lo = min(t0, t1), hi = max(t0, t1);
            float in_ = max(lo.x, max(lo.y, lo.z)), out_ = min(hi.x, min(hi.y, hi.z)); if (in_ > 0.0 && in_ < out_ && in_ < 14.0) { id = float(i + 1); break; }
          }
        }
        gl_FragColor = vec4(1.0 / (d >= 1.0 ? 60000.0 : min(-p.z, 60000.0)), id, 0.0, 1.0);      // (one part in so many: that runs straight along a flat road)
      }` });
    this.lay = new THREE.ShaderMaterial({ ...plain, uniforms: { tPic: { value: this.picture.texture }, tDeep: { value: this.deep.texture }, uTo: { value: mats(MOST + 1) }, uLens: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2() }, uSame: { value: 0 } }, fragmentShader: `
      uniform sampler2D tPic; uniform highp sampler2D tDeep; uniform mat4 uTo[${MOST + 1}]; uniform vec4 uLens; uniform vec2 uRes; uniform float uSame; varying vec2 vUv;
      float near_;
      vec2 deep(vec2 g) { ivec2 n = textureSize(tDeep, 0); vec2 a = texelFetch(tDeep, clamp(ivec2(g * vec2(n)), ivec2(0), n - 1), 0).xy; float b = textureLod(tDeep, g, 0.0).x; return vec2(1.0 / (abs(a.x - b) < a.x * 0.06 ? b : a.x), a.y); }
      vec2 goes(vec2 g, float z, float id) { vec4 c = uTo[int(id + 0.5)] * vec4(((g * 2.0 - 1.0) + uLens.zw) / uLens.xy * z, -z, 1.0); near_ = c.w / z; return c.xy / c.w * 0.5 + 0.5; }
      void main() {
        if (uSame > 0.5) { gl_FragColor = vec4(textureLod(tPic, vUv, 0.0).rgb, 1.0); return; }
        vec2 g = vUv, s = deep(g), q = goes(g, s.x, s.y), best = g; float off = 1e9;
        for (int i = 0; i < 10; i++) {                                    // which dot of the full picture has come to stand here?
          if (near_ < 0.12) g = mix(g, vec2(0.5) - uLens.zw * 0.5, 0.35);  // already behind the camera: look further ahead
          else { float e = length((q - vUv) * uRes); if (e < off) { off = e; best = g; } if (e < 0.4) break; g = clamp(g + (vUv - q) * min(1.0, near_ * near_), 0.0, 1.0); }
          s = deep(g); q = goes(g, s.x, s.y);
        }
        g = best;
        if (off > 2.0) {                                                  // something stood in front here: what the road or the scenery shows at this same spot is the best there is
          vec2 r = deep(vUv); if (r.y < 0.5) g = mix(best, vUv, smoothstep(2.0, 5.0, off));
        }
        gl_FragColor = vec4(textureLod(tPic, g, 0.0).rgb, 1.0);
      }` });
    this.quad = new FullScreenQuad(this.sort);
  }
  setSize(w, h, x, y) { if (this.picture.width !== w || this.picture.height !== h || this.deep.width !== x || this.deep.height !== y) { this.picture.setSize(w, h); this.deep.setSize(x, y); this.ready = false; } this.lay.uniforms.uRes.value.set(w, h); }
  forget() { this.ready = false; this.poses.length = 0; this.lag = 0; this.last = 0; this.pose = null; }
  /** Where the camera and the cars stand at this moment. */
  note(t, camera, cars) {
    const p = this.poses.length > 40 ? this.poses.shift() : { pos: new THREE.Vector3(), turn: new THREE.Quaternion(), proj: new THREE.Matrix4(), cars: new Map() };
    p.t = t; p.pos.copy(camera.position); p.turn.copy(camera.quaternion); p.proj.copy(camera.projectionMatrix); p.cars.clear();
    for (const c of cars) p.cars.set(c.mesh, { pos: c.mesh.position.clone(), turn: c.mesh.quaternion.clone() });
    this.poses.push(p); return p;
  }
  /** The full picture is done: `pose` is where everything stood when it was begun. */
  keep(renderer, world, camera, pose, cars, sun, now) {
    const u = this.sort.uniforms, was = renderer.getRenderTarget(); u.tDepth.value = world.depthTexture; u.uInv.value.copy(camera.projectionMatrixInverse); u.uSun.value.copy(sun).transformDirection(camera.matrixWorldInverse); u.uLit.value = sun.y > 0.1 ? 1 : 0;
    this.cars = cars.slice(0, MOST); u.uN.value = this.cars.length;
    this.cars.forEach((c, i) => { u.uBox.value[i].compose(v.set(0, c.high / 2, 0).applyQuaternion(pose.cars.get(c.mesh).turn).add(pose.cars.get(c.mesh).pos), pose.cars.get(c.mesh).turn, one).invert().multiply(camera.matrixWorld); u.uHalf.value[i].set(c.wide / 2 + 0.12, c.high / 2 + 0.16, c.long / 2 + 0.12); });
    // the sun's direction is told in the camera's own space, and uBox leads from there to the car
    this.quad.material = this.sort; renderer.setRenderTarget(this.deep); this.quad.render(renderer); renderer.setRenderTarget(was);
    this.pose = pose; this.ready = true; const age = now - pose.t; this.lag = this.lag ? this.lag + (age - this.lag) * 0.15 : age;
  }
  /** Everything as it was at time t, between two noted moments. */
  when(t) {
    const L = this.poses, o = this.at; let i = L.length - 1; while (i > 0 && L[i - 1].t >= t) i--; const b = L[i], a = L[Math.max(0, i - 1)], k = a === b ? 1 : Math.min(1, Math.max(0, (t - a.t) / (b.t - a.t || 1)));
    o.cam.compose(v.lerpVectors(a.pos, b.pos, k), qA.slerpQuaternions(a.turn, b.turn, k), one); o.proj.copy(k < 0.5 ? a.proj : b.proj); for (let j = 0; j < 16; j++) o.proj.elements[j] = a.proj.elements[j] + (b.proj.elements[j] - a.proj.elements[j]) * k;
    o.car = (m, to) => { const y = b.cars.get(m), x = a.cars.get(m) || y; return y ? to.compose(v.lerpVectors(x.pos, y.pos, k), qA.slerpQuaternions(x.turn, y.turn, k), one) : null; };
    return o;
  }
  show(renderer, now) {
    const u = this.lay.uniforms, was = renderer.getRenderTarget(), P = this.pose; const t = this.last = Math.max(P.t, Math.min(P.t + 260, Math.max(this.last, now - this.lag * 0.94)));      // (after a hold-up it rather waits than guesses too far)
    const same = Math.abs(t - P.t) < 0.5, o = this.when(t), E = P.proj.elements; u.uSame.value = same ? 1 : 0; u.uLens.value.set(E[0], E[5], E[8], E[9]);
    if (!same) {
      const view = mA.copy(o.cam).invert().premultiply(o.proj).clone(), old = new THREE.Matrix4().compose(P.pos, P.turn, one); u.uTo.value[0].copy(view).multiply(old);
      this.cars.forEach((c, i) => { const now_ = o.car(c.mesh, mB), w = P.cars.get(c.mesh), to = u.uTo.value[i + 1]; if (!now_) { to.copy(u.uTo.value[0]); return; } to.copy(view).multiply(now_).multiply(mA.compose(w.pos, w.turn, one).invert()).multiply(old); });
    }
    this.quad.material = this.lay; renderer.setRenderTarget(null); this.quad.render(renderer); renderer.setRenderTarget(was);
  }
}
const qA = new THREE.Quaternion();

/** Draws one view of the world in several goes, always from the same list of things and from the same standpoint. */
export class InGoes {
  constructor(renderer, scene) { this.r = renderer; this.scene = scene; this.solid = []; this.clear = []; this.glass = []; this.lights = []; this.at = 0; this.mode = 0; }
  list() {
    const L = this.r.renderLists.get(this.scene, 0); if (L.inGoes) return; L.inGoes = true; const sort = L.sort, me = this;
    L.sort = (a, b) => {
      if (!me.mode) return sort(a, b);
      if (me.mode === 1) { sort(a, b); me.take(me.solid, L.opaque); me.take(me.clear, L.transparent); me.take(me.glass, L.transmissive); }
      else { L.opaque.length = L.transparent.length = L.transmissive.length = 0; for (const x of me.now) { me.stand(x.object, x.mw); (x.kind === 0 ? L.opaque : x.kind === 1 ? L.transparent : L.transmissive).push(x); } }
    };
  }
  take(to, from) {
    const kind = to === this.solid ? 0 : to === this.clear ? 1 : 2; to.n = from.length;
    for (let i = 0; i < from.length; i++) { const a = from[i], b = to[i] ||= { mw: new Array(16) }; b.id = a.id; b.object = a.object; b.geometry = a.geometry; b.material = a.material; b.groupOrder = a.groupOrder; b.renderOrder = a.renderOrder; b.z = a.z; b.group = a.group; b.kind = kind; const m = a.object.matrixWorld.elements; for (let k = 0; k < 16; k++) b.mw[k] = m[k]; }
    for (let i = from.length; i < to.length; i++) to[i].object = to[i].geometry = to[i].material = to[i].group = null;
    from.length = 0;
  }
  stand(o, mw) { const m = o.matrixWorld.elements; for (let k = 0; k < 16; k++) m[k] = mw[k]; }
  /** Finds out what is to be seen and draws the shadows. (The matrices must be up to date.) */
  begin(target, camera) {
    const r = this.r, s = this.scene; this.list(); this.lights.length = 0;
    const look = (o) => { if (!o.visible) return; if (o.isLight) this.lights.push({ l: o, mw: o.matrixWorld.elements.slice(), to: o.target?.matrixWorld.elements.slice() }); for (const c of o.children) look(c); }; look(s);
    const up = s.matrixWorldAutoUpdate; s.matrixWorldAutoUpdate = false; this.mode = 1; r.setRenderTarget(target);
    try { r.render(s, camera); } finally { this.mode = 0; s.matrixWorldAutoUpdate = up; r.setRenderTarget(null); } this.at = 0;
  }
  get left() { return this.solid.n - this.at; }
  /** Draws the next `n` things; with the last of them also all that can be seen through. */
  go(target, camera, n) {
    const r = this.r, s = this.scene, end = this.at + n >= this.solid.n; this.now = this.solid.slice(this.at, Math.min(this.solid.n, this.at + n)); this.at += n; if (end) this.now.push(...this.glass.slice(0, this.glass.n), ...this.clear.slice(0, this.clear.n));
    this.now = this.now.filter((x) => x.object && (x.object.parent || x.object === s));
    const kids = s.children, up = s.matrixWorldAutoUpdate, wipe = r.autoClear, sh = r.shadowMap.autoUpdate, sub = this.lights.map((x) => { const c = x.l.children; x.l.children = []; return c; });
    for (const x of this.lights) { this.stand(x.l, x.mw); if (x.to) this.stand(x.l.target, x.to); }
    s.children = this.lights.map((x) => x.l); s.matrixWorldAutoUpdate = false; r.autoClear = false; r.shadowMap.autoUpdate = false; this.mode = 2; r.setRenderTarget(target);
    try { r.render(s, camera); } finally { this.mode = 0; s.children = kids; this.lights.forEach((x, i) => { x.l.children = sub[i]; }); s.matrixWorldAutoUpdate = up; r.autoClear = wipe; r.shadowMap.autoUpdate = sh; r.setRenderTarget(null); this.now = null; }
    return end;
  }
}
