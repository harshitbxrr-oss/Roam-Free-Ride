/* The sun's shadows far off. The sharp shadow map lies close round the car and is drawn with every picture; this second one reaches far beyond it.
   What stands out there (trees, rocks, houses, the hills themselves) does not move, so it is only drawn anew once you have driven on a little,
   and costs next to nothing in between. Where the near shadows fade out, these take over. */
import * as THREE from "three";

export const FAR = 170;                                     // how far it reaches from its middle (m)
const SIZE = 1024, STEP = 24, AHEAD = 105;
const kept = (t) => { t.clone = () => t; return t; };         // every material shares the one picture and the one matrix
export const farTarget = new THREE.WebGLRenderTarget(SIZE, SIZE, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); farTarget.texture.name = "far shadows"; farTarget.texture.isRenderTargetTexture = false; kept(farTarget.texture);
const across = kept(new THREE.Matrix4().set(0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)), back = new THREE.Matrix4();
for (const k of ["lambert", "phong", "standard", "physical", "toon"]) Object.assign(THREE.ShaderLib[k].uniforms, { uFarMap: { value: farTarget.texture }, uFarM: { value: across } });

THREE.ShaderChunk.shadowmap_pars_fragment += `
#if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
  uniform highp sampler2D uFarMap; uniform mat4 uFarM;
  float farShade( vec4 near_ ) {      // near_: the spot in the near map; from there it is one step into the far one
    if ( uFarM[ 3 ][ 3 ] < 0.5 ) return 1.0;
    vec2 rim_ = min( near_.xy, 1.0 - near_.xy ); float on_ = 1.0 - smoothstep( 0.0, 0.12, min( rim_.x, rim_.y ) ); if ( on_ <= 0.0 ) return 1.0;
    vec3 q = ( uFarM * vec4( near_.xyz, 1.0 ) ).xyz; vec2 e_ = min( q.xy, 1.0 - q.xy ); on_ *= smoothstep( 0.0, 0.08, min( e_.x, e_.y ) ); if ( on_ <= 0.0 || q.z >= 1.0 ) return 1.0;
    vec2 at = q.xy * ${SIZE.toFixed(1)} - 0.5, f = fract( at ), b = floor( at ) + 0.5; float lit = 0.0;
    for ( int i = 0; i < 4; i ++ ) { vec2 o = vec2( float( i % 2 ), float( i / 2 ) ), w = mix( 1.0 - f, f, o ); lit += w.x * w.y * step( q.z - 0.0018, unpackRGBAToDepth( textureLod( uFarMap, ( b + o ) / ${SIZE.toFixed(1)}, 0.0 ) ) ); }
    return 1.0 - ( 1.0 - lit ) * on_ * 0.92;
  }
#endif
`;

export class FarShade {
  constructor() {
    const L = this.light = new THREE.DirectionalLight(), c = L.shadow.camera; L.castShadow = true; L.shadow.mapSize.set(SIZE, SIZE); L.shadow.map = farTarget; L.shadow.bias = 0;
    Object.assign(c, { left: -FAR, right: FAR, top: FAR, bottom: -FAR, near: 1, far: 900 }); c.updateProjectionMatrix();
    this.scene = new THREE.Scene(); this.scene.matrixWorldAutoUpdate = false; this.at = new THREE.Vector3(1e9, 0, 0); this.dir = new THREE.Vector3(); this.held = new THREE.Matrix4(); this.on = false; this.asked = 0; this.a = new THREE.Vector3(); this.b = new THREE.Vector3();
    this.earth = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
  }
  /** None for now (in the Garage, or once the sun is gone). */
  away() { if (this.on) { this.on = false; across.elements.fill(0); } }
  /** Called while the near shadows are drawn. draw(lights, scene, camera): the renderer's own shadow pass. things(middle, reach): what throws shadows out there. */
  update(draw, camera, sun, dir, car, yaw, things) {
    if (this.rest || !sun.castShadow || sun.intensity < 0.05) return this.away();
    const x = car.x - Math.sin(yaw) * AHEAD, z = car.z - Math.cos(yaw) * AHEAD, moved = Math.hypot(x - this.at.x, z - this.at.z);
    if (!this.on || moved > STEP || this.dir.dot(dir) < 0.99995) {
      this.at.set(x, car.y, z); this.dir.copy(dir); const L = this.light, p = L.target.position.copy(this.at), dot = 2 * FAR / SIZE, a = this.a.set(dir.z, 0, -dir.x).normalize(), b = this.b.crossVectors(dir, a).normalize(), u = p.dot(a), v = p.dot(b);
      p.addScaledVector(a, Math.round(u / dot) * dot - u).addScaledVector(b, Math.round(v / dot) * dot - v); L.position.copy(p).addScaledVector(dir, 450); L.updateMatrixWorld(true); L.target.updateMatrixWorld(true);
      const kids = this.scene.children = things(p, FAR * 1.25, this.earth); if (!kids.length) return;
      draw([L], this.scene, camera); this.held.copy(L.shadow.matrix); this.on = true; this.asked++;
    }
    across.copy(this.held).multiply(back.copy(sun.shadow.matrix).invert());
  }
}
