// What is shown over the road while driving: the round rev counter with the speed in it, and the round map.
const TAU = Math.PI * 2, FROM = 135, SWEEP = 270, TOP = 9;                 // the dial starts at the lower left, runs clockwise and goes up to 9,000 rpm
const at = (deg, r) => [100 + Math.cos(deg * TAU / 360) * r, 100 + Math.sin(deg * TAU / 360) * r];
const arc = (a, b, r) => { const [x0, y0] = at(a, r), [x1, y1] = at(b, r); return `M${x0.toFixed(2)} ${y0.toFixed(2)}A${r} ${r} 0 ${b - a > 180 ? 1 : 0} 1 ${x1.toFixed(2)} ${y1.toFixed(2)}`; };

export function createDial(svg, redline) {
  const deg = (k) => FROM + (k / TOP) * SWEEP, red = redline / 1000;
  let ticks = "", nums = "";
  for (let i = 0; i <= TOP * 5; i++) {
    const k = i / 5, big = i % 5 === 0, [x0, y0] = at(deg(k), 92), [x1, y1] = at(deg(k), big ? 81 : 87);
    ticks += `<path class="d-tick${big ? " big" : ""}${k >= red ? " red" : ""}" d="M${x0.toFixed(2)} ${y0.toFixed(2)}L${x1.toFixed(2)} ${y1.toFixed(2)}"/>`;
    if (big) { const [x, y] = at(deg(k), 70); nums += `<text class="d-num${k >= red ? " red" : ""}" x="${x.toFixed(1)}" y="${(y + 4).toFixed(1)}">${k}</text>`; }
  }
  const len = SWEEP / 360 * TAU * 96;
  svg.innerHTML = `<circle class="d-face" cx="100" cy="100" r="97"/><path class="d-rim" d="${arc(FROM, FROM + SWEEP, 96)}"/><path class="d-rim red" d="${arc(deg(red), FROM + SWEEP, 96)}"/>
    <path class="d-now" d="${arc(FROM, FROM + SWEEP, 96)}" stroke-dasharray="${len}" stroke-dashoffset="${len}"/>${ticks}${nums}<path class="d-needle" d="M176 100h22"/>`;
  const now = svg.querySelector(".d-now"), needle = svg.querySelector(".d-needle");
  return (rpm) => {
    const k = Math.min(1, rpm / 1000 / TOP);
    now.style.strokeDashoffset = String(len * (1 - k)); now.classList.toggle("red", rpm > redline);
    needle.setAttribute("transform", `rotate(${(FROM + k * SWEEP).toFixed(1)} 100 100)`);
  };
}

/** The map turns with the car: up is always the way you are facing. Road and water come from the game's own world. */
/* The land on the map: each landscape's own ground colour, the hills lit from one side, rock where it is steep and high, woods and water.
   It is worked out a line at a time as you come to it, and kept. */
import { LANDS as MORE_LANDS } from "./lands.js";
const LANDS = ["#4c7046", "#66904c", "#86a35a", "#8fa765", "#c0733f", "#dfe7f0", "#b5722f", "#877a5b", "#c9a853", "#cdbb7d", ...MORE_LANDS.map((l) => l.map)].map((c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)));
const CELL = 10, COLS = 128, ROWS = 128, LEFT = -COLS / 2 * CELL;
function landPicture(w) {
  const c = document.createElement("canvas"); c.width = COLS; c.height = ROWS;
  const g = c.getContext("2d", { willReadFrequently: true }), line = g.createImageData(COLS, 1), known = new Int32Array(ROWS).fill(1e9); let route = "", half = null;      // half: the line being worked out
  const go = (until) => { while (half) { if (half.steps.next().done) { known[half.i] = half.r; half = null; } else if (performance.now() > until) return false; } return true; };
  const draw = function* (r) {
    const z = r * CELL, y = w.roadY(z), mix = w.biomeMix(z), wet = [w.P(z, "lakeL"), w.P(z, "seaL"), w.P(z, "seaR")], woods = Math.min(0.5, w.P(z, "mtnTrees") / 2000), mid = w.roadX(z), base = [0, 0, 0];
    for (const [i, k] of mix) for (let n = 0; n < 3; n++) base[n] += LANDS[i][n] * k;
    let last = w.ground(LEFT - CELL, z);
    for (let i = 0; i < COLS; i++) {
      if (i % 8 === 7) yield;
      const x = LEFT + i * CELL, h = w.ground(x, z), side = x - mid, sea = side < 0 ? Math.max(wet[0], wet[1]) : wet[2], at = i * 4, d = line.data;
      if (w.river(x, z)) { d[at] = 70; d[at + 1] = 150; d[at + 2] = 182; }
      else if (sea > 0.4 && h < y - 5) { const deep = Math.min(1, (y - 5 - h) / 10); d[at] = 74 - 30 * deep; d[at + 1] = 158 - 36 * deep; d[at + 2] = 192 - 22 * deep; }
      else {
        const lit = Math.max(0.5, Math.min(1.4, 1 + (h - last) / CELL * 0.75)), rock = Math.max(0, Math.min(0.75, (h - y - 45) / 90)), n = Math.sin(i * 127.1 + r * 311.7) * 43758.5453, tree = n - Math.floor(n) < woods && Math.abs(side) > 24 ? 0.66 : 1;
        for (let k = 0; k < 3; k++) d[at + k] = (base[k] * (1 - rock) + [150, 146, 142][k] * rock) * lit * tree;
      }
      d[at + 3] = 255; last = h;
    }
    g.putImageData(line, 0, ((r % ROWS) + ROWS) % ROWS);
  };
  /** Lines from z0 (behind) to z1 (ahead); a few new ones each time. */
  c.update = (z0, z1) => {
    if (w.route() !== route) { route = w.route(); known.fill(1e9); half = null; }
    const a = Math.ceil(z0 / CELL), b = Math.floor(z1 / CELL), me = Math.round((z0 * 0.7 + z1 * 0.3) / CELL); let left = 10; const until = performance.now() + 2; if (!go(until)) return known;
    for (let k = 0; left && k < a - b; k++) for (const r of [me - k, me + k]) { const i = ((r % ROWS) + ROWS) % ROWS; if (r <= a && r >= b && known[i] !== r && left) { half = { r, i, steps: draw(r) }; left = go(until) && performance.now() < until ? left - 1 : 0; } }
    return known;
  };
  return c;
}
const ICONS = { land: "#f6a62a", tunnel: "#2b3550", view: "#3f8cff", water: "#3fc1e0", flag: "#e23b3b" };
/** A round mark for a place, with its little picture. */
function pin(g, kind, x, y, r) {
  g.save(); g.translate(x, y); g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fillStyle = ICONS[kind]; g.fill(); g.lineWidth = r * 0.24; g.strokeStyle = "#fff"; g.stroke();
  g.fillStyle = g.strokeStyle = "#fff"; g.lineWidth = r * 0.2; g.beginPath();
  if (kind === "tunnel") { g.arc(0, 0, r * 0.45, Math.PI, 0); g.lineTo(r * 0.45, r * 0.45); g.lineTo(-r * 0.45, r * 0.45); g.fill(); }
  else if (kind === "water") { for (const k of [-0.3, 0, 0.3]) { g.moveTo(k * r, -r * 0.45); g.lineTo(k * r, r * 0.45); } g.stroke(); }
  else if (kind === "flag") { g.moveTo(-r * 0.25, r * 0.5); g.lineTo(-r * 0.25, -r * 0.5); g.lineTo(r * 0.45, -r * 0.2); g.lineTo(-r * 0.25, r * 0.08); g.fill(); g.stroke(); }
  else if (kind === "land") { g.moveTo(-r * 0.6, r * 0.38); g.lineTo(-r * 0.12, -r * 0.42); g.lineTo(r * 0.14, 0); g.lineTo(r * 0.28, -r * 0.18); g.lineTo(r * 0.62, r * 0.38); g.fill(); }
  else { g.arc(0, 0, r * 0.32, 0, TAU); g.fill(); }
  g.restore();
}

export function createMap(canvas, w, list) {
  const g = canvas.getContext("2d", { willReadFrequently: true }), land = landPicture(w);
  let next = 0, told = "";
  const tell = (places) => {                                    // the next places by name, and how far
    const html = places.slice(0, 3).map((p) => `<li><i style="background:${ICONS[p.kind]}"></i><b>${p.name}</b><span>${w.far(p.d)}</span></li>`).join("");
    if (html !== told) list.innerHTML = told = html;
  };
  return (now) => {
    if (now < next || !canvas.offsetWidth) return;
    next = now + 90;
    const dpr = Math.min(2, devicePixelRatio || 1), S = Math.round(canvas.offsetWidth * dpr);
    if (canvas.width !== S) canvas.width = canvas.height = S;
    const { state } = w, R = S / 2, k = S / 620, co = Math.cos(state.yaw), si = Math.sin(state.yaw), cy = R * 1.32;
    const to = (x, z) => { const dx = x - state.x, dz = z - state.z; return [R + (dx * co - dz * si) * k, cy + (dx * si + dz * co) * k]; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S);
    g.save(); g.beginPath(); g.arc(R, R, R - dpr, 0, TAU); g.clip();
    g.fillStyle = "rgb(58,74,62)"; g.fillRect(0, 0, S, S);
    const z0 = state.z + 300, z1 = state.z - 640;
    land.update(z0, z1);
    // the kept picture, laid out in the world: it repeats every ROWS lines, so the two pieces that hold this stretch are drawn
    g.save(); g.translate(R, cy); g.scale(k, k); g.transform(co, si, -si, co, 0, 0); g.translate(-state.x, -state.z); g.imageSmoothingEnabled = true;
    const page = ROWS * CELL; for (let n = Math.floor(z1 / page); n <= Math.floor(z0 / page); n++) g.drawImage(land, LEFT - CELL / 2, n * page - CELL / 2, COLS * CELL, page + 1);
    g.restore();
    const white = w.snow(); if (white > 0.02) { g.fillStyle = `rgba(236,241,249,${(white * 0.6).toFixed(2)})`; g.fillRect(0, 0, S, S); }
    const road = (from, till, col, wd) => { g.beginPath(); for (let z = from; z >= till; z -= w.fine?.() ? 5 : 12) g.lineTo(...to(w.roadX(z), z)); g.strokeStyle = col; g.lineWidth = wd * dpr; g.stroke(); };
    g.lineJoin = g.lineCap = "round";
    road(z0, z1, "rgba(8,12,22,.85)", 7.5); road(z0, state.z, "#c9ced8", 3.6); road(state.z, z1, "#f3b43c", 3.6);
    const places = w.places(); tell(places); for (const p of places) if (p.d < 640) { const q = to(p.x ?? w.roadX(p.z), p.z); if (Math.hypot(q[0] - R, q[1] - R) < R - 9 * dpr) pin(g, p.kind, q[0], q[1], 6.5 * dpr); }
    for (const t of w.traffic) if (!t.idle) { const [x, y] = to(t.x, t.wz ?? t.z); g.beginPath(); g.arc(x, y, 2.3 * dpr, 0, TAU); g.fillStyle = t.rival ? "#f6a62a" : t.lane < 0 ? "#ff7a5c" : "#fff"; g.fill(); }
    for (const f of w.friends.values()) { const [x, y] = to(f.x, f.z); g.beginPath(); g.arc(x, y, 3.2 * dpr, 0, TAU); g.fillStyle = "#59d0ff"; g.fill(); }
    // you
    g.translate(R, cy); g.scale(dpr, dpr); g.beginPath(); g.moveTo(0, -9); g.lineTo(6.5, 7); g.lineTo(0, 3.6); g.lineTo(-6.5, 7); g.closePath();
    g.fillStyle = "#fff"; g.strokeStyle = "rgba(8,12,22,.8)"; g.lineWidth = 1.5; g.fill(); g.stroke();
    g.restore();
    g.beginPath(); g.arc(R, R, R - dpr, 0, TAU); g.strokeStyle = "rgba(255,255,255,.55)"; g.lineWidth = 1.4 * dpr; g.stroke();
    const nx = R + si * (R - 9 * dpr), ny = R - co * (R - 9 * dpr);                                    // north
    g.fillStyle = "#fff"; g.font = `700 ${10 * dpr}px Bahnschrift, "DIN Alternate", sans-serif`; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("N", nx, ny);
  };
}
