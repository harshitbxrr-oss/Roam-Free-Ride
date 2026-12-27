// Photo mode: every camera place, lens, light, look and frame there is, and the panel they are chosen from. game.js moves the camera; this file only says what is wanted.

/* Places round the car. yaw: from behind (0) round the right side; pitch: up from level; dist: metres for a car of 4.7 m; aim: what is looked at, as parts of half the car's
   width, its height and half its length (front: -1); mm: the lens. Places on or in the car have `on`: where, in the same parts, or `seat`: metres from the driver's eyes. */
export const VIEWS = [
  ["Around the car", [
    { name: "Chase", yaw: 0, pitch: 0.28, dist: 6.5 }, { name: "Far chase", yaw: 0, pitch: 0.24, dist: 11 }, { name: "Three-quarter", yaw: 2.5, pitch: 0.24, dist: 6 }, { name: "Three-quarter left", yaw: -2.5, pitch: 0.24, dist: 6 },
    { name: "Side", yaw: 1.57, pitch: 0.12, dist: 6.4 }, { name: "Left side", yaw: -1.57, pitch: 0.12, dist: 6.4 }, { name: "Nose", yaw: 3.14, pitch: 0.18, dist: 5.6 }, { name: "Tail", yaw: 0, pitch: 0.08, dist: 5.4 },
    { name: "Rear quarter", yaw: 0.62, pitch: 0.2, dist: 5.8 }, { name: "Rear quarter left", yaw: -0.62, pitch: 0.2, dist: 5.8 }] ],
  ["Low and high", [
    { name: "Hero", yaw: 2.6, pitch: -0.03, dist: 4.9, aim: [0, 0.5, -0.2], mm: 20 }, { name: "Ground level", yaw: -2.2, pitch: -0.075, dist: 5.6, aim: [0, 0.42, 0], mm: 28 }, { name: "Low tail", yaw: 0.45, pitch: -0.05, dist: 4.6, aim: [0, 0.5, 0.3], mm: 20 }, { name: "Road level", yaw: 3.14, pitch: -0.085, dist: 7.5, aim: [0, 0.4, -0.5], mm: 50 },
    { name: "From above", yaw: 0.5, pitch: 0.95, dist: 9 }, { name: "Straight down", yaw: 0, pitch: 1.55, dist: 12 }, { name: "Crane", yaw: -2.35, pitch: 0.6, dist: 13 }, { name: "Drone", yaw: 0.3, pitch: 0.5, dist: 26 }, { name: "High drone", yaw: 0.8, pitch: 0.75, dist: 60 }] ],
  ["Telephoto", [
    { name: "Long lens front", yaw: 2.95, pitch: 0.05, dist: 24, mm: 120 }, { name: "Long lens rear", yaw: 0.2, pitch: 0.06, dist: 24, mm: 120 }, { name: "Long lens side", yaw: 1.7, pitch: 0.05, dist: 24, mm: 105 }, { name: "Mountain backdrop", yaw: 0.12, pitch: 0.035, dist: 34, mm: 135, aim: [0, 1.5, 0] }, { name: "Roadside", yaw: 2.35, pitch: 0.1, dist: 14, mm: 50 }, { name: "Landscape", yaw: 0.35, pitch: 0.12, dist: 22, mm: 20, aim: [0, 2.4, 0] }] ],
  ["Close-ups", [
    { name: "Front wheel", yaw: 1.95, pitch: 0.05, dist: 1.7, aim: [1, 0.3, -0.58], mm: 35 }, { name: "Rear wheel", yaw: 1.2, pitch: 0.05, dist: 1.7, aim: [1, 0.3, 0.6], mm: 35 }, { name: "Headlight", yaw: 2.55, pitch: 0.12, dist: 1.6, aim: [0.72, 0.5, -0.88], mm: 40 }, { name: "Tail light", yaw: 0.5, pitch: 0.12, dist: 1.6, aim: [0.65, 0.58, 0.95], mm: 40 }, { name: "Front badge", yaw: 3.14, pitch: 0.2, dist: 1.5, aim: [0, 0.5, -0.98], mm: 40 }, { name: "Number plate", yaw: 0, pitch: 0.1, dist: 1.6, aim: [0, 0.42, 1], mm: 40 },
    { name: "Door mirror", yaw: 2.3, pitch: 0.12, dist: 1.5, aim: [1, 0.72, -0.2], mm: 40 }, { name: "Shoulder line", yaw: 0.28, pitch: 0.08, dist: 2.3, aim: [0.9, 0.62, 0.1], mm: 30 }, { name: "Bonnet", yaw: 2.75, pitch: 0.4, dist: 2.5, aim: [0, 0.7, -0.55], mm: 28 }, { name: "Exhaust", yaw: 0.35, pitch: 0.02, dist: 1.5, aim: [0.1, 0.24, 1], mm: 40 }] ],
  ["In the car", [
    { name: "Driver's seat", seat: [0, 0, 0], pitch: -0.07, mm: 17 }, { name: "Passenger seat", seat: "mirror", pitch: -0.07, mm: 17 }, { name: "Between the seats", seat: "middle", off: [0, 0.03, 0.28], pitch: -0.08, mm: 16 }, { name: "Steering wheel", seat: [0, -0.02, -0.12], pitch: -0.45, mm: 22 }, { name: "Dials", seat: [0, -0.08, -0.22], pitch: -0.38, mm: 45 },
    { name: "Out of the side window", seat: [0, 0, 0], yaw: 1.3, pitch: -0.05, mm: 20 }, { name: "Looking back", seat: "middle", off: [0, 0.02, -0.25], yaw: 3.14, pitch: -0.08, mm: 16 }] ],
  ["On the car", [
    { name: "Bonnet camera", on: [0, 0.84, -0.4], pitch: -0.03, mm: 20 }, { name: "Bumper camera", on: [0, 0.38, -1.06], pitch: 0, mm: 20 }, { name: "Roof camera", on: [0, 1.22, 0.1], pitch: -0.1, mm: 20 }, { name: "Along the front wheel", on: [1.32, 0.3, 0.35], yaw: 0.1, pitch: -0.02, mm: 20 }, { name: "Along the rear wheel", on: [1.32, 0.3, -0.3], yaw: 3.04, pitch: -0.02, mm: 20 }, { name: "Rear wing", on: [0, 1.0, 1.15], pitch: -0.12, mm: 18 }, { name: "Back down the road", on: [0, 0.6, 1.08], yaw: 3.14, pitch: 0, mm: 24 }] ],
];
export const ALL = VIEWS.flatMap(([, l]) => l);
export const STOPS = [0, 16, 11, 8, 5.6, 4, 2.8, 2, 1.4, 1.2], SHUTTER = [0, 1 / 500, 1 / 250, 1 / 125, 1 / 60, 1 / 30, 1 / 15, 1 / 8, 1 / 4];
const LENS = [12, 16, 20, 24, 35, 50, 70, 85, 105, 135, 200, 300], sec = (v) => (v ? (v < 0.3 ? "1/" + Math.round(1 / v) : v + " s") : "Frozen"), m = (v) => v.toFixed(2).replace("-", "−") + " m", sign = (v, n = 0) => (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(v).toFixed(n);
export const FILTERS = { none: ["None"], mono: ["Black and white", { mono: 1 }], noir: ["Noir", { mono: 1, con: 1.32, ev: -0.2 }], silver: ["Silver", { mono: 1, con: 0.9, ev: 0.25, tint: [0.97, 1, 1.04] }], sepia: ["Sepia", { mono: 1, tint: [1.16, 1, 0.76] }], teal: ["Teal and orange", { tint: [1.06, 1, 0.95], shade: [0.8, 1.02, 1.16], sat: 1.1 }], gold: ["Golden", { tint: [1.12, 1.01, 0.8], shade: [1.04, 0.98, 0.9] }], ice: ["Ice", { tint: [0.93, 1, 1.12], shade: [0.86, 0.98, 1.16], sat: 0.85 }], retro: ["Retro", { tint: [1.08, 1.02, 0.86], shade: [1.1, 0.98, 1.06], con: 0.86, sat: 0.8 }], bleach: ["Bleached", { sat: 0.45, con: 1.2 }], neon: ["Neon", { sat: 1.5, con: 1.08, shade: [1.08, 0.9, 1.2] }], dusk: ["Violet dusk", { tint: [1.04, 0.96, 1.06], shade: [0.95, 0.88, 1.2] }] };
const RATIOS = [[0, "Full screen"], [16 / 9, "16:9"], [21 / 9, "21:9 cinema"], [2.76, "2.76:1 film"], [3 / 2, "3:2"], [4 / 3, "4:3"], [1, "1:1 square"], [4 / 5, "4:5"], [9 / 16, "9:16 phone"]];
export const fresh = () => ({ view: 0, mm: 24, roll: 0, up: 0, side: 0, fore: 0, dist: 6.5, yaw: 0, tilt: 0, stop: 0, focus: 0, blades: 7, shutter: 0, pan: true, ev: 0, con: 0, sat: 0, warm: 0, tintG: 0, vig: 42, grain: 0, sharp: 0, filter: "none", ratio: 0, grid: "none", steer: 0, move: "none", png: true });
/* one entry for every line of the panel. r: a slider [from, to, step, how it is written]; o: a list */
const TABS = [
  ["View", null],
  ["Camera", [
    { k: "mm", label: "Zoom (lens)", r: [10, 300, 1, (v) => v + " mm"], log: true }, { k: "lens", label: "Lenses", chips: LENS.map((v) => [v, String(v)]), of: "mm" },
    { k: "dist", label: "Distance", r: [0.4, 120, 0.05, (v) => v.toFixed(1) + " m"], log: true }, { k: "yaw", label: "Around the car", r: [-180, 180, 1, (v) => Math.round(v) + "°"] }, { k: "tilt", label: "Look up or down", r: [-20, 89, 0.5, (v) => sign(v) + "°"] }, { k: "roll", label: "Tilt the camera", r: [-90, 90, 0.5, (v) => sign(v, 1) + "°"] },
    { k: "up", label: "Height", r: [-1.5, 12, 0.02, m] }, { k: "side", label: "Left or right", r: [-8, 8, 0.02, m] }, { k: "fore", label: "Forward or back", r: [-12, 12, 0.02, m] },
    { k: "move", label: "Camera move", o: [["none", "None"], ["turn", "Turntable"], ["turnback", "Turntable, other way"], ["in", "Slow zoom in"], ["out", "Slow zoom out"], ["crane", "Crane up"], ["sweep", "Side to side"]] } ]],
  ["Lens", [
    { k: "stop", label: "Aperture", o: STOPS.map((v, i) => [i, v ? "f/" + v : "Everything sharp"]) }, { k: "focus", label: "Focus", r: [0, 100, 0.5, (v) => (v ? focusAt(v).toFixed(focusAt(v) < 10 ? 1 : 0) + " m" : "On the car")] }, { k: "blades", label: "Aperture blades", o: [[5, "5"], [6, "6"], [7, "7"], [8, "8"], [0, "Round"]] },
    { k: "shutter", label: "Shutter", o: SHUTTER.map((v, i) => [i, sec(v)]) }, { k: "pan", label: "Moving with the car", o: [[true, "Yes: the road blurs"], [false, "No: the car blurs"]] }, { k: "vig", label: "Dark corners", r: [0, 100, 1, (v) => v + "%"] }, { k: "sharp", label: "Sharpness", r: [-50, 100, 1, (v) => sign(v)] }, { k: "grain", label: "Film grain", r: [0, 100, 1, (v) => v + "%"] } ]],
  ["Light", [
    { k: "time", label: "Time of day", live: true }, { k: "weather", label: "Weather", live: true }, { k: "ev", label: "Exposure", r: [-3, 3, 0.1, (v) => sign(v, 1) + " EV"] }, { k: "con", label: "Contrast", r: [-50, 50, 1, (v) => sign(v)] }, { k: "sat", label: "Colour", r: [-100, 100, 1, (v) => sign(v)] }, { k: "warm", label: "Warmth", r: [-50, 50, 1, (v) => sign(v)] }, { k: "tintG", label: "Green or magenta", r: [-50, 50, 1, (v) => sign(v)] } ]],
  ["Look", [ { k: "filter", label: "Filters", chips: Object.entries(FILTERS).map(([k, [n]]) => [k, n]) }, { k: "grade", label: "Colour grading", live: true } ]],
  ["Frame", [ { k: "ratio", label: "Shape of the picture", chips: RATIOS }, { k: "grid", label: "Guide lines", chips: [["none", "None"], ["thirds", "Thirds"], ["golden", "Golden ratio"], ["centre", "Centre"], ["diagonal", "Diagonals"], ["fine", "Fine grid"]] }, { k: "png", label: "Save as", o: [[true, "PNG, best quality"], [false, "JPG, smaller"]] } ]],
  ["Car", [ { k: "steer", label: "Front wheels", r: [-35, 35, 1, (v) => (v ? Math.abs(v) + "° " + (v > 0 ? "left" : "right") : "Straight")] }, { k: "lights", label: "Headlights", live: true }, { k: "door", act: "Doors" }, { k: "bonnet", act: "Bonnet" }, { k: "boot", act: "Boot" }, { k: "hazard", act: "Hazard lights" } ]],
];
export function focusAt(v) { return 0.3 * Math.pow(1000, v / 100); }
const $ = (t, c, text) => { const e = document.createElement(t); if (c) e.className = c; if (text != null) e.textContent = text; return e; };
/** The panel. api: { set, changed(key), look(), lists: { time, weather, grade, lights } → { options, value, pick }, act(key), random(), reset(), slots } */
export function photoPanel(root, api) {
  const panel = $("section", "ph-panel"), tabs = $("div", "ph-tabs"), body = $("div", "ph-body"), S = api.set; panel.setAttribute("aria-label", "Camera options"); tabs.setAttribute("role", "tablist"); let tab = 0;
  const grid = $("div", "ph-frame"); root.append(grid, panel); panel.append(tabs, body);
  const button = (text, on, go, cls = "ph-chip") => { const b = $("button", cls, text); b.type = "button"; b.setAttribute("aria-pressed", String(!!on)); b.addEventListener("click", () => { go(); b.blur(); }); return b; };
  TABS.forEach(([name], i) => { const b = $("button", "", name); b.type = "button"; b.setAttribute("role", "tab"); b.addEventListener("click", () => { tab = i; draw(); body.scrollTop = 0; b.blur(); }); tabs.append(b); });
  const refresh = [];
  function row(d) {
    const line = $("div", "ph-row" + (d.chips ? " wide" : ""));
    if (d.act) { line.append($("span", "ph-label", d.act)); const b = button("Open / shut", false, () => api.act(d.k)); if (d.k === "hazard") b.textContent = "On / off"; line.append(b); return line; }
    line.append($("span", "ph-label", d.label));
    if (d.chips) { const box = $("div", "ph-chips"), key = d.of || d.k; for (const [v, n] of d.chips) box.append(button(n, S[key] === v, () => { S[key] = v; api.changed(key); draw(); })); line.append(box); refresh.push(() => [...box.children].forEach((b, i) => b.setAttribute("aria-pressed", String(S[key] === d.chips[i][0])))); return line; }
    if (d.r) {
      const [lo, hi, step, write] = d.r, input = $("input"), out = $("output", "ph-value"), to = (v) => (d.log ? Math.log(v / lo) / Math.log(hi / lo) * 1000 : v), from = (p) => (d.log ? lo * Math.pow(hi / lo, p / 1000) : p);
      Object.assign(input, { type: "range", min: d.log ? 0 : lo, max: d.log ? 1000 : hi, step: d.log ? 1 : step }); input.setAttribute("aria-label", d.label);
      const show = () => { const v = Math.max(lo, Math.min(hi, S[d.k])), a = +input.min, b = +input.max; input.value = to(v); input.style.setProperty("--v", ((to(v) - a) / (b - a)) * 100 + "%"); out.textContent = write(S[d.k]); };
      input.addEventListener("input", () => { let v = from(+input.value); if (d.k === "mm") v = Math.round(v); S[d.k] = v; api.changed(d.k); show(); });
      out.title = "Double-click: back to normal"; line.addEventListener("dblclick", () => { api.back(d.k); show(); }); line.classList.add("m-slide"); line.append(input, out); show(); refresh.push(show); return line;
    }
    const src = d.live ? api.lists[d.k]() : null, options = src ? src.options : d.o, pick = (v) => { if (src) src.pick(v); else { S[d.k] = v; api.changed(d.k); } show(); }, now = () => (d.live ? api.lists[d.k]().value : S[d.k]), out = $("b", "ph-value");
    const step = (n) => { const i = options.findIndex(([v]) => v === now()); pick(options[(Math.max(0, i) + n + options.length) % options.length][0]); }, show = () => { out.textContent = (options.find(([v]) => v === now()) || options[0])[1]; };
    const less = button("‹", false, () => step(-1), "m-pm ph-step"), more = button("›", false, () => step(1), "m-pm ph-step"); less.setAttribute("aria-label", d.label + ": previous"); more.setAttribute("aria-label", d.label + ": next"); line.append(less, out, more); show(); refresh.push(show); return line;
  }
  function draw() {
    refresh.length = 0; body.replaceChildren(); [...tabs.children].forEach((b, i) => b.setAttribute("aria-selected", String(i === tab)));
    if (!TABS[tab][1]) {
      let n = 0; for (const [group, list] of VIEWS) { const h = $("h3", "ph-group", group), box = $("div", "ph-chips"); for (const v of list) { const i = n++; box.append(button(v.name, S.view === i, () => { api.view(i); draw(); })); } body.append(h, box); }
      const h = $("h3", "ph-group", "Your own places"), box = $("div", "ph-chips"); for (let i = 0; i < 6; i++) { const has = api.slots.has(i); box.append(button(has ? "Place " + (i + 1) : "Save as " + (i + 1), false, () => { if (has) api.slots.go(i); else api.slots.keep(i); draw(); })); } if ([0, 1, 2, 3, 4, 5].some(api.slots.has)) box.append(button("Clear places", false, () => { api.slots.clear(); draw(); })); body.append(h, box);
    } else for (const d of TABS[tab][1]) body.append(row(d));
    const end = $("div", "ph-end"); end.append(button("Surprise me", false, () => { api.random(); draw(); }), button("Reset all", false, () => { api.reset(); draw(); })); body.append(end); frame();
  }
  /** The bars and the guide lines over the picture: they are not saved with it. */
  function frame() {
    const W = root.clientWidth, H = root.clientHeight, r = S.ratio || W / H, w = Math.min(W, H * r), h = w / r; Object.assign(grid.style, { left: (W - w) / 2 + "px", top: (H - h) / 2 + "px", width: w + "px", height: h + "px" }); grid.dataset.bars = S.ratio ? 1 : 0;
    const L = { thirds: [1 / 3, 2 / 3], golden: [0.382, 0.618], centre: [0.5], fine: [1 / 6, 2 / 6, 3 / 6, 4 / 6, 5 / 6] }[S.grid] || [], line = (a, b, c, d) => `<line x1="${a}" y1="${b}" x2="${c}" y2="${d}"/>`;
    grid.innerHTML = S.grid === "none" ? "" : `<svg viewBox="0 0 100 100" preserveAspectRatio="none">${L.map((q) => line(q * 100, 0, q * 100, 100) + line(0, q * 100, 100, q * 100)).join("")}${S.grid === "diagonal" ? line(0, 0, 100, 100) + line(0, 100, 100, 0) : ""}</svg>`;
  }
  addEventListener("resize", () => { if (document.body.classList.contains("photo")) frame(); });
  return { draw, frame, follow() { if (tab === 1) for (const f of refresh) f(); }, fold(on) { document.body.classList.toggle("ph-folded", on ?? !document.body.classList.contains("ph-folded")); } };
}
