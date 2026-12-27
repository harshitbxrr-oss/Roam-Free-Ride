/* The laws of motion the car obeys. No drawing here: only numbers, so tools/test-physics.mjs can check them.
   - Newton: every push is a force on a mass. Engine, brakes, air and slope add up; the car's weight decides what comes of it.
   - Tyres: each axle grips by its slip angle and by the weight pressing on it, up to a limit (the friction circle: grip used for speed is not there for turning).
   - Weight moves back under power, forward under braking; air pressing the car down grows with speed squared, and so does drag.
   - Gravity pulls along every slope and brings the car down again when the road falls away; springs and dampers carry the body.
   - Collisions pass momentum on, with some energy lost in the metal and friction along the contact.
   state.yaw is the way the car TRAVELS, state.slide how far its nose points away from that; state.spin is the nose's turning rate. */
export const G = 9.81;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const TYRE_B = 11, TYRE_C = 1.45;                                  // the tyre curve: grip peaks at about 9 degrees of slip, then falls off a little
const tyre = (slip) => Math.sin(TYRE_C * Math.atan(TYRE_B * slip));

/** How a car gathers speed: 145 km/h takes the quickest car 30 seconds from a standstill, the calmer ones a few more. The pull fades towards the
    car's own top speed (most, m/s), which it still reaches. rate: m/s² from a standstill. */
const FAST = 145 / 3.6;
export function paceOf(spec) { const most = spec.max * 1.08, to = Math.min(FAST, spec.max * 0.9), secs = 30.5 + clamp(23 - spec.acc, 0, 12) * 0.45; return { most, rate: -most * Math.log(1 - to / most) / secs }; }

/** A car's own numbers, worked out once from its entry in the list of cars. */
export function bodyOf(spec, wheelbase = 2.65) {
  if (spec.phys) return spec.phys;
  const power = 12.5 * spec.acc, top = spec.max * 1.12;            // watts per kilo; and the speed at which drag eats all of it
  return (spec.phys = {
    mass: spec.mass || Math.round(1500 + (1.6 - spec.turn) * 1100), L: wheelbase, a: wheelbase * 0.53, b: wheelbase * 0.47, h: 0.46, k2: 1.75,
    power, roll: 0.14, drag: (power / top - 0.14) / (top * top), pace: paceOf(spec), lift: 0.0013, mu: 1.32 * (0.72 + 0.28 * spec.turn / 1.6), muLong: 1.24, front: 0.38,
  });
}
/** What the road takes from the car at this speed, m/s²: air, rolling, the hill it climbs (less downhill), soft ground and water. */
export const roadLoad = (b, u, w) => b.roll + b.drag * u * u + (w ? G * (w.slope || 0) + (w.onRoad ? 0 : 1.1 + u * 0.03 + (w.soft || 0) * (4 + 1.2 * Math.min(u, 5))) : 0);
/** Engine push in m/s² (force per kilo): enough to carry what the road takes, so that no hill stops the car, and the car's own steady pull on top of it.
    Never more than its power gives: power is force times speed, so that fades as the speed grows; low revs give less. */
export const enginePush = (b, u, rpm, share, w) => share * clamp(b.pace.rate * Math.max(0, 1 - u / b.pace.most) + roadLoad(b, u, w), 0, Math.min(16, b.power * (0.8 + 0.2 * clamp((rpm - 1500) / 5000, 0, 1)) / Math.max(u, 5)));

export const noseOf = (s) => s.yaw + s.slide;
/** The velocity over the ground, [x, z]. */
export const velocityOf = (s) => [-Math.sin(s.yaw) * s.speed, -Math.cos(s.yaw) * s.speed];
/** Gives the car a velocity while its nose keeps pointing where it does. */
export function setVelocity(s, vx, vz, nose = noseOf(s)) {
  const u = -Math.sin(nose) * vx - Math.cos(nose) * vz, v = -Math.cos(nose) * vx + Math.sin(nose) * vz;      // forwards, and to its left
  const sp = Math.hypot(u, v), back = u < 0 && (sp > 0.3 ? true : s.speed < 0);
  s.speed = back ? -sp : sp;
  s.slide = sp < 0.3 ? 0 : back ? Math.atan2(v, -u) : Math.atan2(-v, u);
  s.yaw = nose - s.slide;
}

/** One step of driving. `i`: gas 0..1, brake 0..1, hand, steer -1..1, push (engine, m/s²), sport.  `w`: grip 0..1, wet 0..1, onRoad, soft (0..1 water), slope (rise per metre ahead), wind [x, z], tow 0..1, sag (road curving away under the car, m/s²). */
export function drive(s, b, i, w, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n;
  let nose = noseOf(s), u = s.speed * Math.cos(s.slide), v = -s.speed * Math.sin(s.slide), r = s.spin || 0, ax = s.ax || 0, spun = 0, cut = 0, ay = 0;
  const x0 = nose;
  for (let k = 0; k < n; k++) {
    const sp = Math.abs(u), dir = u < 0 ? -1 : 1;
    const film = w.onRoad ? clamp((sp - 24) / 40, 0, 1) * w.wet * 0.28 + (w.ford || 0) * clamp((sp - 13) / 14, 0, 1) * 0.45 : 0;                  // a wet road at speed: the tyres begin to ride on the water
    const grip = (w.onRoad ? w.grip : 0.62 * (0.5 + 0.5 * w.grip)) * (1 - film), mu = b.mu * grip, muL = b.muLong * grip;
    const press = Math.max(1, G - (w.sag || 0) + b.lift * sp * sp), shift = clamp(ax * b.h / b.L, -press * 0.3, press * 0.3);
    const Nf = Math.max(0.5, press * b.b / b.L - shift), Nr = Math.max(0.5, press * b.a / b.L + shift);          // weight on each axle, per kilo of car
    // along the car: engine, brakes
    let ff = 0, fr = 0;
    if (i.push) {
      let pf = i.push * b.front, pr = i.push * (1 - b.front); const room = i.sport ? 1.15 : 1 - 0.35 * Math.min(1, Math.abs(i.steer) * sp / 12);      // Tour: the electronics hold a little back in bends
      const maxF = muL * Nf * (w.pull || 1), maxR = muL * Nr * (w.pull || 1);      // pull: stones and water loosen the car sideways and under braking, but never hold the engine back
      if (Math.abs(pf) > maxF) { pr += Math.sign(pf) * (Math.abs(pf) - maxF); pf = Math.sign(pf) * maxF; }        // what one axle cannot use goes to the other
      if (Math.abs(pr) > maxR * room) { spun = Math.max(spun, Math.abs(pr) / maxR - room); pr = Math.sign(pr) * maxR * Math.min(room, 1); }
      ff += pf; fr += pr;
    }
    if (i.brake) { ff -= dir * i.brake * muL * Nf * 0.97; fr -= dir * i.brake * muL * Nr * 0.9; }                // brakes with ABS: right up to what the tyres hold
    if (i.hand) fr = -dir * muL * Nr * 0.72;                                                                       // locked rear wheels slide
    // across the car: slip angles
    const peak = 0.13, steerMost = Math.min(0.6, Math.atan(b.L * mu * press / Math.max(u * u, 1)) + peak * (0.35 + 0.65 * Math.min(1, sp / 14)) * (sp > 35 ? Math.max(0.6, 1 - (sp - 35) / 90) : 1));
    let delta = i.steer * steerMost - (u > 6 ? clamp(s.slideNow = Math.atan2(-v, sp), -0.7, 0.7) * (i.sport ? 0.45 : 0.75) : 0);      // the front wheels trail into a slide by themselves
    delta = clamp(delta, -0.65, 0.65);
    let fyf = 0, fyr = 0;
    if (sp > 3) {
      const left = (f, N) => Math.sqrt(Math.max(0.12, 1 - Math.min(1, (f / (muL * N)) ** 2)));                     // the friction circle
      fyf = -mu * Nf * tyre(Math.atan2(v + b.a * r, sp) - delta * dir) * left(ff, Nf);
      fyr = -mu * Nr * tyre(Math.atan2(v - b.b * r, sp)) * (i.hand ? 0.42 : i.sport || !i.push ? left(fr * (i.sport ? 0.97 : 0.85), Nr) : Math.max(0.72, left(fr, Nr)));
      cut = Math.max(cut, Math.abs(Math.atan2(v - b.b * r, sp)) / 0.16, Math.abs(Math.atan2(v + b.a * r, sp) - delta * dir) / 0.2);
    }
    // everything that holds it back
    const wade = (w.ford || 0) * 0.014 * sp * u;      // deep water over the road: the faster the car runs into it, the harder it is held
    const soft = w.onRoad ? 0 : 1.1 + sp * 0.03 + (w.soft || 0) * (4 + sp * 1.2), air = b.drag * (1 - 0.32 * (w.tow || 0)) * sp * u;
    const still = b.roll + soft, held = sp < 0.25 && !i.push && !i.brake ? 1 : 0;
    let du = ff * Math.cos(delta) + fr - fyf * Math.sin(delta) - air - wade - dir * still * Math.min(1, sp * 4) - G * w.slope + v * r;
    if (held) { du = 0; u *= 1 - Math.min(1, h * 12); }                                                             // it stands: nothing rolls away
    if ((i.brake || i.hand) && Math.sign(u + du * h) !== Math.sign(u) && u) { u = 0; du = 0; }                     // brakes stop a car, they don't push it back
    const wx = w.wind ? -Math.cos(nose) * w.wind[0] + Math.sin(nose) * w.wind[1] : 0, dv = fyr + fyf * Math.cos(delta) - r * u + wx * Math.min(1, sp / 8);
    const dr = (b.a * fyf * Math.cos(delta) - b.b * fyr) / b.k2;
    ax += ((ff + fr - air - wade) - ax) * Math.min(1, h * 14);
    u += du * h; v += dv * h; r += dr * h; ay = dv + r * u;
    if (sp <= 5) {                                                                                                  // walking pace: the wheels simply roll where they point
      const t = 1 - Math.max(0, sp - 3) / 2, rr = u * Math.tan(i.steer * 0.6) / b.L, e = Math.min(1, h * 14 * t);
      r += (rr - r) * e; v += (b.b * r * 0.5 - v) * e;
    }
    const over = Math.abs(Math.atan2(v, sp)) - (i.sport ? 0.75 : 0.5); if (over > 0 && sp > 3) { r *= 1 - Math.min(1, h * 5 * over / 0.3); v *= 1 - Math.min(1, h * 2.2 * over / 0.3); }      // never quite round: the driver catches it
    const most = 1.12 * mu * press / Math.max(sp, 4); if (sp > 12 && !i.hand && Math.abs(r) > most) r -= Math.sign(r) * (Math.abs(r) - most) * Math.min(1, h * (i.sport ? 5 : 16));      // stability control: a brake on one wheel stops the car turning in on itself
    nose += r * h;
    s.x += (-Math.sin(nose) * u - Math.cos(nose) * v) * h; s.z += (-Math.cos(nose) * u + Math.sin(nose) * v) * h;
    s.wheel = delta;
  }
  const was = s.yaw; s.speed = Math.hypot(u, v) * (u < 0 ? -1 : 1);
  setVelocity(s, -Math.sin(nose) * u - Math.cos(nose) * v, -Math.cos(nose) * u + Math.sin(nose) * v, nose);
  s.spin = r; s.ax = ax; s.lat = ay; s.skid = Math.max(0, cut - 1); s.wheelspin = spun; s.turned = nose - x0; s.bend = s.yaw - was;
}

/** Up and down: rides on the ground, leaves it when the ground falls away faster than gravity can follow, and comes down again. Returns the speed of the landing. */
export function fall(s, groundY, dt) {
  const gv = dt > 0 && s.groundY !== undefined ? clamp((groundY - s.groundY) / dt, -14, 14) : 0; s.groundY = groundY;
  const vy = (s.vy || 0) - G * dt, y = s.y + vy * dt;
  // It leaves the ground only where the ground really drops away from under it (a crest taken too fast, an edge), not on a plain downhill.
  const up = s.air > 0 || s.y > groundY - gv * dt + 0.03 || (dt > 0 && (s.vy || 0) - gv > G * dt + 0.15);
  if (up && y > groundY) { s.y = y; s.vy = vy; s.air = (s.air || 0) + dt; return 0; }
  const hit = s.air > 0.05 ? Math.max(0, gv - vy) : 0;
  s.y = Math.min(groundY, Math.max(s.y + 14 * dt, groundY - 0.3));                       // the tyres stay on the road; only up a step does the car take a moment
  s.vy = gv; s.air = 0; return hit;
}

/** The road under one tyre, in metres above its level: a few millimetres of unevenness everywhere, patched and joined places to run over now and then, and
    (firm: 0..1) nothing of it under deep snow. `step`: how far the car goes between two pictures, so that no joint is ever jumped over. */
export function roadGrain(x, z, firm = 1, step = 0) {
  const calm = 1 / (1 + step * step * 0.6), patch = 0.55 + 0.45 * Math.sin(z * 0.023 + 1.7) * Math.sin(z * 0.0091 + x * 0.05);
  let y = 0.0075 * Math.sin(z * 0.29 + x * 0.12) * Math.sin(z * 0.047 + 0.9) + patch * (0.0042 * Math.sin(z * 0.83 + x * 0.55) + calm * (0.0030 * Math.sin(z * 1.9 + x * 0.9 + 0.6) + 0.0022 * Math.sin(z * 3.3 - x * 1.7 + 2)));
  const cell = Math.floor(z / 26), h = Math.abs(Math.sin(cell * 127.1 + 311.7) * 43758.5453) % 1;                // about every second stretch of 26 m has a joint or the edge of a patch
  if (h > 0.45) { const at = (cell + 0.2 + 0.6 * ((h * 97) % 1)) * 26 + x * 0.04, w = Math.max(0.16, step * 0.55), d = (z - at) / w; y += (h > 0.8 ? -0.011 : 0.010) * Math.exp(-d * d); }
  return y * firm;
}

/** The body on its springs: lean, dip and bounce, each a mass on a spring with a damper. */
export function springs(q, want, dt) {
  const n = Math.max(1, Math.ceil(dt / 0.008)), h = Math.min(dt, 0.25) / n;
  for (let k = 0; k < n; k++) for (const [p, stiff, damp] of [["lean", 120, 13.5], ["dip", 105, 12.5], ["lift", 150, 11]]) {
    const v = p + "V"; q[v] = (q[v] || 0) + ((want[p] - (q[p] || 0)) * stiff - (q[v] || 0) * damp) * h; q[p] = clamp((q[p] || 0) + q[v] * h, -0.12, 0.12);
  }
  return q;
}

/** The car against something that does not give (a barrier, a rock). `nx, nz` points from the thing to the car. Returns how hard it hit (m/s). */
export function hitWall(s, nx, nz, bounce = 0.22, rub = 0.3) {
  const [vx, vz] = velocityOf(s), vn = vx * nx + vz * nz; if (vn >= 0) return 0;
  const tx = -nz, tz = nx, vt = vx * tx + vz * tz, e = -vn > 1.5 ? bounce : 0, loss = Math.min(Math.abs(vt), rub * (1 + e) * -vn), nt = vt - Math.sign(vt) * loss;
  setVelocity(s, -vn * e * nx + nt * tx, -vn * e * nz + nt * tz);
  return -vn;
}
/** Two cars meet. `o`: { mass, vx, vz } of the other; `n`: from it to you; `arm`: how far off-centre the blow lands on you, sideways (m). Total momentum stays the same; the metal eats most of the bounce. Returns the closing speed. */
export function hitCar(s, mass, o, nx, nz, arm = 0, bounce = 0.18, rub = 0.25) {
  const [vx, vz] = velocityOf(s), rx = vx - o.vx, rz = vz - o.vz, vn = rx * nx + rz * nz; if (vn >= 0) return 0;
  const tx = -nz, tz = nx, vt = rx * tx + rz * tz, m = 1 / (1 / mass + 1 / o.mass), J = -(1 + bounce) * vn * m, F = -Math.sign(vt) * Math.min(rub * J, Math.abs(vt) * m * 0.4);
  const ix = J * nx + F * tx, iz = J * nz + F * tz;
  setVelocity(s, vx + ix / mass, vz + iz / mass);
  s.spin = clamp((s.spin || 0) + arm * J / (mass * 1.9), -3.5, 3.5);
  o.vx -= ix / o.mass; o.vz -= iz / o.mass; o.J = J;
  return -vn;
}
/** Out of control: the tyres only drag. Friction takes the same bite out of the speed every second, and out of the spin. */
export function tumble(s, dt, mu = 0.75) {
  const nose = noseOf(s) + (s.spin || 0) * dt, [vx, vz] = velocityOf(s), sp = Math.hypot(vx, vz), f = sp > 0 ? Math.max(0, 1 - mu * G * dt / sp) : 0;
  s.x += vx * dt; s.z += vz * dt;
  const back = s.speed < 0; s.speed = back ? -1 : 1; setVelocity(s, vx * f, vz * f, nose);
  s.spin = (s.spin || 0) - Math.sign(s.spin || 0) * Math.min(Math.abs(s.spin || 0), 2.6 * dt);
}
