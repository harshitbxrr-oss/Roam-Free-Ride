/* Smooth motion for a device that can't draw a full picture for every turn of the screen.
   A full picture is then drawn in several goes. In every turn between, the last full one is laid over anew, dot by dot, to where each thing
   stands now: the ground and the scenery by how the camera moved, each car by how that car moved. The road always stays where it is. It is drawn
   without the shadows of the nearest cars, which are laid on it anew in every turn, where each car stands; and what those cars hide is put by
   before they are drawn, so that the road that comes out from under them is the real one. */
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";

const MOST_TURN = 0.07;                                                   // how far one full picture may be turned (radians)
const MOST = 10;                                                          // cars followed on their own
const VERT = `varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const NEAR = 3;                                                           // cars whose shadows are followed on their own
/** How far a place (its spot in the shadows' picture: q) lies in the shade of what that picture holds. */
const SHADE = `\n#include <packing>
      uniform float uSpan;
      float shadeIn(highp sampler2D m, vec3 q) {
        if (any(lessThan(q.xy, vec2(0.0))) || any(greaterThan(q.xy, vec2(1.0)))) return 0.0;
        ivec2 n = textureSize(m, 0); vec2 at = q.xy * vec2(n) - 0.5, f = fract(at); float r = 0.0;
        for (int k = 0; k < 4; k++) { ivec2 o = ivec2(k % 2, k / 2); vec2 w = mix(1.0 - f, f, vec2(o)); if ((q.z - unpackRGBAToDepth(texelFetch(m, clamp(ivec2(floor(at)) + o, ivec2(0), n - 1), 0))) * uSpan > 0.12) r += w.x * w.y; }      // the four dots round it, each by its share, so that the edge is smooth
        return r;
      }`;
const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1);

export class Between {
  constructor() {
    this.picture = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
    this.deep = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, format: THREE.RGFormat, type: THREE.HalfFloatType });
    // What the nearest cars hide: the picture as it stood before they were drawn (raw), and the same finished like the rest (under). Only the part round them is kept.
    this.raw = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType }); this.under = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false }); this.rect = new THREE.Vector4(); this.copy = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, toneMapped: false, blending: THREE.NoBlending, vertexShader: VERT, uniforms: { tIn: { value: null } }, fragmentShader: "uniform sampler2D tIn; varying vec2 vUv; void main() { gl_FragColor = textureLod(tIn, vUv, 0.0); }" });
    this.ready = false; this.poses = []; this.lag = 0; this.last = 0; this.pose = null; this.at = { cam: new THREE.Matrix4(), proj: new THREE.Matrix4(), cars: [] };
    const plain = { depthTest: false, depthWrite: false, toneMapped: false, vertexShader: VERT };
    const mats = (n) => Array.from({ length: n }, () => new THREE.Matrix4());
    this.sort = new THREE.ShaderMaterial({ ...plain, uniforms: { tDepth: { value: null }, uInv: { value: new THREE.Matrix4() }, uN: { value: 0 }, uBox: { value: mats(MOST) }, uHalf: { value: Array.from({ length: MOST }, () => new THREE.Vector3()) }, }, fragmentShader: `
      uniform highp sampler2D tDepth; uniform mat4 uInv, uBox[${MOST}]; uniform vec3 uHalf[${MOST}]; uniform int uN; varying vec2 vUv;
      float away(float d) { vec4 p = uInv * vec4(0.0, 0.0, d * 2.0 - 1.0, 1.0); return d >= 1.0 ? 60000.0 : -p.z / p.w; }
      void main() {                                                       // how far each dot is, and which car it belongs to (0: the world)
        float d = 1.0, mine = texture2D(tDepth, vUv).x; vec2 at = vUv, px = 1.0 / vec2(textureSize(tDepth, 0));
        for (int i = 0; i < 9; i++) { vec2 o = vUv + vec2(i % 3 - 1, i / 3 - 1) * px * 2.0; float e = texture2D(tDepth, o).x; if (e < d) { d = e; at = o; } }      // the nearest thing hereabouts: the gaps between leaves go with the leaves
        if (away(mine) < away(d) * 1.12) { d = mine; at = vUv; }          // (on one and the same surface every dot keeps its own distance)
        vec4 p = uInv * vec4(vec3(at, d) * 2.0 - 1.0, 1.0); p /= p.w; float id = 0.0;
        if (d < 1.0 && -p.z < 130.0) for (int i = 0; i < uN; i++) {
          vec3 a = (uBox[i] * p).xyz, h = uHalf[i];
          if (all(lessThan(abs(a), h)) && a.y > -h.y + 0.2) { id = float(i + 1); break; }      // (not the road under it)
        }
        gl_FragColor = vec4(1.0 / (d >= 1.0 ? 60000.0 : min(-p.z, 60000.0)), id, 0.0, 1.0);      // (one part in so many: that runs straight along a flat road)
      }` });
    const three = (make) => ({ value: Array.from({ length: NEAR }, make) }), M4 = () => new THREE.Matrix4(), V3 = () => new THREE.Vector3(), blank = new THREE.DataTexture(new Uint8Array([255, 255, 255, 255]), 1, 1); blank.needsUpdate = true;
    this.edges = { value: new THREE.Vector4(1, 1, 0, 0) }; this.tone = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false, type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); this.toned = false;      // how dark the road is in the shade beside the road in the sun, as measured in the picture itself
    const own = this.own = { tShade: { value: blank }, tCars: { value: blank }, uM: three(M4), uW: { value: M4() }, uH: three(V3), uS: three(V3), uSpan: { value: 399 }, uA: three(M4), uCars: { value: 0 }, uLit: { value: 0 } };      // tShade: the shadows of everything but the nearest cars; tCars: theirs this.blank = blank;
    this.weigh = new THREE.ShaderMaterial({ ...plain, transparent: true, uniforms: { ...own, tPic: { value: this.picture.texture }, tDeep: { value: this.deep.texture }, uOut: { value: M4() }, uOld: { value: M4() }, uLens: { value: new THREE.Vector4() } }, fragmentShader: `
      uniform sampler2D tPic; uniform highp sampler2D tDeep, tShade; uniform mat4 uOut, uW, uOld; uniform vec3 uH[${NEAR}]; uniform vec4 uLens; ${SHADE}
      void main() {
        vec4 dark = vec4(0.0), lit = vec4(0.0);
        for (int i = 0; i < 420; i++) {                                   // places on the road round your car: some in the shade of trees and rails, some in the sun
          vec3 p = vec3((float(i % 21) - 10.0) * 0.55, -uH[0].y + 0.17, (float(i / 21) - 13.0) * 1.9); vec3 c = (uOut * vec4(p, 1.0)).xyz; if (c.z > -0.5) continue;
          vec2 g = (c.xy / -c.z * uLens.xy - uLens.zw) * 0.5 + 0.5; if (any(lessThan(g, vec2(0.01))) || any(greaterThan(g, vec2(0.99)))) continue;
          vec2 d = textureLod(tDeep, g, 0.0).xy; if (d.y > 0.01 || abs(d.x * -c.z - 1.0) > 0.03) continue;
          float s = shadeIn(tShade, (uW * uOld * vec4(c, 1.0)).xyz); vec4 col = vec4(textureLod(tPic, g, 0.0).rgb, 1.0); if (s > 0.97) dark += col; else if (s < 0.03) lit += col;
        }
        vec3 t_ = clamp((dark.rgb / max(dark.a, 1.0)) / max(lit.rgb / max(lit.a, 1.0), vec3(0.004)), 0.2, 1.0);
        gl_FragColor = dark.a > 11.5 && lit.a > 11.5 && t_.b > t_.r * 1.08 && t_.r < 0.8 ? vec4(t_, 0.25) : vec4(0.0);      // (shade out of doors is bluer than the sun: anything else, as by lamplight in a tunnel, is not it)
      }` });
    this.lay = new THREE.ShaderMaterial({ ...plain, uniforms: { ...own, tTone: { value: this.tone.texture }, tUnder: { value: this.under.texture }, uRect: this.edges, uB: three(M4), uO: three(M4), uFloor: three(() => new THREE.Vector4()), uBack: three(V3), uFrom: { value: M4() }, uOld: { value: M4() }, uLensNow: { value: new THREE.Vector4() }, tPic: { value: this.picture.texture }, tDeep: { value: this.deep.texture }, uTo: { value: mats(MOST + 1) }, uLens: { value: new THREE.Vector4() }, uRes: { value: new THREE.Vector2() }, uSame: { value: 0 } }, fragmentShader: `
      uniform sampler2D tPic, tUnder; uniform vec4 uRect; uniform highp sampler2D tDeep; uniform mat4 uTo[${MOST + 1}]; uniform vec4 uLens, uLensNow, uFloor[${NEAR}]; uniform vec2 uRes; uniform float uSame, uLit; uniform highp sampler2D tShade, tCars; uniform mat4 uA[${NEAR}], uB[${NEAR}], uM[${NEAR}], uFrom, uW, uOld; uniform vec3 uH[${NEAR}], uS[${NEAR}]; uniform mat4 uO[${NEAR}]; uniform vec3 uBack[${NEAR}]; uniform int uCars; uniform sampler2D tTone; varying vec2 vUv; ${SHADE}
      float near_;
      float beside(int i, vec3 p) { vec2 h = uH[i].xz - vec2(0.38, 0.42), d = max(abs(p.xz) - h, 0.0); float r = 1.0 - smoothstep(0.0, 0.42, length(d)); return r * r; }      // 1 under a car, 0 a hand's breadth outside
      vec2 deep(vec2 g) { ivec2 n = textureSize(tDeep, 0); vec2 a = texelFetch(tDeep, clamp(ivec2(g * vec2(n)), ivec2(0), n - 1), 0).xy; float b = textureLod(tDeep, g, 0.0).x; return vec2(1.0 / (abs(a.x - b) < a.x * 0.06 ? b : a.x), a.y); }
      vec2 goes(vec2 g, float z, float id) { vec4 c = uTo[int(id + 0.5)] * vec4(((g * 2.0 - 1.0) + uLens.zw) / uLens.xy * z, -z, 1.0); near_ = c.w / z; return c.xy / c.w * 0.5 + 0.5; }
      bool lands(vec2 p, float z) {      // is what stood here at distance z really found when the picture is laid at p?
        vec2 g = p, s = deep(g), q; for (int i = 0; i < 4; i++) { q = goes(g, s.x, s.y); if (near_ < 0.12) return false; g = clamp(g + (p - q) * min(1.0, near_ * near_), 0.0, 1.0); s = deep(g); }
        q = goes(g, s.x, s.y); return s.y < 0.5 && s.x < z * 1.35 && s.x > z * 0.7 && length((q - p) * uRes) < 3.0; }
      void main() {
        vec2 g = vUv, s = deep(g), q = goes(g, s.x, s.y), best = g; float off = 1e9; int hid = -1;
        if (uSame > 0.5) off = 0.0; else for (int i = 0; i < 10; i++) {
          if (s.y > 0.5) hid = int(s.y + 0.5) - 1;                                    // which dot of the full picture has come to stand here?
          if (near_ < 0.12) g = mix(g, vec2(0.5) - uLens.zw * 0.5, 0.35);  // already behind the camera: look further ahead
          else { float e = length((q - vUv) * uRes); if (e < off) { off = e; best = g; } if (e < 0.4) break; g = clamp(g + (vUv - q) * min(1.0, near_ * near_), 0.0, 1.0); }
          s = deep(g); q = goes(g, s.x, s.y);
        }
        if (uSame < 0.5 && off < 2.0) {                                    // the search ends on what lies behind; a sign or a trunk in front of it, which moves faster, may belong here instead
          vec2 way_ = best - vUv; float far_ = deep(best).x * 0.85, px_ = length(way_ * uRes);
          if (px_ > 3.0 && deep(best).y < 0.5) for (int k = 0; k < 3; k++) {
            vec2 e = best + way_ * (k == 0 ? 0.45 : k == 1 ? 1.0 : 1.9); if (any(lessThan(e, vec2(0.003))) || any(greaterThan(e, vec2(0.997)))) break;
            vec2 d = deep(e); if (d.y > 0.5 || d.x > far_) continue;
            bool ok_ = true; for (int j = 0; j < 2; j++) { vec2 to_ = goes(e, d.x, d.y); if (near_ < 0.12) { ok_ = false; break; } e += vUv - to_; d = deep(e); if (d.y > 0.5 || d.x > far_) { ok_ = false; break; } }
            if (!ok_ || length((goes(e, d.x, d.y) - vUv) * uRes) > 0.8) continue;
            vec2 rim_ = 3.0 / uRes; if (deep(e + vec2(rim_.x, 0.0)).x > d.x * 1.12 || deep(e - vec2(rim_.x, 0.0)).x > d.x * 1.12) continue;      // (its very edge carries the colour of what is behind)
            best = e; break;
          }
        }
        g = best; vec2 at = deep(g); vec3 there = vec3(0.0), from = vec3(0.0); vec2 as_ = g; float soft_ = 1.0; bool road = false, fill = false, below = false, guess = false;      // there: this piece of road in the full picture's own space; from: where its picture is taken
        if (off > 2.0) {                                                  // something stood in front of it
          if (hid >= 0 && hid < uCars) {                                  // a car
            vec3 ray = vec3((vUv * 2.0 - 1.0 + uLensNow.zw) / uLensNow.xy, -1.0); float t = -uFloor[hid].w / dot(uFloor[hid].xyz, ray);
            if (t > 0.0 && t < 60.0) { there = (uFrom * vec4(ray * t, 1.0)).xyz; fill = all(lessThan(abs((uB[hid] * vec4(there, 1.0)).xz), vec2(9.0, 16.0))); }
          }
          else if (uCars > 0 && vUv.y < 0.45) {                            // it lay below the picture: the road a little farther on is laid there
            vec3 ray = vec3((vUv * 2.0 - 1.0 + uLensNow.zw) / uLensNow.xy, -1.0); float t = -uFloor[0].w / dot(uFloor[0].xyz, ray);
            if (t > 0.0 && t < 20.0) { there = (uFrom * vec4(ray * t, 1.0)).xyz; for (int k = 1; k < 8; k++) {
              from = there - uBack[0] * float(k) * 1.1; if (from.z > -0.4) continue; vec2 e = (from.xy / -from.z * uLens.xy - uLens.zw) * 0.5 + 0.5; if (any(lessThan(e, vec2(0.002))) || any(greaterThan(e, vec2(0.998)))) continue;
              vec2 r = deep(e); if (r.y < 0.5 && abs(r.x / -from.z - 1.0) < 0.06) { g = e; road = true; } else if (r.y > 0.5 && all(greaterThan(e, uRect.xy)) && all(lessThan(e, uRect.zw))) { g = e; road = below = true; } break; } }
          }
          if (!fill && !road) { guess = true; vec2 r = deep(vUv); bool got_ = false; if (r.y < 0.5) {
              vec2 m_ = goes(vUv, r.x, r.y) - vUv; if (r.y > 0.1 && near_ > 0.12 && length(m_ * uRes) > 1.5) for (int k = 1; k < 34; k++) {      // a sign stood here and has moved on (m_; it is set down anew by itself): what is just beside it at the same height
                vec2 e = vUv + vec2(float((k + 1) / 2) * (k % 2 == 0 ? 11.0 : -11.0) / uRes.x, 0.0); if (e.x < 0.002 || e.x > 0.998) continue; vec2 c_ = deep(e); if (c_.y < 0.1) { g = e; got_ = true; guess = false; break; } }
              else if (near_ > 0.12 && length(m_ * uRes) > 1.5) {      // the trailing edge of something wide enough to be seen for certain in its new place: what is beside it, on the side it has left
                vec2 a_ = deep(clamp(vUv + m_, 0.001, 0.999)), b_ = deep(clamp(vUv + m_ * 0.5, 0.001, 0.999)); if (a_.y < 0.5 && a_.x < r.x * 1.5 && b_.x < r.x * 1.3 && lands(vUv + m_, r.x)) for (int k = 1; k < 17; k++) {
                  vec2 e = vUv - vec2((m_.x < 0.0 ? -1.0 : 1.0) * float(k) * max(3.0 / uRes.x, abs(m_.x) * 0.12), 0.0); if (e.x < 0.002 || e.x > 0.998) break; vec2 c_ = deep(e); if (c_.y < 0.5 && c_.x > r.x * 1.15) { g = e; got_ = true; guess = false; break; } } }
              if (!got_) g = mix(best, vUv, smoothstep(2.0, 5.0, off)); } at = deep(g); }      // what the scenery shows at this same spot is the best there is
        } else if (at.y < 0.5 && at.x < 45.0) {
          road = true; there = from = vec3((g * 2.0 - 1.0 + uLens.zw) / uLens.xy * at.x, -at.x);
          for (int i = 0; i < uCars; i++) { vec3 a = (uA[i] * vec4(there, 1.0)).xyz; if (a.y < -uH[i].y + 0.4 && all(lessThan(abs(a.xz), uH[i].xz + 0.3))) { fill = true; vec2 o_ = abs(a.xz) - uH[i].xz; soft_ = min(soft_, 1.0 - smoothstep(-0.15, 0.28, max(o_.x, o_.y))); } }      // close under a car, where its dark lay: from the picture without it
        }
        if (fill) {                                                       // the road as it was seen before the cars were drawn
          vec2 e = (there.xy / -there.z * uLens.xy - uLens.zw) * 0.5 + 0.5; if (there.z < -0.4 && all(greaterThan(e, uRect.xy)) && all(lessThan(e, uRect.zw))) { from = there; g = e; road = below = true; }
        }
        if (fill && !below) for (int k = 0; k < 8; k++) {                 // (outside of what was put by:) filled in with the road a little way behind the car; that piece stays as still as the rest
          from = there + uBack[hid] * float(k) * 1.7; if ((uA[hid] * vec4(from, 1.0)).z < uH[hid].z + 0.55) continue;
          if (from.z > -0.4) break; vec2 e = (from.xy / -from.z * uLens.xy - uLens.zw) * 0.5 + 0.5; if (any(lessThan(e, vec2(0.002))) || any(greaterThan(e, vec2(0.998)))) continue;
          vec2 r = deep(e); if (r.y < 0.5 && abs(r.x / -from.z - 1.0) < 0.05) { g = e; road = true; break; }
        }
        vec3 col = (below ? textureLod(tUnder, g, 0.0) : textureLod(tPic, g, 0.0)).rgb; if (below && soft_ < 1.0) col = mix(textureLod(tPic, as_, 0.0).rgb, col, soft_);      // (no edge between the two)
        if (guess && !road) {                                             // nobody has seen this spot yet: the few dots about it, evenly mixed, instead of single ones strewn over it
          vec3 all_ = vec3(0.0); float n_ = 0.0;
          for (int k = 0; k < 6; k++) { float t_ = float(k) * 2.4; vec2 e = clamp(vUv + vec2(cos(t_), sin(t_)) * (1.0 + 0.5 * float(k)) / uRes, 0.001, 0.999), d_ = deep(e); float w_ = d_.y > 0.5 ? 0.02 : 1.0; all_ += textureLod(tPic, e, 0.0).rgb * w_; n_ += w_; }
          col = mix(col, all_ / n_, smoothstep(2.0, 4.0, off));
        }
        if (road) {                                                       // the shadows of the cars go with the cars, over a road that does not
          float now_ = 0.0, close = 0.0;
          for (int i = 0; i < uCars; i++) {
            vec3 b = (uB[i] * vec4(there, 1.0)).xyz; if (dot(b.xz, b.xz) > 400.0) continue;
            if (uLit > 0.5) {
              vec3 h = uH[i] + 0.3, s = mix(uS[i], vec3(1e-4), vec3(lessThan(abs(uS[i]), vec3(1e-4)))), t0 = (-h - b) / s, t1 = (h - b) / s, lo = min(t0, t1), hi = max(t0, t1);
              if (max(lo.x, max(lo.y, lo.z)) < min(hi.x, min(hi.y, hi.z)) && min(hi.x, min(hi.y, hi.z)) > 0.0) now_ = max(now_, shadeIn(tCars, (uM[i] * vec4(b, 1.0)).xyz));
            }
            if (b.y < -uH[i].y + 0.5) close = max(close, beside(i, b));
          }
          col *= 1.0 - 0.72 * close;                                      // the dark close under them
          if (now_ > 0.0) col *= mix(vec3(1.0), texelFetch(tTone, ivec2(0), 0).rgb, now_ * (1.0 - shadeIn(tShade, (uW * uOld * vec4(there, 1.0)).xyz)));      // and so does their shadow (where no tree has taken the sun already)
        }
        gl_FragColor = vec4(col, 1.0); gl_FragDepth = at.y > 0.5 && !fill && !road && !guess ? 0.0 : 1.0;      // (a car hides the signs set down afterwards)
      }` });
    this.lay.depthTest = this.lay.depthWrite = true; this.lay.depthFunc = THREE.AlwaysDepth;
    /* Signs and posts are too thin for the search: they are set down anew in every turn, each in its right place and shape, with the colours they have in the full picture. */
    this.thinU = { tPic: { value: this.picture.texture }, tDeep: { value: this.deep.texture }, uNow: { value: M4() }, uThen: { value: M4() }, uEye: { value: M4() } }; this.thinMats = new Map(); this.thinScene = new THREE.Scene(); this.thinScene.matrixWorldAutoUpdate = false; this.thinCam = new THREE.Camera(); this.thin = null;
    /* In the picture of distances their places are marked (0.25), so that what they leave behind can be told from everything else. */
    this.mark = new THREE.ShaderMaterial({ uniforms: { uThen: this.thinU.uThen, uEye: this.thinU.uEye, tDepth: this.sort.uniforms.tDepth, uInv: this.sort.uniforms.uInv }, side: THREE.DoubleSide, toneMapped: false, depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, vertexShader: `
      uniform mat4 uThen, uEye; varying vec4 vThen; varying float vFar;
      void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position + normal * 0.05 + vec3((uv - 0.5) * 0.14, 0.0), 1.0); vThen = gl_Position = uThen * w; vFar = -(uEye * w).z; }`, fragmentShader: `
      uniform highp sampler2D tDepth; uniform mat4 uInv; varying vec4 vThen; varying float vFar;
      void main() {
        vec2 g = vThen.xy / vThen.w * 0.5 + 0.5; vec4 p = uInv * vec4(vec3(g, textureLod(tDepth, g, 0.0).x) * 2.0 - 1.0, 1.0); if (-p.z / p.w < vFar * 0.95) discard;      // hidden by something in front
        gl_FragColor = vec4(0.0, 0.25, 0.0, 0.0);
      }` });
    this.markScene = new THREE.Scene(); this.markScene.matrixWorldAutoUpdate = false; this.markScene.overrideMaterial = this.mark;
    this.quad = new FullScreenQuad(this.sort);
  }
  setSize(w, h, x, y) { if (this.picture.width !== w || this.picture.height !== h || this.deep.width !== x || this.deep.height !== y) { this.picture.setSize(w, h); this.under.setSize(w, h); this.raw.setSize(x, y); this.deep.setSize(x, y); this.ready = false; } this.lay.uniforms.uRes.value.set(w, h); }
  forget() { this.ready = false; this.poses.length = 0; this.lag = 0; this.last = 0; this.pose = null; }
  /** Its programs are asked for while the loading screen is up: made at the first turn that wants them, the biggest would hold the drive up for seconds. Gives the promises. */
  ask(renderer, camera, maps) {
    const was = renderer.getRenderTarget(), quad = new THREE.PlaneGeometry(2, 2), all = [], one = (m, rt, many) => { const o = many ? new THREE.InstancedMesh(quad, m, 1) : new THREE.Mesh(quad, m), s = new THREE.Scene(); s.add(o); renderer.setRenderTarget(rt); all.push(renderer.compileAsync(s, camera).catch(() => {})); };
    one(this.sort, this.deep); one(this.weigh, this.tone); one(this.copy, this.raw); one(this.lay, null); for (const m of [null, ...maps]) one(this.thinMat(m), null, true); one(this.mark, this.deep, true); renderer.setRenderTarget(was); return all;
  }
  /** And each is used once, still out of sight. */
  tryOut(renderer) { const was = renderer.getRenderTarget(); for (const [m, rt] of [[this.sort, this.deep], [this.weigh, this.tone], [this.copy, this.raw], [this.lay, null]]) { this.quad.material = m; renderer.setRenderTarget(rt); this.quad.render(renderer); } renderer.setRenderTarget(was); this.ready = false; this.toned = false; }
  thinMat(map) {
    let m = this.thinMats.get(map); if (m) return m; m = new THREE.ShaderMaterial({ uniforms: { ...this.thinU, tMap: { value: map } }, defines: map ? { CUT: "" } : {}, side: THREE.DoubleSide, toneMapped: false, depthWrite: false, vertexShader: `
      uniform mat4 uNow, uThen, uEye; varying vec4 vThen; varying float vFar; varying vec2 vAt;
      void main() { vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.0); vThen = uThen * w; vFar = -(uEye * w).z; vAt = uv; gl_Position = uNow * w; gl_Position.z = 0.0; }`, fragmentShader: `
      uniform sampler2D tPic, tMap; uniform highp sampler2D tDeep; varying vec4 vThen; varying float vFar; varying vec2 vAt;
      void main() {
        #ifdef CUT
        if (texture2D(tMap, vAt).a < 0.5) discard;
        #endif
        if (vThen.w < 0.2 || vFar < 0.2) discard; vec2 g = vThen.xy / vThen.w * 0.5 + 0.5; if (any(lessThan(g, vec2(0.001))) || any(greaterThan(g, vec2(0.999)))) discard;
        vec2 d = textureLod(tDeep, g, 0.0).xy; if (d.y > 0.5 || abs(d.x * vFar - 1.0) > 0.04) discard;      // something else stood in front of it there
        gl_FragColor = vec4(textureLod(tPic, g, 0.0).rgb, 1.0);
      }` });
    this.thinMats.set(map, m); return m;
  }
  gather(kids) {
    const list = this.thin?.() || []; kids.length = 0;
    for (const o of list) { const s = o.userData.thinOwn ||= Object.assign(new THREE.InstancedMesh(o.geometry, this.thinMat(o.userData.thin === true ? null : o.userData.thin), o.count), { frustumCulled: false, instanceMatrix: o.instanceMatrix }); s.count = o.count; s.matrixWorld.copy(o.matrixWorld); kids.push(s); }
    return kids.length;
  }
  from(P) { const u = this.thinU; u.uEye.value.compose(P.pos, P.turn, one).invert(); u.uThen.value.multiplyMatrices(P.seen || P.proj, u.uEye.value); }
  over(renderer, scene, to) { const auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.autoClear = renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(to); renderer.render(scene, this.thinCam); renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh; }
  setThin(renderer, now, P) {      // now: from the world to the screen as it is to be shown
    if (!this.gather(this.thinScene.children)) return; this.thinU.uNow.value.copy(now); this.from(P); this.over(renderer, this.thinScene, null);
  }
  /** Where the camera and the cars stand at this moment. */
  note(t, camera, cars) {
    const p = this.poses.length > 40 ? this.poses.shift() : { pos: new THREE.Vector3(), turn: new THREE.Quaternion(), proj: new THREE.Matrix4(), cars: new Map() };
    p.t = t; p.seen = null; p.most = 0; p.pos.copy(camera.position); p.turn.copy(camera.quaternion); p.proj.copy(camera.projectionMatrix); p.cars.clear();
    for (const c of cars) p.cars.set(c.mesh, { pos: c.mesh.position.clone(), turn: c.mesh.quaternion.clone() });
    this.poses.push(p); return p;
  }
  /** The part of the picture round the nearest cars, as [left, bottom, right, top] from 0 to 1. */
  around(camera, pose, cars) {
    const R = this.rect.set(1, 1, 0, 0); mA.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
    for (const c of cars.slice(0, NEAR)) for (let i = 0; i < 8; i++) {
      v.set((i & 1 ? 1 : -1) * (c.wide / 2 + 0.7), i & 2 ? c.high + 0.2 : -0.1, (i & 4 ? 1 : -1) * (c.long / 2 + 0.7)).applyQuaternion(pose.cars.get(c.mesh).turn).add(pose.cars.get(c.mesh).pos); foot.copy(v).applyMatrix4(camera.matrixWorldInverse); if (foot.z > -0.3) { if (c.d < 0) R.set(0, 0, 1, 1); continue; }
      v.applyMatrix4(mA); const x = v.x * 0.5 + 0.5, y = v.y * 0.5 + 0.5; R.set(Math.min(R.x, x), Math.min(R.y, y), Math.max(R.z, x), Math.max(R.w, y));
    }
    R.set(Math.max(0, R.x), Math.max(0, R.y), Math.min(1, R.z), Math.min(1, R.w)); return R.z > R.x && R.w > R.y ? R : null;
  }
  /** Everything but the cars has been drawn into `world`: the part round them is put by. */
  putBy(renderer, world, camera, pose, cars) {      // (pose: where they stand in this picture; by now they are farther on)
    this.has = !!this.around(camera, pose, cars); if (!this.has || this.raw.width !== world.width) { this.has = false; return; }
    this.part(this.raw); const was = renderer.getRenderTarget(); this.copy.uniforms.tIn.value = world.texture; this.quad.material = this.copy; renderer.setRenderTarget(this.raw); this.quad.render(renderer); renderer.setRenderTarget(was);
  }
  /** Only this part of a picture is to be written. */
  part(rt) { const R = this.rect, w = rt.width, h = rt.height, x = Math.floor(R.x * w), y = Math.floor(R.y * h); rt.scissor.set(x, y, Math.ceil(R.z * w) - x, Math.ceil(R.w * h) - y); rt.scissorTest = true; }
  /** The shadows for the picture now begun have just been drawn: where the cars stood then. */
  shade(sun, maps, pose, cars) {
    const own = this.own; own.uLit.value = maps && sun.castShadow && sun.intensity > 0.05 ? 1 : 0; own.tShade.value = maps?.[0].texture || this.blank; own.tCars.value = maps?.[2].texture || this.blank; if (!maps) return; own.uW.value.copy(sun.shadow.matrix);
    own.uSpan.value = sun.shadow.camera.far - sun.shadow.camera.near;
    cars.slice(0, NEAR).forEach((c, i) => { const w = pose.cars.get(c.mesh); mA.compose(v.set(0, c.high / 2, 0).applyQuaternion(w.turn).add(w.pos), w.turn, one); own.uM.value[i].copy(sun.shadow.matrix).multiply(mA); });
  }
  /** The full picture is done: `pose` is where everything stood when it was begun. */
  keep(renderer, world, camera, pose, cars, sun, now) {
    const u = this.sort.uniforms, was = renderer.getRenderTarget(); u.tDepth.value = world.depthTexture; u.uInv.value.copy(camera.projectionMatrixInverse);
    this.cars = cars.slice(0, MOST); u.uN.value = this.cars.length;
    this.cars.forEach((c, i) => { u.uBox.value[i].compose(v.set(0, c.high / 2, 0).applyQuaternion(pose.cars.get(c.mesh).turn).add(pose.cars.get(c.mesh).pos), pose.cars.get(c.mesh).turn, one).invert().multiply(camera.matrixWorld); u.uHalf.value[i].set(c.wide / 2 + 0.12, c.high / 2 + 0.16, c.long / 2 + 0.12); });
    const own = this.own; own.uCars.value = Math.min(NEAR, this.cars.length);
    for (let i = 0; i < own.uCars.value; i++) { own.uA.value[i].copy(u.uBox.value[i]); this.lay.uniforms.uO.value[i].copy(u.uBox.value[i]).invert(); own.uH.value[i].copy(u.uHalf.value[i]); own.uS.value[i].copy(sun).normalize().applyQuaternion(qA.copy(pose.cars.get(this.cars[i].mesh).turn).invert()); }
    this.quad.material = this.sort; renderer.setRenderTarget(this.deep); this.quad.render(renderer); if (this.gather(this.markScene.children)) { this.from(pose); this.over(renderer, this.markScene, this.deep); }
    if (this.has) this.edges.value.copy(this.rect).add(edge.set(0.002, 0.002, -0.002, -0.002)); else this.edges.value.set(1, 1, 0, 0);
    if (own.uLit.value && own.uCars.value) { const w = this.weigh.uniforms, E = camera.projectionMatrix.elements, auto = renderer.autoClear; w.uOut.value.copy(own.uA.value[0]).invert(); w.uOld.value.compose(pose.pos, pose.turn, one); w.uLens.value.set(E[0], E[5], E[8], E[9]); renderer.setRenderTarget(this.tone); if (!this.toned) { const c = renderer.getClearColor(new THREE.Color()), k = renderer.getClearAlpha(); renderer.setClearColor(new THREE.Color().setRGB(0.45, 0.56, 0.78), 1); renderer.clear(); renderer.setClearColor(c, k); this.toned = true; } renderer.autoClear = false; this.quad.material = this.weigh; this.quad.render(renderer); renderer.autoClear = auto; }
    renderer.setRenderTarget(was);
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
    const u = this.lay.uniforms, was = renderer.getRenderTarget(), P = this.pose; let t = Math.max(P.t, Math.min(P.t + 260, Math.max(this.last, now - this.lag * 0.94)));
    for (const p of this.poses) if (p.t > P.t && p.t <= t && p.turn.angleTo(P.turn) > (P.most || MOST_TURN)) { t = p.t; break; }      // in a hard turn too much comes into view that the last full picture never saw: it is only turned so far, and the next one takes over
    this.last = t;      // (after a hold-up it rather waits than guesses too far)
    const same = Math.abs(t - P.t) < 0.5 && !P.seen, o = this.when(t), E = (P.seen || P.proj).elements; u.uSame.value = same ? 1 : 0; u.uLens.value.set(E[0], E[5], E[8], E[9]);
    u.uOld.value.compose(P.pos, P.turn, one);
    let world = null; {
      const view = mA.copy(o.cam).invert().premultiply(o.proj).clone(), old = new THREE.Matrix4().compose(P.pos, P.turn, one); world = view; u.uTo.value[0].copy(view).multiply(old);
      this.cars.forEach((c, i) => { const now_ = o.car(c.mesh, mB), w = P.cars.get(c.mesh), to = u.uTo.value[i + 1]; if (!now_) { to.copy(u.uTo.value[0]); return; } to.copy(view).multiply(now_).multiply(mA.compose(w.pos, w.turn, one).invert()).multiply(old); });
      const N = o.proj.elements, back = new THREE.Matrix4().copy(old).invert(), V = new THREE.Matrix4().copy(o.cam).invert(); u.uLensNow.value.set(N[0], N[5], N[8], N[9]); u.uFrom.value.copy(back).multiply(o.cam);
      for (let i = 0; i < this.own.uCars.value; i++) {
        const c = this.cars[i], here = o.car(c.mesh, mB) || mB.compose(P.cars.get(c.mesh).pos, P.cars.get(c.mesh).turn, one); u.uBack.value[i].setFromMatrixColumn(here, 2).transformDirection(back);
        v.setFromMatrixColumn(here, 1).transformDirection(V); u.uFloor.value[i].set(v.x, v.y, v.z, -v.dot(foot.setFromMatrixPosition(here).applyMatrix4(V)));
        u.uB.value[i].copy(here).multiply(mA.makeTranslation(0, c.high / 2, 0)).invert().multiply(old);
      }
    }
    this.quad.material = this.lay; renderer.setRenderTarget(null); this.quad.render(renderer); if (!same) this.setThin(renderer, world, P); renderer.clearDepth(); renderer.setRenderTarget(was);
  }
}
const qA = new THREE.Quaternion(), foot = new THREE.Vector3(), edge = new THREE.Vector4();

/** Draws one view of the world in several goes, always from the same list of things and from the same standpoint. */
export class InGoes {
  constructor(renderer, scene) { this.r = renderer; this.scene = scene; this.solid = []; this.clear = []; this.glass = []; this.lights = []; this.at = 0; this.mode = 0; }
  list() {
    const L = this.r.renderLists.get(this.scene, 0); if (L.inGoes) return; L.inGoes = true; const sort = L.sort, me = this;
    L.sort = (a, b) => {
      if (!me.mode) return sort(a, b);
      if (me.mode === 1) { sort(a, b); me.floors(L); me.carsLast(L.opaque); me.take(me.solid, L.opaque); me.take(me.clear, L.transparent); me.take(me.glass, L.transmissive); }
      else { L.opaque.length = L.transparent.length = L.transmissive.length = 0; for (const x of me.now) { me.stand(x.object, x.mw); (x.kind === 0 ? L.opaque : x.kind === 1 ? L.transparent : L.transmissive).push(x); } }
    };
  }
  /** The sun's shadows three times: of everything but the nearest cars (for the world), with them added (for the cars themselves), and theirs alone (laid on the road in every turn). */
  shadows(draw, lights, scene, camera) {
    const r = this.r, sh = this.sun.shadow, map = r.shadowMap, gl = r.getContext(), M = this.kept ||= [null, null, null], size = sh.mapSize.x, take = (i, how) => { if (M[i]?.width !== size) { M[i]?.dispose(); M[i] = null; } sh.map = M[i]; how(); M[i] = sh.map; };
    const cars = [...this.last].filter((m) => m.visible), raw = map.raw || draw, only = (how) => { const off = scene.children.filter((o) => o.visible && !o.isLight && !this.last.has(o)); for (const o of off) o.visible = false; try { how(); } finally { for (const o of off) o.visible = true; } };
    if (sh.map && !M.includes(sh.map)) { sh.map.dispose(); sh.map = null; }
    for (const m of cars) m.visible = false; try { take(0, () => draw.call(map, lights, scene, camera)); } finally { for (const m of cars) m.visible = true; }
    const one = lights.filter((l) => l === this.sun); map.needsUpdate = true;
    only(() => {
      take(2, () => raw.call(map, one, scene, camera)); map.needsUpdate = true;
      const was = r.getRenderTarget(), wipe = r.clear; if (M[1]?.width !== size) { M[1]?.dispose(); M[1] = M[2].clone(); r.setRenderTarget(M[1]); r.clear(); }
      const P = r.properties; r.setRenderTarget(M[1]); r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, P.get(M[0]).__webglFramebuffer); r.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, P.get(M[1]).__webglFramebuffer); gl.disable(gl.SCISSOR_TEST); gl.blitFramebuffer(0, 0, size, size, 0, 0, size, size, gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT, gl.NEAREST); r.state.bindFramebuffer(gl.READ_FRAMEBUFFER, null); r.setRenderTarget(was);
      r.clear = () => {}; try { take(1, () => raw.call(map, one, scene, camera)); } finally { r.clear = wipe; }
    });
    map.needsUpdate = false; sh.map = M[0]; this.maps = M;
  }
  /** Light and shade that lie on the road itself (in the tunnels) are drawn with the solid things, before the cars: the road put by from under them must have them too. */
  floors(L) { const t = L.transparent; let k = 0; for (let i = 0; i < t.length; i++) if (t[i].material.userData.floor) L.opaque.push(t[i]); else t[k++] = t[i]; t.length = k; }
  /** The nearest cars are drawn after everything else that is solid, so that what is behind them can be put by first. */
  carsLast(list) {
    this.cut = -1; const last = this.last; if (!last?.size) return; const own = [], n = list.length; let k = 0;
    for (let i = 0; i < n; i++) { let o = list[i].object; while (o && !last.has(o)) o = o.parent; if (o) own.push(list[i]); else list[k++] = list[i]; }
    this.cut = k; for (const x of own) list[k++] = x;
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
    const up = s.matrixWorldAutoUpdate, dark = this.dark?.() || []; for (const o of dark) o.visible = false; s.matrixWorldAutoUpdate = false; this.mode = 1; r.setRenderTarget(target); const map = r.shadowMap, draw = map.render; if (this.sun?.castShadow && this.last?.size && map.enabled && map.autoUpdate) map.render = (...a) => this.shadows(draw, ...a); else this.maps = null;
    try { r.render(s, camera); } finally { for (const o of dark) o.visible = true; map.render = draw; this.mode = 0; s.matrixWorldAutoUpdate = up; r.setRenderTarget(null); } this.at = 0;
  }
  get left() { return this.solid.n - this.at; }
  /** Draws the next `n` things; with the last of them also all that can be seen through. */
  go(target, camera, n) {
    if (this.cut >= 0 && this.at <= this.cut && this.at + n > this.cut) { const rest = this.at + n - this.cut; if (this.cut > this.at) this.some(target, camera, this.cut - this.at); this.between?.(); if (this.maps) this.sun.shadow.map = this.maps[1]; this.cut = -1; return this.some(target, camera, rest); }
    return this.some(target, camera, n);
  }
  some(target, camera, n) {
    const r = this.r, s = this.scene, end = this.at + n >= this.solid.n; this.now = this.solid.slice(this.at, Math.min(this.solid.n, this.at + n)); this.at += n; if (end) this.now.push(...this.glass.slice(0, this.glass.n), ...this.clear.slice(0, this.clear.n));
    this.now = this.now.filter((x) => x.object && (x.object.parent || x.object === s));
    const kids = s.children, up = s.matrixWorldAutoUpdate, wipe = r.autoClear, sh = r.shadowMap.autoUpdate, sub = this.lights.map((x) => { const c = x.l.children; x.l.children = []; return c; });
    for (const x of this.lights) { this.stand(x.l, x.mw); if (x.to) this.stand(x.l.target, x.to); }
    s.children = this.lights.map((x) => x.l); s.matrixWorldAutoUpdate = false; r.autoClear = false; r.shadowMap.autoUpdate = false; this.mode = 2; r.setRenderTarget(target);
    try { r.render(s, camera); } finally { this.mode = 0; s.children = kids; this.lights.forEach((x, i) => { x.l.children = sub[i]; }); s.matrixWorldAutoUpdate = up; r.autoClear = wipe; r.shadowMap.autoUpdate = sh; r.setRenderTarget(null); this.now = null; }
    return end;
  }
}
