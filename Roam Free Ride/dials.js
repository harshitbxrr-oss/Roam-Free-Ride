// The instruments behind the steering wheel. Every car has its own: round dials with needles in some, a digital screen in others.
// Drawn here on a canvas 768 x 280; the still part of a dial (its face, numbers and marks) is drawn once and kept.
const W = 768, H = 280, TAU = Math.PI * 2;
/* kind: twin, five, centre, classic, sport (needles) · arc, race, split, ring, tape (screens)
   face: the dial or screen · ink: numbers and marks · hand: needle or lit bar · rim: ring round the dial · back: the panel behind */
const L = (kind, face, ink, hand, rim, back = "#0a0b0d", font = "system-ui") => ({ kind, face, ink, hand, rim, back, font });
const SERIF = "Georgia, serif", THIN = "\"Arial Narrow\", Arial, sans-serif";
export const LOOKS = {
  rear: L("five", "#0b0c0e", "#f4f1ea", "#ff5a2a", "#8d9299"), super: L("race", "#07090c", "#f4f1ea", "#ff3b30", "#2a2f38"), gt: L("twin", "#101216", "#f0eee6", "#ffffff", "#c9ced6"),
  v8: L("twin", "#0d0e10", "#ffd9a0", "#ff7a2a", "#5a5f66"), mamba: L("arc", "#06080c", "#f4f1ea", "#ff7a2a", "#ffffff"), apex: L("ring", "#050912", "#dff3ff", "#35d0ff", "#17324a"),
  valkyrie: L("split", "#080b14", "#eaf0ff", "#8f7bff", "#232a45"), phoenix: L("sport", "#1a0c08", "#ffe9d0", "#ff4a1a", "#c98a3a"), orion: L("twin", "#e9ecef", "#1a1d22", "#d11a1a", "#9aa0a8"), titan: L("classic", "#f3ead6", "#2a2119", "#1a1a1a", "#d9c08a", "#2b1c12", SERIF),
  maelstrom: L("race", "#04070a", "#e8fbff", "#d9a520", "#0f5a6e"), leviathan: L("five", "#0d1730", "#eef1f5", "#ffffff", "#c9ced6", "#1b130c", SERIF), behemoth: L("sport", "#0a0d0e", "#e9fffb", "#00d8bc", "#00b8a0"),
  seabreeze: L("classic", "#f7f1e2", "#1f5f5a", "#c62020", "#e6eaee", "#7fd0c8", SERIF), hammerhead: L("classic", "#0c0c0d", "#f4efe2", "#ffffff", "#d8dde3", "#241a14"), thunderjack: L("twin", "#0b0b0c", "#f2b705", "#ff5a2a", "#d8dde3", "#17130c"),
  blackout: L("tape", "#04110a", "#58ff9a", "#58ff9a", "#0c3a22", "#050606", "ui-monospace, Consolas, monospace"), ronin: L("centre", "#0c0d0f", "#f4f1ea", "#d11a1a", "#6d747b"), kitsune: L("centre", "#160c26", "#f0d48a", "#d7a63a", "#7c3fe0"),
  raiden: L("race", "#0b0606", "#ffffff", "#ff2a34", "#5a1016"), shinobi: L("twin", "#1b2219", "#e6d9b8", "#e0a45a", "#8a6a42"), wyvern: L("split", "#0c0506", "#ffe6e6", "#ff3148", "#48121a"), nimbus: L("tape", "#f1f5f8", "#12405f", "#1b86c9", "#c9d8e4", "#dfe7ee"),
  fenrir: L("sport", "#f2f3f4", "#121316", "#d81420", "#d81420"), tesseract: L("ring", "#0a0704", "#ffe9da", "#ff6a1f", "#3a1c0c"), levanter: L("five", "#f4efe4", "#1b2a44", "#1557c0", "#c5a878", "#3b2014", SERIF), hydra: L("race", "#04060e", "#e9f0ff", "#2f6bff", "#10245c"),
  quasar: L("split", "#060b05", "#f3ffe0", "#c8f01e", "#2c3a10"), nemesis: L("ring", "#0a0b04", "#fbffd8", "#d6e600", "#3a3e0a"), minotaur: L("centre", "#0b0b0c", "#ffffff", "#ff7a1a", "#e8590c"),
  vajra: L("sport", "#0c0c0e", "#ffe2b8", "#ff9a1e", "#d98a1e"),
  agni: L("split", "#120504", "#ffe3da", "#ff3a1e", "#4a100a"),
  garuda: L("five", "#1b0a0b", "#f3e3b8", "#ffffff", "#d8c08a", "#1a0d0a", SERIF),
  toofan: L("race", "#030814", "#ffffff", "#e8f000", "#0a4fd0"),
  bijli: L("ring", "#030a10", "#e4f8ff", "#19c8ff", "#0d3548"),
  rudra: L("centre", "#0f1a12", "#f0e2c8", "#ff8a2a", "#c98a3a"),
  airavat: L("twin", "#f1f4f7", "#0b1f4d", "#d11a1a", "#9fb0c8", "#0c1a3a"),
  shesha: L("arc", "#030603", "#eaffdf", "#7bff3c", "#2a5a18"),
  trishul: L("race", "#0a0900", "#ffffff", "#f5c400", "#4a3c00"),
  tarkash: L("five", "#150b22", "#eadcff", "#ffffff", "#b9a2e0"),
  zephyrion: L("tape", "#0a1a26", "#eaf7ff", "#8fd0f5", "#24506c"),
  obsidia: L("split", "#0a0605", "#ffe8de", "#ff4a12", "#4a1c0c"),
  novastrike: L("race", "#0c0502", "#ffffff", "#ff6a13", "#5a2606"),
  ghostwing: L("centre", "#eef0f2", "#16181c", "#d11a1a", "#8c939c"),
  skyrazor: L("arc", "#02100f", "#dffffc", "#00c8bf", "#0a4f4b"),
  nightfall: L("tape", "#04060c", "#cfdcff", "#6f90ee", "#1b2748"),
  ravager: L("sport", "#f4f4f2", "#141414", "#d8330a", "#d8330a"),
  halcyon: L("classic", "#f7efdc", "#4a3524", "#a01c14", "#d9c9a6", "#3a2818", SERIF),
  stormglass: L("ring", "#050d09", "#eafff3", "#c8f01e", "#2c4a3d"),
  ironclad: L("twin", "#15171a", "#f0f2f4", "#ff2a34", "#9aa1a8"),
};
/** A car without an entry of its own: old cars have needles, race and electric ones a screen, and no two neighbours the same. */
export function dialsFor(spec) {
  if (LOOKS[spec.id]) return LOOKS[spec.id];
  const t = (spec.name + " " + (spec.note || "")).toLowerCase(), year = Number(/\b(19[2-9]\d)\b/.exec(t)?.[1]) || 0; let h = 7; for (const c of spec.id || spec.name) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const hand = ["#ff5a2a", "#ffffff", "#d11a1a", "#35d0ff", "#ffb02e", "#8f7bff"][h % 6], rim = ["#8d9299", "#c9ced6", "#5a5f66", "#c98a3a"][(h >>> 3) % 4];
  if (year && year < 1975) return L("classic", h % 2 ? "#0d0d0e" : "#f3ead6", h % 2 ? "#f4efe2" : "#2a2119", h % 2 ? "#ffffff" : "#b01420", "#d8dde3", "#15110d", SERIF);
  if (year) return L("twin", "#0b0b0c", "#ffb46a", "#ff5a2a", rim);
  if (/electric|concept|hydrogen/.test(t)) return L(["ring", "split", "tape"][h % 3], "#060a10", "#eaf4ff", hand === "#ffffff" ? "#35d0ff" : hand, "#1c2a3a");
  if (/track|race/.test(t)) return L("race", "#060708", "#f4f1ea", hand, "#2a2f38");
  return L(["five", "centre", "sport", "twin", "arc"][h % 5], "#0b0c0e", "#f4f1ea", hand, rim);
}
export const ROUND = new Set(["twin", "five", "centre", "classic", "sport"]);
export function addDials(id, look) { LOOKS[id] = L(...look); }

const still = new Map();
/** One round dial with its marks and numbers. from, to: where the scale begins and ends (radians, clockwise from three o'clock). */
function face(g, k, cx, cy, R, o) {
  const from = o.from ?? Math.PI * 0.75, to = o.to ?? Math.PI * 2.25, at = (v) => from + (to - from) * v / o.max;
  g.save(); g.translate(cx, cy);
  const m = g.createLinearGradient(0, -R, 0, R); m.addColorStop(0, "#ffffff"); m.addColorStop(0.25, k.rim); m.addColorStop(1, "#15171a");
  g.fillStyle = m; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  const f = g.createRadialGradient(0, -R * 0.35, R * 0.1, 0, 0, R); f.addColorStop(0, k.face); f.addColorStop(1, k.face); g.fillStyle = f; g.beginPath(); g.arc(0, 0, R * 0.94, 0, TAU); g.fill();
  const s = g.createRadialGradient(0, 0, R * 0.7, 0, 0, R * 0.94); s.addColorStop(0, "rgba(0,0,0,0)"); s.addColorStop(1, "rgba(0,0,0,.45)"); g.fillStyle = s; g.fill();
  if (o.red) { g.strokeStyle = "#e23b2e"; g.lineWidth = R * 0.055; g.beginPath(); g.arc(0, 0, R * 0.86, at(o.red), to); g.stroke(); }
  g.strokeStyle = g.fillStyle = k.ink; g.textAlign = "center"; g.textBaseline = "middle"; g.font = `700 ${Math.round(R * (o.size || 0.165))}px ${k.font}`;
  const n = Math.round(o.max / o.step), sub = o.sub || 5;
  for (let i = 0; i <= n * sub; i++) { const a = at(i * o.step / sub), big = i % sub === 0, c = Math.cos(a), t = Math.sin(a); g.lineWidth = R * (big ? 0.028 : 0.013); g.beginPath(); g.moveTo(c * R * 0.89, t * R * 0.89); g.lineTo(c * R * (big ? 0.77 : 0.83), t * R * (big ? 0.77 : 0.83)); g.stroke(); if (big && !o.bare && (!o.every || (i / sub) % o.every === 0)) g.fillText(Math.round(i / sub * o.step / (o.over || 1)), c * R * 0.62, t * R * 0.62); }
  if (o.label) { g.globalAlpha = 0.7; g.font = `700 ${Math.round(R * 0.105)}px ${k.font}`; g.fillText(o.label, 0, R * (o.labelY ?? -0.27)); g.globalAlpha = 1; }
  g.restore();
}
function needle(c, k, cx, cy, R, v, max, from = Math.PI * 0.75, to = Math.PI * 2.25) {
  const a = from + (to - from) * Math.max(0, Math.min(1.02, v / max));
  c.save(); c.translate(cx, cy); c.rotate(a); c.shadowColor = "rgba(0,0,0,.55)"; c.shadowBlur = R * 0.06; c.shadowOffsetY = R * 0.03;
  c.fillStyle = k.hand; c.beginPath(); c.moveTo(-R * 0.2, -R * 0.03); c.lineTo(R * 0.82, -R * 0.011); c.lineTo(R * 0.82, R * 0.011); c.lineTo(-R * 0.2, R * 0.03); c.closePath(); c.fill(); c.shadowColor = "transparent";
  c.fillStyle = "#17181b"; c.beginPath(); c.arc(0, 0, R * 0.105, 0, TAU); c.fill(); c.strokeStyle = k.rim; c.lineWidth = R * 0.018; c.stroke(); c.restore();
}
/** One dial with its needle, for the middle of the dash; with minutes it is a clock. */
export function roundDial(c, k, x, y, R, o, v, minutes) {
  face(c, k, x, y, R, o);
  if (minutes === undefined) return needle(c, k, x, y, R, v, o.max);
  needle(c, { ...k, hand: k.ink }, x, y, R * 0.66, minutes / 60 % 12, 12, -Math.PI / 2, Math.PI * 1.5); needle(c, k, x, y, R * 0.95, minutes % 60, 60, -Math.PI / 2, Math.PI * 1.5);
}
/** Distance on little number wheels, as behind the glass of an old speedometer. */
function drums(c, x, y, s, value, digits, ink = "#f6f3ea", back = "#111") {
  const t = value * 10, w = s * 0.72; c.save(); c.font = `700 ${Math.round(s * 0.86)}px "Arial Narrow", Arial, sans-serif`; c.textAlign = "center"; c.textBaseline = "middle";
  for (let i = 0; i <= digits; i++) {
    const last = i === digits, p = 10 ** (digits - i), v = t / p, d = Math.floor(v) % 10, below = (t % p) / p, roll = last ? v % 1 : Math.max(0, (below - (1 - 1 / p)) * p), X = x + (i - (digits + 1) / 2) * w;
    c.save(); c.beginPath(); c.rect(X, y - s / 2, w - 1, s); c.clip(); c.fillStyle = last ? "#efe9dc" : back; c.fillRect(X, y - s / 2, w, s); c.fillStyle = last ? "#b01420" : ink;
    c.fillText(d, X + w / 2, y - roll * s + s * 0.05); if (roll > 0) c.fillText((d + 1) % 10, X + w / 2, y + (1 - roll) * s + s * 0.05); c.restore();
  } c.restore();
}
const topOf = (d) => Math.ceil(d.top * 1.08 / 40) * 40;
const LAY = {      // where the round dials stand: [what, x, y, radius]
  twin: [["speed", 212, 142, 128], ["rev", 556, 142, 128]], classic: [["rev", 206, 142, 124], ["speed", 562, 142, 124], ["fuel", 384, 74, 48], ["temp", 384, 196, 48]],
  five: [["fuel", 82, 160, 76], ["temp", 686, 160, 76], ["speed", 214, 146, 104], ["clock", 554, 146, 104], ["rev", 384, 142, 132]], centre: [["speed", 168, 156, 104], ["temp", 600, 156, 104], ["rev", 384, 142, 134]],
  sport: [["rev", 384, 142, 134]],
};
function ground(k, d, top) {      // the still part
  const key = [k.kind, k.face, k.ink, k.rim, k.hand, top, d.unit].join(); if (still.has(key)) return still.get(key);
  if (still.size > 6) still.delete(still.keys().next().value);
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d", { willReadFrequently: true }), b = g.createLinearGradient(0, 0, 0, H); b.addColorStop(0, k.back); b.addColorStop(1, "#050607"); g.fillStyle = ROUND.has(k.kind) ? b : k.face; g.fillRect(0, 0, W, H);
  for (const [what, x, y, R] of LAY[k.kind] || []) {
    if (what === "speed") { const step = R > 110 ? 40 : top > 320 ? 80 : 40; face(g, k, x, y, R, { max: top, step, sub: 4, label: d.unit, size: 0.15 }); }
    else if (what === "rev") face(g, k, x, y, R, { max: 9000, step: 1000, over: 1000, red: d.red, label: "× 1000", size: 0.19, labelY: k.kind === "five" || k.kind === "centre" || k.kind === "sport" ? -0.36 : -0.27 });
    else if (what === "clock") face(g, { ...k, font: k.font }, x, y, R, { max: 12, step: 1, sub: 5, from: -Math.PI / 2, to: Math.PI * 1.5, every: 3, size: 0.2 });
    else { face(g, k, x, y, R, { max: 4, step: 1, sub: 2, bare: true, from: Math.PI * 1.15, to: Math.PI * 1.85 }); g.fillStyle = k.ink; g.font = `700 ${Math.round(R * 0.2)}px ${k.font}`; g.textAlign = "center"; const [p, q, n] = what === "fuel" ? ["E", "F", "FUEL"] : ["C", "H", "TEMP"]; g.fillText(p, x - R * 0.55, y + R * 0.02); g.fillText(q, x + R * 0.55, y + R * 0.02); g.font = `600 ${Math.round(R * 0.17)}px ${k.font}`; g.fillText(n, x, y + R * 0.5); }
  }
  if (k.kind === "ring") for (const [r, a] of [[128, 0.9], [100, 0.35]]) { g.strokeStyle = k.rim; g.globalAlpha = a; g.lineWidth = r > 110 ? 20 : 3; g.beginPath(); g.arc(384, 142, r, 0, TAU); g.stroke(); g.globalAlpha = 1; }
  if (k.kind === "split") { g.fillStyle = k.rim; g.beginPath(); g.moveTo(0, 0); g.lineTo(300, 0); g.lineTo(240, H); g.lineTo(0, H); g.fill(); g.beginPath(); g.moveTo(W, 0); g.lineTo(W - 300, 0); g.lineTo(W - 240, H); g.lineTo(W, H); g.fill(); }
  if (k.kind === "tape") { g.fillStyle = k.rim; g.fillRect(24, 196, W - 48, 3); g.fillRect(24, 24, W - 48, 3); }
  still.set(key, cv); return cv;
}
/** Draws the instruments as they stand now. d: speed, unit, top, rpm, red, limit, gear, manual, clock, minutes, trip, odo, far ("km"), left, right, head, brake, check, door */
export function drawDials(c, k, d) {
  const top = topOf(d), T = (s, x, y, size, al = "center", col = k.ink, w = 700) => { c.fillStyle = col; c.textAlign = al; c.textBaseline = "middle"; c.font = `${w} ${size}px ${k.font}`; c.fillText(s, x, y); };
  c.globalAlpha = 1; c.drawImage(ground(k, d, top), 0, 0);
  const lamps = (spots) => { const on = { left: ["◀", d.left, "#38e06a"], right: ["▶", d.right, "#38e06a"], head: ["◉", d.head, "#5aa0ff"], brake: ["BRAKE", d.brake, "#ff4a3a"], check: ["CHECK", d.check, "#ffb02e"], door: ["DOOR", d.door, "#ff4a3a"] }; for (const [n, x, y] of spots) { const [s, lit, col] = on[n]; c.globalAlpha = lit ? 1 : 0.16; T(s, x, y, s.length > 1 ? 15 : 28, "center", lit ? col : k.ink, 800); c.globalAlpha = 1; } };
  const share = d.rpm / d.limit;
  if (ROUND.has(k.kind)) {
    const ink = "#f4f1ea";
    for (const [what, x, y, R] of LAY[k.kind]) {
      if (what === "speed") { drums(c, x, y + R * 0.4, R * 0.155, d.odo, 5); needle(c, k, x, y, R, d.speed, top); }
      else if (what === "rev") { if (k.kind !== "twin" && k.kind !== "classic") { T(d.gear, x, y + R * 0.44, R * 0.36, "center", k.ink, 800); T(d.manual ? "MANUAL" : "AUTO", x, y + R * 0.72, R * 0.1); } else { T(d.gear, x, y + R * 0.4, R * 0.27, "center", k.ink, 800); T(d.manual ? "MANUAL" : "AUTO", x, y + R * 0.62, R * 0.09); } needle(c, k, x, y, R, d.rpm, 9000); }
      else if (what === "clock") { needle(c, { ...k, hand: k.ink }, x, y, R * 0.68, d.minutes / 60 % 12, 12, -Math.PI / 2, Math.PI * 1.5); needle(c, k, x, y, R, d.minutes % 60, 60, -Math.PI / 2, Math.PI * 1.5); }
      else needle(c, k, x, y, R * 0.9, what === "fuel" ? 0.78 : 0.42 + share * 0.12, 1, Math.PI * 1.15, Math.PI * 1.85);
    }
    if (k.kind === "sport") {      // the big rev counter between two small screens
      T(d.speed, 124, 112, 92, "center", ink, 800); T(d.unit, 124, 170, 22, "center", ink); T(d.clock, 644, 84, 44, "center", ink); T("TRIP " + d.trip + " " + d.far, 644, 134, 20, "center", ink); drums(c, 644, 178, 30, d.odo, 5);
      lamps([["left", 40, 232], ["head", 124, 232], ["right", 208, 232], ["brake", 572, 236], ["check", 644, 236], ["door", 716, 236]]);
    } else if (k.kind === "centre") lamps([["left", 58, 34], ["head", 710, 34], ["right", 710, 258], ["brake", 262, 262], ["check", 506, 262], ["door", 58, 258]]);
    else if (k.kind === "five") lamps([["left", 40, 44], ["head", 40, 262], ["right", 728, 44], ["brake", 728, 262], ["check", 268, 266], ["door", 500, 266]]);
    else if (k.kind === "twin") { T(d.clock, 384, 110, 30, "center", ink); T(d.trip + " " + d.far, 384, 144, 20, "center", ink); const keep = k.ink; k = { ...k, ink }; lamps([["left", 352, 64], ["right", 416, 64], ["head", 384, 34], ["brake", 384, 188], ["check", 384, 214], ["door", 384, 240]]); k = { ...k, ink: keep }; }
    else { lamps([["left", 30, 30], ["right", 738, 30], ["head", 384, 134], ["brake", 384, 264], ["check", 36, 264], ["door", 732, 264]]); }
    return;
  }
  const hot = d.rpm > d.red, hand = hot ? "#ff4a3a" : k.hand;
  if (k.kind === "race") {        // shift lights over a rev strip, a big gear, blocks of figures
    for (let i = 0; i < 15; i++) { const on = share > 0.42 + i * 0.037; c.fillStyle = on ? (i < 6 ? "#38e06a" : i < 11 ? "#ffb02e" : "#ff3b30") : "rgba(255,255,255,.10)"; c.beginPath(); c.arc(62 + i * 46, 26, 13, 0, TAU); c.fill(); }
    c.fillStyle = k.rim; c.fillRect(30, 54, 708, 30); c.fillStyle = hand; c.fillRect(30, 54, 708 * Math.min(1, share), 30); for (let i = 1; i < 9; i++) T(i, 30 + 708 * i * 1000 / d.limit, 98, 16);
    T(d.gear, 384, 186, 150, "center", k.ink, 900); T(d.speed, 160, 162, 88, "center", k.ink, 800); T(d.unit, 160, 218, 22); T(d.clock, 610, 136, 40); T("TRIP " + d.trip + " " + d.far, 610, 176, 21); T("ODO " + String(Math.floor(d.odo)).padStart(6, "0"), 610, 206, 21); T(d.manual ? "MANUAL" : "AUTO", 384, 262, 17);
    lamps([["left", 40, 252], ["head", 90, 252], ["brake", 170, 254], ["check", 246, 254], ["door", 520, 254], ["right", 728, 252]]);
  } else if (k.kind === "split") {   // two slanting halves
    T(d.speed, 132, 122, 98, "center", k.ink, 900); T(d.unit, 132, 188, 24); T(d.gear, 384, 134, 140, "center", hand, 900); T(d.manual ? "MANUAL" : "AUTO", 384, 218, 18);
    for (let i = 0; i < 18; i++) { const on = share > i / 18, y = 244 - i * 11.5; c.fillStyle = on ? (i > 15 ? "#ff3b30" : hand) : "rgba(255,255,255,.12)"; for (const s of [-1, 1]) { const x = 384 + s * (96 + i * 2.5); c.fillRect(s < 0 ? x - 22 : x, y, 22, 8); } }
    T(d.clock, 634, 74, 48); T((d.rpm / 1000).toFixed(1) + " × 1000", 634, 122, 24); T("TRIP " + d.trip + " " + d.far, 634, 158, 21); T("ODO " + String(Math.floor(d.odo)).padStart(6, "0"), 634, 188, 21);
    lamps([["left", 40, 244], ["head", 92, 244], ["brake", 164, 246], ["check", 580, 246], ["door", 650, 246], ["right", 728, 244]]);
  } else if (k.kind === "ring") {    // a glowing ring round the speed
    const a = -Math.PI / 2; c.strokeStyle = hand; c.lineWidth = 20; c.lineCap = "round"; c.beginPath(); c.arc(384, 142, 128, a, a + TAU * 0.999 * Math.min(1, share)); c.stroke(); c.lineCap = "butt";
    T(d.speed, 384, 128, 104, "center", k.ink, 800); T(d.unit, 384, 190, 22); T(d.gear, 142, 116, 96, "center", hand, 900); T(d.manual ? "MANUAL" : "AUTO", 142, 180, 18); T(d.clock, 628, 92, 46); T("TRIP " + d.trip + " " + d.far, 628, 136, 21); T("ODO " + String(Math.floor(d.odo)).padStart(6, "0"), 628, 166, 21);
    lamps([["left", 40, 40], ["head", 142, 40], ["right", 728, 40], ["brake", 76, 246], ["check", 146, 246], ["door", 628, 246]]);
  } else if (k.kind === "tape") {    // a plain strip: figures side by side over one long bar
    T(d.speed, 40, 112, 128, "left", k.ink, 800); T(d.unit, 292, 150, 26, "left"); T(d.gear, 460, 112, 112, "center", hand, 900); T(d.clock, 728, 74, 44, "right"); T("TRIP " + d.trip + " " + d.far, 728, 122, 21, "right"); T("ODO " + String(Math.floor(d.odo)).padStart(6, "0"), 728, 152, 21, "right");
    for (let i = 0; i < 48; i++) { c.globalAlpha = share > i / 48 ? 1 : 0.16; c.fillStyle = i > 44 ? "#ff3b30" : hand; c.fillRect(26 + i * 15, 208, 11, 26); } c.globalAlpha = 1;
    lamps([["left", 40, 256], ["head", 92, 256], ["brake", 384, 256], ["check", 460, 256], ["door", 530, 256], ["right", 728, 256]]);
  } else {                           // arc: the rev counter over the gear
    const cx = 384, cy = 230, R = 190, a0 = Math.PI * 0.92, a1 = Math.PI * 2.08, A = (v) => a0 + (a1 - a0) * v / d.limit; c.lineCap = "round"; c.lineWidth = 16; c.strokeStyle = "rgba(255,255,255,.14)"; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke(); c.strokeStyle = "#e23b2e"; c.beginPath(); c.arc(cx, cy, R, A(d.red), a1); c.stroke(); c.strokeStyle = hot ? "#ff5a48" : k.ink; c.beginPath(); c.arc(cx, cy, R, a0, A(d.rpm)); c.stroke();
    for (let i = 0; i <= 8; i++) T(i, cx + Math.cos(A(i * 1000)) * (R - 34), cy + Math.sin(A(i * 1000)) * (R - 34), 20); const n = A(d.rpm); c.strokeStyle = k.hand; c.lineWidth = 6; c.beginPath(); c.moveTo(cx + Math.cos(n) * 60, cy + Math.sin(n) * 60); c.lineTo(cx + Math.cos(n) * (R - 6), cy + Math.sin(n) * (R - 6)); c.stroke(); c.lineCap = "butt";
    T(d.gear, cx, 168, 92, "center", k.ink, 900); T(d.speed, 34, 74, 64, "left", k.ink, 800); T(d.unit, 38, 116, 20, "left"); T(d.manual ? "MANUAL" : "AUTO", 38, 232, 20, "left"); T(d.clock, 734, 70, 30, "right"); T("ODO " + String(Math.floor(d.odo)).padStart(6, "0"), 734, 204, 20, "right"); T("TRIP " + d.trip + " " + d.far, 734, 232, 20, "right");
    lamps([["left", 48, 174], ["head", 104, 174], ["right", 720, 162], ["brake", 712, 126], ["check", 650, 126], ["door", 594, 126]]);
  }
}
