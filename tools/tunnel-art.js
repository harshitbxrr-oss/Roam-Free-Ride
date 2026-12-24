// Draws the walls and vaults of the ten tunnels (models/tunnels/*.webp). All drawn by this program, no pictures from outside.
// Run it in a browser page: paintTunnel(name, rng) gives a 1024 x 1024 canvas, saved as WebP at quality 0.86.
const TAU = Math.PI * 2;
export const ART = {
  "Pine Forest": { vault: ["#4d7a4a", "#20502f", "#0d2a1c"], wall: wood, sky: canopy },
  Lakeside: { vault: ["#2f6f8f", "#1d4478", "#101f4d"], wall: tiles, sky: stars },
  "Hill Village": { vault: ["#f6e3c0", "#f0cf9a", "#e2a56a"], wall: bricks, sky: garland },
  "Coast Road": { vault: ["#cfeaf5", "#7cc2e6", "#2f86c4"], wall: azulejo, sky: clouds },
  "Desert Canyon": { vault: ["#ffcf7a", "#ee8a4a", "#8c3350"], wall: carpet, sky: dunes },
  "Snowy Pass": { vault: ["#8fc7e6", "#2b5f9a", "#0b1f48"], wall: ice, sky: aurora },
  "Autumn Woods": { vault: ["#f3b765", "#c4622d", "#5e2222"], wall: bricks, sky: leavesFalling },
  "Highland Moor": { vault: ["#8d7fae", "#4a4580", "#1c1c44"], wall: knots, sky: moon },
  Savanna: { vault: ["#ffd873", "#f59a3a", "#b8442e"], wall: mud, sky: plains },
  "Island Causeway": { vault: ["#3fd0d0", "#1487b8", "#0a3f7e"], wall: coral, sky: fishes },
};
/* ---------- little drawings ---------- */
const line = (x, col, w, pts) => { x.strokeStyle = col; x.lineWidth = w; x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); };
const dot = (x, a, b, s, col) => { x.fillStyle = col; x.beginPath(); x.arc(a, b, s, 0, TAU); x.fill(); };
const star = (x, a, b, s, n = 4, thin = 0.4, turn = 0) => { x.beginPath(); for (let i = 0; i < n * 2; i++) { const q = turn + (i * Math.PI) / n, d = i % 2 ? s * thin : s; x.lineTo(a + Math.cos(q) * d, b + Math.sin(q) * d); } x.closePath(); x.fill(); };
const leaf = (x, a, b, s, turn, col, wide = 0.42) => { x.save(); x.translate(a, b); x.rotate(turn); x.fillStyle = col; x.beginPath(); x.moveTo(-s, 0); x.quadraticCurveTo(0, -s * wide * 2, s, 0); x.quadraticCurveTo(0, s * wide * 2, -s, 0); x.fill(); x.strokeStyle = "rgba(0,0,0,.18)"; x.lineWidth = Math.max(1, s * 0.07); x.beginPath(); x.moveTo(-s, 0); x.lineTo(s * 0.8, 0); x.stroke(); x.restore(); };
const flower = (x, a, b, s, col, heart, turn = 0) => { for (let i = 0; i < 5; i++) { const q = turn + (i * TAU) / 5; x.save(); x.translate(a + Math.cos(q) * s * 0.55, b + Math.sin(q) * s * 0.55); x.rotate(q); x.fillStyle = col; x.beginPath(); x.ellipse(0, 0, s * 0.55, s * 0.38, 0, 0, TAU); x.fill(); x.restore(); } dot(x, a, b, s * 0.24, heart); };
const maple = (x, a, b, s, turn, col) => { x.save(); x.translate(a, b); x.rotate(turn); x.fillStyle = col; x.beginPath(); const R = [1, 0.42, 0.86, 0.36, 0.66, 0.3, 0.25, 0.3, 0.66, 0.36, 0.86, 0.42]; R.forEach((k, i) => { const q = -Math.PI / 2 + (i * TAU) / R.length; x.lineTo(Math.cos(q) * s * k, Math.sin(q) * s * k); }); x.closePath(); x.fill(); line(x, col, s * 0.09, [[0, 0], [0, s * 0.95]]); x.restore(); };
const bird = (x, a, b, s, col) => { x.strokeStyle = col; x.lineWidth = s * 0.14; x.beginPath(); x.moveTo(a - s, b - s * 0.1); x.quadraticCurveTo(a - s * 0.45, b - s * 0.55, a, b); x.quadraticCurveTo(a + s * 0.45, b - s * 0.55, a + s, b - s * 0.1); x.stroke(); };
const fish = (x, a, b, s, dir, col, stripe) => { x.save(); x.translate(a, b); x.scale(dir, 1); x.fillStyle = col; x.beginPath(); x.ellipse(0, 0, s, s * 0.5, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(-s * 0.8, 0); x.lineTo(-s * 1.5, -s * 0.5); x.lineTo(-s * 1.3, 0); x.lineTo(-s * 1.5, s * 0.5); x.closePath(); x.fill(); x.fillStyle = stripe; for (const k of [-0.25, 0.25]) { x.beginPath(); x.ellipse(k * s, 0, s * 0.09, s * 0.42, 0, 0, TAU); x.fill(); } dot(x, s * 0.62, -s * 0.1, s * 0.1, "#fff"); dot(x, s * 0.65, -s * 0.1, s * 0.05, "#111"); x.restore(); };
/** Something drawn near an edge is drawn at the other edge too, so the picture runs on without a seam. */
const round = (a, s, draw) => { draw(a); if (a < s) draw(a + 1024); if (a > 1024 - s) draw(a - 1024); };

/* ---------- walls: from `top` down to `foot` ---------- */
function blocks(x, r, top, foot, h, w, cols, joint) { x.fillStyle = joint; x.fillRect(0, top, 1024, foot - top); let j = 0; for (let y = foot; y > top; y -= h, j++) for (let a = j % 2 ? -w / 2 : 0; a < 1024; a += w) { const c = cols[Math.floor(r() * cols.length)]; for (const o of a < 0 ? [a, a + 1024] : [a]) { x.fillStyle = c; x.fillRect(o + 2, y - h + 2, w - 4, h - 4); x.fillStyle = "rgba(255,255,255,.12)"; x.fillRect(o + 2, y - h + 2, w - 4, 3); } } }
const band = (x, top, cols) => { let y = top; for (const [h, c] of cols) { x.fillStyle = c; x.fillRect(0, y - h, 1024, h); y -= h; } };
function wood(x, r, top, foot) {
  const n = 16, w = 1024 / n, C = ["#7a5432", "#8a6139", "#6c4a2b", "#94693f"];
  for (let i = 0; i < n; i++) { x.fillStyle = C[Math.floor(r() * 4)]; x.fillRect(i * w, top, w, foot - top); for (let k = 0; k < 7; k++) { const a = i * w + r() * w; line(x, "rgba(40,22,8,.28)", 1 + r() * 1.5, [[a, top], [a + (r() - 0.5) * 6, foot]]); } line(x, "#3a2412", 3, [[i * w, top], [i * w, foot]]); }
  for (let i = 0; i < 8; i++) { const a = 64 + i * 128, s = i % 2 ? 50 : 66; for (let k = 0; k < 4; k++) { const b = foot - 22 - k * s * 0.42, q = s * (0.62 - k * 0.13); x.fillStyle = k % 2 ? "#2e6a3c" : "#255a33"; x.beginPath(); x.moveTo(a - q, b); x.lineTo(a, b - s * 0.7); x.lineTo(a + q, b); x.fill(); } }      // a row of pines, cut in wood
  band(x, top, [[14, "#c79a5b"], [28, "#5a3a20"], [10, "#c79a5b"]]); for (let i = 0; i < 32; i++) leaf(x, i * 32 + 16, top - 28, 13, i % 2 ? 0.5 : -0.5, "#8dbf6a");
}
function tiles(x, r, top, foot) {
  const T = ["#1f8a8c", "#2aa39b", "#17707e", "#49b8a8", "#e9dcc0", "#d9a441"], n = 48, w = 1024 / n;
  for (let j = 0; foot - j * w > top; j++) for (let i = 0; i < n; i++) { const m = (i + 100) % 12, d = Math.abs(m - 6) + Math.abs((j % 12) - 5); x.fillStyle = d === 4 || d === 0 ? T[5] : d === 3 ? T[4] : T[Math.floor(r() * 4)]; x.fillRect(i * w + 1, foot - (j + 1) * w + 1, w - 2, w - 2); }
  band(x, top, [[12, "#d9a441"], [34, "#efe5cf"], [8, "#d9a441"]]); const p = []; for (let i = 0; i <= 256; i++) p.push([i * 4, top - 29 - Math.sin((i / 256) * Math.PI * 24) * 10]); line(x, "#1f7f86", 5, p);
}
function bricks(x, r, top, foot, L) {
  const old = L === "Autumn Woods"; blocks(x, r, top, foot, 23, 64, old ? ["#9a4a32", "#a9573a", "#86402c", "#b5653f"] : ["#d8b48a", "#cfa777", "#e3c49c", "#c69a6b"], old ? "#4a2a20" : "#a88560");
  for (let i = 0; i < 4; i++) { const a = 128 + i * 256, h = foot - top; x.fillStyle = old ? "#3c2018" : "#7a5638"; x.beginPath(); x.moveTo(a - 44, foot); x.lineTo(a - 44, top + h * 0.5); x.arc(a, top + h * 0.5, 44, Math.PI, 0); x.lineTo(a + 44, foot); x.fill();      // niches with a pot of flowers or a heap of leaves
    if (old) for (let k = 0; k < 16; k++) maple(x, a - 34 + r() * 68, foot - 8 - r() * 40, 12 + r() * 6, r() * 6, ["#e8742a", "#f2b233", "#d1402a"][k % 3]);
    else { x.fillStyle = "#c0603c"; x.beginPath(); x.moveTo(a - 24, foot - 40); x.lineTo(a + 24, foot - 40); x.lineTo(a + 15, foot); x.lineTo(a - 15, foot); x.fill(); for (let k = 0; k < 13; k++) { const q = r() * TAU, d = r() * 30; leaf(x, a + Math.cos(q) * d, foot - 66 + Math.sin(q) * d * 0.7, 10, q, "#4f8a45"); } for (let k = 0; k < 8; k++) { const q = r() * TAU, d = r() * 28; flower(x, a + Math.cos(q) * d, foot - 70 + Math.sin(q) * d * 0.7, 9, ["#e8506a", "#ffffff", "#f3b63e"][k % 3], "#ffe48a"); } } }
  band(x, top, old ? [[12, "#e0a04a"], [30, "#5e2a1e"], [12, "#e0a04a"]] : [[12, "#b5533c"], [30, "#fff4df"], [12, "#b5533c"]]); for (let i = 0; i < 24; i++) old ? maple(x, i * 42.67 + 21, top - 27, 13, i, i % 2 ? "#f2b233" : "#e8742a") : flower(x, i * 42.67 + 21, top - 27, 10, i % 2 ? "#d8604a" : "#4a7fb0", "#f3c14e");
}
function azulejo(x, r, top, foot) {
  const w = 64; x.fillStyle = "#f6fafc"; x.fillRect(0, top, 1024, foot - top);
  for (let j = 0; foot - j * w > top - w; j++) for (let i = 0; i < 16; i++) { const a = i * w + w / 2, b = foot - j * w - w / 2; x.save(); x.beginPath(); x.rect(0, top, 1024, foot - top); x.clip(); const c = (i + j) % 2 ? "#1d5fa8" : "#3f8fce"; x.fillStyle = c; star(x, a, b, 24, 4, 0.36); x.strokeStyle = c; x.lineWidth = 3; for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { x.beginPath(); x.arc(a + p * 32, b + q * 32, 17, 0, TAU); x.stroke(); } dot(x, a, b, 5, "#f2c14e"); x.strokeStyle = "rgba(60,100,140,.4)"; x.lineWidth = 1.5; x.strokeRect(i * w, b - 32, w, w); x.restore(); }
  band(x, top, [[10, "#1d5fa8"], [36, "#ffffff"], [10, "#1d5fa8"]]); for (let i = 0; i < 16; i++) { x.strokeStyle = "#2a78c0"; x.lineWidth = 5; x.beginPath(); x.arc(i * 64 + 26, top - 24, 13, Math.PI * 0.9, TAU * 1.08); x.stroke(); x.beginPath(); x.moveTo(i * 64 - 8, top - 16); x.quadraticCurveTo(i * 64 + 26, top - 8, i * 64 + 56, top - 16); x.stroke(); }
}
function carpet(x, r, top, foot) {
  const h = foot - top, bandsC = [["#8f2f2a", 0.2], ["#e6b45c", 0.05], ["#c4562f", 0.5], ["#e6b45c", 0.05], ["#8f2f2a", 0.2]]; let y = foot; for (const [c, k] of bandsC) { x.fillStyle = c; x.fillRect(0, y - h * k, 1024, h * k + 1); y -= h * k; }
  const mid = foot - h * 0.5; for (let i = 0; i < 8; i++) { const a = 64 + i * 128; for (const [s, c] of [[56, "#5e1f2a"], [44, "#f0cf8a"], [32, "#1f7a78"], [18, "#f0cf8a"], [9, "#8f2f2a"]]) { x.fillStyle = c; x.beginPath(); x.moveTo(a - s, mid); x.lineTo(a, mid - s * 0.8); x.lineTo(a + s, mid); x.lineTo(a, mid + s * 0.8); x.fill(); } }
  for (const b of [foot - h * 0.1, top + h * 0.1]) for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? "#f0cf8a" : "#2a8a80"; x.beginPath(); x.moveTo(i * 32, b + 11); x.lineTo(i * 32 + 16, b - 11); x.lineTo(i * 32 + 32, b + 11); x.fill(); }
  band(x, top, [[14, "#7a3a24"], [26, "#f6d9a0"], [14, "#7a3a24"]]); for (let i = 0; i < 32; i++) { x.fillStyle = "#c4562f"; star(x, i * 32 + 16, top - 27, 10, 8, 0.6); }
}
function ice(x, r, top, foot) {
  const g = x.createLinearGradient(0, foot, 0, top); g.addColorStop(0, "#4f9cc8"); g.addColorStop(1, "#d6f2ff"); x.fillStyle = g; x.fillRect(0, top, 1024, foot - top);
  for (let k = 0; k < 150; k++) { const a = r() * 1024, b = top + r() * (foot - top), s = 24 + r() * 46, q = r() * 6; round(a, 80, (o) => { x.fillStyle = `rgba(${r() < 0.5 ? "255,255,255" : "40,130,190"},${0.08 + r() * 0.12})`; x.beginPath(); for (let i = 0; i < 4; i++) { const t = q + i * 1.6; x.lineTo(o + Math.cos(t) * s, Math.max(top, Math.min(foot, b + Math.sin(t) * s))); } x.fill(); }); }
  for (let i = 0; i < 9; i++) { const a = 57 + i * 113.8, b = (top + foot) / 2 + (i % 2 ? 18 : -18), s = i % 2 ? 34 : 46; for (let k = 0; k < 6; k++) { const q = (k * TAU) / 6, c = Math.cos(q), d = Math.sin(q); line(x, "#ffffff", 4, [[a, b], [a + c * s, b + d * s]]); for (const m of [0.5, 0.75]) for (const t of [-0.6, 0.6]) line(x, "#ffffff", 3, [[a + c * s * m, b + d * s * m], [a + c * s * m + Math.cos(q + t) * s * 0.24, b + d * s * m + Math.sin(q + t) * s * 0.24]]); } }
  band(x, top, [[10, "#ffffff"], [38, "#3f86b8"], [8, "#ffffff"]]); for (let i = 0; i < 20; i++) { const a = i * 51.2 + 25; line(x, "#7a4a52", 3, [[a - 24, top - 24 + (i % 2) * 6], [a + 24, top - 34 + (i % 2) * 6]]); flower(x, a, top - 29, 12, "#ffb3d1", "#ffe58f", i); flower(x, a + 19, top - 22, 7, "#ffd6e6", "#ff9fc0", i * 2); }      // a branch in blossom
}
function knots(x, r, top, foot) {
  blocks(x, r, top, foot, 46, 102.4, ["#767b88", "#6a6f7c", "#838896", "#5f6470"], "#3c4050"); const mid = (top + foot) / 2;
  for (const [w, c] of [[17, "#2d2f44"], [10, "#b9a6e0"]]) for (const s of [-1, 1]) { const p = []; for (let i = 0; i <= 256; i++) p.push([i * 4, mid + s * Math.sin((i / 256) * TAU * 8) * 32]); line(x, c, w, p); }
  for (let i = 0; i < 16; i++) { dot(x, i * 64 + 32, mid, 9, "#e8dcff"); }
  band(x, top, [[12, "#c9b8ec"], [32, "#3a3560"], [10, "#c9b8ec"]]); for (let i = 0; i < 64; i++) { const a = i * 16 + 8; line(x, "#5d8a5a", 2, [[a, top - 14], [a + 3, top - 38]]); for (let k = 0; k < 4; k++) dot(x, a + (k % 2 ? 4 : -1), top - 24 - k * 5, 3.4, k % 2 ? "#c77fd8" : "#a35cc0"); }      // heather
}
function mud(x, r, top, foot) {
  x.fillStyle = "#b9743c"; x.fillRect(0, top, 1024, foot - top); for (let k = 0; k < 500; k++) { x.fillStyle = r() < 0.5 ? "rgba(255,220,160,.1)" : "rgba(70,30,10,.1)"; x.fillRect(r() * 1024, top + r() * (foot - top), 6 + r() * 40, 2 + r() * 4); }
  const h = foot - top, C = ["#2b1a14", "#f4e0b4", "#a8321f"]; for (const [y, s] of [[foot - 18, 1], [top + 18, -1]]) for (let i = 0; i < 32; i++) { x.fillStyle = C[i % 3]; x.beginPath(); x.moveTo(i * 32, y + 16 * s); x.lineTo(i * 32 + 16, y - 16 * s); x.lineTo(i * 32 + 32, y + 16 * s); x.fill(); }
  const b = foot - h * 0.5; for (let i = 0; i < 4; i++) { const a = 128 + i * 256; for (const [s, c] of [[46, C[1]], [38, C[2]], [28, C[1]], [18, C[0]]]) dot(x, a, b, s, c); x.fillStyle = C[1]; star(x, a, b, 16, 8, 0.4); for (const o of [-1, 1]) { const c = a + o * 88; line(x, C[0], 7, [[c - 26, b + 26], [c - 14, b - 4], [c + 22, b - 6], [c + 30, b + 26]]); line(x, C[0], 7, [[c + 22, b - 6], [c + 32, b - 32]]); line(x, C[0], 4, [[c + 32, b - 32], [c + 42, b - 28]]); line(x, C[0], 3, [[c + 32, b - 32], [c + 24, b - 48]]); } }      // running gazelles
  band(x, top, [[12, C[0]], [30, C[1]], [12, C[0]]]); for (let i = 0; i < 32; i++) { x.fillStyle = i % 2 ? C[2] : "#d08a2e"; x.fillRect(i * 32 + 6, top - 36, 20, 18); }
}
function coral(x, r, top, foot) {
  const g = x.createLinearGradient(0, foot, 0, top); g.addColorStop(0, "#e8cf9a"); g.addColorStop(0.22, "#5cc4c0"); g.addColorStop(1, "#28b0c4"); x.fillStyle = g; x.fillRect(0, top, 1024, foot - top);
  const grow = (a, b, q, s, w, c) => { if (s < 7) { dot(x, a, b, w * 0.7, c); return; } const m = a + Math.cos(q) * s, n = Math.max(top + 6, b + Math.sin(q) * s); line(x, c, w, [[a, b], [m, n]]); grow(m, n, q - 0.35 - r() * 0.3, s * 0.72, w * 0.76, c); grow(m, n, q + 0.35 + r() * 0.3, s * 0.72, w * 0.76, c); };
  x.lineCap = "round"; for (let i = 0; i < 9; i++) grow(60 + i * 113, foot, -Math.PI / 2 + (r() - 0.5) * 0.3, 34 + r() * 16, 12, ["#ff6f61", "#ffa3b5", "#ffb347", "#c86bd1", "#ff8a5c"][i % 5]); x.lineCap = "butt";
  for (let i = 0; i < 9; i++) { x.fillStyle = "#ffcf5c"; star(x, 116 + i * 110, foot - 16, 15, 5, 0.45, i); }
  band(x, top, [[10, "#fff3d6"], [36, "#0f8c9c"], [10, "#fff3d6"]]); for (let i = 0; i < 24; i++) { const a = i * 42.67 + 21; for (let k = -3; k <= 3; k++) line(x, "#ffe2b8", 3.4, [[a, top - 14], [a + k * 4.6, top - 40 + Math.abs(k) * 2.4]]); }      // shells
}

/* ---------- vaults: from the crown (0) down to `low` ---------- */
function stars(x, r, low) { for (let k = 0; k < 330; k++) { x.fillStyle = r() < 0.7 ? "#ffe2a0" : "#ffffff"; x.globalAlpha = 0.5 + r() * 0.5; star(x, r() * 1024, r() * (low - 26), 1.8 + r() ** 3 * 7.5, 4, 0.27); } x.globalAlpha = 1; }
function canopy(x, r, low) {
  for (let k = 0; k < 60; k++) dot(x, r() * 1024, r() * low * 0.7, 6 + r() * 16, "rgba(240,255,190,.1)");
  for (let i = 0; i < 4; i++) { const a = 128 + i * 256 + (r() - 0.5) * 60; const limb = (p, q, t, s, w) => { if (s < 20) return; const m = p + Math.cos(t) * s, n = q + Math.sin(t) * s; line(x, "#3c2a18", w, [[p, q], [m, n]]); limb(m, n, t - 0.25 - r() * 0.35, s * 0.76, w * 0.66); limb(m, n, t + 0.25 + r() * 0.35, s * 0.76, w * 0.66); }; limb(a, low, -Math.PI / 2, 190, 26); }
  const C = ["#3f8a47", "#5aa653", "#2c6b3a", "#86c25c", "#b9d86a"]; for (let k = 0; k < 950; k++) { const b = low * (0.02 + 0.78 * r() ** 0.8), a = r() * 1024; round(a, 26, (o) => leaf(x, o, b, 11 + r() * 13, r() * 6.3, C[Math.floor(r() * 5)])); }
}
function garland(x, r, low) {
  for (let i = 0; i < 8; i++) for (let j = 0; j < 6; j++) { x.strokeStyle = "rgba(180,96,50,.35)"; x.lineWidth = 4; x.strokeRect(i * 128 + 8, j * 136 + 6, 112, 120); }
  for (let j = 0; j < 5; j++) for (let i = 0; i < 2; i++) for (let k = 0; k <= 40; k++) { const u = k / 40, a = (i + u) * 512, b = 70 + j * 150 + Math.sin(u * Math.PI) * 74; leaf(x, a, b + 10, 15, k * 1.7, k % 2 ? "#5b9450" : "#7fb35e"); if (k % 2 === 0) flower(x, a % 1024, b, 14 + (k % 3) * 3, ["#d94f5c", "#ffffff", "#5a86c8", "#f0a63a", "#e98bb0"][(k / 2 + j) % 5], "#ffe48a", k); }
}
function clouds(x, r, low) {
  for (let k = 0; k < 13; k++) { const a = r() * 1024, b = 60 + r() * (low - 170), s = 26 + r() * 34; round(a, 170, (o) => { for (const [d, e, f] of [[0, 0, 1], [-1.3, 0.3, 0.7], [1.3, 0.25, 0.8], [2.3, 0.5, 0.5], [-2.2, 0.5, 0.45]]) dot(x, o + d * s, b + e * s, f * s, "rgba(255,255,255,.82)"); }); }
  for (let k = 0; k < 26; k++) bird(x, r() * 1024, 40 + r() * (low - 150), 14 + r() * 16, r() < 0.6 ? "#ffffff" : "#2c4f70");
  for (let i = 0; i < 4; i++) { const a = 110 + i * 256, b = low - 26; x.fillStyle = "#ffffff"; x.beginPath(); x.moveTo(a, b - 12); x.lineTo(a, b - 92); x.lineTo(a + 52, b - 12); x.fill(); x.fillStyle = "#ff7a59"; x.beginPath(); x.moveTo(a - 5, b - 12); x.lineTo(a - 5, b - 76); x.lineTo(a - 36, b - 12); x.fill(); x.fillStyle = "#7a4326"; x.beginPath(); x.moveTo(a - 44, b - 8); x.lineTo(a + 58, b - 8); x.lineTo(a + 40, b + 12); x.lineTo(a - 28, b + 12); x.fill(); }      // little sailing boats
  const p = []; for (let i = 0; i <= 256; i++) p.push([i * 4, low - 12 + Math.sin((i / 256) * TAU * 12) * 6]); line(x, "#1f77b0", 16, p);
}
function dunes(x, r, low) {
  const s = [512, low * 0.52]; for (const [k, c] of [[150, "rgba(255,240,180,.16)"], [112, "rgba(255,240,180,.25)"], [78, "#fff0b0"]]) dot(x, ...s, k, c);
  for (let i = 0; i < 24; i++) { const q = (i * TAU) / 24; line(x, "rgba(255,240,180,.4)", 5, [[s[0] + Math.cos(q) * 124, s[1] + Math.sin(q) * 124], [s[0] + Math.cos(q) * (i % 2 ? 205 : 170), s[1] + Math.sin(q) * (i % 2 ? 205 : 170)]]); }
  x.fillStyle = "#fff4cf"; for (let k = 0; k < 120; k++) { x.globalAlpha = 0.4 + r() * 0.5; star(x, r() * 1024, r() * low * 0.3, 2 + r() * 5, 4, 0.28); } x.globalAlpha = 1;
  [["#d8733c", 200, 2, 0], ["#b85530", 135, 3, 1.4], ["#8c3a28", 74, 2, 2.6]].forEach(([c, h, n, f]) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, low); for (let i = 0; i <= 128; i++) x.lineTo(i * 8, low - h - Math.sin((i / 128) * TAU * n + f) * 34); x.lineTo(1024, low); x.fill(); });
  for (let i = 0; i < 4; i++) { const a = 300 + i * 92, b = low - 108 + i * 4; x.fillStyle = "#3a1820"; x.beginPath(); x.ellipse(a, b, 25, 12, 0, 0, TAU); x.fill(); x.beginPath(); x.moveTo(a - 16, b - 6); x.quadraticCurveTo(a - 8, b - 32, a, b - 8); x.quadraticCurveTo(a + 8, b - 32, a + 16, b - 6); x.fill(); for (const l of [-16, -8, 10, 18]) line(x, "#3a1820", 4, [[a + l, b + 4], [a + l, b + 40]]); line(x, "#3a1820", 7, [[a + 22, b], [a + 38, b - 26]]); line(x, "#3a1820", 7, [[a + 37, b - 26], [a + 49, b - 23]]); }      // a caravan
}
function aurora(x, r, low) {
  stars(x, r, low * 0.8); for (const [c, y, f] of [["90,255,190", 0.3, 0], ["120,200,255", 0.42, 2], ["255,150,215", 0.52, 4]]) for (let i = 0; i < 256; i++) { const u = (i / 256) * TAU, b = low * y + Math.sin(u * 2 + f) * 46 + Math.sin(u * 5 + f) * 14, h = 130 + Math.sin(u * 9 + f) * 38, g = x.createLinearGradient(0, b - h, 0, b + 12); g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(0.85, `rgba(${c},.55)`); g.addColorStop(1, `rgba(${c},0)`); x.fillStyle = g; x.fillRect(i * 4, b - h, 4, h + 12); }
  [["#7fa8cc", 150, 5], ["#dcefff", 88, 7]].forEach(([c, h, n], j) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, low); for (let i = 0; i <= n * 2; i++) x.lineTo((i * 1024) / (n * 2), low - (i % 2 ? h * 1.35 : h * (0.4 + 0.1 * j))); x.lineTo(1024, low); x.fill(); });
  for (let i = 0; i < 5; i++) { const a = 100 + i * 205; line(x, "#4c3038", 9, [[a, low], [a - 5, low - 70]]); for (const [d, e] of [[-34, -96], [30, -104], [0, -126]]) line(x, "#4c3038", 5, [[a - 5, low - 64], [a + d, low + e]]); for (let k = 0; k < 44; k++) { const q = r() * TAU, d = Math.sqrt(r()) * 58; dot(x, a + Math.cos(q) * d, low - 108 + Math.sin(q) * d * 0.62, 6 + r() * 6, ["#ffb3d1", "#ff8fbd", "#ffd9e8"][k % 3]); } }      // trees in blossom under the lights
}
function leavesFalling(x, r, low) {
  for (let i = 0; i < 4; i++) { const a = 90 + i * 256; const limb = (p, q, t, s, w) => { if (s < 22) return; const m = p + Math.cos(t) * s, n = q + Math.sin(t) * s; line(x, "#3b1a16", w, [[p, q], [m, n]]); limb(m, n, t - 0.3 - r() * 0.3, s * 0.74, w * 0.64); limb(m, n, t + 0.3 + r() * 0.3, s * 0.74, w * 0.64); }; limb(a, low, -Math.PI / 2 + (r() - 0.5) * 0.2, 165, 22); }
  const C = ["#f2b233", "#e8742a", "#d1402a", "#ffd166", "#a82f22"]; for (let k = 0; k < 420; k++) { const a = r() * 1024, b = r() < 0.72 ? r() * low * 0.6 : r() * (low - 20); round(a, 30, (o) => maple(x, o, b, 13 + r() * 17, r() * 6.3, C[Math.floor(r() * 5)])); }
}
function moon(x, r, low) {
  stars(x, r, low * 0.75); const a = 300, b = low * 0.34; for (const [s, c] of [[130, "rgba(240,235,255,.12)"], [100, "rgba(240,235,255,.2)"], [72, "#f4f0ff"]]) dot(x, a, b, s, c); for (const [d, e, s] of [[-22, -16, 13], [18, 10, 17], [-6, 30, 9], [30, -28, 8]]) dot(x, a + d, b + e, s, "#d9d2ee");
  [["#6a5f98", 210, 2, 0.5], ["#4b4478", 140, 3, 2], ["#2f2c54", 72, 2, 4]].forEach(([c, h, n, f]) => { x.fillStyle = c; x.beginPath(); x.moveTo(0, low); for (let i = 0; i <= 128; i++) x.lineTo(i * 8, low - h - Math.sin((i / 128) * TAU * n + f) * 40 - Math.abs(Math.sin((i / 128) * Math.PI * 7 + f)) * 24); x.lineTo(1024, low); x.fill(); });
  const s = [760, low - 66]; x.fillStyle = "#17152c"; x.beginPath(); x.ellipse(...s, 40, 19, 0, 0, TAU); x.fill(); for (const l of [-26, -15, 14, 25]) line(x, "#17152c", 7, [[s[0] + l, s[1] + 6], [s[0] + l, s[1] + 56]]); line(x, "#17152c", 17, [[s[0] + 32, s[1] - 4], [s[0] + 50, s[1] - 44]]); line(x, "#17152c", 13, [[s[0] + 48, s[1] - 44], [s[0] + 70, s[1] - 38]]); for (const o of [-1, 1]) { line(x, "#17152c", 5, [[s[0] + 50, s[1] - 48], [s[0] + 50 + o * 24, s[1] - 92]]); line(x, "#17152c", 4, [[s[0] + 50 + o * 12, s[1] - 70], [s[0] + 50 + o * 32, s[1] - 74]]); }      // a stag on the ridge
}
function plains(x, r, low) {
  for (const [s, c] of [[170, "rgba(255,245,190,.18)"], [130, "rgba(255,245,190,.3)"], [98, "#fff2b0"]]) dot(x, 700, low * 0.55, s, c); for (let k = 0; k < 18; k++) bird(x, 380 + r() * 560, low * (0.16 + r() * 0.28), 12 + r() * 12, "#5a1f18");
  x.fillStyle = "#6a2a1a"; x.fillRect(0, low - 44, 1024, 44); for (let k = 0; k < 256; k++) line(x, "#6a2a1a", 3, [[k * 4, low - 40], [k * 4 + (r() - 0.5) * 10, low - 58 - r() * 16]]);
  for (const [a, s] of [[150, 1.25], [470, 0.8], [930, 1]]) { line(x, "#3a1510", 13 * s, [[a, low - 40], [a + 8 * s, low - 150 * s]]); for (const d of [-90, -45, 45, 90]) line(x, "#3a1510", 6 * s, [[a + 8 * s, low - 140 * s], [a + d * s, low - 214 * s]]); for (let k = 0; k < 9; k++) { x.fillStyle = "#3a1510"; x.beginPath(); x.ellipse(a + (k - 4) * 28 * s, low - (222 + (k % 3) * 12) * s, 34 * s, 13 * s, 0, 0, TAU); x.fill(); } }      // flat-topped trees
  for (const [a, s] of [[610, 1], [690, 0.62]]) { const b = low - 40; x.fillStyle = "#3a1510"; x.beginPath(); x.ellipse(a, b - 58 * s, 46 * s, 31 * s, 0, 0, TAU); x.fill(); dot(x, a + 48 * s, b - 70 * s, 22 * s, "#3a1510"); for (const l of [-32, -16, 18, 34]) line(x, "#3a1510", 13 * s, [[a + l * s, b - 40 * s], [a + l * s, b]]); line(x, "#3a1510", 9 * s, [[a + 62 * s, b - 64 * s], [a + 72 * s, b - 30 * s], [a + 66 * s, b - 12 * s]]); }      // an elephant and her calf
}
function fishes(x, r, low) {
  for (let i = 0; i < 12; i++) { const a = i * 85 + r() * 40; x.fillStyle = `rgba(220,255,255,${0.06 + r() * 0.08})`; x.beginPath(); x.moveTo(a, 0); x.lineTo(a + 34, 0); x.lineTo(a + 90, low); x.lineTo(a - 20, low); x.fill(); }
  for (let k = 0; k < 130; k++) { const a = r() * 1024, b = r() * low, s = 3 + r() * 9; x.strokeStyle = "rgba(235,255,255,.6)"; x.lineWidth = 2; x.beginPath(); x.arc(a, b, s, 0, TAU); x.stroke(); }
  const C = [["#ff8a3c", "#ffffff"], ["#ffd23f", "#23608f"], ["#ff5d73", "#ffe3b0"], ["#f4f7ff", "#2b6fc0"], ["#8be36b", "#1f7a5a"]]; for (let k = 0; k < 44; k++) { const a = r() * 1024, b = 40 + r() * (low - 110), s = 14 + r() * 20, [c, d] = C[Math.floor(r() * 5)], w = r() < 0.5 ? 1 : -1; round(a, 60, (o) => fish(x, o, b, s, w, c, d)); }
  const t = [420, low * 0.42]; x.fillStyle = "#3f8f5a"; x.beginPath(); x.ellipse(...t, 70, 52, 0, 0, TAU); x.fill(); x.fillStyle = "#8fc86a"; for (const [d, e] of [[0, 0], [-34, -14], [34, -14], [-30, 20], [30, 20], [0, -34], [0, 34]]) star(x, t[0] + d, t[1] + e, 13, 6, 0.86); x.fillStyle = "#74b878"; dot(x, t[0] + 86, t[1], 20, "#74b878"); for (const [d, e, q] of [[42, -56, -0.9], [42, 56, 0.9], [-52, -44, -2.3], [-52, 44, 2.3]]) leaf(x, t[0] + d, t[1] + e, 34, q, "#74b878", 0.34);      // a turtle
}


export function paintTunnel(name, rng) {
  const L = ART[name], r = rng(77 + name.length * 13 + name.charCodeAt(0)), H = 1024, top = H - 0.18 * H, low = top - 54, c = document.createElement("canvas"); c.width = c.height = 1024; const x = c.getContext("2d");
  const g = x.createLinearGradient(0, low, 0, 0); L.vault.forEach((v, i) => g.addColorStop([0, 0.35, 1][i], v)); x.fillStyle = g; x.fillRect(0, 0, 1024, low + 2);
  x.save(); x.beginPath(); x.rect(0, 0, 1024, low + 1); x.clip(); L.sky(x, r, low); x.restore(); L.wall(x, r, top, H, name); return c;
}
