/* Checks the laws of motion in physics.js:  node tools/test-physics.mjs */
import { bodyOf, drive, enginePush, fall, hitCar, hitWall, noseOf, tumble, velocityOf, G } from "../Roam Free Ride/physics.js";
let bad = 0; const ok = (n, c, v) => { if (!c) bad++; console.log((c ? "ok   " : "FAIL ") + n + "  " + v); };
const TOP = [0.27, 0.41, 0.55, 0.68, 0.8, 0.9, 1], road = { grip: 1, wet: 0, onRoad: true, slope: 0 };
const fresh = (o) => ({ x: 0, z: 0, y: 0, yaw: 0, slide: 0, speed: 0, spin: 0, ...o });
function go(spec, w = road, secs = 60, i0 = {}, s = fresh()) {
  const b = bodyOf(spec); let g = 0, cut = 0; const t = {}; let time = 0; const dt = 1 / 60;
  for (; time < secs; time += dt) {
    const top = spec.max * TOP[g]; let push = 0;
    if (!i0.brake) { if (s.speed > top * 0.9 && g < 6) { g++; cut = 0.12; } cut -= dt; push = enginePush(b, s.speed, 900 + 7600 * s.speed / (spec.max * TOP[g]), cut > 0 ? 0.25 : s.speed > spec.max * 1.006 ? 0 : 1, w); }
    drive(s, b, { gas: 1, brake: 0, steer: 0, push, ...i0 }, w, dt);
    for (const v of [27.78, 145 / 3.6, 55.56]) if (!t[v] && s.speed >= v) t[v] = time;
    if (i0.brake && s.speed <= 0.01) break;
  }
  return { s, t, time };
}
const old = (spec) => { let v = 0, t = 0, g = 0, c = 0; const P = [0.62, 0.56, 0.5, 0.47, 0.45, 0.43, 0.42], o = {}; while (t < 90) { if (v > spec.max * TOP[g] * 0.85 && g < 6) { g++; c = 0.18; } c -= 1 / 60; v += (spec.acc * (c > 0 ? 0.1 : P[g]) * (1 - v / (spec.max * 1.05)) - 0.175 - v * 0.002) / 60; t += 1 / 60; for (const k of [27.78, 55.56]) if (!o[k] && v >= k) o[k] = t; } return { ...o, v }; };
for (const [n, max, acc, turn] of [["Viper", 78, 19, 1.8], ["Titan", 74, 16, 1.3], ["Apex", 92, 23, 1.7], ["Python", 76, 19, 1.4]]) {
  const spec = { max, acc, turn }, r = go(spec, road, 400), o = old(spec), quick = r.t[145 / 3.6];
  ok(n + " takes 30 seconds or a little more to 145 km/h", quick >= 30 && quick < 37, `0-100 ${r.t[27.78].toFixed(1)} s, 0-145 ${quick.toFixed(1)} s, 0-200 ${r.t[55.56].toFixed(1)} s`);
  ok("  ...and still reaches its own top speed", r.s.speed >= o.v - 0.6 && r.s.speed >= max * 0.99, `${(r.s.speed * 3.6).toFixed(0)} km/h (was ${(o.v * 3.6).toFixed(0)})`);
  const hill = go(spec, { ...road, slope: 0.12 }, 60), down = go(spec, { ...road, slope: -0.06 }, 60), soft = go(spec, { ...road, onRoad: false, grip: 0.8 }, 60), wet = go(spec, { ...road, onRoad: false, soft: 1 }, 20);
  ok("  ...climbs a steep hill, and is no quicker downhill", hill.t[145 / 3.6] < 45 && down.t[145 / 3.6] >= 29.5 && soft.s.speed > 20 && wet.s.speed > 1.5, `uphill ${hill.t[145 / 3.6]?.toFixed(1)} s, downhill ${down.t[145 / 3.6]?.toFixed(1)} s, grass ${(soft.s.speed * 3.6).toFixed(0)} km/h, water ${(wet.s.speed * 3.6).toFixed(0)} km/h`);
}
const V = { max: 78, acc: 19, turn: 1.8 }, stop = (w) => -go(V, w, 30, { brake: 1 }, fresh({ speed: 27.78 })).s.z;
const dry = stop(road), rain = stop({ ...road, grip: 0.78, wet: 1 }), snow = stop({ ...road, grip: 0.58 });
ok("braking from 100: dry < rain < snow", dry > 25 && dry < 42 && rain > dry && snow > rain, [dry, rain, snow].map((d) => d.toFixed(1) + " m").join(", "));
ok("a slope speeds up and slows down", go(V, { ...road, slope: -0.05 }, 6, { push: 0 }, fresh({ speed: 20 })).s.speed > 20 && go(V, { ...road, slope: 0.05 }, 6, { push: 0 }, fresh({ speed: 20 })).s.speed < 18, "");
for (const [n, sport] of [["Tour", false], ["Sport", true]]) for (const v of [8, 20, 40, 70]) {
  const s = fresh({ speed: v }), b = bodyOf(V); let g = 0, sl = 0; const a0 = 0;
  for (let k = 0; k < 180; k++) { drive(s, b, { gas: 0.4, brake: 0, steer: 1, push: b.drag * v * v + 1.5, sport }, road, 1 / 60); g = Math.max(g, Math.abs(s.lat)); sl = Math.max(sl, Math.abs(s.slide)); }
  ok(`${n} full lock at ${v * 3.6 | 0} km/h`, s.turned > 0 && g < 24 && sl < 0.95 && Number.isFinite(s.x) && noseOf(s) > 0.3, `${(g / G).toFixed(2)} g, slip ${(sl * 57.3).toFixed(0)} deg, turned ${(noseOf(s) * 57.3).toFixed(0)} deg, now ${(s.speed * 3.6).toFixed(0)}`);
  for (let k = 0; k < 120; k++) drive(s, b, { gas: 0, brake: 0, steer: 0, push: 0, sport }, road, 1 / 60);
  ok("  …and it straightens by itself", Math.abs(s.slide) < 0.03 && Math.abs(s.spin) < 0.05, `${(s.slide * 57.3).toFixed(1)} deg`);
}
{ const s = fresh({ speed: 25 }), b = bodyOf(V); let sl = 0; for (let k = 0; k < 70; k++) { drive(s, b, { brake: 0, hand: true, steer: 1, push: 0 }, road, 1 / 60); sl = Math.max(sl, Math.abs(s.slide)); } ok("the handbrake swings the tail out", sl > 0.25, (sl * 57.3).toFixed(0) + " deg"); }
for (const hz of [20, 30, 60, 144]) { const s = fresh({ speed: 30 }), b = bodyOf(V); for (let k = 0; k < hz * 2; k++) drive(s, b, { brake: 0, steer: 0.5, push: 3 }, road, 1 / hz); ok(`the same at ${hz} pictures a second`, Math.abs(s.x + 42) < 30, `x ${s.x.toFixed(2)} z ${s.z.toFixed(2)}`); }
{ const s = fresh({ speed: -8, }), b = bodyOf(V); for (let k = 0; k < 60; k++) drive(s, b, { brake: 0, steer: 1, push: -2 }, road, 1 / 60); ok("reversing turns the other way", s.speed < -6 && noseOf(s) < -0.2, `${s.speed.toFixed(1)} ${(noseOf(s) * 57.3).toFixed(0)} deg`); }
{ const s = fresh({ speed: 0 }), b = bodyOf(V); for (let k = 0; k < 300; k++) drive(s, b, { brake: 0, steer: 0, push: 0 }, { ...road, slope: 0.03 }, 1 / 60); ok("a parked car stays put", Math.abs(s.speed) < 0.05 && Math.abs(s.z) < 0.3, s.z.toFixed(3)); }
{ const s = fresh({ speed: 30 }), o = { mass: 1700, vx: 0, vz: -12 }, m = 1500, p0 = m * velocityOf(s)[1] + o.mass * o.vz, e0 = m * 900 + o.mass * 144; hitCar(s, m, o, 0, 1); const v = velocityOf(s), p1 = m * v[1] + o.mass * o.vz, e1 = m * (v[0] ** 2 + v[1] ** 2) + o.mass * (o.vx ** 2 + o.vz ** 2); ok("a crash keeps momentum and loses energy", Math.abs(p0 - p1) < 1 && e1 < e0, `you ${s.speed.toFixed(1)}, other ${(-o.vz).toFixed(1)} m/s`); }
{ const s = fresh({ speed: 40, yaw: 0.2 }); const hit = hitWall(s, 1, 0); ok("a barrier turns the car along it", velocityOf(s)[0] > 0 && s.speed < 39.5 && s.speed > 30, `hit ${hit.toFixed(1)}, then ${s.speed.toFixed(1)} m/s`); }
{ const s = fresh({ y: 5, groundY: 0 }); let t = 0, h = 0; while (!h && t < 3) { h = fall(s, 0, 1 / 120); t += 1 / 120; } ok("a fall of 5 m takes 1 second", Math.abs(t - 1.01) < 0.04 && Math.abs(h - 9.9) < 0.3, `${t.toFixed(2)} s, lands at ${h.toFixed(1)} m/s`); }
{ const road = (z) => 8 * Math.sin(z * 0.0021) + 3 * Math.sin(z * 0.0067 + 2); let off = 0, lag = 0, v; for (const fps of [30, 60, 144]) { const s = fresh({ z: 0, y: road(0) }); v = 0; for (let k = 0; k < fps * 60; k++) { const dt = (1 + 0.3 * Math.sin(k * 7)) / fps; v = Math.min(78, v + 14 * dt); s.z -= v * dt; fall(s, road(s.z), dt); off += s.air > 0 ? 1 : 0; lag = Math.max(lag, Math.abs(s.y - road(s.z))); } } ok("at 280 km/h up and down hill the tyres never leave the road", off === 0 && lag < 0.001, off + " frames in the air, " + lag.toFixed(3) + " m off"); }
{ const s = fresh({ y: 0, groundY: 0 }); let air = 0; for (let k = 0; k < 120; k++) { fall(s, k < 10 ? 0 : -2, 1 / 60); air += s.air > 0 ? 1 : 0; } ok("over an edge it falls", air > 30 && air < 45, air + " frames"); }
{ const s = fresh({ speed: 20, spin: 2 }); let t = 0; while (Math.abs(s.speed) > 0.05 && t < 9) { tumble(s, 1 / 60); t += 1 / 60; } ok("a wreck skids to a stop", t > 2 && t < 3.5, t.toFixed(1) + " s, " + Math.hypot(s.x, s.z).toFixed(0) + " m"); }
console.log(bad ? bad + " FAILED" : "all good"); process.exit(bad ? 1 : 0);
