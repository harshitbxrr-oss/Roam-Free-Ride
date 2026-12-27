// The Garage's floor. While you look at a car, the road and everything beside it is left out of the picture and the car stands on a wide polished
// floor in daylight, under the same sky and before the same mountains. Nothing of the world is taken away: it is there again the moment you drive on.
// With only the car to draw, the picture can be made finer than the screen, so the thin gaps between a car's panels stay unbroken lines.
import * as THREE from "three";

export function makeShowroom({ scene, mirror, keep }) {
  const u = { uRefl: mirror.uRefl, uReflM: mirror.uReflM, uShow: { value: 0 }, uFar: { value: new THREE.Color() }, uMid: { value: new THREE.Vector3() } };
  const m = new THREE.MeshStandardMaterial({ color: "#4a4e54", roughness: 0.5, metalness: 0 });
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = "varying vec3 vAt; varying vec2 vOn;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvAt = (modelMatrix * vec4(position, 1.0)).xyz; vOn = position.xz;");
    s.fragmentShader = "uniform sampler2D uRefl; uniform mat4 uReflM; uniform float uShow; uniform vec3 uFar; varying vec3 vAt; varying vec2 vOn; float seam_, stain_;\n" + s.fragmentShader
      .replace("#include <map_fragment>", `
        vec2 cell = vOn / 2.4 + vec2(0.5, 0.5), wide = max(fwidth(cell), 1e-4), line = abs(fract(cell - 0.5) - 0.5);
        vec2 cut = clamp((0.0026 + wide * 0.5 - line) / wide, 0.0, 1.0) * min(vec2(1.0), 0.0052 / wide + 0.12); seam_ = max(cut.x, cut.y);
        vec2 tile = floor(cell); stain_ = fract(sin(dot(tile, vec2(12.9898, 78.233))) * 43758.5453);
        diffuseColor.rgb *= (0.955 + 0.09 * stain_) * (1.0 - 0.6 * seam_);`)
      .replace("#include <opaque_fragment>", `
        vec4 mp = uReflM * vec4(vAt, 1.0); vec2 muv = mp.xy / max(mp.w, 0.001); float ndv = clamp(dot(normal, normalize(vViewPosition)), 0.0, 1.0), away = length(vOn);
        float mir = (0.05 + 0.50 * pow(1.0 - ndv, 3.0)) * (1.0 - smoothstep(5.0, 30.0, away) * 0.75) * uShow * step(0.0, mp.w) * (1.0 - 0.8 * seam_);
        outgoingLight = mix(outgoingLight, textureLod(uRefl, clamp(muv, 0.002, 0.998), 1.6 + 0.3 * stain_).rgb, clamp(mir, 0.0, 0.8));
        outgoingLight = mix(outgoingLight, uFar, smoothstep(9.0, 70.0, away));
        #include <opaque_fragment>`);
  };
  const floor = new THREE.Mesh(new THREE.CircleGeometry(120, 96).rotateX(-Math.PI / 2), m); floor.receiveShadow = true; floor.userData.roadFlat = true; floor.frustumCulled = false; floor.visible = false; scene.add(floor);
  // low mist along the horizon: floor and mountains run into each other without an edge
  const veil = new THREE.Mesh(new THREE.CylinderGeometry(112, 112, 60, 64, 1, true).translate(0, 26, 0), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, uniforms: u, vertexShader: "varying float vH; void main() { vH = (position.y + 4.0) / 60.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "uniform vec3 uFar; varying float vH; void main() { gl_FragColor = vec4(uFar, pow(1.0 - smoothstep(0.06, 0.95, vH), 1.7)); }" }));
  veil.renderOrder = 1500; veil.frustumCulled = false; veil.visible = false; scene.add(veil);
  // two long soft lights, seen in the paint only
  const glow = new THREE.Group(), soft = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 2.65, 2.75), side: THREE.DoubleSide, fog: false, toneMapped: false });
  for (const x of [-3.4, 3.4]) { const strip = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 11), soft); strip.position.set(x, 4.6, 0); strip.lookAt(0, 0, 0); strip.rotation.set(Math.PI / 2, x > 0 ? 0.62 : -0.62, 0); glow.add(strip); }
  glow.visible = false; scene.add(glow);
  const away = [], all = { floor, on: false, parts: [floor, veil, glow] };
  const before = scene.onBeforeRender, after = scene.onAfterRender;
  scene.onBeforeRender = function (r, s, cam, ...x) {
    before.call(this, r, s, cam, ...x); if (!all.on) return;
    const stay = keep(); glow.visible = cam.userData.paint === true;
    for (const o of scene.children) if (o.visible && !o.isLight && o !== floor && o !== glow && o !== veil && !stay.has(o)) { o.visible = false; away.push(o); }
  };
  scene.onAfterRender = function (...x) { for (const o of away) o.visible = true; away.length = 0; glow.visible = false; after.apply(this, x); };
  /** car: the floor lies under its wheels, as level as the car itself. */
  all.place = (on, car, show, far) => { all.on = on; floor.visible = veil.visible = on; if (!on) return; const up = new THREE.Vector3(0, 1, 0).applyQuaternion(car.quaternion); floor.quaternion.copy(car.quaternion); floor.position.copy(car.position).addScaledVector(up, -0.004); glow.position.copy(car.position); veil.position.copy(floor.position); glow.quaternion.copy(car.quaternion); u.uShow.value = Math.min(1, show); u.uFar.value.copy(far).multiplyScalar(0.5); };
  return all;
}
