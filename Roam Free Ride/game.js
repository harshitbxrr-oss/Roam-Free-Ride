// Roam Free Ride — an original endless dusk driving game.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { SimplifyModifier } from "three/addons/modifiers/SimplifyModifier.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DecalGeometry } from "three/addons/geometries/DecalGeometry.js";
import { drawBadge, badgeURL } from "./badges.js";
import { CRAFTED, isCrafted, craftedFile, craftedPlate } from "./crafted.js";

/* Reliable loading: the world asks for hundreds of files. Over a real connection a flood like that can get some of them
   reset, which would leave the loading screen stuck. So files are requested a few at a time, and any that fail are retried. */
{
  const realFetch = window.fetch.bind(window), MAX = 8;
  let busy = 0; const waiting = [];
  const turn = () => new Promise((go) => { if (busy < MAX) { busy++; go(); } else waiting.push(go); });
  const done = () => { const next = waiting.shift(); if (next) next(); else busy--; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    if (!url || /^(blob|data):/.test(url) || new URL(url, location.href).origin !== location.origin) return realFetch(input, init);
    let last;
    const get = !(init?.method || input.method || "GET").match(/^(HEAD|POST|PUT|DELETE)$/i);
    for (let i = 0; i < 7; i++) {
      await turn();
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 90000);   // a download that stalls is dropped and tried again
      try {
        const res = await realFetch(input, { ...init, signal: init?.signal || stop.signal });
        if (res.status >= 500 || res.status === 429) last = res;
        else if (!get || !res.ok) return res;
        else {                                        // read the whole file inside the retry, so a connection cut half way is retried too
          const body = await res.arrayBuffer();
          const headers = new Headers(res.headers); headers.delete("content-encoding"); headers.delete("content-length");
          return new Response(body, { status: res.status, statusText: res.statusText, headers });
        }
      } catch (e) { last = e; if (init?.signal?.aborted) throw e; }
      finally { clearTimeout(timer); done(); }
      await wait(400 * (i + 1));
    }
    if (last instanceof Error) throw last;
    return last;
  };
  const load = THREE.ImageLoader.prototype.load;      // pictures (the road, ground and wall textures) get the same second chances
  THREE.ImageLoader.prototype.load = function (url, onLoad, onProgress, onError, tries = 0) {
    return load.call(this, url, onLoad, onProgress, (e) => {
      if (tries < 6) setTimeout(() => this.load(url, onLoad, onProgress, onError, tries + 1), 400 * (tries + 1));
      else onError?.(e);
    });
  };
}
import { fitWheel, moveWheel } from "./steering.js";
import { makeBeams, setBeams, streetPools, carGlow, setGlow } from "./lights.js";
import { createJourney } from "./journey.js";
import { cutDoors, joinToLid, rigOpenings, moveOpenings, hangMirrors, rigLamps, setLamps, lampSpot, mirrorPatches, screenPanels, rigWipers, moveWipers } from "./parts.js";
let journey = null;                       // Roam Journey (the goal-giving mode); null until the drive starts

/* =====================================================================
   World shape
   ===================================================================== */
const ROAD_W = 22.8;             // road width (m): three 3.6 m lanes each way plus edge strips
const LANE = 2;                  // inner lane's centre, from the road centre (m)
const LANE_W = 3.6;              // each further lane is this much farther out
const RAIL = ROAD_W / 2 + 0.55;  // the iron barriers, both sides (m from the road centre)
const CHUNK = 200;               // length of one world chunk (m)
const AHEAD = 6, BEHIND = 1;     // chunks kept around the car
const BIOME_LEN = 1500;          // length of each scenery zone (m)
const BIOME_OFFSET = 400;        // start inside the first zone, not on a blend
/* Ten landscapes. Each is a set of numbers: the land's shape, water, colours, how much of each kind of scenery, the mist.
   Where two meet, every number blends over 400 m, so one landscape grows into the next.
   hill: height of the hills · lakeL / seaL / seaR: water on the left / right · canyon: rock walls both sides
   sandy: ground turns to sand · snow: ground under snow · grassN: share of verge grass · grassHSL: its colour
   tint: ground colour · treeTint / rockTint / leafTint: colours of trees, rocks, bushes and broadleaf trees
   trees: far forest trees per 200 m · the rest: photo-scanned scenery per 200 m · fog: mist (1 = normal) */
const BIOME_DEFAULT = { hill: 1, lakeL: 0, seaL: 0, seaR: 0, canyon: 0, sandy: 0, snow: 0, village: 0, grassN: 1,
  grassHSL: [0.15, 0.35, 0.45], tint: [1, 1, 1], treeTint: [1, 1, 1], rockTint: [1, 1, 1], leafTint: [1, 1, 1], shoulder: [1, 1, 1],
  trees: 150, rock: 26, boulder: 4, log: 0, bush: 20, fern: 20, sapling: 2, conifer: 1, youngtree: 1, broadleaf: 1, coastrock: 0, cliff: 0, canyonCliff: 0, fog: 1,
  flowers: 600, waterfall: 0, peaks: 0, farms: 0, fountain: 0,
  mtnTrees: 0, deserttree: 0, bigtree: 0, palm: 0, stump: 0, wildflower: 0, shrub2: 0, moss: 0, succulent: 0, rockface: 0, foxes: 0, light: [1, 1, 1], exposure: 1, water: [1, 1, 1] };
// Flower colours for each landscape (picked at random per flower)
const FLOWERS = {
  meadow: ["#f5f1e6", "#f2d14b", "#e8743b", "#d94f70", "#8e6bd8", "#5aa0e0"], white: ["#f4f2ea", "#e8e4f0", "#f2d14b"],
  garden: ["#e8394d", "#f28fb1", "#ffd23f", "#f4f1ea", "#9b59d0", "#ff8a3d", "#4f86e8"], coast: ["#ffd23f", "#f6f1e3", "#f39ac0"],
  desert: ["#ff7b39", "#ffc93c", "#e8394d"], heather: ["#b05cc8", "#d08ad8", "#8e4fae", "#f1e6f0"], gold: ["#ffcf3c", "#f2a93b", "#fff1b8"],
  autumn: ["#e8743b", "#c94434", "#f2b13b"], tropic: ["#ff5ea8", "#ff8a3d", "#ffd23f", "#f4f1ea"] };
const BIOMES = [
  { name: "Pine Forest", tag: "INTO THE TREES", mtnTrees: 1100, forest: { conifer: 4, youngtree: 2, broadleaf: 1 }, stump: 2, shrub2: 10, moss: 8, wildflower: 4, foxes: 1, light: [0.92, 1.0, 0.9], exposure: 0.95, water: [0.9, 1.15, 1.0], flowers: 500, flowerSet: "white", waterfall: 0.55, trees: 300, log: 2, fern: 65, sapling: 6, conifer: 3, youngtree: 3 },
  { name: "Lakeside", tag: "STILL WATER", mtnTrees: 700, forest: { conifer: 3, broadleaf: 2, bigtree: 1, youngtree: 1 }, bigtree: 2, wildflower: 14, shrub2: 8, moss: 4, foxes: 1, light: [1.0, 1.0, 1.02], water: [1.0, 1.25, 1.35], flowers: 1600, flowerSet: "meadow", waterfall: 0.45, farms: 2, lakeL: 1, fern: 45, sapling: 4, conifer: 2, youngtree: 2, broadleaf: 3 },
  { name: "Hill Village", tag: "SLOW DOWN", mtnTrees: 400, forest: { broadleaf: 3, conifer: 2, bigtree: 1 }, wildflower: 16, shrub2: 6, bigtree: 1, light: [1.08, 0.98, 0.88], flowers: 2200, flowerSet: "garden", fountain: 1, village: 1, trees: 50, bush: 10, broadleaf: 3 },
  { name: "Coast Road", tag: "SEA AIR", mtnTrees: 350, forest: { conifer: 2, broadleaf: 2, palm: 1 }, palm: 1, wildflower: 6, succulent: 8, rockface: 1, light: [1.0, 1.0, 1.06], exposure: 1.05, water: [1.0, 1.5, 1.55], flowers: 900, flowerSet: "coast", seaR: 1, rock: 46, boulder: 10, broadleaf: 2, coastrock: 4, cliff: 2 },
  { name: "Desert Canyon", tag: "HEAT AND STONE", mtnTrees: 40, forest: { deserttree: 1 }, deserttree: 5, succulent: 6, rockface: 3, wildflower: 2, light: [1.3, 0.98, 0.68], exposure: 1.12, water: [1.3, 1.7, 1.4], flowers: 160, flowerSet: "desert", hill: 0.5, canyon: 1, sandy: 0.9, grassN: 0, tint: [1.12, 0.92, 0.72],
    rockTint: [1.3, 0.82, 0.58], leafTint: [0.9, 0.75, 0.5], shoulder: [1.2, 1.0, 0.78], trees: 0, rock: 40, boulder: 14, bush: 8,
    fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 0, canyonCliff: 0, fog: 0.75 },
  { name: "Snowy Pass", tag: "COLD AIR", mtnTrees: 900, forest: { conifer: 4, youngtree: 1 }, stump: 1, rockface: 2, foxes: 1, light: [0.82, 0.95, 1.25], exposure: 1.1, water: [1.3, 1.7, 1.9], flowers: 0, waterfall: 0.6, peaks: 2, hill: 1.7, snow: 1, grassN: 0, tint: [1.05, 1.07, 1.12], treeTint: [1.05, 1.12, 1.25],
    rockTint: [1.05, 1.08, 1.15], shoulder: [1.35, 1.38, 1.45], trees: 230, bush: 0, fern: 0, sapling: 3, conifer: 3, youngtree: 1,
    broadleaf: 0, fog: 1.5 },
  { name: "Autumn Woods", tag: "GOLD AND RUST", mtnTrees: 1000, forest: { broadleaf: 3, bigtree: 2, conifer: 2, youngtree: 1 }, bigtree: 2, stump: 3, shrub2: 12, wildflower: 4, foxes: 1, light: [1.28, 0.9, 0.6], exposure: 1.02, flowers: 500, flowerSet: "autumn", waterfall: 0.5, farms: 2, grassHSL: [0.08, 0.55, 0.4], tint: [1.18, 0.92, 0.62], treeTint: [1.55, 0.72, 0.32],
    leafTint: [1.6, 0.62, 0.25], trees: 280, log: 3, fern: 40, sapling: 3, conifer: 1, youngtree: 2, broadleaf: 4 },
  { name: "Highland Moor", tag: "WIDE AND WILD", mtnTrees: 120, forest: { conifer: 2, youngtree: 1 }, shrub2: 14, wildflower: 10, stump: 1, rockface: 2, foxes: 1, light: [0.84, 0.88, 0.98], exposure: 0.9, water: [0.8, 0.9, 1.0], flowers: 2000, flowerSet: "heather", hill: 1.45, grassN: 0.8, grassHSL: [0.12, 0.25, 0.42], tint: [1.0, 0.9, 0.82],
    leafTint: [0.95, 0.7, 0.9], trees: 12, rock: 45, boulder: 16, bush: 28, fern: 10, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 0, fog: 2.1 },
  { name: "Savanna", tag: "GOLDEN PLAINS", mtnTrees: 150, forest: { bigtree: 3, deserttree: 1, broadleaf: 1 }, bigtree: 4, deserttree: 3, wildflower: 10, shrub2: 6, foxes: 1, light: [1.32, 1.0, 0.58], exposure: 1.08, flowers: 900, flowerSet: "gold", hill: 0.35, grassN: 1.3, grassHSL: [0.11, 0.55, 0.55], tint: [1.15, 1.0, 0.7],
    leafTint: [1.0, 0.9, 0.6], trees: 25, rock: 12, boulder: 5, bush: 14, fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 5, fog: 0.8 },
  { name: "Island Causeway", tag: "WATER ALL ROUND", mtnTrees: 60, forest: { palm: 3, broadleaf: 1 }, palm: 5, succulent: 8, wildflower: 6, light: [1.0, 1.05, 1.1], exposure: 1.06, water: [1.3, 2.3, 2.0], flowers: 700, flowerSet: "tropic", hill: 0.4, seaL: 1, seaR: 1, sandy: 0.5, grassN: 0.5, tint: [1.08, 1.04, 0.9],
    trees: 30, rock: 30, boulder: 8, bush: 10, fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 4, coastrock: 6, fog: 0.9 },
];
// The route: every landscape one after another, or one landscape forever.
let ROUTE = BIOMES.map((_, i) => i);

const roadX = (z) => 70 * Math.sin(z * 0.0035) + 28 * Math.sin(z * 0.0091 + 1.3) + 9 * Math.sin(z * 0.023 + 0.4);
const roadY = (z) => 8 * Math.sin(z * 0.0021) + 3 * Math.sin(z * 0.0067 + 2);
const roadYaw = (z) => Math.atan2(-(roadX(z - 1) - roadX(z + 1)) / 2, 1);
/** How much farther along x a spot must be to stand a given distance from the road, where the road runs at an angle. */
const wide = (z) => Math.hypot(1, 0.245 * Math.cos(z * 0.0035) + 0.2548 * Math.cos(z * 0.0091 + 1.3) + 0.207 * Math.cos(z * 0.023 + 0.4));
/** True distance from the road's middle line (right is positive), measured square to the road. */
function across(x, z) {
  let zz = z;
  for (let k = 0; k < 2; k++) { const s = (roadX(zz - 1) - roadX(zz + 1)) / -2; zz += ((x - roadX(zz)) * s + (z - zz)) / (1 + s * s); }
  const yaw = roadYaw(zz);
  return (x - roadX(zz)) * Math.cos(yaw) - (z - zz) * Math.sin(yaw);
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mod = (n, m) => ((n % m) + m) % m;

function biomeIndex(z) { return ROUTE[mod(Math.floor((-z + BIOME_OFFSET) / BIOME_LEN), ROUTE.length)]; }
/** Which landscapes are present at z, and how much: [[landscape, share], …], blended over 200 m each side of a border. */
function biomeMix(z) {
  const d = -z + BIOME_OFFSET, idx = Math.floor(d / BIOME_LEN), local = d - idx * BIOME_LEN, n = ROUTE.length, fade = 200;
  const cur = ROUTE[mod(idx, n)];
  if (local < fade) { const t = 0.5 + 0.5 * (local / fade); return [[cur, t], [ROUTE[mod(idx - 1, n)], 1 - t]]; }
  if (local > BIOME_LEN - fade) { const t = 0.5 + 0.5 * ((BIOME_LEN - local) / fade); return [[cur, t], [ROUTE[mod(idx + 1, n)], 1 - t]]; }
  return [[cur, 1]];
}
function biomeWeight(z, b) { let w = 0; for (const [id, k] of biomeMix(z)) if (id === b) w += k; return w; }
/** A landscape setting at z, blended across borders. */
function P(z, key) { let v = 0; for (const [id, k] of biomeMix(z)) v += k * (BIOMES[id][key] ?? BIOME_DEFAULT[key]); return v; }
function P3(z, key) { const v = [0, 0, 0]; for (const [id, k] of biomeMix(z)) { const c = BIOMES[id][key] ?? BIOME_DEFAULT[key]; for (let i = 0; i < 3; i++) v[i] += k * c[i]; } return v; }
function maxP(z0, z1, key) { let m = 0; for (let z = z0; z >= z1; z -= 25) m = Math.max(m, P(z, key)); return m; }

/* Ridged noise: sharp crests and deep gullies, the shape of real eroded rock mountains. */
function vnoise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), xf = x - xi, zf = z - zi;
  const h = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
  const u = xf * xf * (3 - 2 * xf), v = zf * zf * (3 - 2 * zf);
  return (h(xi, zi) * (1 - u) + h(xi + 1, zi) * u) * (1 - v) + (h(xi, zi + 1) * (1 - u) + h(xi + 1, zi + 1) * u) * v;
}
function ridged(x, z, oct = 5) {
  let sum = 0, amp = 0.5, f = 1, w = 1;
  for (let i = 0; i < oct; i++) {
    let n = 1 - Math.abs(vnoise(x * f + i * 17.3, z * f - i * 9.1) * 2 - 1);
    n *= n; n *= w; w = Math.min(1, n * 1.8);
    sum += n * amp; f *= 2.03; amp *= 0.5;
  }
  return sum;
}
const hills = (x, z) => 9 + 12 * Math.sin(x * 0.012 + z * 0.004) * Math.cos(z * 0.009 - x * 0.003) + 6 * Math.sin(x * 0.037 + 1.7) * Math.sin(z * 0.029);
function ground(x, z) {
  const side = x - roadX(z), d = Math.abs(side) / wide(z), base = roadY(z);
  const t = smooth(ROAD_W / 2 + 2, 52, d);
  const far = Math.max(0, d - 110) * 0.45;
  let h = base - 0.2 + t * (hills(x, z) * P(z, "hill") + far);
  if (d > 70) h += smooth(70, 280, d) * ridged(x / 230, z / 230, 4) * 95 * P(z, "hill") * (1 - 0.7 * P(z, "village"));   // mountains behind the hills
  const canyon = P(z, "canyon");
  if (canyon > 0) h += canyon * smooth(22, 59, d) * (34 + 14 * Math.sin(x * 0.05 + z * 0.021));   // red rock walls rise both sides
  const lake = P(z, "lakeL"), sea = P(z, "seaR"), seaL = P(z, "seaL");
  if (side < 0 && lake > 0) { const k = lake * smooth(ROAD_W / 2 + 3, 47, d); h += (base - 9 - h) * k; }
  if (side > 0 && sea > 0) { const k = sea * smooth(ROAD_W / 2 + 3, 33, d); h += (base - 16 - h) * k; }
  if (side < 0 && seaL > 0) { const k = seaL * smooth(ROAD_W / 2 + 3, 33, d); h += (base - 16 - h) * k; }
  return h;
}
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* =====================================================================
   Cars. Passenger cars: "Realistic Cars" by vinish.dev (CC BY 4.0, models/cars-real): real sizes in metres,
   separate wheels, full interiors. Vans, trucks and the bus: mint.gg (CC0, models/cars), each scaled to 1.9 m
   in its file, so they get their real length here. Traffic uses lighter copies (models/cars-real/lite).
   ===================================================================== */
const MODEL_DIR = "models/";
// Real-world cars (models/cars-brand): personal use only, the makes are trademarks.
const CAR_FILES = { ferrari: "cars-brand/ferrari-458.glb",
  mamba: "cars-premium/mid-engine-supercar.glb", apex: "cars-premium/concept-car.glb", valkyrie: "cars-premium/electric-luxury-fastback.glb",
  phoenix: "cars-premium/v12-grand-tourer.glb", titan: "cars-premium/flagship-luxury-saloon.glb" };
const PREMIUM_CARS = new Set(["mamba", "valkyrie", "phoenix", "titan"]);   // these files also hold lighter copies and collision shapes the game doesn't use
const REAL_CARS = new Set(["mamba", "apex", "valkyrie", "phoenix", "titan", "ferrari", "executive-sedan", "sport-sedan", "luxury-limousine", "boxy-off-roader", "luxury-suv", "rear-engine-sports-coupe",
  "grand-tourer", "muscle-coupe", "hot-hatchback", "retro-city-car", "electric-fastback", "mid-engine-supercar"]);
const CUT_DOORS = new Set(["rear-engine-sports-coupe", "mid-engine-supercar", "grand-tourer", "muscle-coupe", "sport-sedan"]);      // modelled with the doors shut into the body
const VEHICLE_LENGTH = { "electric-delivery-van": 5.6, "compact-cargo-van": 4.4, "compact-pickup-truck": 4.2, "white-garbage-truck": 8.2, "vintage-school-bus": 10.5 };
const CARS = [
  { id: "rear", model: "rear-engine-sports-coupe", name: "Viper", note: "Agile & quick", max: 78, acc: 19, turn: 1.8 },
  { id: "super", model: "mid-engine-supercar", name: "Venom", note: "Sleek & sharp", max: 86, acc: 21, turn: 1.6 },
  { id: "gt", model: "grand-tourer", name: "Cobra", note: "Classic & bold", max: 80, acc: 18, turn: 1.5 },
  { id: "v8", model: "muscle-coupe", name: "Python", note: "Heavy & muscular", max: 76, acc: 19, turn: 1.4 },
  { id: "mamba", model: "mamba", name: "Mamba", note: "Fast, lethal & black", max: 88, acc: 22, turn: 1.65, color: "#15171b" },
  { id: "apex", model: "apex", name: "Apex", note: "Top performer · fastest", max: 92, acc: 23, turn: 1.7 },
  { id: "valkyrie", model: "valkyrie", name: "Valkyrie", note: "Elegant & aerodynamic", max: 88, acc: 22, turn: 1.75 },
  { id: "phoenix", model: "phoenix", name: "Phoenix", note: "Bright & fiery · V12", max: 85, acc: 20, turn: 1.55 },
  { id: "orion", model: "sport-sedan", name: "Orion", note: "Silver cruiser", max: 80, acc: 18, turn: 1.45, color: "#c6cacf" },
  { id: "titan", model: "titan", name: "Titan", note: "Largest & heaviest", max: 74, acc: 16, turn: 1.3 },
];
CARS.push(...CRAFTED);         // the twenty cars built for this game
for (const c of CRAFTED) REAL_CARS.add(c.model);
const carName = (model) => CARS.find((c) => c.model === model && !c.user)?.name;
const CAR_COLORS = [null, "#a3161c", "#1e3f8a", "#e9e6df", "#15171b", "#2c5a3c", "#c99a2e", "#8d9399"];   // null = the car's own colour
const TRAFFIC_MODELS = ["mid-engine-supercar", "grand-tourer", "rear-engine-sports-coupe", "muscle-coupe", "grand-tourer", "mid-engine-supercar",
  "rear-engine-sports-coupe", "muscle-coupe", "mid-engine-supercar", "grand-tourer", "rear-engine-sports-coupe", "muscle-coupe"];
let loadCarModel = null;      // set by loadModels: fetches one full-detail player car when it is first chosen
const trafficTemplates = {};
const templates = {};

/* Scenery — photo-scanned models from Poly Haven (CC0, polyhaven.com) */
const SCENERY = [
  { id: "rock_moss_set_01", kind: "rock" }, { id: "rock_moss_set_02", kind: "rock" },
  { id: "namaqualand_boulder_03", kind: "boulder" }, { id: "namaqualand_boulder_04", kind: "boulder" },
  { id: "namaqualand_boulder_02", kind: "boulder" }, { id: "boulder_01", kind: "boulder" },
  { id: "coast_rocks_01", kind: "coastrock" }, { id: "coast_rocks_02", kind: "coastrock" }, { id: "coast_land_rocks_02", kind: "coastrock" },
  { id: "coastal_cliff_01", kind: "cliff" }, { id: "coastal_cliff_02", kind: "cliff" }, { id: "coastal_cliff_04", kind: "cliff" },
  { id: "dead_tree_trunk_02", kind: "log" }, { id: "dead_tree_trunk", kind: "log" }, { id: "pine_roots", kind: "log" },
  { id: "wild_rooibos_bush", kind: "bush" }, { id: "shrub_01", kind: "bush" }, { id: "fern_02", kind: "fern" },
  { id: "fir_sapling", kind: "sapling" }, { id: "pine_sapling_small", kind: "sapling" },
  { id: "pine_sapling_medium", kind: "youngtree" }, { id: "fir_sapling_medium", kind: "youngtree" },
  { id: "pine_tree_01", kind: "conifer" }, { id: "fir_tree_01", kind: "conifer" },
  { id: "island_tree_01", kind: "broadleaf" }, { id: "island_tree_02", kind: "broadleaf" },
  { id: "island_tree_03", kind: "broadleaf" }, { id: "jacaranda_tree", kind: "broadleaf" },
  // More trees, flowers and plants (Poly Haven, CC0)
  { id: "quiver_tree_01", kind: "deserttree" }, { id: "quiver_tree_02", kind: "deserttree" }, { id: "othonna_cerarioides", kind: "deserttree" },
  { id: "dead_quiver_trunk", kind: "deserttree" },
  { id: "searsia_burchellii", kind: "bigtree" }, { id: "searsia_lucida", kind: "bigtree" },
  { id: "pachira_aquatica_01", kind: "palm" }, { id: "tree_stump_01", kind: "stump" },
  { id: "dandelion_01", kind: "wildflower" }, { id: "flower_empodium", kind: "wildflower" }, { id: "flower_gazania", kind: "wildflower" },
  { id: "flower_heliophila", kind: "wildflower" }, { id: "flower_stinkkruid", kind: "wildflower" }, { id: "flower_ursinia", kind: "wildflower" },
  { id: "shrub_sorrel_01", kind: "wildflower" }, { id: "celandine_01", kind: "wildflower" },
  { id: "shrub_02", kind: "shrub2" }, { id: "shrub_03", kind: "shrub2" }, { id: "shrub_04", kind: "shrub2" },
  { id: "nettle_plant", kind: "shrub2" }, { id: "periwinkle_plant", kind: "shrub2" },
  { id: "moss_01", kind: "moss" }, { id: "crystalline_iceplant", kind: "succulent" },
  { id: "namaqualand_cliff_01", kind: "rockface" }, { id: "rock_face_01", kind: "rockface" },
  // Roadside and village props, each kept in one piece
  { id: "street_lamp_01", kind: "lamp", whole: true },
  { id: "fire_hydrant", kind: "hydrant" }, { id: "painted_wooden_bench", kind: "bench", whole: true },
];
// Two versions: the default swaps every model over ~300k triangles for a simplified copy (models/lite/) so a laptop
// can draw them; opening the page with ?full uses every model at its original full detail (needs a powerful graphics card).
const FULL_DETAIL = new URLSearchParams(location.search).has("full");
// Low graphics memory: smaller textures and shadows, no live reflections or mirror. Switched on by the player in the
// settings, or by the game itself after the graphics card ran out of memory once.
// Phones and tablets: a touch screen without a mouse. They get on-screen controls, and unless the player chose otherwise,
// the low-memory settings (their graphics share a small amount of memory with everything else).
const TOUCH = matchMedia("(hover: none) and (pointer: coarse)").matches || (navigator.maxTouchPoints > 0 && !matchMedia("(pointer: fine)").matches);
document.documentElement.classList.toggle("touch", TOUCH);

/* Always sideways. On phones and tablets the game asks the browser to go full screen and lock the screen sideways when
   Play is pressed. Where the browser won't lock it (iPhones, or before Play), and the device is held upright, the whole
   game is drawn turned a quarter-turn instead, so it is still sideways — just turn the phone. */
/* Controls follow the device in use: on-screen buttons once a finger touches the screen, keyboard hints once a key is
   pressed, controller hints once a game controller is used. A touchscreen laptop switches back and forth by itself. */
let inputMode = "";
function setInput(m) {
  if (m === inputMode) return;
  inputMode = m;
  for (const k of ["keys", "touch", "pad"]) document.documentElement.classList.toggle("input-" + k, k === m);
}
setInput(TOUCH ? "touch" : "keys");
addEventListener("pointerdown", (e) => { if (e.pointerType === "touch" || e.pointerType === "pen") setInput("touch"); else if (e.pointerType === "mouse" && e.isTrusted) setInput("keys"); }, true);
addEventListener("keydown", (e) => { if (e.isTrusted) setInput("keys"); }, true);   // not the keys the on-screen buttons send

let ROTATED = false;
const viewW = () => (ROTATED ? window.innerHeight : window.innerWidth);
const viewH = () => (ROTATED ? window.innerWidth : window.innerHeight);
function updateRotation() {
  ROTATED = TOUCH && window.innerHeight > window.innerWidth;
  const r = document.documentElement;
  r.classList.toggle("rotated", ROTATED);
  r.style.setProperty("--w", window.innerWidth + "px");
  r.style.setProperty("--h", window.innerHeight + "px");
}
updateRotation();
addEventListener("resize", updateRotation);
function goLandscape() {
  if (!TOUCH) return;
  const lock = () => screen.orientation?.lock?.("landscape").catch(() => {});
  const fs = document.documentElement.requestFullscreen?.({ navigationUI: "hide" });
  if (fs) fs.then(lock, lock); else lock();
}
const LOW_MEM = !FULL_DETAIL && (localStorage.getItem("rfr-lowmem") === "1" || (TOUCH && localStorage.getItem("rfr-lowmem") !== "0"));
const LITE_IDS = new Set(["pine_tree_01", "fir_tree_01", "pine_sapling_medium", "fir_sapling_medium", "fir_sapling", "pine_sapling_small",
  "island_tree_01", "island_tree_02", "island_tree_03", "jacaranda_tree", "shrub_01",
  "coast_rocks_01", "coast_rocks_02", "coast_land_rocks_02", "coastal_cliff_01", "coastal_cliff_02", "coastal_cliff_04",
  "quiver_tree_01", "quiver_tree_02", "othonna_cerarioides", "dead_quiver_trunk", "searsia_burchellii", "searsia_lucida", "pachira_aquatica_01",
  "tree_stump_01", "dandelion_01", "flower_empodium", "flower_gazania", "flower_heliophila", "flower_stinkkruid", "flower_ursinia",
  "shrub_sorrel_01", "celandine_01", "shrub_02", "shrub_03", "shrub_04", "nettle_plant", "periwinkle_plant", "moss_01",
  "crystalline_iceplant", "namaqualand_cliff_01", "rock_face_01"]);
const HEAVY = new Set(["sapling", "youngtree", "conifer", "broadleaf", "log", "cliff", "coastrock", "deserttree", "bigtree", "palm", "rockface"]);   // drawn only close by
const pieces = {};            // kind -> [{ parts: [{ geo, mat }] }], each piece standing on y = 0 at x = z = 0
// Sky photo and ground textures — Poly Haven (CC0): models/sky and models/textures
const SKY_FILE = "sky/qwantani_dusk_2_puresky_4k.hdr";
const GROUND_TEXTURES = ["asphalt_02", "aerial_grass_rock", "aerial_rocks_02", "coast_sand_01",
                         "clay_roof_tiles", "white_plaster_02", "plastered_stone_wall"];
const groundTex = {};
// Full detail: the road and ground (what you see right up close) use the 4K photos; their colour and bumps are what show the difference.
// Shine maps and buildings stay 2K — each 4K picture takes about 90 MB of graphics memory.
const HI_RES = new Set(["asphalt_02", "aerial_grass_rock", "aerial_rocks_02", "coast_sand_01"]);
const texDir = (name, map) => (FULL_DETAIL && !window.RFR_FILES && !new URLSearchParams(location.search).has("no4k") && HI_RES.has(name) && map !== "rough" ? "Textures4k" : "Textures");

const GLOW = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 2.6, 1.3) });   // brighter than white, so the film curve keeps it hot
/** Splits a Poly Haven model into separate pieces (one per top-level object), each moved to stand at the origin. */
function addScenery(kind, root, whole = false) {
  root.updateMatrixWorld(true);
  const seen = new Set();
  for (const top of whole ? [root] : root.children) {
    const box = new THREE.Box3().setFromObject(top), c = box.getCenter(new THREE.Vector3());
    const parts = [];
    top.traverse((o) => {
      if (!o.isMesh) return;
      // Moved in place rather than copied: the biggest models are hundreds of MB, and a copy would double that.
      const geo = (seen.has(o.geometry) ? o.geometry.clone() : o.geometry).applyMatrix4(o.matrixWorld).translate(-c.x, -box.min.y, -c.z);
      seen.add(o.geometry);
      const mat = o.material;
      if (/_glass|_bulb/.test(mat.name)) { parts.push({ geo, mat: GLOW }); return; }   // lamp lanterns glow at dusk
      if (mat.transparent || mat.alphaTest > 0) { mat.transparent = false; mat.alphaTest = 0.5; mat.side = THREE.DoubleSide; }
      for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) if (t) t.anisotropy = 16;
      parts.push({ geo, mat });
    });
    if (parts.length) (pieces[kind] ||= []).push({ parts });
  }
}

/** Loads every model once, reporting progress. `window.RFR_FILES` (single-file build) maps paths inside models/ to embedded data. */
/* Graphics memory: every texture costs width x height x 4 bytes (plus a third for its smaller copies) once drawn.
   The scenery has about 150 textures of 1024 x 1024 — some 840 MB. Bumps and shine on a rock you pass at speed don't
   need that much, so they are halved here (a quarter of the memory); colour stays sharp unless memory is really short. */
async function shrinkTextures() {
  const jobs = new Map();                                  // texture -> largest size it may keep
  const want = (t, max) => { if (t && t.image && t.image.width > max) jobs.set(t, Math.min(jobs.get(t) ?? Infinity, max)); };
  for (const list of Object.values(pieces)) for (const p of list) for (const { mat } of p.parts) {
    for (const m of [].concat(mat)) {
      if (!m) continue;
      want(m.map, LOW_MEM ? 512 : 1024);
      for (const k of ["normalMap", "roughnessMap", "metalnessMap", "aoMap"]) want(m[k], LOW_MEM ? 256 : 512);
    }
  }
  for (const [k, t] of Object.entries(groundTex)) {
    const isRough = k.endsWith("_rough"), building = /clay_roof|plaster/.test(k);
    want(t, FULL_DETAIL ? Infinity : LOW_MEM ? (isRough || building ? 256 : 1024) : (isRough || building ? 1024 : 2048));
  }
  await Promise.all([...jobs].map(async ([t, max]) => {
    const img = t.image, k = max / Math.max(img.width, img.height);
    const opts = { resizeWidth: Math.max(1, Math.round(img.width * k)), resizeHeight: Math.max(1, Math.round(img.height * k)),
                   resizeQuality: "high", premultiplyAlpha: "none", colorSpaceConversion: "none" };
    if (t.flipY) { opts.imageOrientation = "flipY"; t.flipY = false; }   // an ImageBitmap ignores the texture's flip, so flip it here
    t.image = await createImageBitmap(img, opts);
    t.needsUpdate = true;
  }));
}

const OWN_CARS = new Map();        // "own:<id>" -> its line in models/my-cars/cars.json
let ownAnimals = [];
async function loadModels(onProgress) {
  const [{ GLTFLoader }, { RGBELoader }] = await Promise.all([
    import("three/addons/loaders/GLTFLoader.js"), import("three/addons/loaders/RGBELoader.js")]);
  const manager = new THREE.LoadingManager();
  const embedded = window.RFR_FILES || null;
  // Optional cars that may not be present (the published copy leaves the Ferrari out): drop any whose file isn't there.
  if (!embedded) for (const [name, file] of Object.entries(CAR_FILES)) {
    const ok = await fetch(MODEL_DIR + file, { method: "HEAD" }).then((r) => r.ok).catch(() => false);
    if (!ok) { for (let i = CARS.length - 1; i >= 0; i--) if (CARS[i].model === name) CARS.splice(i, 1); }
  }
  if (embedded) for (let i = CARS.length - 1; i >= 0; i--) if (isCrafted(CARS[i].model) && !embedded[craftedFile(CARS[i].model)]) CARS.splice(i, 1);   // the single-file copy holds only the cars packed into it
  if (!embedded) await Promise.all(CRAFTED.map(async (c) => {            // likewise: no menu button for a car whose file is missing
    if (!await fetch(MODEL_DIR + craftedFile(c.model), { method: "HEAD" }).then((r) => r.ok).catch(() => false)) { const i = CARS.findIndex((x) => x.model === c.model); if (i >= 0) CARS.splice(i, 1); }
  }));
  if (embedded) manager.setURLModifier((url) => (url.startsWith("embedded/") ? embedded[url.slice(9)] || url : url));
  manager.onProgress = (_url, done, total) => onProgress(done, total);
  const loader = new GLTFLoader(manager);
  /** Starts loading models/<path>. In the single file, the model's textures and data are looked up beside it. */
  const load = (path) => {
    if (!embedded) return loader.loadAsync(MODEL_DIR + path);
    loader.setResourcePath("embedded/" + path.slice(0, path.lastIndexOf("/") + 1));   // read when the load starts
    return loader.loadAsync(embedded[path]);
  };
  const file = (path) => (embedded ? embedded[path] : MODEL_DIR + path);
  const fit = (m, n) => {     // a mint.gg model: stand it on y = 0, centred, at its real length
    const box = new THREE.Box3().setFromObject(m), c = box.getCenter(new THREE.Vector3());
    const k = VEHICLE_LENGTH[n] / box.getSize(new THREE.Vector3()).z;
    m.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    m.scale.setScalar(k);
  };
  const keep = (into, n) => (gltf) => {
    if (n.startsWith("my:")) { into[n] = prepareUserCar(gltf.scene, n); return; }
    const m = gltf.scene;
    if (PREMIUM_CARS.has(n)) {
      const extra = [];
      m.traverse((o) => { if (/_LOD\d$|^COL_/.test(o.name)) extra.push(o); });
      for (const o of extra) o.parent?.remove(o);
    }
    if (n === "apex") prepareConcept(m);
    m.traverse((o) => { if (o.isMesh) for (const mat of [].concat(o.material)) if (mat.name === "Plate" && mat.map) mat.map = isCrafted(n) ? craftedPlate(mat.map, n) : renamedPlates(mat.map, PREMIUM_CARS.has(n) ? "premium" : "real"); });
    if (!REAL_CARS.has(n)) fit(m, n);
    if (n === "ferrari") ferrariFinish(m);
    m.traverse((o) => { if (o.isMesh) { lightUp(o.material); for (const k of ["map", "normalMap", "roughnessMap"]) if (o.material[k]) o.material[k].anisotropy = 16; } });
    if (n === "mamba") joinToLid(m, "Engine_Cover", (p) => p.y > 1.015 && p.z < -1.8);      // its wing stands on the engine cover
    if (into === templates && (CUT_DOORS.has(n) || isCrafted(n))) cutDoors(m);
    into[n] = new THREE.Group().add(m);
    if (n === "ferrari") m.rotation.y = Math.PI;      // this model's nose points the other way
  };
  // Cars you dropped into models/my-cars (the local server lists them). Any size, any facing: they're measured here.
  try {
    const list = await fetch(MODEL_DIR + "my-cars/list.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : []));
    for (const f of list) {
      const n = "my:" + f;
      CAR_FILES[n] = "my-cars/" + f;
      CARS.push({ id: n, model: n, user: true, name: f.replace(/\.glb$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (x) => x.toUpperCase()).slice(0, 26),
                  note: "Your car · F turns it round", max: 84, acc: 20, turn: 1.6 });
    }
    // Cars that come with their own list (models/my-cars/cars.json) keep their exact look: no emblem, no repaint, no renamed parts.
    // The published game has no cars.json; it gets shared.json, the cars whose makers allow sharing (see models/CREDITS.txt).
    const listed = (f) => fetch(MODEL_DIR + "my-cars/" + f, { cache: "no-store" }).then((r) => (r.ok ? r.json() : null));
    const own = await listed("cars.json") || await listed("shared.json") || [];
    for (const c of own) {
      const n = "own:" + c.id;
      OWN_CARS.set(n, c);
      CARS.push({ id: n, model: n, user: true, own: true, name: c.name, note: c.note, max: c.max, acc: c.acc, turn: c.turnRate });
    }
    renderCarButtons();
    ownAnimals = await fetch(MODEL_DIR + "my-animals/animals.json", { cache: "no-store" }).then((r) => (r.ok ? r.json() : [])).catch(() => []);
  } catch { /* no local server listing: built-in cars only */ }
  // Only the car being driven is kept at full detail, so the graphics memory holds one, not eight.
  const loadOwn = async (n) => {
    const { loadOwnModel, standCar } = await import("./mycars.js"), spec = OWN_CARS.get(n);
    const m = standCar(await loadOwnModel(MODEL_DIR + "my-cars/", spec, new GLTFLoader()), spec);
    m.traverse((o) => { if (o.isMesh) for (const k of ["map", "normalMap", "bumpMap"]) if (o.material[k]) o.material[k].anisotropy = 16; });
    m.userData.user = true; m.userData.rigged = m.children[0].userData.rigged;
    templates[n] = m;
  };
  loadCarModel = (n) => (templates[n] ? Promise.resolve() : OWN_CARS.has(n) ? loadOwn(n) : load(CAR_FILES[n] || craftedFile(n) || `cars-real/${n}.glb`).then(keep(templates, n)));
  await Promise.all([
    loadCarModel(CARS[0].model),
    ...[...new Set(TRAFFIC_MODELS)].map((n) => load(REAL_CARS.has(n) ? `cars-real/lite/${n}.glb` : `cars/${n}.glb`).then(keep(trafficTemplates, n))),
    load("animals/Fox.glb").then((g) => { foxTemplate = g; }).catch(() => {}),
    ...SCENERY.map((s) => load(`${s.lite || (!FULL_DETAIL && LITE_IDS.has(s.id)) ? "lite" : "polyhaven"}/${s.id}/${s.id}.gltf`).then((gltf) => addScenery(s.kind, gltf.scene, s.whole))),
    new RGBELoader(manager).loadAsync(file(SKY_FILE)).then((tex) => { prepareSky(tex); skyTex = tex; }),
    ...GROUND_TEXTURES.flatMap((name) => ["diff", "nor", "rough"].map((map) =>
      new THREE.TextureLoader(manager).loadAsync(file(`${texDir(name, map)}/${name}_${map}.jpg`)).then((t) => {
        t.wrapS = t.wrapT = THREE.RepeatWrapping;
        t.anisotropy = 16;
        if (map === "diff") t.colorSpace = THREE.SRGBColorSpace;
        groundTex[`${name}_${map}`] = t;
      }))),
  ]);
}

/** The concept car (Apex): its paint and lamps have their own names, and its origin is below the wheels. */
function prepareConcept(m) {
  const area = new Map();
  m.traverse((o) => {
    if (!o.isMesh) return;
    for (const mat of [].concat(o.material)) {
      const nm = mat.name || "";
      if (nm === "License" && mat.map?.image) {                    // its plate carries the Khronos name: write ours instead
        const im = mat.map.image, cv = document.createElement("canvas");
        cv.width = im.width; cv.height = im.height;
        const g = cv.getContext("2d");
        g.fillStyle = "#f2f2ee"; g.fillRect(0, 0, cv.width, cv.height);
        g.strokeStyle = "#222"; g.lineWidth = cv.height * 0.04; g.strokeRect(cv.height * 0.04, cv.height * 0.04, cv.width - cv.height * 0.08, cv.height * 0.92);
        let fs = cv.height * 0.6; g.font = `700 ${fs}px "Arial Narrow", Arial, sans-serif`;
        while (g.measureText("APEX 7701").width > cv.width * 0.84) { fs -= 1; g.font = `700 ${fs}px "Arial Narrow", Arial, sans-serif`; }
        g.fillStyle = "#111"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText("APEX 7701", cv.width / 2, cv.height * 0.54);
        const t = new THREE.CanvasTexture(cv);
        for (const k of ["flipY", "colorSpace", "wrapS", "wrapT", "channel"]) t[k] = mat.map[k];
        t.anisotropy = 16; mat.map = t;
      }
      if (nm === "Headlight") mat.name = "LED";
      else if (nm === "Signallight") mat.name = "Turn_Signal_LED";
      else if (nm === "Brakelight") mat.name = "LED_Red";
      else if (/^Paint 1/.test(nm)) area.set(mat, (area.get(mat) || 0) + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count));
    }
  });
  const paint = [...area].sort((x, y) => y[1] - x[1])[0]?.[0];
  if (paint) paint.name = "Paint_Body";
  m.traverse((o) => {                                           // whole wheels (tyre, rim, brake) turn and steer together
    const w = /^Wheel(Front|Rear)([LR])$/.exec(o.name);
    if (w) o.name = "Wheel_" + (w[1] === "Front" ? "F" : "R") + w[2];
  });
  const W = new THREE.Group().add(m);
  W.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(W), c = box.getCenter(new THREE.Vector3());
  let ground = Infinity;                                        // stand it on its tyres, not on its underside
  m.traverse((o) => { if (o.isMesh && /^Tire/.test([].concat(o.material)[0]?.name || "")) ground = Math.min(ground, new THREE.Box3().setFromObject(o).min.y); });
  m.position.set(-c.x, -(Number.isFinite(ground) ? ground : box.min.y), -c.z);
}
/** A car you added: lay it lengthways, stand it on the ground at 4.6 m long, and find its paint and tail lamps by name. */
function prepareUserCar(m, n) {
  const W = new THREE.Group().add(m), box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
  box.setFromObject(W).getSize(size);
  if (size.x > size.z) m.rotation.y = Math.PI / 2;
  W.updateMatrixWorld(true);
  box.setFromObject(W).getSize(size);
  m.scale.multiplyScalar(4.6 / size.z);
  W.updateMatrixWorld(true);
  box.setFromObject(W).getCenter(c);
  m.position.x -= c.x; m.position.z -= c.z; m.position.y -= box.min.y;
  if (localStorage.getItem("rfr-flip:" + n) === "1") W.rotation.y = Math.PI;
  const area = new Map();
  m.traverse((o) => {
    if (!o.isMesh) return;
    for (const mat of [].concat(o.material)) {
      if (mat.map) mat.map.anisotropy = 16;
      const nm = mat.name || "";
      if (/tail|brake.?light|rear.?light|stop.?light/i.test(nm) && !/caliper|disc/i.test(nm)) { mat.name = "LED_Red"; lightUp(mat); }
      else if (/paint|body|exterior|carpaint/i.test(nm) && !/interior|glass|chrome|rubber|tyre|tire|black/i.test(nm))
        area.set(mat, (area.get(mat) || 0) + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count));
    }
  });
  const paint = [...area].sort((a, b) => b[1] - a[1])[0]?.[0];
  if (paint) paint.name = "Paint_Body";
  const tpl = new THREE.Group().add(W);
  tpl.userData.user = true;
  return tpl;
}
/** F: turn an added car round if it came in backwards (remembered for next time). */
function flipUserCar() {
  const spec = CARS[state.carIdx];
  if (!spec.user || spec.own) return;
  const k = "rfr-flip:" + spec.model;
  localStorage.setItem(k, localStorage.getItem(k) === "1" ? "0" : "1");
  const W = templates[spec.model]?.children[0];
  if (W) W.rotation.y = localStorage.getItem(k) === "1" ? Math.PI : 0;
  setCar(state.carIdx, true);
}

/** The Ferrari's own materials are plain, so give it what its makers specify: deep glossy Rosso Corsa paint
    under a clear coat, bright alloy rims and trim, and tinted glass. Mesh names come from the model. */
/* Small tiling surface textures made in code (no downloads): a normal map from smooth random bumps.
   cells = bump count across the tile, sharp > 0 makes grainy points (paint flakes) instead of soft hills. */
const surfaceTex = {};
function bumpNormals(size, cells, octaves, strength, sharp = 0) {
  const rnd = (i, j, o) => { const x = Math.sin((i * 127.1 + j * 311.7 + o * 74.7)) * 43758.5453; return x - Math.floor(x); };
  const h = new Float32Array(size * size);
  for (let o = 0, amp = 1; o < octaves; o++, amp *= 0.5) {
    const n = cells << o;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const fx = x / size * n, fy = y / size * n, i = Math.floor(fx), j = Math.floor(fy);
      const u = (fx - i) ** 2 * (3 - 2 * (fx - i)), v = (fy - j) ** 2 * (3 - 2 * (fy - j));
      const a = rnd(i % n, j % n, o), b = rnd((i + 1) % n, j % n, o), c = rnd(i % n, (j + 1) % n, o), d = rnd((i + 1) % n, (j + 1) % n, o);
      h[y * size + x] += amp * ((a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v);
    }
  }
  if (sharp) for (let k = 0; k < h.length; k++) h[k] += sharp * (rnd(k % size, Math.floor(k / size), 9) - 0.5);
  const data = new Uint8Array(size * size * 4), at = (x, y) => h[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * strength, dy = (at(x, y + 1) - at(x, y - 1)) * strength, l = Math.hypot(dx, dy, 1);
    const k = (y * size + x) * 4;
    data[k] = (-dx / l * 0.5 + 0.5) * 255; data[k + 1] = (-dy / l * 0.5 + 0.5) * 255; data[k + 2] = (1 / l * 0.5 + 0.5) * 255; data[k + 3] = 255;
  }
  const t = new THREE.DataTexture(data, size, size);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.needsUpdate = true;
  return t;
}
function tex(name, repeat) {
  const make = { peel: () => bumpNormals(256, 10, 2, 2.5), flake: () => bumpNormals(256, 64, 1, 1.5, 1.2),
                 leather: () => bumpNormals(256, 40, 2, 5, 0.25), rubber: () => bumpNormals(128, 48, 1, 3, 0.6),
                 plastic: () => bumpNormals(128, 60, 1, 2.5, 0.4) }[name];
  const t = (surfaceTex[name] ||= make()).clone();
  t.repeat.set(repeat, repeat); t.needsUpdate = true;
  return t;
}
/** Showroom paint on any car: metallic flakes that sparkle in the sun, under a clear coat with a faint orange-peel ripple. */
function paintFinish(p) {
  p.normalMap = tex("flake", 18); p.normalScale = new THREE.Vector2(0.12, 0.12);
  p.clearcoat = 1; p.clearcoatRoughness = 0.02;
  p.clearcoatNormalMap = tex("peel", 5); p.clearcoatNormalScale = new THREE.Vector2(0.035, 0.035);
  p.envMapIntensity = 1.25;
  p.needsUpdate = true;
}
/** The Ferrari model comes with every part in the same dull grey plastic and no textures. Give each part what it is really made of. */
const FERRARI_PARTS = {
  metal_chrome: () => new THREE.MeshStandardMaterial({ color: "#f4f4f4", metalness: 1, roughness: 0.05, envMapIntensity: 1.4 }),
  metal_gray: () => new THREE.MeshStandardMaterial({ color: "#8d9096", metalness: 0.95, roughness: 0.34 }),
  plastic_gray: () => new THREE.MeshStandardMaterial({ color: "#2b2c2f", metalness: 0, roughness: 0.62, normalMap: tex("plastic", 6), normalScale: new THREE.Vector2(0.25, 0.25) }),
  Tires: () => new THREE.MeshStandardMaterial({ color: "#151515", metalness: 0, roughness: 0.88, normalMap: tex("rubber", 4), normalScale: new THREE.Vector2(0.5, 0.5) }),
  Leather: () => new THREE.MeshPhysicalMaterial({ color: "#1c1b1a", metalness: 0, roughness: 0.55, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#5a5550"), normalMap: tex("leather", 8), normalScale: new THREE.Vector2(0.45, 0.45) }),
  Leather_red: () => new THREE.MeshPhysicalMaterial({ color: "#7a0f0e", metalness: 0, roughness: 0.5, sheen: 0.4, sheenRoughness: 0.6, sheenColor: new THREE.Color("#ff8a80"), normalMap: tex("leather", 8), normalScale: new THREE.Vector2(0.45, 0.45) }),
  Carpet: () => new THREE.MeshPhysicalMaterial({ color: "#151517", metalness: 0, roughness: 1, sheen: 1, sheenRoughness: 0.8, sheenColor: new THREE.Color("#3a3a40") }),
  Carbon_Fiber: () => new THREE.MeshPhysicalMaterial({ color: "#121316", metalness: 0.35, roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.03, normalMap: tex("plastic", 14), normalScale: new THREE.Vector2(0.3, 0.3) }),
  Interior_dark: () => new THREE.MeshStandardMaterial({ color: "#1d1d20", metalness: 0, roughness: 0.7, normalMap: tex("plastic", 6), normalScale: new THREE.Vector2(0.2, 0.2) }),
  Interior_light: () => new THREE.MeshStandardMaterial({ color: "#b9b4ab", metalness: 0, roughness: 0.6, normalMap: tex("leather", 8), normalScale: new THREE.Vector2(0.3, 0.3) }),
  Taillight_Glass: () => new THREE.MeshPhysicalMaterial({ name: "Taillight_Glass", color: "#5a0806", metalness: 0, roughness: 0.04, clearcoat: 1 }),
  Projector_Glass: () => new THREE.MeshPhysicalMaterial({ name: "Projector_Glass", color: "#d8dde3", metalness: 0.6, roughness: 0.03, clearcoat: 1 }),
  Turn_Signal_LED: () => new THREE.MeshPhysicalMaterial({ name: "Turn_Signal_LED", color: "#7a4a10", metalness: 0, roughness: 0.06, clearcoat: 1 }),
};
/* The badges on the Mamba's model, in its chrome part's own measurements (x runs nose to tail, z is up):
   the horse on the tail, the lettering above it, the emblem on the nose, and the script on each side. */
const MAMBA_BADGES = [
  { at: [2.155, 0, 0.157], r: 0.12 },
  { min: [1.85, -0.16, 0.23], max: [1.95, 0.16, 0.30] },
  { at: [-2.231, 0, -0.394], r: 0.12 },
  { min: [0.80, 0.88, -0.34], max: [0.97, 0.96, -0.28], bothSides: true },
];
/** Cuts small separate shapes out of a part where they match one of the places above. */
function cutBadges(mesh, places) {
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index?.array;
  if (!idx) return;
  const weld = new Map(), id = new Int32Array(pos.count);
  for (let i = 0; i < pos.count; i++) {
    const k = Math.round(pos.getX(i) * 2000) + "," + Math.round(pos.getY(i) * 2000) + "," + Math.round(pos.getZ(i) * 2000);
    if (!weld.has(k)) weld.set(k, weld.size);
    id[i] = weld.get(k);
  }
  const up = new Int32Array(weld.size).map((_, i) => i);
  const root = (a) => { while (up[a] !== a) a = up[a] = up[up[a]]; return a; };
  for (let t = 0; t < idx.length; t += 3) { const a = root(id[idx[t]]); up[root(id[idx[t + 1]])] = a; up[root(id[idx[t + 2]])] = a; }
  const box = new Map();                                        // each separate shape's extent
  for (let t = 0; t < idx.length; t++) {
    const r = root(id[idx[t]]), v = idx[t];
    let b = box.get(r); if (!b) box.set(r, b = { min: [1e9, 1e9, 1e9], max: [-1e9, -1e9, -1e9] });
    const p = [pos.getX(v), pos.getY(v), pos.getZ(v)];
    for (let a = 0; a < 3; a++) { b.min[a] = Math.min(b.min[a], p[a]); b.max[a] = Math.max(b.max[a], p[a]); }
  }
  const drop = new Set();
  for (const [r, b] of box) {
    const ctr = b.min.map((m, a) => (m + b.max[a]) / 2), big = Math.max(...b.min.map((m, a) => b.max[a] - m));
    if (big > 0.25) continue;                                   // only small pieces are badges
    const hit = places.some((p) => {
      const c = p.bothSides ? [ctr[0], Math.abs(ctr[1]), ctr[2]] : ctr;
      return p.at ? Math.hypot(c[0] - p.at[0], c[1] - p.at[1], c[2] - p.at[2]) < p.r : c.every((x, a) => x >= p.min[a] && x <= p.max[a]);
    });
    if (hit) drop.add(r);
  }
  if (!drop.size) return;
  const keep = [];
  for (let t = 0; t < idx.length; t += 3) if (!drop.has(root(id[idx[t]]))) keep.push(idx[t], idx[t + 1], idx[t + 2]);
  g.setIndex(keep);
}
function removeMambaBadges(m) {
  const cap = new THREE.MeshStandardMaterial({ color: "#16171a", metalness: 0.7, roughness: 0.3 });   // plain wheel and steering centres
  const plate = new THREE.MeshPhysicalMaterial({ color: "#0d0e10", metalness: 0.4, roughness: 0.25, clearcoat: 1, side: THREE.DoubleSide });   // one side of the model is built mirrored
  m.traverse((o) => {
    if (!o.isMesh) return;
    if (o.name === "chrome") cutBadges(o, MAMBA_BADGES);
    else if (o.name === "yellow_trim") { o.material = plate; o.userData.badgePlate = true; }   // the shields on the wings carry our emblem
    else if (/^centre(_\d+)?$|^steering_centre$/.test(o.name)) o.material = cap;
  });
}
/** The number plates, with the plates of our four cars redrawn to carry their names. The picture holds 16 plates,
    2 across and 8 down; the rest belong to models the game doesn't drive. */
const PLATE_TEXT = {
  real: [[0, 2, "VIPER 604", "#111"], [0, 5, "VENOM 4587", "#111"], [1, 2, "COBRA 558", "#14306e"], [1, 5, "PYTHON 840", "#14306e"], [1, 0, "ORION 2861", "#111"]],
  premium: [[0, 1, "MAMBA 7701", "#111"], [1, 1, "VALKYRIE 49", "#14306e"], [1, 0, "PHOENIX 1248", "#111"], [0, 0, "TITAN 5310", "#16224d"]],
};
const plateTex = {};
function renamedPlates(old, set = "real") {
  if (plateTex[set]) return plateTex[set];
  const img = old.image;
  if (!img?.width) return old;
  const W = img.width, H = img.height, cw = W / 2, ch = H / 8;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const g = cv.getContext("2d");
  g.drawImage(img, 0, 0);
  for (const [col, row, text, ink] of PLATE_TEXT[set]) {
    const x = col * cw, y = row * ch, px = g.getImageData(x + cw * 0.05, y + ch * 0.5, 1, 1).data;
    g.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`;
    g.fillRect(x + cw * 0.035, y + ch * 0.13, cw * 0.93, ch * 0.74);
    let fs = ch * 0.62; g.font = `700 ${fs}px "Arial Narrow", Arial, sans-serif`;
    while (g.measureText(text).width > cw * 0.86) { fs -= 1; g.font = `700 ${fs}px "Arial Narrow", Arial, sans-serif`; }
    g.fillStyle = ink; g.textAlign = "center"; g.textBaseline = "middle";
    g.fillText(text, x + cw / 2, y + ch * 0.54);
  }
  const t = plateTex[set] = new THREE.CanvasTexture(cv);
  for (const k of ["flipY", "colorSpace", "wrapS", "wrapT", "channel"]) t[k] = old[k];
  t.anisotropy = 16;
  return t;
}

/** Each car's own emblem, shaped onto its tail and its nose like a real badge. */
const badgeMats = {};
function badgeMaterial(name) {
  if (!badgeMats[name]) {
    const t = new THREE.CanvasTexture(drawBadge(name, 512));
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
    badgeMats[name] = new THREE.MeshStandardMaterial({ map: t, transparent: true, alphaTest: 0.05, metalness: 0.5, roughness: 0.3,
      polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, depthWrite: false, side: THREE.DoubleSide });
  }
  return badgeMats[name];
}
function fitBadges(model, name) {
  if (!name) return;
  model.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3()), mid = box.getCenter(new THREE.Vector3());
  const targets = [];
  model.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || (o.material.transparent && o.material.opacity < 0.9)) return;
    if (/glass|lens|lamp|led|light|tyre|tire|tread|sidewall|plate|exhaust|grille|mesh_hex|reflector|projector/i.test(o.material.name + " " + o.name)) return;
    targets.push(o);
  });
  const rc = new THREE.Raycaster(), holder = new THREE.Object3D(), n = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const firstHit = (x, y, fromZ) => {                            // the first solid thing a ray from outside meets
    rc.set(new THREE.Vector3(x, y, fromZ), dir);
    return rc.intersectObject(model, true).find((h) => !h.object.userData.badge && h.object.visible);
  };
  const place = (fromZ, dirZ, heights, size0) => {
    dir.set(0, 0, dirZ);
    for (const sz of [size0, size0 * 0.75, size0 * 0.55]) for (const h of heights) {
      const hit = firstHit(mid.x, box.min.y + size.y * h, fromZ);
      if (!hit?.face || !targets.includes(hit.object)) continue;
      n.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
      if (n.z * dirZ > -0.35) continue;                            // too slanted to carry a badge
      // the whole badge must sit on clear bodywork: nothing in front of it, no edge or gap under it
      const clear = [[1, 1], [-1, 1], [1, -1], [-1, -1], [0, 1], [0, -1], [1, 0], [-1, 0]].every(([a, b]) => {
        const c = firstHit(mid.x + a * sz * 0.42, hit.point.y + b * sz * 0.42, fromZ);
        return c && c.object === hit.object && Math.abs(c.distance - hit.distance) < 0.08;   // one piece of bodywork, no step
      });
      if (!clear) continue;
      holder.position.copy(hit.point); holder.lookAt(hit.point.clone().add(n));
      const geo = new DecalGeometry(hit.object, hit.point, holder.rotation, new THREE.Vector3(sz, sz, 0.4));   // deep enough to wrap a curved panel
      if (!geo.attributes.position.count) continue;
      geo.applyMatrix4(new THREE.Matrix4().copy(hit.object.parent.matrixWorld).invert());
      const decal = new THREE.Mesh(geo, badgeMaterial(name));
      decal.userData.badge = true;
      hit.object.parent.add(decal);
      return;
    }
  };
  place(box.max.z + 1, -1, [0.66, 0.62, 0.7, 0.74, 0.78, 0.82, 0.86, 0.58, 0.52, 0.46, 0.4, 0.36, 0.33, 0.3, 0.27], 0.2);     // the tail (cars face -z, so it is at +z)
  place(box.min.z - 1, 1, [0.42, 0.38, 0.47, 0.33, 0.52, 0.56, 0.28], 0.13);     // the nose
  // badge plates on the wings (the Mamba's): one emblem on each side
  const plates = [];
  model.traverse((o) => { if (o.isMesh && o.userData.badgePlate) plates.push(o); });
  const v = new THREE.Vector3();
  if (plates.length) for (const side of [-1, 1]) {
    const b = new THREE.Box3();
    for (const o of plates) { const pos = o.geometry.attributes.position; for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld); if ((v.x - mid.x) * side > size.x * 0.36) b.expandByPoint(v); } }   // only the part on this side's bodywork
    if (b.isEmpty()) continue;
    const c = b.getCenter(new THREE.Vector3()), sz = b.getSize(new THREE.Vector3());
    rc.set(c.clone().add(new THREE.Vector3(side * 0.6, 0, 0)), new THREE.Vector3(-side, 0, 0));
    const hit = rc.intersectObjects(plates, false)[0];
    if (!hit?.face) continue;
    const o = hit.object;
    n.copy(hit.face.normal).transformDirection(o.matrixWorld);
    holder.position.copy(hit.point); holder.lookAt(hit.point.clone().add(n));
    const bs = Math.min(sz.y, sz.z) * 0.8;
    const geo = new DecalGeometry(o, hit.point, holder.rotation, new THREE.Vector3(bs, bs, 0.1));
    if (!geo.attributes.position.count) continue;
    geo.applyMatrix4(new THREE.Matrix4().copy(o.parent.matrixWorld).invert());
    const decal = new THREE.Mesh(geo, badgeMaterial(name));
    decal.userData.badge = true;
    o.parent.add(decal);
  }
}

function ferrariFinish(m) {
  removeMambaBadges(m);
  const paint = new THREE.MeshPhysicalMaterial({ name: "Body_Color", color: "#a50d12", metalness: 0.55, roughness: 0.32,
    clearcoat: 1, clearcoatRoughness: 0.02 });
  paintFinish(paint);
  const alloy = new THREE.MeshStandardMaterial({ color: "#e9e9ea", metalness: 1, roughness: 0.18, envMapIntensity: 1.3 });
  const glass = new THREE.MeshPhysicalMaterial({ color: "#07090c", metalness: 0, roughness: 0, transparent: true, opacity: 0.5,
    clearcoat: 1, envMapIntensity: 1.6, ior: 1.5, specularIntensity: 1 });
  const made = {};
  m.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const f = FERRARI_PARTS[o.material.name];
    if (f) o.material = made[o.material.name] ||= f();
  });
  m.traverse((o) => {
    if (!o.isMesh) return;
    if (o.material.name === "Body_Color") o.material = paint;
    else if (/^rim_|^trim$/.test(o.name)) o.material = alloy;
    else if (o.name === "glass") o.material = glass;
  });
}

/** Car lamps: headlamp LEDs shine, tail lamps glow red (brighter when braking). */
function lightUp(mat) {
  if (mat.name === "LED") { mat.emissive = new THREE.Color("#fff3df"); mat.emissiveIntensity = 2.2; }
  if (mat.name === "Taillight_Glass") { mat.emissive = new THREE.Color("#ff1a10"); mat.emissiveIntensity = 0.6; }
  if (mat.name === "Projector_Glass") { mat.emissive = new THREE.Color("#fff3df"); mat.emissiveIntensity = 0.8; }
  if (mat.name === "LED_Red") { mat.emissive = new THREE.Color("#ff1a10"); mat.emissiveIntensity = 0.9; }
  if (mat.name === "Bulb") { mat.emissive = new THREE.Color("#ffe2a8"); mat.emissiveIntensity = 1.6; }
}

/* Paint. Each car has named paint materials (Paint_Blue, Paint_Sand…). The one covering the most surface is the
   body colour and takes the chosen paint; a second colour (stripes, a contrasting roof) stays as it is. */
function paintCar(g, hex) {
  const paint = g.userData.paint;
  if (!paint) return;
  const own = g.userData.spec?.color;
  paint.userData.base = (hex ? new THREE.Color(hex) : own ? new THREE.Color(own) : paint.userData.factory.clone());
  if (paint.userData.clearcoat === undefined) paint.userData.clearcoat = paint.clearcoat || 0;
  applyDirt(g);
}
/** Dust from dirt tracks settles on the paint: duller, browner, less shine. It stays until you pick another car or colour. */
const DIRT = new THREE.Color("#8a7458"), SCUFF = new THREE.Color("#3a3a3c");
function applyDirt(g) {
  const paint = g.userData.paint, d = g.userData.dirt || 0;
  if (!paint) return;
  const dmg = g === car ? state.damage || 0 : 0;          // dents and scuffs: duller, darker paint
  paint.color.copy(paint.userData.base).lerp(DIRT, d * 0.55).lerp(SCUFF, dmg * 0.45);
  paint.roughness = Math.min(1, (paint.userData.rough ??= paint.roughness) + d * 0.5 + dmg * 0.5);
  if ("clearcoat" in paint) paint.clearcoat = paint.userData.clearcoat * (1 - d * 0.85) * (1 - dmg);
}

const carMats = {};
function initCarMaterials() {
  carMats.shadow = new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.35, depthWrite: false });
  const c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), grd = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  carMats.shadow.alphaMap = new THREE.CanvasTexture(c);
}

/** A copy of a car model, turned to face -z (the way the road runs). Each wheel gets a steer pivot at its hub with a
    spin pivot inside; the wheel's parts are moved into it keeping their place, so any model's wheels can turn.
    Wheels are found by name (Wheel_FL…) or, for cars you add, by name and size. */
function modelInstance(tpl) {
  const m = tpl.clone(true);
  m.rotation.y = Math.PI;
  m.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.castShadow = ![].concat(o.material).every((k) => k.transparent || k.transmission > 0); } });      // clear glass throws no shadow, so daylight reaches the cabin
  m.updateMatrixWorld(true);
  const box = new THREE.Box3(), c = new THREE.Vector3(), sz = new THREE.Vector3();
  const local = (o) => { box.setFromObject(o); box.getSize(sz); return m.worldToLocal(box.getCenter(c).clone()); };
  const outermost = (list) => list.filter((o) => { for (let up = o.parent; up; up = up.parent) if (list.includes(up)) return false; return true; });
  const named = [], loose = [];
  m.traverse((o) => {
    if (/^wheel_[fr][lr]$/i.test(o.name)) named.push(o);
    if (/wheel|tire|tyre|rim/i.test(o.name) && !/steer/i.test(o.name)) loose.push(o);
  });
  const byName = outermost(named);
  const quads = new Map();          // "FL" → { parts, centre, r }
  const add = (o, front, left) => {
    const at = local(o), key = (front ? "F" : "R") + (left ? "L" : "R");
    const q = quads.get(key) || { parts: [], at: new THREE.Vector3(), r: 0, front };
    q.parts.push(o); q.at.add(at); q.r = Math.max(q.r, sz.y / 2);
    quads.set(key, q);
  };
  if ((!tpl.userData.user || tpl.userData.rigged) && byName.length === 4) byName.forEach((o) => add(o, o.name[6].toUpperCase() === "F", o.name[7].toUpperCase() === "L"));
  else {
    const picked = loose.filter((o) => { box.setFromObject(o); box.getSize(sz); const y = box.getCenter(c).y;
      return sz.y > 0.4 && sz.y < 1.05 && sz.x < 0.7 && sz.z < 1.05 && y < 0.75; });
    for (const o of outermost(picked)) { const at = local(o); add(o, at.z > 0, at.x > 0); }
  }
  const wheels = [];
  if (quads.size === 4) {
    for (const q of quads.values()) {
      const steer = new THREE.Group(), spin = new THREE.Group();
      steer.position.copy(q.at.divideScalar(q.parts.length));
      steer.userData.front = q.front;
      m.add(steer); steer.add(spin);
      steer.updateMatrixWorld(true);
      for (const o of q.parts) spin.attach(o);
      wheels.push({ steer, spin, r: q.r });
    }
  }
  m.userData.wheels = wheels;
  m.userData.wheelR = wheels.length ? wheels[0].r : 0.33;
  return m;
}
/** The steering wheel: find it by name, work out the plane it lies in (the column is tilted, so measure it from
    the rim's own points), and give it a pivot at its centre that turns about the column. Turns 2.4 rad lock to lock each way. */
function rimCentre(pts, c, normal) {
  const x = new THREE.Vector3(1, 0, 0).addScaledVector(normal, -normal.x).normalize(), y = new THREE.Vector3().crossVectors(normal, x), d = new THREE.Vector3();
  const P = pts.map((p) => { d.copy(p).sub(c); return [d.dot(x), d.dot(y)]; }), N = 72, out = new Array(N).fill(null);
  for (const p of P) { const k = Math.floor((Math.atan2(p[1], p[0]) / Math.PI + 1) / 2 * N) % N, r = p[0] ** 2 + p[1] ** 2; if (!out[k] || r > out[k][2]) out[k] = [p[0], p[1], r]; }
  const O = out.filter(Boolean); if (O.length < 24) return;
  let best = null;                                   // the circle most of the outer edge lies on (a flat bottom is left out)
  for (let i = 0; i < O.length; i++) for (const s of [0.22, 0.3, 0.37]) {
    const a = O[i], b = O[(i + Math.round(O.length * s)) % O.length], e = O[(i + Math.round(O.length * s * 2)) % O.length];
    const D = 2 * (a[0] * (b[1] - e[1]) + b[0] * (e[1] - a[1]) + e[0] * (a[1] - b[1])); if (Math.abs(D) < 1e-6) continue;
    const u = (a[2] * (b[1] - e[1]) + b[2] * (e[1] - a[1]) + e[2] * (a[1] - b[1])) / D, v = (a[2] * (e[0] - b[0]) + b[2] * (a[0] - e[0]) + e[2] * (b[0] - a[0])) / D, r = Math.hypot(a[0] - u, a[1] - v);
    if (r < 0.12 || r > 0.26) continue;
    const near = O.filter((p) => Math.abs(Math.hypot(p[0] - u, p[1] - v) - r) < 0.005).length;
    if (!best || near > best.near) best = { u, v, near };
  }
  if (best && best.near > O.length * 0.35 && Math.hypot(best.u, best.v) < 0.09) c.addScaledVector(x, best.u).addScaledVector(y, best.v);
}
function rigSteeringWheel(m, hint) {
  const found = [];
  m.traverse((o) => { if (/steer/i.test(o.name) && !/column/i.test(o.name)) found.push(o); });
  const hub = found.find((o) => /SteeringCylinder$/.test(o.name) && o.children.length);      // Apex: the wheel hangs on this, among other parts called "steering"
  if (hub) found.splice(0, found.length, hub);
  const top = found.filter((o) => { for (let up = o.parent; up; up = up.parent) if (found.includes(up)) return false; return true; });
  if (!top.length) return null;
  m.updateMatrixWorld(true);
  const pts = [], v = new THREE.Vector3();
  for (const o of top) o.traverse((k) => {
    if (!k.isMesh || (o.name !== "Steering_Wheel" && /column|cylinder/i.test(k.name))) return;
    const p = k.geometry.attributes.position, step = Math.max(1, Math.floor(p.count / 1500));
    for (let i = 0; i < p.count; i += step) pts.push(m.worldToLocal(v.fromBufferAttribute(p, i).applyMatrix4(k.matrixWorld)).clone());
  });
  if (pts.length < 20) return null;
  const c = pts.reduce((a, p) => a.add(p), new THREE.Vector3()).divideScalar(pts.length);
  const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const p of pts) { const d = [p.x - c.x, p.y - c.y, p.z - c.z]; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) C[i][j] += d[i] * d[j]; }
  const big = (M, skip) => {        // the direction the points spread most (optionally ignoring one direction)
    let x = new THREE.Vector3(0.3, 0.6, 0.7);
    for (let n = 0; n < 60; n++) {
      if (skip) x.addScaledVector(skip, -x.dot(skip));
      x.set(M[0][0] * x.x + M[0][1] * x.y + M[0][2] * x.z, M[1][0] * x.x + M[1][1] * x.y + M[1][2] * x.z, M[2][0] * x.x + M[2][1] * x.y + M[2][2] * x.z).normalize();
    }
    if (skip) x.addScaledVector(skip, -x.dot(skip)).normalize();
    return x;
  };
  const a = big(C), b = big(C, a), normal = new THREE.Vector3().crossVectors(a, b).normalize();
  // The hub. A wheel saved as one part has it at its own origin, with the column along its own z. For any other wheel the rim is
  // measured: the middle of all its points is not the hub when the rim is flat-bottomed or has a heavy lower spoke, and the wheel
  // would swing off the column as it turns.
  const z = top.length === 1 && top[0].name === "Steering_Wheel" ? new THREE.Vector3(0, 0, 1).transformDirection(new THREE.Matrix4().copy(m.matrixWorld).invert().multiply(top[0].matrixWorld)) : null;
  if (hint) { c.fromArray(hint.at); normal.set(0, Math.sin(hint.tilt * Math.PI / 180), -Math.cos(hint.tilt * Math.PI / 180)); }      // a wheel whose shape gives no hub: measured by hand
  else if (z && Math.abs(z.z) > 0.5) { normal.copy(z); m.worldToLocal(top[0].getWorldPosition(c)); }
  else rimCentre(pts, c, normal);
  if (normal.z > 0) normal.negate();            // point it back at the driver (cars face +z inside their model)
  if (Math.abs(normal.z) < 0.5) return null;    // not a wheel facing the driver: leave it alone
  const pivot = new THREE.Group();
  pivot.position.copy(c);
  pivot.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
  m.add(pivot);
  pivot.updateMatrixWorld(true);
  for (const o of top) pivot.attach(o);
  const rim = hub && m.getObjectByName("InteriorSteeringWheel01");
  if (rim) {                                      // this model was saved mid-turn: set its wheel level for driving straight
    const x = new THREE.Vector3(1, 0, 0).transformDirection(new THREE.Matrix4().copy(m.matrixWorld).invert().multiply(rim.matrixWorld)); x.addScaledVector(normal, -x.dot(normal)).normalize();
    const level = new THREE.Vector3(0, 1, 0).cross(normal).normalize(); if (level.dot(x) < 0) level.negate();
    pivot.quaternion.premultiply(new THREE.Quaternion().setFromUnitVectors(x, level));
  }
  return { pivot, base: pivot.quaternion.clone(), axis: new THREE.Vector3(0, 0, 1) };
}

/* The car's own mirrors (two door mirrors and the one inside): find the mirror glass, lay a copy of it over the original,
   and show on it what a small camera at that mirror sees behind the car. Most cars name the glass "Mirror"; the Ferrari
   has it inside one chrome part, so there the glass is picked out by where it sits (high on the doors, top of the screen). */
function rigMirrors(model, body, size, own) {
  body.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), tri = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  const c = new THREE.Vector3(), groups = { L: [], R: [], C: [] }, W = size.x, H = size.y, L = size.z;
  model.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material)) return;
    const glass = /^mirror(left|right|middle|_rearview_r)?$/i.test(o.material.name) || o.name === "Mirror_glass";
    if (!glass && (o.name !== "chrome" || /^Mirror_/.test(o.name))) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count;
    const m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let t = 0; t < n; t += 3) {
      for (let k = 0; k < 3; k++) tri[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m);
      c.copy(tri[0]).add(tri[1]).add(tri[2]).divideScalar(3);
      const ax = Math.abs(c.x);
      if (Math.abs(c.z) > L * 0.25) continue;                       // mirrors are near the middle of the car's length
      let g = null;
      if (glass) g = ax < W * 0.2 ? "C" : c.x < 0 ? "L" : "R";
      else if (ax > W * 0.4 && c.y > H * 0.6 && c.y < H * 0.78) g = c.x < 0 ? "L" : "R";
      else if (ax < W * 0.12 && c.y > H * 0.84) g = "C";
      if (g) groups[g].push(tri[0].clone(), tri[1].clone(), tri[2].clone());
    }
  });
  if (own && (groups.L.length < 6 || groups.R.length < 6)) {
    const p = mirrorPatches(model, body, size);
    for (const side of ["L", "R", "C"]) if (groups[side].length < 6 && p[side]) groups[side] = p[side];
  }
  const out = [];
  for (const [side, pts] of Object.entries(groups)) {
    if (pts.length < 6) continue;
    const box = new THREE.Box3().setFromPoints(pts), w = box.max.x - box.min.x || 1, h = box.max.y - box.min.y || 1;
    const geo = new THREE.BufferGeometry().setFromPoints(pts), uv = new Float32Array(pts.length * 2);
    pts.forEach((p, i) => { uv[i * 2] = (box.max.x - p.x) / w; uv[i * 2 + 1] = (p.y - box.min.y) / h; });   // a mirror shows left and right swapped
    geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
    const rt = new THREE.WebGLRenderTarget(side === "C" ? 320 : 200, side === "C" ? 100 : 130, { type: THREE.HalfFloatType });
    const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rt.texture, color: new THREE.Color(0.85, 0.87, 0.9),
      side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
    body.add(mesh);
    const cam = new THREE.PerspectiveCamera(side === "C" ? 40 : 32, rt.width / rt.height, 0.3, 500);
    out.push({ side, rt, cam, mesh, at: box.getCenter(new THREE.Vector3()) });
  }
  return out;
}
const mirrorTurn = { i: 0, skip: 0 };
/** Each frame, one of the car's mirrors is redrawn: all three every few frames inside the car, less often from outside. */
function updateCarMirrors() {
  const list = car.userData.mirrors;
  if (!list || !list.length || (state.paused && !state.photo)) return;
  const inside = ["hood", "cockpit"].includes(state.cam) && !state.photo;
  if (!inside && (mirrorTurn.skip = (mirrorTurn.skip + 1) % 3)) return;
  const m = list[mirrorTurn.i++ % list.length], body = car.userData.body;
  body.updateMatrixWorld(true);
  m.cam.position.copy(body.localToWorld(m.at.clone()));
  body.getWorldQuaternion(m.cam.quaternion);
  m.cam.rotateY(Math.PI + (m.side === "L" ? -0.22 : m.side === "R" ? 0.22 : 0));   // looking back, the door mirrors a little outwards
  m.cam.rotateX(-0.03);
  const shown = car.visible, auto = renderer.shadowMap.autoUpdate;
  car.visible = false; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(m.rt); renderer.render(scene, m.cam); renderer.setRenderTarget(null);
  car.visible = shown; renderer.shadowMap.autoUpdate = auto;
}

/** The soft contact shadow under a car, drawn here: darkest under the middle, fading out past the wheels (white = no shadow). */
let shadowTex = null;
function softShadowTexture() {
  if (shadowTex) return shadowTex;
  const c = document.createElement("canvas"); c.width = 128; c.height = 256;
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, 128, 256);
  g.filter = "blur(10px)";
  g.fillStyle = "rgba(20,20,22,0.85)";
  g.beginPath(); g.roundRect(26, 30, 76, 196, 30); g.fill();
  g.fillStyle = "rgba(0,0,0,0.5)";
  g.beginPath(); g.roundRect(36, 52, 56, 152, 24); g.fill();
  shadowTex = new THREE.CanvasTexture(c); shadowTex.colorSpace = THREE.SRGBColorSpace;
  return shadowTex;
}

function blobShadow(len, wid) {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(wid * 1.25, len * 1.15).rotateX(-Math.PI / 2), carMats.shadow);
  s.position.y = 0.04; s.renderOrder = 1;
  return s;
}

/** Builds the player's car. Returns a group whose userData.body slides/tilts and whose userData.wheels steer and spin. */
function buildPlayerCar(spec) {
  const g = new THREE.Group(), body = new THREE.Group();
  const model = modelInstance(templates[spec.model]);
  if (!spec.user) fitBadges(model, spec.name);
  body.add(model);
  g.add(body);
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  {                                      // a soft contact shadow baked from above (the Ferrari's own, stretched to fit other cars)
    const ao = new THREE.Mesh(new THREE.PlaneGeometry(spec.ao ? 2.62 : size.x * 1.16, spec.ao ? 5.2 : size.z * 1.15).rotateX(-Math.PI / 2),
      new THREE.MeshBasicMaterial({ map: (spec.ao ? new THREE.TextureLoader().load(MODEL_DIR + spec.ao) : softShadowTexture()), blending: THREE.MultiplyBlending,
        toneMapped: false, transparent: true, premultipliedAlpha: true, depthWrite: false }));
    ao.position.y = 0.02;
    ao.renderOrder = 2;
    g.add(ao);
  }

  // Indicators: the model's own amber lamps when it has them (split into left and right), else small lamps at the corners.
  const blinkers = { left: [], right: [] };
  const amberMeshes = [];
  model.traverse((o) => { if (o.isMesh && !Array.isArray(o.material) && /^(Lamp_Amber|Turn_Signal_LED)$/.test(o.material.name)) amberMeshes.push(o); });
  g.updateMatrixWorld(true);
  const sides = { left: [], right: [] };
  for (const o of amberMeshes) {                     // a lamp piece that crosses the middle can't flash one side only
    const box = new THREE.Box3().setFromObject(o), a = body.worldToLocal(box.min.clone()).x, b = body.worldToLocal(box.max.clone()).x;
    if (Math.min(a, b) < 0 && Math.max(a, b) > 0) { sides.left = sides.right = null; break; }
    sides[a + b < 0 ? "left" : "right"].push(o);
  }
  const ownLamps = sides.left?.length && sides.right?.length;
  if (ownLamps) for (const side of ["left", "right"]) {
    const mat = Object.assign(sides[side][0].material.clone(), { emissive: new THREE.Color("#ff8a00"), emissiveIntensity: 0 });
    for (const o of sides[side]) o.material = mat;
    blinkers[side].push({ set: (on) => { mat.emissiveIntensity = on ? 7 : 0; } });
  }
  const amber = new THREE.MeshBasicMaterial({ color: "#ffa21a", toneMapped: false });
  if (!ownLamps) for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), amber);
    lamp.scale.set(1.6, 0.8, 0.6);
    lamp.position.set(sx * size.x * 0.36, size.y * (sz < 0 ? 0.5 : 0.62), sz * (size.z / 2 - 0.08));   // width includes the mirrors
    lamp.visible = false;
    lamp.userData.lamp = true;
    body.add(lamp);
    blinkers[sx < 0 ? "left" : "right"].push({ lamp, set: (on) => { lamp.visible = on; } });
  }
  const { beam, tail } = makeBeams(size.z, !LOW_MEM && settings.quality === "ultra");
  body.add(beam, beam.target, tail);

  // This car's own copies of its paint and tail-lamp materials, so repainting and braking touch only it.
  const area = new Map(), own = new Map(), brakeMats = [];
  if (!spec.own) model.traverse((o) => {
    if (!o.isMesh) return;
    const name = o.material.name;
    if (/^Paint_|^Body_Color$|^LED_Red$|^Taillight_Glass$/.test(name)) {
      if (!own.has(o.material)) own.set(o.material, o.material.clone());
      o.material = own.get(o.material);
    }
    if (/^LED_Red$|^Taillight_Glass$/.test(name) && !brakeMats.includes(o.material)) brakeMats.push(o.material);
    if (/^Paint_|^Body_Color$/.test(name)) area.set(o.material, (area.get(o.material) || 0) + (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count));
  });
  let paint = [...area].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  if (paint) {                           // showroom paint on every car: deep colour under a mirror-smooth clear coat
    if (!paint.isMeshPhysicalMaterial) {
      const p = new THREE.MeshPhysicalMaterial({ name: paint.name, color: paint.color, map: paint.map, normalMap: paint.normalMap });
      model.traverse((o) => { if (o.isMesh && o.material === paint) o.material = p; });
      paint = p;
    }
    Object.assign(paint, { clearcoat: 1, clearcoatRoughness: 0.03, roughness: Math.min(paint.roughness, 0.35), metalness: Math.max(paint.metalness, 0.45) });
    if (!paint.normalMap) paintFinish(paint);
    paint.userData.factory = paint.color.clone();
  }
  const steeringWheel = rigSteeringWheel(model, spec.own ? OWN_CARS.get(spec.model)?.wheel : null);
  if (steeringWheel && !spec.own) steeringWheel.wheel = fitWheel(steeringWheel, spec.name);      // each car has a wheel of its own (your own cars keep theirs)
  const cluster = steeringWheel ? buildCluster(steeringWheel, model, body) : null;
  const mirrors = rigMirrors(model, body, size, spec.own);
  const wipers = rigWipers(model), openings = rigOpenings(model, spec.own ? OWN_CARS.get(spec.model)?.opens : undefined);
  hangMirrors(openings, mirrors);
  const lampParts = spec.own ? rigLamps(model, OWN_CARS.get(spec.model)?.lamps) : [];
  let eye = null;                                          // the driver's eyes, measured from the steering wheel, whichever side it is on
  if (spec.own && steeringWheel) { const p = steeringWheel.pivot.position; eye = new THREE.Vector3(-p.x, p.y + 0.25, -p.z + 0.5); }
  else if (steeringWheel) {                                // a wheel in the middle or on the right: sit behind it
    body.updateMatrixWorld(true);
    const p = body.worldToLocal(steeringWheel.pivot.getWorldPosition(new THREE.Vector3()));
    if (p.x > -0.15) eye = new THREE.Vector3(p.x, p.y + 0.25, p.z + 0.5);
  }
  if (["turnL", "turnR"].every((k) => lampParts.some((l) => l.kind === k))) for (const side of ["left", "right"]) { for (const b of blinkers[side]) b.lamp?.removeFromParent(); blinkers[side] = []; }
  // small lamps where the model has no lamp of its own to light
  const extra = [], addLamp = (kind, color, x, y, z) => {
    const l = new THREE.Mesh(new THREE.SphereGeometry(0.05, 10, 8), new THREE.MeshBasicMaterial({ color, toneMapped: false }));
    l.scale.set(1.8, 0.6, 0.35); l.position.set(x, y, z); l.visible = false; l.userData.lamp = true; body.add(l); extra.push({ kind, l });
  };
  if (spec.own) {
    model.updateMatrixWorld(true);
    const spots = new Map(), spot = (x, y, z) => { const k = [x > 0, z > 0].join(); if (!spots.has(k)) spots.set(k, lampSpot(model, x, y, z)); return spots.get(k); };
    const X = size.x * 0.33;
    for (const side of ["left", "right"]) for (const b of blinkers[side]) if (b.lamp) {       // indicators sit on the bodywork, not beside it
      const p = b.lamp.position, s = spot(-Math.sign(p.x) * X, p.z < 0 ? size.y * 0.5 : size.y * 0.6, -p.z);    // (the model is turned half round inside the car)
      if (s) p.set(-s.x, s.y, -s.z + Math.sign(p.z) * 0.015);
    }
    for (const sx of [-1, 1]) {
      const s = spot(sx * X, size.y * 0.6, -1);
      if (!s) continue;
      if (!lampParts.some((l) => l.kind === "brake")) addLamp("brake", "#ff1408", -s.x * 0.86, s.y, -s.z + 0.015);
      const front = spot(sx * X, size.y * 0.5, 1);
      if (front && !lampParts.some((l) => l.kind === "head")) addLamp("head", "#fff6e2", -front.x * 0.84, front.y, -front.z - 0.015);
      if (!lampParts.some((l) => l.kind === "reverse")) addLamp("reverse", "#fff4e0", -s.x * 0.72, s.y, -s.z + 0.015);
    }
  } else for (const sx of [-1, 1]) addLamp("reverse", "#fff4e0", sx * size.x * 0.24, size.y * 0.42, size.z / 2 - 0.04);
  const headMats = [];
  if (!spec.own) model.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^(Plate|License)$/.test(m.name) && m.map && !headMats.includes(m)) { m.emissive.set("#fff4e0"); m.emissiveMap = m.map; m.emissiveIntensity = m.userData.on = 0.22; m.needsUpdate = true; headMats.push(m); } });      // the little lamp over the number plate
  model.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^(LED|Projector_Glass|Bulb)$/.test(m.name) && !headMats.includes(m)) { m.userData.on = m.emissiveIntensity; headMats.push(m); } });
  g.userData = { mirrors, cluster, eye, wipers, openings, lampParts, extra, wipe: 0, beam, tail, blinkers, headMats, body, wheels: model.userData.wheels, wheelR: model.userData.wheelR, steeringWheel, spec, paint, brakeMats,
                 length: size.z, width: size.x, height: size.y, lastSpeed: 0 };
  paintCar(g, state.color);
  return g;
}

/** A one-piece copy of a model for when it is far away: the same shape, each part keeping its own colour, drawn in one go
    instead of ~90. Beyond 80 m the textures it lacks (badges, tread, dials) are smaller than a pixel. */
const farCarMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 });
function farCopy(model) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), rel = new THREE.Matrix4(), c = new THREE.Color(), parts = [];
  model.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || o.isSkinnedMesh || o.userData.badge) return;
    rel.multiplyMatrices(inv, o.matrixWorld);
    const src = o.geometry, g = new THREE.BufferGeometry();
    g.setAttribute("position", src.attributes.position.clone());
    if (src.attributes.normal) g.setAttribute("normal", src.attributes.normal.clone());
    g.setIndex(src.index ? src.index.clone() : [...Array(src.attributes.position.count).keys()]);
    g.applyMatrix4(rel);
    if (rel.determinant() < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 2]; ix[i + 2] = t; } }
    const m = o.material;
    c.copy(m.color || c.set(1, 1, 1));
    if (m.transparent && m.opacity < 0.8) c.multiplyScalar(0.12);              // glass reads as dark from far off
    if (m.emissive && m.emissiveIntensity > 0.5) c.add(m.emissive);
    const n = g.attributes.position.count, col = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) c.toArray(col, i * 3);
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    if (!g.attributes.normal) g.computeVertexNormals();
    parts.push(g);
  });
  const joined = parts.length ? mergeGeometries(parts, false) : null;
  if (!joined) return null;
  const mesh = new THREE.Mesh(joined, farCarMat);
  mesh.castShadow = mesh.receiveShadow = true;
  mesh.visible = false;
  return mesh;
}
/** Near cars in full detail, far ones as their one-piece copy (switching at about 80 m, with a little slack so it never flickers). */
function updateTrafficDetail() {
  for (const t of traffic) {
    const ud = t.mesh.userData;
    if (!ud.far) continue;
    const d = Math.hypot(t.x - camera.position.x, t.z - camera.position.z);
    const far = ud.isFar ? d > 75 : d > 85;
    if (far === ud.isFar) continue;
    ud.isFar = far;
    ud.far.visible = far;
    for (const o of ud.detail) o.visible = !far;
  }
}

/** A traffic vehicle: everyday cars, vans, trucks and a bus. */
function buildTrafficCar(i) {
  const name = TRAFFIC_MODELS[i % TRAFFIC_MODELS.length];
  const g = new THREE.Group(), model = modelInstance(trafficTemplates[name]);
  fitBadges(model, carName(name));
  const size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  g.add(model, blobShadow(size.z, size.x)); carGlow(g, size);
  g.userData = { length: size.z, width: size.x, wheels: model.userData.wheels, wheelR: model.userData.wheelR };
  const far = farCopy(model);
  if (far) { g.userData.detail = [...model.children]; g.userData.far = far; g.userData.isFar = false; model.add(far); }
  return g;
}

/* =====================================================================
   Scene
   ===================================================================== */
const stage = document.getElementById("stage");
let renderer, scene, camera, car;
let composer = null, lensPass = null, fxOn = true;   // camera-lens finish: glow, vignette, grain (P turns it off)
const FOG_RAW = new THREE.Color();                   // horizon colour before the film curve, for when the lens finish draws
const chunks = new Map();
const SUN_DIR = new THREE.Vector3(0.35, 0.12, -1).normalize();   // replaced by the sun found in the sky photo
const FOG = new THREE.Color("#6a4058");                             // replaced by the sky photo's horizon colour
let skyTex = null, sun = null;
const EXPOSURE = 0.55;

/** Turns the sunset photo so its sun sits ahead of the road, and reads the sun's direction and the horizon colour from it. */
function prepareSky(tex) {
  const { data, width: W, height: H } = tex.image, ch = data.length / (W * H);
  const f = data instanceof Uint16Array ? THREE.DataUtils.fromHalfFloat : (v) => v;
  let best = -1, bx = 0, by = 0;
  for (let y = 0; y < H / 2; y++) for (let x = 0; x < W; x += 2) {
    const k = (y * W + x) * ch, l = f(data[k]) + f(data[k + 1]) + f(data[k + 2]);
    if (l > best) { best = l; bx = x; by = y; }
  }
  const want = Math.atan2(-1, 0.35) / (Math.PI * 2) + 0.5;          // where the sun should be: ahead and a little right
  const shift = mod(Math.round(want * W - bx), W), copy = data.slice();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const from = (y * W + x) * ch, to = (y * W + ((x + shift) % W)) * ch;
    for (let c = 0; c < ch; c++) data[to + c] = copy[from + c];
  }
  tex.needsUpdate = true;
  const lat = Math.max(0.14, (0.5 - (by + 0.5) / H) * Math.PI), phi = (want - 0.5) * Math.PI * 2;   // keep shadows a sensible length
  SUN_DIR.set(Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat)).normalize();
  const row = Math.round(H * (0.5 - 0.012)), sum = [0, 0, 0];      // just above the horizon
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) sum[c] += f(data[(row * W + x) * ch + c]);
  // Fog is mixed in after the film curve and sRGB step, so apply both here to make distant hills melt into the real horizon.
  const film = (v) => { v *= EXPOSURE; v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); return Math.min(1, Math.max(0, v)); };
  const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  FOG.setRGB(srgb(film(sum[0] / W)), srgb(film(sum[1] / W)), srgb(film(sum[2] / W)));
  FOG_RAW.setRGB(sum[0] / W, sum[1] / W, sum[2] / W);
}

function initScene() {
  // Ask for the fast graphics chip first; some laptops with two chips refuse that, so fall back to the browser's own choice.
  try { renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" }); }
  catch { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "default" }); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(viewW(), viewH());
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;               // film-like response to bright skies and dark shade
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  stage.prepend(renderer.domElement);
  // The full-detail models need several GB of graphics memory. If the graphics chip runs out, say so instead of a black screen.
  // If the graphics chip runs out of memory, start again one step lighter instead of stopping:
  // full detail -> laptop version -> low graphics memory mode. Only if even that fails, say so.
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    state.paused = true;
    sessionStorage.setItem("rfr-crashed", "1");
    if (FULL_DETAIL) {
      sessionStorage.setItem("rfr-recovered", "Full detail needs more graphics memory than this computer has, so you're on the laptop version.");
      location.href = "./";
      return;
    }
    if (!LOW_MEM) {
      localStorage.setItem("rfr-lowmem", "1");
      sessionStorage.setItem("rfr-recovered", "Switched to low graphics memory mode so the game fits this computer. You can change it in the menu.");
      location.reload();
      return;
    }
    flashWarn("This computer's graphics ran out of memory even in low memory mode. Close other tabs and apps, then reload.", 600000);
    $("hudWarn").hidden = false;   // the HUD stops updating while paused, so show it now
  });

  scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(FOG, 0.0016);
  camera = new THREE.PerspectiveCamera(54, viewW() / viewH(), 0.1, 2500);

  // The photographed sunset (Poly Haven, CC0) is both the visible sky and the light that reflects off every surface.
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  scene.background = skyTex;
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(skyTex).texture;
  pmrem.dispose();
  scene.environmentIntensity = 0.8;

  // The low sun casts real shadows in a 140 m square that follows the car.
  sun = new THREE.DirectionalLight("#ffc89a", 3.2);
  sun.castShadow = true;
  const sh = FULL_DETAIL ? 4096 : LOW_MEM ? 1024 : 2048;
  sun.shadow.mapSize.set(sh, sh);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });   // a tighter square: crisper shadows
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight("#9fb0d8", "#3a3026", 0.35);
  scene.add(hemi);

  initLens();
  addEventListener("resize", () => {
    updateRotation();
    applyQuality();
    camera.aspect = viewW() / viewH();
    camera.updateProjectionMatrix();
  });
}

/** The picture as a camera would take it: bright lamps and the sun glow, edges darken, a faint grain, and
    a touch of colour fringing towards the corners. The scene is drawn in full light range first, so the glow
    comes from what is really bright, then the film curve is applied last. */
function initLens() {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  composer = new EffectComposer(renderer, target);
  composer.setPixelRatio(renderer.getPixelRatio());
  composer.setSize(viewW(), viewH());
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(viewW() / 2, viewH() / 2), 0.32, 0.55, 3.2));
  lensPass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uBlur: { value: 0 }, uPx: { value: new THREE.Vector2(1 / (viewW() * renderer.getPixelRatio()), 1 / (viewH() * renderer.getPixelRatio())) } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform sampler2D tDiffuse; uniform float uTime; uniform float uBlur; uniform vec2 uPx; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 0.0) * 43758.5453); }
      void main() {
        vec2 d = vUv - 0.5; float r2 = dot(d, d);
        float ca = 0.003 * r2;
        vec3 c = vec3(texture2D(tDiffuse, vUv - d * ca).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv + d * ca).b);
        // Contrast-adaptive sharpening: restore crisp edges lost to anti-aliasing, more where detail is soft, less on hard edges
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, uPx.y)).rgb, so = texture2D(tDiffuse, vUv - vec2(0.0, uPx.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(uPx.x, 0.0)).rgb, w = texture2D(tDiffuse, vUv - vec2(uPx.x, 0.0)).rgb;
        vec3 mn = min(c, min(min(n, so), min(e, w))), mx = max(c, max(max(n, so), max(e, w)));
        vec3 amp = sqrt(clamp(min(mn, 2.0 - mx) / max(mx, 1e-4), 0.0, 1.0));
        vec3 wt = -amp * 0.17;
        c = max((c + (n + so + e + w) * wt) / (1.0 + 4.0 * wt), 0.0);
        if (uBlur > 0.001) {                                                 // speed: the edges streak towards the centre
          vec3 acc = c;
          for (int i = 1; i <= 6; i++) acc += texture2D(tDiffuse, vUv - d * uBlur * float(i) / 6.0 * 0.05).rgb;
          c = mix(c, acc / 7.0, smoothstep(0.01, 0.12, r2));
        }
        c *= 1.0 - 0.42 * smoothstep(0.06, 0.55, r2);                        // vignette
        float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 517.0, vec2(12.9898, 78.233))) * 43758.5453);
        c *= 1.0 + (g - 0.5) * 0.03;                                         // film grain
        gl_FragColor = vec4(c, 1.0);
      }`,
  });
  composer.addPass(lensPass);
  composer.addPass(new OutputPass());
  setLens(true);
}
function setLens(on) {
  fxOn = on;
  // On screen the fog is mixed after the film curve; inside the lens finish it is mixed before it.
  if (scene?.fog) scene.fog.color.copy(on ? FOG_RAW : FOG);
}

/* =====================================================================
   World chunks: terrain, road, water, trees, rocks, houses, lamps
   ===================================================================== */
const mats = {}, geos = {};
/** A village fountain: a round stone basin with water in it, a column, an upper bowl spilling water all round, and a jet on top. */
function fountainParts() {
  const lathe = (pts, seg = 28) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
  return {
    basin: lathe([[0, 0], [2.6, 0], [2.7, 0.15], [2.7, 0.6], [2.45, 0.65], [2.4, 0.2], [0, 0.2]]),      // rim and floor
    water: new THREE.CircleGeometry(2.4, 32).rotateX(-Math.PI / 2).translate(0, 0.48, 0),
    column: lathe([[0.32, 0], [0.32, 1.6], [0.2, 1.7], [0.2, 1.75]], 16),
    bowl: lathe([[0, 1.75], [0.95, 1.8], [1.05, 1.95], [1.0, 2.0], [0.2, 1.88]], 24),
    curtain: new THREE.CylinderGeometry(1.0, 1.5, 1.5, 24, 1, true).translate(0, 1.25, 0),      // water spilling from the bowl
    jet: new THREE.CylinderGeometry(0.05, 0.2, 0.9, 12, 1, true).translate(0, 2.4, 0),
  };
}

const tmpColor = new THREE.Color(), WATER_BASE = new THREE.Color("#0f2a33");
function initWorldMaterials() {
  mats.terrain = terrainMaterial();
  const T = groundTex;
  mats.road = new THREE.MeshStandardMaterial({ map: T.asphalt_02_diff, normalMap: T.asphalt_02_nor, roughnessMap: T.asphalt_02_rough,
                                               color: "#b8b8b8", normalScale: new THREE.Vector2(0.8, 0.8) });
  // Real roads are not one even grey: tyres polish two darker tracks in each lane, oil drips down the middle of it,
  // crews leave darker repair patches, and dust collects at the edges. The road texture is 5 m across (uv.x * 5 = metres from centre).
  mats.road.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        float rh(float n) { return fract(sin(n * 91.345) * 47453.21); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
        float lat = vMapUv.x * 5.0, along = vMapUv.y * 5.0, al = abs(lat);
        float inLane = mod(al - 0.2, 3.6);                                        // metres across this lane (0 to 3.6)
        float tracks = smoothstep(0.42, 0.0, abs(inLane - 1.05)) + smoothstep(0.42, 0.0, abs(inLane - 2.55));
        float drip = smoothstep(0.35, 0.0, abs(inLane - 1.8)) * 0.6;
        float edge = smoothstep(10.2, 11.3, al);
        float slab = floor(along / 9.0), lane = floor((al - 0.2) / 3.6) + (lat < 0.0 ? 0.0 : 7.0);
        float patchOn = step(0.86, rh(slab * 2.0 + lane)) * step(abs(fract(along / 9.0) - 0.5), 0.27) * step(0.2, inLane) * step(inLane, 3.4) * step(al, 11.0);
        float wash = 0.88 + 0.24 * texture2D(map, vMapUv * 0.071 + 0.31).g;       // slow light/dark wash over hundreds of metres
        diffuseColor.rgb *= wash * (1.0 - 0.16 * tracks - 0.08 * drip - 0.28 * patchOn);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.12, 1.02) + 0.02, edge * 0.6);`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor *= 1.0 - 0.22 * tracks - 0.12 * patchOn;`);
  };
  mats.shoulder = new THREE.MeshStandardMaterial({ map: T.aerial_rocks_02_diff, normalMap: T.aerial_rocks_02_nor, color: "#a89a86",
                                                   roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 });
  mats.line = new THREE.MeshStandardMaterial({ color: "#d9d6cc", roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  mats.dash = new THREE.MeshStandardMaterial({ color: "#e0a63c", roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  mats.iron = new THREE.MeshStandardMaterial({ color: "#8f959b", roughness: 0.42, metalness: 0.8, side: THREE.DoubleSide });
  mats.tubeLamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.9, 2.5) });
  mats.tubeShade = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.22, 0.21, 0.2), transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  mats.tubeGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.075, 0.056, 0.034), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  mats.water = new THREE.MeshPhysicalMaterial({ color: "#0f2a33", roughness: 0.04, metalness: 0, normalMap: waveNormalMap(),
                                                normalScale: new THREE.Vector2(0.12, 0.12), envMapIntensity: 0.75 });
  mats.riverBed = mats.water.clone();               // the river: lake water drawn over the land it lies on
  Object.assign(mats.riverBed, { side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -40 });
  mats.trunk = new THREE.MeshStandardMaterial({ color: "#3a2a22", roughness: 0.9 });
  mats.leaf = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.9 });
  mats.post = new THREE.MeshStandardMaterial({ color: "#e6e6e6", roughness: 0.6 });
  mats.reflector = new THREE.MeshBasicMaterial({ color: "#ff7a2a" });
  mats.rock = new THREE.MeshStandardMaterial({ color: "#5b5163", roughness: 0.9 });
  const tiled = (name, rx, ry, extra = {}) => {
    for (const m of ["diff", "nor", "rough"]) T[`${name}_${m}`].repeat.set(rx, ry);
    return new THREE.MeshStandardMaterial({ map: T[`${name}_diff`], normalMap: T[`${name}_nor`], roughnessMap: T[`${name}_rough`], ...extra });
  };
  mats.wall = tiled("white_plaster_02", 3, 2);              // painted plaster, tinted per house
  mats.stone = tiled("plastered_stone_wall", 2, 1.5);       // older stone cottages
  mats.roof = tiled("clay_roof_tiles", 1, 1);
  mats.window = new THREE.MeshBasicMaterial({ color: "#ffffff" });   // per-house colour: warm light or dark glass
  mats.pole = new THREE.MeshStandardMaterial({ color: "#2a2c33", roughness: 0.5, metalness: 0.6 });
  mats.bulb = new THREE.MeshBasicMaterial({ color: "#ffd8a0" });

  mats.tunnel = mats.wall.clone(); Object.assign(mats.tunnel, { side: THREE.DoubleSide, envMapIntensity: 0.35, emissiveIntensity: 0.5 });
  mats.tunnel.color.set("#8d8a84"); mats.tunnel.emissive.set("#4a3a28");
  mats.portal = mats.stone.clone(); mats.portal.side = THREE.DoubleSide; mats.portal.color.setScalar(1.7);
  geos.railPost = new THREE.BoxGeometry(0.1, 0.8, 0.14).translate(0, 0.38, 0);
  geos.tubeLamp = new THREE.BoxGeometry(0.35, 0.1, 2.6);
  geos.trunk = new THREE.CylinderGeometry(0.25, 0.35, 2.4, 5).translate(0, 1.2, 0);
  geos.leaf = new THREE.ConeGeometry(2.2, 7, 7).translate(0, 5.6, 0);
  geos.post = new THREE.BoxGeometry(0.18, 1.0, 0.18).translate(0, 0.5, 0);
  geos.refl = new THREE.BoxGeometry(0.2, 0.16, 0.2).translate(0, 0.9, 0);
  geos.rock = new THREE.DodecahedronGeometry(1.6, 0);
  geos.wall = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  geos.grass = grassClump();
  // Flowers: a thin stem and a six-petal head, each flower its own colour
  const petal = new THREE.Shape();
  for (let k = 0; k <= 12; k++) { const a = (k / 12) * Math.PI * 2, rr = k % 2 ? 0.045 : 0.13; petal[k ? "lineTo" : "moveTo"](Math.cos(a) * rr, Math.sin(a) * rr); }
  geos.flowerHead = new THREE.ShapeGeometry(petal).rotateX(-Math.PI / 2).translate(0, 0.42, 0);
  geos.flowerStem = new THREE.CylinderGeometry(0.008, 0.012, 0.42, 4).translate(0, 0.21, 0);
  mats.flowerHead = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.6, side: THREE.DoubleSide, emissive: "#ffffff", emissiveIntensity: 0.08 });
  mats.flowerStem = new THREE.MeshStandardMaterial({ color: "#4f7a32", roughness: 0.8 });
  // Falling water: streaks that run downwards (moved every frame), for waterfalls and fountains
  {
    const c = document.createElement("canvas"); c.width = 64; c.height = 256;
    const x = c.getContext("2d");
    x.fillStyle = "rgba(200,225,240,0.55)"; x.fillRect(0, 0, 64, 256);
    for (let k = 0; k < 90; k++) {
      const px = Math.random() * 64, py = Math.random() * 256, len = 30 + Math.random() * 90, wd = 1 + Math.random() * 3;
      const gr = x.createLinearGradient(0, py, 0, py + len);
      gr.addColorStop(0, "rgba(255,255,255,0)"); gr.addColorStop(0.5, "rgba(255,255,255,0.9)"); gr.addColorStop(1, "rgba(255,255,255,0)");
      x.fillStyle = gr; x.fillRect(px, py, wd, len); x.fillRect(px, py - 256, wd, len);
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace;
    mats.fall = new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: 0.9, depthWrite: false, side: THREE.DoubleSide, color: "#dfeef6" });
    // for waterfalls: the same streaks, fading out at both sides and with a bright core down the middle
    const c2 = document.createElement("canvas"); c2.width = 128; c2.height = 256;
    const x2 = c2.getContext("2d");
    for (let k = 0; k < 4; k++) x2.drawImage(c, (k % 2) * 64, 0);
    x2.globalCompositeOperation = "source-over";
    const core = x2.createLinearGradient(0, 0, 128, 0);
    core.addColorStop(0.2, "rgba(255,255,255,0)"); core.addColorStop(0.5, "rgba(255,255,255,0.35)"); core.addColorStop(0.8, "rgba(255,255,255,0)");
    x2.fillStyle = core; x2.fillRect(0, 0, 128, 256);
    x2.globalCompositeOperation = "destination-in";
    const edge = x2.createLinearGradient(0, 0, 128, 0);
    edge.addColorStop(0, "rgba(0,0,0,0)"); edge.addColorStop(0.3, "rgba(0,0,0,1)"); edge.addColorStop(0.7, "rgba(0,0,0,1)"); edge.addColorStop(1, "rgba(0,0,0,0)");
    x2.fillStyle = edge; x2.fillRect(0, 0, 128, 256);
    for (let k = 0; k < 40; k++) {                     // ragged sides: bites taken out of the edges
      const yy = Math.random() * 256, hh = 10 + Math.random() * 30, ww = 8 + Math.random() * 22;
      x2.clearRect(Math.random() < 0.5 ? 0 : 128 - ww, yy, ww, hh);
    }
    const t2 = new THREE.CanvasTexture(c2);
    t2.wrapS = THREE.ClampToEdgeWrapping; t2.wrapT = THREE.RepeatWrapping; t2.colorSpace = THREE.SRGBColorSpace;
    const t3 = t.clone(); t3.needsUpdate = true;
    mats.river = new THREE.MeshBasicMaterial({ map: t3, transparent: true, opacity: 0.4, depthWrite: false, color: "#d8ecf4", side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -6, polygonOffsetUnits: -60 });
    mats.fallSheet = new THREE.MeshBasicMaterial({ map: t2, transparent: true, depthWrite: false, side: THREE.DoubleSide, color: "#e6f2f8" });
  }
  mats.peak = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85, flatShading: true });
  mats.hill = mats.peak.clone(); mats.hill.side = THREE.DoubleSide;
  geos.fountain = fountainParts();
  mats.grass = grassMaterial();
  geos.roof = hipRoof();
  geos.window = houseWindows();
  geos.pole = new THREE.CylinderGeometry(0.08, 0.1, 6, 6).translate(0, 3, 0);
  geos.bulb = new THREE.SphereGeometry(0.28, 8, 6).translate(0, 6.1, 0);
}
/** Ground that blends three photo textures (grass, rock, sand) by a per-vertex weight, sampled in world space so it never stretches. */
function terrainMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
  m.userData.snowAll = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSnowAll = m.userData.snowAll;
    Object.assign(sh.uniforms, { tG: { value: groundTex.aerial_grass_rock_diff }, tR: { value: groundTex.aerial_rocks_02_diff },
                                 tS: { value: groundTex.coast_sand_01_diff },
                                 nG: { value: groundTex.aerial_grass_rock_nor }, nR: { value: groundTex.aerial_rocks_02_nor }, nS: { value: groundTex.coast_sand_01_nor },
                                 rG: { value: groundTex.aerial_grass_rock_rough }, rR: { value: groundTex.aerial_rocks_02_rough }, rS: { value: groundTex.coast_sand_01_rough } });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 splat; attribute float snow; varying vec3 vSplat; varying vec3 vWPos; varying float vSnow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSplat = splat; vSnow = snow; vWPos = (modelMatrix * vec4(position, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform sampler2D tG, tR, tS, nG, nR, nS, rG, rR, rS; uniform float uSnowAll; varying vec3 vSplat; varying vec3 vWPos; varying float vSnow;
        // Each texture is read twice, at two sizes and turned against each other, and mixed by a slow wash: no repeating pattern.
        vec2 rot(vec2 p) { return vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8); }
        vec4 two(sampler2D t, vec2 p, float k) { return mix(texture2D(t, p), texture2D(t, rot(p) * 0.43 + 0.37), k); }`)
      .replace("#include <map_fragment>", `
        vec2 p = vWPos.xz;
        vec3 w = vSplat / max(vSplat.x + vSplat.y + vSplat.z, 1e-3);
        float big = dot(texture2D(tG, p / 61.0).rgb, vec3(0.333));            // large-scale variation hides tiling
        float k = smoothstep(0.25, 0.75, dot(texture2D(tR, p / 97.0).rgb, vec3(0.333)));
        vec3 g = two(tG, p / 8.0, k).rgb * (0.65 + 0.7 * big);
        vec3 r = two(tR, p / 11.0, k).rgb;
        vec3 s = two(tS, p / 5.0, k).rgb;
        diffuseColor.rgb *= g * w.x + r * w.y + s * w.z;
        float snowCover = smoothstep(0.05, 0.6, max(vSnow, uSnowAll) * (0.75 + 0.5 * dot(s, vec3(0.333))));   // the sand photo's grain breaks the snow up
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.95) * (0.9 + 0.2 * dot(g, vec3(0.333))), snowCover);
        vec3 tn = (two(nG, p / 8.0, k).xyz * w.x + two(nR, p / 11.0, k).xyz * w.y + two(nS, p / 5.0, k).xyz * w.z) * 2.0 - 1.0;
        float tr = two(rG, p / 8.0, k).g * w.x + two(rR, p / 11.0, k).g * w.y + two(rS, p / 5.0, k).g * w.z;`)
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n        roughnessFactor = clamp(tr, 0.45, 1.0);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {                                                    // the photo's own bumps, laid along the ground (it faces up)
          vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          nw = normalize(nw + vec3(tn.x, 0.0, -tn.y) * 0.9);
          normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);
        }`);
  };
  return m;
}

/** A tiling ripple normal map, drawn once, for the lake and the sea. */
function waveNormalMap() {
  const N = 256, c = document.createElement("canvas"); c.width = c.height = N;
  const x = c.getContext("2d"), img = x.createImageData(N, N), TAU = Math.PI * 2;
  const waves = [[3, 1, 1], [1, 4, 0.8], [7, 3, 0.45], [5, 9, 0.3], [13, 6, 0.2], [17, 19, 0.12]];
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    let dx = 0, dy = 0;
    for (const [a, b, amp] of waves) { const ph = TAU * (a * i + b * j) / N + a; const d = Math.cos(ph) * amp; dx += d * a; dy += d * b; }
    const n = new THREE.Vector3(-dx * 0.08, -dy * 0.08, 1).normalize(), k = (j * N + i) * 4;
    img.data[k] = (n.x * 0.5 + 0.5) * 255; img.data[k + 1] = (n.y * 0.5 + 0.5) * 255; img.data[k + 2] = (n.z * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
  }
  x.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}

/* Far forest: each Poly Haven conifer is photographed once from the side, then shown as two crossed cards.
   That looks like the real tree from a distance at a tiny fraction of the cost. */
const impostors = [];
const impostorsByKind = {};
function buildImpostors() {
  const list = [];
  for (const kind of ["conifer", "youngtree", "broadleaf", "bigtree", "deserttree", "palm"])
    for (const piece of pieces[kind] || []) list.push(Object.assign(piece, { kind }));
  if (!list.length) return;
  const studio = new THREE.Scene();
  studio.environment = scene.environment;
  const key = new THREE.DirectionalLight("#ffd6b0", 2.4);
  key.position.set(0.5, 0.7, 1);
  studio.add(key, new THREE.HemisphereLight("#9fb0d8", "#3a3026", 0.5));
  const oldClear = renderer.getClearAlpha();
  for (const piece of list) {
    const g = new THREE.Group();
    for (const pt of piece.parts) g.add(new THREE.Mesh(pt.geo, pt.mat));
    const size = new THREE.Box3().setFromObject(g).getSize(new THREE.Vector3());
    const hw = Math.max(size.x, size.z) / 2 * 1.02, h = size.y * 1.01;
    const cam = new THREE.OrthographicCamera(-hw, hw, h, 0, 0.1, 200);
    cam.position.set(0, 0, 100);
    const rt = new THREE.WebGLRenderTarget(256, Math.min(1024, Math.round(256 * h / (2 * hw))), { samples: 4 });
    rt.texture.generateMipmaps = true;
    rt.texture.minFilter = THREE.LinearMipmapLinearFilter;
    studio.add(g);
    renderer.setRenderTarget(rt);
    renderer.setClearColor(0x000000, 0);
    renderer.clear();
    renderer.render(studio, cam);
    renderer.setRenderTarget(null);
    studio.remove(g);
    // Two crossed vertical cards, standing on y = 0.
    const a = new THREE.PlaneGeometry(2 * hw, h).translate(0, h / 2, 0), b = a.clone().rotateY(Math.PI / 2);
    const geo = new THREE.BufferGeometry();
    for (const name of ["position", "normal", "uv"]) {
      const A = a.attributes[name].array, B = b.attributes[name].array, both = new Float32Array(A.length + B.length);
      both.set(A); both.set(B, A.length);
      geo.setAttribute(name, new THREE.BufferAttribute(both, a.attributes[name].itemSize));
    }
    const ia = a.index.array, idx = [...ia, ...Array.from(ia, (i) => i + a.attributes.position.count)];
    geo.setIndex(idx);
    const mat = new THREE.MeshBasicMaterial({ map: rt.texture, alphaTest: 0.45, side: THREE.DoubleSide });
    mat.onBeforeCompile = (sh) => {                       // tree tops sway, harder in a gale
      sh.uniforms.uWind = mats.grass.userData.time; sh.uniforms.uGust = mats.grass.userData.gust;
      sh.vertexShader = "uniform float uWind, uGust;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
        vec2 at = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
        float k = position.y * position.y * 0.0009 * (0.3 + uGust);
        transformed.x += sin(uWind * 1.1 + at.x * 0.07 + at.y * 0.05) * k; transformed.z += cos(uWind * 0.9 + at.y * 0.06) * k * 0.6;`);
    };
    const card = { geo, mat, kind: piece.kind };
    impostors.push(card);
    (impostorsByKind[piece.kind] ||= []).push(card);
  }
  renderer.setClearColor(0x000000, oldClear);
}

const SHARED = () => new Set([...impostors.map((m) => m.geo),...Object.values(geos), ...Object.values(geos.fountain || {}), ...Object.values(pieces).flat().flatMap((p) => p.parts.map((pt) => pt.geo))]);

/** A tuft of grass: 7 thin, tapering, bent blades. Normals point up so a tuft is lit like the ground under it. */
function grassClump() {
  const pos = [], uv = [], r = rng(99);
  for (let b = 0; b < 7; b++) {
    const a = r() * Math.PI * 2, d = r() * 0.16, h = 0.35 + r() * 0.45, w = 0.025 + r() * 0.02;
    const bx = Math.cos(a) * d, bz = Math.sin(a) * d, face = r() * Math.PI, lean = 0.12 + r() * 0.25;
    const fx = Math.cos(face) * w, fz = Math.sin(face) * w, lx = Math.cos(a) * lean, lz = Math.sin(a) * lean;
    const ring = (t, half) => [bx + lx * t * t + fx * half, h * t, bz + lz * t * t + fz * half];
    const rows = [0, 0.55, 1];
    for (let k = 0; k < 2; k++) {
      const t0 = rows[k], t1 = rows[k + 1], w0 = 1 - t0, w1 = 1 - t1;
      const A = ring(t0, -w0), B = ring(t0, w0), C = ring(t1, -w1), D = ring(t1, w1);
      pos.push(...A, ...B, ...C, ...B, ...D, ...C);
      uv.push(0, t0, 1, t0, 0, t1, 1, t0, 1, t1, 0, t1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(new Array(pos.length).fill(0).map((_, i) => (i % 3 === 1 ? 1 : 0)), 3));
  return g;
}
/** Grass: dark at the root, sun-bleached at the tips, swaying in the wind. */
function grassMaterial() {
  const m = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.95, side: THREE.DoubleSide });
  m.userData.time = { value: 0 }; m.userData.gust = { value: 0.7 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uWind = m.userData.time; sh.uniforms.uGust = m.userData.gust;
    sh.vertexShader = "uniform float uWind, uGust;\nvarying float vH;\n" + sh.vertexShader.replace("#include <begin_vertex>", `
      #include <begin_vertex>
      vH = uv.y;
      vec2 at = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
      float gust = sin(uWind * 1.3 + at.x * 0.05 + at.y * 0.04) * 0.5 + 0.5;
      float sway = (sin(uWind * 2.1 + at.x * 0.7 + at.y * 0.5) * 0.6 + gust * 0.9) * uv.y * uv.y * 0.13 * (0.5 + uGust * 0.7);
      transformed.x += sway; transformed.z += sway * 0.4;`);
    sh.fragmentShader = "varying float vH;\n" + sh.fragmentShader.replace("#include <color_fragment>", `
      #include <color_fragment>
      diffuseColor.rgb *= mix(vec3(0.22, 0.26, 0.12), vec3(0.78, 0.72, 0.42), vH);`);
  };
  return m;
}

/** A hipped roof over the unit house (walls 1 x 1 x 1 standing on y = 0), with eaves overhanging the walls. */
function hipRoof() {
  const e = 0.56, top = 1.38, ridge = 0.18, pos = [], uv = [];
  const A = [-e, 1, -e], B = [e, 1, -e], C = [e, 1, e], D = [-e, 1, e], R1 = [0, top, -ridge], R2 = [0, top, ridge];
  const tri = (p, q, r, uAxis) => {
    for (const v of [p, q, r]) { pos.push(...v); uv.push(v[uAxis] * 4, (v[1] - 1) * 7 + Math.abs(v[2 - uAxis]) * 2); }
  };
  tri(A, R1, B, 0);                         // the two small triangular ends
  tri(C, R2, D, 0);
  tri(B, R1, R2, 2); tri(B, R2, C, 2);      // the two long slopes
  tri(D, R2, R1, 2); tri(D, R1, A, 2);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** Rows of windows on all four walls of the unit house: two floors, three windows a side. */
function houseWindows() {
  const pos = [], idx = [];
  const quad = (pts) => { const b = pos.length / 3; pos.push(...pts.flat()); idx.push(b, b + 1, b + 2, b, b + 2, b + 3); };
  for (const [y0, y1] of [[0.36, 0.52], [0.66, 0.8]])
    for (const u of [-0.3, 0, 0.3]) {
      const a = u - 0.065, b = u + 0.065, o = 0.503;
      quad([[a, y0, o], [b, y0, o], [b, y1, o], [a, y1, o]]);
      quad([[b, y0, -o], [a, y0, -o], [a, y1, -o], [b, y1, -o]]);
      quad([[o, y0, b], [o, y0, a], [o, y1, a], [o, y1, b]]);
      quad([[-o, y0, a], [-o, y0, b], [-o, y1, b], [-o, y1, a]]);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setIndex(idx);
  return g;
}

/** A strip that follows the road, between lateral offsets a..b (m), raised by `lift`. */
function ribbon(z0, z1, a, b, lift, keep, step = 2) {
  const pos = [], idx = [], uv = [];
  for (let z = z0; z >= z1 - 0.001; z -= step) {
    const x = roadX(z), y = roadY(z) + lift;
    const dx = roadX(z - 0.5) - roadX(z + 0.5), len = Math.hypot(dx, 1);
    const nx = 1 / len, nz = dx / len;
    pos.push(x + nx * a, y, z + nz * a, x + nx * b, y, z + nz * b);
    uv.push(a / 5, -z / 5, b / 5, -z / 5);                          // texture repeats every 5 m
  }
  const rows = pos.length / 6;
  for (let i = 0; i < rows - 1; i++) {
    if (keep && !keep(z0 - i * step)) continue;
    const p = i * 2;
    idx.push(p, p + 1, p + 2, p + 1, p + 3, p + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}


/* Iron crash barriers along both edges of the whole road: a W-shaped beam on posts. */
function buildRails(group, z0, z1) {
  const shape = [[0.07, 0.42], [-0.02, 0.48], [-0.02, 0.54], [0.07, 0.6], [-0.02, 0.66], [-0.02, 0.72], [0.07, 0.78]], pos = [], idx = [];
  const posts = new THREE.InstancedMesh(geos.railPost, mats.iron, 110), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let n = 0;
  for (const side of [-1, 1]) {
    const from = pos.length / 3;
    let rows = 0;
    for (let z = z0; z >= z1 - 0.001; z -= 2, rows++) {
      const yaw = roadYaw(z), co = Math.cos(yaw), si = Math.sin(yaw), at = (a) => [roadX(z) + co * a, z - si * a];
      for (const [o, y] of shape) { const [x, zz] = at(side * (RAIL + o)); pos.push(x, roadY(z) + y, zz); }
      if (rows % 2 === 0 && n < 110) { const [x, zz] = at(side * (RAIL + 0.15)); posts.setMatrixAt(n++, m.compose(new THREE.Vector3(x, roadY(z), zz), q.setFromAxisAngle(up, yaw), one)); }
    }
    for (let r = 0; r < rows - 1; r++) for (let k = 0; k < shape.length - 1; k++) {
      const a = from + r * shape.length + k, b = a + shape.length;
      if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const beam = new THREE.Mesh(g, mats.iron);
  beam.castShadow = beam.receiveShadow = true;
  posts.count = n; posts.computeBoundingSphere();
  group.add(beam, posts);
}

/* One tunnel in every stretch of scenery: the road runs through a rocky hill, lit by two rows of lamps. */
const TUNNEL = 78, HILL_W = 34, TUBE_W = 13, TUBE_WALL = 3.6, TUBE_ARCH = 5.2;      // half length, half width of the hill and of the tube, wall and arch heights (m)
function tunnelIn(i) { const d = mod((i + 0.5) * CHUNK + BIOME_OFFSET, BIOME_LEN) - BIOME_LEN * 0.7; return d >= -CHUNK / 2 && d < CHUNK / 2; }
function tunnelAt(z, pad = 0) { const i = Math.floor(-z / CHUNK); return tunnelIn(i) && Math.abs(z + (i + 0.5) * CHUNK) < TUNNEL + pad; }
const inHill = (x, z) => tunnelAt(z, 8) && Math.abs(across(x, z)) < HILL_W + 3;
function buildTunnel(group, zMid) {
  const point = (z, a, y) => { const yaw = roadYaw(z); return [roadX(z) + Math.cos(yaw) * a, roadY(z) + y, z - Math.sin(yaw) * a]; };
  const mesh = (pos, uv, col, rows, cols, mat) => {
    const idx = [], g = new THREE.BufferGeometry();
    for (let r = 0; r < rows - 1; r++) for (let k = 0; k < cols - 1; k++) { const a = r * cols + k, b = a + cols; idx.push(a, a + 1, b, a + 1, b + 1, b); }
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    if (uv) g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    if (col) g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = true; group.add(m);
  };
  // the tube: straight walls, then an arch
  const arch = [[-TUBE_W, -0.3]];
  for (let k = 0; k <= 16; k++) { const t = Math.PI * (1 - k / 16); arch.push([Math.cos(t) * TUBE_W, TUBE_WALL + Math.sin(t) * TUBE_ARCH]); }
  arch.push([TUBE_W, -0.3]);
  const zs = []; for (let k = 0; k <= 40; k++) zs.push(zMid + TUNNEL - k * TUNNEL / 20);
  {
    const pos = [], uv = [], ends = [zs[0] + 1.3, ...zs, zs[40] - 1.3];
    for (const z of ends) { let s = 0; arch.forEach(([a, y], k) => { if (k) s += Math.hypot(a - arch[k - 1][0], y - arch[k - 1][1]); pos.push(...point(z, a, y)); uv.push(z / 15, s / 10); }); }
    mesh(pos, uv, null, ends.length, arch.length, mats.tunnel);
  }
  // the hill over it, in this landscape's rock, with grass or snow on top
  const COLS = 25, across_ = [...Array(COLS).keys()].map((k) => -HILL_W + 2 * HILL_W * k / (COLS - 1)), tops = [];
  {
    const pos = [], col = [], c = new THREE.Color(), green = new THREE.Color(0.06, 0.1, 0.035);
    for (const z of zs) {
      const rt = P3(z, "rockTint"), snowy = P(z, "snow"), sandy = P(z, "sandy"), row = [];
      across_.forEach((a, k) => {
        const [x, , zz] = point(z, a, 0), land = ground(x, zz) - roadY(z), e = Math.abs(a) / HILL_W;
        const bump = Math.sin(z * 0.31 + a * 0.5) * 0.8 + Math.sin(z * 0.13 - a * 0.27) * 1.3 + Math.sin(z * 0.71 + a * 0.9) * 0.4;
        let y = 13.5 * (1 - Math.pow(e, 3)) + bump * (1 - Math.pow(e, 6));
        if (Math.abs(a) < TUBE_W + 3) y = Math.max(y, TUBE_WALL + TUBE_ARCH + 1.2);
        y = k === 0 || k === COLS - 1 ? land - 2 : Math.max(y, land - 1);
        row.push(y); pos.push(...point(z, a, y));
        c.setRGB(0.16 * rt[0], 0.148 * rt[1], 0.138 * rt[2]).multiplyScalar(0.7 + 0.6 * (0.5 + 0.5 * Math.sin(y * 1.7 + z * 0.9)));
        if (snowy > 0.3) c.lerp(tmpColor.setRGB(0.8, 0.84, 0.9), smooth(5, 10, y));
        else c.lerp(green, smooth(7, 12, y) * 0.8 * (1 - sandy));
        col.push(c.r, c.g, c.b);
      });
      tops.push(row);
    }
    mesh(pos, null, col, zs.length, COLS, mats.hill);
  }
  // the stone face at each end, with the opening cut out
  for (const [z, row] of [[zs[0], tops[0]], [zs[40], tops[40]]]) {
    const s = new THREE.Shape(), low = Math.min(row[0], row[COLS - 1], -1);
    s.moveTo(across_[0], low); across_.forEach((a, k) => s.lineTo(a, row[k])); s.lineTo(across_[COLS - 1], low); s.closePath();
    const h = new THREE.Path(); arch.forEach(([a, y], k) => h[k ? "lineTo" : "moveTo"](a, y)); h.closePath(); s.holes.push(h);
    const g = new THREE.ShapeGeometry(s), p = g.attributes.position, uv = g.attributes.uv;
    for (let k = 0; k < p.count; k++) { const a = p.getX(k), y = p.getY(k); uv.setXY(k, a / 9, y / 7); p.setXYZ(k, ...point(z, a, y)); }
    g.computeVertexNormals();
    const face = new THREE.Mesh(g, mats.portal); face.castShadow = face.receiveShadow = true; group.add(face);
  }
  // lamps, and the warm light they throw on the road
  const lamp = new THREE.InstancedMesh(geos.tubeLamp, mats.tubeLamp, 40), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let n = 0;
  for (let z = zMid + TUNNEL - 4; z > zMid - TUNNEL && n < 39; z -= 8) for (const a of [-6, 6])
    lamp.setMatrixAt(n++, m.compose(new THREE.Vector3(...point(z, a, TUBE_WALL + TUBE_ARCH * Math.sqrt(1 - (a / TUBE_W) ** 2) - 0.12)), q.setFromAxisAngle(up, roadYaw(z)), one));
  lamp.count = n; lamp.computeBoundingSphere();
  const floor = ribbon(zMid + TUNNEL, zMid - TUNNEL, -RAIL, RAIL, 0.05), shade = new THREE.Mesh(floor, mats.tubeShade), glow = new THREE.Mesh(floor, mats.tubeGlow);
  shade.renderOrder = -2; glow.renderOrder = -1;                      // no sun in here, whatever the distance: first the shade, then the lamps' light
  group.add(lamp, shade, glow);
}

function buildChunk(i) {
  const group = new THREE.Group();
  // Solid things the car can't drive through (circles {x,z,r} and boxes {x,z,hw,hd,yaw}), and sights Journey looks for.
  const solid = [], wonders = [];
  group.userData.solid = solid; group.userData.wonders = wonders;
  const addSolid = (c) => {
    const off = Math.abs(across(c.x, c.z)) - ROAD_W / 2;
    c.r = Math.min(c.r, off - 2.5);
    if (c.r >= 0.2) solid.push(c);
  };
  const z0 = -i * CHUNK, z1 = -(i + 1) * CHUNK, zMid = (z0 + z1) / 2, midX = roadX(zMid);
  const r = rng(i * 31 + 7);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), col = new THREE.Color();

  // Terrain
  const W = 640, tg = new THREE.PlaneGeometry(W, CHUNK, 96, 34).rotateX(-Math.PI / 2);
  const p = tg.attributes.position, colors = [], splat = [], snowA = [];
  const tint = new THREE.Color(), dryTint = new THREE.Color("#d8c08a");
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k) + midX, z = p.getZ(k) + zMid, h = ground(x, z);
    p.setXYZ(k, x, h, z);
  }
  tg.computeVertexNormals();
  const nrm = tg.attributes.normal;
  for (let k = 0; k < p.count; k++) {
    const x = p.getX(k), z = p.getZ(k), rel = p.getY(k) - roadY(z), steep = 1 - nrm.getY(k);
    const rock = Math.max(smooth(0.12, 0.3, steep), smooth(22, 45, rel)) * (1 - smooth(-1.2, -3.5, rel));   // steep slopes and high ground
    const sand = Math.min(1 - rock * 0.6, Math.max(smooth(-1.2, -3.5, rel), P(z, "sandy")));                // shores; whole deserts
    const grass = Math.max(0, 1 - sand - rock);
    splat.push(grass, rock, sand);
    const lt = P3(z, "tint");
    tint.setRGB(1, 1, 1).lerp(dryTint, smooth(-2, 16, rel) * 0.35 * (0.5 + 0.5 * Math.sin(x * 0.02 + z * 0.013)));   // drier, yellower grass up the hills
    colors.push(tint.r * lt[0], tint.g * lt[1], tint.b * lt[2]);
    snowA.push(P(z, "snow") * (1 - smooth(0.3, 0.55, steep) * 0.6));          // snow everywhere but the steepest rock
  }
  tg.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  tg.setAttribute("splat", new THREE.Float32BufferAttribute(splat, 3));
  tg.setAttribute("snow", new THREE.Float32BufferAttribute(snowA, 1));
  const terrain = new THREE.Mesh(tg, mats.terrain);
  terrain.receiveShadow = true;
  group.add(terrain);

  // Grass tufts along both verges, thinning out away from the road; none on sand, rock, water or tarmac.
  {
    const N = FULL_DETAIL ? 14000 : LOW_MEM ? 5000 : 9000, grass = new THREE.InstancedMesh(geos.grass, mats.grass, N);
    const share = Math.max(0, Math.min(1.4, P(zMid, "grassN")));
    let n = 0;
    for (let k = 0; k < N * 3 && n < N; k++) {
      const z = z0 + (z1 - z0) * r(), side = r() < 0.5 ? -1 : 1, off = ROAD_W / 2 + 0.7 + Math.pow(r(), 2.2) * 45;
      const x = roadX(z) + side * wide(z) * off, h = ground(x, z), rel = h - roadY(z);
      if (rel < -1.0 || rel > 20 || inHill(x, z)) continue;                                                // shore, lake, sea, high rock
      if (Math.abs(ground(x + 1.5, z) - h) > 0.9 || Math.abs(ground(x, z + 1.5) - h) > 0.9) continue;   // too steep
      if (P(z, "village") > 0.5 && off > 9) continue;                                      // gardens stop at the houses
      const sc = 0.7 + r() * 0.8;
      q.setFromAxisAngle(v.set(0, 1, 0), r() * Math.PI * 2);
      m4.compose(v.set(x, h - 0.03, z), q, s.set(sc, sc * (0.8 + r() * 0.5), sc));
      grass.setMatrixAt(n, m4);
      const gh = P3(z, "grassHSL");
      col.setHSL(gh[0] + r() * 0.06, gh[1] + r() * 0.2, gh[2] + r() * 0.25);
      grass.setColorAt(n++, col);
    }
    grass.count = Math.round(n * Math.min(1, share));
    grass.receiveShadow = true;
    grass.frustumCulled = false;
    group.add(grass);
    group.userData.grass = grass;
  }

  // Road with edge lines and centre dashes
  const road = new THREE.Mesh(ribbon(z0, z1, -ROAD_W / 2, ROAD_W / 2, 0.02), mats.road);
  road.receiveShadow = true;
  group.add(road);
  const shoulderMat = mats.shoulder.clone();        // gravel in this landscape's colour: red dust in the desert, snow on the pass
  shoulderMat.color.multiply(new THREE.Color(...P3(zMid, "shoulder")));
  shoulderMat.userData.chunkOwned = true;
  for (const side of [-1, 1]) {           // loose gravel where the tarmac ends, before the grass
    const sh = new THREE.Mesh(ribbon(z0, z1, side < 0 ? -ROAD_W / 2 - 1.3 : ROAD_W / 2, side < 0 ? -ROAD_W / 2 : ROAD_W / 2 + 1.3, 0.0), shoulderMat);
    sh.receiveShadow = true;
    group.add(sh);
  }
  group.add(new THREE.Mesh(ribbon(z0, z1, -ROAD_W / 2 + 0.25, -ROAD_W / 2 + 0.4, 0.04), mats.line));
  group.add(new THREE.Mesh(ribbon(z0, z1, ROAD_W / 2 - 0.4, ROAD_W / 2 - 0.25, 0.04), mats.line));
  for (const a of [-0.18, 0.06]) group.add(new THREE.Mesh(ribbon(z0, z1, a, a + 0.12, 0.04), mats.dash));                  // double line between the two directions
  for (const k of [-2, -1, 1, 2]) {                                                                                      // broken lines between lanes
    const a = Math.sign(k) * (LANE + (Math.abs(k) - 0.5) * LANE_W);
    group.add(new THREE.Mesh(ribbon(z0, z1, a - 0.07, a + 0.07, 0.04, (z) => Math.floor(-z / 4) % 3 === 0), mats.line));
  }
  buildRails(group, z0, z1);
  if (tunnelIn(i)) buildTunnel(group, zMid);

  // Lake (left) and sea (right)
  if (maxP(z0, z1, "lakeL") > 0) group.add(new THREE.Mesh(ribbon(z0, z1, -900, -ROAD_W / 2 - 3.7, -3, null, 10), mats.water));
  if (maxP(z0, z1, "seaR") > 0) group.add(new THREE.Mesh(ribbon(z0, z1, ROAD_W / 2 + 3.7, 1200, -4, null, 10), mats.water));
  if (maxP(z0, z1, "seaL") > 0) group.add(new THREE.Mesh(ribbon(z0, z1, -1200, -ROAD_W / 2 - 3.7, -4, null, 10), mats.water));

  const village = maxP(z0, z1, "village");
  const underwater = (x, z) => inHill(x, z) || ground(x, z) < roadY(z) - 2.6;      // nothing grows or stands there (nor inside a tunnel's hill)
  // The village square: chosen first, so houses, trees and rocks all keep clear of its fountain
  let square = null;
  if (P(zMid, "fountain") > 0.6) {
    const z = zMid + (r() - 0.5) * 80, side = r() < 0.5 ? -1 : 1, x = roadX(z) + side * wide(z) * (ROAD_W / 2 + 9 + r() * 4);
    if (!underwater(x, z)) square = { x, z };
  }
  const inSquare = (x, z) => square && Math.hypot(x - square.x, z - square.z) < 9;

  /** Places copies of a whole Poly Haven prop. spots: [x, y, z, yaw, scale]. */
  const props = (kind, spots) => {
    const list = pieces[kind];
    if (!list || !spots.length) return;
    const per = list.map(() => []);
    spots.forEach((sp, j) => per[j % list.length].push(sp));
    const run = kind === "barrier" ? 16 : 1e9;                     // a barrier row comes in 25 m sections
    list.forEach((piece, k) => {
      for (let a = 0; a < per[k].length; a += run) {
        const spotsHere = per[k].slice(a, a + run);
        for (const part of piece.parts) {
          const im = new THREE.InstancedMesh(part.geo, part.mat, spotsHere.length);
          spotsHere.forEach(([x, y, z, yaw, sc], j) => {
            q.setFromAxisAngle(v.set(0, 1, 0), yaw);
            im.setMatrixAt(j, m4.compose(s.set(x, y, z), q, v.set(sc, sc, sc)));
          });
          im.computeBoundingSphere();
          im.castShadow = part.mat !== GLOW;
          im.receiveShadow = true;
          if (kind === "barrier") {
            part.far ||= farShape(part.geo);
            im.userData.lod = { near: part.geo, far: part.far, c: im.boundingSphere.center.clone() };
            im.userData.keep = true;                                  // both shapes are shared by every section
            lodMeshes.add(im);
          }
          group.add(im);
        }
      }
    });
    const rr = { lamp: 0.3, hydrant: 0.3, bench: 0.6 }[kind];          // barriers are a rail, handled on their own
    if (rr) for (const [x, , z] of spots) addSolid({ x, z, r: rr });
  };
  // Reflector posts behind the barrier in the country, street lamps in the village
  const posts = new THREE.InstancedMesh(geos.post, mats.post, 32), refl = new THREE.InstancedMesh(geos.refl, mats.reflector, 32);
  const lamps = [];
  let nP = 0;
  for (let z = z0 - 12.5; z > z1; z -= 25) {
    const inVillage = P(z, "village") > 0.5, seaSide = (side) => P(z, side > 0 ? "seaR" : "seaL") > 0.5;
    if (tunnelAt(z, 4)) continue;
    for (const side of [-1, 1]) {
      if (inVillage) { if (Math.floor(-z / 25) % 2 === (side > 0 ? 0 : 1)) lamps.push([roadX(z) + side * wide(z) * (ROAD_W / 2 + 2.2), roadY(z), z, 0, 1.3]); }
      else if (!seaSide(side) && nP < 32) {
        m4.makeTranslation(roadX(z) + side * wide(z) * (ROAD_W / 2 + 1.2), roadY(z), z);
        posts.setMatrixAt(nP, m4); refl.setMatrixAt(nP, m4); nP++;
      }
    }
  }
  posts.count = refl.count = nP;
  posts.castShadow = true;
  group.add(posts, refl);
  props("lamp", lamps);
  if (lamps.length) group.add(streetPools(lamps.map(([x, , z]) => { const side = Math.sign(roadX(z) - x), px = x + side * 3; return [px, roadY(z), z]; })));

  // The wider forest — dense in the forest, sparse in the village, none in water.
  // Each tree is a picture of a real Poly Haven conifer on two crossed cards (see buildImpostors).
  const nTrees = Math.round(P(zMid, "trees")), nMountain = Math.round(P(zMid, "mtnTrees") * 1.5 * (LOW_MEM ? 0.5 : 1)), treeTint = P3(zMid, "treeTint");
  const kinds = impostors.length ? impostors : [{ geo: geos.leaf, mat: mats.leaf }];
  const perTree = kinds.map(() => []), perFar = kinds.map(() => []);
  /** Which tree cards suit this spot: each landscape has its own mix of kinds. */
  const cardFor = (z) => {
    const mix = BIOMES[biomeIndex(z)].forest || { conifer: 3, youngtree: 1 };
    let total = 0; for (const k in mix) if (impostorsByKind[k]) total += mix[k];
    let pickW = r() * total;
    for (const k in mix) { const list = impostorsByKind[k]; if (!list) continue; if ((pickW -= mix[k]) <= 0) return kinds.indexOf(list[Math.floor(r() * list.length)]); }
    return Math.floor(r() * kinds.length);
  };
  const plant = (x, z, small) => {
    // every tree a different size and shape: young and old, slim and broad, some leaning a little
    const age = Math.pow(r(), small ? 1.6 : 0.8), sc = 0.45 + age * 1.15, stretch = 0.75 + r() * 0.6, broad = 0.85 + r() * 0.4;
    const turn = r() * Math.PI, shade = r(), pick = cardFor(z);
    q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.08, turn, (r() - 0.5) * 0.08));
    (small ? perFar : perTree)[pick].push([new THREE.Matrix4().compose(new THREE.Vector3(x, ground(x, z) - 0.3, z), q.clone(), new THREE.Vector3(sc * broad, sc * stretch, sc * broad)), shade]);
    addSolid({ x, z, r: 0.3 + 0.2 * sc * broad });                  // its trunk
  };
  for (let t = 0; t < nTrees; t++) {                           // woods near the road
    const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1;
    const x = roadX(z) + side * wide(z) * (ROAD_W / 2 + 14 + Math.pow(r(), 1.5) * 180);
    if (underwater(x, z) || inSquare(x, z)) { r(); continue; }
    plant(x, z, false);
  }
  for (let t = 0; t < nMountain; t++) {                        // dense forest up the mountainsides, thinning out towards the rocky tops
    const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1, d = 60 + r() * 250, x = roadX(z) + side * wide(z) * (ROAD_W / 2 + d);
    const h = ground(x, z), rel = h - roadY(z), slope = Math.abs(ground(x + 3, z) - h) + Math.abs(ground(x, z + 3) - h);
    if (underwater(x, z) || slope > 7.5 || rel > 105 + 30 * P(z, "snow") || r() > 1.3 - rel / 130) continue;   // not on sheer rock, thinning towards the tops
    plant(x, z, true);
  }
  for (const [list, shadow] of [[perTree, true], [perFar, false]]) kinds.forEach((kind, k) => {
    if (!list[k].length) return;
    const im = new THREE.InstancedMesh(kind.geo, kind.mat, list[k].length);
    list[k].forEach(([mm, shade], j) => { im.setMatrixAt(j, mm); im.setColorAt(j, col.setRGB(...treeTint).multiplyScalar(0.75 + shade * 0.35)); });   // landscape colour, each tree a little brighter or darker
    im.castShadow = shadow;                                    // the mountain forests are far past the shadows' reach
    im.computeBoundingSphere();
    group.add(im);
  });

  // Photo-scanned roadside scenery (Poly Haven). Kept in its own group so far-off chunks can skip drawing it.
  const detail = new THREE.Group();
  group.add(detail);
  group.userData.detail = detail;
  const n = (key) => Math.round(P(zMid, key));
  /** Scatters n copies of a scenery kind: `near`..`far` metres from the road edge, scaled `lo`..`hi`, sunk by `sink` of their height. */
  const hero = new THREE.Group();          // the heaviest models (young trees, fallen logs) only draw close by
  group.add(hero);
  group.userData.hero = hero;
  // opts.seaSide: only on a side with sea; opts.wet: may stand in the water, resting at sea level; opts.tint: a landscape colour setting.
  const scatter = (kind, n, near, far, lo, hi, sink = 0, tilt = 0, opts = {}) => {
    const into = HEAVY.has(kind) ? hero : detail;
    const list = pieces[kind];
    if (!list || n <= 0) return;
    const per = list.map(() => []);
    for (let t = 0; t < n; t++) {
      const z = z0 - r() * CHUNK, coin = r() < 0.5 ? -1 : 1, d = near + Math.pow(r(), 1.4) * (far - near);
      const side = opts.seaSide ? (P(z, "seaR") >= P(z, "seaL") ? (P(z, "seaL") > 0.5 ? coin : 1) : -1) : coin;
      const x = roadX(z) + side * wide(z) * (ROAD_W / 2 + d), sc = lo + r() * (hi - lo), pick = Math.floor(r() * list.length);
      const yaw = opts.alongRoad ? roadYaw(z) + Math.PI / 2 + (r() - 0.5) * 0.4 + (coin > 0 ? Math.PI : 0) : r() * Math.PI * 2;   // long cliffs run beside the road
      q.setFromEuler(new THREE.Euler((r() - 0.5) * tilt, yaw, (r() - 0.5) * tilt));
      if ((!opts.wet && underwater(x, z)) || inSquare(x, z)) continue;
      const y = opts.wet ? Math.max(ground(x, z), roadY(z) - 4) : ground(x, z);
      per[pick].push([new THREE.Matrix4().compose(new THREE.Vector3(x, y - sink * sc, z), q.clone(), new THREE.Vector3(sc, sc, sc)), opts.tint ? P3(z, opts.tint) : null]);
      const cr = colliderRadius(kind, list[pick], sc);
      if (cr) addSolid({ x, z, r: cr });
    }
    list.forEach((piece, k) => {
      if (!per[k].length) return;
      for (const part of piece.parts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, per[k].length);
        per[k].forEach(([mm, tint], j) => { im.setMatrixAt(j, mm); if (tint) im.setColorAt(j, col.setRGB(...tint)); });
        im.computeBoundingSphere();
        im.castShadow = FULL_DETAIL || !HEAVY.has(kind);   // the laptop version skips shadows from the heaviest models
        im.receiveShadow = true;
        into.add(im);
      }
    });
  };
  scatter("rock", n("rock"), 4.5, 70, 1.2, 3.2, 0.15, 0.4, { tint: "rockTint" });
  scatter("boulder", n("boulder"), 7, 90, 1.2, 2.6, 0.2, 0.3, { tint: "rockTint" });
  scatter("log", n("log"), 5.5, 40, 1, 1.4, 0.1);
  scatter("bush", n("bush"), 1.5, 50, 1.6, 3, 0.05, 0, { tint: "leafTint" });
  scatter("fern", n("fern"), 1.2, 32, 1.3, 2.2, 0, 0, { tint: "leafTint" });
  scatter("sapling", n("sapling"), 5, 40, 3.5, 6, 0, 0, { tint: "treeTint" });
  // Full-size Poly Haven trees, cliffs and rock shelves (real-world scale)
  scatter("conifer", n("conifer"), 7, 45, 0.85, 1.15, 0.02, 0, { tint: "treeTint" });
  scatter("youngtree", n("youngtree"), 6.5, 40, 0.8, 1.2, 0.02, 0, { tint: "treeTint" });
  scatter("broadleaf", n("broadleaf"), 7, 50, 1, 1.6, 0.02, 0, { tint: "leafTint" });
  scatter("coastrock", n("coastrock"), 10, 80, 0.8, 1.2, 0.3, 0, { seaSide: true, wet: true });
  scatter("cliff", n("cliff"), 55, 130, 0.9, 1.3, 0.3, 0, { seaSide: true, wet: true, alongRoad: true });
  scatter("cliff", n("canyonCliff"), 24, 70, 0.8, 1.2, 0.25, 0, { alongRoad: true, tint: "rockTint" });   // canyon walls
  scatter("wildflower", n("wildflower"), 1, 28, 1.1, 1.8);
  scatter("shrub2", n("shrub2"), 1.5, 40, 1, 1.7, 0.03, 0, { tint: "leafTint" });
  scatter("moss", n("moss"), 2, 30, 1.2, 2.2, 0.02);
  scatter("succulent", n("succulent"), 1.5, 30, 1, 1.7);
  scatter("stump", n("stump"), 5.5, 40, 1, 1.3, 0.05);
  scatter("deserttree", n("deserttree"), 8, 60, 0.9, 1.3, 0.02, 0, { tint: "leafTint" });
  scatter("bigtree", n("bigtree"), 10, 70, 0.9, 1.25, 0.02, 0, { tint: "leafTint" });
  scatter("palm", n("palm"), 7, 45, 1.1, 1.6, 0.02);
  scatter("rockface", n("rockface"), 30, 95, 0.8, 1.2, 0.3, 0, { tint: "rockTint" });

  // Flowers in clumps along the verges and across the meadows
  {
    const want = Math.round(P(zMid, "flowers") * (LOW_MEM ? 0.5 : 1));
    if (want > 0) {
      const heads = new THREE.InstancedMesh(geos.flowerHead, mats.flowerHead, want), stems = new THREE.InstancedMesh(geos.flowerStem, mats.flowerStem, want);
      let nF = 0;
      for (let tries = 0; tries < want && nF < want; ) {
        const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1, off = ROAD_W / 2 + 1.2 + Math.pow(r(), 1.6) * 38;
        const set = FLOWERS[BIOMES[biomeIndex(z)].flowerSet || "meadow"], clump = 6 + Math.floor(r() * 10), base = Math.floor(r() * set.length);
        tries += clump;
        for (let c = 0; c < clump && nF < want; c++) {
          const zz = z + (r() - 0.5) * 2.4, x = roadX(zz) + side * wide(zz) * off + (r() - 0.5) * 2.4, h = ground(x, zz);
          if (h - roadY(zz) < -1 || inHill(x, zz) || Math.abs(across(x, zz)) < ROAD_W / 2 + 0.8) continue;
          const sc = 0.7 + r() * 0.8;
          q.setFromEuler(new THREE.Euler((r() - 0.5) * 0.3, r() * 6.28, (r() - 0.5) * 0.3));
          m4.compose(v.set(x, h - 0.02, zz), q, s.set(sc, sc * (0.8 + r() * 0.6), sc));
          heads.setMatrixAt(nF, m4); stems.setMatrixAt(nF, m4);
          heads.setColorAt(nF, col.set(set[r() < 0.75 ? base : Math.floor(r() * set.length)]));     // mostly one colour per clump
          nF++;
        }
      }
      heads.count = stems.count = nF;
      heads.computeBoundingSphere(); stems.computeBoundingSphere();
      detail.add(heads, stems);
    }
  }

  // Waterfalls: high on a mountainside a rock cliff stands out of the slope, and water drops straight down its face into a pool
  if (r() < P(zMid, "waterfall")) {
    for (let tries = 0; tries < 24; tries++) {
      const z = z0 - 30 - r() * (CHUNK - 60), side = r() < 0.5 ? -1 : 1, far = 55 + r() * 90, near = far - 12 - r() * 10;
      const x1 = roadX(z) + side * wide(z) * (ROAD_W / 2 + far), x2 = roadX(z) + side * wide(z) * (ROAD_W / 2 + near);
      const h1 = ground(x1, z), h2 = ground(x2, z);
      if (h1 - roadY(z) < 16 || h1 - h2 < 4 || underwater(x2, z) || inSquare(x2, z)) continue;
      const top = h1 + 3 + r() * 6, H = top - h2, w = 5 + r() * 6, depth = Math.abs(x1 - x2) + 6;
      // the cliff: a rough block of rock reaching back into the hill, a little higher than the slope behind it
      const rock = new THREE.BoxGeometry(depth, H + 6, w * 2.4, 5, 10, 6), rp = rock.attributes.position, rc = [], c = new THREE.Color();
      const rt = P3(z, "rockTint"), snowy = P(z, "snow");
      for (let j = 0; j < rp.count; j++) {
        const px = rp.getX(j), py = rp.getY(j), pz = rp.getZ(j), front = px * side < -depth / 2 + 0.01;
        const n = Math.sin(py * 0.7 + pz * 1.3) * 0.8 + Math.sin(pz * 0.45 + py * 0.23) * 1.2;
        if (!(front && Math.abs(pz) < w * 0.55)) { rp.setX(j, px + n * 1.1); rp.setZ(j, pz * (1 + 0.12 * Math.sin(py * 0.3 + px))); }   // the water's face stays smooth
        const rel = (py + (H + 6) / 2) / (H + 6);
        c.setRGB(0.075 * rt[0], 0.07 * rt[1], 0.068 * rt[2]).multiplyScalar(0.65 + 0.7 * (0.5 + 0.5 * Math.sin(py * 1.7 + pz * 0.9)));
        if (front && Math.abs(pz) < w * 0.7) c.multiplyScalar(0.6);                              // wet, darker rock behind the water
        if (rel > 0.92 && snowy > 0.3) c.setRGB(0.8, 0.84, 0.9);                                 // snow on top in the mountains
        else if (rel > 0.88) c.lerp(new THREE.Color(0.06, 0.1, 0.035), 0.75);                    // grass and moss on the lip
        rc.push(c.r, c.g, c.b);
      }
      rock.setAttribute("color", new THREE.Float32BufferAttribute(rc, 3));
      rock.computeVertexNormals();
      const cliff = new THREE.Mesh(rock, mats.peak);
      cliff.position.set((x1 + x2) / 2 + side * 3, h2 + (H + 6) / 2 - 3, z);
      cliff.castShadow = cliff.receiveShadow = true;
      group.add(cliff);
      solid.push({ x: cliff.position.x, z, hw: depth / 2, hd: w * 1.2, yaw: 0 });
      wonders.push({ type: "waterfall", x: cliff.position.x - side * depth / 2, y: h2 + H / 2, z, r: Math.max(w, H) / 2 });
      // the falling water, a vertical sheet down the cliff's front face, facing the road
      const faceX = (x1 + x2) / 2 + side * 3 - side * depth / 2 - side * 0.35;
      const sheet = new THREE.PlaneGeometry(w, H, 1, 1);
      const uv = sheet.attributes.uv; for (let j = 0; j < uv.count; j++) uv.setXY(j, uv.getX(j), uv.getY(j) * (H / 8));
      const fall = new THREE.Mesh(sheet, mats.fallSheet);
      fall.rotation.y = side > 0 ? -Math.PI / 2 : Math.PI / 2;
      fall.position.set(faceX, h2 + H / 2, z);
      group.add(fall);
      // the pool at the foot, with white water where it lands
      // white water where it lands, lying on the ground so it never cuts into the slope
      const splash = new THREE.CircleGeometry(w * 0.6, 20).rotateX(-Math.PI / 2), sp = splash.attributes.position;
      const cx = faceX - side * w * 0.35;
      for (let j = 0; j < sp.count; j++) { const vx = sp.getX(j) + cx, vz = sp.getZ(j) * 1.3 + z; sp.setXYZ(j, vx, ground(vx, vz) + 0.18, vz); }
      group.add(new THREE.Mesh(splash, mats.fall));
      // the river it feeds: runs away from the foot of the falls, beside the road, narrowing as it goes, with ripples flowing along it
      const off = Math.abs(cx - roadX(z)), dir = r() < 0.5 ? -1 : 1, steps = 40, step = 4, rw = w * 0.75;
      const rpos = [], ruv = [], ridx = [];
      for (let k = 0; k <= steps; k++) {
        const zz = z + dir * k * step, along = Math.atan2(roadX(zz + 1) - roadX(zz - 1), 2), half = rw * (1 - 0.6 * k / steps) / 2;
        const meander = Math.sin(k * 0.35 + z) * 2.5, cxx = roadX(zz) + side * (off + meander);
        for (const e of [-1, 1]) {
          const ex = cxx + e * half * Math.cos(along), ez = zz - e * half * Math.sin(along) * 0;
          rpos.push(ex, ground(ex, ez) + 0.45, ez); ruv.push((e + 1) / 2, k * step / 6);   // a little above the land, which is coarser than this
        }
        if (k < steps) { const a0 = k * 2; ridx.push(a0, a0 + 2, a0 + 1, a0 + 1, a0 + 2, a0 + 3); }
      }
      const rg = new THREE.BufferGeometry();
      rg.setAttribute("position", new THREE.Float32BufferAttribute(rpos, 3)); rg.setAttribute("uv", new THREE.Float32BufferAttribute(ruv, 2));
      rg.setIndex(ridx); rg.computeVertexNormals();
      group.add(new THREE.Mesh(rg, mats.riverBed), new THREE.Mesh(rg, mats.river));
      break;
    }
  }

  // Ice caps: great rock peaks off in the distance, their tops under snow and blue glacier ice
  for (let k = 0, nPk = Math.round(P(zMid, "peaks") * (0.5 + r())); k < nPk; k++) {
    const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1, d = 220 + r() * 160, x = roadX(z) + side * d;
    const H = 110 + r() * 110, R = 70 + r() * 60, cone = new THREE.ConeGeometry(R, H, 14, 7);
    const pp = cone.attributes.position, cc = [], c = new THREE.Color();
    for (let j = 0; j < pp.count; j++) {
      const y = pp.getY(j), rel = (y + H / 2) / H, ang = Math.atan2(pp.getZ(j), pp.getX(j));
      const bump = 1 + 0.18 * Math.sin(ang * 3 + k) + 0.1 * Math.sin(ang * 7 + y * 0.05);
      pp.setX(j, pp.getX(j) * bump); pp.setZ(j, pp.getZ(j) * bump); pp.setY(j, y + (rel > 0.02 && rel < 0.98 ? (Math.sin(ang * 5 + y) * 4) : 0));
      if (rel > 0.62) c.set(rel > 0.8 ? "#f4f7fb" : (Math.sin(ang * 4) > 0.2 ? "#bfe0f2" : "#e9eef5"));        // snow cap and blue ice
      else if (rel > 0.5) c.set(Math.sin(ang * 9 + y) > 0 ? "#dde4ee" : "#6d6f78");                          // snow streaks on rock
      else c.set("#5e6069").multiplyScalar(0.85 + 0.3 * Math.sin(ang * 6));
      cc.push(c.r, c.g, c.b);
    }
    cone.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3));
    cone.computeVertexNormals();
    const peak = new THREE.Mesh(cone, mats.peak);
    peak.position.set(x, ground(x, z) + H / 2 - 25, z);
    wonders.push({ type: "peak", x, y: peak.position.y + H * 0.2, z, r: R });
    peak.rotation.y = r() * 6;
    group.add(peak);
  }

  // The fountain in the village square
  if (square) {
    const { x, z } = square;
    {
      const F = geos.fountain, f = new THREE.Group();
      f.add(new THREE.Mesh(F.basin, mats.stone), new THREE.Mesh(F.water, mats.water), new THREE.Mesh(F.column, mats.stone),
            new THREE.Mesh(F.bowl, mats.stone), new THREE.Mesh(F.curtain, mats.fall), new THREE.Mesh(F.jet, mats.fall));
      f.traverse((o) => { if (o.isMesh && o.material === mats.stone) { o.castShadow = o.receiveShadow = true; } });
      f.position.set(x, ground(x, z) - 0.05, z);
      f.scale.setScalar(1.15);
      group.add(f);
      addSolid({ x, z, r: 3.2 });
      wonders.push({ type: "fountain", x, y: f.position.y + 1.5, z, r: 3 });
    }
  }

  // Village houses with lit windows, and farmhouses dotted across the countryside
  const farms = Math.round(P(zMid, "farms") * (0.4 + r() * 0.9));
  if (village > 0 || farms > 0) {
    const nHouses = Math.round(34 * village) + farms;
    const walls = new THREE.InstancedMesh(geos.wall, mats.wall, nHouses), stones = new THREE.InstancedMesh(geos.wall, mats.stone, nHouses);
    const roofMesh = new THREE.InstancedMesh(geos.roof, mats.roof, nHouses), wins = new THREE.InstancedMesh(geos.window, mats.window, nHouses);
    const plaster = ["#f1e6d0", "#e8c9a4", "#f4efe4", "#d9a988", "#efdcb8", "#e6e1d6"];   // pale, sun-faded village colours
    let nH = 0, nS = 0, nW = 0;
    const hydrants = [], benches = [];
    for (let t = 0; t < nHouses * 2 && nH < nHouses; t++) {
      const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1, inVillage = P(z, "village") >= 0.4;
      const dist = inVillage ? ROAD_W / 2 + 9 + r() * 45 : ROAD_W / 2 + 22 + r() * 110;   // farmhouses stand back from the road
      const w = 7 + r() * 4, h = 4.5 + r() * 2.5, d = 6 + r() * 3, pick = Math.floor(r() * plaster.length), jitter = (r() - 0.5) * 0.3;
      const stone = r() < (inVillage ? 0.3 : 0.55), lit = r() < 0.6, roofTone = 0.8 + r() * 0.35;
      if (!inVillage && farms <= 0) continue;
      const x = roadX(z) + side * wide(z) * dist;
      if (underwater(x, z)) continue;
      if (square && Math.hypot(x - square.x, z - square.z) < 14) continue;
      q.setFromAxisAngle(v.set(0, 1, 0), roadYaw(z) + jitter);
      // stand on the lowest corner, so on a slope the walls reach down to the ground instead of floating (a stone foundation)
      const ca = Math.cos(roadYaw(z) + jitter), sa = Math.sin(roadYaw(z) + jitter), hw = w / 2, hd = d / 2;
      const corners = [[hw, hd], [-hw, hd], [hw, -hd], [-hw, -hd]].map(([a1, b1]) => ground(x + a1 * ca + b1 * sa, z - a1 * sa + b1 * ca));
      const low = Math.min(...corners), high = Math.max(...corners);
      if (high - low > 6) continue;                                             // too steep to build on
      m4.compose(s.set(x, low - 0.6, z), q, v.set(w, h + 0.6 + (high - low), d));
      solid.push({ x, z, hw: w / 2, hd: d / 2, yaw: roadYaw(z) + jitter });
      if (stone) stones.setMatrixAt(nS++, m4);
      else { walls.setMatrixAt(nW, m4); walls.setColorAt(nW, col.set(plaster[pick])); nW++; }
      wins.setMatrixAt(nH, m4);
      wins.setColorAt(nH, lit ? col.setRGB(1.5, 0.95, 0.45) : col.setRGB(0.035, 0.045, 0.06));   // warm lamplight or dark glass
      roofMesh.setMatrixAt(nH, m4);
      roofMesh.setColorAt(nH, col.setScalar(roofTone));
      nH++;
    }
    roofMesh.count = wins.count = nH;
    walls.count = nW;
    stones.count = nS;
    walls.castShadow = stones.castShadow = roofMesh.castShadow = walls.receiveShadow = stones.receiveShadow = roofMesh.receiveShadow = true;
    group.add(walls, stones, roofMesh, wins);
    for (let z = z0 - 40; z > z1; z -= 70) {                     // a hydrant and a bench by the pavement every so often
      if (P(z, "village") < 0.6) continue;
      const side = r() < 0.5 ? -1 : 1, yaw = roadYaw(z) + (side > 0 ? -Math.PI / 2 : Math.PI / 2);
      hydrants.push([roadX(z) + side * wide(z) * (ROAD_W / 2 + 2.6), roadY(z), z + 6, yaw, 1]);
      benches.push([roadX(z) - side * wide(z) * (ROAD_W / 2 + 3.0), roadY(z), z - 10, yaw + Math.PI, 1]);
    }
    props("hydrant", hydrants);
    props("bench", benches);
  }
  journey?.decorateChunk(group, i, z0, z1, solid);
  return group;
}

function updateChunks() {
  const cur = Math.floor(-state.z / CHUNK), shared = SHARED();
  for (let i = cur - BEHIND; i <= cur + AHEAD; i++) {
    if (!chunks.has(i)) { const g = buildChunk(i); chunks.set(i, g); scene.add(g); }
  }
  for (const [i, g] of chunks) {
    g.userData.detail.visible = i >= cur - 1 && i <= cur + 2;   // photo-scanned scenery within ~500 m; fog hides the rest
    g.userData.hero.visible = i >= cur && i <= cur + 1;         // young trees and logs within ~300 m
    g.userData.grass.visible = i >= cur - 1 && i <= cur + 1;    // grass tufts only near the car
    if (i < cur - BEHIND - 1 || i > cur + AHEAD + 1) {
      scene.remove(g);
      journey?.forgetChunk(g);
      g.traverse((o) => { if (o.geometry && !shared.has(o.geometry) && !o.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material?.userData?.chunkOwned) o.material.dispose(); });
      chunks.delete(i);
    }
  }
}

/* =====================================================================
   Crashes (both modes). Trees, rocks, houses, lamps and barriers are solid. Hitting one, or an oncoming car, faster
   than a walking pace wrecks the car (an oncoming car is wrecked too); slower, it just stops you. Running into the back
   of a car going your way only dents your car a little. Cars behind you wait instead of running into you.
   K repairs everything on the spot: your car, any wrecked car, the dents. (Touch: the FIX button; controller: d-pad left.)
   ===================================================================== */
const CRASH_SPEED = 7;                   // m/s (25 km/h) straight into something solid is a wreck; less only stops or scrapes you
const TREE_KINDS = new Set(["conifer", "youngtree", "broadleaf", "bigtree", "deserttree", "palm"]);
const ROCKY_KINDS = new Set(["rock", "boulder", "coastrock", "cliff", "rockface", "stump", "log"]);
function pieceRadius(piece) {
  if (piece.rXZ === undefined) {
    const b = new THREE.Box3();
    for (const pt of piece.parts) { pt.geo.computeBoundingBox(); b.union(pt.geo.boundingBox); }
    const sz = b.getSize(new THREE.Vector3());
    piece.rXZ = Math.max(sz.x, sz.z) / 2;
  }
  return piece.rXZ;
}
function colliderRadius(kind, piece, sc) {
  if (TREE_KINDS.has(kind)) return 0.35 + 0.12 * sc;          // the trunk, not the branches
  if (kind === "sapling") return 0.25;
  if (ROCKY_KINDS.has(kind)) return Math.min(pieceRadius(piece) * sc * (kind === "log" ? 0.4 : 0.6), kind === "cliff" || kind === "rockface" ? 8 : 2.2);
  return 0;                                                   // grass, flowers, ferns and bushes you can drive through
}
/** Calls hit(nx, nz, depth) for every solid thing a circle at (px, pz) overlaps; n points from the thing to the circle. */
function solidContacts(px, pz, pr, hit) {
  const ci = Math.floor(-pz / CHUNK);
  for (let i = ci - 1; i <= ci + 1; i++) {
    const g = chunks.get(i);
    if (!g?.userData.solid) continue;
    for (const c of g.userData.solid) {
      if (c.journey && !journey?.enabled) continue;
      const dx = px - c.x, dz = pz - c.z, reach = (c.r || Math.hypot(c.hw, c.hd)) + pr;
      if (Math.abs(dx) > reach || Math.abs(dz) > reach) continue;
      if (c.r) {
        const d = Math.hypot(dx, dz);
        if (d < c.r + pr) hit(d > 1e-4 ? dx / d : 1, d > 1e-4 ? dz / d : 0, c.r + pr - d);
      } else {
        const co = Math.cos(c.yaw), si = Math.sin(c.yaw);
        const lx = co * dx - si * dz, lz = si * dx + co * dz;
        const qx = Math.max(-c.hw, Math.min(c.hw, lx)), qz = Math.max(-c.hd, Math.min(c.hd, lz));
        let ex = lx - qx, ez = lz - qz, pen;
        const d = Math.hypot(ex, ez);
        if (d >= pr) continue;
        if (d > 1e-4) { ex /= d; ez /= d; pen = pr - d; }
        else if (c.hw - Math.abs(lx) < c.hd - Math.abs(lz)) { ex = Math.sign(lx) || 1; ez = 0; pen = c.hw - Math.abs(lx) + pr; }
        else { ex = 0; ez = Math.sign(lz) || 1; pen = c.hd - Math.abs(lz) + pr; }
        hit(co * ex + si * ez, -si * ex + co * ez, pen);
      }
    }
  }
}
/** The iron barriers: nothing gets past them. Hitting one damages the car, more the harder and squarer the hit; it never wrecks it. */
function checkRails() {
  const ry = roadYaw(state.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const rel = Math.cos(state.yaw - ry) >= 0 ? wrap(state.yaw - ry) : wrap(state.yaw - ry - Math.PI);     // angle to the road, whichever way the car faces
  const half = car.userData.width / 2 * Math.abs(Math.cos(rel)) + car.userData.length / 2 * Math.abs(Math.sin(rel)), lat = across(state.x, state.z);
  for (const side of [1, -1]) {
    const over = side * lat + half - (RAIL - 0.05);
    if (over <= 0) continue;
    const into = -side * state.speed * Math.sin(state.yaw - ry);      // speed straight into the barrier
    state.x -= side * over * Math.cos(ry); state.z += side * over * Math.sin(ry);
    if (into <= 0.2) continue;
    if (!state.wrecked && into > 1.5 && bumpCooldown <= 0) {
      damagePlayer(Math.min(0.35, 0.03 + into / 60));
      flashWarn((into > 8 ? "BARRIER CRASH" : "SCRAPE") + (inputMode === "touch" ? " · TAP FIX" : " · K TO REPAIR"), 1500);
      const p = car.position.clone(); p.x += side * half * Math.cos(ry); p.z -= side * half * Math.sin(ry); p.y += 0.6;
      for (let k = 0; k < Math.min(8, 2 + into / 2); k++) puff(p, FIRE, 0.8, 0.25 + Math.random() * 0.3, 1.6, 0.8);     // sparks
      state.speed *= Math.max(0.2, 1 - into / 22);
      bumpCooldown = 0.7;
    } else state.speed *= 0.985;
    state.yaw -= rel * 0.22;                                          // turned to run along the rail
  }
}
/** The car against the scenery: three circles along its length. */
function checkScenery() {
  if (!car) return;
  checkRails();
  if (Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 2.5 - car.userData.length / 2 - 0.2) return;   // nothing solid is within 2.5 m of the road edge
  const L = car.userData.length, W = car.userData.width, fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
  const vx = fx * state.speed, vz = fz * state.speed, pr = W * 0.46;
  for (const off of [L / 2 - W / 2, 0, -(L / 2 - W / 2)]) {
    let wrecked = false;
    solidContacts(state.x + fx * off, state.z + fz * off, pr, (nx, nz, pen) => {
      if (wrecked) return;
      const closing = -(vx * nx + vz * nz);
      if (closing > CRASH_SPEED && !state.wrecked) { wrecked = true; wreckPlayer(); return; }
      state.x += nx * pen; state.z += nz * pen;                    // slide along it, or stop against it
      if (closing > 0.5) state.speed *= 0.35;
      if (closing > 2 && bumpCooldown <= 0) { damagePlayer(0.06); bumpCooldown = 1; }
    });
    if (wrecked) return;
  }
}

const burnt = new WeakMap(), BURNT = new THREE.Color(0.035, 0.03, 0.026);
function charred(m) {
  let c = burnt.get(m);
  if (!c) {
    c = m.clone();
    if (c.color) c.color.multiplyScalar(0.12).lerp(BURNT, 0.6);
    if ("roughness" in c) { c.roughness = 1; c.metalness = 0.15; }
    if (c.emissive) c.emissive.setScalar(0);
    if ("clearcoat" in c) c.clearcoat = 0;
    if ("envMapIntensity" in c) c.envMapIntensity = 0.15;
    burnt.set(m, c);
  }
  return c;
}
/** A wreck: scorched paint and glass. on = false puts it all back. */
function wreckLook(g, on) {
  g.traverse((o) => {
    if (!o.isMesh || o.userData.lamp) return;
    if (on && !o.userData.whole) { o.userData.whole = o.material; o.material = Array.isArray(o.material) ? o.material.map(charred) : charred(o.material); }
    else if (!on && o.userData.whole) { o.material = o.userData.whole; delete o.userData.whole; }
  });
}
const SMOKE_DARK = new THREE.Color(0.09, 0.085, 0.08), FIRE = new THREE.Color(3.2, 1.3, 0.35), STEAM = new THREE.Color(0.8, 0.8, 0.82);
function puff(pos, col, a, life, up, spread) {
  if (!fx.parts?.length) return;
  const q = fx.parts[fx.next]; fx.next = (fx.next + 1) % fx.parts.length;
  q.life = q.max = life;
  q.pos = pos.clone().add(new THREE.Vector3((Math.random() - 0.5) * spread, 0, (Math.random() - 0.5) * spread));
  q.v.set((Math.random() - 0.5) * 0.8, up * (0.7 + Math.random() * 0.6), (Math.random() - 0.5) * 0.8);
  q.col.copy(col); q.a = a;
}
let crashShake = 0;
function crashBurst(pos) {
  for (let k = 0; k < 14; k++) puff(pos, k < 6 ? FIRE : SMOKE_DARK, k < 6 ? 0.9 : 0.6, 0.6 + Math.random() * 1.2, 2.5, 1.6);
  crashShake = 1;
  crashSound(1);
}
function crashSound(k) {
  if (!sound.ctx || sound.muted || !sound.noiseBuf) return;
  const ctx = sound.ctx, t = ctx.currentTime;
  for (const [f, type, len, vol] of [[600, "lowpass", 0.9, 0.55], [3500, "highpass", 0.35, 0.18]]) {
    const src = ctx.createBufferSource(); src.buffer = sound.noiseBuf;
    const flt = ctx.createBiquadFilter(); flt.type = type; flt.frequency.value = f;
    const g = ctx.createGain(); g.gain.setValueAtTime(vol * k * settings.carVol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    src.connect(flt).connect(g).connect(ctx.destination); src.start(t, Math.random()); src.stop(t + len + 0.05);
  }
}
function wreckPlayer() {
  if (state.wrecked) return;
  state.wrecked = true; state.speed *= 0.1;
  wreckLook(car, true);
  crashBurst(car.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
  journey?.onCrash();
}
/** Back on its wheels. (The models are built facing the other way, so "straight ahead" is half a turn.) */
function standUp(t) { t.mesh.children[0].rotation.set(0, Math.PI, 0); t.mesh.children[0].position.y = 0; }
function wreckTraffic(t) {
  if (t.wrecked) return;
  t.wrecked = true; t.speed = 0;
  wreckLook(t.mesh, true);
  t.mesh.children[0].rotation.set(-0.03, Math.PI, 0.08); t.mesh.children[0].position.y = -0.1;   // slumped on a broken wheel
  crashBurst(t.mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
}
/** Minor knocks: the paint scuffs and dulls, the car loses a little top speed, a wisp of steam from 50%. */
function damagePlayer(k) {
  state.damage = Math.min(0.75, (state.damage || 0) + k);
  applyDirt(car);
  crashSound(0.35);
  crashShake = Math.max(crashShake, 0.35);
}
/** K: everything back as it was, right where it stands. */
function repairAll() {
  if (!state.running || state.paused || state.photo) return;
  let fixed = false;
  if (state.wrecked || state.damage > 0) {
    fixed = true;
    if (state.wrecked) state.yaw = roadYaw(state.z);                 // a crash spins the car: it sets off again the right way
    state.wrecked = false; state.damage = 0; state.speed = 0; state.slide = 0; state.steer = 0; state.lat = 0; box.gear = 1;
    wreckLook(car, false); applyDirt(car);
    const body = car.userData.body; body.rotation.set(0, 0, 0); if (car.userData.bodyY !== undefined) body.position.y = car.userData.bodyY;
  }
  for (const t of traffic) {
    if (!t.wrecked) continue;
    fixed = true;
    t.wrecked = false; t.speed = 0;
    wreckLook(t.mesh, false);
    standUp(t);
    // if it still touches your car, it carries on from just past it
    const dir = t.lane === 1 ? -1 : 1, clear = (t.mesh.userData.length + car.userData.length) / 2 + 2.5;
    if (Math.abs(t.z - state.z) < clear && Math.abs(t.x - state.x) < 2.6) t.z = state.z + dir * clear;
  }
  if (fixed) { flashWarn("REPAIRED", 1500); repairSound(); journey?.onRepair(); }
  else flashWarn("NOTHING TO REPAIR", 1000);
}
function repairSound() {
  if (!sound.ctx || sound.muted) return;
  const ctx = sound.ctx, t = ctx.currentTime;
  [[520, 0], [780, 0.1], [1040, 0.2]].forEach(([f, d]) => {
    const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "triangle"; o.frequency.value = f;
    g.gain.setValueAtTime(0.0001, t + d); g.gain.linearRampToValueAtTime(0.05 * settings.carVol, t + d + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + d + 0.35);
    o.connect(g).connect(ctx.destination); o.start(t + d); o.stop(t + d + 0.4);
  });
}
let wreckPuff = 0;
/* Far-away copies of detailed props use a simpler shape: beyond 80 m a barrier is a few pixels tall and looks the same. */
const lodMeshes = new Set();
const LOD_FAR = 80;
function farShape(geo) {
  try {
    const plain = new THREE.BufferGeometry();                     // a plain copy: the simplifier can't read packed (interleaved) data
    for (const k of ["position", "normal", "uv"]) {
      const at = geo.attributes[k];
      if (!at) continue;
      const out = new Float32Array(at.count * at.itemSize);
      for (let i = 0; i < at.count; i++) for (let c = 0; c < at.itemSize; c++) out[i * at.itemSize + c] = at.getComponent(i, c);
      plain.setAttribute(k, new THREE.BufferAttribute(out, at.itemSize));
    }
    if (geo.index) plain.setIndex(Array.from(geo.index.array));
    const g = new SimplifyModifier().modify(plain, Math.floor(geo.attributes.position.count * 0.8));
    g.computeVertexNormals();
    return g.attributes.position.count > 8 ? g : geo;
  } catch { return geo; }
}
function updateLods() {
  const cx = camera.position.x, cz = camera.position.z;
  for (const o of lodMeshes) {
    if (!o.parent?.parent) { lodMeshes.delete(o); continue; }       // its stretch of road is gone
    const L = o.userData.lod, far = Math.hypot(L.c.x - cx, L.c.z - cz) > LOD_FAR + o.boundingSphere.radius;
    const want = far ? L.far : L.near;
    if (o.geometry !== want) o.geometry = want;
  }
}
function updateWrecks(dt) {
  wreckPuff -= dt;
  const busy = wreckPuff <= 0;
  if (busy) wreckPuff = 0.09;
  if (state.wrecked && busy) {
    const p = car.position.clone().add(new THREE.Vector3(0, 0.9, 0));
    puff(p, SMOKE_DARK, 0.5, 2.6, 1.8, 0.9);
    if (Math.random() < 0.35) puff(p.setY(p.y - 0.4), FIRE, 0.7, 0.5, 1.2, 0.6);
  } else if (state.damage >= 0.5 && busy && Math.random() < 0.3) {
    const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw)).multiplyScalar(car.userData.length * 0.38);
    puff(car.position.clone().add(fwd).setY(car.position.y + 0.9), STEAM, 0.18, 1.4, 1.2, 0.4);
  }
  if (busy) for (const t of traffic) if (t.wrecked && Math.abs(t.z - state.z) < 250) {
    puff(t.mesh.position.clone().setY(t.mesh.position.y + 0.9), SMOKE_DARK, 0.5, 2.4, 1.8, 0.9);
  }
  document.body.classList.toggle("needs-repair", !!(state.wrecked || state.damage > 0 || traffic.some((t) => t.wrecked)));
}

/* =====================================================================
   Traffic
   ===================================================================== */
const traffic = [];
/** Where a traffic car drives: three lanes each way (row 0 is the inner one). */
const laneAt = (t) => t.lane * (LANE + t.row * LANE_W);
function initTraffic() {
  for (let i = 0; i < TRAFFIC_MODELS.length; i++) {
    const t = { mesh: buildTrafficCar(i), lane: i % 2 ? 1 : -1, row: (i >> 1) % 3, speed: 0, z: 0, x: 0 };
    scene.add(t.mesh);
    traffic.push(t);
  }
  startTraffic();
}
function startTraffic() {
  sincePass = 99;
  traffic.forEach((t, i) => { if (t.lane === 1) spawnTraffic(t, -(150 + i * 55)); else rest(t); });
}
/** Out of sight, waiting for its turn. */
function rest(t) { if (t.wrecked) { t.wrecked = false; wreckLook(t.mesh, false); standUp(t); } t.idle = true; t.mesh.visible = false; t.speed = 0; }
function spawnTraffic(t, z) {
  if (t.wrecked) { t.wrecked = false; wreckLook(t.mesh, false); standUp(t); }
  t.idle = false; t.mesh.visible = true;
  t.row = Math.floor(Math.random() * 3);
  for (let k = 0; k < 8 && traffic.some((o) => o !== t && !o.idle && o.lane === t.lane && o.row === t.row && Math.abs(o.z - z) < 30); k++) z -= 35;   // never on top of another car
  t.z = z;
  t.cruise = t.lane === 1 ? 23 - t.row * 3 + Math.random() * 4 : 13 + Math.random() * 4;      // inner lanes are quicker; oncoming cars take it easy (47-61 km/h)
  t.speed = t.cruise;
}
/* Oncoming cars meet you one at a time, 10 to 20 seconds apart, however fast you drive: each is sent off only when it
   would reach you that long after the one before it. */
const ONCOMING_FROM = 560;
let sincePass = 99, nextGap = 12;
function sendOncoming(dt) {
  sincePass += dt;
  const you = state.speed * Math.cos(state.yaw - roadYaw(state.z)), eta = (d, v) => d / Math.max(5, you + v);
  let last = -sincePass;
  for (const t of traffic.filter((o) => o.lane === -1 && !o.idle && !o.wrecked && o.z < state.z).sort((a, b) => b.z - a.z)) {
    const d = state.z - t.z, e = eta(d, t.speed);
    if (e - last < 9 && d > 330) rest(t);                             // you sped up and they would bunch: the far one stays away
    else last = Math.max(last, e);
  }
  if (eta(ONCOMING_FROM, 15) - last < nextGap) return;
  const t = traffic.find((o) => o.lane === -1 && o.idle);
  if (t) { spawnTraffic(t, state.z - ONCOMING_FROM); nextGap = 10.5 + Math.random() * 9; }
}
/** How much road is clear ahead of a traffic car in its own lane: to the next car, and to you if you're in its lane. */
function laneGaps(t) {
  const dir = t.lane === 1 ? -1 : 1, half = t.mesh.userData.length / 2;
  let cars = Infinity, you = Infinity;
  for (const o of traffic) {
    if (o === t || o.idle || o.lane !== t.lane || o.row !== t.row) continue;
    const ahead = (o.z - t.z) * dir;
    if (ahead > 0) cars = Math.min(cars, ahead - half - o.mesh.userData.length / 2);
  }
  if (car) {
    if (Math.abs(across(state.x, state.z) - laneAt(t)) < car.userData.width / 2 + t.mesh.userData.width / 2 + 0.35) {
      const ahead = (state.z - t.z) * dir;
      if (ahead > -1) you = ahead - half - car.userData.length / 2;
    }
  }
  return { cars, you };
}
function updateTraffic(dt) {
  sendOncoming(dt);
  for (const t of traffic) {
    if (t.idle) continue;
    if (t.wrecked) t.speed = 0;
    else {
      // drivers brake for whatever is ahead (about 0.6 g), then wait; they pull away gently once it's clear
      const { cars, you } = laneGaps(t), gap = Math.min(cars, you);
      const want = gap < 3 ? 0 : Math.min(t.cruise, Math.sqrt(2 * 6 * (gap - 3)));
      t.speed = want < t.speed ? Math.max(want, t.speed - 10 * dt) : Math.min(want, t.speed + 2.2 * dt);
      // never into the back of anything: cars going your way stop short of you, and every car stops short of the car ahead
      const limit = t.lane === 1 ? gap : cars;
      if (dt > 0) t.speed = Math.max(0, Math.min(t.speed, (limit - 0.4) / dt));
    }
    t.z += (t.lane === 1 ? -t.speed : t.speed) * dt;     // lane 1 drives our way, lane -1 comes towards us
    const rel = t.z - state.z;
    if (t.lane === -1) {
      if (rel > 0 && !t.met) sincePass = 0;
      t.met = rel > 0;
      if (rel > 140 || rel < -820) { rest(t); continue; }
    } else if (rel > 140) spawnTraffic(t, state.z - (520 + Math.random() * 260));
    else if (rel < -820) spawnTraffic(t, state.z + 130 + Math.random() * 40);
    const yaw = roadYaw(t.z);
    t.x = roadX(t.z) + laneAt(t) * wide(t.z);
    t.mesh.position.set(t.x, roadY(t.z), t.z);
    t.mesh.rotation.y = yaw + (t.lane === 1 ? 0 : Math.PI);
    for (const w of t.mesh.userData.wheels) w.spin.rotation.x += (t.speed * dt) / t.mesh.userData.wheelR;
  }
}
let bumpCooldown = 0;
function checkCollisions(dt) {
  bumpCooldown -= dt;
  const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
  for (const t of traffic) {
    if (t.idle) continue;
    const dx = t.x - state.x, dz = t.z - state.z;
    const along = -dx * sin - dz * cos, side = dx * cos - dz * sin;
    const reachL = (t.mesh.userData.length + car.userData.length) / 2 - 0.2;
    const reachW = (t.mesh.userData.width + car.userData.width) / 2 - 0.3;
    if (!(Math.abs(along) < reachL && Math.abs(side) < reachW)) continue;
    // how fast the two closed on each other
    const pvx = -sin * state.speed, pvz = -cos * state.speed, tvz = (t.lane === 1 ? -1 : 1) * t.speed, d = Math.hypot(dx, dz) || 1;
    const closing = (pvx * dx + (pvz - tvz) * dz) / d;
    const wrongSide = across(state.x, state.z) < 0.6;   // your centre is near or over the middle line
    if (t.lane === -1 && wrongSide && closing > CRASH_SPEED && !state.wrecked && !t.wrecked) { wreckPlayer(); wreckTraffic(t); }
    else if (!state.wrecked && !t.wrecked && closing > 0.8 && bumpCooldown <= 0) {
      damagePlayer(t.lane === 1 ? Math.min(0.25, 0.08 + closing / 60) : 0.1);
      flashWarn(inputMode === "touch" ? "DENT · TAP FIX" : "DENT · K TO REPAIR", 1500); bumpCooldown = 1;
    }
    // separate them, the shorter way
    const overL = reachL - Math.abs(along), overW = reachW - Math.abs(side);
    if (overL < overW) {
      state.x += sin * Math.sign(along) * (overL + 0.05); state.z += cos * Math.sign(along) * (overL + 0.05);
      state.speed = along > 0 ? Math.min(state.speed, t.lane === 1 ? t.speed * 0.9 : 0) : Math.max(state.speed, 0);
    } else {
      const push = (side > 0 ? -1 : 1) * (overW + 0.1);
      state.x += cos * push; state.z -= sin * push;
    }
  }
  if (state.wrecked) checkRails(); else checkScenery();
}

/* =====================================================================
   Driving
   ===================================================================== */
const state = { wrecked: false, damage: 0, x: 0, z: 0, y: 0, yaw: 0, speed: 0, slide: 0, steer: 0, dist: 0, time: 0, cam: "chase", paused: true, running: false, biome: -1, carIdx: 0, throttle: false, color: CAR_COLORS[0] };
const keys = new Set();

function resetToRoad(atZ = state.z) {
  state.z = atZ; state.yaw = roadYaw(atZ);
  state.x = roadX(atZ) + (LANE + LANE_W) * wide(atZ);                 // the middle lane on your side
  state.y = roadY(atZ);
  state.speed = 0; state.slide = 0;
  box.gear = 1; box.rpm = IDLE;
}

/* Gearbox: seven gears, automatic by default (T switches to manual: X shifts up, Z down).
   Low gears pull hard, high gears less; each shift cuts the drive for a moment; the engine hits a limiter at 8,500 rpm. */
const GEAR_TOP = [0.27, 0.41, 0.55, 0.68, 0.8, 0.9, 1.0];            // share of the car's top speed each gear reaches
const GEAR_PULL = [0.62, 0.56, 0.5, 0.47, 0.45, 0.43, 0.42];   // tuned so the Ferrari does 0–100 km/h in about 3 s, 0–200 in about 10 s
const IDLE = 900, REDLINE = 8000, LIMIT = 8500;
const box = { gear: 1, manual: false, shiftUntil: 0, rpm: IDLE, shifted: 0 };
function shift(to) {
  to = Math.max(1, Math.min(7, to));
  if (to === box.gear) return;
  box.gear = to; box.shiftUntil = state.time + 0.18; box.shifted = performance.now();
}
function gearbox(dt, up, maxSpeed) {
  const spec = CARS[state.carIdx], sp = state.speed;
  const top = spec.max * GEAR_TOP[box.gear - 1];
  const want = sp < -0.3 ? IDLE + 2200 * Math.min(1, -sp / 12) : IDLE + (LIMIT - IDLE) * Math.max(0, sp) / top;
  const free = (up ? 3600 : 0) * (sp < 2 ? 1 : 0);               // revving with the car standing still
  box.rpm += (Math.min(LIMIT, Math.max(IDLE + free, want)) - box.rpm) * Math.min(1, dt * 12);
  if (!box.manual && sp >= 0) {
    if (box.rpm > (up ? 7400 : 5200) && box.gear < 7) shift(box.gear + 1);
    else if (box.gear > 1 && sp < spec.max * GEAR_TOP[box.gear - 2] * (up ? 0.72 : 0.45)) shift(box.gear - 1);
  }
  if (sp < 1 && !up && !box.manual) box.gear = 1;
  if (state.time < box.shiftUntil) return 0.1;                    // clutch in: almost no drive while shifting
  if (sp > top * 0.995) return 0;                                 // on the limiter
  return GEAR_PULL[box.gear - 1] * (box.manual && box.rpm < 2200 && sp > 3 ? 0.45 : 1);   // lugging in too high a gear
}

/* Lamps: L switches the headlights, , and . signal left and right (they cancel themselves once a turn is done),
   / is hazard lights. */
const lamps = { head: true, high: false, dark: 0, gloomy: false, blink: null, turned: false };
const blinkOn = () => !!lamps.blink && (performance.now() % 760) < 400;
function signal(which) {
  lamps.blink = lamps.blink === which ? null : which; lamps.turned = false;
}
function updateLamps() {
  const u = car.userData;
  if (!u.beam) return;
  // How dark it is: the time of day, heavy weather, or being inside a tunnel.
  const want = Math.max({ late: 0.75, night: 1 }[settings.time] || 0, 0.75 * Math.min(1, Math.max(0, 1 - wx.sun)), tunnelAt(state.z) ? 0.8 : 0);
  lamps.dark += (want - lamps.dark) * 0.05;
  setBeams(u, lamps.head && (lamps.high ? "high" : "low"), state.braking, lamps.dark); setGlow(lamps.dark);
  for (const m of u.headMats) m.emissiveIntensity = lamps.head ? m.userData.on : 0;
  if (lamps.blink === "left" || lamps.blink === "right") {           // self-cancel after the wheel comes back
    const dir = lamps.blink === "left" ? 1 : -1;
    if (state.steer * dir > 0.5) lamps.turned = true;
    else if (lamps.turned && Math.abs(state.steer) < 0.1) lamps.blink = null;
  }
  const on = blinkOn();
  for (const side of ["left", "right"]) for (const l of u.blinkers[side]) l.set(on && (lamps.blink === side || lamps.blink === "hazard"));
  $("hudBlinkL").classList.toggle("on", on && (lamps.blink === "left" || lamps.blink === "hazard"));
  $("hudBlinkR").classList.toggle("on", on && (lamps.blink === "right" || lamps.blink === "hazard"));
}

/* Moving parts. U: doors, I: bonnet, V: boot (they shut by themselves when you drive off). Y: wipers off / on / automatic in rain. */
const PART_NAME = { door: "Doors", bonnet: "Bonnet", boot: "Boot" };
let wiperMode = "auto";
function togglePart(kind) {
  const list = car.userData.openings.filter((p) => p.kind === kind);
  if (!list.length) { flashWarn(`This model has no separate ${PART_NAME[kind].toLowerCase()} to open`, 2000); return; }
  if (Math.abs(state.speed) > 2) { flashWarn("Stop first", 1200); return; }
  const open = list[0].want ? 0 : 1;
  for (const p of list) p.want = open;
  flashWarn(PART_NAME[kind] + (open ? " open" : " closed"), 1200);
}
function updateParts(dt) {
  const u = car.userData;
  if (Math.abs(state.speed) > 2) for (const p of u.openings) p.want = 0;
  moveOpenings(u.openings, dt);
  for (const m of u.mirrors) if (m.side !== "C") m.mesh.visible = state.cam !== "bumper";
  const reverse = state.speed < -0.3;
  const blink = blinkOn();
  setLamps(u.lampParts, { head: lamps.head, brake: state.braking, reverse, left: blink && ["left", "hazard"].includes(lamps.blink), right: blink && ["right", "hazard"].includes(lamps.blink) });
  for (const e of u.extra) e.l.visible = e.kind === "brake" ? state.braking : e.kind === "head" ? lamps.head : reverse;
  const on = wiperMode === "on" || (wiperMode === "auto" && wx.rain > 0.15 && !tunnelAt(state.z));
  if (on || u.wipe % (Math.PI * 2) > 0.05) {
    const before = Math.floor(u.wipe / (Math.PI * 2));
    u.wipe += dt * (wx.rain > 0.7 ? 7 : 5);
    if (!on && Math.floor(u.wipe / (Math.PI * 2)) > before) u.wipe = 0;                                   // finish the stroke, then park
    moveWipers(u.wipers, u.wipe);
  }
}

function physics(dt) {
  const spec = CARS[state.carIdx];
  const keyGas = keys.has("KeyW") || keys.has("ArrowUp");
  const up = keyGas || pad.gas > 0.08;
  const down = keys.has("KeyS") || keys.has("ArrowDown") || pad.brake > 0.08;
  const gasAmount = keyGas ? 1 : Math.min(1, pad.gas * 1.1);          // a controller trigger can press the pedal part-way
  const left = keys.has("KeyA") || keys.has("ArrowLeft");
  const right = keys.has("KeyD") || keys.has("ArrowRight");
  const hand = keys.has("Space");
  state.throttle = up;

  const onRoad = Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 0.8;
  const inWater = !onRoad && ground(state.x, state.z) < roadY(state.z) - 2.9;
  if (state.wrecked) {                                   // a wreck: no drive, it skids to a stop
    state.throttle = state.braking = false;
    state.speed -= Math.sign(state.speed) * Math.min(Math.abs(state.speed), 16 * dt);
    state.steer *= 0.9;
    state.x += -Math.sin(state.yaw) * state.speed * dt; state.z += -Math.cos(state.yaw) * state.speed * dt;
    state.time += dt;
    const ty = onRoad ? roadY(state.z) : Math.max(roadY(state.z) - 3.4, ground(state.x, state.z) + 0.15);
    state.y += (ty - state.y) * Math.min(1, dt * 12);
    box.rpm += (IDLE * 0.4 - box.rpm) * Math.min(1, dt * 3);
    return onRoad;
  }
  const maxSpeed = (onRoad ? spec.max : inWater ? 6 : spec.offroad || 20) * (1 - (state.damage || 0) * 0.2);
  state.braking = (down && state.speed > 0.5) || (hand && Math.abs(state.speed) > 0.5);

  const pull = gearbox(dt, up, maxSpeed);
  if (up) state.speed += (state.speed < 0 ? 30 : spec.acc * pull * gasAmount * (1 - Math.max(0, state.speed) / (maxSpeed * 1.05))) * dt;
  else if (!down && state.speed > 3) state.speed -= (0.6 + box.rpm / 4000) * dt;   // engine braking
  if (down) state.speed -= (state.speed > 0 ? 32 : 9) * dt;
  if (state.speed < -12) state.speed = -12;

  const drag = (onRoad ? 0.35 : 2.4) + Math.abs(state.speed) * (onRoad ? 0.004 : 0.03);
  if (!up && !down) state.speed -= Math.sign(state.speed) * Math.min(Math.abs(state.speed), drag * dt * 4);
  else state.speed -= Math.sign(state.speed) * drag * dt * (onRoad ? 0.5 : 2);
  if (state.speed > maxSpeed) state.speed -= Math.min(state.speed - maxSpeed, 25 * dt);
  if (hand) state.speed -= Math.sign(state.speed) * Math.min(Math.abs(state.speed), 9 * dt);

  const target = wheel.steer || pad.steer || (left ? 1 : 0) - (right ? 1 : 0);   // a stick steers part-way; keys and buttons steer fully
  state.steer += (target - state.steer) * Math.min(1, dt * 7);
  const v = Math.abs(state.speed);
  const turnRate = v * Math.tan(state.steer * 0.6) / 2.65;                            // the wheels' own geometry (2.65 m wheelbase)
  const gripRate = (onRoad ? 10.5 * wx.grip : 6.5 * (0.5 + 0.5 * wx.grip)) * (spec.turn / 1.6) / Math.max(v, 1);          // what the tyres can hold, ~1.05 g on tarmac
  const yawRate = Math.sign(turnRate) * Math.min(Math.abs(turnRate), gripRate * (hand ? 1.6 : 1)) * Math.sign(state.speed);
  state.yaw += yawRate * dt;
  state.lat = yawRate * state.speed;                                                    // sideways pull, for body roll
  const slideTarget = hand && Math.abs(state.speed) > 12 ? state.steer * 0.45 : 0;
  state.slide += (slideTarget - state.slide) * Math.min(1, dt * 4);

  state.x += -Math.sin(state.yaw) * state.speed * dt;
  state.z += -Math.cos(state.yaw) * state.speed * dt;
  state.dist += Math.abs(state.speed) * dt; countOdometer(Math.abs(state.speed) * dt);
  state.time += dt;

  const targetY = onRoad ? roadY(state.z) : Math.max(roadY(state.z) - 3.4, ground(state.x, state.z) + 0.15);
  state.y += (targetY - state.y) * Math.min(1, dt * 12);
  return onRoad;
}

function placeCar(dt) {
  car.position.set(state.x, state.y, state.z);
  car.rotation.y = state.yaw;
  const { body, wheels } = car.userData;
  if (car.userData.bodyY === undefined) car.userData.bodyY = body.position.y;
  if (state.wrecked) {                                   // slumped on a broken wheel
    body.rotation.set(-0.035, state.slide, 0.085); body.position.y = car.userData.bodyY - 0.1;
    updateLamps();
    return;
  }
  body.rotation.y = state.slide;
  body.rotation.z += (Math.max(-0.05, Math.min(0.05, -(state.lat || 0) * 0.0035)) - body.rotation.z) * Math.min(1, dt * 5);   // about 2° of lean per g
  const fx = state.x - Math.sin(state.yaw) * 2, fz = state.z - Math.cos(state.yaw) * 2;
  const ahead = Math.abs(across(fx, fz)) < ROAD_W / 2 + 0.8 ? roadY(fz) : ground(fx, fz);
  car.rotation.x = Math.max(-0.4, Math.min(0.4, Math.atan2(ahead - state.y, 2) * 0.8));
  // The body dips under braking and squats under power, like real suspension.
  const accel = dt > 0 ? (state.speed - car.userData.lastSpeed) / dt : 0;
  car.userData.lastSpeed = state.speed;
  const pitch = Math.max(-0.035, Math.min(0.035, accel * 0.0025));
  body.rotation.x += (pitch - body.rotation.x) * Math.min(1, dt * 5);
  for (const w of wheels) {
    w.spin.rotation.x += (state.speed * dt) / car.userData.wheelR;   // models face +z inside the car, so forward is a positive spin
    if (w.steer.userData.front) w.steer.rotation.y = state.steer * 0.45;
  }
  for (const m of car.userData.brakeMats) m.emissiveIntensity = state.braking ? 6 : 0.9;
  updateLamps();
  updateParts(dt);
  const sw = car.userData.steeringWheel;
  if (sw) sw.pivot.quaternion.copy(sw.base).multiply(new THREE.Quaternion().setFromAxisAngle(sw.axis, state.steer * 2.4));
  if (sw?.wheel) moveWheel(sw.wheel, box.gear, keys.has("KeyG"), dt);
}

const camPos = new THREE.Vector3(), camLook = new THREE.Vector3();
/* Cameras. C cycles: chase, far chase, bonnet, bumper, driver's seat, cinematic, free orbit.
   Drag with the mouse to look around (it eases back), wheel to zoom; hold Q / E to look left / right, B to look back.
   O is photo mode: the world freezes, drag and zoom freely, Enter saves a picture. */
const CAM_MODES = ["chase", "far", "hood", "bumper", "cockpit", "cinema", "orbit"];
const CAM_NAMES = { chase: "Chase camera", far: "Far chase camera", hood: "Bonnet camera", bumper: "Bumper camera",
                    cockpit: "Driver's seat", cinema: "Cinematic camera", orbit: "Free orbit camera — drag to turn, wheel to zoom" };
const look = { yaw: 0, pitch: 0, dist: 7, drag: false, side: 0 };
function placeCamera(dt, snap) {
  const mode = state.photo ? "orbit" : state.cam, interior = mode === "hood" || mode === "bumper" || mode === "cockpit";
  const k = snap ? 1 : Math.min(1, dt * 3);
  camera.fov += ((interior ? 66 : 54) + (state.photo ? 0 : Math.min(9, Math.abs(state.speed) * 0.11)) - camera.fov) * k;
  camera.near = interior ? 0.05 : 0.1;
  camera.updateProjectionMatrix();
  if (car.userData.shownFor !== mode) {                 // only when the view changes, not every frame
    car.userData.shownFor = mode;
    car.traverse((o) => { if (o.isMesh && !o.userData.lamp) o.visible = mode !== "bumper"; });
  }
  if (!look.drag && !state.photo && mode !== "orbit") {          // a mouse look eases back to straight ahead
    look.yaw *= 1 - Math.min(1, dt * 2.5); look.pitch *= 1 - Math.min(1, dt * 2.5);
  }
  const side = (keys.has("KeyQ") ? 1.25 : 0) - (keys.has("KeyE") ? 1.25 : 0) + (keys.has("KeyB") ? Math.PI : 0);
  look.side += (side - look.side) * Math.min(1, dt * 8);
  if (mode === "cinema") { cinematicCamera(dt); return; }

  if (interior) {
    const { body, length: L, height: H } = car.userData;
    const at = mode === "hood" ? new THREE.Vector3(0, H * 0.84, -L * 0.2)
             : mode === "bumper" ? new THREE.Vector3(0, 0.5, -L / 2 - 0.05)
             : car.userData.eye ? car.userData.eye.clone() : new THREE.Vector3(-0.36, H * 0.83, L * 0.06);               // driver's eyes, left seat
    body.updateMatrixWorld(true);
    camera.position.copy(body.localToWorld(at));
    body.getWorldQuaternion(camera.quaternion);
    camera.rotateY(look.yaw + look.side + state.slide * 0.4);
    camera.rotateX(look.pitch - 0.03);
    shakeCamera(mode === "bumper" ? 1.4 : 1);
    return;
  }
  // Outside: chase, far chase and free orbit all circle the car at a distance and height.
  const free = mode === "orbit";
  const dist = free ? look.dist : mode === "far" ? 9.5 : 6.4, rise = free ? 0 : mode === "far" ? 2.8 : 1.85;
  const ang = state.yaw + (free ? look.yaw : look.yaw + look.side), pitch = free ? 0.25 + look.pitch : look.pitch * 0.6;
  const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));          // from the car back towards the camera
  const want = car.position.clone().addScaledVector(dir, dist * Math.cos(pitch)).add(new THREE.Vector3(0, rise + dist * Math.sin(pitch), 0));
  want.y = Math.max(want.y, ground(want.x, want.z) + 1.2);
  if (tunnelAt(want.z, 2)) {                                               // stay inside the tube
    const a = across(want.x, want.z), over = Math.abs(a) - (TUBE_W - 0.8), yaw = roadYaw(want.z);
    if (over > 0) { want.x -= Math.sign(a) * over * Math.cos(yaw); want.z += Math.sign(a) * over * Math.sin(yaw); }
    want.y = Math.min(want.y, roadY(want.z) + TUBE_WALL + 1.5);
  }
  const target = free ? car.position.clone().add(new THREE.Vector3(0, 0.8, 0))
                      : car.position.clone().addScaledVector(dir, -5).add(new THREE.Vector3(0, 1.05, 0));
  if (snap || free) { camPos.copy(want); camLook.copy(target); }
  else { const e = 1 - Math.exp(-dt * 6); camPos.lerp(want, e); camLook.lerp(target, e); }
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  if (!free) shakeCamera(0.6);
}
function setCamera(mode) {
  state.cam = mode; cine.until = 0; look.yaw = look.pitch = 0;
  flashWarn(CAM_NAMES[mode], 1400);
}
function setPhoto(on) {
  state.photo = on;
  look.yaw = 0; look.pitch = 0.1; look.dist = 6.5;
  document.body.classList.toggle("photo", on);
  keys.clear();
  updateSound();
}
function savePhoto() {
  if (fxOn) composer.render(); else renderer.render(scene, camera);
  if (journey?.onPhoto(renderer.domElement)) return;           // Journey: into the postcard album instead of a download
  renderer.domElement.toBlob((b) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = "roam-free-ride-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + ".png";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  });
}

/** Road texture through the tyres: a small, fast tremble that grows with speed, more off the road; and a slight lean into turns. */
function shakeCamera(k) {
  const t = state.time, sp = Math.min(1, Math.abs(state.speed) / 60);
  const rough = Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 0.8 ? 1 : 3.5;
  const a = 0.0025 * sp * rough * k;
  camera.rotateX((Math.sin(t * 31) * 0.6 + Math.sin(t * 53 + 1.3) * 0.4) * a);
  camera.rotateY(Math.sin(t * 23 + 0.7) * a * 0.5);
  camera.rotateZ(-state.steer * sp * 0.025 * k + Math.sin(t * 41 + 2.1) * a * 0.4);
}

/* Tyre marks and dust. Skids leave dark strips on the tarmac; driving on dirt or grass throws up dust,
   and a sliding car on tarmac makes tyre smoke. */
const fx = { marks: null, markI: 0, prev: [null, null], dust: null, parts: [], next: 0 };
function initTyreEffects() {
  const MARKS = 600;
  const plane = new THREE.PlaneGeometry(0.22, 1).rotateX(-Math.PI / 2);
  fx.marks = new THREE.InstancedMesh(plane, new THREE.MeshBasicMaterial({ color: "#050505", transparent: true, opacity: 0.45, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -3 }), MARKS);
  fx.marks.count = 0; fx.marks.frustumCulled = false;
  scene.add(fx.marks);

  const N = 260, c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.5, "rgba(255,255,255,0.45)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(N * 4), 4));
  fx.dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 2.2, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true,
    depthWrite: false, sizeAttenuation: true }));
  fx.dust.frustumCulled = false;
  scene.add(fx.dust);
  for (let i = 0; i < N; i++) fx.parts.push({ life: 0, max: 1, v: new THREE.Vector3(), col: new THREE.Color() });
}
const DUST = new THREE.Color(1.5, 1.22, 0.9), SMOKE = new THREE.Color(1.05, 1.05, 1.1), SPRAY = new THREE.Color(0.95, 1.0, 1.08);
function updateTyreEffects(dt, onRoad) {
  const sp = Math.abs(state.speed), rear = car.userData.wheels.filter((w) => !w.steer.userData.front);
  const skid = onRoad && sp > 6 && (Math.abs(state.slide) > 0.1 || (keys.has("Space") && sp > 10) || (state.braking && sp > 18));
  const dusty = !onRoad && sp > 3, spray = onRoad && wx.wet > 0.5 && sp > 7;     // a wet road throws up spray
  const p = new THREE.Vector3();
  rear.forEach((w, k) => {
    w.steer.getWorldPosition(p);
    p.y = roadY(p.z) + 0.03;
    const prev = fx.prev[k];
    if (skid && prev && prev.distanceTo(p) > 0.05) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.atan2(p.x - prev.x, p.z - prev.z));
      m.compose(prev.clone().add(p).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, prev.distanceTo(p) + 0.04));
      fx.marks.setMatrixAt(fx.markI, m);
      fx.markI = (fx.markI + 1) % 600;
      fx.marks.count = Math.max(fx.marks.count, fx.markI || 600);
      fx.marks.instanceMatrix.needsUpdate = true;
    }
    fx.prev[k] = skid ? (prev && prev.distanceTo(p) <= 0.05 ? prev : p.clone()) : null;
    if (dusty || skid || spray) {                         // a puff or two behind each rear wheel
      const n = dusty ? Math.min(3, 1 + sp / 15) : spray ? Math.min(3, sp / 18) : 1;
      for (let j = 0; j < n; j++) {
        const q = fx.parts[fx.next]; fx.next = (fx.next + 1) % fx.parts.length;
        q.life = q.max = (dusty ? 1.4 : 1.0) + Math.random() * 0.8;
        q.pos = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, dusty ? 0 : 0.15, (Math.random() - 0.5) * 0.4));
        if (dusty) q.pos.y = ground(p.x, p.z) + 0.1;
        q.v.set((Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.5)
           .add(new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)).multiplyScalar(sp * 0.12));
        q.col.copy(dusty ? DUST : spray && !skid ? SPRAY : SMOKE);
        q.a = dusty ? Math.min(0.45, 0.12 + sp / 60) : spray && !skid ? Math.min(0.3, 0.06 + sp / 200) * wx.wet : 0.14;
      }
    }
  });
  const pos = fx.dust.geometry.attributes.position, col = fx.dust.geometry.attributes.color;
  fx.parts.forEach((q, i) => {
    if (q.life > 0) {
      q.life -= dt;
      q.pos.addScaledVector(q.v, dt);
      q.v.multiplyScalar(1 - dt * 1.2);
      pos.setXYZ(i, q.pos.x, q.pos.y, q.pos.z);
      const a = Math.max(0, q.life / q.max) * q.a;
      col.setXYZW(i, q.col.r, q.col.g, q.col.b, a);
    } else col.setW(i, 0);
  });
  pos.needsUpdate = col.needsUpdate = true;
}

/* Clouds: a dome of slowly drifting cloud drawn over the photographed sky (which has none), lit warm on the
   side facing the low sun, with bright edges when you look towards it. */
let clouds = null;
function initClouds() {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uSun: { value: SUN_DIR }, uSky: { value: FOG_RAW }, uGlow: { value: 1 }, uCover: { value: 0 } },
    vertexShader: `varying vec3 vDir; void main() { vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      uniform float uTime, uGlow, uCover; uniform vec3 uSun, uSky; varying vec3 vDir;
      float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
      float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
        return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p) { float v = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { v += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return v; }
      void main() {
        vec3 d = normalize(vDir);
        if (d.y < 0.01) discard;
        vec2 p = d.xz / (d.y + 0.1) * 0.9 + vec2(uTime * 0.012, uTime * 0.004);
        float c = fbm(p), dens = smoothstep(0.42 - uCover * 0.42, 0.72 - uCover * 0.3, c);
        if (dens < 0.01) discard;
        float lit = clamp(0.5 + (fbm(p + uSun.xz * 0.06) - c) * 4.0, 0.0, 1.0);        // brighter on the sun side
        float toSun = pow(max(dot(d, uSun), 0.0), 6.0);
        vec3 shade = uSky * vec3(0.45, 0.44, 0.58), light = uSky * vec3(1.35, 1.12, 0.95);
        vec3 col = mix(shade, light, lit) + vec3(1.6, 1.1, 0.7) * toSun * (1.0 - dens) * 2.0 * uGlow;   // glowing silver lining
        col *= 1.0 - uCover * 0.6;                                           // heavy cloud is dark grey
        gl_FragColor = vec4(col, min(1.0, dens * (0.9 + uCover * 0.3)) * smoothstep(0.01, 0.12, d.y));
      }`,
    transparent: true, depthWrite: false, side: THREE.BackSide, fog: false,
  });
  clouds = new THREE.Mesh(new THREE.SphereGeometry(2200, 48, 24), mat);
  clouds.renderOrder = -1;
  clouds.frustumCulled = false;
  scene.add(clouds);
}

/* Far mountains: real 3D ranges all round the horizon — rock with ridges and gullies, lit by the sun, dense forest on the
   lower slopes, snow on the peaks — fading into the haze with distance. They travel with the camera. */
let mountains = null;
function initMountains() {
  const SEG = 540, RINGS = 34, R0 = 700, R1 = 2100, pos = [], col = [], idx = [], c = new THREE.Color();
  const forest = new THREE.Color(0.035, 0.05, 0.03), rock = new THREE.Color(0.13, 0.12, 0.115), rockDark = new THREE.Color(0.05, 0.05, 0.055);
  for (let j = 0; j <= RINGS; j++) {
    const rr = j / RINGS, R = R0 + (R1 - R0) * Math.pow(rr, 1.3);
    for (let i = 0; i <= SEG; i++) {
      const a = (i / SEG) * Math.PI * 2, x = Math.sin(a) * R, z = Math.cos(a) * R;
      // several ranges one behind another: low forested foothills in front, tall rocky peaks behind
      const env = smooth(0, 0.18, rr) * (0.45 + 0.55 * smooth(0.15, 0.6, rr)) * (1 - smooth(0.85, 1, rr) * 0.6);
      const ridge = ridged(x / 520, z / 520, 6), big = 0.55 + 0.45 * vnoise(x / 1400 + 3, z / 1400 - 7);
      const h = -60 + env * (120 + 520 * ridge * big);
      pos.push(x, h, z);
      // colour: forest low down, bare rock above, dark rock in the gullies; snow is added by the shader by height and slope
      const gully = Math.pow(1 - ridge, 3);
      c.copy(rock).lerp(rockDark, Math.min(1, gully * 1.4)).lerp(forest, 1 - smooth(60, 200, h));
      col.push(c.r, c.g, c.b);
      if (i < SEG && j < RINGS) { const k = j * (SEG + 1) + i; idx.push(k, k + SEG + 1, k + 1, k + 1, k + SEG + 1, k + SEG + 2); }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, fog: false });
  m.userData.u = { uHaze: { value: FOG_RAW }, uSnowLine: { value: 260 }, uRockTex: { value: groundTex.aerial_rocks_02_diff } };
  m.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, m.userData.u);
    sh.vertexShader = "varying vec3 vMW; varying vec3 vMN;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
      vMW = position; vMN = normal;`);
    sh.fragmentShader = "uniform vec3 uHaze; uniform float uSnowLine; uniform sampler2D uRockTex; varying vec3 vMW; varying vec3 vMN;\n" + sh.fragmentShader
      .replace("#include <color_fragment>", `#include <color_fragment>
        vec3 rk = texture2D(uRockTex, vMW.xz / 90.0).rgb;
        diffuseColor.rgb *= 0.55 + 0.9 * rk;                                                   // rock grain
        float level = smoothstep(0.55, 0.85, normalize(vMN).y);
        float snow = smoothstep(uSnowLine - 40.0, uSnowLine + 40.0, vMW.y + rk.r * 60.0) * (0.35 + 0.65 * level);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.78, 0.81, 0.86), snow);`)
      .replace("#include <dithering_fragment>", `#include <dithering_fragment>
        float dist = length(vMW.xz);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, uHaze, smoothstep(500.0, 2200.0, dist) * 0.82 + 0.1);   // aerial haze: far ranges pale and blue`);
  };
  mountains = new THREE.Mesh(g, m);
  mountains.frustumCulled = false;
  mountains.renderOrder = -1;
  scene.add(mountains);
}

/* Cinematic camera: roadside shots the car drives past, and slow drone circles, cutting between them. */
const cine = { at: new THREE.Vector3(), until: 0, kind: 0, a: 0 };
function cinematicCamera(dt) {
  const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
  const far = camera.position.distanceTo(car.position);
  if (state.time > cine.until || (cine.kind === 0 && far > 75)) {
    cine.kind = (cine.kind + 1) % 2;
    cine.until = state.time + 7 + Math.random() * 4;
    if (cine.kind === 0) {
      const z = state.z + fwd.z * (35 + Math.random() * 30), side = Math.random() < 0.5 ? -1 : 1;
      const x = roadX(z) + side * wide(z) * (tunnelAt(z, 3) ? 10 : RAIL + 1 + Math.random() * 6);
      cine.at.set(x, Math.max(ground(x, z), roadY(z)) + 1.2 + Math.random() * 3, z);
    } else cine.a = state.yaw + Math.PI * (0.6 + Math.random() * 0.8);
  }
  if (cine.kind === 0) camera.position.copy(cine.at);
  else {
    cine.a += dt * 0.12;
    const far = tunnelAt(state.z, 12) ? 6 : 13;
    camera.position.set(car.position.x + Math.sin(cine.a) * far, car.position.y + (far < 13 ? 2.2 : 4.5), car.position.z + Math.cos(cine.a) * far);
    camera.position.y = Math.max(camera.position.y, ground(camera.position.x, camera.position.z) + 1.5);
  }
  camera.fov = 50; camera.updateProjectionMatrix();
  camera.lookAt(car.position.x, car.position.y + 0.8, car.position.z);
}

/* Music: slow, warm chords and a few soft high notes, made live (no audio files). N turns it on or off. */
const music = { on: true, out: null, next: 0, step: 0 };
function initMusic(ctx) {
  const out = ctx.createGain(); out.gain.value = 0.05;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 1500;
  const delay = ctx.createDelay(2), fb = ctx.createGain(); delay.delayTime.value = 0.48; fb.gain.value = 0.38;
  lp.connect(out); lp.connect(delay); delay.connect(fb).connect(delay); delay.connect(out); out.connect(ctx.destination);
  music.out = out; music.in = lp; music.ctx = ctx; music.next = ctx.currentTime + 0.5;
}
const CHORDS = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 66]];   // Am7, Fmaj7, Cmaj7, G6-ish
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
function tone(f, t, len, vol, type) {
  const ctx = music.ctx, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 8;
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (type === "sine" ? 0.02 : 1.6));
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  o.connect(g).connect(music.in); o.start(t); o.stop(t + len + 0.1);
}
function updateMusic() {
  if (!music.ctx) return;
  music.out.gain.setTargetAtTime(music.on && !sound.muted && !state.paused ? 0.05 * settings.musicVol : 0, music.ctx.currentTime, 0.4);
  while (music.next < music.ctx.currentTime + 1) {
    const t = music.next, ch = CHORDS[music.step % 4];
    for (const n of ch) tone(hz(n - 12), t, 8.5, 0.16, "triangle");
    for (let k = 0; k < 3; k++) if (Math.random() < 0.7) tone(hz(ch[Math.floor(Math.random() * 4)] + 12), t + 1 + k * 2.2 + Math.random(), 3, 0.12, "sine");
    music.step++; music.next += 8;
  }
}

/* =====================================================================
   Settings (kept between visits): time of day, speed units, picture quality, mirror, volumes
   ===================================================================== */
const settings = Object.assign({ mode: "free", weather: "random", route: "all", time: "dusk", units: "kmh", quality: "ultra", mirror: true, carVol: 1, musicVol: 1, showFps: false, autoRes: true },
  JSON.parse(localStorage.getItem("rfr-settings") || "{}"));
// Older saved choices -> the 5 resolutions (Sharpest was the full device resolution)
if (!localStorage.getItem("rfr-res5")) settings.quality = { auto: "ultra", high: "ultra", balanced: "medium", fast: "low" }[settings.quality] ?? settings.quality;
if (!JSON.parse(localStorage.getItem("rfr-settings") || "{}").quality && TOUCH) settings.quality = "medium";   // phones and tablets start at Medium
localStorage.setItem("rfr-res5", "1");
if (settings.weather === "auto" && !localStorage.getItem("rfr-wx-random")) settings.weather = "random";   // the new default, once
localStorage.setItem("rfr-wx-random", "1");
const saveSettings = () => localStorage.setItem("rfr-settings", JSON.stringify(settings));
const speedIn = (ms) => Math.round(Math.abs(ms) * (settings.units === "mph" ? 2.23694 : 3.6));
const unitLabel = () => (settings.units === "mph" ? "MPH" : "KM/H");

/* Frame counter (` key or the menu): frames per second, once a second. */
const perf = { frames: 0, fpsShown: 0, fpsAt: 0, scale: 1, slow: 0, fast: 0 };
function countFrames(now) {
  perf.frames++;
  if (now > perf.fpsAt) {                               // frame counter, once a second
    perf.fpsShown = Math.round(perf.frames * 1000 / (now - perf.fpsAt + 1000));
    perf.frames = 0; perf.fpsAt = now + 1000;
    if (settings.showFps) $("hudFps").textContent = perf.fpsShown + " FPS";
    adaptResolution();
  }
}
/* Automatic resolution: if the device can't keep up for a few seconds the picture is drawn a little smaller
   (the screen scales it to fit), and it climbs back to full sharpness as soon as there is room again. */
function adaptResolution() {
  if (!settings.autoRes || !state.running || state.paused || state.photo || document.hidden) { perf.slow = perf.fast = 0; return; }
  const fps = perf.fpsShown;
  if (fps < 28) { perf.slow++; perf.fast = 0; } else if (fps >= 56) { perf.fast++; perf.slow = 0; } else perf.slow = perf.fast = 0;
  if (perf.slow >= 3 && perf.scale > 0.8) { perf.scale = Math.max(0.8, perf.scale - 0.1); perf.slow = 0; applyQuality(); }
  else if (perf.fast >= 8 && perf.scale < 1) { perf.scale = Math.min(1, perf.scale + 0.1); perf.fast = 0; applyQuality(); }
}
function applyQuality() {
  // Resolution: how many pixels are drawn for each pixel of the window. The screen scales the picture to fit.
  let pr = { ultra: Math.min(devicePixelRatio, 2), high: Math.min(devicePixelRatio, 1.5), medium: 1, low: 1, verylow: 1 }[settings.quality] ?? 1;
  pr = Math.max(Math.min(pr, 0.9), pr * (settings.autoRes ? perf.scale : 1));
  renderer.setPixelRatio(pr);
  renderer.setSize(viewW(), viewH());
  composer.setPixelRatio(pr);
  composer.setSize(viewW(), viewH());
  lensPass.uniforms.uPx.value.set(1 / (viewW() * pr), 1 / (viewH() * pr));
}

/* Time of day. The sky photo is a dusk; later times dim it, cool the light, bring out stars and switch the lamps on. */
const TIMES = {
  dusk:  { sky: 1,    env: 0.8,  sun: 3.2,  sunCol: "#ffc89a", hemi: 0.35, fog: 1,    glow: 1,   stars: 0,   exp: 0.55, lights: false },
  late:  { sky: 0.3,  env: 0.3,  sun: 0.9,  sunCol: "#ff9a6a", hemi: 0.16, fog: 0.4,  glow: 0.4, stars: 0.35, exp: 0.7, lights: true },
  night: { sky: 0.035, env: 0.12, sun: 0.4, sunCol: "#8fa8e0", hemi: 0.2, fog: 0.06, glow: 0,   stars: 1,   exp: 0.95, lights: true },
};
let hemi = null, stars = null;
const FOG0 = new THREE.Color(), FOG_RAW0 = new THREE.Color();
let fogSaved = false;                                    // the sky photo's own horizon colours, kept before any dimming
function applyTime() {
  const t = TIMES[settings.time] || TIMES.dusk;
  if (!fogSaved) { FOG0.copy(FOG); FOG_RAW0.copy(FOG_RAW); fogSaved = true; }
  scene.backgroundIntensity = t.sky;
  scene.environmentIntensity = t.env;
  scene.userData.baseSky = t.sky; scene.userData.baseEnv = t.env;
  sun.intensity = t.sun; sun.color.set(t.sunCol); sun.userData.base = sun.color.clone(); sun.userData.baseI = t.sun;
  hemi.intensity = t.hemi;
  FOG.copy(FOG0).multiplyScalar(t.fog); FOG_RAW.copy(FOG_RAW0).multiplyScalar(t.fog);   // the clouds read FOG_RAW too
  setLens(fxOn);
  clouds.material.uniforms.uGlow.value = t.glow;
  mountains.material.color.setScalar(Math.max(0.08, t.fog));
  stars.material.opacity = t.stars; stars.visible = t.stars > 0;

  renderer.toneMappingExposure = t.exp; renderer.userData = { ...(renderer.userData || {}), baseExposure: t.exp };
  lamps.head = t.lights || lamps.head;
}
function initStars() {
  const n = 2500, p = new Float32Array(n * 3), v = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    do v.set(Math.random() * 2 - 1, Math.random(), Math.random() * 2 - 1); while (v.lengthSq() > 1 || v.y < 0.03);
    v.normalize().multiplyScalar(2100).toArray(p, i * 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  stars = new THREE.Points(g, new THREE.PointsMaterial({ color: "#dfe8ff", size: 1.6, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
  stars.frustumCulled = false; stars.renderOrder = -2;
  scene.add(stars);
}

/* Rear-view mirror: in the interior cameras a real mirror view of the road behind, drawn at the top of the screen. */
const mirror = { rt: null, cam: null, scene: null, ortho: null, el: null };
function initMirror() {
  mirror.rt = new THREE.WebGLRenderTarget(640, 200, { type: THREE.HalfFloatType, samples: 2 });
  mirror.cam = new THREE.PerspectiveCamera(32, 640 / 200, 0.2, 1500);
  const tex = mirror.rt.texture;
  tex.repeat.x = -1; tex.offset.x = 1;                 // a mirror shows the world reversed
  tex.wrapS = THREE.RepeatWrapping;
  mirror.scene = new THREE.Scene();
  mirror.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex })));
  mirror.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  mirror.el = document.getElementById("mirrorFrame");
}
function renderMirror() {
  const interior = !state.photo && ["hood", "bumper", "cockpit"].includes(state.cam);
  mirror.el.hidden = !(settings.mirror && interior && state.running);
  if (mirror.el.hidden) return;
  const { body, height: H } = car.userData;
  mirror.turn = ((mirror.turn || 0) + 1) % (LOW_MEM ? 3 : 2);       // the view behind is redrawn every second or third frame, which looks the same and costs far less
  if (!mirror.turn) {
  body.updateMatrixWorld(true);
  mirror.cam.position.copy(body.localToWorld(new THREE.Vector3(0, H * 0.95, 0)));
  body.getWorldQuaternion(mirror.cam.quaternion);
  mirror.cam.rotateY(Math.PI);                          // looking back
  mirror.cam.rotateX(-0.02);
  const shown = car.visible; car.visible = false;
  const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  renderer.setRenderTarget(mirror.rt); renderer.render(scene, mirror.cam); renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = auto; car.visible = shown;
  }
  const w = mirror.el.offsetWidth, h = mirror.el.offsetHeight, x = mirror.el.offsetLeft - w / 2, y = viewH() - mirror.el.offsetTop - h;
  renderer.autoClear = false;
  renderer.setViewport(x, y, w, h);
  renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
  renderer.render(mirror.scene, mirror.ortho);
  renderer.setScissorTest(false); renderer.setViewport(0, 0, viewW(), viewH()); renderer.autoClear = true;
}

/* Instrument cluster: a live display just behind the steering wheel — rev counter with needle, speed, gear,
   indicator and headlight tell-tales, gearbox mode, and a clock. */
function buildCluster(sw, model, body) {
  body.updateMatrixWorld(true);
  const wheel = body.worldToLocal(sw.pivot.getWorldPosition(new THREE.Vector3())), panels = screenPanels(model, body).sort((a, b) => Math.abs(a.at.x - wheel.x) - Math.abs(b.at.x - wheel.x));
  const dials = panels[0] && Math.abs(panels[0].at.x - wheel.x) < 0.15 ? panels.shift() : null, middle = panels.find((q) => Math.abs(q.at.x) < 0.25);
  const cv = document.createElement("canvas"); cv.width = 768; cv.height = 280;
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const mat = new THREE.MeshBasicMaterial({ map: tex, transparent: true });
  mat.color.setScalar(2.2);                              // a lit screen, still readable after the film curve
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(0.32, 0.117), mat);
  const n = new THREE.Vector3(0, 0, 1).applyQuaternion(sw.base);      // towards the driver
  mesh.position.copy(sw.pivot.position).addScaledVector(n, -0.07).add(new THREE.Vector3(0, 0.1, 0));   // in front of the car's own dials
  const x = new THREE.Vector3(0, 1, 0).cross(n).normalize(), y = new THREE.Vector3().crossVectors(n, x);   // face the driver, top up
  mesh.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, n));
  mesh.renderOrder = 3;
  sw.pivot.parent.add(mesh);
  const lay = (o, q) => { body.add(o); o.position.copy(q.at); o.quaternion.copy(q.turn); o.scale.set(q.w / o.geometry.parameters.width, q.h / o.geometry.parameters.height, 1); };
  if (dials) lay(mesh, dials);                            // the car has its own dial panel: the live dials go exactly on it
  let centre = null;
  if (middle) {
    const cv = document.createElement("canvas"); cv.width = 512; cv.height = Math.round(512 * Math.min(2, Math.max(0.35, middle.h / middle.w)));
    const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const o = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(1.5, 1.5, 1.5) }));
    lay(o, middle); centre = { cv, ctx: cv.getContext("2d"), tex, mesh: o, next: 0 };
  }
  return { cv, ctx: cv.getContext("2d"), tex, mesh, next: 0, onPanel: !!dials, centre };
}
const odo = (() => { try { return JSON.parse(localStorage.getItem("rfr-odometer")) || {}; } catch { return {}; } })();      // metres driven, car by car
function countOdometer(m) {
  const id = CARS[state.carIdx].id; odo[id] = (odo[id] || 0) + m;
  if (performance.now() > (countOdometer.next || 0)) { countOdometer.next = performance.now() + 5000; try { localStorage.setItem("rfr-odometer", JSON.stringify(odo)); } catch { /* private window */ } }
}
const clockText = () => { const t = ({ dusk: 19 * 60 + 40, late: 20 * 60 + 25, night: 22 * 60 + 10 }[settings.time] || 0) + Math.floor(state.time / 60); return String(Math.floor(t / 60) % 24).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0"); };
/** The centre screen: a map of the real road ahead with the other cars on it, the clock, the weather, the place and the distance driven. */
function drawCentre(s, now) {
  if (now < s.next) return;
  s.next = now + 250;
  const c = s.ctx, W = s.cv.width, H = s.cv.height, k = Math.min(1, H / 300), mi = settings.units === "mph", per = mi ? 1609.34 : 1000;
  c.fillStyle = "#0b1018"; c.fillRect(0, 0, W, H);
  const top = 54 * k, bot = H - 62 * k, me = bot - 24 * k, reach = 900, y = (d) => me - (me - top) * d / reach, x0 = roadX(state.z), turn = (roadX(state.z - 10) - x0) / 10;
  const x = (d) => W / 2 + (roadX(state.z - d) - x0 - turn * d) * 0.42 * k;
  c.save(); c.beginPath(); c.rect(0, top, W, bot - top); c.clip();
  for (const [w, col] of [[26, "#26374d"], [16, "#3f8cff"]]) {
    c.lineWidth = w * k; c.strokeStyle = col; c.lineJoin = c.lineCap = "round"; c.beginPath();
    for (let d = -60; d <= reach; d += 20) c[d === -60 ? "moveTo" : "lineTo"](x(d), y(d));
    c.stroke();
  }
  c.strokeStyle = "#0e1622"; c.lineWidth = 9 * k;           // tunnels show as a dark stretch
  for (let d = 0; d < reach; d += 20) if (tunnelAt(state.z - d, 0)) { c.beginPath(); c.moveTo(x(d), y(d)); c.lineTo(x(d + 20), y(d + 20)); c.stroke(); }
  c.fillStyle = "#ffb02e";
  for (const t of traffic) { const d = state.z - t.z; if (t.mesh.visible && d > -50 && d < reach) { c.beginPath(); c.arc(x(d), y(d), 5 * k, 0, 7); c.fill(); } }
  c.fillStyle = "#fff"; c.beginPath(); c.moveTo(W / 2, me - 17 * k); c.lineTo(W / 2 + 13 * k, me + 12 * k); c.lineTo(W / 2, me + 5 * k); c.lineTo(W / 2 - 13 * k, me + 12 * k); c.fill();
  c.restore();
  c.textBaseline = "middle"; c.fillStyle = "#f4f1ea"; c.font = "800 " + 30 * k + "px system-ui"; c.textAlign = "left"; c.fillText(clockText(), 20, top / 2);
  c.textAlign = "right"; c.font = "700 " + 24 * k + "px system-ui"; c.fillText(WEATHERS[wx.kind]?.name || "", W - 20, top / 2);
  c.textAlign = "left"; c.fillText(BIOMES[biomeMix(state.z)[0][0]].name, 20, (bot + H) / 2);
  c.textAlign = "right"; c.fillText(((odo[CARS[state.carIdx].id] || 0) / per).toFixed(1) + (mi ? " mi" : " km"), W - 20, (bot + H) / 2);
  s.tex.needsUpdate = true;
}
function drawCluster(cl) {
  const now = performance.now();
  if (cl.centre) drawCentre(cl.centre, now);
  if (now < cl.next) return;
  cl.next = now + 66;                                    // about 15 updates a second is plenty for a display
  if (cl.flip === undefined) {                           // some models are built mirrored: read the display the right way round
    cl.mesh.updateWorldMatrix(true, false);
    cl.flip = cl.mesh.matrixWorld.determinant() < 0;
    if (cl.flip) { cl.tex.repeat.x = -1; cl.tex.offset.x = 1; cl.tex.wrapS = THREE.RepeatWrapping; }
  }
  const c = cl.ctx, W = 768, H = 280;
  c.clearRect(0, 0, W, H);
  c.fillStyle = cl.onPanel ? "#06080c" : "rgba(6,8,12,0.94)"; c.beginPath(); if (cl.onPanel) c.rect(0, 0, W, H); else c.roundRect(4, 4, W - 8, H - 8, 40); c.fill();
  // rev counter
  const cx = 384, cy = 230, R = 190, a0 = Math.PI * 0.92, a1 = Math.PI * 2.08, rpm = box.rpm / LIMIT;
  c.lineCap = "round";
  c.lineWidth = 16; c.strokeStyle = "rgba(255,255,255,0.14)"; c.beginPath(); c.arc(cx, cy, R, a0, a1); c.stroke();
  c.strokeStyle = "#e23b2e"; c.beginPath(); c.arc(cx, cy, R, a0 + (a1 - a0) * REDLINE / LIMIT, a1); c.stroke();
  c.strokeStyle = box.rpm > REDLINE ? "#ff5a48" : "#f4f1ea"; c.beginPath(); c.arc(cx, cy, R, a0, a0 + (a1 - a0) * rpm); c.stroke();
  c.fillStyle = "rgba(255,255,255,0.6)"; c.font = "600 20px system-ui"; c.textAlign = "center";
  for (let k = 0; k <= 8; k++) { const a = a0 + (a1 - a0) * (k * 1000 / LIMIT); c.fillText(k, cx + Math.cos(a) * (R - 34), cy + Math.sin(a) * (R - 34) + 7); }
  const an = a0 + (a1 - a0) * rpm;
  c.strokeStyle = "#ff7a2a"; c.lineWidth = 6; c.beginPath(); c.moveTo(cx + Math.cos(an) * 40, cy + Math.sin(an) * 40); c.lineTo(cx + Math.cos(an) * (R - 6), cy + Math.sin(an) * (R - 6)); c.stroke();
  // gear and speed
  c.fillStyle = "#fff"; c.font = "italic 900 96px system-ui";
  c.fillText(state.speed < -0.3 ? "R" : state.speed < 0.5 && !state.throttle ? "N" : box.gear, cx, 196);
  c.textAlign = "left"; c.font = "800 64px system-ui"; c.fillText(speedIn(state.speed), 34, 96);
  c.font = "700 20px system-ui"; c.fillStyle = "rgba(255,255,255,0.6)"; c.fillText(unitLabel(), 38, 124);
  c.fillText(box.manual ? "MANUAL" : "AUTO", 38, 236);
  // tell-tales and clock
  const blink = blinkOn();
  c.font = "800 34px system-ui";
  c.fillStyle = blink && (lamps.blink === "left" || lamps.blink === "hazard") ? "#38e06a" : "rgba(255,255,255,0.12)"; c.fillText("◀", 34, 186);
  c.fillStyle = lamps.head ? "#5aa0ff" : "rgba(255,255,255,0.12)"; c.fillText("◉", 92, 186);
  c.textAlign = "right";
  c.fillStyle = blink && (lamps.blink === "right" || lamps.blink === "hazard") ? "#38e06a" : "rgba(255,255,255,0.12)"; c.fillText("▶", W - 34, 186);
  c.font = "700 30px system-ui"; c.fillStyle = "rgba(255,255,255,0.8)";
  c.fillText(clockText(), W - 34, 80);
  c.font = "700 20px system-ui"; c.fillStyle = "rgba(255,255,255,0.6)";
  c.fillText("TRIP " + (state.dist / (settings.units === "mph" ? 1609.34 : 1000)).toFixed(1) + (settings.units === "mph" ? " mi" : " km"), W - 34, 236);
  c.fillText("ODO " + String(Math.floor((odo[CARS[state.carIdx].id] || 0) / (settings.units === "mph" ? 1609.34 : 1000))).padStart(6, "0"), W - 34, 210);
  // warnings: brake or handbrake on, damage, a door open
  c.textAlign = "right"; c.font = "800 15px system-ui";
  const lit = (on, color, text, x) => { c.fillStyle = on ? color : "rgba(255,255,255,0.10)"; c.fillText(text, x, 130); };
  lit(state.braking || keys.has("Space"), "#ff4a3a", "BRAKE", W - 34); lit(state.damage > 0 || state.wrecked, "#ffb02e", "CHECK", W - 92); lit(car.userData.openings.some((p) => p.a > 0.02), "#ff4a3a", "DOOR", W - 152);
  cl.tex.needsUpdate = true;
}

/* =====================================================================
   Weather. Six kinds; on "Auto" each landscape has its own climate and the weather changes along the road and over time.
   Everything follows it: clouds, sun and sky light, mist, wet shiny roads with less grip, spray from the tyres, rain or
   snow falling, snow settling on the land, wind in the grass and trees, rain and thunder sounds, lightning, headlights.
   ===================================================================== */
const WEATHERS = {
  clear:  { name: "Clear",       cover: 0,    rain: 0,   snow: 0, fog: 1,   sun: 1,    sky: 1,    wet: 0,   wind: 0.7, grip: 1,    storm: 0 },
  cloudy: { name: "Cloudy",      cover: 0.6,  rain: 0,   snow: 0, fog: 1.3, sun: 0.45, sky: 0.7,  wet: 0,   wind: 1.1, grip: 1,    storm: 0 },
  rain:   { name: "Rain",        cover: 0.88, rain: 0.7, snow: 0, fog: 1.9, sun: 0.18, sky: 0.45, wet: 1,   wind: 1.6, grip: 0.78, storm: 0 },
  storm:  { name: "Thunderstorm", cover: 1,   rain: 1,   snow: 0, fog: 2.4, sun: 0.07, sky: 0.28, wet: 1,   wind: 3,   grip: 0.7,  storm: 1 },
  snow:   { name: "Snowfall",    cover: 0.8,  rain: 0,   snow: 1, fog: 2.3, sun: 0.3,  sky: 0.62, wet: 0.35, wind: 1.1, grip: 0.58, storm: 0 },
  fog:    { name: "Fog",         cover: 0.45, rain: 0,   snow: 0, fog: 4.6, sun: 0.35, sky: 0.6,  wet: 0.25, wind: 0.3, grip: 0.95, storm: 0 },
};
// Each landscape's climate: the weathers "Auto" chooses from there
const CLIMATE = [["clear", "cloudy", "rain"], ["clear", "fog", "cloudy"], ["clear", "cloudy", "rain"], ["cloudy", "clear", "storm"],
  ["clear", "clear", "storm"], ["snow", "clear", "fog"], ["cloudy", "rain", "clear"], ["fog", "rain", "storm"], ["clear", "storm", "clear"], ["clear", "rain", "cloudy"]];
const wx = { ...WEATHERS.clear, kind: "clear", settle: 0, flash: 0, nextFlash: 0 };
/* Random (the default): any of the six, changing every couple of minutes and from one stretch of road to the next.
   Auto: only the weathers that suit each landscape's climate. */
function weatherWanted() {
  if (settings.weather && settings.weather !== "auto" && settings.weather !== "random") return settings.weather;
  const idx = Math.floor((-state.z + BIOME_OFFSET) / BIOME_LEN), land = ROUTE[mod(idx, ROUTE.length)];
  const list = settings.weather === "auto" ? CLIMATE[land] : Object.keys(WEATHERS);
  const slot = Math.floor(state.time / 120), half = Math.floor((-state.z + BIOME_OFFSET) / (BIOME_LEN / 2));   // a new draw every 2 minutes or 750 m
  return list[Math.floor(rng(half * 7 + slot * 13 + 5)() * list.length)];
}
let rainFx = null, snowFx = null;
function initWeather() {
  const N = 2600, box = (n, sz) => { const a = new Float32Array(n * sz); return a; };
  // rain: short streaks in a box that travels with the camera
  const rp = box(N * 2, 3);
  for (let i = 0; i < N; i++) { const x = (Math.random() - 0.5) * 50, y = Math.random() * 30, z = (Math.random() - 0.5) * 50; rp.set([x, y, z, x, y - 0.9, z], i * 6); }
  const rg = new THREE.BufferGeometry(); rg.setAttribute("position", new THREE.BufferAttribute(rp, 3));
  rainFx = new THREE.LineSegments(rg, new THREE.LineBasicMaterial({ color: "#c8d4e2", transparent: true, opacity: 0, depthWrite: false, fog: false }));
  rainFx.frustumCulled = false;
  // snow: soft flakes drifting down
  const sp = box(N, 3);
  for (let i = 0; i < N; i++) sp.set([(Math.random() - 0.5) * 50, Math.random() * 30, (Math.random() - 0.5) * 50], i * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const flake = document.createElement("canvas"); flake.width = flake.height = 32;
  { const g = flake.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }
  snowFx = new THREE.Points(sg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(flake), color: "#ffffff", size: 0.2, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  snowFx.frustumCulled = false;
  scene.add(rainFx, snowFx);
  wx.kind = weatherWanted(); Object.assign(wx, WEATHERS[wx.kind]);
}
function updateWeather(dt) {
  const want = weatherWanted();
  if (want !== wx.kind) { wx.kind = want; if (state.running) flashWarn(WEATHERS[want].name, 2500); }
  const target = WEATHERS[wx.kind], k = Math.min(1, dt * 0.4);                      // weather changes over a few seconds
  for (const key of ["cover", "rain", "snow", "fog", "sun", "sky", "wet", "wind", "grip", "storm"]) wx[key] += (target[key] - wx[key]) * k;
  wx.settle = Math.max(0, Math.min(1, wx.settle + dt * (wx.snow > 0.5 ? 1 / 90 : -1 / 60)));   // snow builds up, then melts
  // falling rain and snow around the camera
  const c = camera.position;
  rainFx.position.set(c.x, c.y - 12, c.z); snowFx.position.copy(rainFx.position);
  rainFx.material.opacity = 0.65 * wx.rain; rainFx.visible = wx.rain > 0.02 && !tunnelAt(c.z);
  snowFx.material.opacity = 0.9 * wx.snow; snowFx.visible = wx.snow > 0.02 && !tunnelAt(c.z);
  if (rainFx.visible) {
    const a = rainFx.geometry.attributes.position.array, fall = (26 + 10 * wx.storm) * dt, drift = wx.wind * 2.2 * dt;
    for (let i = 0; i < a.length; i += 6) {
      a[i + 1] -= fall; a[i + 4] -= fall; a[i] += drift; a[i + 3] += drift * 0.8;
      if (a[i + 1] < 0) { const x = (Math.random() - 0.5) * 50, z = (Math.random() - 0.5) * 50, y = 30; a.set([x, y, z, x - 0.12 * wx.wind, y - 0.9, z], i); }
    }
    rainFx.geometry.attributes.position.needsUpdate = true;
  }
  if (snowFx.visible) {
    const a = snowFx.geometry.attributes.position.array, tm = state.time;
    for (let i = 0; i < a.length; i += 3) {
      a[i + 1] -= (1.2 + (i % 7) * 0.12) * dt; a[i] += Math.sin(tm + i) * 0.5 * dt + wx.wind * 0.6 * dt; a[i + 2] += Math.cos(tm * 0.7 + i) * 0.4 * dt;
      if (a[i + 1] < 0) { a[i] = (Math.random() - 0.5) * 50; a[i + 1] = 30; a[i + 2] = (Math.random() - 0.5) * 50; }
    }
    snowFx.geometry.attributes.position.needsUpdate = true;
  }
  // sky, light and mist
  clouds.material.uniforms.uCover.value = wx.cover;
  if (sun.userData.baseI !== undefined) sun.intensity = sun.userData.baseI * wx.sun;
  if (scene.userData.baseSky !== undefined) { scene.backgroundIntensity = scene.userData.baseSky * wx.sky; scene.environmentIntensity = scene.userData.baseEnv * (0.4 + 0.6 * wx.sky); }
  for (const c of impostors) c.mat.color.setScalar(scene.environmentIntensity / 0.8);             // the far trees are pictures taken at dusk: dim them with the light around them
  // wet roads: darker and shiny; snow: whitening roads and land
  mats.road.roughness = 1 - 0.62 * wx.wet;
  mats.road.color.setRGB(0.48, 0.48, 0.48).multiplyScalar(1 - 0.3 * wx.wet).lerp(tmpColor.setRGB(0.85, 0.87, 0.9), wx.settle * 0.45);
  mats.terrain.userData.snowAll.value = wx.settle * 0.75;
  mats.grass.userData.gust.value = wx.wind;
  for (const f of flocks) f.im.visible = settings.time !== "night" && wx.rain + wx.snow < 0.3;   // birds shelter from rain and snow
  const gloomy = wx.sun < 0.3 && state.running;
  if (gloomy && !lamps.gloomy) lamps.head = true;                                                // it has just turned gloomy: headlights on (L still works)
  lamps.gloomy = gloomy;
  // lightning in storms: a double flash, thunder a moment later
  wx.flash = Math.max(0, wx.flash - dt * 6);
  if (wx.storm > 0.6 && state.time > wx.nextFlash) {
    wx.nextFlash = state.time + 6 + Math.random() * 12; wx.flash = 1.4;
    setTimeout(() => { wx.flash = 1; }, 140);
    thunder(0.8 + Math.random() * 2.2);
  }
  if (wx.flash > 0) renderer.toneMappingExposure *= 1 + wx.flash * 1.8;
  // rain washes the car clean
  if (wx.rain > 0.3 && (car.userData.dirt || 0) > 0) { car.userData.dirt = Math.max(0, car.userData.dirt - dt * 0.02 * wx.rain); applyDirt(car); }
}
function thunder(delay) {
  if (!sound.ctx || sound.muted) return;
  const ctx = sound.ctx, t = ctx.currentTime + delay, len = 3 + Math.random() * 2;
  const src = ctx.createBufferSource(); src.buffer = sound.noiseBuf;
  const lp = ctx.createBiquadFilter(); lp.type = "lowpass"; lp.frequency.value = 160 + Math.random() * 120;
  const g = ctx.createGain(); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.5 * settings.carVol, t + 0.05);
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  src.connect(lp).connect(g).connect(ctx.destination); src.start(t); src.stop(t + len + 0.1);
}

/* Foxes: a few roam the fields and woods ahead (not in the desert, the village or on the coast). They trot about,
   stop to look around, and run off when a car comes close. Low poly fox by PixelMannen (CC0), rig and animations by @tomkranis (CC BY 4.0). */
let foxTemplate = null;
const foxes = [];
function initFoxes() {
  if (!foxTemplate) return;
  const names = foxTemplate.animations.map((a) => a.name);
  for (let i = 0; i < 4; i++) {
    const m = SkeletonUtils.clone(foxTemplate.scene);
    m.scale.setScalar(0.0085);                                       // about a metre nose to tail
    m.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.frustumCulled = false; } });
    const mixer = new THREE.AnimationMixer(m), act = {};
    for (const clip of foxTemplate.animations) act[clip.name] = mixer.clipAction(clip);
    scene.add(m);
    foxes.push({ m, mixer, act, names, x: 0, z: 0, yaw: 0, speed: 0, mode: "", timer: 0, ok: false });
  }
}
function foxPlay(f, name) {
  if (f.mode === name) return;
  const next = f.act[name] || Object.values(f.act)[0];
  for (const a of Object.values(f.act)) if (a !== next) a.fadeOut(0.3);
  next.reset().fadeIn(0.3).play(); f.mode = name;
}
function updateFoxes(dt) {
  for (const f of foxes) {
    const ahead = state.z - f.z, far = Math.hypot(f.x - state.x, f.z - state.z);
    if (!f.ok || far > 260 || ahead < -70) {                         // (re)appear somewhere ahead, in fox country
      const z = state.z - 90 - Math.random() * 160, side = Math.random() < 0.5 ? -1 : 1, x = roadX(z) + side * wide(z) * (ROAD_W / 2 + 10 + Math.random() * 45);
      f.ok = P(z, "foxes") > 0.5 && ground(x, z) > roadY(z) - 2 && Math.abs(ground(x + 2, z) - ground(x, z)) < 1.6;
      f.m.visible = f.ok;
      f.x = x; f.z = z; f.yaw = Math.random() * 6.28; f.timer = 0;
      if (!f.ok) { f.retry = (f.retry || 0) + dt; continue; }
    }
    const scared = far < 22 && Math.abs(state.speed) > 2;
    f.timer -= dt;
    if (scared) {                                                   // bolt away from the car
      f.yaw = Math.atan2(f.x - state.x, f.z - state.z); f.speed = 7; foxPlay(f, "Run");
    } else if (f.timer <= 0) {
      const walk = Math.random() < 0.6;
      f.speed = walk ? 1.3 : 0; f.yaw += (Math.random() - 0.5) * 1.6; f.timer = 2 + Math.random() * 4;
      foxPlay(f, walk ? "Walk" : "Survey");
    }
    const nx = f.x + Math.sin(f.yaw) * f.speed * dt, nz = f.z + Math.cos(f.yaw) * f.speed * dt;
    if (Math.abs(across(nx, nz)) > ROAD_W / 2 + 3 && !inHill(nx, nz)) { f.x = nx; f.z = nz; } else f.yaw = Math.atan2(f.x - roadX(f.z), f.z - state.z);   // always behind the barrier
    f.m.position.set(f.x, ground(f.x, f.z), f.z);
    f.m.rotation.y = f.yaw;
    f.mixer.update(dt * (f.speed > 3 ? 1.2 : 1));
  }
}

/* Your own animals (models/my-animals), looking exactly as they are. They live behind the barriers and never come onto the road:
   they stroll about, stop to look round, and run further off when a car comes close. The files have no skeleton, so the legs are
   swung as the animal is drawn: an easy lope, front legs then hind legs. The legs of a pair are joined in the models, so they go nearly together. */
const critters = [];
const FENCE = RAIL + 2;                  // the nearest an animal's middle comes to the road's centre (m)
function walkable(m, inner) {            // one animal's own copy of its surface, with its own stride (the pictures are shared)
  const u = { uStep: { value: 0 }, uGo: { value: 0 }, uTall: { value: 1 } };
  inner.updateMatrixWorld(true);
  m.traverse((o) => {
    if (!o.isMesh) return;
    const to = o.matrixWorld.clone(), back = to.clone().invert();
    o.material = [].concat(o.material).map((x) => {
      const k = x.clone();
      k.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u, { uTo: { value: to }, uBack: { value: back } });
        sh.vertexShader = sh.vertexShader.replace("#include <common>", `#include <common>
          uniform float uStep, uGo, uTall; uniform mat4 uTo, uBack;`)
          .replace("#include <begin_vertex>", `#include <begin_vertex>
          { vec3 w = (uTo * vec4(transformed, 1.0)).xyz;
            float leg = smoothstep(0.5, 0.08, w.y / uTall), end = smoothstep(-0.12, 0.12, w.z / uTall) * 2.0 - 1.0, ph = uStep + end * 1.2 + clamp(w.x / uTall * 4.0, -1.0, 1.0) * 0.35;
            float swing = sin(ph) * leg * uGo;
            w.z += swing * uTall * 0.17; w.y += max(0.0, cos(ph)) * leg * uGo * uTall * 0.05;
            transformed = (uBack * vec4(w, 1.0)).xyz; }`);
      };
      k.customProgramCacheKey = () => "walk";
      return k;
    });
    if (o.material.length === 1) o.material = o.material[0];
  });
  return u;
}
async function initCritters() {
  if (!ownAnimals.length) return;
  const { GLTFLoader } = await import("three/addons/loaders/GLTFLoader.js");
  const { loadOwnModel } = await import("./mycars.js");
  for (const a of ownAnimals) try {
    const m = await loadOwnModel(MODEL_DIR + "my-animals/", a, new GLTFLoader()), box = new THREE.Box3(), c = new THREE.Vector3(), inner = new THREE.Group().add(m);
    m.rotation.y = (a.turn || 0) * Math.PI / 180;
    inner.updateMatrixWorld(true);
    box.setFromObject(inner).getCenter(c);
    const k = a.height / (box.max.y - box.min.y);
    inner.scale.setScalar(k); inner.position.set(-c.x * k, -box.min.y * k, -c.z * k);
    inner.traverse((o) => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.map) o.material.map.anisotropy = 8; } });
    for (let i = 0; i < (a.count || 1); i++) {
      const body = inner.clone(true), g = new THREE.Group().add(body), u = walkable(body, body);
      u.uTall.value = a.height;
      g.visible = false; scene.add(g);
      critters.push({ g, a, u, x: 0, z: 0, yaw: 0, speed: 0, go: null, rest: 0, ok: false, wait: i * 1.5 });
    }
  } catch (e) { console.warn("Couldn't load " + a.id, e); }
}
/** Can an animal stand here? Behind the barrier, on dry, fairly level, open ground. */
function grazing(x, z, side) {
  if (across(x, z) * side < FENCE || inHill(x, z) || ground(x, z) < roadY(z) - 1.5 || Math.abs(ground(x + 1, z) - ground(x - 1, z)) > 2) return false;
  let clear = true; solidContacts(x, z, 0.8, () => { clear = false; });
  return clear;
}
function updateCritters(dt) {
  for (const f of critters) {
    const far = Math.hypot(f.x - state.x, f.z - state.z);
    if (!f.ok || far > 300 || f.z - state.z > 60) {                  // appear somewhere ahead, behind a barrier
      f.g.visible = f.ok = false;
      if ((f.wait -= dt) > 0) continue;
      f.wait = 0.3;
      let x, z, side, found = false;
      for (let k = 0; k < 5 && !found; k++) {
        z = state.z - (f.seen ? 110 : 25) - Math.random() * 170; side = Math.random() < 0.5 ? -1 : 1; x = roadX(z) + side * wide(z) * (FENCE + 1 + (f.a.near || 4) * 0.5 + Math.random() * (f.a.spread || 6));
        found = (!f.a.lands || f.a.lands.includes(BIOMES[biomeMix(z)[0][0]].name)) && grazing(x, z, side);
      }
      if (!found) continue;
      f.seen = true;
      Object.assign(f, { ok: true, x, z, side, home: [x, z], speed: 0, go: null, rest: Math.random() * 2, yaw: Math.random() * 6.28 });
    }
    f.g.visible = far < 110;
    if (!f.g.visible) continue;
    const size = f.a.height, scared = far < 16 && Math.abs(state.speed) > 4;
    if (scared && !f.fled) {                                         // off, away from the road
      f.fled = true;
      for (let k = 0; k < 6; k++) { const z = f.z + (Math.random() - 0.5) * 16, x = f.x + f.side * (8 + Math.random() * 8); if (grazing(x, z, f.side)) { f.go = [x, z]; f.fast = true; f.home = [x, z]; break; } }
    } else if (far > 40) f.fled = false;
    if (!f.go && (f.rest -= dt) <= 0) {                              // somewhere new to stroll to
      const z = f.home[1] + (Math.random() - 0.5) * 18, x = f.home[0] + (Math.random() - 0.5) * 14;
      if (grazing(x, z, f.side)) { f.go = [x, z]; f.fast = Math.random() < 0.15; } else f.rest = 0.3;
    }
    let want = 0;
    if (f.go) {
      const dx = f.go[0] - f.x, dz = f.go[1] - f.z, d = Math.hypot(dx, dz);
      if (d < 0.5) { f.go = null; f.fast = false; f.rest = 1 + Math.random() * 4; }
      else {
        const turn = Math.atan2(Math.sin(Math.atan2(dx, dz) - f.yaw), Math.cos(Math.atan2(dx, dz) - f.yaw));
        f.yaw += Math.sign(turn) * Math.min(Math.abs(turn), dt * (f.fast ? 5 : 2.2));
        want = (f.fast ? 3.2 + size * 2 : 0.6 + size * 0.5) * Math.max(0.15, Math.cos(turn));
      }
    }
    f.speed += (want - f.speed) * Math.min(1, dt * 4);
    const nx = f.x + Math.sin(f.yaw) * f.speed * dt, nz = f.z + Math.cos(f.yaw) * f.speed * dt;
    if (grazing(nx, nz, f.side)) { f.x = nx; f.z = nz; } else { f.go = null; f.rest = 0.2; f.speed = 0; }
    f.u.uStep.value += dt * f.speed / size * 5.2; f.u.uGo.value += (Math.min(1, f.speed / (0.5 + size * 0.4)) * (f.fast ? 1.25 : 0.85) - f.u.uGo.value) * Math.min(1, dt * 6);
    const go = f.u.uGo.value, step = f.u.uStep.value;
    f.g.position.set(f.x, ground(f.x, f.z) + Math.abs(Math.sin(step)) * size * 0.025 * go, f.z);
    f.g.rotation.set(Math.sin(step * 2) * 0.02 * go, f.yaw, Math.sin(step) * 0.025 * go + Math.sin(state.time * 1.7 + f.home[0]) * 0.006, "YXZ");
  }
}

/* Birds: wheeling slowly above the road ahead, wings beating then gliding. */
const flocks = [];
function initBirds() {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute([0, 0, 0.25, -0.9, 0.1, -0.1, 0, 0, -0.2,  0, 0, 0.25, 0, 0, -0.2, 0.9, 0.1, -0.1], 3));
  geo.computeVertexNormals();
  const mat = new THREE.MeshBasicMaterial({ color: "#1d1b1a", side: THREE.DoubleSide });
  for (let f = 0; f < 3; f++) {
    const n = 7 + f * 3, im = new THREE.InstancedMesh(geo, mat, n);
    im.frustumCulled = false;
    const birds = [];
    for (let i = 0; i < n; i++) birds.push({ off: new THREE.Vector3((Math.random() - 0.5) * 18, (Math.random() - 0.5) * 6, (Math.random() - 0.5) * 18), ph: Math.random() * 6.28 });
    flocks.push({ im, birds, r: 40 + f * 30, h: 28 + f * 14, ahead: 90 + f * 110, side: (f - 1) * 70, speed: 0.12 + f * 0.03, ph: f * 2 });
    scene.add(im);
  }
}
function updateBirds(t) {
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  for (const F of flocks) {
    const a = t * F.speed + F.ph, zc = state.z - F.ahead;
    const cx = roadX(zc) + F.side + Math.cos(a) * F.r, cz = zc + Math.sin(a) * F.r, cy = roadY(zc) + F.h;
    F.birds.forEach((b, i) => {
      const flap = Math.sin(t * 9 + b.ph), glide = Math.sin(t * 0.7 + b.ph) > 0.2 ? 0.15 : 1;
      p.set(cx, cy + Math.sin(t * 0.8 + b.ph) * 1.5, cz).add(b.off);
      e.set(0, -a - Math.PI / 2, flap * 0.08);
      q.setFromEuler(e);
      sc.set(1, 1 + flap * 3 * glide, 1);              // wings up and down (the wing tips move in y)
      m.compose(p, q, sc.multiplyScalar(1.4));
      F.im.setMatrixAt(i, m);
    });
    F.im.instanceMatrix.needsUpdate = true;
  }
}

/* Real reflections: a small camera at the car photographs its surroundings into a cube a few times a second, and the
   paint, glass and chrome reflect that — the trees, the road, the hills and the cars actually around it, not just the sky. */
const reflect = { rt: null, cam: null, next: 0, face: 6 };
function initReflections() {
  reflect.rt = new THREE.WebGLCubeRenderTarget(FULL_DETAIL ? 256 : 128, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  reflect.cam = new THREE.CubeCamera(0.5, 900, reflect.rt);
  scene.add(reflect.cam);
}
const reflectionsOff = () => settings.quality === "low" || settings.quality === "verylow" || LOW_MEM;
/** Live reflections on the car, or (when they're off) the sky photo every other surface reflects — never an empty picture. */
function useReflections(g, live = !reflectionsOff()) {
  g.userData.liveReflections = live;
  g.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !o.userData.lamp) { m.envMap = live ? reflect.rt.texture : null; m.needsUpdate = true; } });
}
function updateReflections() {
  const now = performance.now();
  const live = !reflectionsOff();
  if (car.userData.liveReflections !== live) { useReflections(car, live); reflect.next = 0; }   // resolution changed in the menu
  if (!live) return;
  if (reflect.face >= 6) {                                          // a new round of six pictures, from where the car is now
    if (now < reflect.next) return;
    reflect.next = now + (FULL_DETAIL ? 90 : 160);
    reflect.face = 0;
    reflect.cam.position.set(car.position.x, car.position.y + 0.7, car.position.z);
    reflect.cam.updateMatrixWorld(true);
    if (reflect.cam.coordinateSystem !== renderer.coordinateSystem) { reflect.cam.coordinateSystem = renderer.coordinateSystem; reflect.cam.updateCoordinateSystem(); }
  }
  // one direction per frame: the same refresh rate, without drawing the world six times in a single frame
  const f = reflect.face++, rt = reflect.rt, prevRt = renderer.getRenderTarget();
  const shown = car.visible, auto = renderer.shadowMap.autoUpdate, mips = rt.texture.generateMipmaps;
  car.visible = false; renderer.shadowMap.autoUpdate = false;
  rt.texture.generateMipmaps = f === 5 && mips;                     // the blurred levels are made once all six are in
  renderer.setRenderTarget(rt, f);
  renderer.render(scene, reflect.cam.children[f]);
  rt.texture.generateMipmaps = mips;
  renderer.setRenderTarget(prevRt);
  if (f === 5) rt.texture.needsPMREMUpdate = true;
  car.visible = shown; renderer.shadowMap.autoUpdate = auto;
}

function setCar(idx, rebuild) {
  const model = CARS[idx].model;
  if (!templates[model]) {                 // fetch it first (a few MB), then come back
    flashWarn("Loading " + CARS[idx].name + "…", 4000);
    loadCarModel(model).then(() => setCar(idx)).catch(() => flashWarn("Couldn't load that car", 3000));
    return;
  }
  state.carIdx = idx;
  if (car) {
    scene.remove(car);
    for (const m of car.userData.mirrors || []) { m.rt.dispose(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); }
    const old = car.userData.spec.model;
    if (old !== model) {                   // free the previous car's graphics memory
      const seen = new Set();
      templates[old].traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((x) => seen.add(x)); } });
      // also the parts made for this car only: indicator lamps, the instrument display, the shadow under it
      car.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((x) => seen.add(x)); } });
      for (const m of seen) { for (const v of Object.values(m)) if (v && v.isTexture) { v.dispose(); if (OWN_CARS.has(old) && v.image instanceof ImageBitmap) v.image.close(); } m.dispose(); }   // decoded pictures too: the large ones would fill the memory after a few cars
      delete templates[old];
    }
  }
  car = buildPlayerCar(CARS[idx]);
  scene.add(car);
  useReflections(car);
  reflect.next = 0;
  $("hudCar").textContent = CARS[idx].name.toUpperCase();
  $("cars").querySelectorAll(".car-btn").forEach((b, i) => b.setAttribute("aria-pressed", String(i === idx)));
  if (state.running) { placeCar(0); placeCamera(0, true); }
}

/* =====================================================================
   Engine sound (generated, no audio files)
   ===================================================================== */
const sound = { ctx: null, gain: null, osc: [], filter: null, muted: false };
function initSound() {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    const gain = ctx.createGain(); gain.gain.value = 0;
    const filter = ctx.createBiquadFilter(); filter.type = "lowpass"; filter.frequency.value = 700;
    const a = ctx.createOscillator(); a.type = "sawtooth";
    const b = ctx.createOscillator(); b.type = "square"; b.detune.value = -1200;
    const bGain = ctx.createGain(); bGain.gain.value = 0.5;
    a.connect(filter); b.connect(bGain).connect(filter); filter.connect(gain).connect(ctx.destination);
    a.start(); b.start();
    // Road roar, wind and tyre squeal: one looping noise source through three filters.
    const buf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate), ch = buf.getChannelData(0);
    for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource(); noise.buffer = buf; noise.loop = true; noise.start();
    const band = (type, f, q) => { const n = ctx.createBiquadFilter(); n.type = type; n.frequency.value = f; n.Q.value = q; return n; };
    const roarF = band("lowpass", 320, 0.7), windF = band("bandpass", 900, 0.5), squealF = band("bandpass", 1900, 9);
    const roar = ctx.createGain(), wind = ctx.createGain(), squeal = ctx.createGain();
    roar.gain.value = wind.gain.value = squeal.gain.value = 0;
    noise.connect(roarF).connect(roar).connect(ctx.destination);
    noise.connect(windF).connect(wind).connect(ctx.destination);
    noise.connect(squealF).connect(squeal).connect(ctx.destination);
    const rainF = band("highpass", 1800, 0.3), rainG = ctx.createGain(); rainG.gain.value = 0;
    noise.connect(rainF).connect(rainG).connect(ctx.destination);
    sound.rain = rainG; sound.noiseBuf = buf;
    Object.assign(sound, { ctx, gain, filter, osc: [a, b], roar, roarF, wind, squeal });
    initMusic(ctx);
    // horn: two slightly sour tones, like a real dual horn
    const horn = ctx.createGain(); horn.gain.value = 0;
    const hf = ctx.createBiquadFilter(); hf.type = "lowpass"; hf.frequency.value = 2200;
    for (const f of [415, 494]) { const o = ctx.createOscillator(); o.type = "sawtooth"; o.frequency.value = f; o.connect(hf); o.start(); }
    hf.connect(horn).connect(ctx.destination);
    sound.horn = horn;
  } catch { /* no audio available */ }
}
function updateSound() {
  if (!sound.ctx) return;
  const t = sound.ctx.currentTime, sp = Math.abs(state.speed);
  const rev = box.rpm / LIMIT, cut = state.time < box.shiftUntil;
  const freq = 30 + rev * 150;                            // the engine note follows the rev counter
  for (const o of sound.osc) o.frequency.setTargetAtTime(freq, t, cut ? 0.02 : 0.05);
  sound.filter.frequency.setTargetAtTime(350 + rev * 1900 + (state.throttle ? 500 : 0), t, 0.08);
  const vol = sound.muted || state.paused || state.photo || state.wrecked ? 0 : cut ? 0.02 : 0.03 + rev * 0.02 + (state.throttle ? 0.025 : 0);
  sound.gain.gain.setTargetAtTime(vol * settings.carVol, t, 0.1);
  const quiet = sound.muted || state.paused || state.photo, k = Math.min(1, sp / 70);
  const onRoad = Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 0.8;
  sound.roar.gain.setTargetAtTime(quiet ? 0 : k * (onRoad ? 0.05 : 0.14) * settings.carVol, t, 0.15);       // gravel and grass are much louder
  sound.roarF.frequency.setTargetAtTime(onRoad ? 260 + k * 200 : 600, t, 0.2);
  sound.wind.gain.setTargetAtTime(quiet ? 0 : (k * k * 0.06 + wx.wind * wx.cover * 0.012) * settings.carVol, t, 0.2);
  if (sound.rain) sound.rain.gain.setTargetAtTime(quiet ? 0 : wx.rain * 0.05 * settings.carVol, t, 0.4);
  const skid = onRoad && sp > 6 && (Math.abs(state.slide) > 0.1 || (keys.has("Space") && sp > 10) || (state.braking && sp > 18));
  sound.squeal.gain.setTargetAtTime(quiet || !skid ? 0 : 0.05 * settings.carVol, t, 0.06);
  if (sound.horn) sound.horn.gain.setTargetAtTime(quiet || !keys.has("KeyG") ? 0 : 0.07, t, 0.02);
  // indicator relay: a soft click on every flash on and off
  const on = blinkOn();
  if (on !== sound.lastBlink) { sound.lastBlink = on; if (lamps.blink && !quiet) click(on ? 1900 : 1400); }
}
function click(f) {
  const o = sound.ctx.createOscillator(), g = sound.ctx.createGain(), t = sound.ctx.currentTime;
  o.type = "square"; o.frequency.value = f;
  g.gain.setValueAtTime(0.05, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.03);
  o.connect(g).connect(sound.ctx.destination); o.start(t); o.stop(t + 0.05);
}

/* =====================================================================
   HUD, menu, loop
   ===================================================================== */
const $ = (id) => document.getElementById(id);
const menu = $("menu");
const fmtTime = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
let warnUntil = 0;
function flashWarn(text, ms) { $("hudWarn").textContent = text; warnUntil = performance.now() + ms; }

function updateHud(onRoad) {
  $("hudSpeed").textContent = speedIn(state.speed);
  $("hudUnit").textContent = unitLabel();
  const r = box.rpm / LIMIT;
  $("tachArc").style.strokeDashoffset = String(251 * (1 - r));
  $("tachArc").classList.toggle("red", box.rpm > REDLINE);
  $("hudGear").textContent = state.speed < -0.3 ? "R" : state.speed < 0.5 && !state.throttle ? "N" : box.gear;
  $("hudRpm").textContent = (Math.round(box.rpm / 100) / 10).toFixed(1);
  $("hudMode").textContent = box.manual ? "MANUAL" : "AUTO";
  $("hudHead").classList.toggle("on", lamps.head);
  $("hudDist").textContent = (state.dist / 1000).toFixed(2);
  $("hudTime").textContent = fmtTime(state.time);
  const bumping = performance.now() < warnUntil;
  if (!bumping) $("hudWarn").textContent = "OFF ROAD";
  $("hudWarn").hidden = !bumping && onRoad;
  if (state.wrecked) {
    $("hudWarn").textContent = inputMode === "touch" ? "WRECKED · TAP FIX" : inputMode === "pad" ? "WRECKED · D-PAD LEFT TO REPAIR" : "WRECKED · PRESS K TO REPAIR";
    $("hudWarn").hidden = false;
  }
  $("hudDamage").hidden = !(state.damage > 0) || state.wrecked;
  if (state.damage > 0) $("hudDamage").textContent = `DAMAGE ${Math.round(state.damage * 100)}% · ${inputMode === "touch" ? "FIX" : "K"} TO REPAIR`;
  const b = biomeIndex(state.z);
  if (b !== state.biome) {
    state.biome = b;
    const el = $("banner");
    el.innerHTML = `<small>${BIOMES[b].tag}</small>${BIOMES[b].name}`;
    el.hidden = true; void el.offsetWidth; el.hidden = false;   // restart the fade animation
  }
}

function initSettingsUI() {
  const low = $("setLowMem");
  low.checked = LOW_MEM; low.disabled = FULL_DETAIL;
  low.addEventListener("input", () => { localStorage.setItem("rfr-lowmem", low.checked ? "1" : "0"); location.reload(); });
  for (const el of document.querySelectorAll("[data-setting]")) {
    const key = el.dataset.setting;
    if (el.type === "range") el.value = settings[key] * 100;
    else if (el.type === "checkbox") el.checked = !!settings[key];
    else el.value = settings[key];
    el.addEventListener("input", () => {
      settings[key] = el.type === "range" ? el.value / 100 : el.type === "checkbox" ? el.checked : el.value;
      saveSettings();
      if (key === "time" && state.running) applyTime();
      if (key === "route") setRoute(settings.route);
      if ((key === "quality" || key === "autoRes") && state.running) { perf.scale = 1; perf.slow = perf.fast = 0; applyQuality(); }
      if (key === "showFps") $("hudFps").hidden = !settings.showFps;
      if (key === "mode" && state.running) applyMode();
    });
  }
  $("hudFps").hidden = !settings.showFps;
  const fx = $("setFx"); fx.checked = fxOn; fx.addEventListener("input", () => setLens(fx.checked));
  const man = $("setManual"); man.checked = box.manual; man.addEventListener("input", () => { box.manual = man.checked; });
}

/** Drive one landscape forever, or all ten in turn ("all"). Rebuilds the world and starts at the beginning of the route. */
function setRoute(v) {
  ROUTE = v === "all" || BIOMES[v] === undefined ? BIOMES.map((_, i) => i) : [Number(v)];
  if (!state.running) return;
  const shared = SHARED();
  for (const [, g] of chunks) {
    scene.remove(g);
    journey?.forgetChunk(g);
    g.traverse((o) => { if (o.geometry && !shared.has(o.geometry) && !o.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); if (o.material?.userData?.chunkOwned) o.material.dispose(); });
  }
  chunks.clear();
  resetToRoad(0); state.biome = -1;
  updateChunks(); startTraffic();
  placeCar(0); placeCamera(0, true);
  scene.fog.density = 0.0016 * P(state.z, "fog");
}

/** The menu from the welcome screen, before driving: the same settings, car and colour; Done goes back. */
function openWelcomeSettings(open) {
  document.body.classList.toggle("pre-game", true);
  $("menuTitle").textContent = "Settings";
  $("resumeBtn").textContent = "Done";
  menu.hidden = !open;
  if (open) $("resumeBtn").focus(); else $("settingsBtn").focus();
}
/** Pause without the menu (Journey's atlas and letters). */
function pauseQuiet(p) { state.paused = p; keys.clear(); updateSound(); }
/** Free Ride or Journey: the same drive; Journey adds its goals on top. Can be switched any time in Settings. */
function applyMode() {
  const on = settings.mode === "journey";
  journey?.setEnabled(on);
  document.body.classList.toggle("journey", on);
  if (on && journey && car && journey.isCarLocked(CARS[state.carIdx].model)) setCar(journey.starterIndex());
  if (on && journey?.isColorLocked(state.color)) setCarColor(null);
  renderCarButtons();
}
function setPaused(p) {
  document.body.classList.remove("pre-game");
  $("menuTitle").textContent = "Paused";
  $("resumeBtn").textContent = "Resume";
  document.body.classList.toggle("paused", p);
  if (p) { $("setFx").checked = fxOn; $("setManual").checked = box.manual; }
  state.paused = p;
  menu.hidden = !p;
  keys.clear();
  if (p) $("resumeBtn").focus();
  updateSound();
}

function renderCarButtons() {
  $("cars").innerHTML = CARS.map((c, i) => {
    const locked = journey?.isCarLocked(c.model);
    return `<button type="button" class="car-btn${locked ? " locked" : ""}" data-i="${i}" aria-pressed="${i === state.carIdx}">${locked ? "🔒 " : ""}${c.user ? "" : `<img class="car-badge" src="${badgeURL(c.name)}" alt="">`}${c.name}<small>${locked ? "Unlock in the Atlas (J)" : c.note}</small></button>`;
  }).join("");
  $("colors").querySelectorAll(".swatch").forEach((sw) => sw.classList.toggle("locked", !!journey?.isColorLocked(sw.dataset.c || null)));
}
renderCarButtons();
$("cars").addEventListener("click", (e) => {
  const b = e.target.closest("[data-i]"); if (!b) return;
  const i = Number(b.dataset.i);
  if (journey?.isCarLocked(CARS[i].model)) { setPaused(false); return journey.open("garage"); }
  if (state.running) return setCar(i);
  state.carIdx = i;                                    // chosen on the welcome screen: used when the drive starts
  $("cars").querySelectorAll(".car-btn").forEach((x, k) => x.setAttribute("aria-pressed", String(k === i)));
});
$("colors").innerHTML = CAR_COLORS.map((c, i) => c
  ? `<button type="button" class="swatch" style="background:${c}" data-c="${c}" aria-label="Car colour ${i}" aria-pressed="false"></button>`
  : `<button type="button" class="swatch swatch-own" data-c="" aria-label="The car's own colour" title="Own colour" aria-pressed="true"></button>`).join("");
function setCarColor(hex) {
  state.color = hex;
  if (car) paintCar(car, state.color);
  $("colors").querySelectorAll(".swatch").forEach((sw) => sw.setAttribute("aria-pressed", String((sw.dataset.c || null) === hex)));
}
$("colors").addEventListener("click", (e) => {
  const b = e.target.closest("[data-c]"); if (!b) return;
  const hex = b.dataset.c || null;
  if (journey?.isColorLocked(hex)) { setPaused(false); return journey.open("garage"); }
  setCarColor(hex);
});
$("resumeBtn").addEventListener("click", () => { if (state.running) setPaused(false); else openWelcomeSettings(false); });
$("settingsBtn").addEventListener("click", () => openWelcomeSettings(true));
$("hudMenuBtn").addEventListener("click", () => { if (state.running && !state.photo) setPaused(true); });
$("resetBtn").addEventListener("click", () => { resetToRoad(); placeCar(0); placeCamera(0, true); setPaused(false); });
$("restartBtn").addEventListener("click", () => {
  resetToRoad(0); state.dist = 0; state.time = 0; state.biome = -1;
  updateChunks(); startTraffic();
  placeCar(0); placeCamera(0, true); setPaused(false);
});

const GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyQ", "KeyE", "KeyB", "KeyG", "Slash"];
addEventListener("keydown", (e) => {
  if (!state.running) {
    if (e.code === "Escape" && $("loader").hidden) openWelcomeSettings(menu.hidden);
    return;
  }
  if (state.photo) {                       // photo mode: only its own keys
    if (e.code === "KeyO" || e.code === "Escape") setPhoto(false);
    if (e.code === "Enter") savePhoto();
    if (e.code === "KeyP") setLens(!fxOn);
    return;
  }
  if (e.code === "Escape") { setPaused(!state.paused); return; }
  if (state.paused) return;
  if (e.code === "KeyK") { repairAll(); return; }
  if (GAME_KEYS.includes(e.code)) { keys.add(e.code); e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === "KeyC") setCamera(CAM_MODES[(CAM_MODES.indexOf(state.cam) + (e.shiftKey ? CAM_MODES.length - 1 : 1)) % CAM_MODES.length]);
  if (/^Digit[1-7]$/.test(e.code)) setCamera(CAM_MODES[Number(e.code[5]) - 1]);
  if (e.code === "KeyO") setPhoto(true);
  if (e.code === "Backquote") { settings.showFps = !settings.showFps; saveSettings(); $("hudFps").hidden = !settings.showFps; const cb = document.querySelector('[data-setting="showFps"]'); if (cb) cb.checked = settings.showFps; }
  if (e.code === "KeyT") { box.manual = !box.manual; flashWarn(box.manual ? "Manual gears — X up, Z down" : "Automatic gears", 1600); }
  if (e.code === "KeyX" && box.manual) shift(box.gear + 1);
  if (e.code === "KeyZ" && box.manual) shift(box.gear - 1);
  if (e.code === "KeyL") {                                // low beam, high beam, off
    if (!lamps.head) { lamps.head = true; lamps.high = false; } else if (!lamps.high) lamps.high = true; else lamps.head = lamps.high = false;
    flashWarn("Headlights " + (lamps.head ? (lamps.high ? "high beam" : "low beam") : "off"), 1200);
  }
  if (e.code === "KeyU") togglePart("door");
  if (e.code === "KeyI") togglePart("bonnet");
  if (e.code === "KeyV") togglePart("boot");
  if (e.code === "KeyY") { wiperMode = { auto: "on", on: "off", off: "auto" }[wiperMode]; flashWarn(car.userData.wipers.length ? "Wipers " + { auto: "automatic", on: "on", off: "off" }[wiperMode] : "This model has no separate wipers", 1500); }
  if (e.code === "Comma") signal("left");
  if (e.code === "Period") signal("right");
  if (e.code === "Slash") signal("hazard");
  if (e.code === "KeyH") document.body.classList.toggle("no-hud");
  if (e.code === "KeyN") { music.on = !music.on; flashWarn(music.on ? "Music on" : "Music off", 1200); }
  if (e.code === "KeyR") { resetToRoad(); placeCar(0); placeCamera(0, true); }
  if (e.code === "KeyM") { sound.muted = !sound.muted; updateSound(); }
  if (e.code === "KeyF") flipUserCar();
  if (e.code === "KeyP") { setLens(!fxOn); flashWarn(fxOn ? "Camera effects on" : "Camera effects off (faster)", 1500); }
});
addEventListener("keyup", (e) => keys.delete(e.code));

/* Game controllers (Xbox, PlayStation and others in the browser's standard layout):
   right trigger gas, left trigger brake, left stick steers (gently or fully), right stick looks around,
   A / × handbrake, Y / △ camera, X / □ lights, B / ○ back on the road, bumpers indicate, d-pad up/down shift (manual),
   right stick press horn, Start menu. */
const pad = { steer: 0, gas: 0, brake: 0, on: false, prev: [] };
const wheel = { steer: 0, held: false, angle: 0 };     // the on-screen steering wheel (touch screens)
const PAD_TAPS = { 14: "KeyK", 15: "KeyJ", 1: "KeyR", 2: "KeyL", 3: "KeyC", 4: "Comma", 5: "Period", 9: "Escape", 12: "KeyX", 13: "KeyZ", 8: "KeyH" };
const PAD_HOLDS = { 0: "Space", 11: "KeyG" };
function pollPad() {
  const gp = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.mapping === "standard") ||
             [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected);
  if (!gp) {
    if (pad.on) { pad.on = false; pad.steer = pad.gas = pad.brake = 0; for (const c of Object.values(PAD_HOLDS)) keys.delete(c); }
    return;
  }
  const val = (i) => gp.buttons[i]?.value || 0;
  const dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
  pad.steer = -dz(gp.axes[0] || 0); pad.gas = val(7); pad.brake = val(6);
  if (pad.gas > 0.1 || pad.brake > 0.1 || pad.steer || gp.buttons.some((b) => b.pressed)) { pad.on = true; setInput("pad"); }
  for (const [i, code] of Object.entries(PAD_HOLDS)) { if (val(i) > 0.5) keys.add(code); else if (pad.prev[i]) keys.delete(code); }
  gp.buttons.forEach((b, i) => {
    if (b.pressed && !pad.prev[i] && PAD_TAPS[i]) {
      if (PAD_TAPS[i] === "Escape") { if (state.running) setPaused(!state.paused); }
      else dispatchEvent(new KeyboardEvent("keydown", { code: PAD_TAPS[i] }));
    }
    pad.prev[i] = b.pressed;
  });
  const lx = dz(gp.axes[2] || 0), ly = dz(gp.axes[3] || 0);
  if (lx || ly) { look.yaw -= lx * 0.05; look.pitch = Math.max(-0.5, Math.min(1.2, look.pitch + ly * 0.03)); }   // eases back when let go
}

/* On-screen controls for touch screens: hold the pedals and steering buttons; the small buttons work like their keys.
   Several fingers at once are fine (steer and accelerate together). */
/* On-screen steering wheel: put a finger on it and turn it like a real wheel. Up to 140° each way is full lock;
   let go and it springs back to straight ahead. Works alongside a second finger on the pedals. */
const WHEEL_LOCK = 140;
function initTouchWheel() {
  const el = document.getElementById("touchWheel"), rim = el.querySelector("svg");
  let start = 0, from = 0, id = null;
  const angleAt = (e) => { const r = el.getBoundingClientRect(); return Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI; };
  const show = () => { rim.style.transform = "rotate(" + wheel.angle + "deg)"; };
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (id !== null) return;
    id = e.pointerId; wheel.held = true; start = angleAt(e); from = wheel.angle;
    el.classList.add("on"); rim.style.transition = "none";
    try { el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    let d = angleAt(e) - start;
    d = ((d + 540) % 360) - 180;                     // the shortest way round, so crossing the left side doesn't jump
    wheel.angle = Math.max(-WHEEL_LOCK, Math.min(WHEEL_LOCK, from + d));
    if (Math.abs(from + d) > WHEEL_LOCK) { start = angleAt(e); from = wheel.angle; }   // at full lock: hold there
    wheel.steer = -wheel.angle / WHEEL_LOCK;         // clockwise (right) steers right
    show();
  });
  const release = (e) => {
    if (e.pointerId !== id) return;
    id = null; wheel.held = false; wheel.angle = 0; wheel.steer = 0;
    el.classList.remove("on");
    rim.style.transition = "transform .35s cubic-bezier(.3,1.4,.5,1)";    // springs back to centre
    show();
  };
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(ev, release);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
}

function initTouchControls() {
  initTouchWheel();
  for (const b of document.querySelectorAll("[data-hold]")) {
    const code = b.dataset.hold;
    const down = (e) => { e.preventDefault(); keys.add(code); b.classList.add("on"); try { b.setPointerCapture(e.pointerId); } catch {} };   // keep it held even if the finger slides off
    const up = () => { keys.delete(code); b.classList.remove("on"); };
    b.addEventListener("pointerdown", down);
    for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) b.addEventListener(ev, up);
    b.addEventListener("contextmenu", (e) => e.preventDefault());
  }
  for (const b of document.querySelectorAll("[data-tap]")) b.addEventListener("click", (e) => {
    e.preventDefault();
    if (b.dataset.tap === "Escape") { setPaused(!state.paused); return; }
    dispatchEvent(new KeyboardEvent("keydown", { code: b.dataset.tap }));
  });
}
addEventListener("blur", () => { keys.clear(); if (state.running && !state.paused) setPaused(true); });

let last = 0;
// Mouse: drag to look around, wheel to zoom the orbit and photo cameras.
addEventListener("pointerdown", (e) => { if (state.running && !state.paused && e.target === renderer?.domElement) { look.drag = true; look.px = e.clientX; look.py = e.clientY; } });
addEventListener("pointerup", () => { look.drag = false; });
addEventListener("pointermove", (e) => {
  if (!look.drag) return;
  const dx = ROTATED ? e.clientY - look.py : e.clientX - look.px, dy = ROTATED ? look.px - e.clientX : e.clientY - look.py;
  look.yaw -= dx * 0.006;
  look.pitch = Math.max(-0.5, Math.min(1.2, look.pitch + dy * 0.004));
  look.px = e.clientX; look.py = e.clientY;
});
addEventListener("wheel", (e) => { if (state.running) look.dist = Math.max(4, Math.min(30, look.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: true });

let pausedFrames = 0;
function frame(t) {
  if (state.paused && !state.photo && (pausedFrames++ % 8)) { last = t; pollPad(); requestAnimationFrame(frame); return; }
  if (!state.paused) pausedFrames = 0;
  countFrames(t);
  pollPad();
  const dt = Math.min(0.05, (t - last) / 1000 || 0);
  last = t;
  if (!state.paused && !state.photo) {
    const onRoad = physics(dt);
    updateTraffic(dt);
    checkCollisions(dt);
    updateChunks();
    placeCar(dt);
    placeCamera(dt, false);
    updateWrecks(dt);
    updateLods();
    updateTrafficDetail();
    updateTyreEffects(dt, onRoad);
    if (!onRoad && Math.abs(state.speed) > 3 && (car.userData.dirt || 0) < 1) {
      car.userData.dirt = Math.min(1, (car.userData.dirt || 0) + dt * Math.abs(state.speed) / 900);
      applyDirt(car);
    }
    updateHud(onRoad);
    updateSound();
  } else if (state.photo) placeCamera(dt, false);
  sun.target.position.copy(car.position);                           // keep the shadow square centred on the car
  sun.position.copy(car.position).addScaledVector(SUN_DIR, 200);
  if (mats.water) mats.water.normalMap.offset.set(t * 0.00002, t * 0.000035);   // drifting ripples
  if (mats.fall) { mats.fall.map.offset.y = (t * 0.0009) % 1; mats.fallSheet.map.offset.y = (t * 0.0012) % 1; mats.river.map.offset.y = -(t * 0.0004) % 1; }   // falling and flowing water
  mats.grass.userData.time.value = t / 1000;
  clouds.position.copy(camera.position);
  scene.fog.density += (0.0016 * P(state.z, "fog") * wx.fog - scene.fog.density) * 0.02;   // each landscape's own mist, changing gently
  {                                                   // and its own light: warm desert gold, cold blue snow, grey moorland…
    const L = P3(state.z, "light"), Wt = P3(state.z, "water");
    if (sun.userData.base) sun.color.copy(sun.userData.base).multiply(tmpColor.setRGB(L[0], L[1], L[2]));
    if (renderer.userData?.baseExposure) renderer.toneMappingExposure = renderer.userData.baseExposure * P(state.z, "exposure");
    mats.water.color.copy(WATER_BASE).multiply(tmpColor.setRGB(Wt[0], Wt[1], Wt[2]));
  }
  stars.position.copy(camera.position);
  mountains.position.set(camera.position.x, roadY(state.z), camera.position.z);
  mountains.material.userData.u.uSnowLine.value = 330 - 230 * P(state.z, "snow") + 260 * P(state.z, "sandy");   // low snow on the pass, none over the desert
  updateMusic();
  clouds.material.uniforms.uTime.value = t / 1000;
  updateBirds(t / 1000);
  if (!state.paused && !state.photo) { updateFoxes(dt); updateCritters(dt); }
  if (crashShake > 0.01) {                                  // the jolt of a crash
    camera.position.x += (Math.random() - 0.5) * crashShake * 0.25; camera.position.y += (Math.random() - 0.5) * crashShake * 0.2;
    crashShake *= Math.exp(-dt * 5);
  }
  journey?.update(dt, t / 1000);
  updateWeather(Math.min(0.05, dt));
  updateCarMirrors();
  if (fxOn) {
    lensPass.uniforms.uTime.value = t / 1000;
    lensPass.uniforms.uBlur.value = Math.max(0, Math.abs(state.speed) - 25) / 50;
    composer.render();
  }
  else renderer.render(scene, camera);
  renderMirror();
  updateReflections();
  if (car.userData.cluster && ["hood", "cockpit"].includes(state.cam)) drawCluster(car.userData.cluster);
  requestAnimationFrame(frame);
}

function start() {
  initScene();
  initCarMaterials();
  initWorldMaterials();
  mats.water.normalMap.repeat.set(0.6, 0.6);
  buildImpostors();
  initTyreEffects();
  initClouds();
  initMountains();
  initBirds();
  initFoxes();
  initCritters();                                          // arrives a little later; the drive doesn't wait for it
  initStars();
  initWeather();
  journey = createJourney({
    THREE, scene, state, settings, across, BIOMES, CARS, CAR_COLORS, wx, foxes, chunks, SUN_DIR, CHUNK, ROAD_W, LANE, BIOME_LEN, BIOME_OFFSET,
    biomeIndex, roadX, roadY, roadYaw, ground, getRoute: () => ROUTE, getCamera: () => camera, getCar: () => car, getAudio: () => sound.ctx,
    setCar, setColor: setCarColor, renderCarButtons, pauseQuiet,
  });
  journey.setEnabled(settings.mode === "journey");            // before the first stretches of road are built
  initMirror();
  initReflections();
  applyQuality();
  applyTime();
  initTouchControls();
  setRoute(settings.route);
  let chosen = CARS[state.carIdx] ? state.carIdx : 0;       // picked on the welcome screen (already loaded by then)
  if (settings.mode === "journey" && journey.isCarLocked(CARS[chosen].model)) chosen = journey.starterIndex();
  setCar(templates[CARS[chosen].model] ? chosen : 0);
  if (state.carIdx !== chosen) setCar(chosen);
  const note = sessionStorage.getItem("rfr-recovered");
  if (note) { sessionStorage.removeItem("rfr-recovered"); setTimeout(() => flashWarn(note, 9000), 1500); }
  resetToRoad(0);
  updateChunks();
  initTraffic();
  placeCar(0);
  placeCamera(0, true);
  initSound();
  $("poster").hidden = true;
  menu.hidden = true;
  document.body.classList.remove("pre-game");
  applyMode();
  $("hud").hidden = false;
  state.running = true;
  state.paused = false;
  requestAnimationFrame((t) => { last = t; frame(t); });
}

// Testing aid: open the page with #debug to reach the game state from the browser console.
if (location.hash === "#debug") window.__rfr = { get journey() { return journey; }, togglePart, updateParts, updateCritters, across, tunnelAt, checkRails, wreckTraffic, resetToRoad, updateChunks, physics, updateTraffic, checkCollisions, repairAll, wreckPlayer, foxes, critters, roadX, roadY, roadYaw, LANE, CARS, wx, WEATHERS, setRoute, setCar, settings, applyTime, applyQuality, mirror, drawCluster, box, lamps, updateHud, updateLamps, signal, fx, updateTyreEffects, physics, keys, state, pieces, resetToRoad, placeCar, placeCamera, updateChunks, updateTraffic, biomeIndex, traffic, chunks,
  get renderer() { return renderer; }, get scene() { return scene; }, get camera() { return camera; } };

initSettingsUI();
const playBtn = $("playBtn");
if (FULL_DETAIL) { $("detailLink").href = "./"; $("detailLink").textContent = "Back to the laptop version"; }
else {                                     // offer full detail only where its large models are actually present
  $("detailLink").hidden = true;
  fetch(MODEL_DIR + "polyhaven/pine_tree_01/pine_tree_01.gltf", { method: "HEAD" }).then((r) => { if (r.ok) $("detailLink").hidden = false; }).catch(() => {});
}
window.RFR_LOADING = true;   // tells the page the engine arrived, so it doesn't show the "couldn't load" message
/* Loading: the world starts downloading as soon as the page opens. Pressing Play shows the loading screen (slideshow and
   loading bar) until it is ready, then the drive starts by itself. */
let modelsReady = false, wantPlay = false, shownAt = 0;
function showProgress(p) {
  $("loadFill").style.width = p + "%";
  $("loadPct").textContent = Math.round(p) + "%";
  $("loadText").textContent = p < 100 ? "Loading the world…" : "Starting the engine…";
}
loadModels((done, total) => showProgress((done / total) * 95))
  .then(() => shrinkTextures().catch((e) => console.warn("Couldn't shrink textures", e)))
  .then(() => { modelsReady = true; showProgress(100); if (wantPlay) finishLoading(); })
  .catch((err) => {
    console.error(err);
    $("loadText").textContent = "Couldn't load the 3D models. Check your connection and reload.";
    $("loadMsg").textContent = "Couldn't load the 3D models. Check your connection and reload.";
  });
let modeChosen = false;
function showModePick() {
  $("loadText").textContent = "Ready";
  const pick = $("modePick");
  pick.hidden = false;
  $("loader").classList.add("picking");
  pick.querySelectorAll("[data-mode]").forEach((b) => b.classList.toggle("last", b.dataset.mode === (settings.mode || "free")));
  pick.querySelector(`[data-mode="${settings.mode || "free"}"]`)?.focus();
}
$("modePick").addEventListener("click", (e) => {
  const b = e.target.closest("[data-mode]"); if (!b || modeChosen) return;
  settings.mode = b.dataset.mode; saveSettings();
  const sel = document.querySelector('[data-setting="mode"]'); if (sel) sel.value = settings.mode;
  modeChosen = true;
  $("modePick").hidden = true; $("loader").classList.remove("picking");
  $("loadText").textContent = "Starting the engine…";
  shownAt = performance.now() - 1200;
  finishLoading();
});
function finishLoading() {
  if (!modeChosen) return showModePick();
  if (settings.mode === "journey") {                   // Journey starts in a car from its garage
    let owned = [];
    try { owned = JSON.parse(localStorage.getItem("rfr-journey") || "{}").cars || []; } catch {}
    const m = CARS[state.carIdx]?.model, starter = CARS.findIndex((c) => c.model === "rear-engine-sports-coupe");
    if (starter >= 0 && m !== "rear-engine-sports-coupe" && !owned.includes(m) && !m?.startsWith("own:")) state.carIdx = starter;
  }
  const want = CARS[state.carIdx];                     // a car picked on the welcome screen: fetch it before the drive starts
  if (want && !templates[want.model] && !finishLoading.fetching) {
    finishLoading.fetching = true;
    $("loadText").textContent = "Loading your car…";
    const go = () => finishLoading();
    return loadCarModel(want.model).then(go, go);
  }
  const wait = Math.max(0, 1600 - (performance.now() - shownAt));   // let the first slide be seen
  setTimeout(() => {
    try { start(); }
    catch (err) {
      console.error(err);
      renderer?.domElement.remove(); renderer = null;     // a half-made picture would only get in the way of the next try
      $("loader").hidden = true; $("poster").hidden = false; wantPlay = false;
      $("loadMsg").textContent = whyNo3D();
      playBtn.lastChild.textContent = " Try again";
      return;
    }
    const L = $("loader");
    L.classList.add("done");                               // fade the loading screen away over the first view of the road
    setTimeout(() => { L.hidden = true; L.classList.remove("done"); }, 700);
  }, wait);
}
/** Why the browser won't draw 3D, in words a player can act on. */
function whyNo3D() {
  let reason = "";
  const c = document.createElement("canvas");
  c.addEventListener("webglcontextcreationerror", (e) => { reason = e.statusMessage || ""; });
  const gl = c.getContext("webgl2") || c.getContext("webgl");
  if (gl) { gl.getExtension("WEBGL_lose_context")?.loseContext(); return "3D graphics started but then failed. Press Try again."; }
  if (/Disabled/i.test(reason))   // the browser switched its graphics off for every site, usually after crashing several times
    return "This browser has switched 3D graphics off (it does that after its graphics crash a few times). Close the browser completely and open it again — or open the game in Chrome or Edge: http://127.0.0.1:8765";
  if (sessionStorage.getItem("rfr-crashed"))
    return "The browser paused 3D graphics for this site after it ran out of memory. Close this tab, wait a minute, and open the game again.";
  return "Your browser couldn't start 3D graphics. Make sure hardware acceleration is on in the browser settings, close other tabs, and press Try again.";
}
playBtn.addEventListener("click", () => {
  if (state.running || wantPlay) return;
  goLandscape();
  menu.hidden = true;
  wantPlay = true; shownAt = performance.now();
  $("loadMsg").textContent = "";
  $("loader").hidden = false;
  window.RFR_startSlides?.();
  if (modelsReady) finishLoading();
});
// The game starts after loading, not on the click itself, so the browser may hold the sound back: let it play at the first key or touch.
const wakeSound = () => { if (sound.ctx && sound.ctx.state === "suspended") sound.ctx.resume(); };
addEventListener("keydown", wakeSound, true); addEventListener("pointerdown", wakeSound, true);
