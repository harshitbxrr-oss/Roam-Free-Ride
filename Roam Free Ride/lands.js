/* Two more maps: a journey through India, and a valley of flowers. The way their roads run, the lie of their land, their rivers, and
   everything that stands beside the road (people, houses, temples, flowers: our own models, made by tools/lands, in models/lands/objects.bin). */
import * as THREE from "three";
import { HALF, PLAN, laid, planned } from "./road.js";
import { BANK, IN, OUT, PAD, buildCanal, chooseCanals, swim } from "./canals.js";
import { FALL_W, buildFall, footOf, layStones, sheet, showStones, slopeOf, sprayOf, veil } from "./water.js";
import { edgeWall, overhang, snowWalls } from "./rocks.js";
import { pick } from "./plants.js";
import { buildBridge, leapOf, nightLights, planSpans, RIVER_BEASTS, seaLife, spanWater } from "./bridges.js";

const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mod = (n, m) => ((n % m) + m) % m, TAU = Math.PI * 2;

/* hillroad: how much the road winds round one mountain after another above a river (0 the plains, 1 the hills) · straight: the valley's dead straight road
   bare: bare earth and sand · icy: how far down the snow lies on the mountains · drift: how much snow lies on the land beside the road · white: the road itself is under packed snow · wild: how rugged they are */
export const MORE = { hillroad: 0, straight: 0, bare: 0, icy: 0, wild: 1, tea: 0, white: 0, drift: 0 };
export const LANDS = [
  { name: "Ladakh", tag: "KHARDUNG LA · PRAYER FLAGS IN THE WIND", hillroad: 1, bare: 0.85, icy: 0.85, drift: 0.42, wild: 1.25, mtnTrees: 0, trees: 0, grassN: 0.12, grassHSL: [0.12, 0.3, 0.45], flowers: 60, flowerSet: "white", tint: [0.95, 0.8, 0.64], rockTint: [1.15, 0.92, 0.75], shoulder: [1.15, 1.0, 0.84],
    rock: 46, boulder: 14, bush: 8, fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 0, leafTint: [0.9, 0.82, 0.55], light: [1.04, 1.0, 0.98], exposure: 1.05, fog: 0.7, water: [0.9, 1.5, 1.7], map: "#b39a78" },
  { name: "Spiti Valley", tag: "MONASTERIES ABOVE THE COLD DESERT", hillroad: 1, bare: 0.7, icy: 1, drift: 1, white: 1, wild: 1.4, mtnTrees: 0, trees: 0, grassN: 0.25, grassHSL: [0.14, 0.32, 0.4], flowers: 120, flowerSet: "heather", tint: [0.86, 0.76, 0.66], rockTint: [1.05, 0.88, 0.78], shoulder: [1.05, 0.95, 0.85],
    rock: 50, boulder: 16, bush: 10, fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 0, leafTint: [0.85, 0.85, 0.55], light: [1.0, 1.0, 1.04], exposure: 1.05, fog: 0.75, water: [0.8, 1.4, 1.6], map: "#a5927b" },
  { name: "Manali", tint: [0.8, 1.04, 0.62], tag: "DEODAR FORESTS AND THE BEAS", hillroad: 1, icy: 0.8, mtnTrees: 1000, trees: 150, forest: { conifer: 5, youngtree: 1 }, grassN: 1, flowers: 700, flowerSet: "meadow", rock: 26, boulder: 8, fern: 30, sapling: 3, conifer: 2, youngtree: 2, broadleaf: 0, moss: 5, wildflower: 6, light: [0.98, 1.02, 0.98], water: [0.9, 1.35, 1.45], map: "#56794a" },
  { name: "Uttarakhand", tint: [0.78, 1.08, 0.58], tag: "THE HILL ROADS OF THE GODS", hillroad: 1, icy: 0.6, mtnTrees: 900, trees: 130, forest: { conifer: 3, broadleaf: 2 }, grassN: 1.1, flowers: 900, flowerSet: "garden", rock: 22, boulder: 6, fern: 30, sapling: 2, conifer: 2, youngtree: 1, broadleaf: 2, wildflower: 8, shrub2: 6, waterfall: 0, light: [1.03, 1.02, 0.96], water: [0.8, 1.35, 1.3], map: "#5f8a48" },
  { name: "Agra & Varanasi", tag: "THE PLAINS OF THE GANGA", hill: 0.12, lakeL: 1, grassN: 1.2, grassHSL: [0.17, 0.42, 0.42], flowers: 1200, flowerSet: "gold", mtnTrees: 60, trees: 60, forest: { broadleaf: 3, bigtree: 2 }, rock: 4, boulder: 0, fern: 8, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 3, bigtree: 1, tint: [1.05, 1.02, 0.8], light: [1.12, 1.0, 0.86], fog: 1.1, water: [1.2, 1.3, 1.0], map: "#9aa85a" },
  { name: "Rajasthan", tag: "THE LAND OF KINGS", hill: 0.4, sandy: 1, grassN: 0, tint: [1.16, 0.96, 0.7], rockTint: [1.3, 0.95, 0.66], leafTint: [0.95, 0.85, 0.5], shoulder: [1.2, 1.02, 0.78], flowers: 60, flowerSet: "desert", mtnTrees: 20, trees: 0, forest: { deserttree: 1 }, deserttree: 5, succulent: 8, rock: 10, boulder: 3, bush: 10, fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 0, light: [1.25, 1.0, 0.74], exposure: 1.08, fog: 0.8, map: "#d3a868" },
  { name: "Rann of Kutch", tag: "THE WHITE DESERT", hill: 0.03, bare: 1, grassN: 0, tint: [2.0, 2.05, 2.1], rockTint: [1.4, 1.35, 1.3], shoulder: [1.6, 1.6, 1.6], flowers: 0, mtnTrees: 0, trees: 0, rock: 0, boulder: 0, bush: 3, fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 0, light: [1.06, 1.0, 0.96], fog: 0.9, map: "#ecebe4" },
  { name: "Goa & Konkan", tag: "PALMS, CHURCHES AND THE ARABIAN SEA", hill: 0.55, seaR: 1, grassN: 1.2, flowers: 900, flowerSet: "tropic", mtnTrees: 350, trees: 40, forest: { palm: 4, broadleaf: 2 }, palm: 7, rock: 12, boulder: 3, fern: 20, bush: 14, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 2, succulent: 4, coastrock: 2, tint: [0.82, 1.06, 0.6], light: [1.08, 1.02, 0.94], water: [1.0, 1.6, 1.55], map: "#7da05a" },
  { name: "Munnar", tag: "TEA GARDENS OF KERALA", hillroad: 0.95, wild: 0.6, grassN: 1.3, grassHSL: [0.23, 0.5, 0.36], flowers: 500, flowerSet: "tropic", mtnTrees: 120, trees: 24, forest: { broadleaf: 3, palm: 1 }, rock: 5, boulder: 1, fern: 34, bush: 6, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 2, palm: 1, tint: [0.68, 1.1, 0.48], light: [1.02, 1.04, 0.95], fog: 1.15, tea: 1, water: [0.9, 1.3, 1.1], map: "#5f9a3c" },
  { name: "Tamil Coast", tag: "TEMPLE TOWERS ON THE BAY OF BENGAL", hill: 0.25, seaR: 1, sandy: 0, bare: 0.35, grassN: 0.7, flowers: 400, flowerSet: "tropic", mtnTrees: 80, trees: 20, forest: { palm: 4, broadleaf: 1 }, palm: 9, rock: 8, boulder: 2, fern: 4, bush: 10, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 2, succulent: 6, tint: [1.12, 1.03, 0.82], light: [1.16, 1.02, 0.84], water: [1.0, 1.55, 1.6], map: "#c9b377" },
  { name: "Darjeeling & Sikkim", tag: "THE TOY TRAIN UNDER KANGCHENJUNGA", hillroad: 1, icy: 0.9, grassN: 1.1, flowers: 700, flowerSet: "garden", mtnTrees: 700, trees: 70, forest: { conifer: 4, broadleaf: 1 }, rock: 12, boulder: 4, fern: 44, sapling: 2, conifer: 2, youngtree: 1, broadleaf: 1, moss: 6, tint: [0.74, 1.06, 0.56], light: [0.98, 1.0, 1.03], fog: 1.3, tea: 0.6, water: [0.85, 1.35, 1.35], map: "#4f8450" },
  { name: "Meghalaya & Tawang", tag: "WATERFALLS AND CLOUDS OF THE NORTH-EAST", hillroad: 1, wild: 1.15, grassN: 1.3, grassHSL: [0.24, 0.5, 0.34], flowers: 600, flowerSet: "heather", mtnTrees: 1000, trees: 120, forest: { broadleaf: 4, conifer: 1, palm: 1 }, rock: 18, boulder: 6, fern: 60, sapling: 2, conifer: 0, youngtree: 1, broadleaf: 3, moss: 10, shrub2: 8, tint: [0.68, 1.06, 0.5], light: [0.95, 1.02, 1.0], fog: 1.5, water: [0.8, 1.4, 1.3], map: "#3f7a3f" },
  { name: "Valley of Flowers", tag: "A STRAIGHT ROAD THROUGH A RIVER OF COLOUR", straight: 1, icy: 1, grassN: 1.4, grassHSL: [0.21, 0.42, 0.42], flowers: 8000, flowerSet: "valley", mtnTrees: 260, trees: 8, forest: { conifer: 3, broadleaf: 2 }, rock: 26, boulder: 9, fern: 26, bush: 6, sapling: 1, conifer: 0, youngtree: 0, broadleaf: 0, wildflower: 16, moss: 4, tint: [0.7, 1.12, 0.5], light: [1.03, 1.02, 0.98], exposure: 1.03, fog: 0.85, water: [0.75, 1.5, 1.65], map: "#6f9a4c" },
].map((l) => ({ ...MORE, foxes: 0, ...l }));
export const FLOWER_SET = { valley: ["#8d6bd8", "#c24aa8", "#f5f2ea", "#f2c21c", "#e88ab4", "#5a95e4", "#e2502c", "#d85878"] };
/** What a place has: skies that can happen there, the ones that suit it, whether snow never falls, the animals, the sight worth stopping at. */
const HILL = ["clear", "cloudy", "rain", "storm", "snow", "fog"], WARM = ["clear", "cloudy", "rain", "storm"], COLD = ["clear", "cloudy", "snow", "fog"];
export const PLACES = [
  { skies: COLD, climate: ["clear", "clear", "snow"], home: ["yak", "goat", "ibex", "horse", "wolf", "snowleopard"], see: [480, "Prayer flags on the pass"] },
  { skies: COLD, climate: ["clear", "snow", "cloudy"], home: ["yak", "goat", "ibex", "horse", "kid", "snowleopard", "wolf"], see: [500, "The monastery on the hill"] },
  { skies: HILL, climate: ["clear", "cloudy", "snow"], home: ["cow", "goat", "horse", "ox", "stag", "ibex", "bear"], fox: 1, deer: 1, see: [480, "Wooden houses above the Beas"] },
  { skies: HILL, climate: ["clear", "cloudy", "rain"], home: ["cow", "goat", "ox", "horse", "kid", "stag", "bear", "leopard"], fox: 1, deer: 1, see: [480, "The stone temple"] },
  { skies: ["clear", "cloudy", "rain", "fog"], climate: ["clear", "fog", "clear"], warm: 1, home: ["cow", "buffalo", "goat", "ox", "horse", "kid", "gazelle"], deer: 1, see: [480, "White marble by the river"] },
  { skies: ["clear", "cloudy"], climate: ["clear", "clear", "cloudy"], warm: 1, desert: 1, home: ["camel", "goat", "cow", "gazelle", "kid", "horse"], see: [480, "The golden fort"] },
  { skies: ["clear", "cloudy"], climate: ["clear"], warm: 1, home: ["camel", "buffalo", "gazelle", "goat", "cow"], see: [460, "Round houses on the white salt"] },
  { skies: WARM, climate: ["clear", "cloudy", "rain"], warm: 1, home: ["cow", "buffalo", "goat", "ox", "kid", "boar", "gaur"], see: [480, "The church above the beach"] },
  { skies: [...WARM, "fog"], climate: ["cloudy", "fog", "clear"], warm: 1, home: ["cow", "goat", "gaur", "elephant", "boar", "ox", "stag", "tiger", "leopard"], see: [480, "Tea gardens"] },
  { skies: WARM, climate: ["clear", "clear", "cloudy"], warm: 1, home: ["cow", "goat", "buffalo", "ox", "kid", "gazelle", "horse"], see: [480, "The temple tower"] },
  { skies: HILL, climate: ["cloudy", "clear", "fog"], home: ["goat", "cow", "horse", "yak", "stag", "bear", "leopard"], fox: 1, deer: 1, see: [480, "The toy train"] },
  { skies: HILL, climate: ["rain", "cloudy", "fog"], home: ["cow", "goat", "yak", "gaur", "ox", "boar", "leopard", "bear"], see: [480, "The gate of the pass"] },
  { skies: ["clear", "cloudy", "rain", "snow", "fog"], climate: ["clear", "clear", "cloudy"], home: ["horse", "goat", "yak", "ibex", "stag", "bear", "snowleopard"], fox: 1, deer: 1, see: [450, "The river of flowers"] },
];

/* ---------------------------------------------------------------- how the road and the land run */
const mix = (a, b, t) => a + (b - a) * t;
export const RISE = 0.24;                                               // how much higher than the wet stones the water of a crossing stands
export const WET = 50, STONES = 300, DROP = 5.5;                              // half the breadth of the water lying over the road, and how far the loose stones go on before it and after it (m along the road)
/** kind "india" (first..last: its landscapes, one after another) or "valley". len, off: the length of a landscape and where the first begins. */
export function makeWay(kind, count, len, off, P_, noise, road) {
  const { vnoise, ridged } = noise, { rail } = road, half = PLAN, valley = kind === "valley", STEP = 2, around = count * len, N = around / STEP, K = TAU / 600, LOW = valley ? -11 : -46;
  const tunnel = road.tunnel || (() => false), wind = (z) => (valley ? 0 : P_(z, "hillroad")), wx = (z) => 120 * Math.sin(K * z) + 7 * Math.sin(TAU * z / 250 + 1) + 1.2 * Math.sin(TAU * z / 125), px = (z) => 45 * Math.sin(TAU * z / 1800) + 18 * Math.sin(TAU * z / 750 + 1);
  // where the water comes down: always from the mountain on the right, over the road and down to the river on the left
  const fords = [], canals = [], CAN = new Int8Array(N);      // CAN: which canal (its number + 1) lies beside each piece of road
  if (valley) fords.push(-300);
  else for (let k = 0, z = -150; z > -around; z -= k++ % 2 ? 1800 : 1200) if (wind(z) > 0.93 && wind(z - 120) > 0.9 && wind(z + 120) > 0.9 && !tunnel(z)) fords.push(z);      // one in every land of hills, with proper road between them
  const nearFord = (z) => { let best = 1e9; const m = -mod(-z, around); for (const f of fords) for (const k of [0, around, -around]) { const d = m - f - k; if (Math.abs(d) < Math.abs(best)) best = d; } return best; };       // + before it, - after it (we drive towards -z)
  /* The hairpins: in every piece of 300 m that has no tunnel and no water the road climbs the mountainside to and fro, three tight bends in each.
     It leaves and comes back to its ordinary line where that crosses the middle, already going the same way. */
  const CELL = 300, BEND = 32, SLOPE = 3, CLIMB = 66, cells = new Map(), many = around / CELL, reachIn = BEND * SLOPE / Math.hypot(1, SLOPE);
  if (!valley) {
    const kind = Array.from({ length: many }, (_, k) => { const a = -k * CELL, all = [0, 0.25, 0.5, 0.75, 1].map((q) => a - q * CELL); if (all.some((z) => wind(z) < 0.93)) return "flat"; if (fords.some((f) => f <= a && f > a - CELL)) return "water"; for (let q = 0; q <= CELL; q += 10) if (tunnel(a - q)) return "tunnel"; return "bends"; });
    const first = kind.findIndex((k) => k === "flat"); let run = [];
    const close = () => { const up = Math.floor(run.length / 2); run.forEach((k, i) => cells.set(k, up ? (i < up ? CLIMB / up : -CLIMB / (run.length - up)) : 0)); run = []; };      // up from one river, over the top, and down to the next
    for (let i = 0; i < many; i++) { const k = (first + i) % many; if (kind[k] === "bends") run.push(k); else if (kind[k] !== "tunnel") close(); } close();
  }
  const cellOf = (z) => mod(Math.floor(-z / CELL), many), zig = (z) => { const k = cellOf(z), u = mod(-z, CELL), p = cells.has(mod(k - 1, many)), q = cells.has((k + 1) % many); if (cells.has(k)) return (p ? 1 : smooth(-26, 16, u)) * (q ? 1 : smooth(-26, 16, CELL - u)); return Math.max(p ? 1 - smooth(-16, 26, u) : 0, q ? 1 - smooth(-16, 26, CELL - u) : 0); };
  const zigzag = (z) => { const u = mod(-z, 200) , n = u < 100 ? -1 : 1, e = Math.abs(u % 100 - 50), leg = (50 - reachIn) * SLOPE; return n * (e > reachIn ? (50 - e) * SLOPE : leg + Math.sqrt(BEND * BEND - e * e) - BEND / Math.hypot(1, SLOPE)); };
  const spans = planSpans(null, kind), here_ = { b: null, d: 1e9 };
  /** The nearest bridge: here_.b, and here_.d how far before (+) or past (-) its middle. */
  const span = (z) => { here_.b = null; here_.d = 1e9; const m = -mod(-z, around); for (const b of spans) { const d = mod(m - b.z + around / 2, around) - around / 2; if (Math.abs(d) - b.hb < Math.abs(here_.d) - (here_.b ? here_.b.hb : 0)) { here_.d = d; here_.b = b; } } return here_; };
  const X = new Float64Array(N), Y = new Float64Array(N), W = new Float64Array(N), F = new Float64Array(N), Z = new Float64Array(N), H = new Float64Array(N), S = new Float64Array(N), A = new Float64Array(N + 1);
  const soft = (B, n, C = new Float64Array(N)) => { let q = 0; for (let k = -n; k <= n; k++) q += B[mod(k, N)]; for (let i = 0; i < N; i++) { C[i] = q / (2 * n + 1); q += B[(i + n + 1) % N] - B[mod(i - n, N)]; } return C; };
  for (let i = 0; i < N; i++) {
    const z = -i * STEP, w = wind(z), f = nearFord(z); W[i] = valley ? 1 : w; F[i] = f;
    X[i] = valley ? 0 : mix(wx(z), zigzag(z), Z[i] = zig(z)) * w + px(z) * (1 - w);
    Y[i] = (valley ? 3.6 * Math.sin(TAU * z / 250) + 0.55 * Math.sin(TAU * z / 125 + 1) + 1.4 * Math.sin(TAU * z / 750) : (17 * Math.sin(TAU * z / 1200 + 0.6) + 3 * Math.sin(TAU * z / 300 + 1)) * w + 2 * Math.sin(TAU * z / 900) * (1 - w));
  }
  if (!valley) {      // the climb: steady along the road, so steeper across the slope and gentler in the bends
    const per = CELL / STEP; for (const [k, up] of cells) { let all = 0; const w = []; for (let i = 0; i < per; i++) { const a = X[mod(k * per + i, N)], b = X[mod(k * per + i + 1, N)]; w.push(Math.hypot(STEP, b - a)); all += w[i]; } w.forEach((v, i) => { H[mod(k * per + i + 1, N)] = up * v / all; }); }
    const from = Math.round(([...Array(many).keys()].find((k) => wind(-(k + 0.5) * CELL) < 0.5) ?? 0) * per); let h = 0; for (let i = 0; i < N; i++) { const j = (from + i) % N; H[j] = h += H[j]; }
    X.set(soft(soft(X, 2), 2));
    H.set(soft(H, 6)); for (let i = 0; i < N; i++) Y[i] += H[i]; H.set(soft(H, 25));
  }
  {      // where the water lies the road is level, a little lower than before and after
    const at = (zf) => Y[mod(Math.round(-zf / STEP), N)] - 1.1, low = new Map(fords.map((f) => [f, at(f)]));
    const old = Y.slice(); for (let i = 0; i < N; i++) { const a = Math.abs(F[i]); const LONG = valley ? 165 : 230; if (a > LONG + 5) continue; const home = fords.find((f) => { const d = mod(-i * STEP - f + around / 2, around) - around / 2; return Math.abs(Math.abs(d) - a) < 1; }); if (home === undefined) continue; const t = smooth(56, LONG, a); Y[i] = (low.get(home) + 0.5 * smooth(WET - 5, WET + 6, a)) * (1 - t) + old[i] * t; }
  }
  const Y0 = Y.slice();                                        // the road's height without the bridges: the seas and the plains keep to it
  for (const b of spans) {
    const i0 = Math.round(-b.z / STEP), full = Math.ceil((b.hb + b.ramp + 20) / STEP), flat = b.gorge || valley ? null : Y[i0], yA = Y.slice(), xa = X[mod(i0 - Math.round((b.hb + 20) / STEP), N)], xb = X[mod(i0 + Math.round((b.hb + 20) / STEP), N)];
    b.wl = flat === null ? LOW + 0.35 : flat - b.below; b.deck = b.wl + b.tall;
    for (let k = -full; k <= full; k++) {
      const i = mod(i0 + k, N), d = Math.abs(k * STEP), t = 1 - smooth(b.hb, b.hb + b.ramp, d); if (flat !== null) Y0[i] = mix(flat, yA[i], smooth(b.hb + 50, b.hb + b.ramp + 10, d));
      Y[i] = mix(Y0[i], b.deck + 3 * (1 - Math.min(1, (d / b.hb) ** 2)), t); if (!valley && b.kind !== "long") X[i] = mix(X[i], xa + (xb - xa) * (k * STEP + b.hb + 20) / (2 * b.hb + 40), 1 - smooth(b.hb - 10, b.hb + 120, d));
    }
    b.cx = (xa + xb) / 2;
  }
  { const n = 25; let q = 0; for (let k = -n; k <= n; k++) q += Y[mod(k, N)]; for (let i = 0; i < N; i++) { S[i] = q / (2 * n + 1); q += Y[(i + n + 1) % N] - Y[mod(i - n, N)]; } }      // the slope the road is cut into
  for (let i = 0; i < N; i++) A[i + 1] = A[i] + Math.hypot(STEP, X[(i + 1) % N] - X[i]);
  const plainly = (B) => (z) => { const u = mod(-z / STEP, N), i = Math.floor(u); return B[i % N] + (B[(i + 1) % N] - B[i % N]) * (u - i); }, slope = plainly(S), high = plainly(H), bends = plainly(Z), reaches = plainly(soft(soft(Z, 34), 34));      // the mountains round the hairpins begin and end slowly
  /** How far along the road z is (m, growing the way we drive). */
  const along = (z) => { const u = -z / STEP, turn = Math.floor(u / N), v = u - turn * N, i = Math.min(N - 1, Math.floor(v)); return turn * A[N] + A[i] + (A[i + 1] - A[i]) * (v - i); };
  /** Points from z0 to z1, the same distance apart along the road, about `gap` metres. */
  const stops = (z0, z1, gap = 2) => { const a = along(z0), b = along(z1), n = Math.max(1, Math.round((b - a) / gap)), out = [z0]; let z = z0; for (let k = 1; k < n; k++) { const want = a + (b - a) * k / n; let s = along(z), next = along(z - STEP); while (next < want) { z -= STEP; s = next; next = along(z - STEP); } out.push(z - STEP * (want - s) / Math.max(1e-6, next - s)); } out.push(z1); return out; };
  const cubic = (A) => (z) => { const u = mod(-z / STEP, N), i = Math.floor(u), t = u - i, a = A[(i - 1 + N) % N], b = A[i % N], c = A[(i + 1) % N], d = A[(i + 2) % N]; return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a))); };
  const x = cubic(X), y = cubic(Y), y0 = cubic(Y0), hilly = (z) => { const u = mod(-z / STEP, N), i = Math.floor(u); return W[i % N] + (W[(i + 1) % N] - W[i % N]) * (u - i); };
  const at1 = (u, i, B) => { const t = u - i, a = B[(i - 1 + N) % N], b = B[i % N], c = B[(i + 1) % N], d = B[(i + 2) % N]; return (0.5 * (c - a) + t * (2 * a - 5 * b + 4 * c - d) + 1.5 * t * t * (3 * (b - c) + d - a)) / -STEP; };
  const found = { d: 0, z: 0 }, FAR = 110;
  /** The spot of the road nearest to a point: found.d how far off (right is positive; only a rough number beyond 110 m), found.z where along it. */
  function near(px_, z) {
    if (valley) { found.d = px_; found.z = z; return found; }
    const u = mod(-z / STEP, N), i0 = Math.floor(u), f0 = u - i0; let best = FAR * FAR, bi = 1e9;
    for (let k = 0; ; k++) { const da = (k + f0) * STEP, db = (k + 1 - f0) * STEP; if (Math.min(da, db) ** 2 >= best) break; const p = X[(i0 - k + N) % N] - px_, q = X[(i0 + 1 + k) % N] - px_, a = p * p + da * da, b = q * q + db * db; if (a < best) { best = a; bi = -k; } if (b < best) { best = b; bi = k + 1; } }
    if (bi === 1e9) { const s = (x(z - 1) - x(z + 1)) / 2, off = px_ - x(z); found.d = Math.sign(off) * Math.max(FAR, Math.abs(off) / Math.hypot(1, s)); found.z = z; return found; }
    let zz = z + (f0 - bi) * STEP; const lo = zz - 1.5 * STEP, hi = zz + 1.5 * STEP;
    for (let k = 0; k < 4; k++) { const v = mod(-zz / STEP, N), i = Math.floor(v), s = at1(v, i, X), e = x(zz) - px_, bent = (x(zz + 1) - 2 * x(zz) + x(zz - 1)); zz -= (e * s + zz - z) / Math.max(0.35 * (1 + s * s), 1 + s * s + e * bent); zz = Math.min(hi, Math.max(lo, zz)); }
    const t = (x(zz + 0.5) - x(zz - 0.5)), c = 1 / Math.hypot(1, t); found.d = ((px_ - x(zz)) - (z - zz) * t) * c; found.z = zz; return found;
  }
    /** 0 the tarmac, 1 loose stones */
  const rough = (z) => { const f = quickFord(z); return 1 - smooth(REACH - 10, REACH, Math.abs(f)); };
  let REACH = 0; for (const f of fords) for (const s of [-1, 1]) { let d = WET; while (Math.abs(along(f + s * d) - along(f + s * WET)) < STONES) d += 1; REACH += d / fords.length / 2; }      // 300 m along the road is less across the map where it winds
  const quickFord = (z) => { const i = Math.floor(mod(-z / STEP, N)), f = F[i]; return f - mod(-z, STEP); };
  const wet = (z) => { const f = Math.abs(quickFord(z)); return 1 - smooth(WET - 3, WET + 1.5, f); };
  const riverSide = (z, side) => (valley ? -110 - 6 * Math.sin(TAU * z / 500) - 3 * Math.sin(TAU * z / 187.5 + 2) : side * (216 + 34 * high(z) / CLIMB + 8 * Math.sin(TAU * z / 500 + side) + 4 * Math.sin(TAU * z / 214.2857 + 2))), RIVER = valley ? 24 : 13;
  const level = (zf) => y(zf) + 0.15;                            // how high the water stands at a crossing
  /** The point s metres along the road from the middle of a crossing (on the way we drive), d metres right of the road's middle (as planned, see road.js). */
  const at = (zf, s, far) => { const d = laid(far), z = zf - s, t = -(x(z - 1) - x(z + 1)) / 2, c = 1 / Math.hypot(1, t); return [x(z) + c * d, z - c * t * d]; };
  const jag = (a, b) => ridged(a / 95, b / 95, 4) + (vnoise(a / 21, b / 21) - 0.5) * 0.16 + (vnoise(a / 9, b / 11) - 0.5) * 0.07;
  /** The land without anything built on it. d: how far from the road (m), measured square to it. */
  function land(px_, z, d, side, base) {
    if (valley) {
      const n = vnoise(px_ / 17, z / 17) - 0.5, big = vnoise(px_ / 70 + 5, z / 90);
      if (side > 0) {                                     // the mountain rises straight from the roadside
        const up = d - 19, h = up <= 0 ? 0 : (up * (0.5 + 0.35 * big) + smooth(20, 120, up) * jag(px_, z) * 62 + smooth(60, 300, up) * 60) * smooth(0, 14, up); return base * (1 - smooth(15, 50, d)) + h + n * 2 * smooth(17, 30, d) - 0.2;
      }
      const r = Math.abs(px_ - riverSide(z)), dr = px_ - riverSide(z);
      if (dr > -RIVER) {                                  // the ravine: steep at the lip, then a long slope of flowers down to the water
        const t = smooth(13.2, 30, d) * 0.45 + smooth(22, 84, d) * 0.55, lip = base * (1 - smooth(13, 60, d)), h = lip - 0.2 + (LOW + 1.2) * t + n * 1.6 * smooth(17, 30, d) * smooth(RIVER + 1, RIVER + 12, r); return r < RIVER + 6 ? h - 2.6 * (1 - smooth(RIVER - 3, RIVER + 5, r)) : h;
      }
      const up = -dr - RIVER; return LOW - 2.6 + 2.6 * smooth(0, 5, up) + up * (0.55 + 0.3 * big) + smooth(12, 110, up) * jag(px_, z) * 95 + smooth(60, 210, up) * 55;      // and on the far bank the great mountains
    }
    const a = Math.abs(px_), s = px_ < 0 ? -1 : 1, sin2 = Math.sin(K * z) ** 2, w = 0.35 + 0.65 * P_(z, "wild"), rx = Math.abs(riverSide(z, s)), r = Math.abs(a - rx);
    const up_ = high(z), middle = up_ * (1 - smooth(120, rx - RIVER - 3, a)) + (18 + 105 * sin2 * w) * (1 - smooth(6, 128, a)) + 10 * (1 - smooth(90, 175, a)), rock = jag(px_, z) * 34 * w;
    const cut_ = (ridged(px_ / 53 + 7, z / 27, 3) - 0.42) * 15 * w;      // rain has cut gullies into every slope
    let h = middle + cut_ * smooth(0, 20, middle) * (1 - smooth(100, 165, a)) + rock * 1.5 * (1 - smooth(100, 170, a)) * (0.25 + 0.75 * sin2);
    h += (LOW + 1 - h) * smooth(112, rx - RIVER - 22, a);
    if (a > rx + RIVER) { const up = a - rx - RIVER; h = LOW + 1 + up * 0.62 * w + smooth(10, 120, up) * jag(px_, z) * 85 * w + smooth(40, 200, up) * 45 * w; }
    if (r < RIVER + 6) h -= 2.8 * (1 - smooth(RIVER - 3, RIVER + 5, r));
    const zg = mix(bends(z), reaches(z), smooth(88, 150, a)); if (zg > 0) {      // the great slope the hairpins climb: falling to the river on the left, rising to the peaks on the right
      const base_ = slope(z), up = a - 96; let g; if (s > 0) g = base_ + 3 * (vnoise(px_ / 14, z / 14) - 0.5) + 2.2 * (vnoise(px_ / 6.8, z / 6.8) - 0.5) + Math.max(0, up) * (0.42 + 0.3 * w) + smooth(4, 50, up) * (ridged(px_ / 41, z / 41, 3) * 15 - 4) + smooth(0, 90, up) * jag(px_, z) * 78 * w + smooth(110, 260, up) * 40 + cut_ * smooth(4, 40, up); else if (a < rx + RIVER) { g = mix(base_ + rock * 0.12, LOW + 1, smooth(97, rx - RIVER - 30, a)) + (ridged(px_ / 47, z / 23, 3) - 0.4) * 9 * smooth(98, 115, a) * (1 - smooth(rx - RIVER - 50, rx - RIVER - 20, a)) + jag(px_, z) * 16 * smooth(90, 120, a) * (1 - smooth(rx - RIVER - 40, rx - RIVER - 6, a)); if (r < RIVER + 6) g -= 2.8 * (1 - smooth(RIVER - 3, RIVER + 5, r)); } else g = h; h = mix(h, g, zg); }
    return h;
  }
  /** How far a point is from the edge of the water under a bridge (m; inside it is less than 0). */
  const lake = (px_, z) => {
    const { b, d } = span(z), a = Math.abs(d); if (!b || a > b.hb + 420) return 1e3; const ax = px_ - b.cx; if (b.sea && ax > 0 && ax > 500) return a - b.hb;
    const shore = a - (b.hb - 0.85 * (b.deck - b.wl)) + 30 * (vnoise(px_ / 37, z / 29 + 9) - 0.5) * smooth(20, 70, Math.abs(ax)); return b.sea && ax > 0 ? shore : Math.max(shore, Math.abs(ax) - 338 - 46 * (vnoise(z / 47, 3.5) - 0.5));
  };
  const carve = (px_, z, h) => { const s = lake(px_, z); if (s > 900) return h; const wl = here_.b.wl, cap = s < 0 ? wl - Math.min(9, 1.4 - s * 0.24) : wl - 1.4 + s * (0.9 + 0.25 * smooth(20, 120, s)) + smooth(6, 40, s) * 9 * (vnoise(px_ / 12, z / 14) - 0.5) * smooth(18, 40, Math.abs(px_ - here_.b.cx)) + Math.max(0, s - 90) ** 2 / 330; return h > cap - 14 ? cap - 14 * Math.exp(-Math.max(0, h - cap + 14) / 14) : h; };
  /** Which way from the road the mountain is: 1 right, -1 left. */
  const hillSide = (z) => (valley || bends(z) > 0.5 ? 1 : x(z) < 0 ? 1 : -1);
  /** Where rock hangs out over the road, and where the road is cut through deep snow: [from, to]. */
  const overhangs = [], cuts = []; if (valley) overhangs.push([-955, -1050]); else for (let k = 0; k < count; k++) for (const z of [-700 - 1500 * k + (k % 2 ? 100 : 0)]) { const m = z - 150; if (tunnel(z) && [40, 0, -40].every((q) => wind(m + q) > 0.95 && !tunnel(m + q - 0) && rough(m + q) === 0) && Math.abs(x(m)) > 50) overhangs.push([m + 42, m - 42]); }
  /** Height of the land. plain(): what the plains' own rule gives there. */
  function ground(px_, z, plain, whole) {
    const h = land0(px_, z, plain), k = whole ? 0 : CAN[mod(Math.floor(-z / STEP), N)]; if (!k) return h;
    const c = canals[k - 1], n = near(px_, z), d = planned(n.d) * c.side; if (d < 8 || d > 25.5) return h; const q = mod(c.a + 60 - n.z, around) - 60; return q > -7 && q < c.len + 7 ? Math.min(h, y(n.z) - 2.1) : h;      // room for the canal
  }
  function land0(px_, z, plain) {
    const w = valley ? 1 : hilly(z), n_ = near(px_, z), off = planned(n_.d), d = Math.abs(off), base = valley ? y(z) : mix(y(n_.z), slope(z), smooth(half + 8, 38, d));      // level across the road, then easing into the slope
    let h;
    if (w <= 0.001) h = plain();
    else {
      h = land(px_, z, d, Math.sign(off) || 1, base);
      if (!valley) h = base - 0.3 + (h - base) * (h < base ? smooth(half + 2.4, 34, d) : Math.pow(Math.min(1, Math.max(0, d - half - 8) / 84), 1.12));      // on the open side the land drops away close beside the road
      if (w < 0.999) h = Math.max(h, base - 1.5 - 26 * smooth(0.9, 1, w));              // the river rises out of the ground where the hills begin
      if (w < 0.999) h = plain() * (1 - w) + h * w;
    }
    for (const [a, b] of overhangs) { const m = mod(a - z + 40, around); if (m > a - b + 80) continue; const k = smooth(0, 34, Math.min(m, a - b + 80 - m)), sd = hillSide((a + b) / 2) * off; if (sd > 20) h = Math.max(h, h + (base + 24.5 * smooth(20, 32, sd) + 3 * (vnoise(px_ / 9, z / 9) - 0.5) * smooth(20, 32, sd) - h) * k * (1 - smooth(60, 110, sd))); }      // the hill the overhanging rock grows out of
    const f = quickFord(z);
    if (Math.abs(f) < 80 && d > half) {      // a level pool under the waterfall on the right, and a broad, shallow bed on the left
      const a = Math.abs(f), pool = y(z - f) + 0.15 - 0.6;
      if (off > 0) h += (pool - h) * (1 - smooth(54, 78, a)) * (1 - smooth(23, 32, d)) * smooth(half, half + 2.5, d);
    }
    if (Math.abs(f) < 170 && off > 14) { const zf = z - f, cap = slopeOf(fallAt(zf), Math.max(-70, Math.min(70, -f)), d) - 1.6 + 1.25 * Math.max(0, Math.abs(f) - 60); if (h > cap) h = cap; }      // the hill makes room for the falling water
    if (Math.abs(f) < 74 && off < -3) {      // under the road's edge on the left the wall stands free, and the ground lies DROP metres lower
      const a = Math.abs(f), k = 1 - smooth(56, 72, a), end = Math.abs(riverSide(z, -1)) - RIVER, lie = mix(y(z - f) - DROP, LOW + 0.6, smooth(15, Math.max(40, end - Math.abs(x(z - f)) - 2), d)) - 0.5 + 3.4 * (vnoise(px_ / 8, z / 8) - 0.5) * smooth(16, 26, d); if (px_ > riverSide(z, -1) + RIVER) h += (lie - h) * k * smooth(3, 7, d); }
    return carve(px_, z, h);
  }
  const fallAt = (zf, tint = [1, 1, 1], snow = 0) => ({ d: 18, run: 22, fan: 1, back: 24, at: (s, d) => at(zf, s, d), foot: () => level(zf) - 0.5, top: level(zf) + (valley ? 34 : 38), noise: vnoise, seed: -zf + 7, tint, snow });
  for (const f of fords) if (P_(f, "bare") > 0.6 && P_(f, "icy") > 0.8) { cuts.push([f + REACH - 15, f + 105], [f - 105, f - REACH + 15]); }
  const white = (z) => (valley ? 0 : smooth(0.5, 0.8, P_(z, "white")));
  const inside = (list, z, pad = 0) => list.some(([a, b]) => { const m = mod(a + pad - z, around); return m < a - b + 2 * pad; });
  const wetland = (z) => P_(z, "seaR") > 0 ? -1 : P_(z, "lakeL") > 0 || P_(z, "seaL") > 0 ? 1 : 0;
  canals.push(...chooseCanals({ fords, around, REACH, y, valley, side: (z) => (hilly(z) > 0.6 || valley ? hillSide(z) : wetland(z) || (Math.floor(-z / 900) % 2 ? 1 : -1)),
    dry: (z) => { const { b, d } = span(z); return !tunnel(z) && !inside(overhangs, z, 24) && !inside(cuts, z, 12) && (white(z) < 0.3 || rough(z) > 0.95) && !(b && Math.abs(d) < b.hb + 90) && bends(z) < 0.12 && !(P_(z, "seaR") > 0 && (P_(z, "lakeL") > 0 || P_(z, "seaL") > 0)) && Math.abs(quickFord(z)) > 86 && (valley || hilly(z) < 0.03 || hilly(z) > 0.97); } }));
  canals.forEach((c, i) => { for (let z = c.a + 24; z > c.b - 24; z -= STEP) CAN[mod(Math.floor(-z / STEP), N)] = i + 1; });
  /** Where a point lies by the nearest canal: { c, q: metres past its beginning, d: metres from the road's middle }, or null. */
  const byCanal = (px_, z) => { const k = CAN[mod(Math.floor(-z / STEP), N)]; if (!k) return null; const c = canals[k - 1], n = near(px_, z), d = planned(n.d) * c.side; return d > 0 ? { c, d, q: mod(c.a + 60 - n.z, around) - 60 } : null; };
  const inCanal = (px_, z, room = 0) => { const w = byCanal(px_, z); return !!w && w.d < OUT + room && w.d > IN - room && w.q > -room && w.q < w.c.len + room; };
  return { kind, near, along, canals, inCanal, byCanal,
    /** Is the ground here part of the bank around a canal (see bankNet)? */ onBank: (px_, z) => { const w = byCanal(px_, z); return !!w && w.d > IN && w.d < BANK && w.q > -PAD && w.q < w.c.len + PAD; },
    /** Nobody but the fish lives by a canal. */ canalQuiet: (px_, z) => { const w = byCanal(px_, z); return !!w && w.d < 40 && w.q > -12 && w.q < w.c.len + 12; },
    /** Does a canal run beside the road within room metres of z, on that side? */ canalWithin: (z, side, room) => canals.some((c) => c.side === side && mod(c.a + room - z, around) < c.len + 2 * room),
    /** How low the barrier is here: 0 as everywhere, 1 low, so that the fish can be seen over it. */ lowRail: (z, side) => { const k = CAN[mod(Math.floor(-z / STEP), N)], c = k && canals[k - 1]; if (!c || c.side !== side) return 0; const q = mod(c.a + 60 - z, around) - 60; return smooth(-7, -1, q) * (1 - smooth(c.len + 1, c.len + 7, q)); }, /** 0 where a deep gorge takes the lake beside the road away, else 1. */ kept: (z) => { const { b, d } = span(z); return b?.gorge ? smooth(b.hb + 30, b.hb + 170, Math.abs(d)) : 1; }, y0, spans, span, lake, onSpan: (z, pad = 0) => { const { b, d } = span(z); return !!b && Math.abs(d) < b.hb + pad; }, stops, slope, bends, reaches, REACH, DROP, hillSide, overhangs, cuts, white,
    /** How high the ploughed snow lies along the road (0..1), and where painted stones stand along the drop: 1 red and white, 2 white under hanging rock. */
    bank: (z) => { let s = 0; for (const k of [-9, -3, 3, 9]) s += tunnel(z + k) || inside(overhangs, z + k, 4) ? 0 : white(z + k) * (1 - rough(z + k)) / 4; return s; },
    parapet: (z, side) => { const k_ = CAN[mod(Math.floor(-z / STEP), N)]; if (k_ && canals[k_ - 1].side === side) return 0; if (valley ? side > 0 && inside(overhangs, z, 2) : side === hillSide(z) && inside(overhangs, z, 2)) return 2; return white(z) > 0.5 && side !== hillSide(z) && !tunnel(z) && rough(z) === 0 ? 1 : 0; },
    covered: (z, pad = 0) => inside(overhangs, z, pad) || inside(cuts, z, pad), valley, around, x, y, hilly, rough, wet, ford: quickFord, fords, ground, riverX: riverSide, RIVER, low: LOW, nearFord, WET, half: HALF, rail, level, at,
    /** The waterfall of a crossing (see buildFall in water.js). */
    fallAt,
    /** Is it under the river, or in the stream? */
    inRiver: (px_, z) => inCanal(px_, z, 1) || lake(px_, z) < 3 || (valley || hilly(z) > 0.95) && (px_ < 0 || reaches(z) < 0.05) && Math.abs(px_ - riverSide(z, px_ < 0 ? -1 : 1)) < RIVER + 2.5 || (px_ > x(z) ? Math.abs(quickFord(z)) < 74 && px_ - x(z) < 72 : Math.abs(quickFord(z)) < 60 && px_ > riverSide(z, -1)),
    slip: (z) => rough(z) };
}

/* ---------------------------------------------------------------- the models */
const SWAY = `attribute vec4 more; attribute float what; uniform float uTime; varying vec3 vAt; varying float vWhat, vAo, vGro;
  #ifdef PEOPLE
    attribute vec4 act;                                   // how far through the step, how fast it walks, how it moves its arms, its own number
  #endif
  vec2 turnBy(vec2 p, vec2 o, float a) { vec2 d = p - o; float c = cos(a), s = sin(a); return o + vec2(d.x * c + d.y * s, d.y * c - d.x * s); }
  void move(inout vec3 p, inout vec3 n) {
    float id = floor(more.y * 255.0 / 20.0 + 0.5), w = more.z; vec3 here = vec3(0.0);
    #ifdef USE_INSTANCING
      here = instanceMatrix[3].xyz;
    #endif
    if (id > 5.5 && id < 6.5) { float k = p.x * 1.3 + here.z * 0.4; p.z += sin(uTime * 3.1 + k) * 0.13; p.y += sin(uTime * 2.3 + k * 1.7) * 0.05; }
    // (id 7: what grows. Plants stand still.)
    #ifdef PEOPLE
      float walk = act.y, own = act.w * 6.2832;
      if (id > 0.5 && id < 2.5) { float s = id < 1.5 ? 1.0 : -1.0, a = sin(act.x) * 0.5 * walk * s + sin(uTime * 0.9 + own) * 0.05 * (1.0 - walk); vec2 o = vec2(1.39, 0.0) * uTall;
        if (act.z > 0.5 && act.z < 1.5 && id > 1.5) a = 2.6 + 0.0 * s; if (act.z > 1.5) a = 0.55 + 0.35 * sin(uTime * 2.2 + own + s);
        p.yz = turnBy(p.yz, o, -a); n.yz = turnBy(n.yz, vec2(0.0), -a); if (act.z > 0.5 && act.z < 1.5 && id > 1.5) p.x += sin(uTime * 5.0 + own) * 0.16 * smoothstep(1.4, 2.0, p.y) + 0.06; }
      else if (id > 2.5 && id < 4.5) { float s = id < 3.5 ? -1.0 : 1.0, a = sin(act.x) * 0.52 * walk * s; p.yz = turnBy(p.yz, vec2(0.92, 0.0) * uTall, -a); n.yz = turnBy(n.yz, vec2(0.0), -a); }
      else { float up = smoothstep(0.8, 1.5, p.y / uTall); p.x += sin(uTime * 0.55 + own) * 0.022 * up * (1.0 - walk); p.y += abs(sin(act.x)) * 0.025 * walk + sin(uTime * 1.6 + own) * 0.003 * up; if (p.y > 1.5 * uTall) { float t = sin(uTime * 0.37 + own) * 0.45 * (1.0 - walk), c = cos(t), s = sin(t); p.xz = vec2(p.x * c + p.z * s, p.z * c - p.x * s); n.xz = vec2(n.x * c + n.z * s, n.z * c - n.x * s); }
        else if (p.y < 1.02 * uTall && id < 0.5) p.z += sin(act.x) * 0.07 * walk * (1.02 * uTall - p.y); }
    #endif
    #ifdef SEA
      float beat = sin(uTime * (abs(p.z) > 7.0 ? 2.0 : 3.6) + float(gl_InstanceID) * 1.9 - w * 2.2) * w * w * abs(p.z) * 0.15; if (id > 0.5) p.x += beat; else p.y += beat;      // whales beat their tails up and down, sharks from side to side
    #endif
    #ifdef FISH
      float a = sin(uTime * 7.0 + here.x * 3.0 + here.z) * 0.5 * w * w; p.x += a * 0.35;
    #endif
  }`;
const HOUSES = new Set(["gompa", "ladakhhouse", "woodhouse", "temple", "dhaba", "mughal", "haveli", "fort", "church", "goa1", "goa2", "goa3", "keralahouse", "bamboohouse"]);
const GRAIN = `varying vec3 vAt; varying float vWhat, vAo, vGro; uniform float uNight, uSnowOn;
  float lh(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
  float ln(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(lh(i), lh(i + vec2(1, 0)), f.x), mix(lh(i + vec2(0, 1)), lh(i + vec2(1, 1)), f.x), f.y); }`;
// one layer of single leaves, each in its own cell: how much of a leaf is here, and which leaf it is
const LEAVES = `
  #ifdef LEAVES
    vec2 leafAt(vec2 p, float w) { vec2 c = floor(p); float h = lh(c), a = h * 6.2832; vec2 d = fract(p) - 0.5 - (vec2(lh(c + 7.3), lh(c + 3.1)) - 0.5) * 0.24; d = vec2(d.x * cos(a) + d.y * sin(a), d.y * cos(a) - d.x * sin(a)); float q = d.x / 0.52; return vec2((0.27 * (1.0 - q * q) - abs(d.y)) * step(h * 0.55, w * 1.5), h); }
  #endif`;
export class Lands {
  constructor() { this.g = {}; this.info = {}; this.mats = {}; this.u = { uTime: { value: 0 }, uNight: { value: 0 }, uSnowOn: { value: 0 } }; this.walkers = new Set(); this.shoals = new Set(); }
  async load(...urls) { await Promise.all(urls.map((u) => this.one(u))); return this; }
  one(url) { return ((this.jobs ||= {})[url] ||= this.fetch(url).catch((e) => { delete this.jobs[url]; throw e; })); }
  async fetch(url) {
    const r = await fetch(url); if (!r.ok) throw new Error(url + " " + r.status);
    const raw = await new Response(r.body.pipeThrough(new DecompressionStream("deflate"))).arrayBuffer(), n = new DataView(raw).getUint32(4, true), list = JSON.parse(new TextDecoder().decode(new Uint8Array(raw, 8, n))), from = 8 + n;
    for (const m of list) {
      const g = new THREE.BufferGeometry(), q = new Uint16Array(raw, from + m.p, m.n * 4), p = new Float32Array(m.n * 3); for (let i = 0; i < m.n; i++) for (let a = 0; a < 3; a++) p[i * 3 + a] = q[i * 4 + a] / 65535 * m.size + m.lo[a];
      const near_ = NARROW[m.name]; if (near_) for (let i = 0; i < p.length; i += 3) p[i] = near_ === 1 ? laid(p[i]) : p[i] * near_;
      g.setAttribute("position", new THREE.BufferAttribute(p, 3)); const put = (name, T, at, size, off = 0) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new T(raw, from + at, m.n * 4), 4), size, off, true));
      put("normal", Int8Array, m.nn, 3); put("color", Uint8Array, m.c, 3); g.setAttribute("what", new THREE.InterleavedBufferAttribute(g.attributes.color.data, 1, 3, true)); put("more", Uint8Array, m.b, 4);
      g.setIndex(new THREE.BufferAttribute(m.w ? new Uint32Array(raw, from + m.f, m.i) : new Uint16Array(raw, from + m.f, m.i), 1)); g.computeBoundingSphere(); g.computeBoundingBox(); g.boundingSphere.radius += 0.6;
      this.g[m.name] = g; this.info[m.name] = { w: m.hi[0] - m.lo[0], d: m.hi[2] - m.lo[2], h: m.hi[1], lo: m.lo, hi: m.hi };
    }
    return this;
  }
  get ready() { return !!this.g.chorten && !!this.g.cargoship; }
  /** flavour: "" things, "people", "fish" or "leaf" */
  mat(flavour = "", tall = 1) {
    const key = flavour + tall; if (this.mats[key]) return this.mats[key];
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, side: flavour === "leaf" ? THREE.DoubleSide : THREE.FrontSide }), u = { ...this.u, uTall: { value: tall } };
    if (flavour === "people") m.defines = { PEOPLE: 1 }; if (flavour === "fish") m.defines = { FISH: 1 }; if (flavour === "house") m.defines = { HOUSE: 1 }; if (flavour === "leaf") m.defines = { LEAVES: 1 }; if (flavour === "sea") m.defines = { SEA: 1 };
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, u);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTall;\n" + SWAY).replace("#include <beginnormal_vertex>", "vec3 objectNormal = normalize(normal), bent = position; vAt = position; vWhat = what * 255.0 / 25.0; vAo = more.x; vGro = more.w;\n#ifdef LEAVES\n vGro = more.z;\n#endif\n move(bent, objectNormal);").replace("#include <begin_vertex>", "vec3 transformed = bent;");
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + GRAIN + LEAVES)
        .replace("#include <color_fragment>", `
          vec3 base = pow(vColor.rgb, vec3(2.2)); int k = int(vWhat + 0.5); float fine = 1.0 - smoothstep(0.02, 0.09, fwidth(vAt.x) + fwidth(vAt.y) + fwidth(vAt.z)), rough_ = 0.85, metal_ = 0.0, glow_ = 0.0;
          float wash = ln(vAt.xy * 0.7 + vAt.z * 0.6), spot = ln((vAt.xy + vAt.zz * 0.8) * 5.0);
          vec3 fN = normalize(cross(dFdx(vAt), dFdy(vAt))); vec2 face = abs(fN.x) > abs(fN.z) ? vAt.zy : vAt.xy; if (abs(fN.y) > 0.75) face = vAt.xz;
          if (k == 0) { base *= 0.86 + 0.2 * wash + 0.1 * (spot - 0.5) * fine; base *= 1.0 - 0.25 * smoothstep(0.9, 0.0, vAt.y) * wash;
          #ifdef HOUSE
            // the paint has flaked off in patches, most of it low down and where the damp gets in: plaster edge, then the bare brick
            float flake_ = ln(face * 0.9 + 3.0) * 0.5 + ln(face * 3.7) * 0.32 + ln(face * 14.0) * 0.18 + 0.12 * smoothstep(1.6, 0.0, vAt.y), off_ = smoothstep(0.665, 0.69, flake_) * fine; vec2 bq = face * vec2(4.2, 12.0); bq.x += mod(floor(bq.y), 2.0) * 0.5; vec2 bf = fract(bq); float mortar = max(smoothstep(0.1, 0.0, min(bf.x, 1.0 - bf.x)), smoothstep(0.16, 0.0, min(bf.y, 1.0 - bf.y)));
            vec3 brick = mix(vec3(0.24, 0.115, 0.07) * (0.7 + 0.6 * lh(floor(bq))), vec3(0.3, 0.27, 0.23), mortar); base = mix(base * (1.0 - 0.35 * smoothstep(0.62, 0.665, flake_) * fine * (1.0 - off_)), brick, off_);
          #endif
          }
          else if (k == 1) { vec2 q = face * vec2(1.5, 2.9); q.x += mod(floor(q.y), 2.0) * 0.5; vec2 f = fract(q); float j = max(smoothstep(0.07, 0.0, min(f.x, 1.0 - f.x)), smoothstep(0.11, 0.0, min(f.y, 1.0 - f.y))); base *= (0.78 + 0.34 * lh(floor(q))) * (0.85 + 0.3 * spot); base *= 1.0 - 0.38 * j * fine; rough_ = 0.95; }
          else if (k == 2) { float g = ln(vec2(face.x * 26.0, face.y * 2.0)) * 0.6 + ln(face * 9.0) * 0.4; base *= 1.0 + (g - 0.5) * 0.6 * fine; rough_ = 0.7; }
          #ifdef LEAVES
          else if (k == 4) {                                                // a spray of leaves: three layers of them, with the sky between
            float px = length(fwidth(vAt)), size_ = 0.2 * exp2(ceil(max(0.0, log2(px * 2.1 / 0.2)))); vec2 lp = face / size_; vec2 l1 = leafAt(lp, vGro), l2 = leafAt(mat2(0.8, 0.6, -0.6, 0.8) * lp * 1.13 + 3.7, vGro + 0.1), l3 = leafAt(mat2(0.45, -0.89, 0.89, 0.45) * lp * 0.94 + 8.1, vGro + 0.2);
            float shade_; vec2 l_; if (l1.x > 0.0) { l_ = l1; shade_ = 1.12; } else if (l2.x > 0.0) { l_ = l2; shade_ = 0.86; } else if (l3.x > 0.0) { l_ = l3; shade_ = 0.62; } else discard;
            base = mix(vec3(dot(base, vec3(0.3, 0.6, 0.1))), base, 0.86) * 0.8; base *= shade_ * (0.72 + 0.56 * l_.y) * (0.88 + 0.16 * smoothstep(0.0, 0.09, l_.x)) * (0.86 + 0.28 * wash); base = mix(base, base.grb * vec3(1.0, 1.0, 0.8), 0.12 * step(0.8, l_.y)); rough_ = 0.72; }
          else if (k == 3) {                                                // needles: a bough that frays at its edge
            float px = length(fwidth(vAt)), size_ = 0.045 * exp2(ceil(max(0.0, log2(px * 1.6 / 0.045)))); float a = lh(floor(face / size_)), b = ln(face / size_ * 0.35);
            if (vGro < 0.1 + 0.62 * a * (0.5 + b)) discard; base *= (0.6 + 0.55 * a) * (0.62 + 0.5 * vGro) * (0.8 + 0.4 * wash); rough_ = 0.85; }
          #endif
          else if (k == 3) { rough_ = 0.36; metal_ = 0.55; base *= 0.92 + 0.16 * wash; }
          else if (k == 4) { rough_ = 0.12; glow_ = step(0.35, lh(floor(vAt.xy * 0.45) + floor(vAt.zz * 0.45)));
          #ifdef HOUSE
            // a room behind the pane: the line of sight is followed to its floor, ceiling, side or back wall
            vec3 Pw = (vec4(-vViewPosition, 0.0) * viewMatrix).xyz, nW = normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz); float room_ = fine * (1.0 - smoothstep(0.5, 0.8, abs(nW.y)));
            if (room_ > 0.01) { vec3 side_ = normalize(cross(vec3(0.0, 1.0, 0.0), nW)), ray = normalize(Pw); float s_ = sign(dFdx(face.x) * dot(dFdx(Pw), side_) + dFdy(face.x) * dot(dFdy(Pw), side_)); vec3 d_ = vec3(dot(ray, side_) * s_, ray.y, max(0.03, -dot(ray, nW))), size_ = vec3(3.1, 2.7, 3.2); vec2 cell = floor(face / size_.xy); vec3 o_ = vec3(face - cell * size_.xy, 0.0), t_ = (step(0.0, d_) * size_ - o_) / (d_ + (1.0 - step(1e-4, abs(d_))) * 2e-4); float kk = min(t_.x, min(t_.y, t_.z)); vec3 h_ = o_ + d_ * kk; float id = lh(cell + 4.0);
              vec3 c_ = mix(vec3(0.5, 0.36, 0.22), vec3(0.26, 0.38, 0.4), step(0.5, id)); if (kk == t_.y) c_ = d_.y > 0.0 ? vec3(0.42) : vec3(0.2, 0.1, 0.06) * (0.8 + 0.4 * step(0.5, fract(h_.x * 3.0))); else if (kk == t_.x) c_ *= 0.75; else { vec2 p_ = h_.xy / size_.xy; float pic_ = step(abs(p_.x - 0.62), 0.13) * step(abs(p_.y - 0.62), 0.13); c_ = mix(c_, vec3(0.5, 0.14, 0.08) * (0.5 + lh(floor(p_ * 14.0))), pic_); c_ = mix(c_, vec3(0.16, 0.08, 0.05), step(p_.y, 0.27) * step(abs(p_.x - 0.35), 0.24)); }
              vec3 lamp_ = vec3(size_.x * 0.5, size_.y - 0.4, size_.z * 0.5); float lit_ = 1.0 / (0.5 + dot(h_ - lamp_, h_ - lamp_) * 0.45); base = mix(base, c_ * (0.12 + 0.5 * exp(-h_.z * 0.8)), room_ * 0.9); glow_ *= mix(1.0, (0.15 + 1.6 * lit_) * (0.4 + dot(c_, vec3(1.0))), room_); }
          #endif
          }
          else if (k == 5) { base *= 0.78 + 0.5 * ln(vAt.xz * 5.0 + vAt.y * 3.0); rough_ = 0.75; }
          else if (k == 6) { base *= 0.9 + 0.2 * ln(face * vec2(90.0, 90.0)) * fine + 0.06 * wash; rough_ = 0.95; }
          else if (k == 7) { float r = fract(vAt.y * 3.4 + 0.18 * lh(vec2(floor(face.x * 3.0), 1.0))); base *= (0.75 + 0.3 * r) * (0.82 + 0.36 * lh(vec2(floor(face.x * 3.6), floor(vAt.y * 3.4)))); base *= 1.0 - 0.3 * smoothstep(0.12, 0.0, r) * fine; rough_ = 0.88; }
          else if (k == 10) {                                               // leaves and needles in masses: mottled, with gaps, dark inside
            float a = ln(vAt.xz * 2.1 + vAt.y * 1.7), b = ln(vAt.xy * 9.0 + vAt.z * 7.3), d = ln(vAt.zy * 23.0 + vAt.x * 19.0), sharp = 1.0 - smoothstep(0.02, 0.12, fwidth(vAt.y) + fwidth(vAt.x));
            if (vAt.y > 1.3 && b * 0.55 + d * 0.45 < 0.36 * sharp) discard;
            base *= (0.45 + 0.75 * a) * mix(1.0, 0.35 + 0.85 * b + 0.5 * (d - 0.4), 0.35 + 0.65 * sharp) * (vAt.y > 1.3 ? 0.55 + 0.55 * smoothstep(0.4, 2.4, length(vAt.xz)) : 0.35 + 0.95 * smoothstep(0.0, 0.7, vAt.y)); rough_ = 0.9; }
          else if (k == 9) { float a = ln(vAt.xz * 5.0 + vAt.y * 7.0), b = ln(vAt.zy * 19.0 + vAt.x * 13.0); base *= 0.55 + 0.6 * a + 0.35 * (b - 0.5) * fine; rough_ = 0.82; }
          else { rough_ = 0.6;
          #ifdef SEA
            // wet hide: folds along the throat, scars and speckles, and a shine
            float fold = atan(vAt.x, -vAt.y) * 13.0, line_ = smoothstep(0.0, 0.35, abs(fract(fold) - 0.5) * 2.0), deep_ = smoothstep(0.55, 0.9, vGro) * (1.0 - smoothstep(0.5, 1.4, fwidth(fold))); base *= mix(1.0, 0.45 + 0.55 * line_, deep_);
            float mot = ln(vAt.xz * 2.3 + vAt.y * 1.9) * 0.6 + ln(vAt.zy * 7.0 + vAt.x * 5.0) * 0.4; base *= 0.84 + 0.32 * mot; float speckle = smoothstep(0.73, 0.8, ln(vAt.zy * 11.0 + vAt.x * 9.0)) * smoothstep(0.12, 0.3, vGro) * step(vGro, 0.6) * fine; base = mix(base, vec3(0.42, 0.42, 0.39), speckle * 0.65); rough_ = 0.2 + 0.15 * mot;
          #endif
          }
          float shut = mix(0.28, 1.0, vAo); base *= shut;
          float cap = uSnowOn * smoothstep(0.35, 0.8, normalize((vec4(normalize(vNormal), 0.0) * viewMatrix).xyz).y) * step(0.5, vAo); base = mix(base, vec3(0.86, 0.89, 0.95), cap);
          diffuseColor.rgb = base;`)
        .replace("#include <normal_fragment_begin>", "#include <normal_fragment_begin>\n#ifdef LEAVES\n if (k == 3 || k == 4) normal = normalize(vNormal);\n#endif")
        .replace("#include <roughnessmap_fragment>", "float roughnessFactor = rough_;").replace("#include <metalnessmap_fragment>", "float metalnessFactor = metal_;")
        .replace("#include <emissivemap_fragment>", flavour === "" || flavour === "house" ? "totalEmissiveRadiance += vec3(1.0, 0.62, 0.26) * glow_ * uNight * 0.9;" : flavour === "tower" ? "totalEmissiveRadiance += vec3(1.0, 0.72, 0.4) * glow_ * uNight + diffuseColor.rgb * uNight * (0.10 + 0.22 * smoothstep(100.0, 160.0, vAt.y));" : flavour === "leaf" ? "totalEmissiveRadiance += diffuseColor.rgb * 0.1;" : "");
    };
    m.customProgramCacheKey = () => "lands4" + flavour; return (this.mats[key] = m);
  }
  /** spots: [x, y, z, yaw, scale, tint?] */
  many(name, spots, flavour = "", shadow = true, tall = 1) {
    if (!flavour && HOUSES.has(name)) flavour = "house";
    const g = this.g[name]; if (!g || !spots.length) return null; const im = new THREE.InstancedMesh(g, this.mat(flavour, tall), spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), s = new THREE.Vector3(), c = new THREE.Color();
    spots.forEach(([x, y, z, yaw, k = 1, tint, lean = 0], i) => { im.setMatrixAt(i, m.compose(p.set(x, y, z), q.setFromEuler(e.set(lean, yaw, 0)), s.setScalar(k))); if (tint) im.setColorAt(i, typeof tint === "string" ? c.set(tint) : c.setRGB(...tint)); });
    im.computeBoundingSphere(); im.castShadow = shadow; im.receiveShadow = true; im.userData.keep = true; return im;
  }
  tick(t, night, snow) { this.u.uTime.value = t; this.u.uNight.value = night; this.u.uSnowOn.value = snow; nightLights(night); }
}

/* ---------------------------------------------------------------- the river, and the water over the road */
export const riverPiece = (way, z0, z1, side, land) => { const n = Math.round((z0 - z1) / 5); return sheet(n, 16, (k, j) => { const z = z0 - k * 5, e = j / 8 - 1, half = way.RIVER + 4, w = way.valley ? 1 : way.hilly(z), f = Math.abs(way.ford(z)), here = side < 0 && f < 75 ? (1 - smooth(45, 75, f)) * smooth(-0.6, 0.9, e) : 0;
  return { p: [way.riverX(z, side) + e * half, way.low + 0.35, z], u: e * half, v: -z, foam: Math.min(1, 0.14 + 0.26 * Math.max(0, Math.sin(z * 0.05) * Math.sin(z * 0.021 + 1)) + 0.75 * here), edge: Math.min(1, (1 - Math.abs(e)) * half / 3) * smooth(0.93, 0.99, w) * (side > 0 && !way.valley ? 1 - smooth(0, 0.2, way.reaches(z)) : 1) * smooth(-6, 2, way.lake(way.riverX(z, side) + e * half, z)), deep: Math.min(1, Math.max(0, (way.low + 0.35 - land(way.riverX(z, side) + e * half, z)) / 1.6)) }; }, 2.4); };
/** The water of a crossing, 100 m broad: from the foot of the waterfall on the right, over the whole road, and down the slope on the left into the river. land(x, z): the ground as drawn. */
export function crossingPiece(way, zf, land, F) {
  // rise: how far the water stands above the stones (m); it runs out to nothing where the road comes out of it
  const COLS = 50, half = FALL_W / 2 + 4, level = way.level(zf), rise = (s) => RISE * smooth(0, 7, half - Math.abs(s)), to = -14.15, DOWN = 46, w = F.noise;
  const strongAt = (s) => smooth(0.24, 0.55, w(s / 6 + 3, 11));                               // it goes over the wall in many falls, some strong, some thin
  const over = (s, q, off) => { const [x, z] = way.at(zf, s, to - 0.2 - off - 1.5 * Math.sqrt(q)), low = land(x, z) + 0.2; return [x, mix(level - 0.02 + rise(s), low, q * q), z]; };
  const point = (k, j) => {
    const e = j / COLS * 2 - 1, s = e * half, edge = Math.min(1, (1 - Math.abs(e)) * (k > 14 ? 4 : 9));
    if (k <= 14) { const foot = footOf(F, s) + 0.5, d = k <= 8 ? mix(foot, 12.2, k / 8) : mix(12.2, to, (k - 8) / 6), [x, z] = way.at(zf, s, d), q = k / 8; return { p: [x, level + rise(s) + 0.35 * Math.max(0, 1 - q) ** 2, z], u: s, v: 30 - d, foam: k <= 8 ? 1 - 0.66 * smooth(0.05, 0.9, q) : 0.3 + 0.12 * (w(s / 9, k / 3) - 0.5), edge, deep: mix(0.1, 0.48, rise(s) / RISE) }; }
    const [xe, ze] = way.at(zf, s, to - 0.9), u = (k - 15) / DOWN, z = ze - s * 0.15 * u + 2 * (w(s / 11, u * 6) - 0.5) * u, end = way.riverX(z, -1) + way.RIVER - 1.5, x = xe + (end - xe) * u, l1 = land(x + 2.5, z), l2 = land(x - 2.5, z), h = Math.max(land(x, z), (l1 + l2) / 2), drop = Math.abs(l1 - l2) / 5, landing = 1 - smooth(1, 9, Math.abs(xe - x));
    return { p: [x, Math.max(way.low + 0.42, h + 0.5 + Math.min(1.2, drop * 1.3) + 0.4 * (w(s / 3, u * 30) - 0.5)), z], u: s, v: 34 - to + (xe - x) * 1.15, foam: Math.min(1, 0.16 + 0.5 * w(s / 7 + 7, u * 11) + drop * 0.9 + 0.7 * landing), edge: edge * mix(strongAt(s), smooth(0.16, 0.4, w(s / 10 + 20, u * 5)), smooth(0, 0.15, u)), deep: 0.4 };
  };
  const falls = [0, 1].map((layer) => veil(10, COLS * 2, (k, j) => { const e = j / COLS - 1, s = e * half, q = k / 10, p = over(s, q, layer * (0.15 + 0.3 * q)); return { p, u: s, t: q, fallen: 0.1 + Math.sqrt(2 * Math.max(0.3, level - p[1]) / 9.81) * (0.3 + 0.7 * q), edge: Math.min(1, (1 - Math.abs(e)) * 4) * strongAt(s) }; }, layer, (([x, z]) => [x, level, z])(way.at(zf, 0, to - 30))));
  // drops and a little mist where it lands below the wall, and small splashes all over the road where it breaks on the stones
  const list = [], R = Math.random; for (let i = 0; i < 520; i++) {
    const s = (R() * 2 - 1) * (half - 3), road = i % 5 === 0; if (road) { const [x, z] = way.at(zf, s, 12 - 25 * R()); list.push([x, level + rise(s) + 0.05, z, -0.6 - 1.2 * R(), 0.5 + 1.1 * R(), (R() - 0.5) * 0.8, 0.3 + 0.25 * R(), 0, R(), R() * 0.12]); continue; }
    if (strongAt(s) < 0.4) continue; const p = over(s, 1, 0.3), [x2, z2] = way.at(zf, s, to - 8), l = Math.hypot(x2 - p[0], z2 - p[2]) || 1, mist = i % 14 === 1, out = mist ? 0.5 + R() : 0.6 + 2.6 * R(), k = R() * R(); list.push([p[0], p[1] + (mist ? 1.2 : 0.2), p[2], (x2 - p[0]) / l * out + (R() - 0.5) * 1.6, mist ? 0.3 + 0.4 * R() : 1 + 3.8 * k, (z2 - p[2]) / l * out + (R() - 0.5) * 1.6, mist ? 3 + 3 * R() : 0.4 + 0.7 * k + 0.2 * R(), mist ? 1 : 0, R(), mist ? R() * 0.5 : R()]);
  }
  return { flows: [sheet(14, COLS, point, 3.6), sheet(DOWN, COLS, (k, j) => point(k + 15, j), 3.6)], falls, list };
}

/* ---------------------------------------------------------------- who and what stands where */
/* [model, how many, where, scale]; where: up the mountain side, down the valley side, land/water the dry or wet side, any, far (well back from the road),
   along (its length runs with the road), river (on the water), over (across the river), lake (in the shallows). The first of each is its landmark. */
const STANDS = [
  [["chorten", 4, "any", 1.1], ["gompa", 1, "up"], ["flags", 7, "any"], ["mani", 3, "any"], ["ladakhhouse", 4, "up"], ["camp", 4, "any"], ["dhaba", 2, "any"], ["bike", 6, "any"], ["cairn", 6, "any"], ["truck", 1, "along"], ["milestone", 3, "any"], ["over", 1, "over"]],
  [["gompa", 2, "up", 1.15], ["chorten", 3, "any"], ["flags", 5, "any"], ["ladakhhouse", 5, "up"], ["mani", 2, "any"], ["camp", 6, "any"], ["dhaba", 1, "any"], ["bike", 5, "any"], ["cairn", 6, "any"], ["milestone", 2, "any"], ["over", 1, "over"]],
  [["woodhouse", 7, "up"], ["temple", 1, "up"], ["dhaba", 3, "any"], ["bike", 6, "any"], ["camp", 4, "down"], ["flags", 2, "any"], ["truck", 1, "along"], ["rhodobush", 10, "any", 1.3], ["milestone", 3, "any"], ["over", 2, "over"]],
  [["temple", 3, "up", 1.1], ["woodhouse", 5, "up"], ["dhaba", 3, "any"], ["bike", 5, "any"], ["haystack", 4, "any"], ["rhodobush", 12, "any", 1.3], ["truck", 1, "along"], ["milestone", 3, "any"], ["over", 2, "over"]],
  [["mughal", 1, "far"], ["ghat", 3, "lake"], ["rowboat", 8, "water"], ["chhatri", 3, "land"], ["temple", 1, "land", 0.9], ["banyan", 5, "land"], ["haystack", 6, "land"], ["dhaba", 2, "land"], ["truck", 2, "along"], ["bike", 3, "land"], ["milestone", 3, "any"]],
  [["fort", 1, "far"], ["haveli", 4, "any"], ["chhatri", 5, "any"], ["fort", 1, "far"], ["bhunga", 3, "any"], ["dhaba", 2, "any"], ["camp", 4, "any"], ["truck", 2, "along"], ["bike", 4, "any"], ["milestone", 3, "any"]],
  [["bhunga", 10, "any"], ["camp", 8, "any"], ["chhatri", 1, "any"], ["dhaba", 1, "any"], ["truck", 1, "along"], ["bike", 5, "any"], ["milestone", 3, "any"]],
  [["church", 1, "land"], ["goa1", 3, "land"], ["goa2", 3, "land"], ["goa3", 3, "land"], ["fisher", 6, "shore"], ["lighthouse", 1, "shore"], ["dhaba", 2, "land"], ["bike", 5, "land"], ["milestone", 2, "land"], ["rowboat", 4, "water"]],
  [["keralahouse", 6, "up"], ["houseboat", 4, "river"], ["temple", 1, "up", 0.8], ["dhaba", 2, "any"], ["bike", 3, "any"], ["truck", 1, "along"], ["milestone", 3, "any"]],
  [["gopuram", 2, "land"], ["fisher", 8, "shore"], ["lighthouse", 1, "shore"], ["keralahouse", 4, "land"], ["temple", 1, "land", 0.8], ["banyan", 2, "land"], ["dhaba", 2, "land"], ["truck", 1, "along"], ["bike", 3, "land"], ["milestone", 3, "land"], ["rowboat", 4, "water"]],
  [["toytrain", 2, "along"], ["chorten", 2, "any"], ["flags", 7, "any"], ["woodhouse", 5, "up"], ["gompa", 1, "up"], ["dhaba", 2, "any"], ["rhodobush", 12, "any", 1.3], ["bike", 3, "any"], ["milestone", 3, "any"], ["over", 1, "over"]],
  [["passgate", 3, "any"], ["bamboohouse", 7, "up"], ["gompa", 1, "up"], ["flags", 4, "any"], ["dhaba", 2, "any"], ["haystack", 2, "any"], ["bike", 3, "any"], ["milestone", 3, "any"], ["over", 2, "over"]],
  [["dhaba", 2, "up"], ["camp", 7, "up"], ["flags", 5, "up"], ["chorten", 1, "up"], ["woodhouse", 1, "up"], ["birch", 26, "any"], ["rhodobush", 22, "any", 1.25], ["cairn", 8, "any"], ["bike", 4, "up"], ["milestone", 3, "any"], ["over", 2, "over", 1.25]],
];
const FOLK = [["ladakhi", "monk", "ladakhi", "rider", "trekker"], ["monk", "monk", "ladakhi", "trekker2", "rider"], ["pahari", "sari", "trekker", "trekker2", "rider", "boy"], ["pahari", "sari", "monk", "trekker", "sari2", "boy"], ["sari", "sari2", "lungi", "rajasthani", "boy", "monk"],
  ["rajasthani", "rajasthani2", "sari2", "sari2", "boy", "rider"], ["rajasthani", "sari2", "rajasthani2", "boy", "rider"], ["sari", "lungi", "boy", "trekker2", "sari3"], ["sari3", "lungi", "picker", "sari3", "boy"], ["sari3", "lungi", "sari", "boy", "lungi"], ["ladakhi", "picker", "tribal", "monk", "boy", "trekker"], ["tribal", "tribal", "monk", "picker", "boy", "rider"], ["trekker", "trekker2", "pahari", "sari", "trekker", "boy"]];
const TALL = { boy: 0.72 };
const DEEP = { church: 27, mughal: 36, ghat: 14, temple: 17 };
/** Lays every place out once, for the whole way round: nothing touches the road, the water, or anything else. */
export function layOut(way, len, off, info, sea, blocked = () => false) {
  let seed = 77; const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296), all = [], buckets = new Map(), B = 40, first = way.valley ? 12 : 0, count = Math.round(way.around / len);
  const frame = (z) => { const yaw = Math.atan2(-(way.x(z - 1) - way.x(z + 1)) / 2, 1); return { yaw, co: Math.cos(yaw), si: Math.sin(yaw) }; };
  const toRoad = (x, z) => Math.abs(way.near(x, z).d);
  const corners = (s, m) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => [s.x + s.co * b * (s.hd + m) + s.si * a * (s.hw + m), s.z - s.si * b * (s.hd + m) + s.co * a * (s.hw + m)]);
  const clash = (p, q, m) => { const A = corners(p, m), Bq = corners(q, m); for (const s of [p, q]) for (const [ax, az] of [[s.co, -s.si], [s.si, s.co]]) { const a = A.map((c) => c[0] * ax + c[1] * az), b = Bq.map((c) => c[0] * ax + c[1] * az); if (Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a)) return false; } return true; };
  const add = (s) => { all.push(s); const n = Math.ceil((s.reach + 14) / B); for (let k = -n; k <= n; k++) { const b = mod(Math.floor(mod(-s.z, way.around) / B) + k, way.around / B); if (!buckets.has(b)) buckets.set(b, []); buckets.get(b).push(s); } };
  for (let k = 0; k < count; k++) {
    const start = off - k * len, land = way.valley ? 12 : k, see = PLACES[land].see[0]; let mark = true;
    for (const [name, many, where, scale = 1] of [...STANDS[land], ["folk", way.valley ? 10 : 8, land === 12 ? "up" : "any"]]) for (let c = 0; c < many; c++) {
      const model = name === "over" ? "suspension" : name, I = name === "folk" ? { w: 6, d: 2.2 } : info[model]; if (!I) continue;
      for (let tries = 0; tries < 70; tries++) {
        const at = mark ? see + (tries ? (tries % 2 ? 1 : -1) * Math.ceil(tries / 2) * 6 : 0) : 60 + r() * (len - 120), z = start - at, hill = way.valley || way.hilly(z) > 0.6, X = way.x(z), fr = frame(z); if (blocked(z) || way.covered(z, 16) || way.onSpan(z, 45)) continue;
        if (!way.valley && !hill && STANDS[land][0][2] === "up") continue;
        let side = r() < 0.5 ? -1 : 1, gap = 2.2 + r() * 3; const up = way.hillSide(z), wetSide = sea[land] || 0;
        if (where === "up" || where === "down") { if (!way.valley && Math.abs(X) < 55) continue; side = where === "up" ? up : -up; }
        if (where === "land" || where === "far") side = wetSide ? -wetSide : side; if (where === "lake" || where === "water" || where === "shore") side = wetSide;
        if (wetSide && (where === "any" || where === "along")) side = -wetSide; if (where === "far") gap = name === "fort" ? 26 + r() * 6 : 30 + r() * 8;
        if (where === "any" && hill && !way.valley && I.w > 9 && Math.abs(X) > 45) side = up;
        const along = where === "along", w = (along ? I.d : I.w) * scale, d = (along ? I.w : DEEP[name] || I.d) * scale, big = Math.max(w, d) > 3.5, small = ["cairn", "milestone", "rhodobush", "bike", "birch", "folk"].includes(name), apron = small || where === "water" || where === "lake" ? 0 : 3.6, s = { name: model, k: scale, land, side, where, hw: w / 2 + (small ? 0.3 : 1), hd: (d + apron) / 2 + (small ? 0.2 : 0.7), apron, ...fr };
        s.reach = Math.hypot(s.hw, s.hd); let f = Math.abs(way.ford(z));
        if (where === "over" || where === "river") {
          if (!hill || !way.valley && (Math.abs(X) < 70 || way.bends(z) > 0) || f < 75) continue; const rs = way.valley ? -1 : X < 0 ? -1 : 1; s.x = way.riverX(z, rs); s.z = z; s.y = where === "over" ? way.low + 1.1 : way.low + 0.2; s.k = where === "over" ? (way.valley ? 2.15 : 1.5 * (scale > 1 ? 1.12 : 1)) : 1; s.yaw = where === "over" ? 0 : (r() - 0.5) * 0.3; s.co = Math.cos(s.yaw); s.si = Math.sin(s.yaw); s.hd = (where === "over" ? I.w * s.k : I.w) / 2; s.hw = (where === "over" ? I.d * s.k : I.d) / 2; s.turn = s.yaw; s.flat = false; s.reach = Math.hypot(s.hw, s.hd);
          if (all.some((q) => Math.abs(q.z - s.z) < 60 && clash(s, q, 2))) continue; add(s); break;
        }
        if (f < s.hw + 76) continue;                                   
        if (where === "lake") gap = 38; if (where === "water") gap = name === "rowboat" ? 22 + r() * 45 : 20;
        let o = way.rail + gap + s.hd, ok = false;
        for (let step = 0; step < 12 && !ok; step++, o += 1.5) { s.x = X + fr.co * o * side; s.z = z - fr.si * o * side; ok = corners(s, 0).concat([[s.x - fr.co * side * s.hd, s.z + fr.si * side * s.hd]]).every(([cx, cz]) => toRoad(cx, cz) > way.rail + (small ? 0.6 : 1.4)); }
        if (!ok || way.canalWithin(s.z, side, s.hw + 30) || way.valley && side < 0 && o + s.hd > 17.6 && !small || Math.abs(way.ford(s.z)) < s.hw + 72) continue;
        if (all.some((q) => { const dz = Math.abs(mod(q.z - s.z + way.around / 2, way.around) - way.around / 2); return dz < q.reach + s.reach + 3 && clash(s, q, small || q.small ? 0.35 : 1); })) continue;
        s.small = small; s.o = o; s.y = where === "lake" ? way.y(z) - 3.25 : where === "water" ? way.y(z) - (land === 4 ? 3.05 : 4.05) : way.y(hill && !way.valley ? z : s.z) - (where === "shore" ? 0.5 : 0.12);
        s.flat = where !== "water" && !small; s.turn = along ? fr.yaw + (r() < 0.5 ? Math.PI : 0) : small && name !== "milestone" ? r() * TAU : Math.atan2(-side * fr.co, side * fr.si); add(s); break;
      }
      mark = false;
    }
  }
  /** The level ground made for a building: from the land's height h to the height with it. */
  const level = (x, z, h, d) => {
    const list = buckets.get(Math.floor(mod(-z, way.around) / B)); if (!list) return h; const zz = z;
    for (const s of list) { if (!s.flat) continue; const dz = mod(zz - s.z + way.around / 2, way.around) - way.around / 2, dx = x - s.x, a = Math.abs(dx * s.si + dz * s.co) - s.hw, b = Math.abs(dx * s.co - dz * s.si) - s.hd; if (a > 14 || b > 14) continue; const out = Math.hypot(Math.max(0, a), Math.max(0, b)), t = (1 - smooth(5, 14, out)) * smooth(way.half + 3, way.half + 10, d); h += (s.y - h) * t; }
    return h;
  };
  // where people live and stand, one after another along the road: animals that people fear keep away from there
  const lived = all.filter((s) => s.name === "folk" || !s.small && !QUIET.has(s.where) && s.name !== "cairn").map((s) => [mod(-s.z, way.around), s.x]).sort((a, b) => a[0] - b[0]);
  /** How far it is from here to the nearest people or houses (m; 999 when there are none within 220 m). */
  const people = (x, z) => { let best = 999; if (!lived.length) return best; const at = mod(-z, way.around); let lo = 0, hi = lived.length; while (lo < hi) { const m = (lo + hi) >> 1; if (lived[m][0] < at) lo = m + 1; else hi = m; } for (const go of [1, -1]) for (let k = 0; k < lived.length; k++) { const s = lived[mod(lo + (go > 0 ? k : -1 - k), lived.length)], dz = Math.abs(mod(s[0] - at + way.around / 2, way.around) - way.around / 2); if (dz > 220 || dz > best) break; best = Math.min(best, Math.hypot(dz, x - s[1])); } return best; };
  const taken = (x, z, room = 1) => { const list = buckets.get(Math.floor(mod(-z, way.around) / B)); if (!list) return false; for (const s of list) { const dz = mod(z - s.z + way.around / 2, way.around) - way.around / 2, dx = x - s.x; if (Math.abs(dx * s.si + dz * s.co) < s.hw + room && Math.abs(dx * s.co - dz * s.si) < s.hd + room) return true; } return false; };
  return { all, level, taken, people, clash, corners, toRoad };
}
/* The bridges' towers were drawn astride a broader road: their legs step in beside this one (1), or the whole tower is drawn in by so much. */
const NARROW = { towerred: 1, towerteal: 1, toweryellow: 1, viapylon: 1, towerfoot: 1, gantry: 1, ...(HALF < 9 ? { pylon: 0.667, pier: 0.72 } : {}) };
export { FOLK, TALL };
const S1 = new THREE.Matrix4(), S2 = new THREE.Quaternion(), S3 = new THREE.Vector3(), S4 = new THREE.Vector3(), S5 = new THREE.Euler();
const dice = (seed) => { let s = (seed * 2654435761) >>> 0 || 1; return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return s / 4294967296; }; };
const LEAVES_ = new Set(["deodar", "deodarfar", "shadetree", "shadetreefar", "birch", "rhodobush", "banyan", "teabush"]), QUIET = new Set(["water", "lake", "over", "river"]);
const BLOOMS = ["primula", "geranium", "bluepoppy", "daisy", "anemone", "potentilla", "knotweed", "cobra", "balsam", "broadplant", "fernbush"], FISH = ["trout", "mahseer", "silverfish"];
/** Everything the two maps add to one piece of road. o: { group, detail, close, solid, z0, z1, ground, seed, P, rich, flow } */
export function* dress(L, way, lay, o) {
  const { group, detail, close, solid, z0, z1, ground, P } = o, r = dice(o.seed), lists = new Map(), people = [], put = (into, im, far) => { if (im) into.add(im); if (im && far) o.lod?.(im, im.geometry, far); return im; };
  const list = (name) => { if (!lists.has(name)) lists.set(name, []); return lists.get(name); };
  for (const s of lay.all) {
    const z = s.z + Math.ceil((z1 - s.z) / way.around) * way.around; if (!(z > z1 && z <= z0)) continue;
    const I = L.info[s.name], ax = s.side * s.co, az = -s.side * s.si, off = (s.apron || 0) / 2, folk = s.name === "folk";
    if (!folk) {
      const c = Math.cos(s.turn), n = Math.sin(s.turn), cx = (I.lo[0] + I.hi[0]) / 2 * s.k, cz = (I.lo[2] + I.hi[2]) / 2 * s.k, x = s.x + (s.small || QUIET.has(s.where) ? 0 : ax * off) - (cx * c + cz * n), zz = z + (s.small || QUIET.has(s.where) ? 0 : az * off) - (cz * c - cx * n);
      list(s.name).push([x, s.small ? ground(s.x, z) - 0.06 : s.y - 0.05, zz, s.turn, s.k]);
      if (!QUIET.has(s.where)) solid.push(s.small ? { x: s.x, z, r: s.name === "birch" ? 0.35 : 0.7 } : { x: s.x + ax * off, z: z + az * off, hw: Math.max(0.5, s.hd - off - 0.7), hd: Math.max(0.5, s.hw - 1), yaw: s.yaw });
    }
    if (QUIET.has(s.where) || s.small && !folk || s.name === "cairn") continue;
    const wide = s.hw - 0.9, n = folk ? 2 + Math.floor(r() * 2) : Math.min(5, 1 + Math.floor(wide / 1.7)), slot = 2 * wide / n, names = FOLK[s.land], front = folk ? 0 : s.hd - 1.5;
    for (let k = 0; k < n; k++) {
      if (!folk && r() < 0.15) continue; const a = -wide + slot * (k + 0.5), walk = slot > 3 && r() < 0.6 ? slot / 2 - 0.6 : 0, name = names[Math.floor(r() * names.length)];
      people.push({ name, x: s.x - ax * front + s.si * a, z: z - az * front + s.co * a, dx: s.si, dz: s.co, walk, at: (r() - 0.5) * walk, dir: r() < 0.5 ? -1 : 1, own: r(), phase: r() * 6, rest: r() * 4, pose: name === "picker" ? 2 : folk && r() < 0.7 || r() < 0.2 ? 1 : 0, turn: Math.atan2(-ax, -az) + (r() - 0.5) * (folk ? 0.7 : 1.8), k: 0.94 + r() * 0.12 });
    }
  }
  // the forests: whole trees near the road, simpler ones up the far slopes
  {
    const mid = (z0 + z1) / 2, mix = o.forest || {}, firs = (mix.conifer || 0) + (mix.youngtree || 0), share = firs / Math.max(1e-6, firs + (mix.broadleaf || 0) + (mix.bigtree || 0) + (mix.palm || 0) * 0.5), W = (z) => Math.hypot(1, (way.x(z - 1) - way.x(z + 1)) / 2);
    const near = Math.round(P(mid, "trees") * (0.35 + 0.25 * share)), far = Math.round(P(mid, "mtnTrees") * (o.rich ? 2.2 : 0.9));
    for (let k = 0; k < near + far; k++) {
      if (k % 30 === 29) yield;
      const by = k < near, z = z0 - r() * (z0 - z1), side = r() < 0.5 ? -1 : 1, own = r(), d = by ? (own < share ? way.rail + 5 + Math.pow(r(), 1.3) * 64 : 46 + r() * 34) : 72 + r() * 330, x = way.x(z) + side * W(z) * d, size = 0.62 + r() * 0.75, thick = o.wood(x / 60, z / 60); if (Math.abs(x) > 432 || !by && thick < 0.34 + own * 0.35) continue;
      const h = ground(x, z), rel = h - way.y(z), slope = Math.hypot(ground(x + 3, z) - h, ground(x, z + 3) - h) / 3; if (slope > 1.5 || rel > 150 + own * 60 || way.inRiver(x, z) || o.hill(x, z) || by && (o.across(x, z) < way.rail + 3.6 * size + 0.8 || lay.taken(x, z, 3.4 * size)) || way.hilly(z) < 0.95 && rel < -1.5) continue;
      const g = 0.62 + r() * 0.5, warm = r() * 0.25, fir = own < share, luck = r(), more = (fir ? o.green?.firs : o.green?.leafy)?.filter((k) => L.g[k[0]] && k[1] > 0 && (by && d < 50 || L.g[k[0] + "far"])) || [], fresh = more.length && luck > (o.rich ? 0.12 : fir ? 0.3 : 0.2) ? pick(more, r()) : !fir && L.g.greenmaple ? (r() < 0.5 ? "greenmaple" : "oak") : null, name = fresh || (fir ? "deodar" : "shadetree"), k_ = fresh ? size * (fir ? 1.25 : 1.05) : size;
      if (fresh && by) { const I = L.info[fresh]; if (o.across(x, z) < way.rail + 0.8 + Math.max(I.hi[0], -I.lo[0], I.hi[2], -I.lo[2]) * k_) continue; LEAVES_.add(fresh); } if (fresh) LEAVES_.add(fresh + "far");
      const t_ = fresh ? 0.8 + g * 0.3 : 0; list(name + (by && d < 50 ? "" : "far")).push([x, h - 0.25, z, r() * TAU, k_ * (by ? 1 : 1.12), fresh ? [t_ * (1 + warm * 0.3), t_, t_ * (1 - warm * 0.2)] : [g * (1 + warm), g * (1.02 + warm * 0.6), g]]);
      if (by && d < 46) solid.push({ x, z, r: 0.4 });
    }
  }
  for (const [name, spots] of lists) { yield; put(["bike", "milestone", "cairn"].includes(name) ? detail : group, L.many(name, spots, LEAVES_.has(name) ? "leaf" : ""), L.g[name + "far"]); }
  // people: those who walk go to and fro in front of their own house, never onto the road
  const crowd = [];
  for (const name of new Set(people.map((p) => p.name))) {
    yield;
    const mine = people.filter((p) => p.name === name), im = L.many(name, mine.map((p) => { p.y = ground(p.x, p.z); return [p.x, p.y, p.z, p.turn, p.k]; }), "people", true, TALL[name] || 1), base = im.geometry, g = new THREE.BufferGeometry(); for (const a in base.attributes) g.setAttribute(a, base.attributes[a]); g.setIndex(base.index); g.boundingSphere = base.boundingSphere;
    const act = new THREE.InstancedBufferAttribute(new Float32Array(mine.length * 4), 4); act.setUsage(THREE.DynamicDrawUsage); g.setAttribute("act", act); im.geometry = g; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.boundingSphere.radius += 6; mine.forEach((p, i) => act.setXYZW(i, 0, 0, p.pose, p.own));
    im.userData.loose = () => { g.attributes = { act }; g.index = null; g.dispose(); }; detail.add(im); crowd.push({ im, act, mine });
  }
  group.userData.folk = crowd;
  // the river, and the fish in it
  const shoals = [], hilly = (z) => way.valley || way.hilly(z) > 0.95, any = [z0, (z0 + z1) / 2, z1].some(hilly);
  if (any) for (const side of way.valley ? [-1] : [-1, 1]) {
    yield;
    const m = put(group, new THREE.Mesh(riverPiece(way, z0, z1, side, ground), o.water.flow)); m.receiveShadow = true; m.renderOrder = 6;
    if (Math.abs(way.x((z0 + z1) / 2) - way.riverX((z0 + z1) / 2, side)) > 235) continue;
    for (const [n, name] of FISH.entries()) {
      const mine = Array.from({ length: way.valley ? 9 : 5 }, () => ({ z: z0 - r() * (z0 - z1), a: (r() * 2 - 1) * (way.RIVER - 5), v: (r() < 0.75 ? -1 : 1) * (0.8 + r() * 1.6), own: r() * 20, k: (way.valley ? 3 : 2) + r() * 1.4, leap: 5 + r() * 9 })), im = L.many(name, mine.map((f) => [way.riverX(f.z, side), way.low, f.z, 0, f.k]), "fish", false); im.boundingSphere.radius += 25; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.renderOrder = 7; detail.add(im); shoals.push({ im, mine, side, z0, z1, n });
    }
    for (const [name, B] of Object.entries(RIVER_BEASTS)) {      // and dolphins, big enough to be seen from the road
      const mine = Array.from({ length: way.valley ? 2 : 1 }, () => ({ z: z0 - r() * (z0 - z1), a: (r() * 2 - 1) * (way.RIVER - 8), v: (r() < 0.6 ? -1 : 1) * B.v * 0.6, own: r() * 20, k: B.size * (way.valley ? 1 : 0.85) })), im = L.many(name, mine.map((f) => [way.riverX(f.z, side), way.low, f.z, 0, f.k]), "sea", false); if (!im) continue; im.boundingSphere.radius += 40; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.renderOrder = 7; detail.add(im); shoals.push({ im, mine, side, z0, z1, B });
    }
    // boulders and gravel along its banks
    for (let k = 0; k < 34; k++) { const z = z0 - r() * (z0 - z1); if (!hilly(z)) continue; const x = way.riverX(z, side) + (r() < 0.5 ? -1 : 1) * (way.RIVER - 2.5 + r() * 7), big = 0.6 + r() * r() * 3.4; if (way.lake(x, z) < 6) continue; list("rock" + Math.floor(r() * 3)).push([x, Math.max(ground(x, z), way.low - 0.8) + 0.05 * big, z, r() * TAU, big, tone(r)]); }
  }
  group.userData.shoals = shoals;
  // the bare slope between the hairpins is strewn with broken rock
  if (!way.valley) for (let k = 0; k < 300; k++) { const z = z0 - r() * (z0 - z1), x = (r() * 2 - 1) * 150, big = 0.4 + 2.8 * Math.pow(r(), 4); if (way.bends(z) < 0.5 || Math.abs(o.across(x, z)) < way.rail + 1 + big || lay.taken(x, z, big + 0.5)) continue; list("rock" + Math.floor(r() * 3)).push([x, ground(x, z) + 0.02 * big, z, r() * TAU, big, tone(r).map((c, i) => c * o.tint[i])]); if (big > 1.1) solid.push({ x, z, r: big * 0.7 }); }
  // where a waterfall comes down over the road
  for (const f0 of way.fords) {
    const zf = f0 + Math.ceil((z1 - f0) / way.around) * way.around; if (!(zf > z1 && zf <= z0)) continue;
    yield; const F = way.fallAt(zf, o.tint, P(zf, "snow")), level = way.level(zf);
    put(group, yield* buildFall(F, o.water, o.rock)); group.userData.wonders?.push({ type: "crossing", x: way.x(zf) + 26, y: level + 14, z: zf, r: 50 });
    yield; group.add(yield* edgeWall(way, zf, level, o.rock, o.tint));
    yield; const W = crossingPiece(way, zf, ground, F); for (const g of W.flows) { const m = put(group, new THREE.Mesh(g, o.water.flow)); m.receiveShadow = true; m.renderOrder = 6; }
    W.falls.forEach((g, n) => { put(group, new THREE.Mesh(g, o.water.fall)).renderOrder = 7 + n; }); put(group, sprayOf(W.list, o.water.spray));
    yield; for (let k = 0; k < 420; k++) {                              // boulders in the pool at its foot, along both its edges, and all the way down to the river
      const s = (r() * 2 - 1) * 60, big = 0.5 + r() * r() * 2.9; let x, z;
      if (r() < 0.42) { [x, z] = way.at(zf, s, mix(planned(way.rail + 1.4 + big * 0.7), footOf(F, s) + 1, Math.pow(r(), 0.6))); }
      else { const [xe, ze] = way.at(zf, s, -planned(way.rail + 3.2 + big * 0.7)), end = way.riverX(ze, -1) + way.RIVER; x = mix(xe - 2, end, Math.pow(r(), 1.3)); z = ze; }
      if (Math.abs(o.across(x, z)) < way.rail + 1 + big * 0.6) continue; list("rock" + Math.floor(r() * 3)).push([x, ground(x, z) + 0.28 * big, z, r() * TAU, big, tone(r)]);
    }
  }
  // the bridges, the water under them, and what lives and sails there
  for (const b of way.spans) for (const turn of [0, 1]) {
    const zb = b.z + (Math.ceil((z1 - b.hb - 40 - b.z) / way.around) + turn) * way.around; if (zb - b.hb - 40 > z0 || zb + b.hb + 40 < z1) continue;
    yield; buildBridge(L, way, b, zb, z0, z1, group); yield; const g = spanWater(way, b, zb, z0, z1, ground); if (g) { const m = put(group, new THREE.Mesh(g, o.water.flow)); m.renderOrder = 6; }
    yield; if (zb > z1 && zb <= z0) group.userData.sea = seaLife(L, way, b, zb, group, o.water, r);
  }
  yield;
  // the canals beside the road, and the small fish in them
  for (const c of way.canals) for (const q of [0, 1]) {
    const turn = (Math.floor(-z0 / way.around) + q) * way.around - 0, a = c.a - turn, b = c.b - turn; if (a <= z1 || b >= z0) continue; yield;
    const made = buildCanal(L, way, c, a, b, z0, z1, o.water.flow, r, FISH); if (!made) continue; group.add(made.walls, made.water, ...made.stones); for (const s of made.shoals) { detail.add(s.im); (group.userData.small ||= []).push(s); }
  }
  // no road before and after it: a bed of loose stones
  if (way.rough(z0) > 0 || way.rough(z1) > 0 || way.rough((z0 + z1) / 2) > 0) layStones(detail, way.stops(z0, z1, 8), way.rough, (z, a) => { const t = -(way.x(z - 1) - way.x(z + 1)) / 2, c = 1 / Math.hypot(1, t); return [way.x(z) + c * a, z - c * t * a]; }, way.y, o.wet);
  const own = (list) => list.flatMap(([a, b]) => { const turn = Math.floor((-z0) / way.around) * way.around, all = []; for (const q of [0, way.around, -way.around]) { const from = Math.min(z0, a - turn - q), to = Math.max(z1, b - turn - q); if (from - to > 1) all.push([from, to, a - turn - q, b - turn - q]); } return all; });
  for (const s of own(way.cuts)) group.add(yield* snowWalls(way, s, ground, o.wood)); if (!way.valley && [z0, (z0 + z1) / 2, z1].some((z) => way.white(z) > 0)) group.add(yield* snowWalls(way, [z0, z1, z0 + 1e5, z1 - 1e5], ground, o.wood, way.bank)); for (const s of own(way.overhangs)) group.add(yield* overhang(way, s, ground, o.wood, o.rock, o.tint));
  for (let k = 0; k < 3; k++) if (lists.has("rock" + k)) { yield; const im = put(group, L.many("stone" + (k + 1), lists.get("rock" + k))); if (im) im.renderOrder = 4; }
  // tea in rows round the slopes, and the flowers of the valley
  const mid = (z0 + z1) / 2, tea = P(mid, "tea"), free = (x, z, room) => !lay.taken(x, z, room) && !way.inRiver(x, z) && !o.hill(x, z), W = (z) => Math.hypot(1, (way.x(z - 1) - way.x(z + 1)) / 2);
  if (tea > 0.05 && L.g.tea) {
    const near = [], far = [], tones = ["#86b53a", "#93c244", "#79a834", "#9fcb50"];
    for (let row = 0; row < 22; row++) for (let z = z0 - 0.8; z > z1; z -= 1.75) for (const side of [-1, 1]) {
      if (side < 0 && Math.round((z0 - z) / 1.75) % 40 === 0) yield;
      const d = way.rail + 5.2 + row * 2.6, zz = z + (row % 2) * 0.8, x = way.x(zz) + side * W(zz) * d; if (r() > tea * 0.97 || (Math.floor((zz + row * 7) / 34) % 5 === 0 && r() < 0.8)) continue; const h = ground(x, zz); if (h < way.y(zz) - 24 || Math.abs(ground(x + 2, zz) - h) > 1.7 ||  !free(x, zz, 1.3)) continue;
      (row < 1 && r() < 0.3 ? near : far).push([x, h - 0.12, zz, r() * TAU, 0.8 + r() * 0.22, tones[Math.floor(r() * 4)]]);
    }
    put(detail, L.many("teabush", near, "leaf")); const t = put(detail, L.many("tea", far, "leaf", false));
  }
  if (way.valley) {
    const KINDS_ = [...BLOOMS, ...(o.beds || []).filter((k) => L.g[k])], n = o.rich ? 700 : 260, by = KINDS_.map(() => []);
    for (let k = 0; k < n * 3; k++) { if (by.reduce((a, b) => a + b.length, 0) >= n) break; const z = z0 - r() * (z0 - z1), side = r() < 0.55 ? -1 : 1, d = way.rail + 1 + Math.pow(r(), 1.25) * (side < 0 ? 34 : 30), kind = Math.floor(r() * KINDS_.length);
      if (k % 40 === 39) yield;
      for (let c = 0; c < 5; c++) { const zz = z + (r() - 0.5) * 5, x = way.x(zz) + side * d + (r() - 0.5) * 4; if (Math.abs(x) < way.rail + 0.9 || zz > z0 || zz < z1 || !free(x, zz, 0.3)) continue; by[kind].push([x, ground(x, zz) - 0.03, zz, r() * TAU, 1.25 + r() * 1.0]); } }
    KINDS_.forEach((name, k) => { const im = put(close, L.many(name, by[k], "leaf", false)); if (im) im.name = name; });
  }
}
const tone = (r) => { const g = 0.62 + r() * 0.5; return [0.56 * g, 0.53 * g, 0.48 * g]; };
/** One moment of the people's and the fishes' lives, for the pieces of road near the car. */
export function live(way, group, dt, t, z, x = 0, splash = null) {
  showStones(group, x, z);
  for (const { im, act, mine } of group.userData.folk || []) {
    let moved = false;
    mine.forEach((p, i) => {
      if (!p.walk) return; let go = 0;
      if ((p.rest -= dt) < 0) { p.at += p.dir * 1.15 * dt; go = 1; if (Math.abs(p.at) > p.walk) { p.at = Math.sign(p.at) * p.walk; p.dir = -p.dir; p.rest = 1 + p.own * 5; } }
      p.go = (p.go || 0) + (go - (p.go || 0)) * Math.min(1, dt * 5); p.phase += dt * 1.15 / 1.35 * TAU * p.go; const want = go || p.rest < 0.6 ? Math.atan2(p.dx * p.dir, p.dz * p.dir) : p.turn; p.yaw = (p.yaw ?? p.turn) + Math.atan2(Math.sin(want - (p.yaw ?? p.turn)), Math.cos(want - (p.yaw ?? p.turn))) * Math.min(1, dt * 4);
      im.setMatrixAt(i, S1.compose(S3.set(p.x + p.dx * p.at, p.y, p.z + p.dz * p.at), S2.setFromEuler(S5.set(0, p.yaw, 0)), S4.setScalar(p.k))); act.setXYZW(i, p.phase, p.go, p.go > 0.4 ? 0 : p.pose, p.own); moved = true;
    });
    if (moved) { im.instanceMatrix.needsUpdate = true; act.needsUpdate = true; }
  }
  for (const s of group.userData.small || []) swim(way, s, dt, t, z, splash);
  for (const s of group.userData.shoals || []) if (s.B) {
    s.mine.forEach((f, i) => {
      f.z += f.v * dt; if (f.z > s.z0) f.z -= s.z0 - s.z1; if (f.z < s.z1) f.z += s.z0 - s.z1; const l = leapOf(s.B, (t + f.own) % s.B.rest), x = way.riverX(f.z, s.side) + f.a, out = l.air > 0 && l.y > -0.4 ? 1 : 0; im4(s.im, i, x, way.low + 0.35 + l.y, f.z, -l.up, f.v > 0 ? 0 : Math.PI, f.k);
      if (out !== (f.was || 0)) { f.was = out; splash?.(x, way.low + 0.35, f.z, 4, 0); }
    }); s.im.instanceMatrix.needsUpdate = true;
  } else {
    s.mine.forEach((f, i) => {
      f.z += f.v * dt; if (f.z > s.z0) f.z -= s.z0 - s.z1; if (f.z < s.z1) f.z += s.z0 - s.z1; const q = (t + f.own) % f.leap, up = q < 1.1 ? Math.sin(q / 1.1 * Math.PI) : 0, x = way.riverX(f.z, s.side) + f.a + Math.sin(t * 0.4 + f.own) * 1.2;
      im4(s.im, i, x, way.low + 0.3 + up * 1.7, f.z, up ? -Math.cos(q / 1.1 * Math.PI) * 0.8 : 0, f.v > 0 ? 0 : Math.PI, f.k);
    });
    s.im.instanceMatrix.needsUpdate = true;
  }
}
const im4 = (im, i, x, y, z, tip, yaw, k) => im.setMatrixAt(i, S1.compose(S3.set(x, y, z), S2.setFromEuler(S5.set(tip, yaw, 0, "YXZ")), S4.setScalar(k)));
