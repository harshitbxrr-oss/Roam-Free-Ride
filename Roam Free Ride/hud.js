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
export function createMap(canvas, w) {
  const g = canvas.getContext("2d");
  let next = 0;
  return (now) => {
    if (now < next || !canvas.offsetWidth) return;
    next = now + 90;
    const dpr = Math.min(2, devicePixelRatio || 1), S = Math.round(canvas.offsetWidth * dpr);
    if (canvas.width !== S) canvas.width = canvas.height = S;
    const { state } = w, R = S / 2, k = S / 620, co = Math.cos(state.yaw), si = Math.sin(state.yaw), cy = R * 1.32;
    const to = (x, z) => { const dx = x - state.x, dz = z - state.z; return [R + (dx * co - dz * si) * k, cy + (dx * si + dz * co) * k]; };
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, S, S);
    g.save(); g.beginPath(); g.arc(R, R, R - dpr, 0, TAU); g.clip();
    g.fillStyle = "rgba(26,34,52,.72)"; g.fillRect(0, 0, S, S);
    // water, one strip of shore at a time
    const z0 = state.z + 260, z1 = state.z - 620, step = 20;
    g.fillStyle = "rgba(58,150,190,.9)";
    for (let z = z0; z > z1; z -= step) {
      const m = z - step / 2;
      for (const [key, side, off] of [["lakeL", -1, 26], ["seaL", -1, 20], ["seaR", 1, 20]]) {
        const s = w.P(m, key); if (s < 0.45) continue;
        const near = off + (1 - s) * 80, a = to(w.roadX(z) + side * near, z), b = to(w.roadX(z - step) + side * near, z - step - 1), c = to(w.roadX(z - step) + side * 520, z - step - 1), d = to(w.roadX(z) + side * 520, z);
        g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.fill();
      }
    }
    const road = (from, till, col, wd) => { g.beginPath(); for (let z = from; z >= till; z -= 12) g.lineTo(...to(w.roadX(z), z)); g.strokeStyle = col; g.lineWidth = wd * dpr; g.stroke(); };
    g.lineJoin = g.lineCap = "round";
    road(z0, z1, "rgba(8,12,22,.75)", 7.5); road(z0, state.z, "#c9ced8", 3.6); road(state.z, z1, "#f3b43c", 3.6);
    for (const t of w.traffic) if (!t.idle) { const [x, y] = to(t.x, t.z); g.beginPath(); g.arc(x, y, 2.3 * dpr, 0, TAU); g.fillStyle = t.rival ? "#f6a62a" : t.lane < 0 ? "#ff7a5c" : "#fff"; g.fill(); }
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
