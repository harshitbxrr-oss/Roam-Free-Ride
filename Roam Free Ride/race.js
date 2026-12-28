// Road race: a standing start against rivals on your own side of the road, or against the friends in your private drive.
const NAMES = ["Asha", "Bruno", "Carmen", "Dmitri", "Elin", "Farid", "Greta", "Hiro", "Ines"];
const LEVEL = { easy: { grip: 7.6, top: 0.74, pull: 0.8 }, normal: { grip: 9.4, top: 0.87, pull: 0.95 }, hard: { grip: 11.2, top: 0.97, pull: 1.06 } };
const PICKS = [0, 1, 2, 3, 5, 4, 7, 6, 9, 8];                    // which of the road's cars take part, first on the grid first
const GAP = 8;                                             // metres between places on the grid
export const place = (n) => n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th");

/** w: what the race needs of the game: { THREE, scene, state, traffic, friends, me, roadX, roadY, roadYaw, wide, across, lane(row), rail, inTunnel(z), grip(), top(t), pull(t), carName(t), show(small, big, line), hide(), finished(result) } */
export function createRace(w) {
  let race = null, gates = null;
  const clock = () => (race.friends ? (race.since === Infinity ? -99 : (performance.now() - race.since) / 1000) : w.state.time) - race.go;      // (friends: all wait until everyone stands on the grid)

  /* ---------- the line across the road, and the arch over it ---------- */
  function gate(z, text) {
    const { THREE } = w, g = new THREE.Group(), half = w.rail + 0.9, c = document.createElement("canvas"); c.width = 1024; c.height = 96;
    const x = c.getContext("2d"); x.fillStyle = "#101a35"; x.fillRect(0, 0, 1024, 96); x.fillStyle = "#fff";
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) { x.fillRect(i * 24, j * 24, 24, 24); x.fillRect(880 + i * 24, j * 24, 24, 24); }
    x.fillStyle = "#f6a62a"; x.font = '700 66px Bahnschrift, "DIN Alternate", sans-serif'; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(text, 512, 52);
    const pic = new THREE.CanvasTexture(c); pic.colorSpace = THREE.SRGBColorSpace; pic.anisotropy = 8;
    const steel = new THREE.MeshStandardMaterial({ color: "#c7ccd4", metalness: 0.8, roughness: 0.4 }), board = new THREE.MeshStandardMaterial({ map: pic, emissive: "#ffffff", emissiveMap: pic, emissiveIntensity: 0.35, roughness: 0.6 });
    if (!w.inTunnel(z)) {
      for (const s of [-1, 1]) for (const o of [-0.35, 0.35]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 9.5, 12), steel); p.position.set(s * half, 2.6, o); p.castShadow = true; g.add(p); }
      const b = new THREE.Mesh(new THREE.BoxGeometry(half * 2, 1.9, 0.6), [steel, steel, steel, steel, board, board]); b.position.y = 6.5; b.castShadow = true; g.add(b);
    }
    const k = document.createElement("canvas"); k.width = 256; k.height = 32; const y = k.getContext("2d"); y.fillStyle = "#e9e9e6"; y.fillRect(0, 0, 256, 32); y.fillStyle = "#17181a"; for (let i = 0; i < 32; i++) for (let j = 0; j < 4; j++) if ((i + j) % 2) y.fillRect(i * 8, j * 8, 8, 8);
    const kt = new THREE.CanvasTexture(k); kt.colorSpace = THREE.SRGBColorSpace; kt.magFilter = THREE.NearestFilter; kt.anisotropy = 8;
    const line = new THREE.Mesh(new THREE.PlaneGeometry(w.rail * 2 - 1.2, 2.4).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: kt, roughness: 0.8, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
    line.position.y = 0.06; line.receiveShadow = true; g.add(line);
    g.position.set(w.roadX(z), w.roadY(z), z); g.rotation.set(Math.atan2(w.roadY(z - 1) - w.roadY(z + 1), 2), w.roadYaw(z), 0, "YXZ");
    w.scene.add(g); return g;
  }
  function clearGates() {
    for (const g of gates || []) { w.scene.remove(g); g.traverse((o) => { if (!o.isMesh) return; o.geometry.dispose(); for (const m of [].concat(o.material)) { m.map?.dispose(); m.dispose(); } }); }
    gates = null;
  }
  /** The arches of a time trial or a race: from here to there. */
  function setGates(a, b) { clearGates(); gates = [gate(a, "START"), gate(b, "FINISH")]; }

  /* ---------- the rivals ---------- */
  /** How fast this bend can be taken, and so how fast to go now to be slow enough when it comes. */
  function paceAt(z, grip) {
    let v = 200;
    for (let s = 0; s <= 200; s += 12) {
      const q = z - s, d1 = (w.roadX(q + 4) - w.roadX(q - 4)) / 8, d2 = (w.roadX(q + 4) - 2 * w.roadX(q) + w.roadX(q - 4)) / 16, bend = Math.abs(d2) / Math.pow(1 + d1 * d1, 1.5);
      v = Math.min(v, Math.sqrt(grip / Math.max(bend, 1e-5) + 2 * 9 * s));
    }
    return v;
  }
  function drive(t, dt, on) {
    const r = t.rival, L = LEVEL[r.level || race.level], others = [...w.traffic.filter((o) => o.rival && o !== t).map((o) => ({ z: o.z, a: o.rival.off, v: o.speed })), { z: w.beside(w.state.x, w.state.z), a: w.across(w.state.x, w.state.z), v: w.state.speed }];
    const lead = w.beside(w.state.x, w.state.z) - t.z, close = r.level || race.over ? 1 : lead > 90 ? 0.95 : lead < -90 ? 1.05 : 1;            // keeps the field together
    let want = Math.min(paceAt(t.z, L.grip * r.skill * w.grip()), w.top(t) * L.top * r.skill) * close;
    if (r.time !== undefined) want = Math.min(want, 30); want = Math.min(want, w.fordSpeed(t.z, 1));
    // someone slower ahead: round them if a lane is free, else wait behind
    const inWay = (off, back, ahead) => others.some((o) => Math.abs(o.a - off) < 2.3 && t.z - o.z > -back && t.z - o.z < ahead);
    const front = others.filter((o) => Math.abs(o.a - r.off) < 2.3 && t.z - o.z > 0 && t.z - o.z < 8 + t.speed * 0.8).sort((a, b) => b.z - a.z)[0];
    r.wait -= dt;
    if (front && front.v < want) {
      if (r.wait <= 0) { const free = [r.row + 1, r.row - 1].filter((k) => k >= 0 && k < 3 && !inWay(w.lane(k), 7, 14 + t.speed * 0.6)); if (free.length) { r.row = free[free.length > 1 && r.side ? 1 : 0]; r.wait = 1.6; } }
      const d = t.z - front.z - 5.4; want = Math.min(want, Math.max(0, front.v + d * 0.9));
    }
    if (!on) want = 0;
    t.speed = want > t.speed ? Math.min(want, t.speed + w.pull(t) * L.pull * r.skill * (1 - t.speed / (w.top(t) * 1.05)) * dt) : Math.max(want, t.speed - 15 * dt);
    const side = Math.max(-2.6, Math.min(2.6, (w.lane(r.row) - r.off) * 1.6)) * Math.min(1, t.speed / 12), slope = (w.roadX(t.z - 1) - w.roadX(t.z + 1)) / 2;
    r.off += side * dt; t.z -= (t.speed * dt) / Math.hypot(1, slope);
    [t.x, t.wz] = w.spot(t.z, r.off);
    const m = t.mesh; m.position.set(t.x, w.roadY(t.z), t.wz); m.rotation.y = w.roadYaw(t.z) - Math.atan2(side, Math.max(8, t.speed));
    for (const wh of m.userData.wheels) wh.spin.rotation.x += (t.speed * dt) / m.userData.wheelR;
    m.userData.throwRoom?.(front ? Math.max(1, t.z - front.z - 4) : 22);
  }

  /* ---------- one rival beside you in a time trial: no help and no waiting for you ---------- */
  let alone = null;
  function duel(level, from) {
    endDuel();
    const k = { easy: 4, normal: 0, hard: 1 }[level] ?? 0, t = w.traffic[PICKS[k]]; if (!t) return null;
    Object.assign(t, { idle: false, wrecked: false, lane: 1, row: 2, z: from, speed: 0, rival: { name: NAMES[k], row: 2, off: w.lane(2), skill: 1, side: 0, wait: 0, level } });
    t.mesh.visible = true; drive(t, 0, false);
    return (alone = { name: NAMES[k], car: t, time: undefined });
  }
  const moveDuel = (dt, on) => { if (alone) drive(alone.car, dt, on); };
  function endDuel() { if (!alone) return; const t = alone.car; alone = null; t.rival = null; t.idle = true; t.mesh.visible = false; t.speed = 0; t.lane = w.traffic.indexOf(t) % 2 ? 1 : -1; }

  /* ---------- a race ---------- */
  /** o: { len, from (z), rivals, level, friends: [ids in grid order] or null } */
  function start(o) {
    stop();
    const n = o.friends ? o.friends.length : o.rivals, slot = o.friends ? o.friends.indexOf(w.me()) : 0;
    race = { ...o, since: o.friends ? Infinity : performance.now(), go: 3.4 + (o.friends ? 1.5 : 0), grid: w.past(o.from, o.friends ? slot * GAP : 0), row: o.friends ? slot % 3 : 1, line: w.past(o.from, n * GAP), over: false };
    race.end = w.past(race.line, o.len); [race.x, race.z] = w.spot(race.grid, w.lane(race.row));
    if (!o.friends) {
      const picks = PICKS.slice(0, o.rivals);
      picks.forEach((i, k) => {
        const t = w.traffic[i], row = [0, 2, 1][k % 3]; if (!t) return;
        Object.assign(t, { idle: false, wrecked: false, lane: 1, row, z: w.past(o.from, GAP * (k + 1)), speed: 0, rival: { name: NAMES[k], row, off: w.lane(row), skill: 0.94 + ((k * 37) % 10) / 100, side: k % 2, wait: 0 } });
        t.mesh.visible = true; drive(t, 0, false);
      });
    }
    setGates(race.line, race.end);
    return race;
  }
  /** The start for friends: `at`, in this device's time, is when the lights go out. */
  function begin(at) { if (race?.friends && race.since === Infinity) race.since = at - race.go * 1000; }
  /** Who would stand on the grid with n rivals. Their cars are known once the road is loaded. */
  const lineup = (n) => PICKS.slice(0, n).map((i, k) => ({ name: NAMES[k], car: w.traffic[i] ? w.carName(w.traffic[i]) : "", color: w.traffic[i]?.color }));
  function stop() {
    if (!race) return;
    race = null; clearGates(); w.hide(); w.board(null);
    w.traffic.forEach((t, i) => { if (t.rival) { t.rival = null; t.lane = i % 2 ? 1 : -1; t.idle = true; t.mesh.visible = false; t.speed = 0; } });
  }
  const mine = () => w.along(w.beside(w.state.x, w.state.z));
  /** Everyone in the race, first to last. `at` is how far along they are; a time means they have finished. */
  function order() {
    const list = [{ you: true, name: "You", car: w.carName(null), at: mine(), time: race.time }];
    if (race.friends) for (const f of w.friends()) { if (race.friends.includes(f.id)) list.push({ id: f.id, name: f.name, car: f.carName, at: w.along(w.beside(f.x, f.z)), time: f.time }); }
    else for (const t of w.traffic) if (t.rival) list.push({ name: t.rival.name, car: w.carName(t), at: w.along(t.z), time: t.rival.time });
    return list.sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9) || b.at - a.at);
  }
  function update(dt) {
    if (!race) return;
    const t = clock(), s = w.state, on = t >= 0, me = mine(), end = w.along(race.end);
    if (performance.now() > (race.told || 0)) { race.told = performance.now() + 150; w.board(order().map((o) => ({ ...o, gap: o.at - me, gone: Math.max(0, Math.min(race.len, o.at - w.along(race.line))) })), race.len); }      // gap: metres ahead of you
    for (const c of w.traffic) if (c.rival) { drive(c, dt, on); if (c.rival.time === undefined && c.z <= race.end) c.rival.time = t; }
    if (!on) {
      Object.assign(s, { speed: 0, z: race.z, x: race.x, yaw: w.roadYaw(race.grid), dist: 0 });
      w.show("Road race", t > -3 ? String(Math.ceil(-t)) : "Ready", race.since === Infinity ? "Waiting until everyone is on the grid" : `${place(order().findIndex((o) => o.you) + 1)} on the grid`); return;
    }
    if (race.over) return;
    if (me >= end) { race.time = t; race.over = true; w.hide(); w.finished(t); return; }
    const list = order();
    w.show(`Road race · ${w.time(t)}`, `${place(list.findIndex((o) => o.you) + 1)} of ${list.length}`, t < 1.2 ? "Go" : `${w.dist(Math.max(0, end - me))} to go`);
  }
  /** How many of the other cars must be there for n rivals. */
  const needs = (n) => Math.max(0, ...PICKS.slice(0, n).map((i) => i + 1));
  return { needs, duel, moveDuel, endDuel, start, begin, stop, lineup, update, order, setGates, clearGates, on: () => !!race, now: () => race };
}
