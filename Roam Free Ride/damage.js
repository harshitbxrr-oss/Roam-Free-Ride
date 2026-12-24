// What a knock does to the player's car: dents where it was hit, a burst tyre on that side after a hard one, and a slower car until it is repaired.
// Only the picture of the car changes, never its model; a repair takes everything back.
import * as THREE from "three";

const MOST = 6, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const WHEELS = { FL: "left front", FR: "right front", RL: "left rear", RR: "right rear" };
/* Dents, for the paint: x y z where in the world, w how deep. NOSE: which way the car points (x z), and how many dents there are.
   (Plain number arrays: every material then shares them, where three.js would copy anything else.) */
const DENTS = new Float32Array(MOST * 4), NOSE = new Float32Array([0, -1, 0]);
{
  const S = THREE.ShaderLib.physical; S.uniforms.uDents = { value: DENTS }; S.uniforms.uNose = { value: NOSE };
  const HEAD = `#include <common>
#ifdef WXCAR
  uniform vec4 uDents[ ${MOST} ]; uniform vec3 uNose; varying vec3 vDentP;
#endif
`;
  S.vertexShader = S.vertexShader.replace("#include <common>", HEAD).replace("#include <begin_vertex>", `#include <begin_vertex>
#ifdef WXCAR
  vDentP = ( modelMatrix * vec4( transformed, 1.0 ) ).xyz;
  if ( uNose.z > 0.5 ) {                                     // the metal is pushed in, towards the middle of the car
    vec3 push = vec3( 0.0 );
    for ( int i = 0; i < ${MOST}; i ++ ) { vec3 d = vDentP - uDents[ i ].xyz; float r = 0.34 + 2.2 * uDents[ i ].w, f = 1.0 - clamp( length( d * vec3( 1.0, 1.3, 1.0 ) ) / r, 0.0, 1.0 ); if ( f > 0.0 ) { float crumple = 0.75 + 0.25 * sin( vDentP.y * 31.0 + dot( d.xz, uNose.xy ) * 23.0 ); push.xz -= normalize( uDents[ i ].xz - uDents[ ${MOST - 1} ].xz + 1e-4 ) * f * f * ( 3.0 - 2.0 * f ) * uDents[ i ].w * crumple; } }
    transformed += inverse( mat3( modelMatrix ) ) * push;
  }
#endif
`);
  S.fragmentShader = S.fragmentShader.replace("#include <common>", HEAD).replace("#include <roughnessmap_fragment>", `
  float dentHere = 0.0;
#ifdef WXCAR
  if ( uNose.z > 0.5 && diffuseColor.a > 0.99 ) {
    for ( int i = 0; i < ${MOST - 1}; i ++ ) { vec3 d = vDentP - uDents[ i ].xyz; float r = 0.42 + 2.6 * uDents[ i ].w, f = 1.0 - smoothstep( 0.25, 1.0, length( d * vec3( 1.0, 1.4, 1.0 ) ) / r ); if ( f <= 0.0 ) continue;
      float along = dot( d.xz, uNose.xy ), across = dot( d.xz, vec2( - uNose.y, uNose.x ) ), scratch = wxN( vec2( along * 5.0 + across * 3.0, d.y * 70.0 ) ) * 0.6 + wxN( vec2( along * 19.0, d.y * 28.0 + across * 9.0 ) ) * 0.4;
      dentHere = max( dentHere, f * smoothstep( 0.62 - 1.6 * uDents[ i ].w, 0.78 - 0.9 * uDents[ i ].w, scratch + 0.22 * f ) ); }
    diffuseColor.rgb = mix( diffuseColor.rgb, vec3( 0.1, 0.098, 0.096 ), dentHere * 0.88 );
  }
#endif
#include <roughnessmap_fragment>
  roughnessFactor = mix( roughnessFactor, 0.82, dentHere );
`);
  THREE.ShaderChunk.lights_physical_fragment += `
#if defined( WXCAR ) && defined( USE_CLEARCOAT )
  material.clearcoat *= 1.0 - dentHere;
#endif
`;
  // (put in after the weather's own part, which comes first in the same place)
}

/** What is wrong with the car. */
export const harm = { hits: [], flats: new Set(), sides: { left: 0, right: 0 } };

/** Which way a blow came from, in the car's own terms: to its right (-1 to 1) and ahead (-1 to 1). `x, z` points from the car to the thing it hit. */
export function towards(nose, x, z) { const l = Math.hypot(x, z) || 1; return { right: (Math.cos(nose) * x - Math.sin(nose) * z) / l, ahead: (-Math.sin(nose) * x - Math.cos(nose) * z) / l }; }

/** One knock. `how`: 0.03 a scrape, 0.35 a crash. `at`: from towards(). Says which tyre burst, if one did. */
export function strike(how, at, size) {
  const side = at.right < 0 ? "left" : "right", squash = Math.max(Math.abs(at.right), Math.abs(at.ahead), 0.01);
  harm.hits.push({ right: clamp(at.right / squash, -1, 1) * size.width / 2, ahead: clamp(at.ahead / squash, -1, 1) * size.length / 2 * 0.93, up: 0.45 + Math.random() * 0.22, deep: clamp(0.03 + how * 0.42, 0.04, 0.16), long: size.length, wide: size.width });
  if (harm.hits.length > MOST - 1) harm.hits.shift();
  if (Math.abs(at.right) > 0.12) harm.sides[side] += how;
  if (how < 0.13 && harm.sides[side] < 0.24) return null;                       // a light touch: only a dent. Several on one side end the same way as one hard one.
  const near = (at.ahead >= -0.15 ? "F" : "R") + (side === "left" ? "L" : "R"), other = (near[0] === "F" ? "R" : "F") + near[1], burst = !harm.flats.has(near) ? near : how > 0.2 && !harm.flats.has(other) ? other : null;
  harm.sides[side] = 0; if (burst) harm.flats.add(burst);
  return burst;
}
/** The parts that need repair, by name, the worst first: [name, what is wrong, how bad 0..1]. */
export function parts(damage) {
  const worst = new Map(), note = (name, how) => worst.set(name, Math.min(1, (worst.get(name) || 0) + how));
  for (const h of harm.hits) {
    const a = h.ahead / (h.long / 2), side = h.right < 0 ? "Left" : "Right", s = Math.abs(h.right) / (h.wide / 2), bad = h.deep / 0.16;
    if (a > 0.55) { note(s > 0.45 ? side + " front bumper" : "Front bumper", bad); if (s > 0.4) note(side + " headlamp", bad * 0.7); if (bad > 0.55) note("Bonnet", bad * 0.7); }
    else if (a < -0.55) { note(s > 0.45 ? side + " rear bumper" : "Rear bumper", bad); if (s > 0.4) note(side + " tail lamp", bad * 0.7); }
    else { note(side + (a >= 0 ? " door" : " rear panel"), bad); if (a > 0.1) note(side + " front wing", bad * 0.8); if (bad > 0.6 && a > 0) note(side + " mirror", bad * 0.6); }
  }
  const out = [...harm.flats].map((f) => [WHEELS[f][0].toUpperCase() + WHEELS[f].slice(1) + " tyre", "Burst", 2]);
  for (const f of harm.flats) if (damage > 0.45) out.push([WHEELS[f][0].toUpperCase() + WHEELS[f].slice(1) + " suspension", "Bent", 1.5]);
  if (damage >= 0.5) out.push(["Engine", "Overheating", 1.8]);
  for (const [name, how] of worst) out.push([name, how > 0.75 ? "Broken" : how > 0.4 ? "Dented" : "Scratched", how]);
  return out.sort((p, q) => q[2] - p[2]);
}
export function whole() { harm.hits.length = 0; harm.flats.clear(); harm.sides.left = harm.sides.right = 0; NOSE[2] = 0; }

/** How much of its top speed the car still has. A whole car: all of it, always. */
export const pace = (damage) => (damage <= 0 && !harm.flats.size ? 1 : Math.max(0.16, 1 - 0.92 * Math.max(0, damage - 0.08)) * [1, 0.72, 0.52, 0.38, 0.28][harm.flats.size]);
/** The push (m/s²) that is left when the engine gives `push` at speed `u`; `most` is the whole car's top speed. */
export function weaken(push, u, most, damage) {
  const p = pace(damage); if (p >= 1 || u < 0) return push;
  const end = Math.max(9, most * p), left = clamp((end - u) / (end * 0.12), 0, 1);
  return u > end ? Math.min(0, push) - Math.min(3.2, 0.6 + (u - end) * 0.25) : push > 0 ? push * (0.45 + 0.55 * p) * left : push;
}
/** A burst tyre drags its corner: the car pulls to that side (positive: left), and staggers from side to side as the loose rubber grips and lets go. More tyres, more of it. */
export const pull = (now = 0) => {
  let k = 0; for (const f of harm.flats) k += (f[1] === "L" ? 1 : -1) * (f[0] === "F" ? 0.11 : 0.05);
  const n = harm.flats.size, t = now * 0.001; return n ? k + (0.07 + 0.055 * n) * (0.6 * Math.sin(t * 2.9) + 0.45 * Math.sin(t * 5.3 + 1.2) + 0.3 * Math.sin(t * 8.7 + 2.6)) : 0;
};
/** How much grip is left on burst tyres. */
export const hold = () => [1, 0.86, 0.74, 0.64, 0.55][harm.flats.size];
/** How the body sits on its burst tyres: lean (left side down), dip (nose up). */
export const sit = (dist = 0, speed = 0) => { let lean = 0, dip = 0; const flop = Math.min(1, Math.abs(speed) / 6); for (const f of harm.flats) { lean += f[1] === "L" ? 0.02 : -0.02; dip += f[0] === "F" ? -0.009 : 0.009; const hop = Math.sin(dist * 0.9 + f.charCodeAt(1) + f.charCodeAt(0)) * flop; lean += (f[1] === "L" ? 0.011 : -0.011) * hop; dip += (f[0] === "F" ? -0.007 : 0.007) * hop; } return { lean, dip }; };

/** Every picture: the dents go where the car goes, and burst tyres lie flat under their rims. */
export function showHarm(car, nose, speed, now) {
  NOSE[0] = -Math.sin(nose); NOSE[1] = -Math.cos(nose); NOSE[2] = harm.hits.length;
  if (harm.hits.length) {
    const rx = Math.cos(nose), rz = -Math.sin(nose), p = car.position;
    for (let i = 0; i < MOST - 1; i++) { const h = harm.hits[i]; DENTS.set(h ? [p.x + rx * h.right + NOSE[0] * h.ahead, p.y + h.up, p.z + rz * h.right + NOSE[1] * h.ahead, h.deep] : [0, -1e5, 0, 0], i * 4); }
    DENTS.set([p.x, -1e5, p.z, 0], (MOST - 1) * 4);                      // the last one is the middle of the car
  }
  for (const w of car.userData.wheels) {
    const s = w.steer; w.restY ??= s.position.y;
    if (!harm.flats.size && !w.flat) continue;
    w.id ||= whichWheel(car, nose, s);
    w.flat = harm.flats.has(w.id);
    const wobble = w.flat ? Math.sin(now * 0.001 * Math.min(40, Math.abs(speed) * 3)) * 0.02 : 0;
    w.sunk = w.flat ? 0.05 + Math.abs(wobble) * 0.4 : 0; s.position.y = w.restY - w.sunk; s.rotation.z = w.flat ? (w.id[1] === "L" ? 1 : -1) * w.turned * 0.07 + wobble : 0;
  }
}
const at = new THREE.Vector3(), up = new THREE.Vector3();
function whichWheel(car, nose, s) {
  for (const w of car.userData.wheels) { w.steer.getWorldPosition(at); w.id = (w.steer.userData.front ? "F" : "R") + ((at.x - car.position.x) * Math.cos(nose) - (at.z - car.position.z) * Math.sin(nose) < 0 ? "L" : "R"); up.set(0, 0, 1).transformDirection(w.steer.parent.matrixWorld); w.turned = up.x * -Math.sin(nose) + up.z * -Math.cos(nose) < 0 ? -1 : 1; }
  return car.userData.wheels.find((w) => w.steer === s).id;
}
/** Where a burst wheel is, for its sparks and smoke. */
export function flatSpots(car) { return car.userData.wheels.filter((w) => w.flat).map((w) => w.steer.getWorldPosition(new THREE.Vector3())); }

/* ---------- sounds, from the side that was hit ---------- */
const from = (ctx, right, out) => { if (!ctx.createStereoPanner) return out; const p = ctx.createStereoPanner(); p.pan.value = clamp(right, -0.9, 0.9); p.connect(out); return p; };
function hiss(ctx, noise, out, type, hz, q, vol, len, t = ctx.currentTime) {
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noise; s.loop = true; f.type = type; f.frequency.value = hz; f.Q.value = q;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random()); s.stop(t + len + 0.05);
}
/** Bending metal. */
export function crunch(ctx, noise, vol, how, right) {
  const out = from(ctx, right, ctx.destination), k = vol * clamp(0.35 + how * 2, 0.35, 1);
  hiss(ctx, noise, out, "lowpass", 480, 0.7, 0.6 * k, 0.5); hiss(ctx, noise, out, "bandpass", 1500, 2.5, 0.3 * k, 0.28); hiss(ctx, noise, out, "highpass", 4200, 0.7, 0.12 * k, 0.5, ctx.currentTime + 0.03);
  for (const [hz, len] of [[173, 0.35], [411, 0.22], [987, 0.16]]) { const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime; o.type = "triangle"; o.frequency.setValueAtTime(hz * (0.95 + Math.random() * 0.1), t); o.frequency.exponentialRampToValueAtTime(hz * 0.7, t + len); g.gain.setValueAtTime(0.12 * k, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len); }
}
/** A tyre bursting: a sharp bang, then the air rushing out. */
export function bang(ctx, noise, vol, right) {
  const out = from(ctx, right, ctx.destination), t = ctx.currentTime, o = ctx.createOscillator(), g = ctx.createGain();
  hiss(ctx, noise, out, "lowpass", 2600, 0.5, 1.1 * vol, 0.14); hiss(ctx, noise, out, "bandpass", 2400, 0.8, 0.28 * vol, 0.9, t + 0.05);
  o.frequency.setValueAtTime(150, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.2); g.gain.setValueAtTime(0.9 * vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28); o.connect(g).connect(out); o.start(t); o.stop(t + 0.3);
}
let flap = null, turnAt = 0;
/** A flat tyre slapping round, and its rim scraping, louder and quicker with speed. */
export function flapping(ctx, noise, vol, speed, now) {
  const sp = Math.abs(speed), on = harm.flats.size > 0 && sp > 1 && vol > 0; if (!flap && !on) return;
  if (!flap) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner?.(); s.buffer = noise; s.loop = true; f.type = "bandpass"; f.frequency.value = 2900; f.Q.value = 3; g.gain.value = 0; s.connect(f).connect(g); (p ? g.connect(p) : g).connect(ctx.destination); s.start(); flap = { g, p }; }
  let right = 0; for (const f of harm.flats) right += f[1] === "R" ? 0.6 : -0.6; right = clamp(right, -0.7, 0.7); if (flap.p) flap.p.pan.value = right;
  flap.g.gain.setTargetAtTime(on ? 0.035 * vol * Math.min(1, sp / 18) : 0, ctx.currentTime, 0.08);
  if (on && now > turnAt) { turnAt = now + Math.max(75, 2050 / sp); hiss(ctx, noise, from(ctx, right, ctx.destination), "lowpass", 260, 1.2, 0.5 * vol * Math.min(1, 0.35 + sp / 25), 0.07); }
}
