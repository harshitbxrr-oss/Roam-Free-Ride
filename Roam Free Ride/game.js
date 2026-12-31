// Roam Free Ride — an original endless dusk driving game.
import * as THREE from "three";
import { FullScreenQuad } from "three/addons/postprocessing/Pass.js";
import { Between, InGoes } from "./between.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import * as SkeletonUtils from "three/addons/utils/SkeletonUtils.js";
import { SimplifyModifier } from "three/addons/modifiers/SimplifyModifier.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { DecalGeometry } from "three/addons/geometries/DecalGeometry.js";
import { drawBadge, badgeURL } from "./badges.js";
import { dialsFor, drawDials } from "./dials.js";
import { dressCabin, drawMid } from "./cabin.js";
import { CRAFTED, isCrafted, craftedFile, craftedPlate } from "./crafted.js";
import { FarShade, farTarget } from "./farshade.js";

/* Reliable loading: the world asks for hundreds of files. Over a real connection a flood like that can get some of them
   reset, which would leave the loading screen stuck. So files are requested a few at a time, and any that fail are retried. */
{
  const realFetch = window.fetch.bind(window), MAX = 8;
  let busy = 0; const waiting = [[], [], []];                       // small lists first, then what the building waits for, large pictures last
  const turn = (rank) => new Promise((go) => { if (busy < MAX) { busy++; go(); } else waiting[rank].push(go); });
  const done = () => { const next = waiting.find((w) => w.length)?.shift(); if (next) next(); else busy--; };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input.url;
    if (!url || /^(blob|data):/.test(url) || new URL(url, location.href).origin !== location.origin) return realFetch(input, init);
    let last;
    const get = !(init?.method || input.method || "GET").match(/^(HEAD|POST|PUT|DELETE)$/i);
    for (let i = 0; i < 7; i++) {
      await turn(!get || init?.priority === "high" ? 0 : init?.priority === "low" ? 2 : 1);
      const stop = new AbortController(), timer = setTimeout(() => stop.abort(), 90000), given = () => stop.abort();   // a download that stalls is dropped and tried again
      if (init?.signal?.aborted) given(); init?.signal?.addEventListener("abort", given);
      try {
        const res = await realFetch(input, { ...init, signal: stop.signal });
        if (res.status >= 500 || res.status === 429) last = res;
        else if (!get || !res.ok) return res;
        else {                                        // read the whole file inside the retry, so a connection cut half way is retried too
          const body = await res.arrayBuffer();
          const headers = new Headers(res.headers); headers.delete("content-encoding"); headers.delete("content-length");
          return new Response(body, { status: res.status, statusText: res.statusText, headers });
        }
      } catch (e) { last = e; if (init?.signal?.aborted) throw e; }
      finally { clearTimeout(timer); init?.signal?.removeEventListener("abort", given); done(); }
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
import { boom, prepareBoom } from "./boom.js";
import { makeBeams, makeTail, setTail, setBeams, lampPlaces, lampSteps, otherSide, makeRays, streetPools, carGlow, setGlow } from "./lights.js";
import { createJourney } from "./journey.js";
import { photoPanel, fresh as freshPhoto, ALL as PHOTO_VIEWS, STOPS, SHUTTER, FILTERS, focusAt } from "./photo.js";
import { Picture, lightFormat, AirPass, scatterSky, livingWater, waterSheet, waterU, roomU, peelingPaint, tileColours, roomsBehind, sway, fireflies } from "./effects.js";
import { makeRain, makeSpray, makeClouds } from "./weather.js";
import { makeMountains } from "./mountains.js";
import { makePreviews, packPreview } from "./preview.js";
import { makeShowroom } from "./showroom.js";
import { blackTyres, FINISHES, BARE_FIBRE, isFinish, finishCopy, finishShader } from "./finish.js";
import { createRace, place } from "./race.js";
import { createNet, cleanName, cleanCode } from "./net.js";
import { createVoice } from "./voice.js";
import { dressSurfaces } from "./surface.js";
import { TALL, raiseScreen } from "./taller.js";
import { cutDoors, lineCabin, cutLids, joinToLid, rigOpenings, moveOpenings, hangMirrors, rigLamps, setLamps, lampSpot, mirrorPatches, screenPanels, rigWipers, moveWipers } from "./parts.js";
import { createMenu } from "./menu.js";
import { createDial, createMap } from "./hud.js";
import { makeHands, glovesReady, skinSteps } from "./gloves.js";
import { powerAndWeight } from "./carfacts.js";
import { hold, parts, WHEELS, bang, crunch, flapping, flatSpots, harm, pace, pull, showHarm, sit, strike, towards, weaken, whole } from "./damage.js";
import { createSongs } from "./music.js";
import { HOMES, HOMES_OF, Wild, WILD } from "./wild.js";
import { HALF as ROAD_HALF } from "./road.js";
import { bankNet } from "./canals.js";
import { makeSerpent } from "./serpent.js";
import { createFilm } from "./film.js";
import { FAR as TK_FAR, FOOT as TK_FOOT, HIGH as TK_HIGH, NAME as TK_NAME, makeTalkies, talkiesAt, talkiesPanel } from "./talkies.js";
import { lakeGravel, HALF as LAKE_HALF, OUT as LAKE_OUT, buildLake, chooseLake, onPier, pierOf, PIER, lakeNear, shape as lakeShape, stockLake, swimLake, topAt } from "./lakeside.js";
import { BEDS, GREEN, plantAll, setOut } from "./plants.js";
import { RISE, FLOWER_SET, LANDS, Lands, MORE, PLACES, dress, layOut, live, makeWay } from "./lands.js";
import { sail } from "./bridges.js";
import { ripple, touch } from "./ripples.js";
import { hullU, FALL_W, buildFall, carSplash, footOf, sheet, stoneUnder, wander, waterLook } from "./water.js";
import { CAR as WXCAR, LAND as WXLAND, makeScreen, sheltered, weatherCar } from "./weathered.js";
import { flowTunnels, tunnelLook, TUNNEL_NAMES } from "./tunnels.js";
import { bodyOf, drive, enginePush, fall, hitCar, hitWall, noseOf, paceOf, roadLoad, setVelocity, springs, tumble, velocityOf, roadGrain } from "./physics.js";
import { inTurn, takeTurns } from "./turns.js";
import { again, handOver, canUnpack, pause, askFor, fuller, readModel, readFine, readTexture, readSky, readCards, cardMaterials, forest, Crowd } from "./scenery.js";
import { thin, thinSteps } from "./shapes.js";
import { moon, overLake, MOON, NOON, LOW, HEAVEN, HEAVEN_HEAD, heavenU, makeStars } from "./heavens.js";

// The sun's glint on polished metal or water can be brighter than the picture format holds; the glow would then spread a black square
// from that one point. Every surface is therefore kept below a limit that is still far past white.
THREE.ShaderChunk.opaque_fragment += "\n\tgl_FragColor.rgb = clamp( gl_FragColor.rgb, 0.0, 40.0 );\n";
// Light that doesn't reach a dot isn't worked out for it: lamps shining elsewhere, the sun behind a surface. The result is the same.
{
  const C = THREE.ShaderChunk, swap = (name, a, b) => { if (!C[name].includes(a)) console.warn("light: " + name); C[name] = C[name].split(a).join(b); };
  swap("lights_fragment_begin", "RE_Direct( directLight, geometryPosition", "if ( directLight.visible ) RE_Direct( directLight, geometryPosition");
  swap("lights_fragment_begin", "getDirectionalLightInfo( directionalLight, directLight );", "getDirectionalLightInfo( directionalLight, directLight ); directLight.visible = dot( geometryNormal, directLight.direction ) > 0.0;");
  // (Written "a ? b : c", Windows works out both b and c for every dot whatever a is. So shadows are asked for with a true "if"; and by day the headlights throw none.)
  C.lights_fragment_begin = C.lights_fragment_begin.replace(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? (get\w*Shadow\(.*\)) : 1\.0;/g, (all, call) => `if ( directLight.visible && receiveShadow${call.includes("spotLightShadow") ? " && spotLightShadow.shadowIntensity > 0.0" : ""} ) directLight.color *= ${call}${call.includes("directionalShadowMap") ? " * farShade( vDirectionalShadowCoord[ i ] )" : ""};`);
  swap("lights_fragment_begin", "spotColor = texture2D( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy );", "spotColor = vec4( 1.0 ); if ( directLight.visible && inSpotLightMap ) spotColor = textureLod( spotLightMap[ SPOT_LIGHT_MAP_INDEX ], spotLightCoord.xy, 0.0 );");
  // A lamp that is out is passed over altogether.
  for (const [kind, name] of [["Point", "pointLight"], ["Spot", "spotLight"]]) { const a = C.lights_fragment_begin.indexOf(`${name} = ${name}s[ i ];`), b = C.lights_fragment_begin.indexOf("#pragma unroll_loop_end", a), s = C.lights_fragment_begin; if (a < 0 || b < 0) { console.warn("light: " + kind); continue; } const end = s.lastIndexOf("}", b), from = a + name.length * 2 + 10; C.lights_fragment_begin = s.slice(0, from) + ` if ( ${name}.color.r + ${name}.color.g + ${name}.color.b > 0.0 ) {` + s.slice(from, end) + "}\n\t" + s.slice(end); }
  swap("shadowmap_pars_fragment", "unpackRGBAToDepth( texture2D( depths, uv ) )", "unpackRGBAToDepth( textureLod( depths, uv, 0.0 ) )");       // (reading a plain level lets the graphics chip really skip the readings below)
  // Soft shadows as the sun throws them: crisp where a thing touches the ground, wider and softer the farther off it is. First it is looked how far away
  // what stands in the light is; then the edge is as broad as that asks for. Fully lit and fully shaded places are told from the first look alone.
  swap("shadowmap_pars_fragment", "return mix( 1.0, shadow, shadowIntensity );", "vec2 rim_ = min( shadowCoord.xy, 1.0 - shadowCoord.xy ); return mix( 1.0, shadow, shadowIntensity * smoothstep( 0.0, 0.12, min( rim_.x, rim_.y ) ) );");      // towards the end of the square that is drawn they fade in, instead of springing up all at once
  const ring = (n, off, wide) => Array.from({ length: n }, (_, i) => { const r = Math.sqrt((i + off) / n) * wide, t = i * 2.3999632; return [(r * Math.cos(t)).toFixed(6), (r * Math.sin(t)).toFixed(6)]; });      // the places looked at, in a spiral; each dot turns it by an angle of its own
  const soft = C.shadowmap_pars_fragment, from = soft.indexOf("shadow = (", soft.indexOf("SHADOWMAP_TYPE_PCF_SOFT")), to = soft.indexOf("#elif", from);
  if (from > 0 && to > from) C.shadowmap_pars_fragment = soft.slice(0, from) + `float z = shadowCoord.z, met = 0.0, deep = 0.0, spin = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2831853, d; vec2 at = shadowCoord.xy, turn_ = vec2( cos( spin ), sin( spin ) ) * texelSize.x, over_ = vec2( - turn_.y, turn_.x );
      ${ring(9, 0.35, 6.5).map(([a, b]) => `d = unpackRGBAToDepth( textureLod( shadowMap, at + turn_ * ${a} + over_ * ${b}, 0.0 ) ); if ( d < z ) { met += 1.0; deep += d; }`).join(" ")}
      if ( met > 8.5 ) shadow = 0.0;
      else if ( met > 0.5 ) {
        float wide = clamp( ( z - deep / met ) * 700.0, 1.4, 7.0 ); shadow = 0.0; turn_ *= wide; over_ *= wide;
        ${ring(16, 0.5, 1).map(([a, b]) => `shadow += texture2DCompare( shadowMap, at + turn_ * ${a} + over_ * ${b}, z );`).join(" ")}
        shadow *= 0.0625;
      }
    ` + soft.slice(to);
}
// Where a picture lies on its surface is only worked out again once it has been moved (it was asked for hundreds of times for every picture of the drive).
{
  const P = THREE.Texture.prototype, work = P.updateMatrix;
  P.updateMatrix = function () {
    const o = this.offset, r = this.repeat, c = this.center, w = this.laid; if (w && w[0] === o.x && w[1] === o.y && w[2] === r.x && w[3] === r.y && w[4] === this.rotation && w[5] === c.x && w[6] === c.y) return;
    this.laid = [o.x, o.y, r.x, r.y, this.rotation, c.x, c.y]; work.call(this);
  };
}
let journey = null;                       // Roam Journey (the goal-giving mode); null until the drive starts

/* =====================================================================
   World shape
   ===================================================================== */
const ROAD_W = ROAD_HALF * 2;    // road width (m): three lanes of 3.6 m each way plus edge strips
const LANE_W = 3.6;              // one painted lane
const LANE = 0.2 + LANE_W * 1.5;       // the middle of one side of the road, from the road's centre: here the cars drive
const OWN = LANE;                // where you drive when a drive begins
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
  mtnTrees: 0, deserttree: 0, bigtree: 0, palm: 0, stump: 0, wildflower: 0, shrub2: 0, moss: 0, succulent: 0, rockface: 0, foxes: 0, light: [1, 1, 1], exposure: 1, water: [1, 1, 1], ...MORE };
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
  { name: "Snowy Pass", tag: "COLD AIR", mtnTrees: 900, forest: { broadleaf: 5, conifer: 2, bigtree: 1 }, stump: 1, rockface: 2, foxes: 1, light: [0.82, 0.95, 1.25], exposure: 1.1, water: [1.3, 1.7, 1.9], flowers: 0, waterfall: 0.6, peaks: 2, hill: 1.7, snow: 1, grassN: 0, tint: [1.05, 1.07, 1.12], treeTint: [1.05, 1.12, 1.25],
    rockTint: [1.05, 1.08, 1.15], shoulder: [1.35, 1.38, 1.45], trees: 230, bush: 0, fern: 0, sapling: 2, conifer: 1, youngtree: 1,
    broadleaf: 5, fog: 1.5 },
  { name: "Autumn Woods", tag: "GOLD AND RUST", mtnTrees: 1000, forest: { broadleaf: 3, bigtree: 2, conifer: 2, youngtree: 1 }, bigtree: 2, stump: 3, shrub2: 12, wildflower: 4, foxes: 1, light: [1.28, 0.9, 0.6], exposure: 1.02, flowers: 500, flowerSet: "autumn", waterfall: 0.5, farms: 2, grassHSL: [0.08, 0.55, 0.4], tint: [1.18, 0.92, 0.62], treeTint: [1.55, 0.72, 0.32],
    leafTint: [1.6, 0.62, 0.25], trees: 280, log: 3, fern: 40, sapling: 3, conifer: 1, youngtree: 2, broadleaf: 4 },
  { name: "Highland Moor", tag: "WIDE AND WILD", mtnTrees: 120, forest: { conifer: 2, youngtree: 1 }, shrub2: 14, wildflower: 10, stump: 1, rockface: 2, foxes: 1, light: [0.84, 0.88, 0.98], exposure: 0.9, water: [0.8, 0.9, 1.0], flowers: 2000, flowerSet: "heather", hill: 1.45, grassN: 0.8, grassHSL: [0.12, 0.25, 0.42], tint: [1.0, 0.9, 0.82],
    leafTint: [0.95, 0.7, 0.9], trees: 12, rock: 45, boulder: 16, bush: 28, fern: 10, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 0, fog: 2.1 },
  { name: "Savanna", tag: "GOLDEN PLAINS", mtnTrees: 150, forest: { bigtree: 3, deserttree: 1, broadleaf: 1 }, bigtree: 4, deserttree: 3, wildflower: 10, shrub2: 6, foxes: 1, light: [1.32, 1.0, 0.58], exposure: 1.08, flowers: 900, flowerSet: "gold", hill: 0.35, grassN: 1.3, grassHSL: [0.11, 0.55, 0.55], tint: [1.15, 1.0, 0.7],
    leafTint: [1.0, 0.9, 0.6], trees: 25, rock: 12, boulder: 5, bush: 14, fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 5, fog: 0.8 },
  { name: "Island Causeway", tag: "WATER ALL ROUND", mtnTrees: 60, forest: { palm: 3, broadleaf: 1 }, palm: 5, succulent: 8, wildflower: 6, light: [1.0, 1.05, 1.1], exposure: 1.06, water: [1.3, 2.3, 2.0], flowers: 700, flowerSet: "tropic", hill: 0.4, seaL: 1, seaR: 1, sandy: 0.5, grassN: 0.5, tint: [1.08, 1.04, 0.9],
    trees: 30, rock: 30, boulder: 8, bush: 10, fern: 0, sapling: 0, conifer: 0, youngtree: 0, broadleaf: 4, coastrock: 6, fog: 0.9 },
];
/* Two more maps (lands.js): the journey through India, and the Valley of Flowers. Their landscapes stand behind the ten in the list. */
const TEN = BIOMES.length, MAPS = { india: LANDS.slice(0, 12).map((_, i) => TEN + i), valley: [TEN + 12, TEN + 12, TEN + 12] };
BIOMES.push(...LANDS); Object.assign(FLOWERS, FLOWER_SET); PLACES.forEach((p, i) => { const n = LANDS[i].name; HOMES[n] = p.home; for (const k of ["fox", "deer"]) if (p[k]) HOMES_OF[k].push(n); });
// The route: every landscape one after another, or one landscape forever.
let ROUTE = BIOMES.slice(0, TEN).map((_, i) => i);
const lands = new Lands(), ways = {}; let way = null, lay = null, landsJob = null;      // way: how the road and the land run on one of the two maps; lay: what stands where on it
/** Fetches the two maps' models, once. */
const fetchLands = () => (landsJob ||= lands.load(MODEL_DIR + "lands/objects.bin?v=3", MODEL_DIR + "lands/sea.bin?v=1", MODEL_DIR + "lands/plants.bin?v=5").catch((e) => { landsJob = null; throw e; }));
/** The landscapes of a route, and the shape of its world. v: "all", "0" to "9", "india" or "valley". */
let tookRoute = null;
function takeRoute(v) {
  tookRoute = v;
  ROUTE = MAPS[v] || (v === "all" || !(Number(v) >= 0 && Number(v) < TEN) ? BIOMES.slice(0, TEN).map((_, i) => i) : [Number(v)]);
  way = MAPS[v] ? (ways[v] ||= makeWay(v, ROUTE.length, BIOME_LEN, BIOME_OFFSET, P, { vnoise, ridged }, { half: ROAD_W / 2, rail: RAIL, tunnel: (z) => tunnelAt(z, 92) })) : null;
  findLakes();
  lay = way && lands.ready ? (way[lakes.some((p) => p.cinema) ? "layT" : "lay"] ||= layOut(way, BIOME_LEN, BIOME_OFFSET, lands.info, LANDS.map((l) => (l.seaR ? 1 : l.lakeL || l.seaL ? -1 : 0)), (z) => tunnelAt(z, 34) || !!lakeNear(lakes, z, 126))) : null;
  LAND_W = way ? 880 : 760; LAND_NX = way ? 132 : 114;
}

/* The lake places (lakeside.js): one in every Lakeside stretch, one on the Ganga's plain in India, one in the Valley of Flowers. */
let lakes = [], cinemaOpen = false;      // cinemaOpen: in a private drive Movie Talkies stands in Goa
function findLakes() { findWaters(); if (!cinemaOpen || !way || way.valley) return; if (way.talkies === undefined) way.talkies = findTalkies(); if (way.talkies) lakes = [...lakes, way.talkies]; }
/** Movie Talkies: a level, straight stretch on the land side of the road in Goa. */
function findTalkies() {
  const from = BIOME_OFFSET - ROUTE.findIndex((l) => BIOMES[l].name === "Goa & Konkan") * BIOME_LEN, at = []; for (let k = 0; k <= 134; k++) at.push(from - 750 + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 10);
  const steps = []; for (let q = -60; q <= 60; q += 10) steps.push(q); const free = (z, most) => steps.every((q) => !tunnelAt(z + q, 14) && !way.covered(z + q, 24) && Math.abs(way.ford(z + q)) > 120 && !way.onSpan(z + q, 40) && way.rough(z + q) < 0.02 && way.bends(z + q) < most && wide(z + q) < 1.1 && Math.abs(roadY(z + q) - roadY(z)) < 100 * most) && !way.canalWithin(z, -1, LAKE_HALF + 12);
  for (const most of [0.02, 0.05]) { const p = talkiesAt({ around: way.around, side: -1, at, fine: (z) => free(z, most) }); if (p) return p; } return null;
}
function findWaters() {
  if (way?.lakes) { lakes = way.lakes; return; } lakes = []; const run = (from, to, by) => { const out = []; for (let v = from; by > 0 ? v <= to : v >= to; v += by) out.push(v); return out; };
  if (!way) { ROUTE.forEach((l, k) => { if (l !== 1) return; const p = chooseLake({ around: ROUTE.length * BIOME_LEN, side: -1, own: false, at: [640, 620, 600, 660, 580, 680, 560].map((d) => BIOME_OFFSET - k * BIOME_LEN - d), fine: (z) => !tunnelAt(z, LAKE_HALF + 24) }); if (p) lakes.push(p); }); return; }
  const span = run(-60, 60, 10), dry = (z, side) => span.every((q) => !tunnelAt(z + q, 14) && !way.covered(z + q, 24) && Math.abs(way.ford(z + q)) > 170 && !way.onSpan(z + q, 70) && way.rough(z + q) === 0 && way.bends(z + q) < 0.02 && wide(z + q) < 1.06) && !way.canalWithin(z, side, LAKE_HALF + 16);
  const plain = BIOME_OFFSET - ROUTE.findIndex((l) => BIOMES[l].lakeL) * BIOME_LEN, p = way.valley ? chooseLake({ around: way.around, side: 1, own: true, at: run(-420, 60 - way.around, -10), fine: (z) => dry(z, 1) && run(-110, 110, 10).every((q) => roadY(z + q) - roadY(z) > -1.4 && !tunnelAt(z + q, 10) && Math.abs(way.ford(z + q)) > 90) })
    : chooseLake({ around: way.around, side: -1, own: false, at: run(plain - 520, plain - BIOME_LEN + 240, -10).concat(run(plain - 510, plain - 240, 10)), fine: (z) => dry(z, -1) && span.every((q) => way.hilly(z + q) < 0.03 && P(z + q, "lakeL") > 0.97 && way.kept(z + q) > 0.99) });
  if (p) lakes.push(p); way.lakes = lakes;
}
/** The lake place whose open ground holds this point (room: metres more on every side), or null. */
function lakeGround(x, z, room = 0) { if (!lakes.length) return null; const zr = besideZ(x, z), p = lakeNear(lakes, zr, LAKE_HALF + 12 + room); if (p && onPier(p, roadSpot, x, z, room)) return p; if (!p || Math.abs(zr - p.c) * wide(p.c) > LAKE_HALF + room) return null; const d = across(x, z) * p.side; return d > ROAD_W / 2 && d < LAKE_OUT + 1.2 + room ? p : null; }
const lakeTop = (p, x, z) => topAt(p, besideZ(x, z), across(x, z) * p.side, roadY) + (onPier(p, roadSpot, x, z, 0.3) ? 0.05 * smooth(0, 1.2, pierOf(p, roadSpot).at(x, z).l) : 0);      // (the planks lie a little above the gravel)
/** The ground a car stands on away from the tarmac: the gravel of a lake place, else the land. */
const footAt = (x, z, land = landAt) => { const p = lakeGround(x, z, 0.5); return p ? lakeTop(p, x, z) : land(x, z); };
/** In a lake's water, or on its open ground: nothing else belongs there. */
function lakeKept(x, z) { if (!lakes.length) return false; const zr = besideZ(x, z), p = lakeNear(lakes, zr, 130); if (!p) return false; const d = across(x, z) * p.side, s = Math.abs(zr - p.c); return d > 0 && (s < LAKE_HALF + 4 && d < (p.cinema ? 76 : 64) || p.own && Math.hypot((d - 113) / 82, s / 112) < 1.06); }
const globalGround = (x, z) => ground(x, z);
const lakeWorld = { spot: (z, a) => roadSpot(z, a), road: (z) => roadY(z), level: (z) => landY(z) - 3 };

const roadX = (z) => (way ? way.x(z) : tenX(z)), roadY = (z) => (way ? way.y(z) : tenY(z));
const tenX = (z) => 70 * Math.sin(z * 0.0035) + 28 * Math.sin(z * 0.0091 + 1.3) + 9 * Math.sin(z * 0.023 + 0.4);
const tenY = (z) => 8 * Math.sin(z * 0.0021) + 3 * Math.sin(z * 0.0067 + 2);
/** The height of the land the road crosses: the road's own, but not up on the bridges. */
const landY = (z) => (way ? way.y0(z) : tenY(z));
const roadYaw = (z) => Math.atan2(-(roadX(z - 1) - roadX(z + 1)) / 2, 1);
/** How much farther along x a spot must be to stand a given distance from the road, where the road runs at an angle. */
const wide = (z) => way ? Math.hypot(1, (way.x(z - 1) - way.x(z + 1)) / 2) : Math.hypot(1, 0.245 * Math.cos(z * 0.0035) + 0.2548 * Math.cos(z * 0.0091 + 1.3) + 0.207 * Math.cos(z * 0.023 + 0.4));
/** True distance from the road's middle line (right is positive), measured square to the road. */
function across(x, z) {
  if (way) return way.near(x, z).d; let zz = z;
  for (let k = 0; k < 2; k++) { const s = (roadX(zz - 1) - roadX(zz + 1)) / -2; zz += ((x - roadX(zz)) * s + (z - zz)) / (1 + s * s); }
  const yaw = roadYaw(zz);
  return (x - roadX(zz)) * Math.cos(yaw) - (z - zz) * Math.sin(yaw);
}
/** The road's own place beside a point: where along the road (z), its height there, and which way it runs. On the winding hill roads that is not the same as at the point's own z. */
const besideZ = (x, z) => (way && !way.valley ? way.near(x, z).z : z), deckY = (x, z) => roadY(besideZ(x, z)), yawBeside = (x, z) => roadYaw(besideZ(x, z));
/** The point a metres right of the road's middle at z. */
const roadSpot = (z, a) => { if (!way) return [roadX(z) + a * wide(z), z]; const yaw = roadYaw(z); return [roadX(z) + Math.cos(yaw) * a, z - Math.sin(yaw) * a]; };
/** How far it is by road from one place to another (m). */
const byRoad = (a, b) => (way ? way.along(b) - way.along(a) : a - b);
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
/** Each landscape's own mist, never so thick that the view ahead is lost: only Fog itself hides things. */
const mistAt = (z) => Math.min(1.2, P(z, "fog"));
/** Writes on the panel only what has changed (the browser lays the panel out anew each time something is written). */
const say = (id, text) => { const el = $(id); text = String(text); if (el.said !== text || el.textContent !== text) el.textContent = el.said = text; };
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
/** Behind a waterfall of the ten landscapes the land rises to carry it: from the land's height h to the height with that hill. */
function hillBehind(x, z, h) {
  const c = Math.floor(-z / CHUNK), a = across(x, z); if (Math.abs(a) < 44) return h;
  for (let i = c - 1; i <= c + 1; i++) { const F = fallOf(i); if (!F || a * F.side < 0) continue; const s = Math.abs(z - F.zc) / wide(F.zc), d = Math.abs(a) - F.d, k = (1 - smooth(50, 112, s)) * smooth(9, 26, d) * (1 - smooth(70, 170, d)); if (k > 0 && F.top + 1 > h) h += (F.top + 1 - h) * k; }
  return h;
}
function ground(x, z) {
  if (lakes.length) { const zr = besideZ(x, z), p = lakeNear(lakes, zr, 260); if (p && (p.own || Math.abs(zr - p.c) < 140)) { const d = across(x, z) * p.side; if (d > ROAD_W / 2 + 0.2 && d < (p.own ? 460 : 190)) return lakeShape(p, zr, (zr - p.c) * wide(p.c), d, dryGround(x, z), roadY, landY(zr) - 3); } }
  return dryGround(x, z);
}
function dryGround(x, z) {
  if (!way) return hillBehind(x, z, tenGround(x, z));
  const d = Math.abs(across(x, z)); if (d > ROAD_W / 2 + 0.8 && d < TUBE_W + 8 && tunnelAt(z, 6)) return deckY(x, z) - 0.6;
  const h = way.ground(x, z, () => tenGround(x, z)); return lay ? lay.level(x, z, h, d) : h;
}
function tenGround(x, z) {
  const side = x - roadX(z), d = Math.abs(side) / wide(z), base = landY(z);
  const t = smooth(ROAD_W / 2 + 2, 52, d);
  const far = Math.max(0, d - 110) * (way ? Math.min(0.45, 0.02 + 0.4 * P(z, "hill")) : 0.45);
  let h = base - 0.2 + t * (hills(x, z) * P(z, "hill") + far);
  if (d > 70) h += smooth(70, 280, d) * ridged(x / 230, z / 230, 4) * 95 * P(z, "hill") * (1 - 0.7 * P(z, "village"));   // mountains behind the hills
  if (d > ROAD_W / 2 + 0.8 && d < TUBE_W + 8 && tunnelAt(z, 6)) return base - 0.6;                       // room in the tunnel for the water beside the road
  const canyon = P(z, "canyon"), kept = way ? way.kept(z) : 1;
  if (canyon > 0) h += canyon * smooth(22, 59, d) * (34 + 14 * Math.sin(x * 0.05 + z * 0.021));   // red rock walls rise both sides
  const lake = P(z, "lakeL") * kept, sea = P(z, "seaR"), seaL = P(z, "seaL");
  if (side < 0 && lake > 0) { const k = lake * smooth(ROAD_W / 2 + 10, 50, d); h += (base - 9 - h) * k; }
  if (side > 0 && sea > 0) { const k = sea * smooth(ROAD_W / 2 + 10, 39, d); h += (base - 16 - h) * k; }
  if (side < 0 && seaL > 0) { const k = seaL * smooth(ROAD_W / 2 + 10, 39, d); h += (base - 16 - h) * k; }
  if (way) { const up = roadY(z) - base; if (Math.abs(up) > 0.02) h += up * (1 - smooth(12.6, 14 + Math.abs(up) * 1.7, d)); }      // the bank the road climbs to a bridge on
  if (way && d < 45) { const s = (roadX(z + 1) - roadX(z - 1)) / 2, by = roadY(z + side * s / (1 + s * s)) - roadY(z); h += by * (1 - smooth(20, 45, d)); if (d < ROAD_W / 2 + 8.6) h = Math.min(h, roadY(z) + by - 0.2); }      // in a bend on a slope the land beside the road is level with the nearest piece of road, not with the one straight across
  return h;
}
/* The land is drawn as a grid of triangles, coarser than ground(): on a steep slope the two are metres apart. This is the height of
   the land as drawn, for everything that stands on it. */
let LAND_W = 760, LAND_NX = 114; const LAND_NZ = 34;
function onGrid(at, x, z, midX, zMid) {
  const u = (x - midX + LAND_W / 2) / LAND_W * LAND_NX, w = (z - zMid + CHUNK / 2) / CHUNK * LAND_NZ;
  if (!(u >= 0 && u <= LAND_NX)) return ground(x, z);
  const a = Math.min(LAND_NX - 1, Math.floor(u)), b = Math.max(0, Math.min(LAND_NZ - 1, Math.floor(w))), fx = u - a, fz = Math.max(0, Math.min(1, w - b));
  if (fx + fz <= 1) { const h = at(a, b); return h + fx * (at(a + 1, b) - h) + fz * (at(a, b + 1) - h); }
  const h = at(a + 1, b + 1); return h + (1 - fx) * (at(a, b + 1) - h) + (1 - fz) * (at(a + 1, b) - h);
}
const landMid = (zMid) => way ? 0 : Math.round(roadX(zMid) / (LAND_W / LAND_NX)) * (LAND_W / LAND_NX);      // whole cells, so neighbouring pieces of land share their edge points and leave no gaps
function landAt(x, z) {
  const zMid = -(Math.floor(-z / CHUNK) + 0.5) * CHUNK, midX = landMid(zMid);
  return onGrid((a, b) => ground(midX - LAND_W / 2 + a * LAND_W / LAND_NX, zMid - CHUNK / 2 + b * CHUNK / LAND_NZ), x, z, midX, zMid);
}
function rng(seed) { let s = (seed * 2654435761) >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/* =====================================================================
   Cars. Passenger cars: "Realistic Cars" by vinish.dev (CC BY 4.0, models/cars-real): real sizes in metres,
   separate wheels, full interiors. Vans, trucks and the bus: mint.gg (CC0, models/cars), each scaled to 1.9 m
   in its file, so they get their real length here. Traffic uses lighter copies (models/cars-real/lite).
   ===================================================================== */
const MODEL_DIR = "models/", CAR_BUILD = "?v=12";      // raise the number when cars in cars-crafted are built anew: browsers keep a model for days and would show the old one
const built = (path) => (path.startsWith("cars-crafted/") ? path + CAR_BUILD : path);
// Real-world cars (models/cars-brand): personal use only, the makes are trademarks.
const CAR_FILES = { ferrari: "cars-brand/ferrari-458.glb",
  apex: "cars-premium/concept-car.glb", valkyrie: "cars-premium/electric-luxury-fastback.glb",
  titan: "cars-premium/flagship-luxury-saloon.glb" };
const PREMIUM_CARS = new Set(["valkyrie", "titan"]);   // these files also hold lighter copies and collision shapes the game doesn't use
const REAL_CARS = new Set(["mamba", "apex", "valkyrie", "phoenix", "titan", "ferrari", "executive-sedan", "sport-sedan", "luxury-limousine", "boxy-off-roader", "luxury-suv", "rear-engine-sports-coupe",
  "grand-tourer", "muscle-coupe", "hot-hatchback", "retro-city-car", "electric-fastback", "mid-engine-supercar"]);
const CUT_DOORS = new Set(["rear-engine-sports-coupe", "mid-engine-supercar", "grand-tourer", "muscle-coupe", "sport-sedan"]);      // modelled with the doors shut into the body
const ENGINE_AT = { mamba: "mid", garuda: "rear", airavat: "rear", ravager: "rear", trishul: "mid", skyrazor: "mid", bijli: "electric", obsidia: "electric", stormglass: "mid", "rear-engine-sports-coupe": "rear", leviathan: "rear", "mid-engine-supercar": "mid", nemesis: "electric", wyvern: "electric", nimbus: "electric" };      // the others have it in front
const VEHICLE_LENGTH = { "electric-delivery-van": 5.6, "compact-cargo-van": 4.4, "compact-pickup-truck": 4.2, "white-garbage-truck": 8.2, "vintage-school-bus": 10.5 };
const CARS = [
  { id: "rear", model: "rear-engine-sports-coupe", name: "Viper", note: "Agile & quick", max: 78, acc: 19, turn: 1.8 },
  { id: "super", model: "mid-engine-supercar", name: "Venom", note: "Sleek & sharp", max: 86, acc: 21, turn: 1.6, color: "#8a0f46" },
  { id: "gt", model: "grand-tourer", name: "Cobra", note: "Classic & bold", max: 80, acc: 18, turn: 1.5 },
  { id: "v8", model: "muscle-coupe", name: "Python", note: "Heavy & muscular", max: 76, acc: 19, turn: 1.4 },
  { id: "mamba", model: "mamba", name: "Mamba", note: "Fast, lethal & black", max: 88, acc: 22, turn: 1.65 },
  { id: "apex", model: "apex", name: "Apex", note: "Top performer · fastest", max: 92, acc: 23, turn: 1.7 },
  { id: "valkyrie", model: "valkyrie", name: "Valkyrie", note: "Elegant & aerodynamic", max: 88, acc: 22, turn: 1.75 },
  { id: "phoenix", model: "phoenix", name: "Phoenix", note: "Bright & fiery · V12", max: 85, acc: 20, turn: 1.55 },
  { id: "orion", model: "sport-sedan", name: "Orion", note: "Midnight-blue cruiser", max: 80, acc: 18, turn: 1.45, color: "#16305c" },
  { id: "titan", model: "titan", name: "Titan", note: "Largest & heaviest", max: 74, acc: 16, turn: 1.3 },
];
CARS.push(...CRAFTED);         // the cars built for this game
for (const c of CRAFTED) REAL_CARS.add(c.model);
const carName = (model) => CARS.find((c) => c.model === model && !c.user)?.name;
const CAR_COLORS = [null, "#a3161c", "#1e3f8a", "#e9e6df", "#15171b", "#2c5a3c", "#c99a2e", "#8d9399"];   // null = the car's own colour
const TRAFFIC_MODELS = ["mid-engine-supercar", "grand-tourer", "rear-engine-sports-coupe", "muscle-coupe", "grand-tourer", "mid-engine-supercar",
  "rear-engine-sports-coupe", "muscle-coupe", "mid-engine-supercar", "grand-tourer", "rear-engine-sports-coupe", "muscle-coupe"];
const TRAFFIC_PAINT = ["#e4e2dc", "#1d4a9c", "#c4901f", "#24603c", "#5c1f7a", "#9c2a16", "#2b2f36", "#8f969c"];
let loadCarModel = null;      // set by loadModels: fetches one full-detail player car when it is first chosen
const trafficTemplates = {};
let trafficModel = null;                              // fetches one of them, once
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
// Mobile browsers can resize the visual viewport without firing a normal window resize
// (address-bar collapse, orientation changes and split-screen resizing).
window.visualViewport?.addEventListener("resize", updateRotation, { passive: true });
addEventListener("orientationchange", updateRotation, { passive: true });
/** Full screen by itself, on every device. Browsers allow it only from a tap, click or key, so it happens on the first one. */
const fullScreen = {
  can: !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen),
  on: () => !!(document.fullscreenElement || document.webkitFullscreenElement),
  left: false,                 // the player went out of it on purpose: wait for Play or Resume before going back in
  enter() {
    const lock = () => { if (TOUCH) screen.orientation?.lock?.("landscape").catch(() => {}); };
    if (!settings.fullscreen || !fullScreen.can || fullScreen.on()) return lock();
    fullScreen.left = false;
    const r = document.documentElement, p = r.requestFullscreen ? r.requestFullscreen({ navigationUI: "hide" }) : r.webkitRequestFullscreen();
    Promise.resolve(p).then(() => { lock(); navigator.keyboard?.lock?.(["Escape"]).catch(() => {}); }, lock);      // Esc stays the menu key where the browser allows it
  },
  exit() { if (fullScreen.on()) (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); },
};
addEventListener("click", (e) => { if (!fullScreen.left && !fullScreen.on() && !e.target.closest?.("select,input,label")) fullScreen.enter(); });
for (const type of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(type, () => {
  if (fullScreen.on()) return;
  fullScreen.left = true;
  if (!settings.fullscreen) return;
  if (state.photo) setPhoto(false); else if (state.running && !state.paused) setPaused(true);     // the way out of full screen is also the way to the menu
});
const LOW_MEM = !FULL_DETAIL && (localStorage.getItem("rfr-lowmem") === "1" || (TOUCH && localStorage.getItem("rfr-lowmem") !== "0" && (navigator.deviceMemory || 4) <= 4));      // (a tablet with memory enough gets the full textures; should it run out all the same, the next step down is taken by itself)
const LITE_IDS = new Set(["pine_tree_01", "fir_tree_01", "pine_sapling_medium", "fir_sapling_medium", "fir_sapling", "pine_sapling_small",
  "island_tree_01", "island_tree_02", "island_tree_03", "jacaranda_tree", "shrub_01",
  "coast_rocks_01", "coast_rocks_02", "coast_land_rocks_02", "coastal_cliff_01", "coastal_cliff_02", "coastal_cliff_04",
  "quiver_tree_01", "quiver_tree_02", "othonna_cerarioides", "dead_quiver_trunk", "searsia_burchellii", "searsia_lucida", "pachira_aquatica_01",
  "tree_stump_01", "dandelion_01", "flower_empodium", "flower_gazania", "flower_heliophila", "flower_stinkkruid", "flower_ursinia",
  "shrub_sorrel_01", "celandine_01", "shrub_02", "shrub_03", "shrub_04", "nettle_plant", "periwinkle_plant", "moss_01",
  "crystalline_iceplant", "namaqualand_cliff_01", "rock_face_01"]);
/* The normal version loads small copies of the scenery (models/packed/, made by tools/pack.js) and only what the landscapes round
   the car need; the rest follows during the drive, well before the car gets there. Full detail and the single file load the originals. */
const PACKED = !FULL_DETAIL && !window.RFR_FILES && canUnpack();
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

/* Which kinds of scenery a landscape has, and loading them kind by kind. A stretch of road built before one of its kinds has arrived
   keeps the places for it (group.userData.later) and is completed the moment it does. */
const WHITE = new THREE.Color(1, 1, 1);
const SCENERY_KINDS = [...new Set(SCENERY.map((s) => s.kind))], VILLAGE_KINDS = new Set(["lamp", "hydrant", "bench"]);
const landHas = (b, key) => (BIOMES[b][key] ?? BIOME_DEFAULT[key]) > 0;
const landKinds = (b) => SCENERY_KINDS.filter((k) => landHas(b, VILLAGE_KINDS.has(k) ? "village" : k) || k === "cliff" && landHas(b, "canyonCliff"));
const kindJobs = {}, finer = [];            // finer: models drawn without their details under 2 cm so far
let cardSheet = null;                       // the far trees: { list, map }, then { mat, shade } once the drawing starts
function loadKind(kind) {
  return kindJobs[kind] ||= (async () => {
    const all = [];
    for (const s of SCENERY.filter((x) => x.kind === kind)) {
      const list = await readModel(s.id, { big: 1024, small: LOW_MEM ? 256 : 512, aniso: 16, glow: GLOW });
      if (list.some((p) => p.first)) finer.push({ id: s.id, kind, list });
      list.forEach((p, n) => { p.card = cardSheet?.list.find((c) => c.id === s.id && c.n === n); });
      all.push(...list);
    }
    if (mats.grass) { swayKind(kind, all); const ready = warm(kind, all); if (state.running) { await ready; await picturesInTurn(all); } }
    pieces[kind] = all; sharedGeos = null;
    if (!mats.grass) return;                                             // the building hasn't started: build() does the rest
    for (const g of chunks.values()) { const mine = g.userData.later.filter((l) => l.kind === kind); if (!mine.length) continue; g.userData.later = g.userData.later.filter((l) => l.kind !== kind); for (const l of mine) { l.run(); if (state.running && perf.between) await breathe(); } await pause(); }
  })().catch((e) => { delete kindJobs[kind]; throw e; });
}
/** Its pictures go to the graphics chip one by one before it is put anywhere, not all in the first picture that shows it. */
async function picturesInTurn(list) {
  const pics = new Set(); for (const p of list) for (const { mat } of p.parts) for (const v of Object.values(mat)) if (v?.isTexture && v.image && !v.isRenderTargetTexture) pics.add(v);
  await handAll(pics, 1);
}
const handAll = (pics, rank) => perf.between && inTurn(rank, async () => { let t = performance.now(), dots = 0; for (const x of pics) { dots += x.image.width * x.image.height || 0; await handOver(renderer, x); if (performance.now() - t > 5 || dots > 7e5) { await breathe(); t = performance.now(); dots = 0; } } });      // (the chip works on them long after the call is over: no more than one large one for each picture)
/** The same for one new thing in the scene, a car of the traffic for instance. */
function meshPictures(what, rank) {
  const pics = new Set(); what.traverse((o) => { if (o.isMesh || o.isSprite) for (const m of [].concat(o.material)) for (const v of Object.values(m)) if (v?.isTexture && v.image && !v.isRenderTargetTexture) pics.add(v); });
  return handAll(pics, rank);
}
/** The landscapes from just behind z to `ahead` metres in front of it, nearest first. */
function landsNear(z, ahead) { const out = new Set(); for (let d = -150; d <= ahead; d += 100) for (const [b] of biomeMix(z - d)) out.add(b); return [...out]; }
/** Loads what the road round z needs. Two or three at a time: more would only fill the memory. */
async function loadLand(z, ahead = 450, onEach, only = () => true) {
  const want = [...new Set(landsNear(z, ahead).flatMap(landKinds))].filter((k) => !pieces[k] && only(k));
  const run = async () => { for (let k; (k = want.shift()); ) { try { await loadKind(k); } catch (e) { console.warn("Scenery will be asked for again:", e.message); } onEach?.(); } };      // one that fails follows during the drive
  await Promise.all([run(), run(), !state.running && !LOW_MEM && run()]);
}
/** During the drive: the next landscape, one kind at a time, long before its first stretch comes into view. */
/* The big trees close by are more than half of all there is to fetch and unpack. The drive doesn't wait long for them: the forest behind them
   (cards) is there at once, and they take their places as they arrive. */
const BIG_TREES = new Set(["conifer", "youngtree", "broadleaf", "bigtree", "log", "sapling"]);
let treesNear = null;
let landBusy = false;
/* A big car just chosen in the Garage has the line to itself: the scenery and the other cars' stand-ins still to come wait until it is here. */
let bigCar = 0;
const carFirst = () => bigCar > 0 && menu.showroom();
async function keepLoading() {
  if (!PACKED || landBusy || !state.running || carFirst()) return;
  const next = landsNear(state.z, 1300).flatMap(landKinds).find((k) => !pieces[k]);
  if (!next) {                                                          // everything is here: now the finest details, nearest landscape first
    if (!mats.grass || !finer.length) return;
    const here = new Set(landsNear(state.z, 300).flatMap(landKinds)), at = Math.max(0, finer.findIndex((f) => here.has(f.kind))), f = finer.splice(at, 1)[0];
    landBusy = true;
    try { for (const part of await readFine(f.id, f.list)) crowd?.forget(part); sharedGeos = null; } catch (e) { finer.push(f); console.warn("Details will be asked for again:", e.message); await new Promise((r) => setTimeout(r, 4000)); }
    landBusy = false; return;
  }
  landBusy = true; let ok = true;
  try { await loadKind(next); } catch (e) { ok = false; console.warn("Scenery will be asked for again:", e.message); await new Promise((r) => setTimeout(r, 4000)); }
  landBusy = false;
  if (ok) setTimeout(keepLoading, 60);      // straight on to the next one: the scenery round the car is not kept waiting
}
setInterval(keepLoading, 700);
/** The road and the ground right in front of you get their sharp pictures first of all, two at a time, and don't wait for the scenery. */
let sharpening = 0;
async function sharpen() {
  if (!PACKED || !state.running || carFirst() || sharpening >= 2 || !fuller.length) return;
  sharpening++; const f = fuller.shift(); let ok = true;
  try { await f(renderer); } catch (e) { ok = false; fuller.push(f); console.warn("A picture will be asked for again:", e.message); await new Promise((r) => setTimeout(r, 4000)); }
  sharpening--; if (ok) sharpen();
}
setInterval(sharpen, 250);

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
  const lists = Object.fromEntries(["my-cars/list.json", "my-cars/cars.json", "my-cars/shared.json", "my-animals/animals.json", "my-animals/shared.json"].map((f) => {      // all asked at once, not one after the other
    const p = again(() => fetch(MODEL_DIR + f, { cache: "no-store", priority: "high", signal: AbortSignal.timeout(15000) }).then((r) => (r.ok ? r.json() : null))); p.catch(() => {}); return [f, p];
  }));
  /** Only a clear "not here" takes a car off the list; a slow or broken answer does not. */
  const isThere = (path) => fetch(MODEL_DIR + path, { method: "HEAD", signal: AbortSignal.timeout(8000) }).then((r) => r.status !== 404).catch(() => true);
  const sameTime = [];                        // these questions are asked while the models already load
  if (!embedded) for (const [name, file] of Object.entries(CAR_FILES)) sameTime.push((async () => {
    const ok = await isThere(file);
    if (!ok) { for (let i = CARS.length - 1; i >= 0; i--) if (CARS[i].model === name) CARS.splice(i, 1); }
  })());
  if (embedded) for (let i = CARS.length - 1; i >= 0; i--) if (isCrafted(CARS[i].model) && !embedded[craftedFile(CARS[i].model)]) CARS.splice(i, 1);   // the single-file copy holds only the cars packed into it
  if (!embedded) sameTime.push(...CRAFTED.map(async (c) => {            // likewise: no menu button for a car whose file is missing
    if (!await isThere(craftedFile(c.model))) { const i = CARS.findIndex((x) => x.model === c.model); if (i >= 0) CARS.splice(i, 1); }
  }));
  if (embedded) manager.setURLModifier((url) => (url.startsWith("embedded/") ? embedded[url.slice(9)] || url : url));
  if (!PACKED) manager.onProgress = (_url, done, total) => onProgress(done, total);      // packed: counted below, scenery included
  const loader = new GLTFLoader(manager);
  /** Starts loading models/<path>. In the single file, the model's textures and data are looked up beside it. */
  const load = (path) => {
    if (!embedded) return again((n) => loader.loadAsync(MODEL_DIR + (n ? path + "?again=" + n : built(path))), 4, 150000);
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
  const keep = (into, n) => async (gltf) => {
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
    blackTyres(m);
    if (isCrafted(n) || n === "apex") m.traverse((o) => {                   // plain tinted glass on every built car: see-through glass of the other kind draws the whole world twice and turns white when looked along
      const g = o.isMesh && !Array.isArray(o.material) && o.material; if (!g || !(g.transmission > 0)) return;
      const t = new THREE.MeshStandardMaterial({ name: g.name, color: "#0c1014", metalness: 0.1, roughness: 0.03, transparent: true, opacity: 0.3, side: g.side, envMapIntensity: g.envMapIntensity }); if (/head|lamp|light/i.test(g.name + o.name)) { t.color.set("#ffffff"); t.opacity = 0.18; } o.material = t;
    });
    raiseScreen(m, n);
    if (into === templates && (CUT_DOORS.has(n) || isCrafted(n))) { await breathe(); cutDoors(m); await breathe(); cutLids(m, ENGINE_AT[n]); await breathe(); }      // a frame is drawn between the long steps
    if (into === templates && n !== "apex" && n !== "ferrari") { lineCabin(m); await breathe(); }
    if (into === templates) { dressSurfaces(m); await breathe(); }
    into[n] = new THREE.Group().add(m);
    if (n === "ferrari") m.rotation.y = Math.PI;      // this model's nose points the other way
  };
  // Cars you dropped into models/my-cars (the local server lists them). Any size, any facing: they're measured here.
  const ownList = (async () => { await Promise.all(sameTime); try {
    const list = await lists["my-cars/list.json"] || [];
    for (const f of list) {
      const n = "my:" + f;
      CAR_FILES[n] = "my-cars/" + f;
      CARS.push({ id: n, model: n, user: true, name: f.replace(/\.glb$/i, "").replace(/[-_]+/g, " ").replace(/\b\w/g, (x) => x.toUpperCase()).slice(0, 26),
                  note: "Your car · F turns it round", max: 84, acc: 20, turn: 1.6 });
    }
    // Cars that come with their own list (models/my-cars/cars.json) keep their exact look: no emblem, no repaint, no renamed parts.
    // The published game has no cars.json; it gets shared.json, the cars whose makers allow sharing (see models/CREDITS.txt).
    const listed = (f) => lists["my-cars/" + f];
    const own = await listed("cars.json") || await listed("shared.json") || [];
    for (const c of own) {
      const n = "own:" + c.id;
      OWN_CARS.set(n, c);
      CARS.push({ id: n, model: n, user: true, own: true, name: c.name, note: c.note, max: c.max, acc: c.acc, turn: c.turnRate });
    }
    renderCarButtons();
    window.RFR_slideCars?.(CARS);                          // the loading screen shows them all
    ownAnimals = await lists["my-animals/animals.json"].catch(() => null) || await lists["my-animals/shared.json"].catch(() => null) || [];      // the published game has only the shared ones
  } catch { /* no local server listing: built-in cars only */ } })();
  // Only the car being driven is kept at full detail, so the graphics memory holds one, not eight.
  const loadOwn = async (n) => {
    const mine = await import("./mycars.js"), { openOwn, dropOwn } = await import("./carload.js"), spec = OWN_CARS.get(n);
    ownPaint = mine;
    ownStop = dropOwn;
    let m; bigCar++; try { m = await openOwn(MODEL_DIR + "my-cars/", spec, new GLTFLoader(), async () => { while (wantCar >= 0 && CARS[wantCar].model === n && browsing()) await breathe(); if (wantCar >= 0 && CARS[wantCar].model !== n) throw new Error("another car was chosen"); }); } finally { bigCar--; }
    m.traverse((o) => { if (o.isMesh) for (const k of ["map", "normalMap", "bumpMap"]) if (o.material[k]) o.material[k].anisotropy = 16; });
    m.userData.user = true; m.userData.rigged = m.children[0].userData.rigged;
    templates[n] = m;
  };
  loadCarModel = (n) => (templates[n] ? Promise.resolve() : OWN_CARS.has(n) ? loadOwn(n) : load(CAR_FILES[n] || craftedFile(n) || `cars-real/${n}.glb`).then(keep(templates, n)));
  const asked = {};
  trafficModel = (n) => (asked[n] ||= load(REAL_CARS.has(n) ? `cars-real/lite/${n}.glb` : `cars/${n}.glb`).then(keep(trafficTemplates, n)));
  if (PACKED) {
    const jobs = [], small = LOW_MEM ? 1024 : 2048;
    const firstLand = resumeDrive?.z ?? 0, nearKinds = new Set(landsNear(firstLand, 450).flatMap(landKinds)), light = (k) => !BIG_TREES.has(k), firstKinds = new Set([...nearKinds].filter(light)), landJobs = firstKinds.size;
    askFor(SCENERY.filter((s) => firstKinds.has(s.kind)).map((s) => s.id));
    let done = 0; const one = () => onProgress(++done, jobs.length + landJobs), job = (p) => jobs.push(p.then(one));
    need.sky = readSky().then((k) => { skyTex = k.tex; skyFacts(k.by, k.H, k.sum); });
    need.car = ownList.then(() => { firstCar(); return loadCarModel(CARS[state.carIdx].model).catch(() => { state.carIdx = 0; return loadCarModel(CARS[0].model); }); });
    need.fox = load("animals/Fox.glb").then((g) => { foxTemplate = g; }).catch(() => {});
    for (const p of [ownList, need.sky, need.car, need.fox]) job(p);
    need.cards = readCards().then((c) => { cardSheet = c; for (const card of c.list) { impostors.push(card); (impostorsByKind[card.kind] ||= []).push(card); } });
    for (const name of GROUND_TEXTURES) for (const map of ["diff", "nor", "rough"]) {
      const t = groundTex[`${name}_${map}`] = readTexture(`${name}_${map}`, map === "rough" || /clay_roof|plaster/.test(name) ? (LOW_MEM ? 512 : 1024) : small);
      if (map === "diff") t.colorSpace = THREE.SRGBColorSpace;
      else t.anisotropy = map === "nor" ? 8 : 4;
      job(t.userData.ready);
    }
    job(need.cards.then(() => loadLand(firstLand, 450, one, light)));
    building = build(buildStep); building.catch(() => {});                       // the world is built while the rest still arrives; an error is shown when Play is pressed
    await Promise.all(jobs);
    await building.catch(() => {});
    treesNear = loadLand(firstLand);
    for (const n of new Set(TRAFFIC_MODELS)) trafficModel(n).catch((e) => console.warn("A traffic car did not come:", e.message));      // the other cars on the road drive up one by one
    return;
  }
  await ownList;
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
  if (paint) { paint.name = "Paint_Body"; paint.metalness = Math.min(paint.metalness, 0.5); }      // (as pure metal it had no colour of its own: black in the shade, one red glare in the sun)
  m.traverse((o) => {                                           // whole wheels (tyre, rim, brake) turn and steer together
    const w = /^Wheel(Front|Rear)([LR])$/.exec(o.name);
    if (w) o.name = "Wheel_" + (w[1] === "Front" ? "F" : "R") + w[2];
  });
  const W = new THREE.Group().add(m);
  W.updateMatrixWorld(true);
  m.traverse((o) => {                                           // the model stands with its front wheels turned: put every wheel straight ahead, the game steers them itself
    if (!/^Wheel_[FR][LR]$/.test(o.name)) return;
    const X = new THREE.Vector3(1, 0, 0), up = o.parent.getWorldQuaternion(new THREE.Quaternion()), all = o.getWorldQuaternion(new THREE.Quaternion()), turn = new THREE.Quaternion();
    const axle = X.clone().applyQuaternion(all); all.premultiply(turn.setFromUnitVectors(axle, axle.x < 0 ? X.clone().negate() : X));
    const high = new THREE.Vector3(0, 1, 0).applyQuaternion(all); all.premultiply(turn.setFromAxisAngle(X, -Math.atan2(high.z, high.y)));
    o.quaternion.copy(up.invert().multiply(all)); o.updateMatrix(); o.updateMatrixWorld(true);
  });
  const box = new THREE.Box3().setFromObject(W), c = box.getCenter(new THREE.Vector3());
  let ground = Infinity;                                        // stand it on its tyres, not on its underside
  m.traverse((o) => { if (o.isMesh && /^Tire/.test([].concat(o.material)[0]?.name || "")) ground = Math.min(ground, new THREE.Box3().setFromObject(o, true).min.y); });      // (true: the tyre itself; its box is turned, and a corner of that hangs 16 cm lower)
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
/** The part of a mesh round a point: a badge has no need to look at the whole body. */
function roundAbout(o, at, reach) {
  const A = o.geometry.attributes, p = A.position, ix = o.geometry.index, count = (ix || p).count, c = o.worldToLocal(at.clone()), R = reach / Math.max(1e-6, o.matrixWorld.getMaxScaleOnAxis() || 1), keep = [];
  for (let t = 0; t + 2 < count; t += 3) {
    const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, d = ix ? ix.getX(t + 2) : t + 2; let near = true;
    for (let k = 0; k < 3 && near; k++) { const q = c.getComponent(k), x = p.getComponent(a, k), y = p.getComponent(b, k), z = p.getComponent(d, k); near = Math.min(x, y, z) < q + R && Math.max(x, y, z) > q - R; }
    if (near) keep.push(a, b, d);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", p); if (A.normal) g.setAttribute("normal", A.normal); g.setIndex(keep);
  const m = new THREE.Mesh(g); m.matrixWorld.copy(o.matrixWorld); m.matrixAutoUpdate = m.matrixWorldAutoUpdate = false; return m;
}
function fitBadges(model, name) { atOnce(badgeSteps(model, name)); }
function* badgeSteps(model, name) {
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
  // Every ray runs straight along the car, down its middle: only the few triangles in that strip can be met, so only they are kept.
  const strip = [], A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), half = 0.1, every = [];
  model.traverse((o) => every.push(o));
  for (const o of every) {
    if (!o.isMesh || o.userData.badge || !o.visible) continue; yield;
    const p = o.geometry.attributes.position, ix = o.geometry.index, count = (ix || p).count, flip = o.matrixWorld.determinant() < 0 ? -1 : 1;
    const xs = new Float32Array(p.count), e = o.matrixWorld.elements, turned = Math.abs(e[4]) + Math.abs(e[8]) > 1e-9;
    for (let i = 0; i < p.count; i++) { if ((i & 4095) === 4095) yield; xs[i] = e[0] * p.getX(i) + (turned ? e[4] * p.getY(i) + e[8] * p.getZ(i) : 0) + e[12] - mid.x; }
    const sides = Array.isArray(o.material) ? o.geometry.groups.map((g) => [g.start, g.start + g.count, o.material[g.materialIndex]?.side ?? 0]) : [[0, count, o.material.side]];
    for (const [from, to, side] of sides) for (let t = from; t + 2 < Math.min(to, count); t += 3) {
      if (t % 6144 === 6141) yield; const a = ix ? ix.getX(t) : t, b = ix ? ix.getX(t + 1) : t + 1, c = ix ? ix.getX(t + 2) : t + 2;
      if (Math.min(xs[a], xs[b], xs[c]) > half || Math.max(xs[a], xs[b], xs[c]) < -half) continue;
      const pa = new THREE.Vector3().fromBufferAttribute(p, a), pb = new THREE.Vector3().fromBufferAttribute(p, b), pc = new THREE.Vector3().fromBufferAttribute(p, c);
      const normal = C.subVectors(pc, pb).cross(A.subVectors(pa, pb)).normalize().clone();
      A.copy(pa).applyMatrix4(o.matrixWorld); B.copy(pb).applyMatrix4(o.matrixWorld); C.copy(pc).applyMatrix4(o.matrixWorld);
      const area = (B.x - A.x) * (C.y - A.y) - (C.x - A.x) * (B.y - A.y); if (Math.abs(area) < 1e-12) continue;
      strip.push([o, A.x, A.y, A.z, B.x, B.y, B.z, C.x, C.y, C.z, area, side, Math.sign(area) * flip, { normal }]);
    }
  }
  const firstHit = (x, y, fromZ) => {                            // the first solid thing a ray from outside meets
    let best = null, near = Infinity;
    for (const q of strip) {
      const v = ((x - q[1]) * (q[8] - q[2]) - (q[7] - q[1]) * (y - q[2])) / q[10], w = ((q[4] - q[1]) * (y - q[2]) - (x - q[1]) * (q[5] - q[2])) / q[10];
      if (v < 0 || w < 0 || v + w > 1) continue;
      if (q[11] !== THREE.DoubleSide && (q[12] * dir.z < 0) !== (q[11] === THREE.FrontSide)) continue;      // seen from behind
      const z = q[3] + v * (q[6] - q[3]) + w * (q[9] - q[3]), d = (z - fromZ) * dir.z;
      if (d >= 0 && d < near) { near = d; best = { object: q[0], face: q[13], distance: d, point: new THREE.Vector3(x, y, z) }; }
    }
    return best;
  };
  const place = function* (fromZ, dirZ, heights, size0) {
    dir.set(0, 0, dirZ);
    for (const sz of [size0, size0 * 0.75, size0 * 0.55]) for (const h of heights) {
      yield; const hit = firstHit(mid.x, box.min.y + size.y * h, fromZ);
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
      const geo = new DecalGeometry(roundAbout(hit.object, hit.point, sz + 0.25), hit.point, holder.rotation, new THREE.Vector3(sz, sz, 0.4));   // deep enough to wrap a curved panel
      if (!geo.attributes.position.count) continue;
      geo.applyMatrix4(new THREE.Matrix4().copy(hit.object.parent.matrixWorld).invert());
      const decal = new THREE.Mesh(geo, badgeMaterial(name));
      decal.userData.badge = true;
      hit.object.parent.add(decal);
      return;
    }
  };
  yield* place(box.max.z + 1, -1, [0.66, 0.62, 0.7, 0.74, 0.78, 0.82, 0.86, 0.58, 0.52, 0.46, 0.4, 0.36, 0.33, 0.3, 0.27], 0.2);     // the tail (cars face -z, so it is at +z)
  yield* place(box.min.z - 1, 1, [0.42, 0.38, 0.47, 0.33, 0.52, 0.56, 0.28], 0.13);     // the nose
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
    const geo = new DecalGeometry(roundAbout(o, hit.point, bs + 0.1), hit.point, holder.rotation, new THREE.Vector3(bs, bs, 0.1));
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

let ownStop = null;             // gives up a car of your own that is still being opened
let ownPaint = null;            // repainting for your own cars (mycars.js), there once one has loaded
/* Paint. Each car has named paint materials (Paint_Blue, Paint_Sand…). The one covering the most surface is the
   body colour and takes the chosen paint; a second colour (stripes, a contrasting roof) stays as it is. */
function paintCar(g, hex, finish = state.finish) {
  const paint = g.userData.paint, sp = g.userData.spec;
  if (sp?.own && ownPaint) { ownPaint.paintOwn(THREE, g.userData.bodywork ||= ownPaint.bodywork(g.userData.body, OWN_CARS.get(sp.model)?.id), hex, finish); if (g.userData.liveReflections !== undefined) useReflections(g, g.userData.liveReflections); return; }
  if (!paint) return;
  const own = g.userData.spec?.color;
  paint.userData.base = (hex ? new THREE.Color(hex) : own ? new THREE.Color(own) : paint.userData.factory.clone());
  if (paint.userData.clearcoat === undefined) paint.userData.clearcoat = paint.clearcoat || 0;
  setFinish(g, finish);
  if (finish === "fibre" && !hex) paint.userData.base.set(BARE_FIBRE);
  applyDirt(g); if (g.userData.body) weatherCar(g.userData);
}
/** Puts the chosen finish on a car's paint material, or its own showroom finish back. */
const finished = new WeakMap(), showroom = new WeakMap();
function setFinish(g, kind) {
  const now = g.userData.paint; if ((now.userData.finish || "") === kind) return;
  const own = showroom.get(now) || now;
  let next = own;
  if (kind) {
    const all = finished.get(own) || {}; finished.set(own, all);
    next = all[kind];
    if (!next) {
      next = all[kind] = finishCopy(THREE, own, kind, true); next.name = own.name; showroom.set(next, own);
      Object.assign(next.userData, { finish: kind, clearcoat: next.clearcoat, rough: next.roughness });
      next.onBeforeCompile = (sh) => finishShader(sh, kind, true); next.customProgramCacheKey = () => "finish-" + kind;
    }
  }
  next.envMap = now.envMap; next.userData.base = now.userData.base; next.userData.factory = now.userData.factory; next.needsUpdate = true;
  g.traverse((o) => { if (o.isMesh && o.material === now) o.material = next; });
  g.userData.paint = next;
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
/** The lamps of the other cars on the road: materials of their own, lit at night only. */
const roadLit = new Map();
function roadLamps(model) {
  const own = (m) => {
    if (!/^(LED|Projector_Glass|Bulb|LED_Red|Taillight_Glass)$/.test(m.name)) return m;
    if (!roadLit.has(m)) { const c = m.clone(), like = { LED: 2.2, Projector_Glass: 0.8, Bulb: 1.6, LED_Red: 0.9, Taillight_Glass: 0.6 }; c.userData.on = like[m.name]; c.emissiveIntensity = lamps.night ? c.userData.on : 0; roadLit.set(m, c); }
    return roadLit.get(m);
  };
  model.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map(own) : own(o.material); });
}
/* Cars whose lit parts don't tell where the main bulb is (it is under a flap, or the lit part is a day light): how far to the side, how high,
   and the same for each further lamp where there are several on each side. */
const BULBS = { Seabreeze: [0.72, 0.575], Nimbus: [0.62, 0.69], "Corvette Sting Ray 427": [0.5, 0.62], "Lamborghini Terzo Millennio": [0.74, 0.35], "Pagani Huayra BC": [0.765, 0.695, 0.615, 0.59, 0.64, 0.675, 0.745, 0.61],
  Cobra: [0.69, 0.638, 0.6, 0.63], Phoenix: [0.69, 0.642, 0.6, 0.638], Orion: [0.657, 0.66, 0.56, 0.653], Titan: [0.728, 0.883, 0.597, 0.883, 0.664, 0.883], Behemoth: [0.8, 0.662, 0.653, 0.58, 0.735, 0.622],
  Hammerhead: [0.825, 0.687, 0.67, 0.655, 0.763, 0.67], "Bugatti Veyron 16.4": [0.657, 0.59, 0.52, 0.585], "Pagani Zonda R": [0.737, 0.59, 0.637, 0.567], "Corvette C1": [0.77, 0.73, 0.597, 0.73], "Buick GSX": [0.835, 0.63, 0.618, 0.63] };
/** Where another car's two headlamps are: its lamp parts, or else the front of the car at the usual height. */
const roadPlaces = (g, model, size) => atOnce(roadPlaceSteps(g, model, size));
function* roadPlaceSteps(g, model, size) {
  const [l, r] = yield* lampSteps(g, size, [...roadLit.values()].filter((m) => /^(LED|Projector_Glass|Bulb)$/.test(m.name))), flip = (p) => p && otherSide(p);
  return [l || flip(r), r || flip(l)].map((p, i) => {
    if (p) return p;
    const x = (i ? 1 : -1) * size.x * 0.34, y = size.y * 0.47, s = lampSpot(model, -x, y, 1);
    return new THREE.Vector3(x, y, s ? -s.z + 0.05 : -size.z / 2 + 0.05);
  });
}
function setRoadLamps() { if (roadLit.night === lamps.night) return; roadLit.night = lamps.night; for (const c of roadLit.values()) c.emissiveIntensity = lamps.night ? c.userData.on : 0; }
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
function rigMirrors(model, body, size, own, places) {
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
  // where cars.json says the glass is (one side's box, in the model's own metres; the other side is its reflection)
  if (places) model.traverse((o) => {
    if (!o.isMesh) return;
    const pos = o.geometry.attributes.position, idx = o.geometry.index, n = (idx || pos).count, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld), a = new THREE.Vector3(), b = new THREE.Vector3();
    for (let t = 0; t < n; t += 3) {
      for (let k = 0; k < 3; k++) tri[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(m);
      if (!tri.every((p) => Math.abs(p.x) > places[0] && Math.abs(p.x) < places[3] && p.y > places[1] && p.y < places[4] && -p.z > places[2] && -p.z < places[5])) continue;
      a.subVectors(tri[1], tri[0]).cross(b.subVectors(tri[2], tri[0])).normalize();
      if (Math.abs(a.z) > 0.7) groups[tri[0].x < 0 ? "L" : "R"].push(tri[0].clone(), tri[1].clone(), tri[2].clone());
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
/** The built cars: a working glass on the mirror inside, turned to the driver; the few without a mirror inside get one hung under the top edge of the windscreen. */
function insideMirror(model, body, eye, mirrors) {
  if (!eye || mirrors.some((m) => m.side === "C")) return;
  body.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(body.matrixWorld).invert(), box = new THREE.Box3(), p = new THREE.Vector3();
  model.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || !/^Mirror_Case/.test(o.material.name)) return;
    const pos = o.geometry.attributes.position, m = new THREE.Matrix4().multiplyMatrices(inv, o.matrixWorld);
    for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i).applyMatrix4(m); if (Math.abs(p.x) < 0.2) box.expandByPoint(p); }
  });
  const dark = new THREE.MeshStandardMaterial({ color: "#0c0d0f", roughness: 0.45 });
  if (box.isEmpty()) {
    const up = new THREE.Vector3(0, 1, 0).transformDirection(body.matrixWorld), ray = new THREE.Raycaster(); let at = null;
    for (let d = 0.2; d < 1.1 && !at; d += 0.04) {
      ray.set(body.localToWorld(p.set(0, eye.y - 0.1, eye.z - d)), up); ray.far = 0.5; const hit = ray.intersectObject(model, true)[0];
      if (hit && (hit.distance < 0.19 || /Glass/i.test([].concat(hit.object.material)[0].name))) at = new THREE.Vector3(0, eye.y - 0.1 + hit.distance - 0.075, eye.z - d + 0.04);
    }
    const low = Math.abs(eye.x) < 0.15;                      // a seat in the middle under a low canopy: no room above, the mirror stands beside the dash
    if (low) {
      const way = new THREE.Vector3(0.5, -0.17, -0.85).normalize(); ray.set(body.localToWorld(eye.clone()), way.clone().transformDirection(body.matrixWorld)); ray.far = 1; const hit = ray.intersectObject(model, true)[0];
      at = eye.clone().addScaledVector(way, Math.min(0.5, (hit ? hit.distance : 1) - 0.06));
    }
    if (!at) return;
    const shell = new THREE.Mesh(low ? new THREE.BoxGeometry(0.17, 0.056, 0.02) : new THREE.BoxGeometry(0.25, 0.066, 0.02), dark), stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.009, 0.07, 10), dark);
    shell.position.copy(at); stalk.position.set(at.x, at.y + (low ? -0.05 : 0.05), at.z - 0.012); stalk.rotation.x = low ? 0 : -0.25; body.add(shell, stalk); shell.lookAt(body.localToWorld(eye.clone()));
    box.setFromCenterAndSize(at, low ? new THREE.Vector3(0.17, 0.056, 0.02) : new THREE.Vector3(0.25, 0.066, 0.02)); box.leaning = low;
  }
  const c = box.getCenter(new THREE.Vector3()), w = (box.max.x - box.min.x) * 0.93, h = Math.min(w * 0.3, (box.max.y - box.min.y) * 0.98), r = h * 0.3, S = new THREE.Shape();
  S.moveTo(-w / 2 + r, -h / 2); S.lineTo(w / 2 - r, -h / 2); S.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r); S.lineTo(w / 2, h / 2 - r); S.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2); S.lineTo(-w / 2 + r, h / 2); S.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r); S.lineTo(-w / 2, -h / 2 + r); S.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
  const geo = new THREE.ShapeGeometry(S, 8), uv = geo.attributes.uv, pos = geo.attributes.position;
  for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.5 - pos.getX(i) / w, 0.5 + pos.getY(i) / h);      // a mirror shows left and right swapped
  const rt = new THREE.WebGLRenderTarget(384, 116, { type: THREE.HalfFloatType });
  const mesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: rt.texture, color: new THREE.Color(0.85, 0.87, 0.9) }));
  const turn = Math.atan2(eye.x - c.x, eye.z - box.max.z) * 0.3, nod = Math.atan2(eye.y - c.y, eye.z - box.max.z) * 0.5;
  mesh.rotation.set(-nod, turn, 0, "YXZ"); mesh.position.set(c.x, c.y, box.max.z + Math.abs(Math.sin(turn)) * w / 2 + 0.004); body.add(mesh);
  if (box.leaning) { mesh.lookAt(body.localToWorld(eye.clone())); mesh.position.copy(c).addScaledVector(eye.clone().sub(c).normalize(), 0.026); }      // it lies on its case, turned a little to the driver
  const rim = new THREE.Mesh(new THREE.ExtrudeGeometry(S, { depth: 0.02, bevelEnabled: true, bevelSize: 0.004, bevelThickness: 0.003, bevelSegments: 2, curveSegments: 8 }), dark); rim.position.z = -0.0245; mesh.add(rim);
  const cam = new THREE.PerspectiveCamera(24, rt.width / rt.height, 0.3, 500);
  mirrors.push({ side: "C", rt, cam, mesh, at: new THREE.Vector3(0, c.y, c.z) });
}
const mirrorTurn = { i: 0, skip: 0 };
/** Each frame, one of the car's mirrors is redrawn: all three every few frames inside the car, less often from outside. */
function updateCarMirrors() {
  const list = car.userData.mirrors;
  if (!list || !list.length || (state.paused && !state.photo)) return;
  const inside = (state.photo ? photo.inside : ["hood", "cockpit"].includes(state.cam));
  if (!inside && (mirrorTurn.skip = (mirrorTurn.skip + 1) % 3)) return;
  const m = list[mirrorTurn.i++ % list.length], body = car.userData.body;
  body.updateMatrixWorld(true);
  m.cam.position.copy(body.localToWorld(m.at.clone()));
  body.getWorldQuaternion(m.cam.quaternion);
  m.cam.rotateY(Math.PI + (m.side === "L" ? -0.22 : m.side === "R" ? 0.22 : 0));   // looking back, the door mirrors a little outwards
  m.cam.rotateX(-0.03);
  const shown = car.visible, auto = renderer.shadowMap.autoUpdate;
  seeCar(false); renderer.shadowMap.autoUpdate = false;
  updateCrowd(m.cam, m.rt.height, 0); renderer.setRenderTarget(m.rt); renderer.render(scene, m.cam); renderer.setRenderTarget(null);
  seeCar(shown); renderer.shadowMap.autoUpdate = auto;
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
/** This car's own copies of its paint and tail-lamp materials, so repainting and braking touch only it. */
function ownPaintwork(model, spec) {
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
  return { paint, brakeMats };
}

/* Number plates for the cars you added whose own model has none (or only an empty one): a plate of its own, screwed on where it belongs. The model stays as it is.
   Its line in cars.json or shared.json says where, in the car's own metres: plate: [writing, height, how far back, lean, across, shape]. */
const plateArt = new Map();
/** The lamps themselves; their cover glass only where nothing else is named, since the same glass lies over other parts too. */
const redLamps = (all) => { const own = all.filter((m) => !/glass_lens/i.test(m.name)); return own.length ? own : all; };
function plateTexture(text, shape) {
  if (plateArt.has(text)) return plateArt.get(text); const tall = Math.round(1024 * shape);
  const c = document.createElement("canvas"), g = c.getContext("2d"); c.width = 1024; c.height = tall;
  g.fillStyle = "#15171b"; g.beginPath(); g.roundRect(0, 0, 1024, tall, 30); g.fill(); g.fillStyle = "#f3f1ea"; g.beginPath(); g.roundRect(9, 9, 1006, tall - 18, 24); g.fill();
  g.strokeStyle = "#1b1d22"; g.lineWidth = 5; g.beginPath(); g.roundRect(22, 22, 980, tall - 44, 16); g.stroke();
  let px = Math.min(tall * 0.71, 260); do { px -= 4; g.font = `700 ${px}px "Arial Narrow", Arial, sans-serif`; } while (g.measureText(text).width > 860); g.fillStyle = "#14161a"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 512, tall * 0.535);
  g.fillStyle = "#8b8d90"; for (const x of [44, 980]) { g.beginPath(); g.arc(x, tall / 2, 9, 0, 7); g.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; plateArt.set(text, t); return t;
}
function ownPlate(body, own) {
  const p = own?.plate; if (!p) return [];
  const [text, y, z, lean = 0, wide = 0.5, shape = 0.2305] = p, map = plateTexture(text, shape), face = new THREE.MeshStandardMaterial({ name: "Added_Plate", map, roughness: 0.45, emissive: "#fff4e0", emissiveMap: map, emissiveIntensity: 0 }), edge = new THREE.MeshStandardMaterial({ name: "Added_Plate_Edge", color: "#1a1c20", roughness: 0.6 });
  face.userData.on = 0.22; const mesh = new THREE.Mesh(new THREE.BoxGeometry(wide, wide * shape, 0.012), [edge, edge, edge, edge, face, edge]); mesh.position.set(0, y, z + 0.008); mesh.rotation.x = lean; mesh.castShadow = mesh.receiveShadow = true; body.add(mesh); return [face];
}

/** Builds the player's car. Returns a group whose userData.body slides/tilts and whose userData.wheels steer and spin. */
function buildPlayerCar(spec) { const work = carSteps(spec); let r; do r = work.next(); while (!r.done); return r.value; }
/** The same, a step at a time with the game going on in between; null when another car was chosen meanwhile. */
/** Work that stops for breath: done in one go, or a few thousandths of a second at a time between the pictures. */
const atOnce = (steps) => { let r; do r = steps.next(); while (!r.done); return r.value; };
async function calmly(steps, ms = 4) { let t = performance.now(); for (;;) { const r = steps.next(); if (r.done) return r.value; if (performance.now() - t > ms) { await breathe(); t = performance.now(); } } }
async function buildCalmly(spec, still) {
  const work = carSteps(spec);
  for (;;) { const r = work.next(); if (r.done) return r.value; await breathe(); while (still() && browsing()) await breathe(); if (!still()) return null; }
}
function* carSteps(spec) {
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

  yield;
  const { paint, brakeMats } = ownPaintwork(model, spec);
  if (!spec.own && !spec.model.startsWith("my:")) dressSurfaces(model);      // (never the cars you added yourself)
  const steeringWheel = rigSteeringWheel(model, spec.own ? OWN_CARS.get(spec.model)?.wheel : null);
  if (steeringWheel && !spec.own) steeringWheel.wheel = fitWheel(steeringWheel, spec.name);      // each car has a wheel of its own (your own cars keep theirs)
  const cluster = steeringWheel ? buildCluster(steeringWheel, model, body) : null;
  if (cluster && !spec.own) { yield; dressCabin(cluster, model, body, spec, dialsFor(spec), body.worldToLocal(steeringWheel.pivot.getWorldPosition(new THREE.Vector3())).x); }      // each built car has a dashboard of its own
  yield;
  const mirrors = rigMirrors(model, body, size, spec.own, spec.own ? OWN_CARS.get(spec.model)?.mirrors : null);
  yield;
  const wipers = rigWipers(model, spec.own ? OWN_CARS.get(spec.model)?.wipers || [] : undefined, spec.model); yield;
  if (!spec.own) for (const w of wipers) w.pivot.scale.multiplyScalar(1.14);      // (long enough for the whole view)
  const screen = makeScreen(model, model.userData.screen, wipers); model.userData.screen = null; yield;
  const openings = rigOpenings(model, spec.own ? OWN_CARS.get(spec.model)?.opens : undefined);
  hangMirrors(openings, mirrors);
  if (/Shelby Daytona/.test(spec.name)) model.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^Cloth (Linen Fine|Nylon)$/.test(m.name)) m.emissiveIntensity = 0.12; });      // its seat cloth shines by itself in the file: turned down, as its owner asked
  const lampParts = spec.own ? rigLamps(model, OWN_CARS.get(spec.model)?.lamps) : [];
  let eye = null;                                          // the driver's eyes, measured from the steering wheel, whichever side it is on
  if (spec.own && steeringWheel) { const p = steeringWheel.pivot.position; eye = new THREE.Vector3(-p.x, p.y + 0.25, -p.z + 0.5); }
  else if (steeringWheel) {                                // a wheel in the middle or on the right: sit behind it
    body.updateMatrixWorld(true);
    const p = body.worldToLocal(steeringWheel.pivot.getWorldPosition(new THREE.Vector3()));
    if (p.x > -0.15) {
      eye = new THREE.Vector3(p.x, p.y + 0.27, p.z + 0.4);      // near enough to the glass for a broad view of the road
      {                                                    // as tall as the glass above allows, to see the road over the nose
        const roof = new THREE.Raycaster(body.localToWorld(eye.clone()), new THREE.Vector3(0, 1, 0).transformDirection(body.matrixWorld), 0, 0.6).intersectObject(model, true)[0];
        eye.y = Math.max(eye.y, Math.min(p.y + 0.48, eye.y + (roof ? roof.distance : 0.6) - 0.035)); eye.z -= 0.03;
      }
    }
    else {                                                 // these cars have roofs of many heights: sit as tall as the headlining over this very seat allows, so the road shows over the dash
      eye = new THREE.Vector3(p.x * 0.9, p.y + 0.43, p.z + 0.36);
      const from = body.localToWorld(new THREE.Vector3(p.x * 0.9, p.y + 0.2, p.z + 0.46)), up = new THREE.Vector3(0, 1, 0).transformDirection(body.matrixWorld), roof = new THREE.Raycaster(from, up, 0, 0.6).intersectObject(model, true)[0];
      if (roof) eye.y = Math.max(p.y + 0.28, Math.min(eye.y, p.y + 0.2 + roof.distance - 0.05 - (TALL[spec.model]?.[2] || 0) * 0.6));      // where the screen was made taller, most of the new height is for looking out
      const less = p.y + 0.42 - eye.y; if (less < 0.1) eye.z -= less * 2.2;                  // under a low roof the driver sits nearer the screen and looks down over the dash
    }
  }
  if (!spec.own) insideMirror(model, body, eye, mirrors);
  if (["turnL", "turnR"].every((k) => lampParts.some((l) => l.kind === k))) for (const side of ["left", "right"]) { for (const b of blinkers[side]) b.lamp?.removeFromParent(); blinkers[side] = []; }
  // small lamps where the model has no lamp of its own to light
  yield;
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
      if (!OWN_CARS.get(spec.model)?.tail && !lampParts.some((l) => l.kind === "brake")) addLamp("brake", "#ff1408", -s.x * 0.86, s.y, -s.z + 0.015);
      const front = spot(sx * X, size.y * 0.5, 1);
      if (front && !lampParts.some((l) => l.kind === "head")) addLamp("head", "#fff6e2", -front.x * 0.84, front.y, -front.z - 0.015);
      if (!lampParts.some((l) => l.kind === "reverse")) addLamp("reverse", "#fff4e0", -s.x * 0.72, s.y, -s.z + 0.015);
    }
  } else for (const sx of [-1, 1]) addLamp("reverse", "#fff4e0", sx * size.x * 0.24, size.y * 0.42, size.z / 2 - 0.04);
  const headMats = [];
  if (!spec.own) model.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^(Plate|License)$/.test(m.name) && m.map && !headMats.includes(m)) { m.emissive.set("#fff4e0"); m.emissiveMap = m.map; m.emissiveIntensity = m.userData.on = 0.22; m.needsUpdate = true; headMats.push(m); } });      // the little lamp over the number plate
  model.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (/^(LED|Projector_Glass|Bulb)$/.test(m.name) && !headMats.includes(m)) { m.userData.on = m.emissiveIntensity; m.userData.head = true; headMats.push(m); } });
  // the light starts at this car's own headlamps
  const shine = spec.own ? lampParts.filter((l) => l.kind === "head").map((l) => l.m) : headMats.filter((m) => m.userData.head);
  const places = lampPlaces(body, size, shine), [pl, pr] = places;
  if (!pl !== !pr) places[pl ? 1 : 0] = otherSide(pl || pr);
  if (!pl && !pr) { const l = extra.filter((x) => x.kind === "head"); if (l.length) l.forEach((x, i) => { places[i] = x.l.position.clone(); }); else [-1, 1].forEach((s, i) => { places[i] = new THREE.Vector3(s * size.x * 0.34, size.y * 0.5, -size.z / 2 - 0.02); }); }
  yield;
  if (spec.own) for (const p of places.flatMap((p) => [p, ...(p?.more || [])])) {                  // lamps set deep behind a cover: the light shows at the cover, not inside the bodywork
    const s = p && lampSpot(model, -p.x, p.y, 1); yield;      // (at most 8 cm behind the cover)
    if (s) p.z = Math.max(p.z - 0.5, Math.min(p.z, -s.z + 0.08));
  }
  yield;
  const known = BULBS[spec.name];
  if (known) for (const [i, side] of [[0, -1], [1, 1]]) { const at = (x, y) => { const s = lampSpot(model, -side * x, y, 1); return s && Object.assign(new THREE.Vector3(side * x, y, -s.z + 0.05), { r: known.length > 4 ? 0.045 : known.length > 2 ? 0.065 : 0.08 }); }, p = at(known[0], known[1]); if (!p) continue; places[i] = p; p.more = []; for (let k = 2; k < known.length; k += 2) { yield; const q = at(known[k], known[k + 1]); if (q) p.more.push(q); } }
  yield;
  const lit = places.filter(Boolean), rays = makeRays(body, lit); yield;
  const { beam, tail } = makeBeams(size.z, !LOW_MEM && settings.quality === "ultra", lit.reduce((s, p) => s + p.y, 0) / lit.length, Math.min(...lit.map((p) => p.z)), lit.reduce((s, p) => s + Math.abs(p.x), 0) / lit.length);
  body.add(beam, beam.target, tail);
  yield;
  const tailGlow = makeTail(body, size, spec.own ? redLamps(lampParts.filter((l) => l.kind === "brake").map((l) => l.m)) : brakeMats, OWN_CARS.get(spec.model)?.tail, ["Wyvern", "Nimbus", "Nemesis"].includes(spec.name));
  if (spec.own) headMats.push(...ownPlate(body, OWN_CARS.get(spec.model)));
  g.userData = { tailGlow, mirrors, cluster, eye, wipers, screen, openings, lampParts, extra, wipe: 0, beam, tail, rays, places: lit, blinkers, headMats, body, wheels: model.userData.wheels, wheelR: model.userData.wheelR, steeringWheel, spec, paint, brakeMats,
                 length: size.z, width: size.x, height: size.y, lastSpeed: 0 };
  yield;
  paintCar(g, state.color);
  smallPartsApart(g);
  return g;
}

/** A one-piece copy of a model for when it is far away: the same shape, each part keeping its own colour, drawn in one go
    instead of ~90. Beyond 80 m the textures it lacks (badges, tread, dials) are smaller than a pixel. */
const farCarMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.4, metalness: 0.35 });
function* farCopy(model) {
  model.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(model.matrixWorld).invert(), rel = new THREE.Matrix4(), nm = new THREE.Matrix3(), c = new THREE.Color(), v = new THREE.Vector3(), parts = [];
  let verts = 0, corners = 0;
  model.traverse((o) => {
    if (!o.isMesh || Array.isArray(o.material) || o.isSkinnedMesh || o.userData.badge) return;
    if (!o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    parts.push(o); verts += o.geometry.attributes.position.count; corners += (o.geometry.index || o.geometry.attributes.position).count;
  });
  if (!parts.length) return null;
  const pos = new Float32Array(verts * 3), nor = new Int8Array(verts * 4), col = new Float32Array(verts * 3), idx = verts > 65535 ? new Uint32Array(corners) : new Uint16Array(corners);
  let at = 0, k = 0;
  for (const o of parts) {
    rel.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(rel);
    const m = o.material, p = o.geometry.attributes.position, q = o.geometry.attributes.normal, ix = o.geometry.index;
    c.copy(m.color || c.set(1, 1, 1));
    if (m.transparent && m.opacity < 0.8) c.multiplyScalar(0.12);              // glass reads as dark from far off
    if (m.emissive && m.emissiveIntensity > 0.5) c.add(m.emissive);
    for (let i = 0; i < p.count; i++) {
      if (i % 4096 === 4095) yield;
      const j = at + i;
      v.fromBufferAttribute(p, i).applyMatrix4(rel).toArray(pos, j * 3);
      v.fromBufferAttribute(q, i).applyNormalMatrix(nm); nor[j * 4] = v.x * 127; nor[j * 4 + 1] = v.y * 127; nor[j * 4 + 2] = v.z * 127;
      c.toArray(col, j * 3);
    }
    const n = (ix || p).count, turn = rel.determinant() < 0 ? 1 : 0;             // a mirrored part's triangles run the other way round
    for (let i = 0; i < n; i += 3, k += 3) { if (i && i % 12288 === 0) yield; for (let e = 0; e < 3; e++) { const from = turn ? 2 - e : e; idx[k + e] = at + (ix ? ix.getX(i + from) : i + from); } }
    at += p.count; yield;
  }
  const joined = new THREE.BufferGeometry();
  joined.setAttribute("position", new THREE.BufferAttribute(pos, 3)); joined.setAttribute("color", new THREE.BufferAttribute(col, 3));
  joined.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true)); joined.setIndex(new THREE.BufferAttribute(idx, 1));
  const mesh = new THREE.Mesh(PACKED && (yield* thinSteps(joined, 0.045)) || joined, farCarMat);        // details under 4.5 cm are smaller than a dot from 75 m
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
    const near = 80 * Math.max(0.6, composer.scale), far = ud.isFar ? d > near - 5 : d > near + 5;      // the fewer dots, the sooner a car's fine parts are smaller than one
    if (far === ud.isFar) continue;
    ud.isFar = far;
    ud.far.visible = far;
    for (const o of ud.detail) o.visible = !far;
  }
}

/** Parts under 10 cm (bolts, clips, badges) are left out of the blurred pictures in the wet road and the mirrors: they'd be less than a dot there. */
function smallPartsApart(g) {
  g.updateMatrixWorld(true); const s = new THREE.Vector3();
  g.traverse((o) => { if (!o.isMesh || !o.geometry.attributes.position) return; if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere(); if (o.geometry.boundingSphere.radius * o.getWorldScale(s).length() / 1.732 < 0.05) o.layers.set(1); });
}
/** A traffic vehicle: everyday cars, vans, trucks and a bus. What is the same on every car of a model (badges, lamps, the one-piece copy) is worked out once. */
const trafficKits = {};
const buildTrafficCar = (i) => atOnce(trafficCar(i));
function* trafficCar(i) {
  const name = TRAFFIC_MODELS[i % TRAFFIC_MODELS.length], kit = trafficKits[name] ||= {};
  const g = new THREE.Group(), model = modelInstance(trafficTemplates[name]); roadLamps(model); yield;
  let wipers = []; try { wipers = rigWipers(model, undefined, name); } catch (e) { console.warn("Wipers of", name, e.message); } model.userData.screen = null; yield;      // they work in the rain like our own
  const all = []; model.traverse((o) => all.push(o));
  if (kit.badges) for (const [n, geo, mat] of kit.badges) { const m = new THREE.Mesh(geo, mat); m.userData.badge = true; all[n].add(m); }
  else { yield* badgeSteps(model, carName(name)); const found = []; all.forEach((o, n) => { for (const c of o.children) if (c.userData.badge && !all.includes(c)) found.push([n, c.geometry, c.material]); }); kit.badges = found; }
  yield; let newPaint = null;
  if (i > 3) {                                            // the second and third of each model come in another colour
    const { paint } = ownPaintwork(model, {}); if (paint) { const was = paint.color.clone(); paint.color.set(TRAFFIC_PAINT[(i - 4) % TRAFFIC_PAINT.length]); newPaint = [was, paint.color]; }
  }
  const size = kit.size ||= new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  g.add(model, blobShadow(size.z, size.x)); const throwRoom = carGlow(g, size, kit.places ||= yield* roadPlaceSteps(g, model, size)); yield;
  g.userData = { throwRoom, wipers, wipe: i * 1.7, length: size.z, width: size.x, wheels: model.userData.wheels, wheelR: model.userData.wheelR };
  let far;
  if (kit.far && (newPaint || kit.plain)) far = farLike(kit.far, newPaint ? [kit.paint || newPaint[0], newPaint[1]] : null);
  else { far = yield* farCopy(model); kit.far = far; kit.plain = !newPaint; kit.paint = newPaint && newPaint[1].clone(); }
  yield; smallPartsApart(model);
  if (far) { g.userData.detail = [...model.children]; g.userData.far = far; g.userData.isFar = false; model.add(far); }
  return g;
}
/** The one-piece copy again, in another colour. */
function farLike(mesh, paint) {
  const m = mesh.clone(); m.visible = false; if (!paint) return m;
  const g = new THREE.BufferGeometry(), from = mesh.geometry, col = from.attributes.color.array.slice(), a = paint[0].toArray().map(Math.fround), b = paint[1].toArray();
  for (const k of ["position", "normal"]) g.setAttribute(k, from.attributes[k]); g.setIndex(from.index); g.boundingSphere = from.boundingSphere;
  for (let i = 0; i < col.length; i += 3) if (col[i] === a[0] && col[i + 1] === a[1] && col[i + 2] === a[2]) { col[i] = b[0]; col[i + 1] = b[1]; col[i + 2] = b[2]; }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3)); m.geometry = g; return m;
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
  const row = Math.round(H * (0.5 - 0.012)), sum = [0, 0, 0];      // just above the horizon
  for (let x = 0; x < W; x++) for (let c = 0; c < 3; c++) sum[c] += f(data[(row * W + x) * ch + c]);
  skyFacts(by, H, sum.map((v) => v / W));
}
/** The sun's direction and the horizon's colour, from the row the sun stands in and the average colour just above the horizon. */
function skyFacts(by, H, mean) {
  const want = Math.atan2(-1, 0.35) / (Math.PI * 2) + 0.5, W = 1, sum = mean;
  const lat = Math.max(0.14, (0.5 - (by + 0.5) / H) * Math.PI), phi = (want - 0.5) * Math.PI * 2;   // keep shadows a sensible length
  SUN_DIR.set(Math.cos(phi) * Math.cos(lat), Math.sin(lat), Math.sin(phi) * Math.cos(lat)).normalize();
  // Fog is mixed in after the film curve and sRGB step, so apply both here to make distant hills melt into the real horizon.
  const film = (v) => { v *= EXPOSURE; v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); return Math.min(1, Math.max(0, v)); };
  const srgb = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
  FOG.setRGB(srgb(film(sum[0] / W)), srgb(film(sum[1] / W)), srgb(film(sum[2] / W)));
  FOG_RAW.setRGB(sum[0] / W, sum[1] / W, sum[2] / W);
}

/** Glass and other clear things seen from both sides are drawn twice: the far side, then the near one. Three.js looks their program up afresh for each of the two,
    in every picture; here both use one program and only which side is drawn changes. The picture is the same. */
Object.defineProperty(THREE.Material.prototype, "forceSinglePass", { configurable: true, get() { return this._once || 0; }, set(v) { this._once = v; } });      // (0 is not false: three.js leaves the two goes to us)
function bothSides(r) {
  const draw = r.renderBufferDirect, state = r.state, set = state.setMaterial; let far = false;
  state.setMaterial = (m, cw) => {
    if (!far || m.side !== THREE.DoubleSide) return set(m, cw);
    m.side = THREE.FrontSide; set(m, cw); m.side = THREE.DoubleSide; state.setCullFace(far === 1 ? THREE.CullFaceFront : THREE.CullFaceBack);
  };
  r.renderBufferDirect = function (cam, s, geo, mat, obj, group) {
    if (!mat.transparent || mat.side !== THREE.DoubleSide || mat._once) return draw(cam, s, geo, mat, obj, group);
    far = 1; draw(cam, s, geo, mat, obj, group); far = 2; draw(cam, s, geo, mat, obj, group); far = false;
  };
}
/** The graphics chip needs up to seconds for a new program. Nothing stops for it any more: until it is ready, a thing keeps its program of before,
    or (when it has none yet) joins the picture a moment later. */
function patient(r) {
  const draw = r.renderBufferDirect, list = r.info.programs, push = list.push, good = new WeakMap(), LATER = { later: true }, REST = 1500; let may = false, fresh = 0, at = -1, lastNew = 0;
  // The lamps' and the sun's numbers are the same for everything in one picture: each program is told them once, not again each time it is taken up.
  const LAMPS = new Set("ambientLightColor lightProbe directionalLights directionalLightShadows directionalShadowMatrix spotLights spotLightShadows spotLightMatrix pointLights pointLightShadows pointShadowMatrix hemisphereLights".split(" "));
  let told = false; const tellOnce = (u) => {
    if (told) return u; told = true;
    u.constructor.upload = (gl, seq, values, textures) => {
      const now = r.info.render.frame;
      for (let i = 0, n = seq.length; i < n; i++) {
        const u = seq[i], v = values[u.id]; if (v.needsUpdate === false) continue;
        if (u.lamp ??= LAMPS.has(u.id)) { if (u.toldAt === now && u.toldBy === v.value) continue; u.toldAt = now; u.toldBy = v.value; }
        u.setValue(gl, v.value, textures);
      }
    };
    return u;
  };
  list.push = function (...all) {
    for (const p of all) {
      const ask = p.getUniforms, done = p.isReady; let used = false, since = 0;
      p.isReady = () => { const yes = done.call(p); if (yes && !since) since = performance.now(); return yes; };
      // The browser calls a program ready while the maker of the graphics chip's own software is still working on it, and the first thing drawn with it would wait for that, and the whole picture with it: so during the drive it rests a moment first, and they are taken up one by one. (Not in the Garage or for a photograph, and not one that has been there for a while.)
      const early = () => { if (fresh >= 2 || !p.isReady()) return true; const now = performance.now(); return now - since < 4000 && !menu.showroom() && !state.photo && (fresh >= 1 || now - lastNew < 200 || now - since < REST); };
      p.getUniforms = () => { if (!used) { if (may && early()) throw LATER; used = true; fresh++; lastNew = performance.now(); } return told ? ask.call(p) : tellOnce(ask.call(p)); };
    }
    return push.apply(this, all);
  };
  r.renderBufferDirect = function (cam, s, geo, mat, obj, group) {
    if (obj.isInstancedMesh && !obj.count) return;      // none of it to be seen
    if (r.info.render.frame !== at) { at = r.info.render.frame; fresh = 0; }
    may = state.running && (s === scene || !s || mat.patient === true);
    if (!may) return draw(cam, s, geo, mat, obj, group);
    const kind = (obj.isInstancedMesh ? 1 : 0) | (obj.instanceColor ? 2 : 0) | (obj.isSkinnedMesh ? 4 : 0) | (obj.receiveShadow ? 8 : 0) | (geo.attributes.color ? 16 : 0) | (geo.attributes.tangent ? 32 : 0) | (geo.attributes.uv1 ? 64 : 0) | (obj.isPoints ? 128 : 0), mine = r.properties.get(mat); let own = good.get(mat);
    try {
      draw(cam, s, geo, mat, obj, group);
      if (!own) good.set(mat, own = []); own[kind] = mine.currentProgram;
    } catch (e) {
      if (e !== LATER) throw e;
      const next = mine.currentProgram, old = own?.[kind]; if (!old || old === next || !old.program) return;
      mine.currentProgram = old; mine.uniformsList = null;
      try { draw(cam, s, geo, mat, obj, group); } catch (e2) { if (e2 !== LATER) throw e2; }
      mine.currentProgram = next; mine.uniformsList = null;
    } finally { may = false; }
  };
}
function initScene() {
  // Ask for the fast graphics chip first; some laptops with two chips refuse that, so fall back to the browser's own choice.
  try { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "high-performance" }); }
  catch { renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: "default" }); }
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  // Solid things are drawn in two lots, the nearer first (and by program and material within a lot, for each change of those costs time): what stands behind them is then never worked out only to be painted over.
  {
    const c = new THREE.Vector3(), eye = new THREE.Vector3(), step = (o) => {
      if (o.nearAt === renderer.info.render.frame) return o.nearStep; o.nearAt = renderer.info.render.frame;
      if (o.frustumCulled === false && !o.isInstancedMesh) return o.nearStep = 0;
      let s = o.isInstancedMesh ? o.boundingSphere : o.geometry.boundingSphere; if (!s) { if (o.isInstancedMesh) return o.nearStep = 0; o.geometry.computeBoundingSphere(); s = o.geometry.boundingSphere; }
      const m = o.matrixWorld.elements; return o.nearStep = Math.max(0, c.copy(s.center).applyMatrix4(o.matrixWorld).distanceTo(eye.setFromMatrixPosition(camera.matrixWorld)) - s.radius * Math.hypot(m[0], m[1], m[2])) < 25 ? 0 : 1;
    }, by = (m) => { const p = renderer.properties.get(m).currentProgram; return p ? p.id : 0; };
    renderer.setOpaqueSort((a, b) => a.groupOrder - b.groupOrder || a.renderOrder - b.renderOrder || step(a.object) - step(b.object) || a.material !== b.material && by(a.material) - by(b.material) || a.material.id - b.material.id || a.z - b.z || a.id - b.id);
  }
  renderer.setSize(viewW(), viewH());
  renderer.debug.checkShaderErrors = location.hash === "#debug";      // asking whether each program is fine would stop everything until it is
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;               // film-like response to bright skies and dark shade
  renderer.toneMappingExposure = EXPOSURE;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  patient(renderer); bothSides(renderer); renderer.initRenderTarget(farTarget);
  {                                                                 // only while the shadows are drawn, lighter shapes stand in for the scenery and the traffic
    const map = renderer.shadowMap, draw = map.raw = map.render;
    map.render = function (lights, s, cam) {
      if (s !== scene || !map.autoUpdate && !map.needsUpdate) return draw.call(map, lights, s, cam);
      const near = traffic.filter((t) => t.mesh.visible && !t.wrecked && t.mesh.userData.far && !t.mesh.userData.isFar);
      for (const t of near) { const u = t.mesh.userData; u.far.visible = true; u.kept = u.detail.map((o) => o.visible); for (const o of u.detail) o.visible = false; }
      crowd?.shadows(true);
      draw.call(map, lights, s, cam);
      crowd?.shadows(false);
      if (inspect.on || perf.scale < 1) farShade?.away(); else if (PACKED && !LOW_MEM) (farShade ||= new FarShade()).update((l, w, c) => { map.needsUpdate = true; draw.call(map, l, w, c); map.needsUpdate = false; }, cam, sun, SUN_DIR, car.position, state.yaw, farThings);
      for (const t of near) { const u = t.mesh.userData; u.far.visible = false; u.detail.forEach((o, i) => { o.visible = u.kept[i]; }); }
    };
  }
  stage.prepend(renderer.domElement);
  // The full-detail models need several GB of graphics memory. If the graphics chip runs out, say so instead of a black screen.
  // If the graphics chip runs out of memory, start again one step lighter instead of stopping:
  // full detail -> laptop version -> low graphics memory mode. Only if even that fails, say so.
  renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    state.paused = true;
    sessionStorage.setItem("rfr-crashed", "1");
    if (wantPlay) sessionStorage.setItem("rfr-goon", "1");                 // the page opens anew and carries on by itself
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
  THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace("gl_FragColor.rgb = mix(", "fogFactor = min( fogFactor, 0.55 ); gl_FragColor.rgb = mix(");      // even in thick fog a tree, a wall or a hill keeps its own shape and colour: never a white patch
  scene.fog = new THREE.FogExp2(FOG, 0.0016);
  camera = new THREE.PerspectiveCamera(54, viewW() / viewH(), 0.1, 2500); camera.layers.enable(1);

  // The photographed sunset (Poly Haven, CC0) is both the visible sky and the light that reflects off every surface.
  skyTex.mapping = THREE.EquirectangularReflectionMapping;
  scene.add(skyDome = makeSkyDome(skyTex));
  scene.environment = lightMap(skyTex);
  scene.environmentIntensity = 0.8;

  // The low sun casts real shadows in a 140 m square that follows the car.
  sun = new THREE.DirectionalLight("#ffc89a", 3.2);
  sun.castShadow = true;
  const sh = FULL_DETAIL && !TOUCH ? 4096 : (LOW_MEM || TOUCH) ? 1024 : 2048;
  sun.shadow.mapSize.set(sh, sh);
  Object.assign(sun.shadow.camera, { left: -45, right: 45, top: 45, bottom: -45, near: 1, far: 400 });   // a tighter square: crisper shadows
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  hemi = new THREE.HemisphereLight("#9fb0d8", "#3a3026", 0.35);
  scene.add(hemi);

  initLens();
  const resizeView = () => {
    updateRotation();
    applyQuality();
    camera.aspect = viewW() / viewH();
    camera.updateProjectionMatrix();
  };
  addEventListener("resize", resizeView, { passive: true });
  addEventListener("orientationchange", resizeView, { passive: true });
  // iOS Safari and some Android browsers report viewport changes separately.
  window.visualViewport?.addEventListener("resize", resizeView, { passive: true });
}

/** The sky, drawn straight from its picture and last of all, so only where nothing stands in front of it. (Handing the picture to
    scene.background would have it copied into a second one of 200 MB first.) */
/** The light a sky picture gives. All of them are one size: another size would have every program made again when the hour changes. */
function lightMap(tex) {
  const pm = new THREE.PMREMGenerator(renderer), size = pm._setSize.bind(pm); pm._setSize = () => size(LOW_MEM ? 256 : 512);
  const env = pm.fromEquirectangular(tex).texture; pm.dispose(); return env;
}
let skyDome = null;
function makeSkyDome(tex) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({
    uniforms: { ...heavenU(), tSky: { value: tex }, tNext: { value: tex }, uMix: { value: 0 }, uAmount: { value: 1 }, uTurn: { value: new THREE.Vector2() }, uCalm: { value: 0 }, uVeil: { value: 0 }, uGrey: { value: new THREE.Color() } }, depthWrite: false, fog: false,
    vertexShader: `varying vec3 vDir; void main() { vec3 v = vec3((position.x + projectionMatrix[2][0]) / projectionMatrix[0][0], (position.y + projectionMatrix[2][1]) / projectionMatrix[1][1], -1.0);
      vDir = v * mat3(viewMatrix); gl_Position = vec4(position.xy, 1.0, 1.0); }`,
    fragmentShader: `${HEAVEN_HEAD} uniform sampler2D tSky, tNext; uniform float uAmount, uVeil, uMix, uCalm; uniform vec2 uTurn; uniform vec3 uGrey; varying vec3 vDir; void main() { vec3 d = normalize(vDir);
      vec2 at = vec2(fract((atan(d.z, d.x) - uTurn.x) * 0.15915494 + 0.5), asin(clamp(d.y, -1.0, 1.0)) * 0.31830989 + 0.5); gl_FragColor = vec4(textureLod(tSky, at, 0.0).rgb, 1.0);
      if (uCalm > 0.0) { vec2 e_ = 1.0 / vec2(textureSize(tSky, 0)); vec4 m_ = vec4(textureLod(tSky, at + vec2(e_.x, e_.y), 0.0).r, textureLod(tSky, at + vec2(-e_.x, e_.y), 0.0).r, textureLod(tSky, at + vec2(e_.x, -e_.y), 0.0).r, textureLod(tSky, at - e_, 0.0).r); if (max(max(m_.x, m_.y), max(m_.z, max(m_.w, gl_FragColor.r))) > 40.0) gl_FragColor.rgb = textureLod(tSky, at + vec2(0.0105, 0.0), 0.0).rgb; }      // over a lake the sun stands elsewhere: the one painted in the sky is left out
      if (uMix > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, textureLod(tNext, vec2(fract(at.x + (uTurn.x - uTurn.y) * 0.15915494), at.y), 0.0).rgb, uMix);      // one hour passing into the next
      if (uVeil > 0.001) gl_FragColor.rgb = mix(gl_FragColor.rgb, uGrey * (1.0 - 0.35 * smoothstep(0.0, 0.7, d.y)), smoothstep(0.0, 0.85, uVeil));      // a closed sky: no sun, no blue, no evening glow
      gl_FragColor.rgb *= uAmount; gl_FragColor.rgb /= 1.0 + uCalm * gl_FragColor.rgb;      // over a lake the sky round the sun is held back, so that its disc is seen
      float clear_ = 1.0 - smoothstep(0.0, 0.7, uVeil);${HEAVEN}
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
  m.frustumCulled = false; m.renderOrder = 1000; m.userData.last = true;
  return m;
}

/** The picture as a camera would take it: bright lamps and the sun glow, edges darken, a faint grain, and
    a touch of colour fringing towards the corners. The scene is drawn in full light range first, so the glow
    comes from what is really bright, then the film curve is applied last. */
function initLens() {
  composer = new Picture(renderer, 4); between = new Between(); between.thin = () => { const c = Math.floor(-state.z / CHUNK), all = []; for (let i = c - 1; i <= c + 2; i++) { const g = chunks.get(i); if (g) for (const o of g.userData.thins ||= g.children.filter((o) => o.userData.thin)) if (o.visible && o.count) all.push(o); } return all; }; goes = new InGoes(renderer, scene);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(air = new AirPass(camera, sun));
  {      // the glow round bright things is soft all through: worked out on a quarter as many dots with half the reach it is just the same
    const glow = new UnrealBloomPass(new THREE.Vector2(viewW() / 2, viewH() / 2), 0.32, 0.55, 3.2), size = glow.setSize;
    glow.separableBlurMaterials.forEach((m, i) => { m.dispose(); glow.separableBlurMaterials[i] = glow.getSeperableBlurMaterial([2, 3, 4, 5, 6][i]); });
    glow.setSize = function (w, h) { size.call(this, w / 2, h / 2); }; composer.addPass(glow);
  }
  lensPass = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uOn: { value: 1 }, uGrain: { value: 0.03 }, uSharp: { value: 0.17 }, uEV: { value: 1 }, uCon: { value: 1 }, uSat: { value: 1 }, uMono: { value: 0 }, uVig: { value: 0.42 }, uGrainX: { value: 0 }, uSharpX: { value: 0 }, uHi: { value: new THREE.Vector3(1, 1, 1) }, uLo: { value: new THREE.Vector3(1, 1, 1) }, uTime: { value: 0 }, uBlur: { value: 0 }, uShade: { value: new THREE.Color(1, 1, 1) }, uLit: { value: new THREE.Color(1, 1, 1) }, uTone: { value: new THREE.Vector2(1.06, 1) }, uPx: { value: new THREE.Vector2(1 / (viewW() * renderer.getPixelRatio()), 1 / (viewH() * renderer.getPixelRatio())) } },
    vertexShader: `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `
      #include <tonemapping_pars_fragment>
      uniform sampler2D tDiffuse; uniform float uTime, uOn, uGrain, uSharp, uEV, uCon, uSat, uMono, uVig, uGrainX, uSharpX; uniform vec3 uHi, uLo; uniform float uBlur; uniform vec2 uPx, uTone; uniform vec3 uShade, uLit; varying vec2 vUv;
      float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233)) + uTime * 0.0) * 43758.5453); }
      void main() {
        vec2 d = vUv - 0.5; float r2 = dot(d, d);
        vec3 c = texture2D(tDiffuse, vUv).rgb;
        if (uOn > 0.5) {
        // Contrast-adaptive sharpening: restore crisp edges lost to anti-aliasing, more where detail is soft, less on hard edges
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, uPx.y)).rgb, so = texture2D(tDiffuse, vUv - vec2(0.0, uPx.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(uPx.x, 0.0)).rgb, w = texture2D(tDiffuse, vUv - vec2(uPx.x, 0.0)).rgb;
        // by brightness only: done colour by colour it left pink edges on dark trees in front of snow
        const vec3 LW = vec3(0.2126, 0.7152, 0.0722);
        float l0 = dot(c, LW), l1 = dot(n, LW), l2 = dot(so, LW), l3 = dot(e, LW), l4 = dot(w, LW);
        float mn = min(l0, min(min(l1, l2), min(l3, l4))), mx = max(l0, max(max(l1, l2), max(l3, l4)));
        float wt = -clamp(uSharp + uSharpX, 0.0, 0.19) * sqrt(clamp(min(mn, 2.0 - mx) / max(mx, 1e-4), 0.0, 1.0));
        c *= clamp((l0 + (l1 + l2 + l3 + l4) * wt) / (1.0 + 4.0 * wt) / max(l0, 1e-4), 0.4, 2.0);
        if (uBlur > 0.001) {                                                 // speed: the edges streak towards the centre
          vec3 acc = c;
          for (int i = 1; i <= 6; i++) acc += texture2D(tDiffuse, vUv - d * uBlur * float(i) / 6.0 * 0.05).rgb;
          c = mix(c, acc / 7.0, smoothstep(0.01, 0.12, r2));
        }
        float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));                      // the colours of the hour: one tint in the shade, another in the light
        c = max(mix(vec3(lum), c, uTone.x), 0.0) * mix(uShade, uLit, smoothstep(0.02, 1.3, lum));
        c = pow(c / 0.35, vec3(uTone.y)) * 0.35;
        c *= uEV; { float l_ = dot(c, vec3(0.2126, 0.7152, 0.0722)); c = max(mix(vec3(l_), c, uSat * (1.0 - uMono)), 0.0) * mix(uLo, uHi, smoothstep(0.03, 0.9, l_)); if (uCon != 1.0) c = pow(c / 0.35, vec3(uCon)) * 0.35; }      // photo mode: exposure, colour, filter, contrast
        c *= 1.0 - uVig * smoothstep(0.06, 0.55, r2);                        // vignette
        float g = fract(sin(dot(gl_FragCoord.xy + fract(uTime) * 517.0, vec2(12.9898, 78.233))) * 43758.5453);
        c *= 1.0 + (g - 0.5) * (uGrain + uGrainX);                                       // film grain
        }
        gl_FragColor = sRGBTransferOETF(vec4(ACESFilmicToneMapping(c), 1.0));
      }`,
  });
  composer.addPass(lensPass);
  lensPass.material.toneMapped = false;                                  // it does the film curve itself, for the picture may go to a smaller one first
  setLens(settings.effects !== false);
}
let air = null, glowFlies = null, lakeFlies = null, cabin = null;
/** The light in the car stays in the car: it is put there anew for every picture, or it would hang on the road behind. */
function lightInCar() { const u = car?.userData; if (cabin?.intensity > 0.002 && u?.body) { cabin.position.copy(u.eye || cabinAt.set(-0.36, u.height * 0.83, u.length * 0.06)); cabin.position.x = 0; cabin.position.y += 0.1; cabin.position.z -= 0.12; u.body.updateWorldMatrix(true, false); u.body.localToWorld(cabin.position); } }
/** The air for this picture: which parts of it the graphics setting allows, and how thick the haze is here and now. */
function updateAir(dt) {
  const q = settings.quality, rich = q === "ultra" || q === "high" && !LOW_MEM || inspect.on, night = lamps.head && TIMES[hourNow()]?.lights, sea = Math.max(P(state.z, "seaR"), P(state.z, "seaL"), way?.valley ? 0.7 : 0), mild = 1 - Math.max(P(state.z, "snow"), P(state.z, "sandy"));
  if (air) {
    air.enabled = fxOn && settings.air !== false && q !== "verylow" && q !== "low"; const inTube = tunnelAt(camera.position.z, 4);
    air.parts(inspect.on || rich, !inspect.on && !(LOW_MEM && q === "medium"));      // a device that struggles loses the finest shade first
    const u = air.u, m = air.mix.uniforms, t = nowT;
    u.uFew.value = (perf.scale < 1 || perf.tight) && !inspect.on && !state.photo ? 1 : 0; u.uAO.value = 0.7; u.uSun.value.copy(SUN_DIR); u.uBeam.value = (t.beam ?? 1) * (0.3 + 0.16 * Math.min(3, wx.fog)) * wx.sun;
    m.uHaze.value = inTube || inspect.on ? 0 : (t.haze ?? 1) * 0.0011 * mistAt(state.z) * (0.7 + 0.3 * wx.fog) * (1 - 0.6 * P(state.z, "sandy"));
    m.uFar.value = 180 + 140 * wx.fog * wx.fog; m.uMost.value = Math.min(0.32, 0.02 + 0.06 * wx.fog + 0.035 * wx.fog * wx.fog);      // clear weather leaves the mountains clear
    m.uBase.value = roadY(camera.position.z) - 3; m.uHazeCol.value.copy(scene.fog.color); m.uGlow.value = 0.05 * (t.beam ?? 1) * wx.sun;
  }
  waterU.uT.value = (waterU.uT.value + dt) % 3600; waterU.uGale.value = wx.wind; waterU.uDay.value = Math.min(1, scene.environmentIntensity * 1.1) * (0.35 + 0.65 * wx.sun);
  waterU.uGlowSea.value += ((TIMES[hourNow()]?.lights ? sea : 0) - waterU.uGlowSea.value) * Math.min(1, dt * 2 + 0.02);      // the sea glows at night where it breaks
  roomU.uOut.value.copy(FOG_RAW).multiplyScalar(0.9);
  if (lakeFlies) {      // and many more over a lake's shore and its wooden drive
    const u = lakeFlies.material.uniforms, on = lakeSky.near > 0 && TIMES[hourNow()]?.lights && !inspect.on ? lakeSky.near * Math.max(0, 1 - wx.rain * 2) : 0, c = camera.position;
    u.uOn.value += (on - u.uOn.value) * Math.min(1, dt * 1.5); if ((lakeFlies.visible = u.uOn.value > 0.02)) { u.uC.value.set(c.x, 0, c.z); u.uRoad.value.set(c.x + 1e4, 0, state.y - 0.6, 0); u.uH.value = renderer.domElement.height; }
  }
  if (glowFlies) {
    const u = glowFlies.material.uniforms, on = TIMES[hourNow()]?.lights && !inspect.on ? mild * Math.max(0, 1 - wx.rain * 2) * (wx.wind < 2 ? 1 : 0.2) : 0;
    u.uOn.value += (on - u.uOn.value) * Math.min(1, dt * 1.5); glowFlies.visible = u.uOn.value > 0.02;
    if (glowFlies.visible) { const c = camera.position; u.uC.value.set(c.x, 0, c.z); u.uRoad.value.set(roadX(c.z), (roadX(c.z + 30) - roadX(c.z - 30)) / 60, roadY(c.z), (roadY(c.z + 30) - roadY(c.z - 30)) / 60); u.uH.value = renderer.domElement.height; }
  }
  if (cabin && car) {                                       // the light in the car: in the dark when you sit in it or a door is open
    const u = car.userData, open = (u.openings || []).some((p) => p.kind === "door" && p.a > 0.05), dark = TIMES[hourNow()]?.lights || tunnelAt(state.z, 0), want = settings.cabin === "off" || state.wrecked ? 0 : settings.cabin === "on" || dark ? (open ? 1.2 : 1) : 0.12;      // (by day only as much as the bright road throws up into the car)
    cabin.intensity += (want * (state.cam === "cockpit" ? 3.2 : 4) - cabin.intensity) * Math.min(1, dt * 4 + 0.02);
    lightInCar();
  }
}
const cabinAt = new THREE.Vector3();
function setLens(on) {
  fxOn = on;
  if (scene?.fog) scene.fog.color.copy(FOG_RAW);
  if (lensPass) lensPass.uniforms.uOn.value = on ? 1 : 0;
  for (const p of composer?.passes || []) if (p instanceof UnrealBloomPass) p.enabled = on;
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
  mats.waters = waterLook({ uTime: lands.u.uTime, uWaterTone: wetRoad.tone }, { uRefl: wetRoad.u.uRefl, uReflM: wetRoad.u.uReflM, uReflOn: wetRoad.u.uReflOn, uReflY: (wetRoad.level = { value: 0 }) }); mats.fallRock = new THREE.MeshStandardMaterial({ map: T.aerial_rocks_02_diff, normalMap: T.aerial_rocks_02_nor, normalScale: new THREE.Vector2(1.6, 1.6), vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }); wetRoad.u.uMarks.value = roadMarks(); wetRoad.u.uBed.value = T.aerial_rocks_02_diff; wetRoad.u.tSand.value = T.coast_sand_01_diff; initSigns();
  mats.road.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, wetRoad.u);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vRoad;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvRoad = (modelMatrix * vec4(position, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform sampler2D uRefl, uMarks; uniform mat4 uReflM; uniform float uReflOn, uWater, uRain, uNow, uSnowy; uniform vec2 uTun, uSand, uWhite; uniform sampler2D tSand; varying vec3 vRoad;
        uniform float uPave; float track(float z) { return smoothstep(-130.0, 130.0, uSand.x - z) * smoothstep(-130.0, 130.0, z - uSand.y) * (1.0 - uPave * smoothstep(-0.25, 0.25, sin((uSand.x - z) * 0.0083776 + 0.6))); }      // how much of the road is sand here: in Rajasthan it is a proper road again every few hundred metres
        uniform float uPom;
        // (a plain texture2D inside an "if" is carried out for every dot all the same; told how fast the spot moves from dot to dot, it is only made where it is wanted)
        vec4 tg(sampler2D t, vec2 p, vec2 dx, vec2 dy, float k, float o) { return textureGrad(t, p * k + o, dx * k, dy * k); }
        float lumps(vec2 p, vec2 dx, vec2 dy) { return tg(uMarks, p, dx, dy, 1.0 / 9.0, 0.0).r * 0.55 + tg(uMarks, p.yx, dx.yx, dy.yx, 1.0 / 3.7, 0.3).b * 0.3 + tg(uMarks, p, dx, dy, 1.0 / 1.7, 0.0).r * 0.15; }      // the ups and downs of loose ground
        float swell(vec2 p) { return 0.034 * sin(p.y * 0.21 + p.x * 0.27) + 0.02 * sin(p.y * 0.37 - p.x * 0.6 + 1.3) + 0.008 * sin(p.y * 0.83 + p.x * 0.9); }      // the long waves the car rides over (bumpAt)
        vec2 rings(vec2 p, float s) {                                             // rings spreading where drops hit the water
          vec2 c = floor(p), f = fract(p) - 0.5; float h = fract(sin(dot(c, vec2(127.1, 311.7)) + s) * 43758.5), t = fract(uNow * (1.1 + h * 0.7) + h * 9.0);
          vec2 q = f - (vec2(h, fract(h * 57.3)) - 0.5) * 0.5; float l = length(q), w = l - t * 0.42;
          return q / max(l, 0.01) * sin(clamp(w * 48.0, -6.283, 6.283)) * smoothstep(0.12, 0.0, abs(w)) * (1.0 - t) * smoothstep(0.5, 0.36, max(abs(f.x), abs(f.y))); }
        float rh(float n) { return fract(sin(n * 91.345) * 47453.21); }
        uniform vec2 uFord; uniform float uReach; uniform sampler2D uBed; float stretch(float f) { return 1.0 - smoothstep(uReach - 10.0, uReach, abs(f)); }
        vec2 dice2(vec2 c) { vec3 q = fract(mod(c, 512.0).xyx * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }      // (no sine: far along the road it runs out of digits)
        float vn(vec2 p) { vec2 c = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); vec4 h = vec4(dice2(c).x, dice2(c + vec2(1, 0)).x, dice2(c + vec2(0, 1)).x, dice2(c + 1.0).x); return mix(mix(h.x, h.y, f.x), mix(h.z, h.w, f.x), f.y); }
        float clods(vec2 p) { return vn(p * 0.31) * 0.4 + vn(p.yx * 0.93 + 7.0) * 0.32 + vn(p * 2.7 + 3.0) * 0.28; }
        vec3 pebbles(vec2 p, float many) {                                        // loose stones lying in earth: how high the stone is here, its own number, and 1 on it
          p += 0.22 * vec2(vn(p * 2.3) - 0.5, vn(p.yx * 2.3 + 9.0) - 0.5); vec2 c = floor(p), f = fract(p); vec3 best = vec3(0.0);
          // no stone is broader than half a square, nor lies nearer than a tenth to its edge: only the squares one can reach from are looked at
          int i0 = f.x < 0.4 ? -1 : 0, i1 = f.x > 0.6 ? 1 : 0, j0 = f.y < 0.4 ? -1 : 0, j1 = f.y > 0.6 ? 1 : 0;
          for (int j = j0; j <= j1; j++) for (int i = i0; i <= i1; i++) {
            vec2 g = vec2(float(i), float(j)), o = dice2(c + g); float id = fract(o.x * 7.13 + o.y * 3.7); if (id > many) continue;
            vec2 d = g + 0.1 + o * 0.8 - f; float R = 0.2 + 0.3 * fract(id * 17.3); if (dot(d, d) >= R * R) continue; float an = o.x * 6.28, cs = cos(an), sn_ = sin(an); d = vec2(d.x * cs - d.y * sn_, (d.x * sn_ + d.y * cs) * (1.0 + 0.7 * o.y)); float k = 1.0 - length(d) / R; if (k > 0.0 && k * R > best.x) best = vec3(k * R, fract(id * 5.7), smoothstep(0.0, 0.2, k)); }
          return best; }
        float domed(float x) { x = min(1.0, x * 2.6); return x * (2.0 - x); }      // rounded like a river stone, not a cone`)
      .replace("#include <map_pars_fragment>", `#include <map_pars_fragment>
        // how high the road stands at a spot, 0 to 1: the grain and the cracks of the tarmac, or the lumps of sand and snow
        // (crackd: how cracked the tarmac is about here; it changes over metres, so it is asked once for the whole way down)
        float roadHigh(vec2 q, float loose, float crackd) { float a = 0.0; if (loose < 0.99) { a = smoothstep(0.03, 0.3, dot(textureLod(map, q / 5.0, 0.6).rgb, vec3(0.333))) * 0.75 + 0.25; if (crackd > 0.0) a *= 1.0 - 0.95 * smoothstep(0.15, 0.7, textureLod(uMarks, q / 11.0, 0.0).g) * crackd; } if (loose <= 0.01) return a; return mix(a, textureLod(uMarks, q / 9.0, 0.0).r * 0.5 + textureLod(uMarks, q.yx / 3.7 + 0.3, 0.0).b * 0.5, loose); }`)
      .replace("#include <map_fragment>", `
        // parallax occlusion: the line of sight is followed down into the surface until it meets it, so stones stand up and hide what lies behind them, and cracks have depth
        vec2 flat_ = vMapUv, pUv_ = vMapUv, slide_ = vec2(0.0); float pom_ = uPom * smoothstep(0.35, 0.95, cameraPosition.y - vRoad.y) * (1.0 - smoothstep(10.0, 19.0, length(vViewPosition))), sunk_ = 0.0;
        bool bare_ = max(stretch(vRoad.z - uFord.x), stretch(vRoad.z - uFord.y)) > 0.985 && uSnowy <= 0.0 && (vRoad.z > uWhite.x + 60.0 || vRoad.z < uWhite.y - 60.0);      // loose stones cover all of the tarmac here: its own cracks needn't be followed
        { vec2 wx = dFdx(vRoad.xz), wy = dFdy(vRoad.xz), ux = dFdx(vMapUv), uy = dFdy(vMapUv); float det = wx.x * wy.y - wy.x * wx.y; vec3 E = cameraPosition - vRoad;
          if (pom_ > 0.01 && abs(det) > 1e-12) { vec2 d = -E.xz / max(E.y, 0.22 * length(E.xz)), c = vec2(d.x * wy.y - wy.x * d.y, wx.x * d.y - d.x * wx.y) / det; slide_ = (ux * c.x + uy * c.y) * 5.0;      // metres across and along the road for every metre down
            if (!bare_) { float loose = max(track(vRoad.z), max(uSnowy, smoothstep(-60.0, 60.0, uWhite.x - vRoad.z) * smoothstep(-60.0, 60.0, vRoad.z - uWhite.y))), deep = mix(0.024, 0.075, loose) * pom_; vec2 q = pUv_ * 5.0, go = slide_ * deep; float n_ = clamp(ceil(length(c) * deep * 1.25), 2.0, 10.0), by_ = 1.0 / n_; go *= by_; float crackd = smoothstep(0.42, 0.62, textureLod(uMarks, q / 71.0 + 0.2, 0.0).b), lay = 0.0, was = 0.0, h = 1.0 - roadHigh(q, loose, crackd);
            for (int i = 0; i < 10; i++) { if (lay >= h || i >= int(n_)) break; was = h - lay; q += go; lay += by_; h = 1.0 - roadHigh(q, loose, crackd); }      // (as many steps as the slide has dots on the screen: finer ones could not be seen)
            if (lay > 0.0) { float over = lay - h; q -= go * over / max(over + was, 1e-3); } sunk_ = h * pom_; pUv_ = q / 5.0; } } }
        #define vMapUv pUv_
        #define vRoughnessMapUv pUv_
        #include <map_fragment>
        diffuseColor.rgb *= 1.0 - 0.3 * sunk_;
        vec2 own_ = pUv_ * 5.0;
        float lat = flat_.x * 5.0, along = flat_.y * 5.0, al = abs(lat);
        float inLane = mod(al - 0.2, 3.6);                                      // across this lane, 0 to 3.6 (its middle is at 1.8)
        float tracks = smoothstep(0.42, 0.0, abs(inLane - 1.05)) + smoothstep(0.42, 0.0, abs(inLane - 2.55));      // (where the wheels run)
        float drip = smoothstep(0.35, 0.0, abs(inLane - 1.8)) * 0.6;
        float edge = smoothstep(10.2, 11.3, al);
        float slab = floor(along / 9.0), lane = floor((al - 0.2) / 3.6) + (lat < 0.0 ? 0.0 : 7.0);
        float patchOn = step(0.86, rh(slab * 2.0 + lane)) * step(abs(fract(along / 9.0) - 0.5), 0.27) * step(0.2, inLane) * step(inLane, 3.4) * step(al, 11.0);
        float wash = 0.88 + 0.24 * texture2D(map, vMapUv * 0.071 + 0.31).g;       // slow light/dark wash over hundreds of metres
        diffuseColor.rgb *= wash * (1.0 - 0.16 * tracks - 0.08 * drip - 0.28 * patchOn);
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.18, 1.12, 1.02) + 0.02, edge * 0.6);
        // cracks and stains, and water: it lies in the hollows and in the wheel tracks, with damp tarmac round it
        vec2 rp = vec2(lat, along), rx = dFdx(rp), ry = dFdy(rp), ox = dFdx(own_), oy = dFdy(own_);
        float hollow = 0.0; if (uWater > 0.01) hollow = tg(uMarks, rp, rx, ry, 1.0 / 34.0, 0.0).r * 0.62 + tg(uMarks, rp.yx, rx.yx, ry.yx, 1.0 / 13.0, 0.4).r * 0.38 + tracks * 0.035 + edge * 0.05;
        float cracks = texture2D(uMarks, own_ / 11.0).g * smoothstep(0.42, 0.62, texture2D(uMarks, rp / 71.0 + 0.2).b);
        float stain = texture2D(uMarks, rp / 17.0).b;
        float level = mix(0.9, 0.54, uWater);
        float puddle = smoothstep(level, level + 0.035, hollow) * step(0.01, uWater), damp = smoothstep(level - 0.2, level, hollow) * step(0.01, uWater);
        diffuseColor.rgb *= (0.84 + 0.32 * stain) * (1.0 - 0.6 * cracks * (1.0 - puddle)) * (1.0 - 0.3 * damp) * (1.0 - 0.45 * puddle);
        // snow: first in the hollows and along the edges, then everywhere; wheels press it to grey slush in their tracks
        float snowOn = uSnowy * step(80.0, min(abs(vRoad.z - uTun.x), abs(vRoad.z - uTun.y))), snowy = 0.0;
        if (snowOn > 0.004) {
          float grain = tg(uMarks, rp, rx, ry, 1.0 / 7.0, 0.0).b * 0.55 + tg(uMarks, rp.yx, rx.yx, ry.yx, 1.0 / 2.1, 0.0).r * 0.45, press = clamp(tracks, 0.0, 1.0);
          snowy = smoothstep(0.08, 0.42, snowOn * 1.7 - grain * 0.75 - press * 0.42 + edge * 0.45 - 0.1) * smoothstep(0.0, 0.08, snowOn);
          float slush = press * smoothstep(0.35, 0.75, grain + 0.15);
          diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(0.78, 0.83, 0.91) * (0.86 + 0.28 * grain), vec3(0.3, 0.32, 0.35), slush * 0.75), snowy * (1.0 - 0.38 * press));
          puddle *= 1.0 - snowy; damp *= 1.0 - snowy;
        }
        // a pass that is never clear: the road is packed snow and ice, worn grey and brown where the wheels run
        float whiteOn = smoothstep(-60.0, 60.0, uWhite.x - vRoad.z) * smoothstep(-60.0, 60.0, vRoad.z - uWhite.y) * smoothstep(72.0, 90.0, min(abs(vRoad.z - uTun.x), abs(vRoad.z - uTun.y))) * (1.0 - 0.86 * max(stretch(vRoad.z - uFord.x), stretch(vRoad.z - uFord.y)));      // (only a little of it on the loose stones by the water)
        if (whiteOn > 0.004) {
          float g1 = tg(uMarks, rp, rx, ry, 1.0 / 7.0, 0.0).b, g2 = tg(uMarks, rp.yx, rx.yx, ry.yx, 1.0 / 2.1, 0.0).r, g3 = tg(uMarks, rp, rx, ry, 1.0 / 29.0, 0.0).r, sway = 0.35 * sin(along * 0.07) + 0.2 * sin(along * 0.19 + 2.0) + 0.5 * (g3 - 0.5);
          float il = mod(al - 0.2 + sway, 3.6), run = max(smoothstep(0.52, 0.12, abs(il - 1.05)), smoothstep(0.52, 0.12, abs(il - 2.55))), slick = run * smoothstep(0.22, 0.62, g1 * 0.5 + g3 * 0.6 + 0.12);
          float on = smoothstep(0.1, 0.4, whiteOn * 1.4 - (g1 * 0.5 + g2 * 0.4) * 0.5); vec3 pack = mix(vec3(0.6, 0.65, 0.72), vec3(0.8, 0.83, 0.87), g1) * (0.84 + 0.24 * g2) * (0.9 + 0.2 * g3);
          pack = mix(pack, vec3(0.46, 0.465, 0.47), run * 0.7); pack = mix(pack, vec3(0.2, 0.19, 0.175) * (0.7 + 0.6 * g2), slick * 0.75); pack *= 1.0 - 0.12 * smoothstep(0.55, 0.9, sin(along * 9.0 + g1 * 5.0)) * run;
          diffuseColor.rgb = mix(diffuseColor.rgb, pack, on); puddle *= 1.0 - on; damp *= 1.0 - on; snowy = max(snowy, on);
        }
        // the desert: no proper road, only a track worn in the sand
        float sandy = track(vRoad.z), relief = 0.0;
        if (sandy > 0.002 || snowy > 0.01) {
          float l1 = lumps(own_, ox, oy), ruts = clamp(tracks, 0.0, 1.0);
          sandy = smoothstep(0.0, 0.3, sandy * 1.35 - l1 * 0.35);
          float ripple = sin(along * 5.2 + lat * 0.9 + tg(uMarks, rp, rx, ry, 1.0 / 6.0, 0.0).b * 14.0) * smoothstep(0.35, 0.65, tg(uMarks, rp, rx, ry, 1.0 / 23.0, 0.0).g + 0.35);
          relief = (l1 * 0.3 + ripple * 0.012 - ruts * 0.05 + swell(vRoad.xz) * 2.5) * sandy + (l1 * 0.16 - ruts * 0.035 + swell(vRoad.xz)) * snowy * (1.0 - sandy);
          vec3 grain3 = tg(tSand, own_, ox, oy, 0.25, 0.0).rgb * 0.6 + tg(tSand, rp.yx, rx.yx, ry.yx, 1.0 / 11.0, 0.4).rgb * 0.4;
          float stones = smoothstep(0.80, 0.86, tg(uMarks, rp, rx, ry, 1.0 / 1.3, 0.7).b);
          vec3 sandCol = grain3 * vec3(1.12, 0.86, 0.6) * (0.72 + 0.5 * l1 + 1.6 * swell(vRoad.xz)) * (1.0 - 0.2 * ruts) * (1.0 + 0.12 * edge); sandCol = mix(sandCol, sandCol * vec3(0.55, 0.5, 0.48), stones * (1.0 - ruts));
          diffuseColor.rgb = mix(diffuseColor.rgb, sandCol, sandy); puddle *= 1.0 - sandy; damp *= 1.0 - sandy;
        }
        // before and after a waterfall there is no road at all: nothing but small loose stones, dark where the water keeps them wet
        float rocky = max(stretch(vRoad.z - uFord.x), stretch(vRoad.z - uFord.y)), soaked = 0.0, film = 0.0;
        if (rocky > 0.002) {
          vec2 bigAt = rp; float sink_ = 0.0; if (pom_ > 0.01) { vec2 go = slide_ * 0.065 * pom_ / 9.0, q = rp; float lay = 0.0, was = 0.0, h = 1.0 - domed(pebbles(q * 3.3 + 5.0, 0.34).x); for (int i = 0; i < 9; i++) { if (lay >= h) break; was = h - lay; q += go; lay += 1.0 / 9.0; h = 1.0 - domed(pebbles(q * 3.3 + 5.0, 0.34).x); } if (lay > 0.0) { float over = lay - h; q -= go * over / max(over + was, 1e-3); } bigAt = q; sink_ = lay; }      // the big stones really stand up out of the bed
          float l2 = clods(rp), far_ = smoothstep(22.0, 90.0, length(vViewPosition)); rocky = smoothstep(0.0, 0.22, rocky * 1.25 - l2 * 0.25);
          vec3 big = pebbles(bigAt * 3.3 + 5.0, 0.34), small = pebbles(rp * 8.0, 0.8), fine_ = pebbles(rp * 19.0, 0.95);
          float sway_ = 0.5 * sin(along * 0.09) + 0.3 * sin(along * 0.23 + 1.0) + 0.5 * (l2 - 0.5), worn = max(smoothstep(0.95, 0.3, abs(al - 3.6 + sway_)), smoothstep(0.95, 0.3, abs(al - 6.6 + sway_)));      // two tracks each way, worn by wheels, with melt water standing and running in them
          worn *= 0.55 + 0.45 * smoothstep(0.3, 0.6, vn(vec2(lat * 0.5, along * 0.13))); big.xz *= 1.0 - 0.85 * worn; small.xz *= 1.0 - 0.45 * worn;
          soaked = 1.0 - smoothstep(50.0, 58.0 + 8.0 * l2, min(abs(vRoad.z - uFord.x), abs(vRoad.z - uFord.y)));
          vec3 photo = tg(uBed, rp, rx, ry, 1.0 / 5.3, 0.0).rgb, photo2 = tg(uBed, rp.yx, rx.yx, ry.yx, 1.0 / 13.7, 0.37).rgb; float lum = dot(photo, vec3(0.5)) * 1.1 + dot(photo2, vec3(0.3));
          vec3 grey = vec3(0.34, 0.32, 0.285), bed = vec3(0.17, 0.155, 0.13) * (0.5 + 0.9 * lum) * (0.7 + 0.6 * l2);                    // the dark between the stones
          bed = mix(bed, grey * (0.35 + 0.9 * fine_.y) * (0.6 + 0.5 * lum), max(fine_.z * (1.0 - far_), far_ * 0.6)); bed = mix(bed, mix(grey, vec3(0.36, 0.31, 0.24), step(0.6, small.y)) * (0.35 + 0.9 * small.y) * (0.55 + 1.6 * small.x), small.z * (1.0 - far_ * 0.35)); bed = mix(bed, grey * (0.4 + 0.9 * big.y) * (0.5 + 1.5 * big.x) * (0.6 + 0.7 * vn(rp * 9.0)), big.z * (1.0 - far_ * 0.3));
          film = worn * smoothstep(0.35, 0.62, vn(vec2(lat * 0.8 + 4.0, along * 0.21)) + 0.12 * vn(rp * 1.7)) * (1.0 - far_ * 0.3) * step(0.5, rocky);
          diffuseColor.rgb = mix(diffuseColor.rgb, bed * (1.0 - 0.3 * worn - 0.3 * film) * (1.0 - 0.45 * soaked), rocky * (1.0 - 0.75 * snowy));
          relief = mix(relief, l2 * 0.2 + (big.x * 0.22 + small.x * 0.11 * (1.0 - smoothstep(6.0, 26.0, length(vViewPosition)))) * (1.0 - far_) + fine_.x * 0.025 * (1.0 - smoothstep(3.0, 9.0, length(vViewPosition))) + 0.045 * dot(textureLod(uBed, rp / 5.3, 3.0).rgb, vec3(0.5)), rocky) * (1.0 - 0.8 * film); puddle *= 1.0 - rocky; damp *= 1.0 - rocky;
        }`)
      .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
        roughnessFactor = max(roughnessFactor * (1.0 - 0.1 * tracks - 0.05 * patchOn), 0.62);
        roughnessFactor = mix(roughnessFactor * (1.0 - 0.28 * damp), 0.24, puddle); roughnessFactor = mix(roughnessFactor, 0.9 - 0.35 * tracks * tracks * 0.6, snowy); roughnessFactor = mix(roughnessFactor, 0.96, sandy); roughnessFactor = mix(roughnessFactor, mix(mix(0.93, 0.34, soaked), 0.12, film), rocky);`)
      .replace("#include <normal_fragment_maps>", "#define vNormalMapUv pUv_\n#include <normal_fragment_maps>\n        if (relief != 0.0) { float near_ = 1.0 - smoothstep(25.0, 90.0, length(vViewPosition)); normal = normalize(mix(normal, nonPerturbedNormal, max(sandy, rocky))); vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px); float dt_ = dot(px, r1) * faceDirection; vec2 dh = clamp(vec2(dFdx(relief), dFdy(relief)), -0.08, 0.08) * near_ * 1.6; vec3 pn = abs(dt_) * normal - sign(dt_) * (dh.x * r1 + dh.y * r2); if (dot(pn, pn) > 1e-12) normal = normalize(pn); }\n        vec3 bumpy = normal; normal = normalize(mix(normal, nonPerturbedNormal, puddle * 0.97));")
      .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n        { float still_ = max(puddle, film); reflectedLight.indirectSpecular *= mix(0.32, 1.0, still_); reflectedLight.directSpecular *= mix(0.22, 1.0, still_); }      // tarmac is dull: only standing water shines")
      .replace("#include <opaque_fragment>", `{
          vec4 mp = uReflM * vec4(vRoad, 1.0); vec2 muv = mp.xy / max(mp.w, 0.001) + (bumpy - nonPerturbedNormal).xy * vec2(0.012, 0.03) * (0.15 + damp) * (1.0 - 0.88 * puddle);
          if (uRain > 0.01 && puddle > 0.01 && length(vViewPosition) < 34.0) muv += (rings(vRoad.xz * 3.1, 1.0) + rings(vRoad.xz * 4.7 + 0.37, 5.0) + 0.7 * rings(vRoad.zx * 7.3 + 0.7, 9.0)) * vec2(0.016, 0.04) * uRain * puddle * (1.0 - smoothstep(14.0, 34.0, length(vViewPosition)));
          float facing = 1.0 - clamp(dot(normalize(vViewPosition), nonPerturbedNormal), 0.0, 1.0), away = length(vViewPosition);
          float show = 0.1 + 0.9 * pow(facing, 2.4);
          float amount = uReflOn * step(0.0, mp.w) * show * (puddle * 0.36 + (damp - damp * puddle) * 0.05) * (1.0 - 0.75 * smoothstep(45.0, 150.0, away));
          if (amount > 0.0) { vec3 mirrored = textureLod(uRefl, clamp(muv, 0.002, 0.998), mix(3.4, 0.8 + 1.4 * uRain, puddle)).rgb;
          outgoingLight = mix(outgoingLight, clamp(mirrored, 0.0, 30.0), clamp(amount, 0.0, 1.0)); }
          outgoingLight = min(outgoingLight, vec3(24.0));          // the sun's glint in still water would be brighter than the picture can hold
        }
        #include <opaque_fragment>`);
  };
  sheltered(mats.road);
  mats.gravel = lakeGravel(new THREE.MeshStandardMaterial({ roughness: 0.97 }));
  mats.shoulder = new THREE.MeshStandardMaterial({ map: T.aerial_rocks_02_diff, normalMap: T.aerial_rocks_02_nor, color: "#a89a86",
                                                   roughness: 1, polygonOffset: true, polygonOffsetFactor: -1 });
  mats.line = new THREE.MeshStandardMaterial({ color: "#d9d6cc", roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  mats.dash = new THREE.MeshStandardMaterial({ color: "#e0a63c", roughness: 0.75, polygonOffset: true, polygonOffsetFactor: -2 });
  for (const m of [mats.line, mats.dash]) m.onBeforeCompile = (sh) => {               // no paint on sand
    sh.uniforms.uSand = wetRoad.u.uSand; sh.uniforms.uPave = wetRoad.u.uPave; sh.uniforms.uWhite = wetRoad.u.uWhite; sh.uniforms.uTun = wetRoad.u.uTun; sh.uniforms.uFord = wetRoad.u.uFord; sh.uniforms.uReach = wetRoad.u.uReach;
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vAlong;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvAlong = (modelMatrix * vec4(position, 1.0)).z;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vAlong; uniform vec2 uSand, uFord, uWhite, uTun; uniform float uReach, uPave; float track(float z) { return smoothstep(-130.0, 130.0, uSand.x - z) * smoothstep(-130.0, 130.0, z - uSand.y) * (1.0 - uPave * smoothstep(-0.25, 0.25, sin((uSand.x - z) * 0.0083776 + 0.6))); } float stretch(float f) { return 1.0 - smoothstep(uReach - 10.0, uReach, abs(f)); }").replace("void main() {", "void main() {\n  if (track(vAlong) > 0.22 + 0.12 * sin(vAlong * 1.7) + 0.06 * sin(vAlong * 5.3)) discard;\n  if (smoothstep(-60.0, 60.0, uWhite.x - vAlong) * smoothstep(-60.0, 60.0, vAlong - uWhite.y) * step(80.0, min(abs(vAlong - uTun.x), abs(vAlong - uTun.y))) > 0.4 + 0.12 * sin(vAlong * 1.7)) discard;\n  if (max(stretch(vAlong - uFord.x), stretch(vAlong - uFord.y)) > 0.3 + 0.15 * sin(vAlong * 1.7) + 0.06 * sin(vAlong * 5.3)) discard;");
  };
  mats.iron = new THREE.MeshStandardMaterial({ color: "#8f959b", roughness: 0.42, metalness: 0.8, side: THREE.DoubleSide });
  mats.ironMany = mats.iron.clone();                                     // the same iron for posts drawn many at once: one program each, never swapped
  mats.tubeLamp = new THREE.MeshBasicMaterial({ color: new THREE.Color(5, 3.9, 2.5) });
  mats.tubeShade = new THREE.MeshBasicMaterial({ vertexColors: true, userData: { floor: true }, color: new THREE.Color(1, 0.88, 0.74), transparent: true, blending: THREE.MultiplyBlending, premultipliedAlpha: true, toneMapped: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  mats.tubeGlow = new THREE.MeshBasicMaterial({ vertexColors: true, userData: { floor: true }, color: new THREE.Color(0.026, 0.0225, 0.0185), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 });
  mats.water = new THREE.MeshPhysicalMaterial({ color: "#0f2a33", roughness: 0.04, metalness: 0, normalMap: waveNormalMap(),
                                                normalScale: new THREE.Vector2(0.12, 0.12), envMapIntensity: 0.75 });
  Object.assign(waterU, { uRefl: wetRoad.u.uRefl, uReflM: wetRoad.u.uReflM, uReflOn: wetRoad.u.uReflOn, uLake: wetRoad.lake });      // the lakes and the seas mirror the real world round them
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

  mats.portal = mats.stone.clone(); mats.portal.side = THREE.DoubleSide; mats.portal.color.setScalar(1.7);
  geos.railPost = new THREE.BoxGeometry(0.08, 0.44, 0.1).translate(0, 0.19, 0);
  geos.tubeLamp = new THREE.BoxGeometry(0.35, 0.1, 2.6); tunnelParts();
  geos.trunk = new THREE.CylinderGeometry(0.25, 0.35, 2.4, 5).translate(0, 1.2, 0);
  geos.leaf = new THREE.ConeGeometry(2.2, 7, 7).translate(0, 5.6, 0);
  geos.post = new THREE.BoxGeometry(0.12, 0.6, 0.12).translate(0, 0.3, 0);
  geos.refl = new THREE.BoxGeometry(0.135, 0.11, 0.135).translate(0, 0.54, 0);
  geos.rock = new THREE.DodecahedronGeometry(1.6, 0);
  geos.wall = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0);
  geos.grass = grassClump(); geos.grassFar = grassClump([0, 1]);         // from 45 m a blade is thinner than a dot of the screen: its bend can't be seen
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
  mats.hill = mats.peak.clone(); mats.hill.side = THREE.DoubleSide; mats.peak.flatShading = false; mats.peak.side = THREE.DoubleSide;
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
  m.userData.snowAll = { value: 0 }; m.userData.haze = { value: 0.6 }; m.userData.hazeLow = { value: 0.42 }; m.userData.maps = { value: 0 };
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uSnowAll = m.userData.snowAll; sh.uniforms.uHazeMost = m.userData.haze; sh.uniforms.uHazeLow = m.userData.hazeLow; sh.uniforms.uMaps = m.userData.maps; sh.uniforms.uPom = wetRoad.u.uPom;
    Object.assign(sh.uniforms, { tG: { value: groundTex.aerial_grass_rock_diff }, tR: { value: groundTex.aerial_rocks_02_diff },
                                 tS: { value: groundTex.coast_sand_01_diff },
                                 nG: { value: groundTex.aerial_grass_rock_nor }, nR: { value: groundTex.aerial_rocks_02_nor }, nS: { value: groundTex.coast_sand_01_nor },
                                 rG: { value: groundTex.aerial_grass_rock_rough }, rR: { value: groundTex.aerial_rocks_02_rough }, rS: { value: groundTex.coast_sand_01_rough } });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute vec3 splat; attribute float snow, relief; uniform sampler2D tR; varying vec3 vSplat; varying vec3 vWPos; varying float vSnow;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvSplat = splat; vSnow = snow; vec2 dp = (modelMatrix * vec4(position, 1.0)).xz;\ntransformed.y += relief * dot(textureLod(tR, dp / 37.0, 3.0).rgb, vec3(1.4));      // displacement: the rock picture itself pushes the crags out\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform sampler2D tG, tR, tS, nG, nR, nS, rG, rR, rS; uniform float uSnowAll, uHazeMost, uHazeLow, uMaps, uPom; varying vec3 vSplat; varying vec3 vWPos; varying float vSnow;
        // Each texture is read twice, at two sizes and turned against each other, and mixed by a slow wash: no repeating pattern.
        vec2 rot(vec2 p) { return vec2(p.x * 0.8 - p.y * 0.6, p.x * 0.6 + p.y * 0.8); }
        // Only the readings that show are made: most ground is all grass or all rock.
        vec4 two(sampler2D t, vec2 p, vec2 dx, vec2 dy, float k) {
          vec4 a = vec4(0.0), b = a; if (k < 0.995) a = textureGrad(t, p, dx, dy); if (k >= 0.005) b = textureGrad(t, rot(p) * 0.43 + 0.37, rot(dx) * 0.43, rot(dy) * 0.43);
          return mix(a, b, k < 0.005 ? 0.0 : k < 0.995 ? k : 1.0); }      // (true "if"s: with "a ? b : c" Windows would make every reading for every dot)
        float sh_(vec2 c) { vec3 q = fract(mod(c, 512.0).xyx * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float sn(vec2 p) { vec2 c = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sh_(c), sh_(c + vec2(1, 0)), f.x), mix(sh_(c + vec2(0, 1)), sh_(c + 1.0), f.x), f.y); }
        float highAt(vec2 q, bool rocks) { vec3 c; if (rocks) c = textureLod(tR, q / 11.0, 1.5).rgb; else c = textureLod(tG, q / 8.0, 1.5).rgb; return 1.0 - smoothstep(0.02, 0.45, dot(c, vec3(0.333))); }
        float rough1(sampler2D t, vec2 p, vec2 dx, vec2 dy, float near) { float a = 0.0, b = 0.0; if (near < 1.0) a = textureLod(t, p, 7.0).g; if (near > 0.0) b = textureGrad(t, p, dx, dy).g; return mix(a, b, near); }`)
      .replace("#include <map_fragment>", `
        vec2 p = vWPos.xz, dx = dFdx(p), dy = dFdy(p), pzy = vWPos.zy / 11.0, pxy = vWPos.xy / 11.0, zdx = dFdx(pzy), zdy = dFdy(pzy), xdx = dFdx(pxy), xdy = dFdy(pxy);
        vec3 w = vSplat / max(vSplat.x + vSplat.y + vSplat.z, 1e-3); w = max(w - 0.004, 0.0); w /= max(w.x + w.y + w.z, 1e-3);
        float snowy = max(vSnow, uSnowAll); bool onG = w.x > 0.0, onR = w.y > 0.0, onS = w.z > 0.0; float sunk_ = 0.0;
        { vec3 E = cameraPosition - vWPos; float pom = uPom * (1.0 - smoothstep(16.0, 34.0, length(E))) * smoothstep(0.6, 0.85, normalize((vec4(vNormal, 0.0) * viewMatrix).xyz).y) * (1.0 - snowy) * smoothstep(0.2, 0.6, E.y / max(length(E), 0.01));
          if (pom > 0.02 && w.x + w.y > 0.2) {      // parallax occlusion: the line of sight goes down between the stones until it meets one
            bool rocks = w.y > w.x * 0.6; float deep = (rocks ? 0.22 : 0.06) * pom; vec2 q = p, go = -E.xz / max(E.y, 0.25 * length(E.xz)) * deep; float n_ = clamp(ceil(length(go) / max(max(length(dx), length(dy)) * 0.5, 1e-4)), 3.0, 10.0), by_ = 1.0 / n_; go *= by_; float lay = 0.0, was = 0.0;
            #define HIGH(q) highAt(q, rocks)
            float h = HIGH(q); for (int i = 0; i < 10; i++) { if (lay >= h || i >= int(n_)) break; was = h - lay; q += go; lay += by_; h = HIGH(q); }
            if (lay > 0.0) for (int i = 0; i < 2; i++) { by_ *= 0.5; go *= 0.5; q -= go; lay -= by_; float h_ = HIGH(q); if (lay < h_) { was = h_ - lay; q += go; lay += by_; } else h = h_; }      // halved twice more: no steps in the sides of the stones
            if (lay > 0.0) { float over = lay - h; q -= go * over / max(over + was, 1e-3); } sunk_ = h * pom; p = q; } }
        float big = dot(texture2D(tG, p / 61.0).rgb, vec3(0.333));            // large-scale variation hides tiling
        float k = clamp((smoothstep(0.25, 0.75, dot(texture2D(tR, p / 97.0).rgb, vec3(0.333))) - 0.05) / 0.9, 0.0, 1.0);
        float dots = log2(max(min(length(dx), length(dy)) * 186.0, 1e-3)), bumpy = 1.0 - smoothstep(4.3, 5.3, dots), rub = 1.0 - smoothstep(2.0, 3.2, dots);      // far off, bumps finer than a dot of the screen are level: they needn't be read
        vec3 g = vec3(0.0), r = g, s = g; if (onG || snowy > 0.0) g = two(tG, p / 8.0, dx / 8.0, dy / 8.0, k).rgb * (0.65 + 0.7 * big);
        if (onR) r = two(tR, p / 11.0, dx / 11.0, dy / 11.0, k).rgb;
        vec3 side3 = pow(abs(normalize((vec4(vNormal, 0.0) * viewMatrix).xyz)), vec3(4.0)); side3 /= side3.x + side3.y + side3.z;      // triplanar: cliffs take the picture from the side, so it never smears down them
        float cliff = smoothstep(0.06, 0.3, 1.0 - side3.y) * step(0.02, w.y);
        vec3 nSide = vec3(0.0);
        if (cliff > 0.0) { bool sx = side3.x > 0.03, sz = side3.z > 0.03; vec3 rx = r, rz = r; if (sx) rx = textureGrad(tR, pzy, zdx, zdy).rgb; if (sz) rz = textureGrad(tR, pxy, xdx, xdy).rgb; if (uMaps > 0.5) { if (sx) rx = mix(rx, textureGrad(tR, rot(pzy) * 0.27 + 0.3, rot(zdx) * 0.27, rot(zdy) * 0.27).rgb, 0.35 + 0.5 * k) * (0.7 + 0.75 * big); if (sz) rz = mix(rz, textureGrad(tR, rot(pxy) * 0.27 + 0.3, rot(xdx) * 0.27, rot(xdy) * 0.27).rgb, 0.35 + 0.5 * k) * (0.7 + 0.75 * big); } r = mix(r, r * side3.y + rx * side3.x + rz * side3.z, cliff);
          vec2 ax = vec2(0.0), az = vec2(0.0); if (bumpy > 0.0) { if (sx) ax = (textureGrad(nR, pzy, zdx, zdy).xy * 2.0 - 1.0) * bumpy; if (sz) az = (textureGrad(nR, pxy, xdx, xdy).xy * 2.0 - 1.0) * bumpy; } nSide = (vec3(0.0, ax.y, ax.x) * side3.x + vec3(az.x, az.y, 0.0) * side3.z) * cliff * w.y; }
        r *= mix(1.0, 0.58, smoothstep(8.0, 60.0, vWPos.y - cameraPosition.y));      // the bare rock high above is darker than the stones by the road
        if (uMaps > 0.5 && onR) { r *= 0.8 + 0.4 * sn(p / 27.0); if (cliff > 0.0) { float turn = p.x * 0.7 + p.y * 0.7, beds = sn(vec2(turn / 41.0, vWPos.y / 5.5 + sn(p / 33.0) * 3.0)), gully = sn(vec2(turn / 8.0, vWPos.y / 70.0)) * 0.6 + sn(vec2((p.x - p.y) / 17.0, vWPos.y / 45.0)) * 0.4; r *= mix(1.0, (0.62 + 0.6 * beds) * (0.6 + 0.75 * gully), cliff * 0.85); } }      // layers of rock and the dark gullies between its ribs: no two faces alike
        if (onS || snowy > 0.0) s = two(tS, p / 5.0, dx / 5.0, dy / 5.0, k).rgb;
        diffuseColor.rgb *= (g * w.x + r * w.y + s * w.z) * (1.0 - 0.32 * sunk_);
        float snowCover = smoothstep(0.05, 0.6, snowy * (0.75 + 0.5 * dot(s, vec3(0.333))));   // the sand photo's grain breaks the snow up
        if (uMaps > 0.5 && vSnow > 0.01 && uSnowAll < 0.6) { float far1 = 1.0 - smoothstep(0.5, 2.0, length(dx) + length(dy)), n = sn(p / 13.0) * 0.42 + sn(p / 4.7 + 9.0) * 0.3 + sn(p / 1.6 + 5.0) * 0.18 * far1 + sn(p / 0.55) * 0.1 * far1; float lies = smoothstep(n * 0.8 - 0.05, n * 0.8 + 0.09, vSnow - 0.06 - 0.3 * cliff * (1.0 - side3.y)); snowCover = max(lies, smoothstep(0.05, 0.6, uSnowAll)); }      // stones and earth look out of it in patches, with clean edges
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.86, 0.89, 0.95) * (0.9 + 0.2 * dot(g, vec3(0.333))), snowCover);
        vec3 tn = vec3(0.0); float tr = 0.0;
        if (bumpy > 0.0) {
          if (onG) tn += two(nG, p / 8.0, dx / 8.0, dy / 8.0, k).xyz * w.x;
          if (onR) tn += two(nR, p / 11.0, dx / 11.0, dy / 11.0, k).xyz * w.y;
          if (onS) tn += two(nS, p / 5.0, dx / 5.0, dy / 5.0, k).xyz * w.z;
          tn = (tn * 2.0 - 1.0) * bumpy;
        }
        if (onG) tr += rough1(rG, p / 8.0, dx / 8.0, dy / 8.0, rub) * w.x;
        if (onR) tr += rough1(rR, p / 11.0, dx / 11.0, dy / 11.0, rub) * w.y;
        if (onS) tr += rough1(rS, p / 5.0, dx / 5.0, dy / 5.0, rub) * w.z;`)
      .replace("#include <fog_fragment>", THREE.ShaderChunk.fog_fragment.replace("fogColor, fogFactor );", "fogColor, min( fogFactor, mix( uHazeLow, uHazeMost, smoothstep( 4.0, 45.0, vWPos.y - cameraPosition.y ) ) ) );"))      // the land stays land in the haze, not a white band before the mountains; only real fog hides it
      .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n        roughnessFactor = clamp(tr, 0.45, 1.0);")
      .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
        {                                                    // the photo's own bumps, laid along the ground (it faces up)
          vec3 nw = normalize((vec4(normal, 0.0) * viewMatrix).xyz);
          nw = normalize(nw + vec3(tn.x, 0.0, -tn.y) * 0.9 * (1.0 - cliff * w.y * (1.0 - side3.y)) + nSide * 0.9);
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
  if (cardSheet) { Object.assign(cardSheet, cardMaterials(cardSheet.map, mats.grass.userData.time, mats.grass.userData.gust)); return; }      // their pictures came with the download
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
    mat.onBeforeCompile = (sh) => {                       // far trees
      // mist only pales a far tree so far: fully faded it would stand white against the dark hills behind it
      sh.fragmentShader = sh.fragmentShader.replace("#include <fog_fragment>", THREE.ShaderChunk.fog_fragment.replace("gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );", "gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, min( fogFactor, 0.4 ) );"));
      sh.uniforms.uWind = mats.grass.userData.time; sh.uniforms.uGust = mats.grass.userData.gust;
      sh.vertexShader = "uniform float uWind, uGust;\n" + sh.vertexShader.replace("#include <begin_vertex>", `#include <begin_vertex>
`);
    };
    const card = { geo, mat, kind: piece.kind };
    impostors.push(card);
    (impostorsByKind[piece.kind] ||= []).push(card);
  }
  renderer.setClearColor(0x000000, oldClear);
}

let sharedGeos = null;
const SHARED = () => sharedGeos ||= new Set([...impostors.map((m) => m.geo),...Object.values(geos), ...Object.values(geos.fountain || {}), ...Object.values(pieces).flat().flatMap((p) => p.parts.map((pt) => pt.geo))]);

/** A tuft of grass: 7 thin, tapering, bent blades. Normals point up so a tuft is lit like the ground under it. */
function grassClump(rows = [0, 0.55, 1]) {
  const pos = [], uv = [], r = rng(99);
  for (let b = 0; b < 7; b++) {
    const a = r() * Math.PI * 2, d = r() * 0.16, h = 0.35 + r() * 0.45, w = 0.025 + r() * 0.02;
    const bx = Math.cos(a) * d, bz = Math.sin(a) * d, face = r() * Math.PI, lean = 0.12 + r() * 0.25;
    const fx = Math.cos(face) * w, fz = Math.sin(face) * w, lx = Math.cos(a) * lean, lz = Math.sin(a) * lean;
    const ring = (t, half) => [bx + lx * t * t + fx * half, h * t, bz + lz * t * t + fz * half];
    for (let k = 0; k < rows.length - 1; k++) {
      const t0 = rows[k], t1 = rows[k + 1], w0 = 1 - t0, w1 = 1 - t1;
      const A = ring(t0, -w0), B = ring(t0, w0), C = ring(t1, -w1), D = ring(t1, w1);
      pos.push(...A, ...B, ...C); uv.push(0, t0, 1, t0, 0, t1);
      if (w1) { pos.push(...B, ...D, ...C); uv.push(1, t0, 1, t1, 0, t1); }                       // the tip needs no second half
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
      float sway = 0.0;      // trees and plants stand still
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
  const pos = [], idx = [], uv = [], stops = way ? way.stops(z0, z1, step) : []; if (!way) for (let z = z0; z >= z1 - 0.001; z -= step) stops.push(z);
  for (const z of stops) {
    const x = roadX(z), y = roadY(z) + lift, far = way ? way.along(z) % 3600 : -z;
    const dx = roadX(z - 0.5) - roadX(z + 0.5), len = Math.hypot(dx, 1);
    const nx = 1 / len, nz = dx / len;
    pos.push(x + nx * a, y, z + nz * a, x + nx * b, y, z + nz * b);
    uv.push(a / 5, far / 5, b / 5, far / 5);                          // texture repeats every 5 m
  }
  const rows = pos.length / 6;
  for (let i = 0; i < rows - 1; i++) {
    if (keep && !keep(stops[i])) continue;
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


/* Wet road: puddles lie in the hollows of the tarmac and mirror what stands behind them. The world is drawn a second time
   from below the road, as in a real mirror, at a smaller size and every second frame; each point of the road then finds its own
   place in that picture, so it stays right in between. */
// too low beside the road to show in a puddle: left out of the mirrored picture, which saves about half its work
const LEANS = new Set(["rock", "boulder", "log", "stump"]), leanQ = new THREE.Quaternion(), leanV = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
const LOW_LYING = new Set(["rock", "boulder", "log", "fern", "wildflower", "moss", "succulent", "stump", "shrub2", "sapling"]);
const wetRoad = { lake: { value: new THREE.Vector4(0, 0, 0, 0) }, tone: { value: new THREE.Vector3(1, 1, 1) }, show: 0, rt: null, cam: null, turn: 0, u: { uRefl: { value: null }, uReflM: { value: new THREE.Matrix4() }, uReflOn: { value: 0 }, uWater: { value: 0 }, uSnowy: { value: 0 }, uSand: { value: new THREE.Vector2(-1e6, -1e6) }, uPave: { value: 0 }, uWhite: { value: new THREE.Vector2(-1e6, -1e6) }, uFord: { value: new THREE.Vector2(1e6, 1e6) }, uReach: { value: 350 }, uBed: { value: null }, tSand: { value: null }, uTun: { value: new THREE.Vector2(1e6, 1e6) }, uMarks: { value: null }, uRain: { value: 0 }, uNow: { value: 0 }, uPom: { value: 0 } } };
const mirrorsRoad = () => inspect.on || settings.reflections && !LOW_MEM && (settings.quality === "high" || settings.quality === "ultra");
/** One tiling picture holding everything uneven about the road: hollows where water stays (red), cracks (green) and stains (blue). */
function roadMarks() {
  const S = 512, a = new Uint8Array(S * S * 4), h = (x, y, s) => { const n = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
  const noise = (u, v, n, s) => { const x = u * n, y = v * n, xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, p = fx * fx * (3 - 2 * fx), q = fy * fy * (3 - 2 * fy), g = (i, j) => h(mod(xi + i, n), mod(yi + j, n), s); return (g(0, 0) * (1 - p) + g(1, 0) * p) * (1 - q) + (g(0, 1) * (1 - p) + g(1, 1) * p) * q; };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const u = x / S, v = y / S, i = (y * S + x) * 4;
    a[i] = 255 * (noise(u, v, 4, 1) * 0.5 + noise(u, v, 9, 2) * 0.27 + noise(u, v, 21, 3) * 0.15 + noise(u, v, 47, 4) * 0.08);
    a[i + 2] = 255 * (noise(u, v, 6, 5) * 0.55 + noise(u, v, 17, 6) * 0.3 + noise(u, v, 60, 7) * 0.15); a[i + 3] = 255;
  }
  const c = document.createElement("canvas"); c.width = c.height = S;                    // cracks: thin wandering lines that branch
  const g = c.getContext("2d"), r = rng(77); g.fillStyle = "#000"; g.fillRect(0, 0, S, S); g.lineCap = "round";
  const crack = (x, y, dir, len, wd) => {
    for (let k = 0; k < len; k++) {
      const nx = x + Math.cos(dir) * 5, ny = y + Math.sin(dir) * 5;
      g.strokeStyle = `rgba(255,255,255,${0.5 + r() * 0.5})`; g.lineWidth = wd * (1 - k / len * 0.6);
      for (const ox of [-S, 0, S]) for (const oy of [-S, 0, S]) { if (Math.abs(x + ox - S / 2) > S || Math.abs(y + oy - S / 2) > S) continue; g.beginPath(); g.moveTo(x + ox, y + oy); g.lineTo(nx + ox, ny + oy); g.stroke(); }
      x = nx; y = ny; dir += (r() - 0.5) * 0.9;
      if (r() < 0.06 && wd > 0.7) crack(x, y, dir + (r() < 0.5 ? -1 : 1) * (0.7 + r() * 0.7), Math.round(len * 0.45), wd * 0.65);
    }
  };
  for (let k = 0; k < 13; k++) crack(r() * S, r() * S, r() * 6.28, 24 + r() * 46, 1 + r() * 1.3);
  const px = g.getImageData(0, 0, S, S).data;
  for (let i = 0; i < S * S; i++) a[i * 4 + 1] = px[i * 4];
  const t = new THREE.DataTexture(a, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true;
  return t;
}
function initWetRoad() {
  wetRoad.rt = new THREE.WebGLRenderTarget(640, 320, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  wetRoad.cam = new THREE.PerspectiveCamera();
  wetRoad.u.uRefl.value = wetRoad.rt.texture;
}
const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vN = new THREE.Vector3(), vP = new THREE.Vector3(), mR = new THREE.Matrix4(), mirrorPlane = new THREE.Plane(), clipV = new THREE.Vector4(), qV = new THREE.Vector4();
/** The still water beside the road at z: [its height, how it falls along z], or null where there is none. */
function stillWater(z) {
  if (way || inspect.on) { const p = way && !inspect.on && lakes.length ? lakeNear(lakes, z, 150) : null; return p?.own ? [roadY(p.c) - 3, 0] : null; }
  if (Math.max(P(z, "lakeL"), P(z, "seaR"), P(z, "seaL")) < 0.35) return null; return [landY(z) - (P(z, "lakeL") > 0.35 ? 3 : 4), (landY(z + 30) - landY(z - 30)) / 60];
}
function updateWetRoad() {
  const ford = !!way && !inspect.on && Math.abs(way.ford(state.z)) < 95, still = wetRoad.u.uWater.value > 0.24 || ford ? null : stillWater(state.z), on = mirrorsRoad() && (wetRoad.u.uWater.value > 0.24 || ford || still) && (inspect.on || !tunnelAt(state.z, 10));      // (the water over the road mirrors the world in any weather)
  wetRoad.show += ((on && wetRoad.drawn ? (inspect.on ? 1.9 : 1.15) : 0) - wetRoad.show) * 0.12;
  if (!on || !still || inspect.on) wetRoad.lake.value.w = 0;
  if (!on) return;
  wetRoad.turn = (wetRoad.turn + 1) % (ford && wetRoad.u.uWater.value <= 0.24 ? (perf.scale < 1 ? 2 : 4) : perf.scale < 1 && !inspect.on ? 1 : 2);         // a slow device draws it less often
  if (wetRoad.turn && wetRoad.drawn) return;
  // the road's own slope where you are looking: about 14 m ahead of the camera
  camera.updateMatrixWorld();
  camera.getWorldDirection(vA);
  const z = state.z + (inspect.on ? 0 : (vA.z > 0 ? 1 : -1) * 3), dz = inspect.on ? 3 : 8;
  vP.set(roadX(z), roadY(z) + (ford ? 0.15 + RISE : 0.03), z); wetRoad.level.value = vP.y;
  vA.set(roadX(z - dz) - roadX(z + dz), roadY(z - dz) - roadY(z + dz), -2 * dz).normalize();
  vB.set(-vA.z, 0, vA.x); vN.crossVectors(vB, vA).normalize(); if (vN.y < 0) vN.negate();
  if (inspect.on) { vN.set(0, 1, 0).applyQuaternion(car.quaternion); vP.copy(car.position); }      // the Garage floor lies as the car stands
  if (still && !inspect.on) { vP.set(state.x, still[0], state.z); vN.set(0, 1, -still[1]).normalize(); wetRoad.lake.value.set(still[0], still[1], state.z, 1); wetRoad.level.value = -1e4; }      // a lake or the sea: its own level
  const eye = vA.copy(vP).sub(camera.position); if (eye.dot(vN) > 0) return;                     // the camera is under the road's plane
  const c = wetRoad.cam; c.layers.mask = inspect.on ? 3 : 1; mR.extractRotation(camera.matrixWorld);
  eye.reflect(vN).negate().add(vP); c.position.copy(eye);
  vB.set(0, 0, -1).applyMatrix4(mR).add(camera.position); vB.subVectors(vP, vB).reflect(vN).negate().add(vP);
  c.up.set(0, 1, 0).applyMatrix4(mR).reflect(vN); c.lookAt(vB);
  c.near = camera.near; c.far = camera.far; c.updateMatrixWorld(); c.projectionMatrix.copy(camera.projectionMatrix);
  c.projectionMatrix.elements[8] *= -1;                                       // a mirrored view is shifted the other way when a menu pushes the car aside
  wetRoad.u.uReflM.value.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse);
  // nothing below the road may show in it: the near side of the view is laid along the road
  mirrorPlane.setFromNormalAndCoplanarPoint(vN, vP).applyMatrix4(c.matrixWorldInverse);
  clipV.set(mirrorPlane.normal.x, mirrorPlane.normal.y, mirrorPlane.normal.z, mirrorPlane.constant);
  const e = c.projectionMatrix.elements;
  qV.set((Math.sign(clipV.x) + e[8]) / e[0], (Math.sign(clipV.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]);
  clipV.multiplyScalar(2 / clipV.dot(qV));
  e[2] = clipV.x; e[6] = clipV.y; e[10] = clipV.z + 1; e[14] = clipV.w;
  c.projectionMatrixInverse.copy(c.projectionMatrix).invert();
  const auto = renderer.shadowMap.autoUpdate, was = renderer.getRenderTarget(), roads = [], rains = rainFx?.visible; if (rains) rainFx.visible = false;      // (falling drops are too fine to show in it)
  scene.traverse((o) => { if ((o.userData.roadFlat || o.material === mats.waters.flow || o.material === mats.water || o.material === mats.riverBed) && o.visible) { o.visible = false; roads.push(o); } }); updateCrowd(c, wetRoad.rt.height, 0);
  renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(wetRoad.rt); renderer.clear(); renderer.render(scene, c); renderer.setRenderTarget(was); renderer.shadowMap.autoUpdate = auto;
  for (const o of roads) o.visible = true; if (rains) rainFx.visible = true;
  wetRoad.drawn = true;
}

/* Signs at the bends: black and amber arrows round the outside of a sharp curve, and a warning triangle before it. */
const bend = (z) => (roadX(z - 6) - 2 * roadX(z) + roadX(z + 6)) / 36;
const SHARP = 0.0043;
function initSigns() {
  const pic = (w, h, draw) => { const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d")); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
  const arrow = (flip) => pic(128, 128, (g) => { if (flip) { g.translate(128, 0); g.scale(-1, 1); } g.fillStyle = "#0d0e10"; g.fillRect(0, 0, 128, 128); g.fillStyle = "#f5b21c"; g.beginPath(); for (const [x, y] of [[26, 16], [62, 16], [104, 64], [62, 112], [26, 112], [68, 64]]) g.lineTo(x, y); g.fill(); g.strokeStyle = "#f5b21c"; g.lineWidth = 5; g.strokeRect(3, 3, 122, 122); });
  const warn = pic(256, 256, (g) => {
    g.beginPath(); g.moveTo(128, 14); g.lineTo(246, 226); g.lineTo(10, 226); g.closePath(); g.lineJoin = "round"; g.lineWidth = 16; g.strokeStyle = "#c8201c"; g.stroke(); g.fillStyle = "#c8201c"; g.fill();
    g.beginPath(); g.moveTo(128, 58); g.lineTo(208, 204); g.lineTo(48, 204); g.closePath(); g.fillStyle = "#f6f4ee"; g.fill();
    g.strokeStyle = "#111"; g.lineWidth = 13; g.lineCap = "butt"; g.beginPath(); g.moveTo(112, 192); g.bezierCurveTo(112, 150, 146, 158, 140, 116); g.stroke(); g.fillStyle = "#111"; g.beginPath(); g.moveTo(136, 84); g.lineTo(122, 120); g.lineTo(160, 116); g.fill();
  });
  const face = (map, o = {}) => new THREE.MeshStandardMaterial({ map, roughness: 0.5, emissive: "#ffffff", emissiveMap: map, emissiveIntensity: 0.07, ...o });
  mats.signR = face(arrow(false)); mats.signL = face(arrow(true)); mats.signWarn = face(warn, { alphaTest: 0.5, side: THREE.DoubleSide }); mats.signWarn.onBeforeCompile = (sh) => { sh.fragmentShader = sh.fragmentShader.replace("#include <alphatest_fragment>", "#include <alphatest_fragment>\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(0.26, 0.27, 0.28);").replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n if (!gl_FrontFacing) totalEmissiveRadiance = vec3(0.0);"); }; mats.signWarn.customProgramCacheKey = () => "signback";
  geos.signPost = new THREE.CylinderGeometry(0.035, 0.035, 1.9, 6).translate(0, 0.95, 0);
  geos.signFace = new THREE.BoxGeometry(0.78, 0.78, 0.03).translate(0, 1.55, 0.05); { const uv = geos.signFace.attributes.uv; for (let i = 0; i < uv.count; i++) if (i < 16 || i > 19) uv.setXY(i, 0.12, 0.5); }      // the arrow is on its front only: the back is a plain dark plate
  geos.signTri = new THREE.PlaneGeometry(1.15, 1.15).translate(0, 2.05, 0.05);
}
function buildSigns(group, z0, z1) {
  const spots = { signR: [], signL: [], signWarn: [] };
  if (way) for (const z of way.stops(z0, z1, 13).slice(1)) { const s = (roadX(z - 1) - roadX(z + 1)) / 2, b = bend(z) / Math.pow(1 + s * s, 1.5); if (Math.abs(b) > 1 / 90 && !tunnelAt(z, 20) && !way.covered(z, 4) && way.wet(z) === 0) spots[b > 0 ? "signR" : "signL"].push([z, b > 0 ? -1 : 1]); }      // round the outside of every bend
  else for (let z = z0; z > z1; z -= 22) {
    const b = bend(z); if (Math.abs(b) < SHARP || tunnelAt(z, 20)) continue;
    spots[b > 0 ? "signR" : "signL"].push([z, b > 0 ? -1 : 1]);                       // on the outside, pointing the way the road goes
    if (Math.abs(bend(z + 22)) < SHARP) { const at = z + 75; if (!tunnelAt(at, 20)) spots.signWarn.push([at, 1]); }
  }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  for (const k in spots) spots[k] = spots[k].filter(([z, side]) => !openAt(z, side, 5)); const all = Object.values(spots).flat(); if (!all.length) return;
  const put = (geo, mat, list) => {
    if (!list.length) return;
    const im = new THREE.InstancedMesh(geo, mat, list.length);
    list.forEach(([z, side], i) => { const yaw = roadYaw(z), a = side * (RAIL + 0.75); im.setMatrixAt(i, m.compose(new THREE.Vector3(roadX(z) + Math.cos(yaw) * a, roadY(z) - 0.1, z - Math.sin(yaw) * a), q.setFromAxisAngle(up, yaw - side * 0.12), one)); });
    im.castShadow = true; im.computeBoundingSphere(); im.userData.thin = mat === mats.signWarn ? mat.map : true; group.add(im);
  };
  put(geos.signPost, mats.ironMany, all);
  for (const k of ["signR", "signL"]) put(geos.signFace, mats[k], spots[k]);
  put(geos.signTri, mats.signWarn, spots.signWarn);
}

/* Iron crash barriers along both edges of the whole road: a W-shaped beam on posts. */
/** One block of a roadside parapet: white with a red middle (0) or all white (1), snow or dust on top. */
function paintedStone(kind) {
  const own = (geos.painted ||= []); if (own[kind]) return own[kind]; const parts = [], put = (w, h, d, y, z, c) => { const g = new THREE.BoxGeometry(w, h, d).translate(0, y, z), n = g.attributes.position.count, col = []; for (let i = 0; i < n; i++) { const k = 0.62 + 0.38 * Math.min(1, Math.max(0, (g.attributes.position.getY(i) + 0.1) / 0.6)); col.push(c[0] * k, c[1] * k, c[2] * k); } g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); parts.push(g); };
  const white = [0.82, 0.8, 0.74], red = kind ? white : [0.5, 0.05, 0.04]; put(0.5, 0.86, 0.72, 0.43, -0.92, white); put(0.5, 0.86, 1.12, 0.43, 0, red); put(0.5, 0.86, 0.72, 0.43, 0.92, white); if (!kind) put(0.58, 0.12, 2.64, 0.91, 0, [0.95, 0.97, 1.02]);
  return (own[kind] = mergeGeometries(parts));
}
/** Is the barrier open here, for the way to a lake place? */
const openAt = (z, side, room = 0) => { const p = lakes.length ? lakeNear(lakes, z, LAKE_HALF + 10) : null; return !!p && p.side === side && Math.abs(z - p.c) * wide(p.c) < LAKE_HALF - 0.1 + room; };
function buildRails(group, z0, z1) {
  const shape = [[0.05, 0.2], [-0.015, 0.235], [-0.015, 0.27], [0.05, 0.305], [-0.015, 0.34], [-0.015, 0.375], [0.05, 0.41]], pos = [], idx = [];
  const posts = new THREE.InstancedMesh(geos.railPost, mats.ironMany, 320), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let n = 0;
  for (const side of [-1, 1]) {
    const from = pos.length / 3;
    let rows = 0; const stops = way ? way.stops(z0, z1, 2) : []; if (!way) for (let z = z0; z >= z1 - 0.001; z -= 2) stops.push(z);
    for (const z of stops) {
      const yaw = roadYaw(z), co = Math.cos(yaw), si = Math.sin(yaw), at = (a) => [roadX(z) + co * a, z - si * a];
      const low = way ? 1 - 0.58 * way.lowRail(z, side) : 1;      // beside a canal it is low, so the fish can be seen over it
      for (const [o, y] of shape) { const [x, zz] = at(side * (RAIL + o)); pos.push(x, roadY(z) + y * low, zz); }
      const gap = openAt(z, side); if (rows % 2 === 0 && n < 320 && !gap) { const [x, zz] = at(side * (RAIL + 0.15)); posts.setMatrixAt(n++, m.compose(new THREE.Vector3(x, roadY(z) - (way?.parapet(z, side) ? 60 : 0), zz), q.setFromAxisAngle(up, yaw), low < 1 ? new THREE.Vector3(1, low, 1) : one)); }
      rows++;
    }
    for (let r = 0; r < rows - 1; r++) for (let k = 0; k < shape.length - 1; k++) {
      const a = from + r * shape.length + k, b = a + shape.length; if (way?.parapet(stops[r], side) || openAt(stops[r], side) || openAt(stops[r + 1], side)) { idx.push(a, a, a, a, a, a); continue; }
      if (side > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const beam = new THREE.Mesh(g, mats.iron);
  beam.castShadow = beam.receiveShadow = true;
  posts.count = n; posts.computeBoundingSphere();
  if (way) {      // painted stones in place of the steel rail along the drop of a snowed-up road, and at the foot of hanging rock
    const list = [[], []]; for (const side of [-1, 1]) for (const z of way.stops(z0, z1, 3.3).slice(1)) { const kind = way.parapet(z, side); if (!kind) continue; const yaw = roadYaw(z), a = side * (RAIL + 0.22), k = 0.94 + 0.12 * vnoise(z, side); list[kind - 1].push(m.compose(new THREE.Vector3(roadX(z) + Math.cos(yaw) * a, roadY(z) - 0.1, z - Math.sin(yaw) * a), new THREE.Quaternion().setFromEuler(new THREE.Euler(-lieOf(z), yaw + 0.05 * (k - 1) * 8, 0, "YXZ")), new THREE.Vector3(1, k, 1)).clone()); }
    list.forEach((l, kind) => { if (!l.length) return; const im = new THREE.InstancedMesh(paintedStone(kind), (mats.paintedStone ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 })), l.length); l.forEach((x, i) => im.setMatrixAt(i, x)); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); group.add(im); });
  }
  group.add(beam, posts); group.userData.rail = { beam, posts, n };
}
/** In the Garage the barrier between you and the car (side: 1 right, -1 left, 0 neither) steps aside; it is back as soon as you leave. */
let railOpen = 0;
function openRail(side) {
  if (side === railOpen) return; railOpen = side;
  scene.traverse((o) => { const x = o.userData.rail; if (!x) return; const half = x.beam.geometry.index.count / 2; x.beam.geometry.setDrawRange(side < 0 ? half : 0, side ? half : Infinity); x.posts.count = side < 0 ? 0 : side ? Math.ceil(x.n / 2) : x.n; });
}

/* One tunnel in every stretch of scenery: the road runs through a rocky hill, lit by two rows of lamps. */
const TUNNEL = 78, HILL_W = 34, TUBE_W = 16, TUBE_WALL = 3.6, TUBE_ARCH = 6.4;      // half length, half width of the hill and of the tube, wall and arch heights (m)
function tunnelIn(i) { if (ROUTE[0] >= TEN) { const l = BIOMES[biomeIndex(-(i + 0.5) * CHUNK)]; if (l.straight || !l.hillroad && !(l.hill >= 0.5)) return false; } const d = mod((i + 0.5) * CHUNK + BIOME_OFFSET, BIOME_LEN) - BIOME_LEN * 0.7; return d >= -CHUNK / 2 && d < CHUNK / 2; }
function tunnelAt(z, pad = 0) { const i = Math.floor(-z / CHUNK); return tunnelIn(i) && Math.abs(z + (i + 0.5) * CHUNK) < TUNNEL + pad; }
const inHill = (x, z) => tunnelAt(z, 8) && Math.abs(across(x, z)) < HILL_W + 3 || lakeKept(x, z);      // (or on the ground of a lake place)
const BAY = 13;                          // from rib to rib in the tunnel (m)
/** The shapes every tunnel is put together from. How each one looks is in tunnels.js: one look for every landscape. */
function tunnelParts() {
  mats.ivy = new THREE.MeshStandardMaterial({ color: "#ffffff", roughness: 0.65, side: THREE.DoubleSide });
  const ring = (inside, out, deep) => {                               // an arch as wide as the tube: from `inside` the wall to `out` beyond it
    const line = (o) => { const p = [[-TUBE_W - o, -0.3]]; for (let k = 0; k <= 32; k++) { const a = Math.PI * (1 - k / 32); p.push([Math.cos(a) * (TUBE_W + o), TUBE_WALL + Math.sin(a) * (TUBE_ARCH + o)]); } p.push([TUBE_W + o, -0.3]); return p; };
    const h = new THREE.Shape([...line(out), ...line(-inside).reverse()].map(([a, b]) => new THREE.Vector2(a, b))), g = new THREE.ExtrudeGeometry(h, { depth: deep, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }).translate(0, 0, -deep / 2), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setXY(k, u.getX(k) / 3, u.getY(k) / 3); return g; };
  geos.tubeRib = ring(0.6, 0.1, 0.8); geos.tubeMouth = ring(0.15, 1.1, 1.1);
  geos.tubeFall = new THREE.PlaneGeometry(2.6, 2.9); geos.tubeLip = new THREE.BoxGeometry(0.9, 0.22, 3); geos.tubeUp = new THREE.BoxGeometry(0.14, 0.5, 0.5); geos.leaflet = new THREE.CircleGeometry(0.16, 5);
}
function buildTunnel(group, zMid) {
  const look = tunnelLook(BIOMES[biomeIndex(zMid)].name, { rng, stone: mats.stone, sheltered, small: LOW_MEM, from: MODEL_DIR }), space = BAY * (look.fat > 1.35 ? 1.5 : look.fat < 0.75 ? 0.75 : 1);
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
    const far = [0]; arch.forEach(([a, y], k) => { if (k) far.push(far[k - 1] + Math.hypot(a - arch[k - 1][0], y - arch[k - 1][1])); }); const all = far[far.length - 1];
    for (const z of ends) arch.forEach(([a, y], k) => { pos.push(...point(z, a, y)); uv.push(z / BAY, 1 - Math.abs(2 * far[k] / all - 1)); });      // the picture runs from the foot of the wall (0) to the crown (1), on both sides
    mesh(pos, uv, null, ends.length, arch.length, look.wall);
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
  // a stream on each side, behind the barrier: a stone kerb, running water lit from below, a ledge at the wall
  const from = zMid + TUNNEL + 1, to = zMid - TUNNEL - 1, along = (line, mat) => { const pos = [], uv = []; for (let k = 0; k <= 40; k++) { const z = from + (to - from) * k / 40; line.forEach(([a, y], n) => { pos.push(...point(z, a, y)); uv.push(z / 3, n * 0.35); }); } mesh(pos, uv, null, 41, line.length, mat); };
  for (const s of [-1, 1]) {
    along([[12.35, -0.7], [12.35, 0.55], [12.8, 0.55], [12.8, 0.05]].map(([a, y]) => [a * s, y]), look.rib);
    along([[14.9, 0.05], [14.9, 0.6], [16, 0.6]].map(([a, y]) => [a * s, y]), look.rib);
    along([[12.81, 0.36], [12.81, 0.44]].map(([a, y]) => [a * s, y]), look.line); along([[14.89, 0.36], [14.89, 0.44]].map(([a, y]) => [a * s, y]), look.line);
    const water = [], uv = []; for (let k = 0; k <= 40; k++) { const z = from + (to - from) * k / 40; for (const a of [12.8, 14.9]) { water.push(...point(z, a * s, 0.3)); uv.push((a - 12.8) / 2.1, z / 4); } }
    mesh(water, uv, null, 41, 2, look.water);
  }
  // stone ribs from the ledge over the vault, small falls from the wall between them, and a carved arch at each mouth
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0), S1 = new THREE.Vector3(1, 1, 1), at = (z, a, y, turn = 0) => M.compose(new THREE.Vector3(...point(z, a, y)), Q.setFromAxisAngle(Y, roadYaw(z) + turn), S1);
  const bays = Math.floor(2 * (TUNNEL - 3) / space), first = zMid + bays * space / 2, ribs = new THREE.InstancedMesh(geos.tubeRib, look.rib, bays + 1), falls = new THREE.InstancedMesh(geos.tubeFall, mats.fallSheet, bays * 2), lips = new THREE.InstancedMesh(geos.tubeLip, look.rib, bays * 2), glows = new THREE.InstancedMesh(geos.tubeUp, look.up, (bays + 1) * 2);
  let nf = 0; const fat = new THREE.Vector3(1, 1, look.fat);
  for (let k = 0; k <= bays; k++) {
    const z = first - k * space; ribs.setMatrixAt(k, at(z, 0, 0).scale(fat)); for (const [i, s] of [[0, -1], [1, 1]]) glows.setMatrixAt(k * 2 + i, at(z, s * 15.05, 1.0));
    if (look.falls && k < bays) for (const s of [-1, 1]) if ((k + (s > 0 ? 1 : 0)) % 2 === 0) { falls.setMatrixAt(nf, at(z - space / 2, s * 15.45, 1.75, -s * Math.PI / 2)); lips.setMatrixAt(nf++, at(z - space / 2, s * 15.6, 3.2)); }
  }
  falls.count = lips.count = nf; for (const o of [ribs, falls, lips, glows]) { o.computeBoundingSphere(); o.receiveShadow = o !== falls && o !== glows; group.add(o); }
  const rings = new THREE.InstancedMesh(geos.tubeMouth, mats.portal, 2); rings.setMatrixAt(0, at(zs[0] + 0.55, 0, 0)); rings.setMatrixAt(1, at(zs[40] - 0.55, 0, 0)); rings.castShadow = rings.receiveShadow = true; rings.computeBoundingSphere(); group.add(rings);
  if (P(zMid, "sandy") < 0.6 && look.falls) {              // ivy hangs over both mouths, high above the road
    const N = 520, ivy = new THREE.InstancedMesh(geos.leaflet, mats.ivy, N * 2), r = rng(Math.round(-zMid)), tint = new THREE.Color(), e = new THREE.Euler(), size = new THREE.Vector3(); let n = 0;
    for (const [z, out] of [[zs[0], 1.2], [zs[40], -1.2]]) for (let v = 0; v < 26; v++) {
      const t = Math.PI * (0.06 + 0.88 * (v + r()) / 26), a = Math.cos(t) * (TUBE_W + 0.9), y = TUBE_WALL + Math.sin(t) * (TUBE_ARCH + 0.9), long = 0.6 + r() * (Math.abs(a) > 12.6 ? 3.2 : 1.1);
      for (let k = 0; k < 20; k++) { const f = k / 19; M.compose(new THREE.Vector3(...point(z + out * (0.95 + 0.15 * r()), a + (r() - 0.5) * 0.7 * (1 - f * 0.6), y + 0.35 - f * long)), Q.setFromEuler(e.set(r() * 0.9 - 0.3, r() * 6.28, r() * 6.28)), size.setScalar(0.8 + r() * 0.9)); ivy.setMatrixAt(n, M); ivy.setColorAt(n++, look.name === "Snowy Pass" ? tint.setHSL(0.92 + r() * 0.03, 0.75, 0.62 + r() * 0.2) : look.name === "Autumn Woods" ? tint.setHSL(0.02 + r() * 0.09, 0.8, 0.28 + r() * 0.18) : tint.setHSL(0.27 + r() * 0.07, 0.5, 0.16 + r() * 0.16)); }
    }
    ivy.count = n; ivy.castShadow = true; ivy.computeBoundingSphere(); group.add(ivy);
  }
  // lamps, and the warm light they throw on the road
  const lamp = new THREE.InstancedMesh(geos.tubeLamp, mats.tubeLamp, 40), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1);
  let n = 0;
  for (let z = zMid + TUNNEL - 4; z > zMid - TUNNEL && n < 39; z -= 8) for (const a of [-6, 6])
    lamp.setMatrixAt(n++, m.compose(new THREE.Vector3(...point(z, a, TUBE_WALL + TUBE_ARCH * Math.sqrt(1 - (a / TUBE_W) ** 2) - 0.12)), q.setFromAxisAngle(up, roadYaw(z)), one));
  lamp.count = n; lamp.computeBoundingSphere();
  const floor = (out) => { const g = ribbon(zMid + TUNNEL + 10, zMid - TUNNEL - 10, -RAIL, RAIL, 0.05), p = g.attributes.position, c = []; for (let k = 0; k < p.count; k++) { const into = smooth(-10, 0, TUNNEL - Math.abs(p.getZ(k) - zMid)); for (const v of out) c.push(v + (1 - v) * into); } g.setAttribute("color", new THREE.Float32BufferAttribute(c, 3)); return g; };      // out: what it comes to ten metres outside the mouths, where the daylight has taken over little by little
  const dim = mats.tubeShade.color, shade = new THREE.Mesh(floor([1 / dim.r, 1 / dim.g, 1 / dim.b]), mats.tubeShade), glow = new THREE.Mesh(floor([0, 0, 0]), mats.tubeGlow);
  shade.renderOrder = -2; glow.renderOrder = -1;                      // no sun in here, whatever the distance: first the shade, then the lamps' light
  group.add(lamp, shade, glow);
}

/* The leaves of each landscape: [how many, colour]; null keeps the tree's own green. Snowy Pass is all in blossom. (The colour is added to 4, which tells the
   shader to paint only the leaves with it, not the bark: see leafy() in scenery.js.) */
const LEAVES = {
  "Pine Forest": [[7, null], [2, "#8fb23c"], [1, "#4f8f5a"]], Lakeside: [[4, null], [3, "#a9c43e"], [2, "#dcc23c"], [1, "#6fb58a"]], "Hill Village": [[3, null], [3, "#fbf3e6"], [2, "#b893ea"], [1, "#cfd84a"]],
  "Coast Road": [[4, null], [2, "#5fb079"], [2, "#e2479c"], [1, "#9cc85a"]], "Desert Canyon": [[4, null], [2, "#c9a53a"]], "Snowy Pass": [[4, "#ff9dc6"], [3, "#ff7fb4"], [4, "#ffc9de"], [1, "#e8609f"]],
  "Autumn Woods": [[1, null], [3, "#d8421e"], [3, "#ee8a1c"], [3, "#f2c02a"], [2, "#a32a1c"]], "Highland Moor": [[4, null], [2, "#b85428"], [2, "#93953a"]], Savanna: [[4, null], [3, "#c9b43a"], [1, "#ff6a1e"]],
  "Island Causeway": [[4, null], [2, "#59b83a"], [1, "#ffb42c"], [1, "#ea3f58"]],
};
for (const l of Object.values(LEAVES)) { const all = l.reduce((n, a) => n + a[0], 0); for (const a of l) { a[0] /= all; if (a[1]) { const c = new THREE.Color(a[1]); a[1] = [4 + c.r, 4 + c.g, 4 + c.b]; } } }
/** The colour of one tree at z, or null for its own green. `luck` 0 to 1 picks it, the same every time you pass. */
const leafAt = (z, luck) => { for (const [n, c] of LEAVES[BIOMES[biomeIndex(z)].name] || []) if ((luck -= n) <= 0) return c; return null; };
const LEAFY = new Set(["conifer", "youngtree", "broadleaf", "bigtree", "sapling"]);
const groundAt = ground;
/** On the two maps: how much grass, rock and sand or gravel the ground shows. */
function landLook(x, z, rel, steep, out) {
  const hilly = way.hilly(z), bare = P(z, "bare"), side = x < 0 ? -1 : 1, n = vnoise(x / 23, z / 23) - 0.5, rx = Math.abs(Math.abs(x) - Math.abs(way.riverX(z, side))), bank = way.valley && x > 0 ? 0 : (1 - smooth(way.RIVER + 1, way.RIVER + 9, rx + n * 6)) * smooth(0.9, 1, hilly);
  const shore = (1 - hilly) * smooth(-1.2, -3.5, rel), rock = Math.max(smooth(0.2, 0.42, steep + n * 0.12), smooth(70, 130, rel + n * 50)) * (1 - shore), sand = Math.max(shore, P(z, "sandy") * (1 - rock * 0.6), bank * 0.55, bare * (0.55 + 0.35 * n) * (1 - rock)), stone = Math.max(rock * (1 - shore), bank * 0.45, bare * 0.35), grass = Math.max(0, 1 - sand - stone), all = grass + stone + sand;
  const loose = way.rough(z) * (1 - smooth(15, 27, Math.abs(across(x, z)) + n * 8)) * 0.92; const bed = x < roadX(z) ? (1 - smooth(54, 66, Math.abs(way.ford(z)) + n * 14)) * smooth(12, 15, Math.abs(across(x, z))) : 0; if (bed > 0) { out.push(grass / all * (1 - bed), stone / all * (1 - bed) + bed, sand / all * (1 - bed)); return; }      // the stream has washed its bed down to the rock
  out.push(grass / all * (1 - loose), stone / all * (1 - loose) + loose, sand / all * (1 - loose));
}
/** Its colour: drifts of flowers all over the valley's meadows, and clean white under ice. */
const DRIFTS = [[3.6, 0.95, 4.2], [2.3, 1.1, 5.0], [3.6, 2.4, 0.5], [3.1, 2.5, 4.0], [3.9, 1.0, 2.6], [1.5, 1.5, 4.8]];
function landTint(x, z, rel, steep, t, lt, grass, bare) {
  const out = [t.r * lt[0], t.g * lt[1], t.b * lt[2]], ice = iceAt(x, z, rel, steep), shade = 0.82 + 0.36 * vnoise(x / 37 + 3, z / 37), put = (c, k) => { for (let i = 0; i < 3; i++) out[i] += (c[i] - out[i]) * k; }; for (let i = 0; i < 3; i++) out[i] *= shade;
  if (way.valley && rel < 75) { const a = vnoise(x / 12 + 40, z / 17), k = smooth(0.5, 0.72, a) * 0.62 * grass * smooth(13, 20, Math.abs(x)) * (1 - smooth(45, 75, rel)); if (k > 0) put(DRIFTS[Math.floor(vnoise(x / 33 + 80, z / 41) * 7.99) % 6], k); }
  put([0.98, 0.93, 0.86], smooth(0.3, 0.8, bare) * 0.85);
  const dry = P(z, "bare") * way.hilly(z); if (dry > 0.05) { const a = vnoise(x / 83 + 11, z / 71), b = vnoise(x / 47 + 60, z / 53 + rel / 40); put([1.22, 0.92, 0.66], dry * 0.7 * smooth(0.55, 0.8, a)); put([0.74, 0.66, 0.7], dry * 0.75 * smooth(0.5, 0.72, b)); put([0.95, 0.95, 0.94], dry * 0.6 * smooth(0.62, 0.35, a) * smooth(0.55, 0.3, b)); }      // ochre, purple and grey rock lie side by side in the high desert
  if (x < roadX(z)) { const bed = (1 - smooth(50, 64, Math.abs(way.ford(z)))) * smooth(12, 15, Math.abs(across(x, z))); if (bed > 0) put([0.42, 0.41, 0.4], bed); } if (ice > 0) put([1, 1, 1], ice); return out;
}
/** Ice and snow on the tops: low down on the great mountains across the river, only on the highest tops by the road. */
function iceAt(x, z, rel, steep) {
  const icy = P(z, "icy"); if (icy <= 0) return 0; const over = way.valley && x < way.riverX(z), line = way.valley ? (over ? 34 : 120) : 215 - 105 * icy, n = (vnoise(x / 31 + 9, z / 31) - 0.5) * 46;
  const top = smooth(line, line + 42, rel + n) * icy * (1 - smooth(0.5, 0.75, steep) * 0.55), drift = P(z, "drift"); if (drift <= 0) return top;
  const f = way.ford(z), stream = Math.abs(f) < 66 && x < roadX(z) ? 0.25 : 1; return Math.max(top, drift * (1 - 0.6 * smooth(0.14, 0.42, steep)) * (0.72 + 0.4 * vnoise(x / 19 + 50, z / 19)) * stream);      // it lies thick on the flat and thins out where the slope steepens
}
/** On the two maps the deodars come from lands.js; the scanned trees are the leafy share of the wood. */
const leafy = (z) => { const f = BIOMES[biomeIndex(z)].forest || {}, all = Object.values(f).reduce((a, b) => a + b, 0); return all ? 1 - ((f.conifer || 0) + (f.youngtree || 0)) / all : 0; };
/* Where the ten landscapes' waterfalls stand: worked out for each piece of road by itself, so that the pieces beside it leave room for it too. */
const fallsAt = new Map(); let fallsFor = null;
function fallOf(i) {
  if (way) return null; if (fallsFor !== ROUTE) { fallsAt.clear(); fallsFor = ROUTE; } const key = i, known = fallsAt.get(key); if (known !== undefined) return known; let F = null; const r = rng(i * 57 + 1301), zMid = -(i + 0.5) * CHUNK;
  if (r() < P(zMid, "waterfall") * 2.4 && !tunnelIn(i) && !tunnelIn(i - 1) && !tunnelIn(i + 1) && !fallOf(i - 1)) for (let tries = 0; tries < 70 && !F; tries++) {      // (a hundred metres of water need a broad hillside: search on, asking a little less of it)
    const soft = tries > 26 ? 1 : 0, zc = zMid + (r() - 0.5) * (soft ? 110 : 60), side = r() < 0.5 ? -1 : 1, d = 40 + r() * (soft ? 62 : 46), at = (s, q) => { const z = zc - s, c = 1 / wide(z), t = -(roadX(z - 1) - roadX(z + 1)) / 2; return [roadX(z) + side * c * q, z - side * c * t * q]; }, h = (s, q) => tenGround(...at(s, q));
    const feet = [-48, -24, 0, 24, 48].map((s) => h(s, d)), low = Math.min(...feet), high = Math.max(...feet), behind = [-40, 0, 40].map((s) => h(s, d + 34)).reduce((a, b) => a + b) / 3, road = roadY(zc);
    if (low < road - 2.2 || high - low > 13 + 15 * soft || !soft && behind < high + 5 || [-45, 0, 45].some((s) => h(s, d - 14) < road - 2.2)) continue;
    F = { d, side, zc, at, foot: (s) => landAt(...at(s, d - 1)) - 0.4, top: high + Math.max(20, Math.min(34, behind - high + 7)), back: 26, pool: 15, dir: r() < 0.5 ? -1 : 1, noise: vnoise, seed: i * 13 + 5, tint: P3(zc, "rockTint"), snow: P(zc, "snow") };
  }
  if (fallsAt.size > 400) fallsAt.clear(); fallsAt.set(key, F); return F;
}
/** Is it in the water, or under the rock, of a waterfall? */
function inFall(x, z, room = 0) {
  if (way) return false; const c = Math.floor(-z / CHUNK), a = across(x, z);
  for (let i = c - 1; i <= c + 1; i++) { const F = fallOf(i); if (F && Math.abs(z - F.zc) < 74 + room && a * F.side > F.d - F.pool - 3 - room && a * F.side < F.d + 34) return true; } return false;
}
function* buildChunk(i) {
  const group = new THREE.Group();
  // Solid things the car can't drive through (circles {x,z,r} and boxes {x,z,hw,hd,yaw}), and sights Journey looks for.
  const solid = [], wonders = [];
  group.userData.solid = solid; group.userData.wonders = wonders; group.userData.later = []; group.userData.props = []; group.userData.things = [];
  const coming = (kind, n) => PACKED && n > 0 && !pieces[kind] && SCENERY_KINDS.includes(kind);
  const addSolid = (c) => {
    const off = Math.abs(across(c.x, c.z)) - ROAD_W / 2;
    c.r = Math.min(c.r, off - 2.5);
    if (c.r >= 0.2) solid.push(c);
  };
  const z0 = -i * CHUNK, z1 = -(i + 1) * CHUNK, zMid = (z0 + z1) / 2, midX = landMid(zMid);
  const r = rng(i * 31 + 7);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), v = new THREE.Vector3(), col = new THREE.Color();

  // Terrain
  const tg = new THREE.PlaneGeometry(LAND_W, CHUNK, LAND_NX, LAND_NZ).rotateX(-Math.PI / 2);
  const p = tg.attributes.position, colors = [], splat = [], snowA = [], reliefs = [];
  const tint = new THREE.Color(), dryTint = new THREE.Color("#d8c08a");
  for (let k = 0; k < p.count; k++) {
    const z = p.getZ(k) + zMid, rim = LAND_W / 2 - 52, mid = roadX(z), x = way ? p.getX(k) + midX : Math.max(mid - rim, Math.min(mid + rim, p.getX(k) + midX)), h = groundAt(x, z);      // the land ends a fixed way off the road, not off the middle of this piece: so the skyline runs on without a notch from one piece to the next
    p.setXYZ(k, x, h, z); if (k % 128 === 127) yield;
  }
  const gridY = (a, b) => p.getY(b * (LAND_NX + 1) + a), drawn = (x, z) => (z > z0 || z < z1 ? landAt(x, z) : onGrid(gridY, x, z, midX, zMid)), whole = (x, z) => way.ground(x, z, () => tenGround(x, z), true), ground = (x, z) => (way && way.onBank(x, z) ? Math.max(whole(x, z), drawn(x, z)) + 0.03 : drawn(x, z));      // from here on: the land as drawn
  yield; tg.computeVertexNormals();
  const nrm = tg.attributes.normal;
  const look = (x, y_, z, up, colors, splat, snowA, reliefs) => {
    const rel = y_ - landY(z), steep = 1 - up;
    const rock = Math.max(smooth(0.12, 0.3, steep), smooth(22, 45, rel)) * (1 - smooth(-1.2, -3.5, rel));   // steep slopes and high ground
    const sand = Math.min(1 - rock * 0.6, Math.max(smooth(-1.2, -3.5, rel), P(z, "sandy")));                // shores; whole deserts
    const grass = Math.max(0, 1 - sand - rock);
    if (way) landLook(x, z, rel, steep, splat); else splat.push(grass, rock, sand);
    reliefs.push(smooth(0.35, 0.9, way ? splat.at(-2) : rock / Math.max(1e-3, grass + rock + sand)) * smooth(26, 60, way ? Math.abs(across(x, z)) : Math.abs(x - roadX(z)) / wide(z)) * smooth(0, 18, Math.min(z0 - z, z - z1)) * 2.2);
    const lt = P3(z, "tint");
    tint.setRGB(1, 1, 1).lerp(dryTint, smooth(-2, 16, rel) * (way ? 0.08 : 0.35) * (0.5 + 0.5 * Math.sin(x * 0.02 + z * 0.013)));   // drier, yellower grass up the hills
    if (way) { const w = landTint(x, z, rel, steep, tint, lt, splat.at(-3), way.hilly(z) > 0.9 && P(z, "bare") < 0.5 ? splat.at(-2) : 0); colors.push(w[0], w[1], w[2]); } else colors.push(tint.r * lt[0], tint.g * lt[1], tint.b * lt[2]);
    snowA.push(way ? iceAt(x, z, rel, steep) : P(z, "snow") * (1 - smooth(0.3, 0.55, steep) * 0.6));          // snow everywhere but the steepest rock
  };
  for (let k = 0; k < p.count; k++) { if (k % 96 === 95) yield; look(p.getX(k), p.getY(k), p.getZ(k), nrm.getY(k), colors, splat, snowA, reliefs); }
  tg.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  tg.setAttribute("splat", new THREE.Float32BufferAttribute(splat, 3));
  tg.setAttribute("relief", new THREE.Float32BufferAttribute(reliefs, 1));
  tg.setAttribute("snow", new THREE.Float32BufferAttribute(snowA, 1));
  const terrain = new THREE.Mesh(tg, mats.terrain);
  terrain.receiveShadow = true; terrain.renderOrder = 5;
  group.add(terrain);
  if (way) for (const c of way.canals) for (const q of [0, 1]) {      // beside a canal the land is drawn anew, finer and with room for the water
    const turn = (Math.floor(-z0 / way.around) + q) * way.around, a = c.a - turn, b = c.b - turn, net = a + 20 > z1 && b - 20 < z0 && bankNet(way, c, a, b, z0, z1, whole, drawn); if (!net) continue; yield;
    const bg = new THREE.BufferGeometry(), n = net.pos.length / 3, L4 = [[], [], [], []], uv = []; bg.setAttribute("position", new THREE.Float32BufferAttribute(net.pos, 3)); bg.setIndex(net.idx); bg.computeVertexNormals(); const up = bg.attributes.normal;
    for (let k = 0; k < n; k++) { const x = net.pos[k * 3], z = net.pos[k * 3 + 2]; look(x, net.pos[k * 3 + 1], z, up.getY(k), ...L4); uv.push((x - midX) / LAND_W + 0.5, (z0 - z) / CHUNK); if (k % 96 === 95) yield; }
    [["color", 3], ["splat", 3], ["snow", 1], ["relief", 1]].forEach(([name, size], k) => bg.setAttribute(name, new THREE.Float32BufferAttribute(name === "relief" ? L4[k].map(() => 0) : L4[k], size))); bg.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    const bank = new THREE.Mesh(bg, mats.terrain); bank.receiveShadow = true; bank.renderOrder = 5; group.add(bank);
  }

  // Grass tufts along both verges, thinning out away from the road; none on sand, rock, water or tarmac.
  {
    const N = FULL_DETAIL ? 14000 : LOW_MEM ? 5000 : 9000, tufts = [];
    const share = Math.max(0, Math.min(1.4, P(zMid, "grassN")));
    let n = 0;
    for (let k = 0; k < N * 3 && n < N; k++) {
      if (k % 128 === 127) yield;
      const z = z0 + (z1 - z0) * r(), side = r() < 0.5 ? -1 : 1, off = ROAD_W / 2 + 0.7 + Math.pow(r(), 2.2) * 45;
      const x = roadX(z) + side * wide(z) * off, h = ground(x, z), rel = h - landY(z);
      if (way ? rel > 45 || way.hilly(z) < 0.95 && rel < -1 || way.inRiver(x, z) || lay?.taken(x, z, 0.2) || inHill(x, z) : rel < -1.0 || rel > 20 || inHill(x, z) || inFall(x, z)) continue;                                                // shore, lake, sea, high rock
      if (Math.abs(ground(x + 1.5, z) - h) > 0.9 || Math.abs(ground(x, z + 1.5) - h) > 0.9) continue;   // too steep
      if (P(z, "village") > 0.5 && off > 9) continue;                                      // gardens stop at the houses
      const sc = 0.7 + r() * 0.8, low = off > RAIL && off < FENCE + 14 ? 0.36 : 1;                          // kept short where the animals walk, so they can be seen
      q.setFromAxisAngle(v.set(0, 1, 0), r() * Math.PI * 2);
      m4.compose(v.set(x, h - 0.03, z), q, s.set(sc * (low < 1 ? 0.7 : 1), sc * (0.8 + r() * 0.5) * low, sc * (low < 1 ? 0.7 : 1)));
      const gh = P3(z, "grassHSL");
      col.setHSL(gh[0] + r() * 0.06, gh[1] + r() * 0.2, gh[2] + r() * 0.25);
      tufts.push([m4.clone(), col.clone(), z]); n++;
    }
    tufts.length = Math.round(n * Math.min(1, share));
    const grass = new THREE.Group(), plots = Array.from({ length: 8 }, () => []);                        // in eight plots along the road, so those out of sight cost nothing
    for (const t of tufts) plots[Math.min(7, Math.floor((z0 - t[2]) / CHUNK * 8))].push(t);
    for (const list of plots) {
      if (!list.length) continue; yield;
      const im = new THREE.InstancedMesh(geos.grass, mats.grass, list.length);
      list.forEach(([mm, c], i) => { im.setMatrixAt(i, mm); im.setColorAt(i, c); });
      im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere.radius += 1; im.userData.keep = im.userData.tufts = true;
      im.userData.lod = { near: geos.grass, far: geos.grassFar, c: im.boundingSphere.center.clone(), at: 0 }; lodMeshes.add(im);
      im.layers.set(1);                          // seen by the main view and the mirror only, not in small reflections
      grass.add(im);
    }
    group.add(grass);
    // and on the hillsides: longer grass in thick bunches that leans with the slope, up to where the ground is bare rock (its own throws of the dice, so all else stays where it was)
    if (share > 0.05) {
      const own = rng(i * 131 + 17), most = Math.round((LOW_MEM ? 2400 : FULL_DETAIL ? 5000 : 3600) * Math.min(1, share)), up = new THREE.Vector3(), lean = new THREE.Quaternion(), banks = [[], []];
      for (let k = 0, got = 0; k < most * 4 && got < most; k++) {
        if (k % 64 === 63) yield;
        const z = z0 + (z1 - z0) * own(), side = own() < 0.5 ? -1 : 1, off = RAIL + 3 + Math.pow(own(), 1.15) * 135, x = roadX(z) + side * wide(z) * off; if (Math.abs(x - midX) > LAND_W / 2 - 6) continue;
        const h = ground(x, z), rel = h - landY(z), gx = (ground(x + 1.5, z) - ground(x - 1.5, z)) / 3, gz = (ground(x, z + 1.5) - ground(x, z - 1.5)) / 3, steep = Math.hypot(gx, gz);
        if (steep < 0.14 || steep > 1.35 || rel < 1 || rel > 95 || own() > 1.25 - steep * 0.55 || inHill(x, z) || (way ? way.hilly(z) < 0.95 && rel < -1 || way.inRiver(x, z) || lay?.taken(x, z, 0.4) || Math.abs(across(x, z)) < RAIL + 2 : inFall(x, z)) || P(z, "village") > 0.5 && off < 40 || Math.max(P(z, "snow"), P(z, "sandy")) > 0.35) continue;
        const sc = (1.2 + own() * 1.3) * Math.min(1.5, 0.85 + off / 90), gh = P3(z, "grassHSL");
        q.setFromAxisAngle(v.set(0, 1, 0), own() * Math.PI * 2).premultiply(lean.setFromUnitVectors(UP, up.set(-gx * 0.6, 1, -gz * 0.6).normalize()));
        m4.compose(v.set(x, h - 0.05, z), q, s.set(sc * 1.25, sc * (0.7 + own() * 0.4), sc * 1.25)); col.setHSL(gh[0] + own() * 0.06, gh[1] + own() * 0.2, gh[2] + own() * 0.22);
        banks[z0 - z < CHUNK / 2 ? 0 : 1].push([m4.clone(), col.clone()]); got++;
      }
      const hill = new THREE.Group(); for (const list of banks) {
        if (!list.length) continue; yield; const im = new THREE.InstancedMesh(geos.grass, mats.grass, list.length); list.forEach(([mm, c], j) => { im.setMatrixAt(j, mm); im.setColorAt(j, c); });
        im.receiveShadow = true; im.computeBoundingSphere(); im.boundingSphere.radius += 2; im.userData.keep = im.userData.tufts = true; im.layers.set(1);
        im.userData.lod = { near: geos.grass, far: geos.grassFar, c: im.boundingSphere.center.clone(), at: -30 }; lodMeshes.add(im); hill.add(im);
      }
      group.add(hill); group.userData.hillGrass = hill;
    }
    group.userData.grass = grass;
  }

  yield;
  // Road with edge lines and centre dashes
  const road = new THREE.Mesh(ribbon(z0, z1, -ROAD_W / 2, ROAD_W / 2, 0.02), mats.road);
  road.receiveShadow = true; road.userData.roadFlat = true; road.renderOrder = 4;       // after what stands on it, so covered ground is never worked out
  group.add(road);
  yield; buildSigns(group, z0, z1); yield;
  const shoulderMat = mats.shoulder.clone();        // gravel in this landscape's colour: red dust in the desert, snow on the pass
  shoulderMat.color.multiply(new THREE.Color(...P3(zMid, "shoulder")));
  shoulderMat.userData.chunkOwned = true;
  const sh = new THREE.Mesh(mergeGeometries([ribbon(z0, z1, -ROAD_W / 2 - 1.3, -ROAD_W / 2, 0.0), ribbon(z0, z1, ROAD_W / 2, ROAD_W / 2 + 1.3, 0.0)]), shoulderMat);      // loose gravel where the tarmac ends, before the grass
  sh.receiveShadow = true;
  group.add(sh);
  yield; const lines = [], dashes = [];                                                        // every painted line of one stretch goes into one shape
  lines.push(ribbon(z0, z1, -ROAD_W / 2 + 0.25, -ROAD_W / 2 + 0.4, 0.04));
  lines.push(ribbon(z0, z1, ROAD_W / 2 - 0.4, ROAD_W / 2 - 0.25, 0.04));
  for (const a of [-0.18, 0.06]) dashes.push(ribbon(z0, z1, a, a + 0.12, 0.04));                  // double line between the two directions
  for (const e of [-1, 1]) for (const k of [1, 2]) { const a = e * (0.2 + k * LANE_W); lines.push(ribbon(z0, z1, a - 0.07, a + 0.07, 0.04, (z) => Math.floor((way ? way.along(z) + 0.05 : -z) / 4) % 3 === 0)); }      // broken white lines between the lanes of each side
  group.add(new THREE.Mesh(mergeGeometries(lines), mats.line), new THREE.Mesh(mergeGeometries(dashes), mats.dash));
  yield; buildRails(group, z0, z1); yield;
  if (tunnelIn(i)) { buildTunnel(group, zMid); yield; }
  { const p = lakes.length ? lakeNear(lakes, zMid, CHUNK / 2 + 126) : null; if (p) { yield* buildLake(p, group, z0, z1, { ...lakeWorld, ground: (x, z) => globalGround(x, z), drawn, water: mats.water, gravel: mats.gravel, solid, yaw: roadYaw }); const own = { ...p }; if (!p.cinema && p.c <= z0 && p.c > z1) whenGreen(group, () => stockLake(lands, own, group, rng(i * 7 + 3))); } }

  // Lake (left) and sea (right)
  const addWater = (side, far, lift) => {
    const at = (z) => { const dx = roadX(z - 0.5) - roadX(z + 0.5), len = Math.hypot(dx, 1); const B = way?.span(z), dip = B?.b ? (B.b.gorge ? Math.max(1.3, landY(z) - 3 - B.b.wl + 1.5) : 1.3) * (1 - smooth(B.b.hb - 25, B.b.hb + 45, Math.abs(B.d))) : 0; return { x: roadX(z), y: landY(z) - dip, nx: 1 / len, nz: dx / len }; };      // under a bridge lies its own water
    const sheet = new THREE.Mesh(waterSheet(z0, z1, side, ROAD_W / 2 + 3.7, far, lift, at, (x, z, y) => (Math.abs(x - midX) > LAND_W / 2 - 8 ? 9 : y - ground(x, Math.min(z0, Math.max(z1, z))))), mats.water);
    sheet.renderOrder = -0.5; group.add(sheet);
  };
  if (maxP(z0, z1, "lakeL") > 0) addWater(-1, 900, -3);
  if (maxP(z0, z1, "seaR") > 0) addWater(1, 1200, -4);
  if (maxP(z0, z1, "seaL") > 0) addWater(-1, 1200, -4);

  yield; const village = maxP(z0, z1, "village");
  const underwater = (x, z) => inHill(x, z) || (way ? way.inRiver(x, z) || !!lay?.taken(x, z, 2.2) || way.hilly(z) < 0.95 && ground(x, z) < landY(z) - 2.6 : ground(x, z) < roadY(z) - 2.6 || inFall(x, z));      // nothing grows or stands there (nor inside a tunnel's hill)
  // The village square: chosen first, so houses, trees and rocks all keep clear of its fountain
  let square = null;
  if (P(zMid, "fountain") > 0.6) {
    const z = zMid + (r() - 0.5) * 80, side = r() < 0.5 ? -1 : 1, x = roadX(z) + side * wide(z) * (ROAD_W / 2 + 9 + r() * 4);
    if (!underwater(x, z)) square = { x, z };
  }
  const inSquare = (x, z) => square && Math.hypot(x - square.x, z - square.z) < 9;

  /** Places copies of a whole Poly Haven prop. spots: [x, y, z, yaw, scale]. */
  const props = (kind, spots) => {
    if (coming(kind, spots.length)) { group.userData.later.push({ kind, run: () => props(kind, spots) }); return; }
    const list = pieces[kind];
    if (!list || !spots.length) return;
    const per = list.map(() => []);
    spots.forEach((sp, j) => per[j % list.length].push(sp));
    if (PACKED && kind !== "barrier") {                              // each copy in the shape whose details are just under a dot from here (Crowd)
      list.forEach((piece, k) => {
        const n = per[k].length; if (!n) return; const m = new Float32Array(n * 16), c = new Float32Array(n * 3).fill(1);
        per[k].forEach(([x, y, z, yaw, sc], j) => m4.compose(s.set(x, y, z), q.setFromAxisAngle(v.set(0, 1, 0), yaw), v.set(sc, sc, sc)).toArray(m, j * 16));
        for (const part of piece.parts) group.userData.props.push({ part, n, m, c, shadow: part.mat !== GLOW, exact: true });
      });
    } else {
    const run = kind === "barrier" ? 16 : 1e9;                     // a barrier row comes in 25 m sections
    list.forEach((piece, k) => {
      for (let a = 0; a < per[k].length; a += run) {
        const spotsHere = per[k].slice(a, a + run);
        for (const part of piece.parts) {
          const im = new THREE.InstancedMesh(part.geo, part.mat, spotsHere.length);
          spotsHere.forEach(([x, y, z, yaw, sc], j) => {
            q.setFromAxisAngle(v.set(0, 1, 0), yaw);
            im.setMatrixAt(j, m4.compose(s.set(x, y, z), q, v.set(sc, sc, sc))); if (PACKED) im.setColorAt(j, WHITE);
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
    }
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
      else if (!seaSide(side) && nP < 32 && !openAt(z, side, 1.5)) {
        m4.makeTranslation(roadX(z) + side * wide(z) * (ROAD_W / 2 + 1.2), roadY(z), z);
        posts.setMatrixAt(nP, m4); refl.setMatrixAt(nP, m4); nP++;
      }
    }
  }
  posts.count = refl.count = nP;
  posts.userData.thin = refl.userData.thin = true;
  posts.castShadow = true;
  group.add(posts, refl);
  props("lamp", lamps);
  if (lamps.length) group.add(streetPools(lamps.map(([x, , z]) => { const side = Math.sign(roadX(z) - x), px = x + side * 3; return [px, roadY(z), z]; })));

  // The wider forest — dense in the forest, sparse in the village, none in water.
  // Each tree is a picture of a real Poly Haven conifer on two crossed cards (see buildImpostors).
  const nTrees = Math.round(P(zMid, "trees") * (way ? 0.55 * leafy(zMid) : 1)), nMountain = way ? 0 : Math.round(P(zMid, "mtnTrees") * 1.5 * (LOW_MEM ? 0.5 : 1)), treeTint = P3(zMid, "treeTint");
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
    if (!small) {                                               // no branch over the tarmac
      const g = kinds[pick].geo; if (g && !g.boundingBox) g.computeBoundingBox();
      const need = RAIL + 0.5 + (g ? g.boundingBox.max.x : kinds[pick].hw) * sc * broad; if (Math.abs(across(x, z)) < need) { if (way) return; x = roadX(z) + Math.sign(across(x, z)) * wide(z) * need; }
    }
    (small ? perFar : perTree)[pick].push([new THREE.Matrix4().compose(new THREE.Vector3(x, ground(x, z) - 0.3, z), q.clone(), new THREE.Vector3(sc * broad, sc * stretch, sc * broad)), shade, leafAt(z, (shade * 57.31) % 1)]);
    addSolid({ x, z, r: 0.3 + 0.2 * sc * broad });                  // its trunk
  };
  yield; for (let t = 0; t < nTrees; t++) {                           // woods near the road
    if (t % 24 === 23) yield;
    const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1;
    const x = roadX(z) + side * wide(z) * (ROAD_W / 2 + 40 + Math.pow(r(), 1.4) * 160);
    if (underwater(x, z) || inSquare(x, z) || way && Math.abs(across(x, z)) < RAIL + 5) { r(); continue; }
    plant(x, z, false);
  }
  for (let t = 0; t < nMountain; t++) {
    if (t % 24 === 23) yield;
                           // dense forest up the mountainsides, thinning out towards the rocky tops
    const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1, d = 60 + r() * 250, x = roadX(z) + side * wide(z) * (ROAD_W / 2 + d);
    const h = ground(x, z), rel = h - roadY(z), slope = Math.abs(ground(x + 3, z) - h) + Math.abs(ground(x, z + 3) - h);
    if (underwater(x, z) || slope > 7.5 || rel > 105 + 30 * P(z, "snow") || r() > 1.3 - rel / 130) continue;   // not on sheer rock, thinning towards the tops
    plant(x, z, true);
  }
  yield; if (cardSheet) for (const [list, shadow] of [[perTree, true], [perFar, false]]) {
    const trees = list.flatMap((l, k) => l.map(([mm, shade, leaf]) => [kinds[k], mm, leaf ? new THREE.Color(...leaf) : new THREE.Color(...treeTint).multiplyScalar(0.75 + shade * 0.35)]));   // landscape colour, each tree a little brighter or darker
    if (trees.length) group.add(forest(trees, cardSheet, shadow));
  } else for (const [list, shadow] of [[perTree, true], [perFar, false]]) kinds.forEach((kind, k) => {
    if (!list[k].length) return;
    const im = new THREE.InstancedMesh(kind.geo, kind.mat, list[k].length);
    list[k].forEach(([mm, shade, leaf], j) => { im.setMatrixAt(j, mm); im.setColorAt(j, leaf ? col.setRGB(...leaf) : col.setRGB(...treeTint).multiplyScalar(0.75 + shade * 0.35)); });   // landscape colour, each tree a little brighter or darker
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
  const chance = r;
  const scatter = (kind, n, near, far, lo, hi, sink = 0, tilt = 0, opts = {}, r = chance) => {
    if (coming(kind, n)) {                                    // not here yet: note the throws of the dice, so everything lands exactly where it would have
      const dice = Array.from({ length: n * 8 }, chance); let at = 0;
      group.userData.later.push({ kind, run: () => scatter(kind, n, near, far, lo, hi, sink, tilt, opts, () => dice[at++]) }); return;
    }
    const into = HEAVY.has(kind) ? hero : detail;
    const list = pieces[kind];
    if (!list || n <= 0) return;
    const per = list.map(() => []);
    for (let t = 0; t < n; t++) {
      const z = z0 - r() * CHUNK, coin = r() < 0.5 ? -1 : 1; let d = near + Math.pow(r(), 1.4) * (far - near);
      const side = opts.seaSide ? (P(z, "seaR") >= P(z, "seaL") ? (P(z, "seaL") > 0.5 ? coin : 1) : -1) : coin;
      const sc = lo + r() * (hi - lo), pick = Math.floor(r() * list.length), reach = pieceRadius(list[pick]) * sc;
      d = Math.max(d, RAIL - ROAD_W / 2 + 0.2 + reach);                                        // everything stays wholly behind the barrier, tree crowns too
      const x = roadX(z) + side * wide(z) * (ROAD_W / 2 + d);
      const yaw = opts.alongRoad ? roadYaw(z) + Math.PI / 2 + (r() - 0.5) * 0.4 + (coin > 0 ? Math.PI : 0) : r() * Math.PI * 2;   // long cliffs run beside the road
      q.setFromEuler(new THREE.Euler((r() - 0.5) * tilt, yaw, (r() - 0.5) * tilt));
      if ((!opts.wet && underwater(x, z)) || inSquare(x, z)) continue;
      if (way && (Math.abs(across(x, z)) < RAIL + 0.3 + reach || lay?.taken(x, z, Math.min(5, reach + 0.4)))) continue;
      let y = opts.wet ? Math.max(ground(x, z), roadY(z) - 4) : ground(x, z);
      if (LEANS.has(kind)) {                                  // on a slope a stone lies with the slope and is bedded in, or its lower half would hang in the air
        const rad = Math.max(1, pieceRadius(list[pick]) * sc * 0.7), gx = (ground(x + rad, z) - ground(x - rad, z)) / (2 * rad), gz = (ground(x, z + rad) - ground(x, z - rad)) / (2 * rad), steep = Math.min(1.5, Math.hypot(gx, gz));
        if (steep > 0.75) continue;                           // too steep for a loose stone to lie on
        if (steep > 0.08) { q.premultiply(leanQ.setFromUnitVectors(UP, leanV.set(-gx, 1, -gz).normalize())); }
      }
      if (ROCKY_KINDS.has(kind)) y -= overhang(list[pick], x, y, z, q, sc, opts.wet ? (a, b) => Math.max(ground(a, b), roadY(b) - 4) : ground);
      per[pick].push([new THREE.Matrix4().compose(new THREE.Vector3(x, y - sink * sc, z), q.clone(), new THREE.Vector3(sc, sc, sc)), (LEAFY.has(kind) && leafAt(z, Math.abs(x * 7.31 + z * 3.17) % 1)) || (opts.tint ? P3(z, opts.tint) : null)]);
      const cr = colliderRadius(kind, list[pick], sc);
      if (cr) addSolid({ x, z, r: cr });
    }
    list.forEach((piece, k) => {
      const n = per[k].length; if (!n) return;
      if (PACKED) {                                                     // drawn together with all others of its kind (Crowd)
        const m = new Float32Array(n * 16), c = new Float32Array(n * 3).fill(1);
        per[k].forEach(([mm, tint], j) => { mm.toArray(m, j * 16); if (tint) col.setRGB(...tint).toArray(c, j * 3); });
        for (const part of piece.parts) group.userData.things.push({ part, n, m, c, low: LOW_LYING.has(kind), shadow: !HEAVY.has(kind), hero: HEAVY.has(kind) });
        return;
      }
      for (const part of piece.parts) {
        const im = new THREE.InstancedMesh(part.geo, part.mat, n);
        per[k].forEach(([mm, tint], j) => { im.setMatrixAt(j, mm); if (tint) im.setColorAt(j, col.setRGB(...tint)); });
        im.computeBoundingSphere();
        if (LOW_LYING.has(kind)) im.layers.set(1);
        im.castShadow = FULL_DETAIL || !HEAVY.has(kind);   // the laptop version skips shadows from the heaviest models
        im.receiveShadow = true;
        into.add(im);
      }
    });
  };
  yield; scatter("rock", n("rock"), 4.5, 70, 1.2, 3.2, 0.15, 0.4, { tint: "rockTint" });
  yield; scatter("boulder", n("boulder"), 7, 90, 1.2, 2.6, 0.2, 0.3, { tint: "rockTint" });
  yield; scatter("log", n("log"), 5.5, 40, 1, 1.4, 0.1);
  yield; scatter("bush", n("bush"), 1.5, 50, 1.6, 3, 0.05, 0, { tint: "leafTint" });
  yield; scatter("fern", n("fern"), 1.2, 32, 1.3, 2.2, 0, 0, { tint: "leafTint" });
  yield; scatter("sapling", n("sapling"), 5, 40, 3.5, 6, 0, 0, { tint: "treeTint" });
  // Full-size Poly Haven trees, cliffs and rock shelves (real-world scale)
  yield; scatter("conifer", n("conifer"), 7, 45, 0.85, 1.15, 0.02, 0, { tint: "treeTint" });
  yield; scatter("youngtree", n("youngtree"), 6.5, 40, 0.8, 1.2, 0.02, 0, { tint: "treeTint" });
  yield; scatter("broadleaf", n("broadleaf"), 7, 50, 1, 1.6, 0.02, 0, { tint: "leafTint" });
  yield; scatter("coastrock", n("coastrock"), 10, 80, 0.8, 1.2, 0.3, 0, { seaSide: true, wet: true });
  yield; scatter("cliff", n("cliff"), 55, 130, 0.9, 1.3, 0.3, 0, { seaSide: true, wet: true, alongRoad: true });
  yield; scatter("cliff", n("canyonCliff"), 24, 70, 0.8, 1.2, 0.25, 0, { alongRoad: true, tint: "rockTint" });   // canyon walls
  yield; scatter("wildflower", n("wildflower"), 1, 28, 1.1, 1.8);
  yield; scatter("shrub2", n("shrub2"), 1.5, 40, 1, 1.7, 0.03, 0, { tint: "leafTint" });
  yield; scatter("moss", n("moss"), 2, 30, 1.2, 2.2, 0.02);
  yield; scatter("succulent", n("succulent"), 1.5, 30, 1, 1.7);
  yield; scatter("stump", n("stump"), 5.5, 40, 1, 1.3, 0.05);
  yield; scatter("deserttree", n("deserttree"), 8, 60, 0.9, 1.3, 0.02, 0, { tint: "leafTint" });
  yield; scatter("bigtree", n("bigtree"), 10, 70, 0.9, 1.25, 0.02, 0, { tint: "leafTint" });
  yield; scatter("palm", n("palm"), 7, 45, 1.1, 1.6, 0.02);
  yield; scatter("rockface", n("rockface"), 30, 95, 0.8, 1.2, 0.3, 0, { tint: "rockTint" });

  yield;
  // Flowers in clumps along the verges and across the meadows
  {
    const want = Math.round(P(zMid, "flowers") * (LOW_MEM ? 0.5 : 1));
    if (want > 0) {
      const heads = new THREE.InstancedMesh(geos.flowerHead, mats.flowerHead, want), stems = new THREE.InstancedMesh(geos.flowerStem, mats.flowerStem, want);
      let nF = 0;
      for (let tries = 0; tries < want && nF < want; ) {
        const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1, off = ROAD_W / 2 + 1.2 + Math.pow(r(), way?.valley ? 1.15 : 1.6) * (way?.valley && side < 0 ? 80 : 38);
        const set = FLOWERS[BIOMES[biomeIndex(z)].flowerSet || "meadow"], clump = 6 + Math.floor(r() * 10), base = Math.floor(r() * set.length);
        tries += clump; if (tries % 64 < clump) yield;
        for (let c = 0; c < clump && nF < want; c++) {
          const zz = z + (r() - 0.5) * 2.4, x = roadX(zz) + side * wide(zz) * off + (r() - 0.5) * 2.4, h = ground(x, zz);
          if ((way ? way.inRiver(x, zz) || lay?.taken(x, zz, 0.2) || way.hilly(zz) < 0.95 && h - roadY(zz) < -1 : h - roadY(zz) < -1 || inFall(x, zz)) || inHill(x, zz) || Math.abs(across(x, zz)) < ROAD_W / 2 + 0.8) continue;
          const sc = (0.7 + r() * 0.8) * (way?.valley ? 1.9 : 1);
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

  yield;
  // Waterfalls: a broad cliff stands out of the mountainside, and the water comes down over the whole breadth of it into a pool
  const F = fallOf(i);
  if (F) {
    const cliff = yield* buildFall(F, mats.waters, mats.fallRock), foot = F.at(0, F.d); group.add(cliff);
    for (let s = -54; s <= 54; s += 12) { const [x, z] = F.at(s, F.d + 9); solid.push({ x, z, r: 8 }); }
    wonders.push({ type: "waterfall", x: foot[0], y: (F.top + F.foot(0)) / 2, z: foot[1], r: 50 });
    const pool = new THREE.Mesh(sheet(7, 36, (k, j) => { const e = j / 18 - 1, s = e * (FALL_W / 2 + 4), q = k / 7, [x, z] = F.at(s, footOf(F, s) + 0.5 - q * F.pool), drop = Math.abs(ground(x + 2, z) - ground(x - 2, z)) / 4; return { p: [x, ground(x, z) + 0.3, z], u: s, v: q * F.pool, foam: Math.min(1, 1 - 0.65 * q + drop * 0.5), edge: Math.min(1, (1 - Math.abs(e)) * 8, (1 - q) * 3), deep: 0.6 }; }, 2.6), mats.waters.flow); pool.renderOrder = 6; pool.receiveShadow = true; group.add(pool);
    // the river it feeds runs off beside the road, narrowing as it goes; it never lies across a steep slope
    const off = F.d - F.pool * 0.55, steps = 30, rows = []; for (let k = 0; k <= steps; k++) { const s = F.dir * (30 + k * 4), half = 6.5 * (1 - 0.45 * k / steps), mid = off + Math.sin(k * 0.35 + F.seed) * 1.6, a = F.at(s, mid - half), b = F.at(s, mid + half); if (Math.abs(ground(...a) - ground(...b)) > half * 0.8 || ground(...a) < roadY(a[1]) - 3) break; rows.push([s, mid, half]); }
    if (rows.length > 3) { const n = rows.length - 1, run = new THREE.Mesh(sheet(n, 6, (k, j) => { const [s, mid, half] = rows[k], e = j / 3 - 1, [x, z] = F.at(s, mid + e * half); return { p: [x, ground(x, z) + 0.3, z], u: e * half, v: k * 4, foam: 0.35, edge: Math.min(1, (1 - Math.abs(e)) * 3) * smooth(0, 3, n - k) * smooth(0, 2, k), deep: 0.65 }; }, 2.6), mats.waters.flow); run.renderOrder = 6; run.receiveShadow = true; group.add(run); }
  }

  yield;
  // Ice caps: great rock peaks off in the distance, their tops under snow and blue glacier ice
  for (let k = 0, nPk = Math.round(P(zMid, "peaks") * (0.5 + r())); k < nPk; k++) {
    const z = z0 - r() * CHUNK, side = r() < 0.5 ? -1 : 1, d = 220 + r() * 160, x = roadX(z) + side * d;
    const tall = 110 + r() * 110, R = 70 + r() * 60, low = Math.min(ground(x, z) - 25, roadY(z) - 22);          // it stands on the lowest land about it: on a falling slope it would hang in the air
    const H = Math.max(tall, (ground(x, z) - 25 + tall - low) * 0.78), cone = new THREE.PlaneGeometry(1, 1, 88, 40), own = r() * 900, snowy = P(zMid, "snow") > 0.4;
    const pp = cone.attributes.position, cc = [], c = new THREE.Color(), snowC = new THREE.Color("#eef3f9"), iceC = new THREE.Color("#c3dcec"), rockC = new THREE.Color(), span = 89;
    for (let j = 0; j < pp.count; j++) {                                    // round it (u), and from its top to its foot (v)
      const u = (j % span) / 88, v = Math.floor(j / span) / 40, ang = u * Math.PI * 2, cx = Math.cos(ang), cz = Math.sin(ang), rib = ridged(cx * 1.7 + own, cz * 1.7 + v * 0.5, 4), fine = ridged(cx * 5.5 + own, cz * 5.5 + v * 2.6, 3);
      const out = R * (0.02 + Math.pow(v, 0.86) * (0.74 + 0.62 * rib)) + 5 * (fine - 0.3) * Math.min(1, v * 5), down = H * (1 - v) - H / 2 + (rib - 0.4) * 0.16 * H * Math.sin(v * Math.PI) + (v < 0.06 ? 0 : (fine - 0.3) * 6);
      pp.setXYZ(j, cx * out, down, cz * out);
      const high = 1 - v, lies = smooth(0.36, 0.6, high + (rib - 0.4) * 0.5 + (fine - 0.35) * 0.35 + (snowy ? 0.24 : 0)); rockC.set("#5e6069").multiplyScalar(0.62 + 0.75 * fine);
      c.copy(rockC).lerp(fine < 0.24 && high > 0.45 ? iceC : snowC, lies); cc.push(c.r, c.g, c.b);
    }
    cone.setAttribute("color", new THREE.Float32BufferAttribute(cc, 3)); if (k === 0 || k % 2) yield;
    cone.computeVertexNormals(); { const nn = cone.attributes.normal; for (let q = 0; q <= 40; q++) { const a = q * span, b = a + 88, x_ = nn.getX(a) + nn.getX(b), y_ = nn.getY(a) + nn.getY(b), z_ = nn.getZ(a) + nn.getZ(b), l_ = Math.hypot(x_, y_, z_) || 1; nn.setXYZ(a, x_ / l_, y_ / l_, z_ / l_); nn.setXYZ(b, x_ / l_, y_ / l_, z_ / l_); } }      // (no seam where it closes)
    const peak = new THREE.Mesh(cone, mats.peak);
    peak.position.set(x, low + H / 2, z);
    wonders.push({ type: "peak", x, y: peak.position.y + H * 0.2, z, r: R });
    peak.rotation.y = r() * 6;
    group.add(peak);
  }

  yield;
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
      const foot = 0.8 + (high - low) * 0.4;                                     // how deep the walls go in: more on a slope
      m4.compose(s.set(x, low - foot, z), q, v.set(w, h + foot + (high - low), d));
      solid.push({ x, z, hw: w / 2, hd: d / 2, yaw: roadYaw(z) + jitter }); (group.userData.homes ||= []).push([x, z]);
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
      const zh = z + 6, zb = z - 10;                               // each measured from the road where it stands, or a bend would bring it onto the tarmac
      hydrants.push([roadX(zh) + side * wide(zh) * (ROAD_W / 2 + 2.6), roadY(zh), zh, yaw, 1]);
      benches.push([roadX(zb) - side * wide(zb) * (ROAD_W / 2 + 3.4), roadY(zb), zb, yaw + Math.PI, 1]);
    }
    props("hydrant", hydrants);
    props("bench", benches);
  }
  yield; if (way && lay) yield* dress(lands, way, lay, { group, detail, close: group.userData.grass, solid, z0, z1, ground, P, wood: vnoise, across: (x, z) => Math.abs(across(x, z)), forest: BIOMES[biomeIndex(zMid)].forest, green: GREEN[BIOMES[biomeIndex(zMid)].name], beds: BEDS, lod: lodOf, seed: i * 131 + 17, rich: settings.quality !== "low" && settings.quality !== "verylow" && !LOW_MEM, hill: inHill, water: mats.waters, rock: mats.fallRock, tint: P3(zMid, "rockTint"), wet: { uFord: wetRoad.u.uFord, uBed: wetRoad.u.uBed } });
  if (!way) journey?.decorateChunk(group, i, z0, z1, solid);
  {      // trees, bushes and flowers of many kinds (plants.js)
    const name = BIOMES[biomeIndex(zMid)].name, grow = function* () {
      const lists = yield* setOut({ L: lands, name, r: rng(i * 193 + 41), z0, z1, rail: RAIL, solid, ground, road: (z) => landY(z), trees: true, less: LOW_MEM ? 0.6 : 1, spot: roadSpot,
        free: (x, z, room) => Math.abs(across(x, z)) > RAIL + 0.7 + room && !underwater(x, z) && !(way && (lay?.taken(x, z, room) || way.canalQuiet(x, z))) && !inSquare(x, z) && !(P(z, "village") > 0.5 && Math.abs(across(x, z)) < ROAD_W / 2 + 4) && !blockedAt(solid, x, z, room) });
      plantAll(lands, lists, group, group.userData.grass, lodOf);
    };
    if (lands.g.koi) yield* grow(); else (group.userData.green ||= []).push(grow);
  }
  return group;
}

/* A new stretch of road is built a few thousandths of a second at a time while you drive, long before it comes into sight, so that no picture waits for it. */
let making = null; const showing = [];
const blockedAt = (solid, x, z, room) => solid.some((c) => Math.abs(c.x - x) < 12 && Math.abs(c.z - z) < 12 && Math.hypot(c.x - x, c.z - z) < (c.r || Math.hypot(c.hw || 0, c.hd || 0)) + room);
const lodOf = (im, near, far) => { im.userData.lod = { near, far, c: im.boundingSphere.center.clone(), at: 0 }; lodMeshes.add(im); };
/** Runs fn() once the plants' and lake fishes' models are here. */
const whenGreen = (group, fn) => { if (lands.g.koi) fn(); else (group.userData.green ||= []).push(fn); };
/** The models of the plants: fetched when the drive has begun, so that nobody waits for them; the road built before then gets its plants piece by piece. */
let greenJob = null;
const fetchGreen = () => (greenJob ||= lands.load(MODEL_DIR + "lands/plants.bin?v=5").then(async () => {
  const try_ = new THREE.Group(); for (const [name, kind] of [["oak", "leaf"], ["koi", "fish"]]) { const im = lands.many(name, [[0, -999, 0, 0, 1, [1, 1, 1]]], kind); try_.add(im); } await programsInTurn(try_, 1);      // the graphics card gets its instructions ready before the first tree stands
  for (const [, g] of [...chunks].sort((a, b) => a[0] - b[0])) await fillGreen(g);
  if (!lands.g.orca) await lands.load(MODEL_DIR + "lands/sea.bin?v=1").catch(() => {});      // the big fish of the lakes, last of all
  await pause(); const S = makeSerpent(); await programsInTurn(S.group, 1); scene.add(S.group, S.drops, S.jet); serpent = S;      // and the serpent
}).catch((e) => { greenJob = null; console.warn("The plants will be asked for again:", e.message); setTimeout(fetchGreen, 20000); }));
async function fillGreen(g) { const list = g.userData.green; g.userData.green = null; for (const fn of list || []) { const step = fn(); if (step?.next) { let r; do { const end = performance.now() + 4; do r = step.next(); while (!r.done && performance.now() < end); await (perf.between && state.running ? breathe() : pause()); } while (!r.done && g.parent); } } }
function finishChunk(i, g) {
  if (g.userData.green && lands.g.koi) fillGreen(g);
  chunks.set(i, g); scene.add(g);
  const here = g.userData.later.filter((l) => pieces[l.kind]); if (here.length) { g.userData.later = g.userData.later.filter((l) => !pieces[l.kind]); for (const l of here) l.run(); }      // its models came while it was being built
}
function makeOn(i, ms) {
  if (making && (making.i !== i || making.way !== way || making.route !== settings.route)) making = null;      // (another road by now)
  making ||= { i, way, route: settings.route, steps: buildChunk(i) };
  const end = performance.now() + ms; let r; do { try { r = making.steps.next(); } catch (e) { making = null; throw e; } } while (!r.done && performance.now() < end);
  if (!r.done) return;
  making = null; finishChunk(i, r.value);
  const parts = []; for (const o of r.value.children) if (o.visible) { o.visible = false; parts.push(o); }      // handed to the graphics chip a few parts at a time
  const show = () => { showing.push(...parts.splice(0)); }, looks = perf.between && i > Math.floor(-state.z / CHUNK) + 2 ? newLooks(r.value) : [];
  if (!looks.length) return show();
  Promise.race([programsInTurn(looks, 0), new Promise((go) => setTimeout(go, 9000))]).catch(() => {}).then(show);      // still far off: what looks like nothing before it gets its programs first, one after another, instead of several in the one picture that shows it
}
/** The surfaces in it that no stretch of road built during the drive has had yet. */
const metLooks = new WeakMap();
function newLooks(g) {
  const all = []; g.traverse((o) => { if (o.isMesh || o.isSprite) for (const m of [].concat(o.material)) { const k = "" + !!o.isInstancedMesh + !!o.instanceColor + o.receiveShadow, had = metLooks.get(m) || new Set(); if (!had.has(k)) { had.add(k); metLooks.set(m, had); all.push([o, m]); } } });
  return all;
}
/** calm: in the middle of the drive, a little of the work for each picture. */
function updateChunks(most = 99, calm = false) {
  const cur = Math.floor(-state.z / CHUNK), shared = SHARED();
  for (let k = calm ? 4 : showing.length; k > 0 && showing.length; k--) showing.shift().visible = true;
  if (calm) { if (!showing.length) for (const i of [cur, cur + 1, cur + 2, cur - 1, cur + 3, cur + 4, cur + 5, cur + 6]) if (!chunks.has(i)) { makeOn(i, i > cur + 3 ? 1 : i > cur + 2 ? 2 : 3); break; } }
  else
  for (const i of [cur, cur + 1, cur + 2, cur - 1, cur + 3, cur + 4, cur + 5, cur + 6]) {      // nearest first; no more than `most` in one go
    if (!chunks.has(i) && most-- > 0) { const g = atOnce(making?.i === i && making.way === way && making.route === settings.route ? making.steps : buildChunk(i)); making = null; finishChunk(i, g); }
  }
  for (const [i, g] of chunks) {
    g.userData.detail.visible = i >= cur - 1 && i <= cur + 2;   // photo-scanned scenery within ~500 m; fog hides the rest
    g.userData.hero.visible = i >= cur && i <= cur + 1;         // young trees and logs within ~300 m
    g.userData.grass.visible = i >= cur - 1 && i <= cur + 1;    // grass tufts only near the car
    if (g.userData.hillGrass) g.userData.hillGrass.visible = i >= cur - 1 && i <= cur + 2;
    if (i < cur - BEHIND - 1 || i > cur + AHEAD + 1) {
      scene.remove(g);
      journey?.forgetChunk(g);
      g.traverse((o) => { if (o.geometry && !shared.has(o.geometry) && !o.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); o.userData.loose?.(); if (o.material?.userData?.chunkOwned) o.material.dispose(); });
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
const WRECK_SPEED = 50 / 3.6;            // m/s: driving into an oncoming car at 50 km/h or more is a wreck for both; slower, it only does damage
const CRASH_SPEED = 7;                   // m/s (25 km/h) straight into something solid is a wreck; less only stops or scrapes you
const TREE_KINDS = new Set(["conifer", "youngtree", "broadleaf", "bigtree", "deserttree", "palm"]);
const ROCKY_KINDS = new Set(["rock", "boulder", "coastrock", "cliff", "rockface", "stump", "log"]);
function pieceRadius(piece) {
  if (piece.rXZ === undefined) {
    const b = new THREE.Box3();
    for (const pt of piece.parts) { pt.geo.computeBoundingBox(); b.union(pt.geo.boundingBox); }
    const sz = b.getSize(new THREE.Vector3());
    piece.rXZ = Math.max(sz.x, sz.z) / 2; piece.tall = sz.y;
  }
  return piece.rXZ;
}
/** How far a stone must go down so that no part of its underside hangs clear of the land (its scan is uneven below). */
const underV = new THREE.Vector3();
function overhang(piece, x, y, z, q, sc, land) {
  if (!piece.under) {                                         // the lowest point of the stone in each of 7 x 7 squares, seen from below
    const R = pieceRadius(piece) * 1.001, low = new Map();
    for (const { geo } of piece.parts) { const p = geo.attributes.position; for (let i = 0; i < p.count; i++) {
      const X = p.getX(i), Y = p.getY(i), Z = p.getZ(i), k = Math.floor((X / R + 1) * 3.5) * 7 + Math.floor((Z / R + 1) * 3.5), at = low.get(k);
      if (!at || Y < at[1]) low.set(k, [X, Y, Z]);
    } }
    piece.under = [...low.values()].filter((a) => a[1] < piece.tall * 0.45);
  }
  let gap = 0;
  for (const [X, Y, Z] of piece.under) { underV.set(X * sc, Y * sc, Z * sc).applyQuaternion(q); gap = Math.max(gap, y + underV.y - land(x + underV.x, z + underV.z)); }
  return Math.min(gap, piece.tall * sc * 0.6);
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
/** At a lake place the barrier is open: there the car is kept by the wooden fence round the open ground instead. True: the barrier has nothing to do here. */
function lakeHold(side, d, half, rel, ry) {
  const p = lakes.length ? lakeNear(lakes, besideZ(state.x, state.z), LAKE_HALF + 14) : null; if (!p || p.side !== side || d + half < RAIL - 0.05) return false;
  const s = (besideZ(state.x, state.z) - p.c) * wide(p.c), long = car.userData.width / 2 * Math.abs(Math.sin(rel)) + car.userData.length / 2 * Math.abs(Math.cos(rel)), out = d > RAIL + 0.4; if (!out) return Math.abs(s) < LAKE_HALF;      // on its way in or out: the posts at both ends are solid
  const push = (nx, nz, over) => { const by = Math.min(over, 0.3), [vx, vz] = velocityOf(state), into = -(vx * nx + vz * nz); state.x += nx * by; state.z += nz * by; if (into <= 0.02) return; hitWall(state, nx, nz, 0.12, 0.35); if (into > 3 && !state.wrecked && bumpCooldown <= 0) { damagePlayer(Math.min(0.18, 0.02 + into / 70), -nx, -nz); flashWarn(p.cinema ? "PARK BEHIND THE FENCE" : "LAKE'S EDGE", 1300); bumpCooldown = 1; } };
  if (!p.cinema) {                                                // the wooden drive: through the gap in the fence, out over the water and back
    const D = pierOf(p, roadSpot), { l, w } = D.at(state.x, state.z), turn = Math.atan2(-Math.sin(state.yaw) * D.ux - Math.cos(state.yaw) * D.uz, -Math.sin(state.yaw) * -D.uz - Math.cos(state.yaw) * D.ux), cw = car.userData.width / 2, cl = car.userData.length / 2, side_ = cw * Math.abs(Math.sin(turn)) + cl * Math.abs(Math.cos(turn)), ahead = cw * Math.abs(Math.cos(turn)) + cl * Math.abs(Math.sin(turn)), wide_ = D.len - PIER.endLong;
    const shove = (a, b, over) => { if (over > 0) push(a * D.ux - b * D.uz, a * D.uz + b * D.ux, over); };      // a: along it, b: sideways
    if (l + ahead > 1.1 && (l > 1.6 || Math.abs(w) + side_ < PIER.half + 0.5)) {
      const t_ = Math.sign(w) || 1, over = Math.abs(w) + side_ - (PIER.half - 0.12);
      if (l - ahead > wide_ || l > wide_ && over > 0.6) { shove(0, -t_, Math.abs(w) + side_ - (PIER.endHalf - 0.12)); shove(-1, 0, l + ahead - (D.len - 0.12)); if (over > 0.6) shove(1, 0, wide_ + 0.1 - (l - ahead)); }
      else { shove(0, -t_, over); shove(-1, 0, l + ahead - (D.len - 0.12)); }
      return true;
    }
  }
  const deep = d + half - (LAKE_OUT - 0.1), wideBy = Math.abs(s) + long - (LAKE_HALF - 0.15), t = Math.sign(s) || 1;
  if (deep > 0) push(-side * Math.cos(ry), side * Math.sin(ry), deep); if (wideBy > 0) push(-t * Math.sin(ry), -t * Math.cos(ry), wideBy);
  return true;
}
/** The iron barriers: nothing gets past them. Hitting one damages the car, more the harder and squarer the hit; it never wrecks it. */
function checkRails() {
  const ry = yawBeside(state.x, state.z), wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
  const rel = Math.cos(state.yaw - ry) >= 0 ? wrap(state.yaw - ry) : wrap(state.yaw - ry - Math.PI);     // angle to the road, whichever way the car faces
  const half = car.userData.width / 2 * Math.abs(Math.cos(rel)) + car.userData.length / 2 * Math.abs(Math.sin(rel)), lat = across(state.x, state.z);
  for (const side of [1, -1]) {
    if (lakeHold(side, side * lat, half, rel, ry)) continue;
    const over = side * lat + half - (RAIL - 0.05);
    if (over <= 0) continue;
    const into = -side * state.speed * Math.sin(state.yaw - ry);      // speed straight into the barrier
    state.x -= side * over * Math.cos(ry); state.z += side * over * Math.sin(ry);
    if (into <= 0.02) continue;
    const rx = -side * Math.cos(ry), rz = side * Math.sin(ry), nose0 = noseOf(state); hitWall(state, rx, rz);      // some of the blow comes back, the rest rubs away along the rail
    if (!state.wrecked && into > 1.5 && bumpCooldown <= 0) {
      const burst = damagePlayer(Math.min(0.35, 0.03 + into / 60), side * Math.cos(ry), -side * Math.sin(ry));
      if (!burst) flashWarn((into > 8 ? "BARRIER CRASH" : "SCRAPE") + (inputMode === "touch" ? " · TAP FIX" : " · K TO REPAIR"), 1500);
      const p = car.position.clone(); p.x += side * half * Math.cos(ry); p.z -= side * half * Math.sin(ry); p.y += 0.6;
      for (let k = 0; k < Math.min(8, 2 + into / 2); k++) puff(p, FIRE, 0.8, 0.25 + Math.random() * 0.3, 1.6, 0.8);     // sparks
      bumpCooldown = 0.7;
    }
    const [vx, vz] = velocityOf(state); setVelocity(state, vx, vz, nose0 - rel * Math.min(0.5, 0.12 + into / 30)); state.spin = (state.spin || 0) * 0.5 - rel * Math.min(1.2, into / 8);      // the corner that hit is pushed back: the nose swings along the rail
  }
}
/** The car against the scenery: three circles along its length. */
function checkScenery() {
  if (!car) return;
  checkRails();
  if (Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 2.5 - car.userData.length / 2 - 0.2 && !(lakes.length && lakeNear(lakes, state.z, LAKE_HALF + 10))) return;   // nothing solid is within 2.5 m of the road edge
  const L = car.userData.length, W = car.userData.width, fx = -Math.sin(state.yaw), fz = -Math.cos(state.yaw);
  const vx = fx * state.speed, vz = fz * state.speed, pr = W * 0.46;
  for (const off of [L / 2 - W / 2, 0, -(L / 2 - W / 2)]) {
    let wrecked = false;
    solidContacts(state.x + fx * off, state.z + fz * off, pr, (nx, nz, pen) => {
      if (wrecked) return;
      const closing = -(vx * nx + vz * nz);
      if (closing > CRASH_SPEED && !state.wrecked) { wrecked = true; wreckPlayer(); return; }
      state.x += nx * pen; state.z += nz * pen;                    // slide along it, or stop against it
      hitWall(state, nx, nz, 0.15, 0.4);
      if (closing > 2 && bumpCooldown <= 0) { damagePlayer(Math.min(0.2, 0.03 + closing / 45), -nx, -nz); bumpCooldown = 1; }
    });
    if (wrecked) return;
  }
}

const burnt = new WeakMap(), BURNT = new THREE.Color(0.035, 0.03, 0.026);
function charred(m) {
  let c = burnt.get(m);
  if (!c) {
    c = m.clone(); if (m.defines) c.defines = { ...m.defines }; c.onBeforeCompile = m.onBeforeCompile; c.customProgramCacheKey = m.customProgramCacheKey;      // (a copy forgets these, and would need programs of its own, all in the moment of the crash)
    if (c.color) c.color.multiplyScalar(0.12).lerp(BURNT, 0.6);
    if ("roughness" in c) { c.roughness = 1; c.metalness = 0.15; }
    if (c.emissive) c.emissive.setScalar(0);
    if (c.clearcoat) c.clearcoat = 1e-4;      // (not quite none: the burnt body then goes on with the program it has, and is there at once)
    if ("envMapIntensity" in c) c.envMapIntensity = 0.15;
    burnt.set(m, c);
  }
  return c;
}
/** A wreck: scorched paint and glass. on = false puts it all back. */
function wreckLook(g, on) {
  g.traverse((o) => {
    if (o.userData.glow) o.visible = !on;                       // its lights go out with it
    if (!o.isMesh || o.userData.lamp || o.material === carMats.shadow || o.material.blending > THREE.NormalBlending) return;      // the soft shadow and the lights' glow don't burn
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
  const far = pos.distanceTo(car.position);
  crashShake = Math.max(crashShake, 1 / (1 + far / 30));
  if (sound.ctx && !sound.muted) boom(sound.ctx, sound.ctx.destination, settings.carVol, far);
}
function wreckPlayer() {
  if (state.wrecked) return;
  state.wrecked = true; const hard = Math.abs(state.speed); state.vy = Math.min(2.6, hard * 0.07); state.air = 0.06; state.y += 0.02; state.spin = Math.max(-3, Math.min(3, (state.spin || 0) + (Math.random() - 0.5) * hard * 0.06)); crash.t = 0;      // thrown up a little, then skids and turns until friction has had its way
  crash.off = false;
  wreckLook(car, true);
  crashBurst(car.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
  journey?.onCrash();
}
/** Back on its wheels. (The models are built facing the other way, so "straight ahead" is half a turn.) */
const shellOf = (t) => t.mesh.userData.ride?.children[0] || t.mesh.children[0];
function standUp(t) { shellOf(t).rotation.set(0, Math.PI, 0); shellOf(t).position.y = 0; }
function wreckTraffic(t) {
  if (t.wrecked) return;
  t.wrecked = true;
  wreckLook(t.mesh, true);
  t.k ||= { x: 0, vx: 0, yaw: 0, w: 0 };
  shellOf(t).rotation.set(-0.03, Math.PI, 0.08); shellOf(t).position.y = -0.1;   // slumped on a broken wheel
  crashBurst(t.mesh.position.clone().add(new THREE.Vector3(0, 0.8, 0)));
}
/** On the screen: how badly the car is hurt, which parts, how fast it still goes, and what to press. */
let damageShown = "";
function damageList() {
  const mph = settings.units === "mph", top = Math.round(Math.max(9, CARS[state.carIdx].max * pace(state.damage)) * (mph ? 2.237 : 3.6)), list = parts(state.damage), most = document.body.clientHeight < 460 ? 3 : 6;
  const key = [Math.round(state.damage * 100), top, inputMode, most, ...list.map((p) => p[0] + p[1])].join("|"); if (key === damageShown) return; damageShown = key;
  const el = $("hudDamage"), row = (cls, a, b) => { const d = document.createElement("div"), s = document.createElement("span"), t = document.createElement("b"); d.className = cls; s.textContent = a; t.textContent = b; d.append(s, t); return d; };
  el.replaceChildren(row("dmg-head", "Damage", Math.round(state.damage * 100) + "%"), ...list.slice(0, most).map(([n, w, bad]) => row(bad >= 1.5 ? "dmg-bad" : "dmg-row", n, w)), ...(list.length > most ? [row("dmg-row", "And " + (list.length - most) + " more", "")] : []),
    row("dmg-top", "Top speed now", top + (mph ? " mph" : " km/h")), row("dmg-fix", "Repair needed", inputMode === "touch" ? "Tap FIX" : inputMode === "pad" ? "D-pad left" : "Press K"));
}
/** A knock from the side where `x, z` points (from the car to what it hit): the metal there is dented, a hard one bursts the tyre on that side,
    and the car is slower until it is repaired. Steam from 50%. Says whether a tyre burst. */
function damagePlayer(k, x = 0, z = 0) {
  const at = towards(noseOf(state), x, z), burst = x || z ? strike(k, at, car.userData) : null, loud = sound.ctx && !sound.muted && sound.noiseBuf;
  state.damage = Math.min(0.75, (state.damage || 0) + k);
  applyDirt(car);
  if (loud) crunch(sound.ctx, sound.noiseBuf, settings.carVol, k, at.right);
  crashShake = Math.max(crashShake, 0.35);
  if (!burst) return null;
  if (loud) bang(sound.ctx, sound.noiseBuf, settings.carVol, at.right);
  crashShake = Math.max(crashShake, 0.6);
  showHarm(car, noseOf(state), state.speed, 0);
  for (const p of flatSpots(car).slice(-1)) for (let j = 0; j < 7; j++) puff(p, j < 3 ? FIRE : SMOKE_DARK, j < 3 ? 0.7 : 0.5, 0.3 + Math.random() * 0.6, 1.8, 0.7);
  flashWarn(WHEELS[burst].toUpperCase() + " TYRE BURST" + (inputMode === "touch" ? " · TAP FIX" : " · K TO REPAIR"), 2600);
  return burst;
}
/** The player's car is whole again. */
function mend() { state.wrecked = false; state.damage = 0; whole(); if (car) { wreckLook(car, false); applyDirt(car); showHarm(car, noseOf(state), 0, 0); } }
/** After a repair the car rolls by itself onto its own side of the road and points the right way. */
function goHome() {
  const a = across(state.x, state.z), zr = besideZ(state.x, state.z), off = Math.atan2(Math.sin(state.yaw - roadYaw(zr)), Math.cos(state.yaw - roadYaw(zr)));
  state.home = Math.abs(a) > RAIL || (a > 0.9 && Math.abs(off) < 0.25) ? null : { t: 0, z: zr, a, yaw: off, time: 1.2 + Math.abs(a - OWN) * 0.16 + Math.abs(off) * 0.4 };
}
function rollHome(dt) {
  const h = state.home; h.t += dt; const k = Math.min(1, h.t / h.time), e = k * k * (3 - 2 * k), a = h.a + (OWN - h.a) * e, long = 5 + Math.abs(OWN - h.a) * 0.9;
  const z = h.z - long * e, was = [state.x, state.z]; [state.x, state.z] = roadSpot(z, a); state.y = deckY(state.x, state.z);
  const lean = Math.atan2(h.a - OWN, long) * 4 * k * (1 - k) * 1.2; state.yaw = roadYaw(z) + h.yaw * (1 - e) + lean; state.speed = Math.hypot(state.x - was[0], state.z - was[1]) / Math.max(dt, 1e-3); state.slide = state.lat = 0;
  if (k >= 1) { state.home = null; state.speed = 0; state.yaw = roadYaw(z); settle(); }
}
/** K: everything back as it was, right where it stands. */
function repairAll() {
  if (!state.running || state.paused || state.photo) return;
  let fixed = false;
  const wasWreck = state.wrecked;
  if (state.wrecked || state.damage > 0) {
    fixed = true;
    if (state.wrecked) state.yaw = yawBeside(state.x, state.z);                 // a crash spins the car: it sets off again the right way
    mend(); state.speed = 0; state.slide = 0; state.steer = 0; state.lat = 0; settle(); box.gear = 1;
    const body = car.userData.body; body.rotation.set(0, 0, 0); if (car.userData.bodyY !== undefined) body.position.y = car.userData.bodyY;
    goHome();
  }
  for (const t of traffic) {
    if (!t.wrecked) continue;
    fixed = true;
    t.wrecked = false; t.speed = 0; t.k = null;
    wreckLook(t.mesh, false);
    standUp(t);
    // if it still touches your car, it carries on from just past it
    const dir = t.lane === 1 ? -1 : 1, clear = (t.mesh.userData.length + car.userData.length) / 2 + 2.5;
    if (Math.abs(t.z - state.z) < clear && Math.abs(t.x - state.x) < 2.6) t.z = state.z + dir * clear;
  }
  if (wasWreck) { placeCar(0); placeCamera(0, true); }                // back to the view you drive in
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
/** The loose scenery round you: photo-scanned plants and stones within about 500 m, young trees and logs within 300 m (fog hides the rest). */
let crowd = null;
function updateCrowd(cam = camera, high = composer.world.height, near = 70) {
  if (!PACKED) return;
  crowd ||= new Crowd(scene);
  const cur = Math.floor(-state.z / CHUNK);
  const lists = []; for (const [i, g] of chunks) { if (g.userData.props.length) lists.push(g.userData.props); if (i >= cur - 1 && i <= cur + 2) lists.push(i >= cur && i <= cur + 1 ? g.userData.things : g.userData.things.filter((t) => !t.hero)); }
  crowd.fine = perf.scale < 1 && !inspect.on && !state.photo ? 1 / 0.42 : 1;
  crowd.update(cam, high / 2 * Math.abs(cam.projectionMatrix.elements[5]) * (perf.scale < 1 && !inspect.on && !state.photo ? 0.42 : 1), lists, near);      // a modest device changes to the lighter shapes a little sooner
}
/** What throws shadows far off: the hills, whatever is built, and the scenery in its coarsest shapes. */
let farShade = null;
function farThings(p, reach, earth) {
  const out = [], lists = [];
  for (const [i, g] of chunks) {
    const mid = -(i + 0.5) * CHUNK; if (Math.abs(mid - p.z) > reach + CHUNK / 2) continue; lists.push(g.userData.props, g.userData.things);
    for (const o of g.children) {
      if (!o.isMesh || !o.visible) continue;
      if (o.material === mats.terrain) { const e = o.userData.stand ||= Object.assign(new THREE.Mesh(o.geometry, earth), { castShadow: true, matrixAutoUpdate: false, matrixWorldAutoUpdate: false }); e.geometry = o.geometry; e.matrixWorld.copy(o.matrixWorld); out.push(e); }
      else if (o.castShadow) out.push(o);
    }
  }
  return crowd ? out.concat(crowd.farShades(lists, p, reach)) : out;
}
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
    if (!o.parent?.parent || o.userData.tufts && !o.parent.parent.parent) { lodMeshes.delete(o); continue; }       // its stretch of road is gone
    const L = o.userData.lod, far = Math.hypot(L.c.x - cx, L.c.z - cz) > (L.at ?? LOD_FAR) + o.boundingSphere.radius;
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
  if (busy && harm.flats.size && !state.wrecked && Math.abs(state.speed) > 7) for (const p of flatSpots(car)) { p.y = state.y + 0.08; puff(p, Math.random() < 0.6 ? FIRE : SMOKE_DARK, 0.5, 0.25 + Math.random() * 0.25, 1, 0.3); }      // the bare rim on the road
  document.body.classList.toggle("needs-repair", !!(state.wrecked || state.damage > 0 || traffic.some((t) => t.wrecked)));
}

/* =====================================================================
   Traffic
   ===================================================================== */
const traffic = [];
/** Where a traffic car drives: in the middle of its own side. */
const laneAt = (t) => t.lane * (LANE + (t.row - 1) * LANE_W);      // row: 0 the inner lane, 1 the middle one, 2 the outer one
/** Builds the traffic, up to `until` cars. The first few come with the loading, the rest one by one while you are in the menu or driving. */
function initTraffic(until = TRAFFIC_MODELS.length, place = true) {
  for (let i = traffic.length; i < until; i++) {
    if (!trafficTemplates[TRAFFIC_MODELS[i]]) break;                  // still on its way: it joins later
    if (!place) { nextTraffic(i); return; }
    const t = { model: TRAFFIC_MODELS[i], mesh: buildTrafficCar(i), lane: i % 2 ? 1 : -1, row: 0, speed: 0, z: 0, x: 0 };
    scene.add(t.mesh); traffic.push(t);
  }
  if (place) startTraffic();
}
/** One more car, built in the pauses between the pictures; it joins when the graphics chip is ready for it. */
async function nextTraffic(i, soon) {      // soon: it is waited for
  initTraffic.busy = true;
  try {
    const rank = soon ? -3 : i < 6 ? 1 : 3, mesh = await calmly(trafficCar(i), soon ? 16 : 3); await breathe(); await programsInTurn(mesh, rank); await meshPictures(mesh, rank);      // the first few take turns with the trees, so the road is never empty
    if (traffic.length !== i) return;                                 // the others were wanted all at once meanwhile
    const t = { model: TRAFFIC_MODELS[i], mesh, lane: i % 2 ? 1 : -1, row: 0, speed: 0, z: 0, x: 0 };
    scene.add(mesh); traffic.push(t);
    if (t.lane === 1 && trafficShare() > (i % 4 ? 0.5 : 0)) spawnTraffic(t, state.z - (150 + i * 55)); else rest(t);
  } catch (e) { console.warn("Traffic:", e); } finally { initTraffic.busy = false; }
}
/** The first n cars, for a race or a rival: whichever are not there yet are finished first. */
async function needCars(n) {
  for (let tries = 0; traffic.length < n && tries < 60; tries++) {
    if (initTraffic.busy) { await new Promise((r) => setTimeout(r, 60)); continue; }
    const i = traffic.length; if (!trafficTemplates[TRAFFIC_MODELS[i]]) await trafficModel?.(TRAFFIC_MODELS[i]);
    if (!initTraffic.busy && traffic.length === i) await nextTraffic(i, true);
  }
}
/** 1 normal, a half when light, none on an empty road or in a time trial. */
const trafficShare = () => (trial || race.on() || party.net.status === "on" || settings.traffic === "off" ? 0 : settings.traffic === "light" ? 0.5 : 1);
function startTraffic() {
  sincePass = 99;
  traffic.forEach((t, i) => { if (t.lane === 1 && trafficShare() > (i % 4 ? 0.5 : 0)) spawnTraffic(t, state.z - (150 + i * 55)); else rest(t); });
}
/** Out of sight, waiting for its turn. */
function rest(t) { if (t.wrecked) { t.wrecked = false; wreckLook(t.mesh, false); standUp(t); } t.idle = true; t.mesh.visible = false; t.speed = 0; }
function spawnTraffic(t, z) {
  if (t.wrecked) { t.wrecked = false; wreckLook(t.mesh, false); standUp(t); }
  t.idle = false; t.mesh.visible = true; t.k = null; t.row = Math.floor(Math.random() * 3);
  for (let k = 0; k < 8 && traffic.some((o) => o !== t && !o.idle && o.lane === t.lane && o.row === t.row && Math.abs(o.z - z) < 30); k++) z -= 35;   // never on top of another car
  t.z = z;
  t.cruise = t.lane === 1 ? 23 - t.row * 3 + Math.random() * 4 : 13 + Math.random() * 4;      // oncoming cars take it easy (47-61 km/h)
  t.speed = t.cruise;
}
/* Oncoming cars meet you one at a time, 10 to 20 seconds apart, however fast you drive: each is sent off only when it
   would reach you that long after the one before it. */
const ONCOMING_FROM = 560;
let sincePass = 99, nextGap = 12;
function sendOncoming(dt) {
  sincePass += dt;
  if (!trafficShare()) return;
  const you = state.speed * Math.cos(state.yaw - roadYaw(state.z)), eta = (d, v) => d / Math.max(5, you + v);
  let last = -sincePass;
  for (const t of traffic.filter((o) => o.lane === -1 && !o.idle && !o.wrecked && o.z < state.z).sort((a, b) => b.z - a.z)) {
    const d = state.z - t.z, e = eta(d, t.speed);
    if (e - last < 9 && d > 330) rest(t);                             // you sped up and they would bunch: the far one stays away
    else last = Math.max(last, e);
  }
  if (eta(ONCOMING_FROM, 15) - last < nextGap) return;
  const t = traffic.find((o) => o.lane === -1 && o.idle);
  if (t) { spawnTraffic(t, state.z - ONCOMING_FROM); nextGap = (10.5 + Math.random() * 9) / trafficShare(); }
}
/** How much road is clear ahead of a traffic car in its own lane: to the next car, and to you if you're in its lane. */
function laneGaps(t) {
  const dir = t.lane === 1 ? -1 : 1, half = t.mesh.userData.length / 2;
  let cars = Infinity, you = Infinity;
  for (const o of traffic) {
    if (o === t || o.idle || o.lane !== t.lane || o.row !== t.row) continue;
    const ahead = way ? -dir * byRoad(t.z, o.z) : (o.z - t.z) * dir;
    if (ahead > 0) cars = Math.min(cars, ahead - half - o.mesh.userData.length / 2);
  }
  if (car) {
    if (Math.abs(across(state.x, state.z) - laneAt(t)) < car.userData.width / 2 + t.mesh.userData.width / 2 + 0.35) {
      const ahead = way ? -dir * byRoad(t.z, besideZ(state.x, state.z)) : (state.z - t.z) * dir;
      if (ahead > -1) you = ahead - half - car.userData.length / 2;
    }
  }
  return { cars, you };
}
function updateTraffic(dt) {
  sendOncoming(dt);
  for (const t of traffic) {
    if (t.idle || t.rival) continue;
    let room = 22;
    const k = t.k;                                        // struck: friction stops the sliding, then the driver steers back into the lane
    if (k) {
      const drop = 7 * (0.5 + 0.5 * wx.grip) * dt; k.vx -= Math.sign(k.vx) * Math.min(Math.abs(k.vx), drop); k.w -= Math.sign(k.w) * Math.min(Math.abs(k.w), 2.6 * dt); k.x += k.vx * dt; k.yaw += k.w * dt;
      const room = RAIL - 1.1, at = laneAt(t) + k.x; if (Math.abs(at) > room) { k.x = Math.sign(at) * room - laneAt(t); k.vx *= -0.25; k.w *= 0.6; }
      if (!t.wrecked) { const e = Math.min(1, dt * (Math.abs(k.vx) < 0.5 ? 0.9 : 0)); k.x -= k.x * e; k.yaw -= Math.atan2(Math.sin(k.yaw), Math.cos(k.yaw)) * Math.min(1, dt * 2.2); if (Math.abs(k.x) < 0.03 && Math.abs(k.vx) < 0.05 && Math.abs(k.yaw) < 0.01) t.k = null; }
    }
    if (t.wrecked) t.speed -= Math.sign(t.speed) * Math.min(Math.abs(t.speed), 7 * (0.5 + 0.5 * wx.grip) * dt);
    else {
      // drivers brake for whatever is ahead (about 0.6 g), then wait; they pull away gently once it's clear
      const { cars, you } = laneGaps(t), gap = Math.min(cars, you); room = gap;
      const want = gap < 3 ? 0 : Math.min(bendSpeed(t, t.cruise), Math.sqrt(2 * 6 * (gap - 3)));
      t.speed = want < t.speed ? Math.max(want, t.speed - 10 * dt) : Math.min(want, t.speed + 2.2 * dt);
      // never into the back of anything: cars going your way stop short of you, and every car stops short of the car ahead
      const limit = t.lane === 1 ? gap : cars;
      if (dt > 0) t.speed = Math.max(0, Math.min(t.speed, (limit - 0.4) / dt));
    }
    t.z += (t.lane === 1 ? -t.speed : t.speed) * dt / (way ? wide(t.z) : 1);     // lane 1 drives our way, lane -1 comes towards us
    const rel = t.z - state.z;
    if (t.lane === -1) {
      if (rel > 0 && !t.met) sincePass = 0;
      t.met = rel > 0;
      if (rel > 140 || rel < -820) { rest(t); continue; }
    } else if (rel > 140) spawnTraffic(t, state.z - (520 + Math.random() * 260));
    else if (rel < -820) spawnTraffic(t, state.z + 130 + Math.random() * 40);
    const yaw = roadYaw(t.z);
    [t.x, t.wz] = roadSpot(t.z, laneAt(t) + (t.k?.x || 0));
    t.mesh.position.set(t.x, roadY(t.z), t.wz); t.mesh.rotation.order = "YXZ"; t.mesh.rotation.x = way ? lieOf(t.z) * t.lane : 0;
    t.mesh.rotation.y = yaw + (t.lane === 1 ? 0 : Math.PI) + (t.k?.yaw || 0);
    t.mesh.userData.throwRoom?.(room);
    for (const w of t.mesh.userData.wheels) w.spin.rotation.x += (t.speed * dt) / t.mesh.userData.wheelR;
  }
}
/** Nor a water crossing: how fast the driver of a car at z may still go, on the way to one or in it. lane: 1 our way, -1 towards us. */
function fordSpeed(z, lane) { if (!way) return Infinity; const f = way.ford(z), d = Math.abs(f) - 50; return d <= 0 || f * lane > 0 ? Math.sqrt(106 + 5.5 * Math.max(0, d)) : Infinity; }
/** Nobody takes a hairpin at full speed: how fast this car may go for the bend it is in, or coming to. */
function bendSpeed(t, most) { if (!way) return most; most = Math.min(most, fordSpeed(t.z, t.lane)); if (way.valley) return most; for (const m of [0, 9, 18]) { const z = t.z - t.lane * m / wide(t.z), s = (roadX(z - 1) - roadX(z + 1)) / 2, k = Math.abs(bend(z)) / Math.pow(1 + s * s, 1.5); if (k > 0.008) most = Math.min(most, Math.sqrt(4.5 / k + 5 * m)); } return most; }
let bumpCooldown = 0;
function checkCollisions(dt) {
  bumpCooldown -= dt;
  const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
  for (const t of traffic) {
    if (t.idle) continue;
    const dx = t.x - state.x, dz = (t.wz ?? t.z) - state.z;
    const along = -dx * sin - dz * cos, side = dx * cos - dz * sin;
    const reachL = (t.mesh.userData.length + car.userData.length) / 2 - 0.2;
    const reachW = (t.mesh.userData.width + car.userData.width) / 2 - 0.3;
    if (!(Math.abs(along) < reachL && Math.abs(side) < reachW)) continue;
    // how fast the two closed on each other
    const pvx = -sin * state.speed, pvz = -cos * state.speed, tvz = (t.lane === 1 ? -1 : 1) * t.speed, d = Math.hypot(dx, dz) || 1;
    const closing = (pvx * dx + (pvz - tvz) * dz) / d;
    const wrongSide = across(state.x, state.z) < 0.6;   // your centre is near or over the middle line
    if (t.lane === -1 && wrongSide && Math.abs(state.speed) >= WRECK_SPEED && closing > CRASH_SPEED && !state.wrecked && !t.wrecked) { wreckPlayer(); wreckTraffic(t); }
    else if (!state.wrecked && !t.wrecked && closing > 0.8 && bumpCooldown <= 0) {
      const long_ = reachL - Math.abs(along) < reachW - Math.abs(side);
      if (!damagePlayer(t.rival ? Math.min(0.2, 0.02 + closing / 90) : t.lane === 1 ? Math.min(0.25, 0.08 + closing / 60) : Math.min(0.3, 0.06 + closing / 110), (long_ ? -sin * Math.sign(along) : cos * Math.sign(side)) + (long_ ? cos * side / reachW * 0.6 : -sin * along / reachL * 0.9), (long_ ? -cos * Math.sign(along) : -sin * Math.sign(side)) + (long_ ? -sin * side / reachW * 0.6 : -cos * along / reachL * 0.9))) flashWarn(inputMode === "touch" ? "DENT · TAP FIX" : "DENT · K TO REPAIR", 1500); bumpCooldown = 1;
    }
    // the blow: momentum passes from one to the other, and both may start to turn
    const longways = reachL - Math.abs(along) < reachW - Math.abs(side), nx = longways ? sin * Math.sign(along) : -cos * Math.sign(side), nz = longways ? cos * Math.sign(along) : sin * Math.sign(side);
    const other = { mass: t.mass ||= bodyOf(CARS.find((c) => c.model === t.model) || CARS[0]).mass, vx: t.k?.vx || 0, vz: tvz };
    if (hitCar(state, bodyOf(CARS[state.carIdx]).mass, other, nx, nz, longways ? side * 0.35 * Math.sign(along) : -along * 0.25 * Math.sign(side)) > 0.3) {
      t.speed = (t.lane === 1 ? -1 : 1) * other.vz; if (!t.wrecked && !t.rival) t.speed = Math.max(0, t.speed);
      if (!t.rival) { t.k ||= { x: 0, vx: 0, yaw: 0, w: 0 }; t.k.vx = Math.max(-9, Math.min(9, other.vx)); t.k.w = Math.max(-2.5, Math.min(2.5, t.k.w + (longways ? side : along) * other.J / other.mass * (t.wrecked ? 0.22 : 0.05))); }
    }
    // separate them, the shorter way
    const overL = reachL - Math.abs(along), overW = reachW - Math.abs(side);
    if (overL < overW) {
      state.x += sin * Math.sign(along) * (overL + 0.05); state.z += cos * Math.sign(along) * (overL + 0.05);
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
const state = { wrecked: false, damage: 0, x: 0, z: 0, y: 0, yaw: 0, speed: 0, slide: 0, steer: 0, dist: 0, time: 0, cam: "chase", paused: true, running: false, biome: -1, carIdx: 0, throttle: false, color: CAR_COLORS[0], finish: "" };
const keys = new Set();

let camTurn = 0;                          // how far the camera still has to come round after the car has spun about (radians)
/** No leftover motion: standing on its springs. */
function settle() { state.whirl = state.held = null; camTurn = 0; state.spin = state.ax = state.lat = state.vy = state.air = state.skid = state.wheelspin = 0; state.groundY = undefined; if (car) car.userData.springs = {}; }
function resetToRoad(atZ = besideZ(state.x, state.z)) {
  state.z = atZ; state.yaw = roadYaw(atZ);
  [state.x, state.z] = roadSpot(atZ, OWN);                           // the outer lane on your side
  state.y = roadY(atZ);
  state.speed = 0; state.slide = 0; settle();
  box.gear = 1; box.rpm = IDLE; box.shiftLeft = 0;
}

/* Gearbox: seven gears, automatic by default (T switches to manual: X shifts up, Z down).
   Low gears pull hard, high gears less; each shift cuts the drive for a moment; the engine hits a limiter at 8,500 rpm. */
const GEAR_TOP = [0.27, 0.41, 0.55, 0.68, 0.8, 0.9, 1.0];            // share of the car's top speed each gear reaches
const IDLE = 900, REDLINE = 8000, LIMIT = 8500;
const box = { gear: 1, manual: false, shiftLeft: 0, rpm: IDLE, shifted: 0 };
function shift(to) {
  to = Math.max(1, Math.min(7, to));
  if (to === box.gear) return;
  box.gear = to; box.shiftLeft = 0.18;                    // counted down, not read off the drive's clock: that starts again at 0 with every race and trial
  box.shifted = performance.now();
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
  if ((box.shiftLeft -= dt) > 0) return 0.2;                    // clutch in: almost no drive while shifting
  if (sp > top * (box.gear === 7 ? 1.006 : 0.995)) return 0;                                 // on the limiter
  return box.manual && box.rpm < 2200 && sp > 3 ? 0.45 : 1;   // lugging in too high a gear
}

/* Lamps: L switches the headlights, , and . signal left and right (they cancel themselves once a turn is done),
   / is hazard lights. */
/* They come on by themselves at night only; at any other time they stay off until the player switches them on. A wrecked car has no lights. */
const lamps = { on: false, get head() { return this.on && !state.wrecked; }, night: null, high: false, dark: 0, blink: null, turned: false };
const blinkOn = () => !!lamps.blink && !state.wrecked && (performance.now() % 760) < 400;
function signal(which) {
  lamps.blink = lamps.blink === which ? null : which; lamps.turned = false;
}
function updateLamps() {
  const u = car.userData;
  if (!u.beam) return;
  // How dark it is: the time of day, heavy weather, or being inside a tunnel.
  const want = Math.max({ late: 0.75, night: 1 }[hourNow()] || 0, 0.75 * Math.min(1, Math.max(0, 1 - wx.sun)), tunnelAt(state.z) ? 0.8 : 0);
  lamps.dark += (want - lamps.dark) * 0.05;
  setBeams(u, lamps.head && (lamps.high ? "high" : "low"), state.braking && !state.wrecked, lamps.dark); setRoadLamps(); setGlow(lamps.dark, lamps.night ? Math.max(0.6, lamps.dark) : 0);
  const reverse = state.speed < -0.3 && !state.wrecked;
  setTail(u.tailGlow, state.wrecked ? 0 : state.braking ? 0.5 + 0.35 * lamps.dark : lamps.head ? 0.12 + 0.13 * lamps.dark : 0);
  const blink = blinkOn();
  setLamps(u.lampParts, { head: lamps.head, brake: state.braking && !state.wrecked, reverse, left: blink && ["left", "hazard"].includes(lamps.blink), right: blink && ["right", "hazard"].includes(lamps.blink) });
  for (const e of u.extra) e.l.visible = e.kind === "brake" ? state.braking && !state.wrecked : e.kind === "head" ? lamps.head : reverse;
  for (const m of u.brakeMats) m.emissiveIntensity = state.wrecked ? 0 : state.braking ? 6 : lamps.head ? 0.9 : 0;
  for (const m of u.headMats) m.emissiveIntensity = lamps.head ? m.userData.on * (m.userData.head ? (lamps.high ? 5 : 3.6) : 1) : 0;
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
/** The car's shadow in one piece: exactly its own triangles, joined, instead of ~150 separate drawings. Whenever something on it is open,
    damaged or being looked at, its parts throw their own shadows again. */
function shadowInOne(u) {
  if (!u.shade) {
    const inv = new THREE.Matrix4(), rel = new THREE.Matrix4(), v = new THREE.Vector3(), parts = []; let corners = 0, points = 0;
    car.updateMatrixWorld(true); inv.copy(u.body.matrixWorld).invert();
    car.traverse((o) => { if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && o.castShadow && !Array.isArray(o.material)) { parts.push(o); points += o.geometry.attributes.position.count; corners += (o.geometry.index || o.geometry.attributes.position).count * (o.material.side === THREE.DoubleSide ? 2 : 1); } });
    u.shade = { parts, mesh: null, on: false };
    if (!corners || corners > 3e6) return;
    const pos = new Float32Array(points * 3), tris = new Uint32Array(corners); let k = 0, from = 0;      // every point once, however many triangles meet in it: a third of the work for the same shadow
    for (const o of parts) {
      rel.multiplyMatrices(inv, o.matrixWorld); const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix || p).count, both = o.material.side === THREE.DoubleSide, flip = rel.determinant() < 0 !== (o.material.side === THREE.BackSide);
      for (const turn of both ? [false, true] : [flip]) for (let i = 0; i < n; i += 3) for (let e = 0; e < 3; e++) { const c = i + (turn ? 2 - e : e); tris[k++] = from + (ix ? ix.getX(c) : c); }
      for (let i = 0; i < p.count; i++) v.fromBufferAttribute(p, i).applyMatrix4(rel).toArray(pos, (from + i) * 3); from += p.count;
    }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3)); g.setIndex(new THREE.BufferAttribute(tris, 1));
    u.shade.mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })); u.shade.mesh.castShadow = true; u.shade.mesh.visible = false; u.shade.mesh.name = "shadow"; u.shade.mesh.userData.lamp = true; u.body.add(u.shade.mesh);
    g.setDrawRange(0, 0); u.shade.mesh.onBeforeShadow = () => g.setDrawRange(0, Infinity); u.shade.mesh.onAfterShadow = () => g.setDrawRange(0, 0);      // it is there for the shadows only: the view itself needn't go through it
  }
  const s = u.shade, want = !!s.mesh && !inspect.on && !state.photo && !state.wrecked && !u.openings.some((p) => p.a > 0.001);
  if (want === s.on) return;
  s.on = want; s.mesh.visible = want; for (const o of s.parts) o.castShadow = !want;
}
/** Seen from outside while driving, the fixed parts of the car that share a material are drawn together: the same triangles, normals, pictures and materials, in about a third
    of the drawings. Wheels, steering wheel, wipers, mirrors, lamps and glass stay on their own; with anything open, damaged or looked at closely every part is itself again. */
function carInOne(u) {
  const want = !!u.shade?.on && !(state.photo ? photo.inside : ["cockpit", "hood", "bumper"].includes(state.cam)) && car.visible;
  if (want === !!u.joined?.on) return;
  if (want && (!u.joined || u.joined.parts.some((p) => p.o.material !== p.m))) {
    u.joined?.meshes.forEach((m) => { u.body.remove(m); m.geometry.dispose(); });
    u.joined = { on: false, parts: [], meshes: [] }; car.updateMatrixWorld(true);
    const moving = new Set([u.steeringWheel, ...u.wheels.flatMap((w) => [w.steer, w.spin]), ...u.wipers.map((w) => w.pivot), ...u.mirrors.map((m) => m.mesh)].filter(Boolean));
    const inv = new THREE.Matrix4().copy(u.body.matrixWorld).invert(), lots = new Map(), names = ["position", "normal", "uv", "uv1", "color", "tangent"];
    u.body.traverseVisible((o) => {
      if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh || Array.isArray(o.material) || o.material.transparent || o.material.isShaderMaterial || o === u.shade.mesh || o.userData.lamp || Object.hasOwn(o, "onBeforeRender") || o.morphTargetInfluences) return;
      for (let p = o; p && p !== u.body; p = p.parent) if (moving.has(p)) return;
      const has = Object.keys(o.geometry.attributes); if (!has.includes("normal") || has.some((n) => !names.includes(n)) || o.geometry.drawRange.count !== Infinity) return;
      const key = [o.material.uuid, o.layers.mask, o.receiveShadow, o.renderOrder, ...names.map((n) => (o.geometry.attributes[n] ? o.geometry.attributes[n].itemSize : 0))].join(); if (!lots.has(key)) lots.set(key, []); lots.get(key).push(o);
    });
    const rel = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(); let room = 700000;
    for (const lot of lots.values()) {
      const verts = lot.reduce((n, o) => n + o.geometry.attributes.position.count, 0); if (lot.length < 2 || verts > room) continue; room -= verts;
      const g = new THREE.BufferGeometry(), out = {}; let at = 0;
      for (const n of names) { const a = lot[0].geometry.attributes[n]; if (a) out[n] = { size: a.itemSize, to: new Float32Array(verts * a.itemSize) }; }
      const index = new Uint32Array(lot.reduce((n, o) => n + (o.geometry.index || o.geometry.attributes.position).count, 0)); let k = 0;
      for (const o of lot) {
        rel.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(rel); const A = o.geometry.attributes, count = A.position.count, ix = o.geometry.index, n = ix ? ix.count : count, turn = rel.determinant() < 0;
        for (const name in out) {
          const { size, to } = out[name], a = A[name];
          for (let i = 0; i < count; i++) {
            const j = (at + i) * size;
            if (name === "position") v.fromBufferAttribute(a, i).applyMatrix4(rel).toArray(to, j);
            else if (name === "normal") v.fromBufferAttribute(a, i).applyNormalMatrix(nm).toArray(to, j);
            else if (name === "tangent") { v.fromBufferAttribute(a, i).transformDirection(rel).toArray(to, j); to[j + 3] = a.getW(i) * (turn ? -1 : 1); }
            else for (let c = 0; c < size; c++) to[j + c] = a.getComponent(i, c);
          }
        }
        for (let i = 0; i + 2 < n; i += 3) for (let e = 0; e < 3; e++) { const c = i + (turn ? 2 - e : e); index[k++] = at + (ix ? ix.getX(c) : c); }
        at += count;
      }
      for (const n in out) g.setAttribute(n, new THREE.BufferAttribute(out[n].to, out[n].size));
      g.setIndex(new THREE.BufferAttribute(verts > 65535 ? index : new Uint16Array(index), 1));
      const m = new THREE.Mesh(g, lot[0].material); m.layers.mask = lot[0].layers.mask; m.receiveShadow = lot[0].receiveShadow; m.renderOrder = lot[0].renderOrder; m.visible = false; m.name = "joined"; m.userData.lamp = true;      // (marked so that nothing restyles it: it shares the parts' own materials)
      u.body.add(m); u.joined.meshes.push(m); for (const o of lot) u.joined.parts.push({ o, m: o.material, mask: o.layers.mask });
    }
  }
  const j = u.joined; if (!j) return;
  j.on = want; for (const m of j.meshes) m.visible = want; for (const p of j.parts) p.o.layers.mask = want ? 0 : p.mask;
}
function updateParts(dt) {
  const u = car.userData;
  if (PACKED && state.running && !state.paused) { shadowInOne(u); carInOne(u); }
  if (Math.abs(state.speed) > 2) for (const p of u.openings) p.want = 0;
  moveOpenings(u.openings, dt);
  for (const m of u.mirrors) if (m.side !== "C") m.mesh.visible = state.cam !== "bumper";
  const on = wiperMode === "on" || (wiperMode === "auto" && ((wx.rain > 0.15 || wx.snow > 0.2) && !tunnelAt(state.z) || wash > 0.12 || u.screen?.userData.left > 0.05));      // (and for the water of a crossing)
  if (on || u.wipe % (Math.PI * 2) > 0.05) {
    const before = Math.floor(u.wipe / (Math.PI * 2));
    u.wipe += dt * (wx.rain > 0.75 || wash > 0.3 ? 7.5 : wx.rain > 0.15 ? 5 : 3.4);
    if (!on && Math.floor(u.wipe / (Math.PI * 2)) > before) u.wipe = 0;                                   // finish the stroke, then park
    moveWipers(u.wipers, u.wipe);
  }
}

function physics(dt) {
  if (state.home) { if (state.wrecked || keys.has("KeyW") && state.home.t > 0.9 * state.home.time) state.home = null; else { rollHome(dt); return true; } }
  const spec = CARS[state.carIdx];
  const keyGas = keys.has("KeyW") || keys.has("ArrowUp");
  const up = keyGas || pad.gas > 0.08;
  const down = keys.has("KeyS") || keys.has("ArrowDown") || pad.brake > 0.08;
  const gasAmount = keyGas ? 1 : Math.min(1, pad.gas * 1.1);          // a controller trigger can press the pedal part-way
  const left = keys.has("KeyA") || keys.has("ArrowLeft");
  const right = keys.has("KeyD") || keys.has("ArrowRight");
  const hand = keys.has("Space");
  state.throttle = up;

  const parked = lakeGround(state.x, state.z), onTar = Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 0.8 && !parked, onRoad = onTar || !!parked;      // the gravel by a lake carries a car as a road does
  const inWater = !onRoad && (way && way.hilly(state.z) > 0.95 ? way.inRiver(state.x, state.z) : ground(state.x, state.z) < roadY(state.z) - 2.9);
  if (state.wrecked) {                                   // a wreck: no drive, it skids to a stop
    state.throttle = state.braking = false;
    state.steer *= 0.9; state.time += dt; tumble(state, dt, state.air > 0.05 ? 0 : 0.72 * (0.5 + 0.5 * wx.grip));
    fall(state, parked ? lakeTop(parked, state.x, state.z) : onRoad ? deckY(state.x, state.z) : Math.max(roadY(state.z) - 3.4, landAt(state.x, state.z) + 0.15), dt);
    box.rpm += (IDLE * 0.4 - box.rpm) * Math.min(1, dt * 3);
    return onRoad;
  }
  const b = bodyOf(spec), dir = state.speed < 0 ? -1 : 1, backing = down && !hand && state.speed < 0.3;              // the pedal that stops the car also takes it backwards from a standstill
  state.braking = (down && state.speed > 0.5) || (up && state.speed < -0.5) || (hand && Math.abs(state.speed) > 0.5);
  const share = gearbox(dt, up, spec.max);
  let push = 0;
  if (up && state.speed > -0.5) push = enginePush(b, Math.max(0, state.speed), box.rpm, share, world) * gasAmount;
  else if (backing) push = state.speed > -12 ? -5 : 0;
  else if (!down && state.speed > 3) push = -(0.35 + box.rpm / 6000);                                                // engine braking
  if (state.damage > 0 || harm.flats.size) { const load = push > 0 ? Math.max(0, Math.min(push, roadLoad(b, Math.max(0, state.speed), { ...world, slope: Math.max(0, world.slope) }) - b.drag * state.speed * state.speed)) : 0; push = load + weaken(push - load, state.speed, spec.max, state.damage); }                  // a damaged car is slower until it is repaired; a whole one never is
  const target = wheel.steer || pad.steer || (left ? 1 : 0) - (right ? 1 : 0);   // a stick steers part-way; keys and buttons steer fully
  state.steer += (target - state.steer) * Math.min(1, dt * 7);

  const noseZ = -Math.cos(noseOf(state)), zr = besideZ(state.x, state.z), wr = way ? wide(zr) : 1, curve = (roadY(zr + 2 / wr) - 2 * roadY(zr) + roadY(zr - 2 / wr)) / 4, onWay = way && !way.valley ? Math.cos(noseOf(state) - roadYaw(zr)) / wr : 0;      // how much farther along the map's z a metre of driving takes the car
  world.grip = Math.min(wx.grip, 1 - 0.42 * wx.settle) * hold(); const firm = way && onRoad ? 1 - 0.34 * way.rough(state.z) - 0.08 * way.wet(state.z) : 1; world.grip *= firm; world.pull = 1 / firm; world.snow = wx.settle; world.wet = Math.max(wx.rain, wx.wet * 0.5); world.onRoad = onRoad; world.soft = inWater ? 1 : 0; world.ford = way && onRoad && !(state.air > 0.06) ? way.wet(state.z) : 0;      // a water crossing: slow down before it, or the water takes the speed and the steering
  world.slope = onRoad ? (onWay ? roadY(zr - onWay) - roadY(zr + onWay) : roadY(state.z + noseZ) - roadY(state.z - noseZ)) / 2 : Math.max(-0.5, Math.min(0.5, (ground(state.x - Math.sin(noseOf(state)), state.z + noseZ) - ground(state.x + Math.sin(noseOf(state)), state.z - noseZ)) / 2));
  world.sag = onRoad ? -curve * (state.speed * (onWay ? onWay * wr : noseZ)) ** 2 : 0;                                                        // light over a crest, heavy through a dip
  world.tow += (slipstream() - world.tow) * Math.min(1, dt * 2);
  const gust = wx.storm * (0.9 + 0.6 * Math.sin(state.time * 0.7) * Math.sin(state.time * 1.9)); world.wind[0] = tunnelAt(state.z) ? 0 : gust; world.wind[1] = 0;      // a storm leans on the side of the car
  const shove = way && onRoad ? way.rough(state.z) * wander(state.dist) * Math.min(1, Math.abs(state.speed) / 9) * 0.3 + world.ford * wander(state.dist * 0.6 + 40) * smooth(13, 26, Math.abs(state.speed)) * 0.7 : 0;      // loose stones roll away under the tyres and push the car left and right: hold it with the wheel
  if (state.air > 0.06 && !(state.whirl = null)) { const [vx, vz] = velocityOf(state); state.x += vx * dt; state.z += vz * dt; setVelocity(state, vx, vz, noseOf(state) + (state.spin || 0) * dt); }      // off the ground nothing steers, drives or brakes
  else if (!handbrake(dt, hand, onRoad)) drive(state, b, { push, brake: (down && !backing) || (up && state.speed < -0.5) ? (down ? Math.max(pad.brake || 0, keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0) || 1 : 1) : 0, hand: hand && Math.abs(state.speed) > 0.3, steer: Math.max(-1, Math.min(1, state.steer + (harm.flats.size ? pull(performance.now()) * Math.min(1, state.speed / 7) : 0) + shove)), sport: settings.handling === "sport" }, world, dt);
  state.dist += Math.abs(state.speed) * dt; countOdometer(Math.abs(state.speed) * dt);
  state.time += dt;

  const landed = fall(state, parked ? lakeTop(parked, state.x, state.z) : onRoad ? deckY(state.x, state.z) : Math.max(roadY(state.z) - 3.4, landAt(state.x, state.z) + 0.15), dt);
  if (landed > 1.5) { (car.userData.springs ||= {}).liftV = -Math.min(1.6, landed * 0.25); crashShake = Math.max(crashShake, Math.min(0.5, landed / 14)); if (landed > 6 && bumpCooldown <= 0) { damagePlayer(Math.min(0.12, landed / 90), -Math.sin(noseOf(state)), -Math.cos(noseOf(state))); bumpCooldown = 1; } }
  return onRoad;
}
/** The handbrake on the road. Dry: the car stops dead straight within 5 to 10 m, whatever its speed. On a wet or snowy road from 70 km/h
    it breaks away instead: the car skids on and whirls round, a quarter turn from 70, right about (180°) from 80. Says whether it had the car in hand. */
function handbrake(dt, hand, onRoad) {
  const sp = Math.abs(state.speed), slippery = onRoad && !tunnelAt(state.z) && (wx.settle > 0.25 || wx.wet > 0.3 || wx.rain > 0.3 || whiteRoad(state.z) > 0.5);
  if (!onRoad || state.air > 0.06) { state.whirl = state.held = null; return false; }
  let w = state.whirl;
  if (!w && hand && !state.held && slippery && state.speed >= 70 / 3.6) {
    const a = across(state.x, state.z), heading = Math.cos(state.yaw - yawBeside(state.x, state.z)) >= 0 ? 1 : -1, dir = Math.abs(state.steer) > 0.15 ? Math.sign(state.steer) : a * heading > 0 ? 1 : -1;      // the way you steer; hands off: towards the road's middle
    w = state.whirl = { t: 0, from: noseOf(state), turn: dir * (state.speed >= 80 / 3.6 ? Math.PI : Math.PI / 2), time: Math.max(1.15, Math.min(2.5, state.speed / 14 * 0.85)), nose: noseOf(state) };
  }
  if (w) {
    if (Math.abs(Math.atan2(Math.sin(noseOf(state) - w.nose), Math.cos(noseOf(state) - w.nose))) > 0.25) { state.whirl = null; return false; }      // it struck something: from here on as after any knock
    w.t += dt; const k = Math.min(1, w.t / w.time), round = k * k * (3 - 2 * k) ; w.nose = w.from + w.turn * round;
    const left = Math.max(0, state.speed - 14 * dt), ry = yawBeside(state.x, state.z), road = ry + (Math.cos(state.yaw - ry) >= 0 ? 0 : Math.PI);
    state.yaw += Math.max(-0.3, Math.min(0.3, Math.atan2(Math.sin(road - state.yaw), Math.cos(road - state.yaw)))) * dt;      // it goes on sliding down the road
    state.speed = left; state.slide = w.nose - state.yaw; state.skid = 1; state.ax = -6; state.lat = Math.sign(w.turn) * 9 * Math.sin(Math.PI * k); state.spin = 0;
    state.x -= Math.sin(state.yaw) * left * dt; state.z -= Math.cos(state.yaw) * left * dt;
    if (k >= 1 && (left < 0.4 || !hand)) {                          // round: it now points where its nose does
      const old = state.yaw, [vx, vz] = velocityOf(state); state.whirl = null; state.held = { a: 14 }; state.speed = 0; state.slide = 0; state.yaw = w.nose;
      if (left > 0.4) setVelocity(state, vx, vz, w.nose);
      camTurn += Math.atan2(Math.sin(old - state.yaw), Math.cos(old - state.yaw)); state.lat = 0;
    }
    return true;
  }
  if (!hand) { state.held = null; return false; }
  if (!state.held) { const v = sp, far = 5 + 5 * Math.min(1, v / 28); state.held = { a: Math.max(8, v * v / (2 * far)) }; }
  const left = Math.max(0, sp - state.held.a * dt), mean = (sp + left) / 2 * Math.sign(state.speed);
  state.slide *= Math.exp(-dt * 7); state.yaw += state.steer * Math.min(1, sp / 12) * 0.35 * dt; state.spin = 0;
  state.x -= Math.sin(state.yaw) * mean * dt; state.z -= Math.cos(state.yaw) * mean * dt; state.speed = left * Math.sign(state.speed);
  state.ax = left > 0 ? -Math.min(14, state.held.a) * Math.sign(mean) : 0; state.lat *= Math.exp(-dt * 8); state.skid = left > 3 ? 1 : 0;
  return true;
}
const world = { grip: 1, wet: 0, onRoad: true, soft: 0, slope: 0, sag: 0, tow: 0, wind: [0, 0] };
/** Close behind another car the air is already moving: less of it to push. */
function slipstream() {
  if (state.speed < 20) return 0;
  let most = 0; const sin = Math.sin(state.yaw), cos = Math.cos(state.yaw);
  for (const t of traffic) { if (t.idle || t.wrecked || t.lane === -1) continue; const dx = t.x - state.x, dz = (t.wz ?? t.z) - state.z, along = -dx * sin - dz * cos; if (along > 3 && along < 32 && Math.abs(dx * cos - dz * sin) < 1.6) most = Math.max(most, 1 - (along - 3) / 29); }
  return most;
}

/** How much of a sand track the road is at z (0: tarmac, 1: all sand), and how it goes up and down under a wheel there (m). */
/** 1 where the road itself is packed snow the whole year. */
const whiteRoad = (z) => (way && !tunnelAt(z) ? way.white(z) * (1 - way.rough(z)) : 0);
const sandTrack = (z) => { const s = wetRoad.u.uSand.value; return smooth(-130, 130, s.x - z) * smooth(-130, 130, z - s.y) * (1 - wetRoad.u.uPave.value * smooth(-0.25, 0.25, Math.sin((s.x - z) * 0.0083776 + 0.6))); };
/* Loose ground rises and falls in long, gentle waves, slanting across the track. The road's picture has the same waves (swell in its shader), so what you see is what the tyres run over. */
const bumpAt = (x, z) => 0.034 * Math.sin(z * 0.21 + x * 0.27) + 0.02 * Math.sin(z * 0.37 - x * 0.6 + 1.3) + 0.008 * Math.sin(z * 0.83 + x * 0.9);
/** How much of the small unevenness of plain tarmac comes through: next to nothing. A car is shaken only where the road is really rough: sand, stones, packed snow. */
const EVEN = 0.12;
/** How a car lies on the steep hill roads: the road rises along z, whichever way the car faces on it. */
const lieOf = (z) => Math.atan2(roadY(z - 1) - roadY(z + 1), 2 * wide(z));
/** How much of the road comes through to the driver just now (0..1): it trembles in the picture, the sound and the controller. */
let feel = 0, thudAt = 0;
/** A tyre running over a joint: a short, low knock through the car. */
function thud(how) {
  const c = sound.ctx, now = performance.now(); if (!c || sound.muted || state.paused || state.photo || now < thudAt) return; thudAt = now + 90;
  const o = c.createOscillator(), v = c.createGain(), t = c.currentTime; o.frequency.setValueAtTime(82, t); o.frequency.exponentialRampToValueAtTime(38, t + 0.09); v.gain.setValueAtTime(Math.min(0.13, 0.05 + how * 0.06) * carVol(), t); v.gain.exponentialRampToValueAtTime(0.0001, t + 0.13); o.connect(v).connect(c.destination); o.start(t); o.stop(t + 0.14);
}
/** The other cars on the road, theirs and ours alike: each tyre follows the ground under it (stones, sand waves, joints), the body moves above it on its springs. m: the car, v: its speed. */
function rideRoad(m, v, dt, still) {
  const u = m.userData; if (!u.wheels?.length || !(dt > 0)) return;
  if (!u.ride) { let top = u.wheels[0].steer; while (top.parent && top.parent !== m) top = top.parent; if (!top.parent) return; u.ride = new THREE.Group(); m.add(u.ride); u.ride.add(top); }
  if (still) { u.ride.rotation.set(0, 0, 0); u.ride.position.y = 0; for (const w of u.wheels) if (w.restY !== undefined) w.steer.position.y = w.restY; return; }
  const { x: X, z: Z } = m.position, sp = Math.abs(v), sin = Math.sin(m.rotation.y), cos = Math.cos(m.rotation.y), rocks = way ? way.rough(Z) : 0, loose = Math.max(sandTrack(Z), Math.max(whiteRoad(Z), tunnelAt(Z) ? 0 : wx.settle) * 0.35) * Math.min(1, sp / 4), grain = rocks ? 0 : EVEN * (1 - 0.7 * wx.settle) * (1 - loose);
  let mean = 0, roll = 0, pitch = 0; const n = u.wheels.length;
  for (const w of u.wheels) {
    if (!w.spot) { m.updateWorldMatrix(true, true); w.spot = u.ride.worldToLocal(w.steer.getWorldPosition(new THREE.Vector3())); w.tall = w.steer.parent.getWorldScale(new THREE.Vector3()).y || 1; w.restY ??= w.steer.position.y; }
    const { x, z } = w.spot, wx_ = X + x * cos + z * sin, wz_ = Z - x * sin + z * cos;
    w.up = (grain ? roadGrain(wx_, wz_, grain, sp * dt) : 0) + (loose > 0.002 ? bumpAt(wx_, wz_) * loose : 0) + (rocks ? rocks * stoneUnder(wx_, wz_) : 0);
    mean += w.up / n; roll += w.up * Math.sign(x) / (n * Math.max(0.5, Math.abs(x))); pitch -= w.up * Math.sign(z) / (n * Math.max(0.8, Math.abs(z)));
  }
  u.rideAx = (u.rideAx || 0) + ((v - (u.rideV ?? v)) / Math.max(dt, 0.008) - (u.rideAx || 0)) * Math.min(1, dt * 6); u.rideV = v;
  const q = springs(u.rideSprings ||= {}, { lean: roll * 0.85, dip: Math.max(-0.045, Math.min(0.045, u.rideAx * 0.0032)) + pitch * 0.85, lift: mean * 0.85 }, dt), lift = Math.max(-0.07, Math.min(0.08, q.lift));
  u.ride.rotation.set(q.dip, 0, q.lean); u.ride.position.y = lift;
  for (const w of u.wheels) w.steer.position.y = w.restY + Math.max(-0.11, Math.min(0.11, w.up - lift - w.spot.x * q.lean + w.spot.z * q.dip)) / w.tall;
}
/** The wipers of the other cars: in rain and snow, each in its own time; they finish the stroke when it stops. */
function wipeOthers(dt) {
  for (const t of traffic) {
    const u = t.mesh.userData, turn = Math.PI * 2; if (!u.wipers?.length || t.idle || t.wrecked || u.isFar) continue;
    const on = (wx.rain > 0.15 || wx.snow > 0.2) && !tunnelAt(t.z); if (!on && u.wipe % turn < 0.05) continue;
    const before = Math.floor(u.wipe / turn); u.wipe += dt * (wx.rain > 0.75 ? 7.2 : 4.6); if (!on && Math.floor(u.wipe / turn) > before) u.wipe = 0; moveWipers(u.wipers, u.wipe);
  }
}
function rideAll(dt) {
  wipeOthers(dt);
  const near = (m) => m.visible && Math.abs(m.position.z - state.z) < 170;
  for (const t of traffic) if (!t.idle && near(t.mesh)) rideRoad(t.mesh, t.speed, dt, t.wrecked);
  for (const f of friends.values()) if (f.mesh && near(f.mesh)) rideRoad(f.mesh, f.speed || 0, dt, f.wrecked);
}
function placeCar(dt) {
  car.position.set(state.x, state.y + 0.034, state.z);           // on top of the tarmac, which lies a little above the road's line
  car.rotation.y = state.yaw;
  const { body, wheels } = car.userData;
  if (car.userData.bodyY === undefined) car.userData.bodyY = body.position.y;
  showHarm(car, noseOf(state), state.speed, performance.now()); const flat = sit(state.dist, state.speed);
  if (state.wrecked) {                                   // slumped on a broken wheel
    body.rotation.set(-0.035, state.slide, 0.085); body.position.y = car.userData.bodyY - 0.1; if (PACKED) { shadowInOne(car.userData); carInOne(car.userData); }      // the burnt parts show, not the joined clean ones
    updateLamps();
    return;
  }
  body.rotation.y = state.slide;
  const fx = state.x - Math.sin(state.yaw) * 2, fz = state.z - Math.cos(state.yaw) * 2;
  const onHere = Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 0.8, ahead = Math.abs(across(fx, fz)) < ROAD_W / 2 + 0.8 ? deckY(fx, fz) : onHere ? Math.max(deckY(fx, fz) - 0.6, footAt(fx, fz, ground)) : footAt(fx, fz, ground);
  const zr = besideZ(state.x, state.z), off_ = state.yaw - roadYaw(zr); car.rotation.order = "YXZ"; car.rotation.z = way && onHere ? lieOf(zr) * Math.sin(off_) : 0; if (inspect.on) car.rotation.z = car.rotation.x = 0; else car.rotation.x = way && onHere ? lieOf(zr) * Math.cos(off_) : Math.max(-0.4, Math.min(0.4, Math.atan2(ahead - (onHere ? deckY(state.x, state.z) : footAt(state.x, state.z, ground)), 2)));
  // The body on its springs: it leans out of bends, dips under braking and squats under power. The tyres follow the ground, the body follows the tyres.
  const u = car.userData, onIt = Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 0.8, loose = onIt ? Math.max(sandTrack(state.z), Math.max(whiteRoad(state.z), tunnelAt(state.z) ? 0 : wx.settle) * 0.35) : 0;      // takes no speed
  const rocks = way && onIt && !inspect.on && !(state.air > 0.05) ? way.rough(state.z) : 0; if (rocks > 0.1) crashShake = Math.max(crashShake, Math.min(0.16, Math.abs(state.speed) * 0.007) * rocks);
  const under = Math.min(1, Math.abs(state.speed) / 4) * loose * (state.air > 0.05 ? 0 : 1); u.under = (u.under || 0) + (under - (u.under || 0)) * Math.min(1, dt * 3);
  const sin = Math.sin(state.yaw + state.slide), cos = Math.cos(state.yaw + state.slide); let mean = 0, roll = 0, pitch = 0;
  const step = Math.abs(state.speed) * dt, grain = onIt && !rocks && !(state.air > 0.05) ? EVEN * (1 - 0.7 * wx.settle) * (1 - loose) : 0, tipX = Math.sin(car.rotation.x), tipZ = Math.sin(car.rotation.z); let below, most = 0;
  for (const w of wheels) {                                // how high the ground is under each tyre
    if (!w.spot) { w.steer.updateWorldMatrix(true, false); w.spot = body.worldToLocal(w.steer.getWorldPosition(new THREE.Vector3())); w.tall = w.steer.parent.getWorldScale(new THREE.Vector3()).y || 1; w.restY ??= w.steer.position.y; }
    const { x, z } = w.spot, wx_ = state.x + x * cos + z * sin, wz_ = state.z - x * sin + z * cos; w.up = inspect.on ? 0 : grain ? roadGrain(wx_, wz_, grain, step) : 0;
    if (!inspect.on && !(state.air > 0.05)) w.up += Math.max(-0.12, Math.min(0.12, (onIt ? deckY(wx_, wz_) : footAt(wx_, wz_) + (below ??= state.y - footAt(state.x, state.z))) - (state.y - z * tipX + x * tipZ)));      // each tyre stands on its own piece of road or ground, over crests, dips and slopes
    if (w.flat) w.up += 0.02 * Math.abs(Math.sin(state.dist * 1.55 + x)) * Math.min(1, Math.abs(state.speed) / 5);      // the torn tyre lifts its corner once a turn
    if (u.under > 0.002) w.up += bumpAt(state.x + x * cos + z * sin, state.z - x * sin + z * cos) * u.under; if (rocks) w.up += rocks * stoneUnder(state.x + x * cos + z * sin, state.z - x * sin + z * cos);
    const jolt = dt > 0 && w.was !== undefined ? Math.abs(w.up - w.was) / Math.max(dt, 0.008) : 0; w.was = w.up; most = Math.max(most, jolt);
    mean += w.up / 4; roll += w.up * Math.sign(x) / (4 * Math.max(0.5, Math.abs(x))); pitch -= w.up * Math.sign(z) / (4 * Math.max(0.8, Math.abs(z)));
  }
  feel = Math.max(feel * Math.exp(-dt * 7), Math.min(1, most * 1.6) * Math.min(1, Math.abs(state.speed) / 3)); if (inspect.on || state.paused) feel = 0; if (most > 0.22 && onIt && !rocks && Math.abs(state.speed) > 4) thud(most);
  const shiver = Math.min(1, Math.abs(state.speed) / 25) * (onIt ? 0.0006 : 0.007), q = springs(u.springs ||= {}, {
    lean: Math.max(-0.075, Math.min(0.075, -(state.lat || 0) * 0.0048)) + roll * 0.85 + flat.lean, dip: Math.max(-0.05, Math.min(0.05, (state.ax || 0) * 0.0032)) + pitch * 0.85 + flat.dip,
    lift: shiver * (Math.sin(state.dist * 0.7) + 0.6 * Math.sin(state.dist * 1.13 + 1)) + mean * 0.85 + Math.max(-0.02, Math.min(0.03, world.sag * 0.012)) + (state.air > 0.05 ? 0.05 : 0) }, dt);
  if (inspect.on) q.lean = q.dip = q.lift = 0;                       // level on the Garage floor
  const lift = Math.max(-0.07, Math.min(0.08, q.lift)); body.rotation.z = q.lean; body.rotation.x = q.dip; body.position.y = u.bodyY + lift;
  for (const w of wheels) w.steer.position.y = w.restY + ((state.air > 0.05 ? (inspect.on ? 0 : -0.05) : Math.max(-0.11, Math.min(0.11, w.up - lift - w.spot.x * q.lean + w.spot.z * q.dip))) - (w.sunk || 0)) / w.tall;      // the tyre stays on the ground while the body moves above it
  for (const w of wheels) {
    const locked = state.whirl || (keys.has("Space") && Math.abs(state.speed) > 1), slipping = w.steer.userData.front ? 0 : Math.min(1.2, state.wheelspin || 0) * 14;
    if (!locked) w.spin.rotation.x += ((state.speed + slipping) * dt) / car.userData.wheelR;   // models face +z inside the car, so forward is a positive spin
    if (w.steer.userData.front) w.steer.rotation.y = Math.abs(state.speed) > 5 ? w.steer.rotation.y + ((state.wheel || 0) - w.steer.rotation.y) * Math.min(1, dt * 14) : state.steer * 0.5;
  }
  updateLamps();
  updateParts(dt);
  const sw = car.userData.steeringWheel;
  if (sw) sw.pivot.quaternion.copy(sw.base).multiply(new THREE.Quaternion().setFromAxisAngle(sw.axis, state.steer * 2.4));
  if (sw?.wheel) moveWheel(sw.wheel, box.gear, keys.has("KeyG"), dt);
  moveHands();
}

const camPos = new THREE.Vector3(), camLook = new THREE.Vector3(), camWas = new THREE.Vector3(), lookWas = new THREE.Vector3();
/* Cameras. C cycles: chase, far chase, bonnet, bumper, driver's seat, cinematic, free orbit.
   Drag with the mouse to look around (it eases back), wheel to zoom; hold Q / E to look left / right, B to look back.
   O is photo mode: the world freezes, drag and zoom freely, Enter saves a picture. */
const CAM_MODES = ["chase", "far", "hood", "bumper", "cockpit", "cinema", "orbit", "drone", "top"];
let aloft = 1;      // how far out the two high cameras are: under a tunnel's roof they come down behind the car
const CAM_NAMES = { drone: "Drone shot", top: "Top view", chase: "Chase camera", far: "Far chase camera", hood: "Bonnet camera", bumper: "Bumper camera",
                    cockpit: "Driver's seat", cinema: "Cinematic camera", orbit: "Free orbit camera — drag to turn, wheel to zoom" };
const look = { yaw: 0, pitch: 0, dist: 7, drag: false, side: 0 };
/* After a crash the camera leaves the car and moves slowly round the wreck, low and close at first, until it is repaired or you choose a camera. */
const crash = { t: 0, off: false };
const crashView = () => !!state.wrecked && settings.crashCam && !crash.off && !state.photo;
function crashCamera(dt) {
  crash.t += dt;
  const out = 1 - Math.exp(-crash.t * 0.6), dist = car.userData.length * 0.5 + 2.1 + 2.3 * out, a0 = across(state.x, state.z), s = a0 > 0 ? -1 : 1;
  const ang = (Math.abs(a0) < RAIL ? yawBeside(state.x, state.z) + s * (Math.PI / 2 + 1.1 * Math.cos(crash.t * 0.2)) : state.yaw + Math.PI + 0.75 + crash.t * 0.17) + look.yaw + look.side;      // on the road it sweeps to and fro on the open side
  const want = new THREE.Vector3(state.x + Math.sin(ang) * dist, car.position.y + 0.75 + 0.95 * out + Math.max(0, look.pitch) * 3, state.z + Math.cos(ang) * dist);
  if (Math.abs(across(state.x, state.z)) < RAIL) {                          // on the road: never behind the barrier or through the tunnel's wall
    const a = across(want.x, want.z), over = Math.abs(a) - (tunnelAt(want.z, 2) ? Math.min(RAIL, TUBE_W) - 0.8 : RAIL - 0.6), yaw = yawBeside(want.x, want.z);
    if (over > 0) { want.x -= Math.sign(a) * over * Math.cos(yaw); want.z += Math.sign(a) * over * Math.sin(yaw); want.y += over * 0.55; }
  }
  want.y = Math.max(want.y, ground(want.x, want.z) + 0.5);
  if (tunnelAt(want.z, 2)) want.y = Math.min(want.y, deckY(want.x, want.z) + TUBE_WALL + 1.5);
  camPos.copy(want); camLook.copy(car.position).y += 0.55;
  camera.position.copy(camPos); camera.lookAt(camLook);
  shakeCamera(0.5);
}
/** No snow and no rain on them: they are in the car. (Said before their programs are made, not when you get in: they would all be made again.) */
function indoors(h) { if (h.indoors) return; h.indoors = true; h.frame.traverse((o) => { if (o.isMesh) sheltered(...[].concat(o.material)); }); }
/** The driver's gloves: made the first time you sit inside, there only in the driver's seat. */
function moveHands() {
  const u = car.userData, want = state.cam === "cockpit" && settings.gloves !== "off";
  if (u.hands && u.hands.look !== settings.gloves) { u.hands.dispose(); u.hands = undefined; }
  if (!want && u.hands === undefined && !LOW_MEM && u.steeringWheel && settings.gloves !== "off" && !state.paused && performance.now() - (u.born ||= performance.now()) > 9000 && (glovesReady() || !(moveHands.busy ||= calmly(skinSteps(), 2).then(() => true)))) {      // made ready beforehand, so that getting in is as smooth as any other view
    u.hands = makeHands(u.steeringWheel, u.body, settings.gloves);
    if (u.hands) { u.hands.frame.visible = false; indoors(u.hands); const h = u.hands.frame; programsInTurn(h, 0).then(() => meshPictures(h, 0)).then(() => rehearse(h)).catch(() => {}); }
  }
  if (!want || !u.steeringWheel) return;
  if (u.hands === undefined) u.hands = makeHands(u.steeringWheel, u.body, settings.gloves);
  if (u.hands) indoors(u.hands);
  u.hands?.move(state.steer * 2.4);
}
/* Changing the view: the camera glides from where it is to the new place, along with the car, instead of jumping there. Changing again on the
   way simply sets off from wherever it has got to. */
const glide = { mode: null, e: 1, t: 1, time: 0.8, fov: 54, wide: 54, at: new THREE.Vector3(), turn: new THREE.Quaternion() };
const gPos = new THREE.Vector3(), gTurn = new THREE.Quaternion(), gUp = new THREE.Vector3(0, 1, 0);
const viewNow = () => (state.photo ? "orbit" : crashView() ? "crash" : state.cam) + (state.photo ? "+" : "");
function placeCamera(dt, snap) {
  const mode = viewNow(), changed = mode !== glide.mode, carTurn = gTurn.setFromAxisAngle(gUp, state.yaw);
  if (snap) glide.e = glide.t = 1;
  else if (changed && glide.mode) {
    glide.at.copy(camera.position).sub(car.position).applyQuaternion(carTurn.clone().invert()); glide.turn.copy(carTurn).invert().multiply(camera.quaternion); glide.wide = camera.fov;
    glide.t = glide.e = 0; glide.time = mode === "crash" ? 1.1 : glide.at.length() > 60 || perf.between ? 0.01 : 0.35;      // (a device that draws few pictures a second changes the view at once: a flight in a handful of jumps only looks slow)
  }
  if (changed && !snap) glide.fov = NaN; else camera.fov = glide.fov;
  glide.mode = mode;
  poseCamera(dt, snap || changed);
  glide.fov = camera.fov;
  if (glide.t >= 1) return;
  glide.t = Math.min(1, glide.t + Math.min(dt, 0.25) / glide.time); const t = glide.t, e = glide.e = t * t * t * (t * (t * 6 - 15) + 10);
  gPos.copy(camera.position).sub(car.position).applyQuaternion(gTurn.setFromAxisAngle(gUp, -state.yaw)); if (gPos.length() > 90) { glide.e = glide.t = 1; return; }      // (a shot from far down the road is cut to)
  const over = Math.sign(glide.at.z) !== Math.sign(gPos.z) || Math.min(glide.at.length(), gPos.length()) < 2.6 ? Math.sin(Math.PI * e) * 0.55 : 0;      // over the roof, not through it
  gPos.lerpVectors(glide.at, gPos, e); gPos.y += over; gPos.applyQuaternion(gTurn.setFromAxisAngle(gUp, state.yaw)).add(car.position);
  gPos.y = Math.max(gPos.y, ground(gPos.x, gPos.z) + 0.35);
  camera.quaternion.copy(gTurn.multiply(glide.turn).slerp(camera.quaternion, e)); camera.position.copy(gPos);
  camera.fov = glide.wide + (glide.fov - glide.wide) * e; camera.updateProjectionMatrix();
}
function poseCamera(dt, snap) {
  camTurn *= Math.exp(-dt * 1.8);
  const mode = state.photo ? "orbit" : crashView() ? "crash" : state.cam, interior = mode === "hood" || mode === "bumper" || mode === "cockpit";
  if (state.photo) return photoPose();
  const k = snap ? 1 : Math.min(1, dt * 3);
  if (Number.isNaN(glide.fov)) camera.fov = (mode === "cockpit" ? 71 : interior ? 66 : mode === "drone" || mode === "top" ? 62 : 54) + (state.photo ? 0 : Math.min(9, Math.abs(state.speed) * 0.11));
  else camera.fov += ((mode === "cockpit" ? 71 : interior ? 66 : mode === "drone" || mode === "top" ? 62 : 54) + (state.photo ? 0 : Math.min(9, Math.abs(state.speed) * 0.11)) - camera.fov) * k;
  camera.near = interior || glide.e < 1 ? 0.05 : 0.1;
  camera.updateProjectionMatrix();
  const seen = mode === "bumper" && glide.e > 0.9 ? "bumper" : "all";
  if (car.userData.shownFor !== seen) {                 // only when the view changes, not every frame
    car.userData.shownFor = seen;
    car.traverse((o) => { if (o.isMesh && !o.userData.lamp) o.visible = seen === "all"; });
  }
  if (car.userData.hands) car.userData.hands.frame.visible = mode === "cockpit";
  if (!look.drag && !state.photo && mode !== "orbit") {          // a mouse look eases back to straight ahead
    look.yaw *= 1 - Math.min(1, dt * 2.5); look.pitch *= 1 - Math.min(1, dt * 2.5);
  }
  const side = (keys.has("KeyQ") ? 1.25 : 0) - (keys.has("KeyE") ? 1.25 : 0) + (keys.has("KeyB") ? Math.PI : 0);
  look.side += (side - look.side) * Math.min(1, dt * 8);
  if (mode === "crash") { crashCamera(dt); return; }
  if (mode === "cinema") { cinematicCamera(dt); return; }

  if (interior) {
    const { body, length: L, height: H } = car.userData;
    const at = mode === "hood" ? new THREE.Vector3(0, H * 0.84, -L * 0.2)
             : mode === "bumper" ? new THREE.Vector3(0, 0.5, -L / 2 - 0.05)
             : car.userData.eye ? car.userData.eye.clone() : new THREE.Vector3(-0.36, H * 0.83, L * 0.06);               // driver's eyes, left seat
    body.updateMatrixWorld(true);
    camera.position.copy(body.localToWorld(at));
    body.getWorldQuaternion(camera.quaternion);
    camera.rotateY(look.yaw + look.side + Math.max(-0.5, Math.min(0.5, state.slide)) * (state.whirl ? 0 : 0.4));
    camera.rotateX(look.pitch - (mode === "cockpit" ? 0.07 : 0.03));      // from the seat a little lower: road, wheel, dials and mirror together
    shakeCamera(mode === "bumper" ? 1.4 : 1);
    return;
  }
  // Outside: chase, far chase and free orbit all circle the car at a distance and height.
  const free = mode === "orbit";
  const drone = mode === "drone" || mode === "top", quick = Math.min(1, Math.abs(state.speed) / 60);
  if (drone) aloft += ((tunnelAt(state.z, 30) ? 0 : 1) - aloft) * (snap ? 1 : Math.min(1, dt * 2.2));
  const back = mode === "top" ? 11 + quick * 3 : 19 + quick * 5, up = mode === "top" ? 23 + quick * 5 : 9.5 + quick * 2.5;      // the drone follows far behind and above; the top view looks down on the car and all that lies round it
  const dist = free ? look.dist : drone ? 6.4 + (back - 6.4) * aloft : mode === "far" ? 8.4 : 5.5, rise = free ? 0 : drone ? 1.85 + (up - 1.85) * aloft : mode === "far" ? 2.6 : 1.62;
  const ang = state.yaw + (free ? 0 : camTurn) + (free ? look.yaw : look.yaw + look.side), pitch = free ? 0.25 + look.pitch : look.pitch * 0.6;
  const dir = new THREE.Vector3(Math.sin(ang), 0, Math.cos(ang));          // from the car back towards the camera
  const want = car.position.clone().addScaledVector(dir, dist * Math.cos(pitch)).add(new THREE.Vector3(0, rise + dist * Math.sin(pitch), 0));
  want.y = Math.max(want.y, ground(want.x, want.z) + 1.2);
  if (tunnelAt(want.z, 2)) {                                               // stay inside the tube
    const a = across(want.x, want.z), over = Math.abs(a) - (TUBE_W - 0.8), yaw = yawBeside(want.x, want.z);
    if (over > 0) { want.x -= Math.sign(a) * over * Math.cos(yaw); want.z += Math.sign(a) * over * Math.sin(yaw); }
    want.y = Math.min(want.y, deckY(want.x, want.z) + TUBE_WALL + 1.5);
  }
  const target = free ? car.position.clone().add(new THREE.Vector3(0, 0.8, 0))
                      : car.position.clone().addScaledVector(dir, mode === "top" ? -5 - 2 * aloft : drone ? -5 - 5 * aloft : -5).add(new THREE.Vector3(0, drone ? 1.05 - 0.6 * aloft : 1.05, 0));
  // It trails behind by the same amount at the same speed, whether a picture took 10 or 30 ms: a plain step towards the car would make it jerk to and fro.
  if (snap || free || !(dt > 0)) { camPos.copy(want); camLook.copy(target); }
  else { const E = Math.exp(-dt * 6), trail = (at, to, was) => { const by = (1 - E) / 6 / dt; at.set(to.x - (was.x - at.x) * E - (to.x - was.x) * by, to.y - (was.y - at.y) * E - (to.y - was.y) * by, to.z - (was.z - at.z) * E - (to.z - was.z) * by); }; trail(camPos, want, camWas); trail(camLook, target, lookWas); }
  camWas.copy(want); lookWas.copy(target);
  camera.position.copy(camPos);
  camera.lookAt(camLook);
  if (!free && mode !== "top") gazeUp();
  if (!free && !drone) shakeCamera(0.6);
}
function setCamera(mode) {
  state.cam = mode; crash.off = true; cine.until = 0; look.yaw = look.pitch = 0;
  flashWarn(CAM_NAMES[mode], 1400);
}
/* Photo mode: photo.js has the places, the lenses and the panel; here the camera is set, and what is chosen is shown. */
const photo = { set: freshPhoto(), rev: 0, was: null, pass: null, inside: false, panel: null, moved: 0 };
const P0 = freshPhoto();
function photoView(i) {
  const n = PHOTO_VIEWS.length, S = photo.set; S.view = ((i % n) + n) % n; const v = PHOTO_VIEWS[S.view], long = Math.max(1, (car?.userData.length || 4.6) / 4.7);
  Object.assign(S, { mm: v.mm || 24, roll: 0, up: 0, side: 0, fore: 0, move: "none", dist: (v.dist || 6) * (v.dist < 3 ? 1 : long), yaw: 0, tilt: 0 });
  look.yaw = v.yaw || 0; look.pitch = v.pitch || 0; photoTell(); $("photoView").textContent = v.name; photo.rev++;
}
/** The dragging and the panel's sliders move the same camera: this tells the panel where the drag has brought it. */
function photoTell() { const S = photo.set; S.yaw = Math.round((((look.yaw * 180 / Math.PI + 180) % 360) + 360) % 360 - 180); S.tilt = Math.round(look.pitch * 360 / Math.PI) / 2; }
function photoPose() {
  const S = photo.set, v = PHOTO_VIEWS[S.view], { body, length: L, height: H, width: W } = car.userData; photo.inside = !!v.seat;
  camera.near = v.dist ? 0.08 : 0.03; camera.fov = Math.atan(12 / S.mm) * 360 / Math.PI; camera.updateProjectionMatrix();
  if (car.userData.shownFor !== "all") { car.userData.shownFor = "all"; car.traverse((o) => { if (o.isMesh && !o.userData.lamp) o.visible = true; }); }
  if (car.userData.hands) car.userData.hands.frame.visible = false;
  for (const w of car.userData.wheels || []) if (w.steer.userData.front) w.steer.rotation.y = S.steer * Math.PI / 180;
  if (S.move !== "none" && !look.drag) { const t = Math.min(0.05, photoPose.dt || 0.016); photo.rev++; photo.moved += t; if (S.move === "turn") look.yaw += t * 0.25; else if (S.move === "turnback") look.yaw -= t * 0.25; else if (S.move === "in") S.mm = Math.min(300, S.mm * (1 + t * 0.09)); else if (S.move === "out") S.mm = Math.max(10, S.mm * (1 - t * 0.09)); else if (S.move === "crane") { S.up = Math.min(12, S.up + t * 0.45); } else S.side = Math.sin(photo.moved * 0.4) * 2.2; photoTell(); photo.panel?.follow(); }
  const step = Math.min(0.05, photoPose.dt || 0.016) * (keys.has("ShiftLeft") ? 6 : 1.8) * (v.dist ? 1 : 0.25), go = (a, b) => (keys.has(a) ? step : 0) - (keys.has(b) ? step : 0), a = go("KeyW", "KeyS") + go("ArrowUp", "ArrowDown"), b = go("KeyD", "KeyA") + go("ArrowRight", "ArrowLeft"), c = go("KeyR", "KeyF"), r = go("KeyX", "KeyZ");
  if (a || b || c || r) { S.fore += a; S.side += b; S.up += c; S.roll += r * 12; photo.rev++; photo.panel?.follow(); }
  body.updateMatrixWorld(true); let aimAt = null, over_ = 0;
  if (v.dist) {
    const aim = v.aim || [0, 0.8 / H, 0], ang = state.yaw + look.yaw, flat = Math.cos(look.pitch), dir = new THREE.Vector3(Math.sin(ang) * flat, Math.sin(look.pitch), Math.cos(ang) * flat);
    const at = body.localToWorld(new THREE.Vector3(aim[0] * W / 2, 0, aim[2] * L / 2)); at.y = car.position.y + aim[1] * H; camera.position.copy(at).addScaledVector(dir, S.dist);
    camera.up.set(0, 1, 0); if (flat < 0.05) camera.up.set(-Math.sin(ang), 0, -Math.cos(ang)); camera.lookAt(at); camera.up.set(0, 1, 0); aimAt = at; over_ = flat;
  } else {
    const e = car.userData.eye ? car.userData.eye.clone() : new THREE.Vector3(-0.36, H * 0.83, L * 0.06), off = v.off || (Array.isArray(v.seat) ? v.seat : [0, 0, 0]);
    if (v.seat) { if (v.seat === "mirror") e.x *= -1; else if (v.seat === "middle") e.x = 0; e.add(new THREE.Vector3(...off)); } else e.set(v.on[0] * W / 2, v.on[1] * H, v.on[2] * L / 2);
    camera.position.copy(body.localToWorld(e)); body.getWorldQuaternion(camera.quaternion); camera.rotateY(look.yaw); camera.rotateX(look.pitch);
  }
  const up = new THREE.Vector3(0, 1, 0), right = new THREE.Vector3(1, 0, 0).applyQuaternion(camera.quaternion).setY(0).normalize(), ahead = new THREE.Vector3().crossVectors(up, right);
  camera.position.addScaledVector(up, S.up).addScaledVector(right, S.side).addScaledVector(ahead, S.fore);
  if (v.dist) { const q = camera.position; q.y = Math.max(q.y, (Math.abs(across(q.x, q.z)) < ROAD_W / 2 + 0.6 ? deckY(q.x, q.z) : ground(q.x, q.z)) + 0.14); if (tunnelAt(q.z, 2)) { const d = across(q.x, q.z), over = Math.abs(d) - (TUBE_W - 0.8), w = yawBeside(q.x, q.z); if (over > 0) { q.x -= Math.sign(d) * over * Math.cos(w); q.z += Math.sign(d) * over * Math.sin(w); } q.y = Math.min(q.y, deckY(q.x, q.z) + TUBE_WALL + 2); }
    if (over_ > 0.05) camera.lookAt(aimAt.addScaledVector(up, S.up).addScaledVector(right, S.side).addScaledVector(ahead, S.fore)); }      // (wherever the ground has pushed the camera, it looks at the same spot)
  camera.rotateZ(-S.roll * Math.PI / 180);
}
/** What is chosen for the colours and the lens, in the last step of the picture; without photo mode everything is as it was. */
function photoTone() {
  if (!lensPass) return; const U = lensPass.uniforms, S = state.photo ? photo.set : P0, f = FILTERS[S.filter]?.[1] || {};
  U.uEV.value = Math.pow(2, S.ev + (f.ev || 0)); U.uCon.value = (1 + S.con / 100) * (f.con || 1); U.uSat.value = Math.max(0, 1 + S.sat / 100) * (f.sat ?? 1); U.uMono.value = f.mono || 0; U.uVig.value = S.vig / 100; U.uGrainX.value = S.grain / 100 * 0.32; U.uSharpX.value = S.sharp / 100 * 0.11;
  const w = S.warm / 100, t = S.tintG / 100, a = f.tint || [1, 1, 1], b = f.shade || a; U.uHi.value.set(a[0] * (1 + 0.32 * w + 0.08 * t), a[1] * (1 - 0.14 * t), a[2] * (1 - 0.34 * w + 0.08 * t)); U.uLo.value.set(b[0] * (1 + 0.32 * w + 0.08 * t), b[1] * (1 - 0.14 * t), b[2] * (1 - 0.34 * w + 0.08 * t));
}
const photoFar = () => (photo.set.focus ? focusAt(photo.set.focus) : Math.max(0.35, PHOTO_VIEWS[photo.set.view].dist ? camera.position.distanceTo(car.position) - 0.8 : 6)), photoHole = () => { const f = STOPS[photo.set.stop]; return f ? Math.min(0.12, photo.set.mm / 1000 / (2 * f) * 6.5) : 0; };
/** The blur while the view is still being moved; the fine photo then works it out properly. */
async function photoLens() {
  const f = STOPS[photo.set.stop]; $("photoLens").querySelector("b").textContent = f ? "f/" + f : "Everything sharp"; $("photoFocus").hidden = !f; $("photoFocus").querySelector("b").textContent = photo.set.focus ? photoFar().toFixed(1) + " m" : "Car";
  if (f && !photo.pass) { const { BokehPass } = await import("three/addons/postprocessing/BokehPass.js"); if (photo.pass) return; photo.pass = new BokehPass(scene, camera, { focus: 6, aperture: 0, maxblur: 0 }); composer.insertPass(photo.pass, air ? 2 : 1); }
  if (photo.pass) { const n = STOPS[photo.set.stop]; photo.pass.enabled = state.photo && !!n; if (n) { photo.pass.uniforms.aperture.value = 0.0005 * 1.4 / n; photo.pass.uniforms.maxblur.value = 0.01 * Math.sqrt(1.4 / n); } }
}
function photoLight() { const T = PHOTO_LIST.time.map(([k]) => k); settings.time = T[(T.indexOf(hourNow()) + 1) % T.length]; applyTime(); photo.rev++; }
function takeSky(key) { wx.kind = skyKind(key); wx.monsoon = MONSOONS[key] ? key : null; const { name, base, ...is } = skyOf(key); Object.assign(wx, is); }
function photoWeather() { takeSky(weatherWanted()); wx.settle = wx.kind === "snow" ? 0.5 : 0; }
function photoChanged(k) {
  const S = photo.set; photo.rev++;
  if (k === "yaw") look.yaw = S.yaw * Math.PI / 180; if (k === "tilt") look.pitch = S.tilt * Math.PI / 180; if (k === "stop" || k === "focus") photoLens(); if (k === "ratio" || k === "grid") photo.panel.frame(); if (k === "move") photo.moved = 0;
}
const PHOTO_LIST = { time: [["day", "Daylight"], ["golden", "Golden hour"], ["sunset", "Red sunset"], ["dusk", "Dusk"], ["blue", "Blue hour"], ["late", "Late dusk"], ["night", "Night"]], weather: [["clear", "Clear"], ["cloudy", "Cloudy"], ["rain", "Rain"], ["storm", "Storm"], ["snow", "Snow"], ["fog", "Fog"]], grade: [["natural", "Natural"], ["cinema", "Cinematic"], ["vivid", "Vivid"], ["warm", "Warm"], ["cool", "Cool"], ["film", "Old film"]], lights: [["off", "Off"], ["low", "Low beam"], ["high", "High beam"]] };
function photoPlaces() { return stored("rfr-photo-places") || {}; }
function makePhotoPanel() {
  if (photo.panel) return photo.panel;
  const pickOf = (key, now, pick) => () => ({ options: PHOTO_LIST[key], value: now(), pick: (v) => { pick(v); photo.rev++; } });
  return (photo.panel = photoPanel($("stage"), {
    set: photo.set, changed: photoChanged, view: photoView, back(k) { photo.set[k] = k === "dist" ? 6.5 : k === "mm" ? PHOTO_VIEWS[photo.set.view].mm || 24 : P0[k]; photoChanged(k); },
    lists: { time: pickOf("time", () => hourNow(), (v) => { settings.time = v; applyTime(); }), weather: pickOf("weather", () => wx.kind, (v) => { settings.weather = v; photoWeather(); }), grade: pickOf("grade", () => settings.grade, (v) => { settings.grade = v; }), lights: pickOf("lights", () => (lamps.on ? (lamps.high ? "high" : "low") : "off"), (v) => { if (state.wrecked) return; lamps.on = v !== "off"; lamps.high = v === "high"; }) },
    act(k) { photo.rev++; if (k === "hazard") return signal("hazard"); const list = car.userData.openings.filter((p) => p.kind === k); if (!list.length) return flashWarn(`This model has no separate ${PART_NAME[k].toLowerCase()} to open`, 2000); const open = list[0].want ? 0 : 1; for (const p of list) p.want = open; photo.opened = true; },
    random() { const R = Math.random, S = photo.set, pick = (a) => a[Math.floor(R() * a.length)]; let i; do i = Math.floor(R() * PHOTO_VIEWS.length); while (!PHOTO_VIEWS[i].dist); photoView(i); look.yaw += (R() - 0.5) * 0.7; photoTell(); S.stop = pick([0, 5, 6, 8, 8]); S.filter = pick(["none", "none", "none", ...Object.keys(FILTERS)]); S.roll = R() < 0.25 ? (R() - 0.5) * 16 : 0; settings.time = pick(PHOTO_LIST.time)[0]; applyTime(); photoLens(); photo.rev++; },
    reset() { Object.assign(photo.set, freshPhoto()); photoView(0); settings.grade = photo.was.grade; settings.time = photo.was.time; settings.weather = photo.was.weather; applyTime(); photoWeather(); photoLens(); },
    slots: { has: (i) => !!photoPlaces()[i], keep(i) { const all = photoPlaces(); all[i] = { set: { ...photo.set }, yaw: look.yaw, pitch: look.pitch }; localStorage.setItem("rfr-photo-places", JSON.stringify(all)); }, go(i) { const p = photoPlaces()[i]; Object.assign(photo.set, freshPhoto(), p.set); if (!PHOTO_VIEWS[photo.set.view]) photo.set.view = 0; look.yaw = p.yaw; look.pitch = p.pitch; $("photoView").textContent = PHOTO_VIEWS[photo.set.view].name; photoLens(); photo.rev++; }, clear() { localStorage.removeItem("rfr-photo-places"); } },
  }));
}
function setPhoto(on) {
  state.photo = on; fine.n = 0; fine.key = ""; if (!on && fine.sum) { fine.sum.dispose(); fine.one.dispose(); fine.sum = null; }
  document.body.classList.toggle("photo", on); document.body.classList.remove("ph-clean");
  if (on) { photo.was = { time: settings.time, weather: settings.weather, grade: settings.grade, wx: { ...wx }, on: lamps.on, high: lamps.high, dist: look.dist }; Object.assign(photo.set, freshPhoto()); makePhotoPanel(); photoView(0); photo.panel.draw(); }
  else if (photo.was) {
    const w = photo.was; photo.was = null; photo.inside = false; const hour = settings.time !== w.time; Object.assign(settings, { time: w.time, weather: w.weather, grade: w.grade }); if (hour) applyTime(); Object.assign(wx, w.wx); lamps.on = w.on; lamps.high = w.high; look.dist = w.dist; look.yaw = look.pitch = 0;
    if (photo.opened) { photo.opened = false; for (const p of car.userData.openings) p.want = 0; } camera.up.set(0, 1, 0); glide.mode = null; glide.fov = 54;
  }
  photoLens(); photoTone(); if (perf.scale < 1) applyQuality();      // a photo is always taken at full size
  keys.clear();
  updateSound();
}
/* The fine photo: the drive stands still, so the same moment is drawn dozens of times, each from another spot of the lens's opening (a diaphragm with seven blades, so lights out of
   focus turn into soft seven-sided discs), from another place within each dot, and with the sun at another spot of its own face. The mean of them all is the picture: true depth of
   field, true soft shadows and edges without a single step. It starts by itself as soon as the view is left alone and gets finer while you look. */
const fine = { n: 0, most: 72, key: "", since: 0, one: null, sum: null, quad: null, add: null };
function finePhoto(t) {
  const c = camera, key = [...c.position.toArray(), ...c.quaternion.toArray(), (car.userData.openings || []).reduce((q, p) => q + p.a, 0), c.fov, photo.rev, settings.time, settings.grade, viewW(), viewH(), composer.scale].map((v) => (typeof v === "number" ? v.toFixed(4) : v)).join();
  if (key !== fine.key) { fine.key = key; fine.since = t; fine.n = 0; return false; }
  if (t - fine.since < 450) return false; if (fine.n >= fine.most) return true;
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  if (!fine.sum) {
    const make = (type) => new THREE.WebGLRenderTarget(1, 1, { type, depthBuffer: false }); fine.one = make(THREE.UnsignedByteType); fine.sum = make(THREE.FloatType); fine.quad = new FullScreenQuad();
    const mat = (more) => new THREE.ShaderMaterial({ uniforms: { tIn: { value: null }, uPart: { value: 1 } }, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }", ...more });
    fine.add = mat({ fragmentShader: "uniform sampler2D tIn; varying vec2 vUv; void main() { vec3 c = texture2D(tIn, vUv).rgb; gl_FragColor = vec4(c * c, 1.0); }", blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, blendEquation: THREE.AddEquation });
    fine.show = mat({ fragmentShader: "uniform sampler2D tIn; uniform float uPart; varying vec2 vUv; void main() { gl_FragColor = vec4(sqrt(texture2D(tIn, vUv).rgb * uPart), 1.0); }" });
  }
  if (fine.sum.width !== size.x || fine.sum.height !== size.y) { fine.one.setSize(size.x, size.y); fine.sum.setSize(size.x, size.y); }
  const n = fine.n, was = renderer.getRenderTarget(), halton = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
  if (!n) { renderer.setRenderTarget(fine.sum); renderer.setClearColor(0, 0); renderer.clear(); }
  // one spot of the opening, evenly over a seven-sided hole
  const a = halton(n + 1, 2) * Math.PI * 2, blades = photo.set.blades, blade = Math.PI * 2 / (blades || 7), side = blades ? Math.cos(blade / 2) / Math.cos((a % blade) - blade / 2) : 1, r = Math.sqrt(halton(n + 1, 3)) * side * photoHole();
  const ox = Math.cos(a) * r, oy = Math.sin(a) * r, far = photoFar(), P0 = c.position.clone(), proj = c.projectionMatrix.clone(), sunAt = sun.position.clone(), bokeh = photo.pass?.enabled;
  // the shutter stays open while the car drives on: with the camera moving along, the world streaks past a sharp car; with it standing still, the car streaks past
  const open = SHUTTER[photo.set.shutter], run = open ? ((n * 0.61803399 + 0.5) % 1 - 0.5) * open * Math.max(14, Math.abs(state.speed)) : 0, shift = new THREE.Vector3(-Math.sin(state.yaw) * run, 0, -Math.cos(state.yaw) * run), carAt = car.position.clone(), spins = (car.userData.wheels || []).map((w) => w.spin.rotation.x);
  if (open) { car.position.add(shift); if (Math.abs(shift.z) > 0) car.position.y += roadY(state.z + shift.z) - roadY(state.z); if (photo.set.pan) c.position.add(shift).y += car.position.y - carAt.y; (car.userData.wheels || []).forEach((w, i) => { w.spin.rotation.x = spins[i] + run / car.userData.wheelR; }); car.updateMatrixWorld(true); }
  c.translateX(ox); c.translateY(oy); const e = c.projectionMatrix.elements; e[8] -= ox * e[0] / far + (halton(n + 1, 5) - 0.5) * 2 / size.x; e[9] -= oy * e[5] / far + (halton(n + 1, 7) - 0.5) * 2 / size.y; c.projectionMatrixInverse.copy(c.projectionMatrix).invert(); c.updateMatrixWorld();
  const q = halton(n + 1, 11) * Math.PI * 2, w = Math.sqrt(halton(n + 1, 13)) * 200 * 0.0047; sun.position.x += Math.cos(q) * w; sun.position.y += Math.sin(q) * w * 0.7; sun.position.z += Math.sin(q) * w * 0.7;
  if (bokeh) photo.pass.enabled = false; const out = composer.out; composer.out = fine.one; composer.hold = true; const mine = composer.scale === 1 && composer.world.samples > 0;
  try { composer.render(); } finally { composer.out = out; composer.hold = false; if (bokeh) photo.pass.enabled = true; c.position.copy(P0); c.projectionMatrix.copy(proj); c.projectionMatrixInverse.copy(proj).invert(); c.updateMatrixWorld(); sun.position.copy(sunAt); if (open) { car.position.copy(carAt); (car.userData.wheels || []).forEach((w, i) => { w.spin.rotation.x = spins[i]; }); car.updateMatrixWorld(true); } }
  const auto = renderer.autoClear; renderer.autoClear = false; fine.add.uniforms.tIn.value = (mine ? composer.small : fine.one).texture; fine.quad.material = fine.add; renderer.setRenderTarget(fine.sum); fine.quad.render(renderer); fine.n = n + 1; finePaint(); renderer.autoClear = auto; renderer.setRenderTarget(was);
  return true;
}
function finePaint() { fine.show.uniforms.tIn.value = fine.sum.texture; fine.show.uniforms.uPart.value = 1 / fine.n; fine.quad.material = fine.show; renderer.setRenderTarget(null); fine.quad.render(renderer); }
function savePhoto() {
  if (fine.n > 3) finePaint(); else composer.render();
  let pic = renderer.domElement; const S = photo.set; if (S.ratio) { const W = pic.width, H = pic.height, w = Math.round(Math.min(W, H * S.ratio)), h = Math.round(w / S.ratio), c = document.createElement("canvas"); c.width = w; c.height = h; c.getContext("2d").drawImage(pic, (W - w) / 2, (H - h) / 2, w, h, 0, 0, w, h); pic = c; }
  if (journey?.onPhoto(pic)) return;           // Journey: into the postcard album instead of a download
  pic.toBlob((b) => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(b);
    a.download = "roam-free-ride-" + new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-") + (S.png ? ".png" : ".jpg");
    a.click(); flashWarn("Photo saved", 1500);
    setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }, S.png ? "image/png" : "image/jpeg", 0.95);
}

/** Road texture through the tyres: a small, fast tremble that grows with speed, more off the road; and a slight lean into turns. */
function shakeCamera(k) {
  const t = state.time, sp = Math.min(1, Math.abs(state.speed) / 60);
  const rough = Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 0.8 ? 1 : 3.5;
  const a = (0.0025 * sp * rough + 0.0032 * feel) * k;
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
    polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -12 }), MARKS);
  fx.marks.count = 0; fx.marks.frustumCulled = false;
  scene.add(fx.marks);

  const N = 260, c = document.createElement("canvas"); c.width = c.height = 64;
  const g = c.getContext("2d"), grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,255,255,1)"); grd.addColorStop(0.5, "rgba(255,255,255,0.45)"); grd.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = grd; g.fillRect(0, 0, 64, 64);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(N * 3), 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(new Float32Array(N * 4), 4));
  fx.dust = new THREE.Points(geo, new THREE.PointsMaterial({ size: 1.15, map: new THREE.CanvasTexture(c), vertexColors: true, transparent: true,
    depthWrite: false, sizeAttenuation: true }));
  // a puff is a flat picture: it is weighed a little nearer than it stands, so the road doesn't cut it off in a straight line
  fx.dust.material.onBeforeCompile = (sh) => { sh.vertexShader = sh.vertexShader.replace("#include <project_vertex>", `#include <project_vertex>
    { vec4 near = projectionMatrix * vec4( mvPosition.xy, mvPosition.z + min( 1.3, - mvPosition.z * 0.5 ), 1.0 ); gl_Position.z = near.z / near.w * gl_Position.w; }`); };
  fx.dust.frustumCulled = false;
  scene.add(fx.dust);
  for (let i = 0; i < N; i++) fx.parts.push({ life: 0, max: 1, v: new THREE.Vector3(), col: new THREE.Color() });
}
const DUST = new THREE.Color(0.62, 0.5, 0.36), SMOKE = new THREE.Color(1.05, 1.05, 1.1);
/* Water crossings. Faster than 30 km/h the water stands up high beside the car and comes over the bonnet. */
const FAST_WATER = 30 / 3.6; let wash = 0;      // wash: how much of it is running down our own bonnet and windscreen (0 to 1)
/** A car at x, z, pointing along yaw with v m/s, in the water: every wheel throws fans to its side; fast, the nose throws up a high wave as well. owner keeps count. */
function fordWave(owner, x, z, yaw, v, size, dt) {
  const sp = Math.abs(v), way_ = Math.sign(v) || 1, k = Math.min(1, sp / 26), rx = Math.cos(yaw), rz = -Math.sin(yaw), fx_ = -Math.sin(yaw) * way_, fz = -Math.cos(yaw) * way_, half = (size.width || 1.9) / 2, long = (size.length || 4.5) / 2, y = deckY(x, z) + 0.12 + RISE, high = smooth(FAST_WATER, 20, sp) + 0.75 * smooth(20, 42, sp), fast = sp > FAST_WATER,      // the faster, the higher
     R = Math.random;
  const hard = smooth(4, 34, sp), many = Math.max(1, Math.min(7, Math.ceil(sp * dt / 0.8))), beat = Math.max(0.7, dt * 60 / many);      // the whole way since the last picture ploughs the water, however few pictures there are
  for (let j = 0; j < many; j++) { const back = sp * dt * j / many;
  for (const e of [-1, 1]) for (const h of many > 2 ? [1.4] : [-1.4, 1.4]) touch(x + rx * e * 0.95 + fx_ * (h - back), z + rz * e * 0.95 + fz * (h - back), 0.34, (0.005 + 0.011 * k) * Math.min(3, beat));      // each wheel ploughs its own waves
  for (const e of [-1, 1]) touch(x + rx * e * half * 0.75 + fx_ * (long + 0.25 - back), z + rz * e * half * 0.75 + fz * (long + 0.25 - back), 0.55 + 0.35 * hard, (0.004 + 0.02 * hard) * Math.min(3, beat));      // and the nose pushes a bow wave before it, that spreads into a V behind
  }
  owner.fordOwed = Math.min(130, (owner.fordOwed || 0) + dt * (90 + 330 * k));
  for (; owner.fordOwed >= 1; owner.fordOwed--) {
    const age = dt * R(), front = R() < 0.5, side = R() < 0.5 ? -1 : 1, mist = R() < 0.06, out = side * (1 + 7.5 * R()) * (0.35 + 0.8 * k) * (mist ? 0.4 : 1), carry = sp * (mist ? 0.25 : 0.35 + 0.3 * R()), up = mist ? 0.6 : (1 + (front ? 5.6 : 4) * R()) * (0.35 + 0.8 * k), along = (front ? 0.62 : -0.6) * long - sp * age;
    fordFx.add(x + rx * side * (half - 0.05) + fx_ * along, y, z + rz * side * (half - 0.05) + fz * along, rx * out + fx_ * carry, up, rz * out + fz * carry, mist ? 1.6 : 0.45 + 0.45 * R(), mist ? 1 : 0, age);
  }
  if (!fast) return;
  owner.waveOwed = Math.min(170, (owner.waveOwed || 0) + dt * (170 + 300 * high));
  for (; owner.waveOwed >= 1; owner.waveOwed--) {
    const over = R() < 0.5, at = R() * 2 - 1, side = over ? at : Math.sign(at) || 1, age = dt * R(), step_ = sp * age;
    if (over) {      // up from the bumper and back over the bonnet: gone again where the windscreen ends
      const carry = sp * (0.62 + 0.24 * R()), life = Math.min(0.95, 2.1 / Math.max(1.5, sp - carry)), up = 3.1 + (1.6 + 2.2 * high) * R(), px = x + rx * at * half * 0.9 + fx_ * (long - step_), pz = z + rz * at * half * 0.9 + fz * (long - step_);
      fordFx.add(px, y + 0.25, pz, rx * at * 1.3 + fx_ * carry, up, rz * at * 1.3 + fz * carry, life, 0, age);
    } else {         // the two high wings of water beside the nose
      const out = side * (1.6 + 4.5 * R()), carry = sp * (0.45 + 0.35 * R()), up = 4.2 + (2.2 + 3.4 * high) * R(), px = x + rx * side * half + fx_ * (long * 0.8 - step_), pz = z + rz * side * half + fz * (long * 0.8 - step_);
      fordFx.add(px, y + 0.1, pz, rx * out + fx_ * carry, up, rz * out + fz * carry, 0.8 + 0.7 * R(), 0, age);
    }
  }
}
function updateTyreEffects(dt, onRoad, real = dt) {
  const sp = Math.abs(state.speed), rear = car.userData.wheels.filter((w) => !w.steer.userData.front);
  const skid = onRoad && sp > 3 && !state.air && (Math.abs(state.slide) > 0.16 || state.skid > 0.15 || state.wheelspin > 0.25 || (keys.has("Space") && sp > 6) || (state.braking && sp > 18));
  const timber = lakes.length > 0 && ((p) => !!p && onPier(p, roadSpot, state.x, state.z, 0.5))(lakeNear(lakes, besideZ(state.x, state.z), LAKE_HALF + 14));      // planks take no tyre marks
  const splash = way && onRoad ? way.wet(state.z) : 0, sandHere = onRoad && (sandTrack(state.z) > 0.5 || !!way && way.rough(state.z) > 0.6 && way.wet(state.z) < 0.05 && wx.wet < 0.35 && Math.abs(way.ford(state.z)) > 66), dusty = (!onRoad || sandHere) && sp > 3, wetRoadUnder = onRoad && wx.wet > 0.35, tyres = [];     // (a wet road throws up water instead: see makeSpray in weather.js)
  const p = new THREE.Vector3();
  rear.forEach((w, k) => {
    w.steer.getWorldPosition(p);
    p.y += 0.035 - car.userData.wheelR; tyres.push(p.clone());
    const prev = fx.prev[k];
    if (skid && prev && prev.distanceTo(p) > 0.05 && prev.distanceTo(p) < 3 && !timber) {
      const m = new THREE.Matrix4(), q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.atan2(p.y - prev.y, Math.hypot(p.x - prev.x, p.z - prev.z)), Math.atan2(p.x - prev.x, p.z - prev.z), 0, "YXZ"));
      m.compose(prev.clone().add(p).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, prev.distanceTo(p) + 0.04));
      fx.marks.setMatrixAt(fx.markI, m);
      fx.markI = (fx.markI + 1) % 600;
      fx.marks.count = Math.max(fx.marks.count, fx.markI || 600);
      fx.marks.instanceMatrix.needsUpdate = true;
    }
    fx.prev[k] = skid ? (prev && prev.distanceTo(p) <= 0.05 ? prev : p.clone()) : null;
    if (dusty || (skid && !wetRoadUnder)) {                         // a puff or two behind each rear wheel
      const n = dusty ? Math.min(3, 1 + sp / 15) : 1;
      for (let j = 0; j < n; j++) {
        const q = fx.parts[fx.next]; fx.next = (fx.next + 1) % fx.parts.length;
        q.life = q.max = (dusty ? 0.7 : 0.4) + Math.random() * 0.45;      // thin and soon gone, so the road and the car stay sharp
        q.pos = p.clone().add(new THREE.Vector3((Math.random() - 0.5) * 0.4, dusty ? 0 : 0.15, (Math.random() - 0.5) * 0.4));
        const back = (dusty ? 2.6 : 1.2) + Math.random() * sp * dt; q.pos.x += Math.sin(state.yaw) * back; q.pos.z += Math.cos(state.yaw) * back;      // spread along the way driven since the last picture, not in one heap
        if (dusty) q.pos.y = (sandHere ? deckY(p.x, p.z) : ground(p.x, p.z)) + 0.1;
        q.v.set((Math.random() - 0.5) * 1.5, 0.6 + Math.random() * 1.2, (Math.random() - 0.5) * 1.5)
           .add(new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)).multiplyScalar(sp * 0.12));
        q.col.copy(dusty ? DUST : SMOKE);
        q.a = dusty ? Math.min(0.1, 0.03 + sp / 420) : 0.055;
      }
    }
  });
  // through the ford: our own car, and every other one, throws the water up the same way
  if (way && !state.paused && fordFx) {
    if (splash > 0.3 && sp > 2 && !(state.air > 0.05)) fordWave(car, state.x, state.z, state.yaw, state.speed, car.userData, real);
    wash = Math.max(0, wash - real / 4.5); if (splash > 0.3 && sp > FAST_WATER) wash = Math.max(wash, 0.45 + 0.55 * smooth(FAST_WATER, 16, sp));      // over the bonnet and against the windscreen
    for (const t of traffic) {
      if (t.idle || Math.abs(t.z - state.z) > 150 || !(way.wet(t.z) > 0.3)) continue; const m = t.mesh, v = Math.abs(t.speed || 0); if (v < 2) continue;
      fordWave(t, m.position.x, m.position.z, m.rotation.y, v, m.userData, real);
      const dx = Math.hypot(m.position.x - state.x, m.position.z - state.z); if (v > FAST_WATER && dx < 9) wash = Math.max(wash, 1 - dx / 14);      // its water comes over us too
    }
    for (const f of friends.values()) { const m = f.mesh; if (m?.visible && Math.abs(f.speed || 0) > 2 && Math.abs(m.position.z - state.z) < 150 && way.wet(m.position.z) > 0.3) fordWave(f, m.position.x, m.position.z, m.rotation.y, f.speed, m.userData, real); }
  } else if (!way) wash = 0;
  if (way) { car.updateWorldMatrix(true, false); hullU.uHull.value.copy(car.matrixWorld).invert(); hullU.uHullHalf.value.set(car.userData.width * 0.41, car.userData.length * 0.4); }
  if (fordFx && !state.paused) fordFx.cabin(car.userData.screen), fordFx.tick(real, mats.waters.spray.uniforms.uSky.value);
  if (sprayFx && tyres.length) sprayFx.update(state.paused ? 0 : dt, camera, rainO.high || 720, rainO.sky, tyres, new THREE.Vector3(Math.sin(state.yaw), 0, Math.cos(state.yaw)).multiplyScalar(state.speed < 0 ? -1 : 1), sp, onRoad && !tunnelAt(p.z) ? Math.max(wx.wet, wx.settle * 0.8, splash) : 0);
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

/* Clouds: drawn over the photographed sky, which has none (weather.js). */
let clouds = null; const skyTone = new THREE.Color();      // the horizon's colour as the weather leaves it
const greyed = (c, k) => { const l = c.r * 0.3 + c.g * 0.59 + c.b * 0.11; return c.lerp(tmpColor.setRGB(l * 0.95, l, l * 1.07), k); };
function initClouds() { clouds = makeClouds(lakeSky.clouds.copy(SUN_DIR), skyTone.copy(FOG_RAW)); scene.add(clouds); }

/* Far mountains: ranges of broken rock with ice caps all round the horizon (mountains.js). They travel with the camera. */
let mountains = null; const farTone = new THREE.Color();      // the air before the mountains: grey under a closed sky, never red from a sun nobody sees
function initMountains() { mountains = makeMountains({ vnoise, ridged, smooth, small: LOW_MEM, rock: groundTex.aerial_rocks_02_diff, haze: farTone.copy(FOG_RAW) }); scene.add(mountains); }

/* Cinematic camera: roadside shots the car drives past, and slow drone circles, cutting between them. */
const cine = { at: new THREE.Vector3(), until: 0, kind: 0, a: 0 };
/** By a lake: a wide picture that always holds the car, the serpent and the moon (by day the sun). The camera swings slowly behind the car, over the water, and goes farther back when the serpent flies wide or behind the car. */
const wideP = Array.from({ length: 6 }, () => new THREE.Vector3()), wideV = new THREE.Vector3(), wideAt = new THREE.Vector3();
function lakeCamera(dt) {
  const D = pierOf(lakeNear(lakes, besideZ(state.x, state.z), 620), roadSpot), star = nowT.moon > 0.2 ? moon : SUN_DIR, C = car.position, W = cine.wide ||= {}, first = W.car !== car || state.time - W.last > 0.5 || W.last > state.time, az = Math.atan2(star.x, star.z);
  if (first) { W.t = 0; W.d = 0; } W.car = car; W.last = state.time; W.t += dt; const l0 = D.at(C.x, C.z).l, most = Math.max(20, Math.min(112, l0 + 20)), swing = az + 0.42 * Math.sin(W.t * 0.16 + 0.6), P_ = wideP, aspect = camera.aspect;
  P_[0].copy(C).y += 0.6; const S = serpent?.group.visible ? serpent.sights() : null; for (let i = 0; i < 4; i++) P_[i + 1].copy(S ? S[i] : P_[0]);
  const place = (d) => { const a = swing - (swing - az) * smooth(30, 90, d) * 0.55; wideAt.set(C.x - Math.sin(a) * d, C.y + 2 + d * 0.15 + 0.5 * Math.sin(W.t * 0.23), C.z - Math.cos(a) * d); wideAt.y = Math.max(wideAt.y, ground(wideAt.x, wideAt.z) + 2); return wideAt; };
  /** How the picture must lie to hold them all, seen from there: x to the side, y up, and how wide each way (rad). */
  const frame = (at) => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9, close = 1e9; for (let i = 0; i < 6; i++) { const v = i === 5 ? wideV.copy(star) : wideV.copy(P_[i]).sub(at), h = Math.hypot(v.x, v.z), x = Math.atan2(Math.sin(Math.atan2(v.x, v.z) - az), Math.cos(Math.atan2(v.x, v.z) - az)), y = Math.atan2(v.y, h), r = i ? 0.05 : Math.min(0.2, 2.6 / v.length()); if (i && i < 5) close = Math.min(close, v.length()); x0 = Math.min(x0, x - r); x1 = Math.max(x1, x + r); y0 = Math.min(y0, y - r); y1 = Math.max(y1, y + r); } return { x: (x0 + x1) / 2, y: (y0 + y1) / 2, w: x1 - x0, h: y1 - y0, close }; };
  let want = most; for (let d = 11; d < most; d += 4) { const f = frame(place(d)); if (f.w < Math.min(1.75, 1.05 * aspect) && f.h < 1.08 && f.close > 13) { want = d; break; } }
  W.d = first ? want : W.d + (want - W.d) * (1 - Math.exp(-dt * (want > W.d ? 1.3 : 0.45)));
  camera.position.copy(place(W.d)); const f = frame(camera.position), k = first ? 1 : 1 - Math.exp(-dt * 3.2); W.x = first ? f.x : W.x + (f.x - W.x) * k; W.y = first ? f.y : W.y + (f.y - W.y) * k;
  camera.lookAt(camera.position.x + Math.sin(az + W.x) * Math.cos(W.y), camera.position.y + Math.sin(W.y), camera.position.z + Math.cos(az + W.x) * Math.cos(W.y)); camera.updateMatrixWorld();
  let open = Math.tan(0.36); for (let i = 0; i < 6; i++) { if (i === 5) wideV.copy(star).multiplyScalar(1000).add(camera.position); else wideV.copy(P_[i]); wideV.applyMatrix4(camera.matrixWorldInverse.copy(camera.matrixWorld).invert()); if (wideV.z > -1) continue; open = Math.max(open, Math.abs(wideV.y / wideV.z) * 1.2, Math.abs(wideV.x / wideV.z) / aspect * 1.16); }
  const fov = Math.min(84, Math.atan(open) * 360 / Math.PI); W.fov = first ? fov : W.fov + (fov - W.fov) * (1 - Math.exp(-dt * (fov > W.fov ? 5 : 1.2))); camera.fov = W.fov; camera.updateProjectionMatrix(); cine.until = 0;
}
function cinematicCamera(dt) {
  { const p = lakes.length && !state.wrecked ? lakeGround(state.x, state.z, 1) : null; if (p) return p.cinema ? talkiesCamera(p) : lakeCamera(dt); }
  const fwd = new THREE.Vector3(-Math.sin(state.yaw), 0, -Math.cos(state.yaw));
  const far = camera.position.distanceTo(car.position);
  if (state.time > cine.until || (cine.kind === 0 && far > 75)) {
    cine.kind = (cine.kind + 1) % 2;
    cine.until = state.time + 7 + Math.random() * 4;
    if (cine.kind === 0) {
      const z = state.z + fwd.z * (35 + Math.random() * 30), side = Math.random() < 0.5 ? -1 : 1;
      const x = roadX(z) + side * wide(z) * (tunnelAt(z, 3) ? 5 : RAIL + 1 + Math.random() * 6);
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
  // Its voices are made once and take turns: making new ones for every chord held the whole game up for as long as half a second.
  music.voices = Object.fromEntries([["triangle", 8], ["sine", 6]].map(([type, n]) => [type, Array.from({ length: n }, () => { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; g.gain.value = 0; o.connect(g).connect(lp); o.start(); return { o, g, until: 0 }; })]));
  music.out = out; music.in = lp; music.ctx = ctx; music.next = ctx.currentTime + 0.5;
}
const TRACKS = {                                          // four chords each; how long a chord lasts (s), and how often a high note is heard
  evening: { chords: [[57, 60, 64, 67], [53, 57, 60, 64], [48, 55, 59, 64], [55, 59, 62, 66]], len: 8, notes: 0.7 },          // Am7, Fmaj7, Cmaj7, G6-ish
  open: { chords: [[50, 57, 61, 66], [57, 61, 64, 68], [59, 62, 66, 69], [55, 59, 62, 66]], len: 7, notes: 0.95 },             // Dmaj7, Amaj7, Bm7, Gmaj7
  night: { chords: [[52, 59, 62, 67], [48, 55, 59, 64], [57, 60, 64, 71], [47, 54, 57, 62]], len: 10, notes: 0.4 },            // Em7, Cmaj7, Am9, Bm7
};
const hz = (n) => 440 * Math.pow(2, (n - 69) / 12);
function tone(f, t, len, vol, type) {
  const v = music.voices[type].reduce((a, b) => (b.until < a.until ? b : a)), { o, g } = v; v.until = t + len + 0.1;
  g.gain.cancelScheduledValues(t); o.frequency.setValueAtTime(f, t); o.detune.setValueAtTime((Math.random() - 0.5) * 8, t);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + (type === "sine" ? 0.02 : 1.6));
  g.gain.exponentialRampToValueAtTime(0.0001, t + len);
  g.gain.setValueAtTime(0, t + len + 0.05);
}
function updateMusic() {
  if (sound.ctx && sound.noiseBuf) flapping(sound.ctx, sound.noiseBuf, sound.muted || state.paused || state.photo || state.wrecked ? 0 : carVol(), state.speed, performance.now());
  songs.level(sound.muted ? 0 : musicVol());
  if (!music.ctx) return;
  music.out.gain.setTargetAtTime(music.on && !songs.on && !sound.muted && !state.paused ? 0.05 * musicVol() : 0, music.ctx.currentTime, 0.4);
  while (music.next < music.ctx.currentTime + 1) {
    const t = music.next, T = TRACKS[settings.track] || TRACKS.evening, ch = T.chords[music.step % 4];
    for (const n of ch) tone(hz(n - 12), t, T.len + 0.5, 0.16, "triangle");
    for (let k = 0; k < 3; k++) if (Math.random() < T.notes) tone(hz(ch[Math.floor(Math.random() * 4)] + 12), t + 1 + k * 2.2 + Math.random(), 3, 0.12, "sine");
    music.step++; music.next += T.len;
  }
}

/* =====================================================================
   Settings (kept between visits): time of day, speed units, picture quality, mirror, volumes
   ===================================================================== */
const settings = Object.assign({ mode: "free", weather: "random", route: "all", time: "auto", units: "kmh", quality: "ultra", mirror: true, carVol: 1, musicVol: 1, track: "evening", fpsLimit: 0, handling: "tour", vibration: true, showFps: false, autoRes: false, between: false, grade: "cinema", air: true, cabin: "auto", fullscreen: true, reflections: true, motionBlur: false, traffic: "normal", instruments: "full", minimap: true, wheelSide: "right", touchSize: "normal", touchSee: 1, touchSteer: "wheel", tiltSens: 0.4, touchTravel: "normal", crashCam: true, gloves: "black", trialRival: "normal", raceLen: 5000, raceRivals: 5, raceLevel: "normal", raceLand: 0, partyLand: 0, driver: "", song: null, songOn: false, songMix: false, songRepeat: "all" },
  JSON.parse(localStorage.getItem("rfr-settings") || "{}"));
// Older saved choices -> the 5 resolutions (Sharpest was the full device resolution)
if (!localStorage.getItem("rfr-res5")) settings.quality = { auto: "ultra", high: "ultra", balanced: "medium", fast: "low" }[settings.quality] ?? settings.quality;
if (!JSON.parse(localStorage.getItem("rfr-settings") || "{}").quality && TOUCH) settings.quality = "high";   // phones and tablets start at High
if (!localStorage.getItem("rfr-true")) { if (TOUCH && settings.quality === "medium") settings.quality = "high"; }      // once, for everybody: only pictures drawn in full, and the sharper ones on a tablet; both settings stay
localStorage.setItem("rfr-true", "1");
localStorage.setItem("rfr-res5", "1");
if (settings.weather === "auto" && !localStorage.getItem("rfr-wx-random")) settings.weather = "random";   // the new default, once
localStorage.setItem("rfr-wx-random", "1");
if (!localStorage.getItem("rfr-sharp")) settings.motionBlur = false;   // a sharp picture at speed is the default now, once; the setting stays
localStorage.setItem("rfr-sharp", "1");
if (settings.look !== 3) { settings.look = 3; settings.time = "auto"; }          // the hours now pass by themselves: once, for everybody
state.color = CAR_COLORS.includes(settings.paint) ? settings.paint : null; state.finish = isFinish(settings.finish) ? settings.finish : "";      // the paint you chose last time
const saveSettings = () => localStorage.setItem("rfr-settings", JSON.stringify(settings));
settings.between = false;      // every picture is a real one, drawn in full: none is worked out from another
if (!localStorage.getItem("rfr-full")) { settings.autoRes = false; if (!TOUCH) settings.quality = "ultra"; saveSettings(); localStorage.setItem("rfr-full", "1"); }      // once, for everybody: the picture always at the screen's full size and finest; "Adaptive resolution" in the settings stays for those who want it
// Enable adaptive resolution once on existing installs too: otherwise low-powered phones stay at full resolution and stutter.
if (!localStorage.getItem("rfr-auto-res-v2")) { settings.autoRes = true; saveSettings(); localStorage.setItem("rfr-auto-res-v2", "1"); }
const speedIn = (ms) => Math.round(Math.abs(ms) * (settings.units === "mph" ? 2.23694 : 3.6));
const unitLabel = () => (settings.units === "mph" ? "MPH" : "KM/H");

/* Frame counter (` key or the menu): frames per second, once a second. */
let between = null, goes = null, plan = null;              // the in-between pictures of a device that can't draw a full one for every turn of the screen (between.js)
const perf = { between: true, first: 0.42, full: 0, frames: 0, fpsShown: 0, fpsAt: 0, tight: false, busy: 0, free: 0, scale: 1, slow: 0, fast: 0, stride: 1, most: 3, good: 0, few: 0 };
function countFrames(now) {
  perf.frames++;
  if (now > perf.fpsAt) {                               // frame counter, once a second
    perf.fpsShown = Math.round(perf.frames * 1000 / (now - perf.fpsAt + 1000));
    perf.frames = 0; perf.fpsAt = now + 1000;
    if (state.running && !state.paused && !document.hidden) { if (perf.fpsShown < 45) { if (++perf.busy >= 2) perf.tight = true; } else { perf.busy = 0; if (perf.fpsShown > 55 && ++perf.free >= 6) { perf.tight = false; perf.free = 0; } } if (perf.fpsShown <= 55) perf.free = 0; }      // tight: the chip has its hands full
    if (settings.showFps) $("hudFps").textContent = perf.fpsShown + " FPS";
    adaptResolution();
  }
}
/* Automatic resolution: if the device can't keep up for a few seconds the picture is drawn a little smaller
   (the screen scales it to fit), and it climbs back to full sharpness as soon as there is room again. */
function adaptResolution() {
  if (!settings.autoRes || !state.running || state.paused || state.photo || document.hidden) { perf.slow = perf.fast = 0; return; }
  const fps = perf.fpsShown, goal = settings.fpsLimit === 30 ? 0.5 : 1;          // a frame limit is not a slow device
  if (fps < (goal < 1 ? 24 : 50)) { perf.slow++; perf.fast = 0; } else if (fps >= 56 * goal) { perf.fast++; perf.slow = 0; } else perf.slow = perf.fast = 0;
  const whole = perf.full - (perf.fullAt || 0); perf.fullAt = perf.full;
  if (smoothNow() && PACES.indexOf(perf.scale) >= 2) {      // with in-between pictures: first as many parts of the full one for each turn of the screen as the chip bears, and only if those are still too few a smaller picture
    if (whole < 40) perf.fast = 0;
    if (perf.most < 3 && performance.now() > (perf.again || 0)) { perf.most++; perf.again = performance.now() + 12000; }      // it may only have been something being fetched: tried again after a while
    if (fps < (perf.stride > 1 ? 34 : 42)) { perf.good = 0;      // (forty pictures a second with many full ones among them look calmer than fifty with few)
      if (perf.stride > 1) { if (perf.slow >= 2) { perf.stride--; perf.most = perf.stride; perf.slow = 0; perf.again = performance.now() + 12000; } else perf.slow = Math.min(perf.slow, 1); } }
    else { perf.slow = 0; if (fps >= (perf.stride > 1 ? 52 : 43) && ++perf.good >= 2 && perf.stride < perf.most) { perf.stride++; perf.good = 0; } }
    
  }
  const n = PACES.indexOf(perf.scale), now = performance.now(); if (perf.slow >= 2 && fps < 45 && n === PACES.length - 1 && !perf.between) { perf.between = true; applyQuality(); }
  if (perf.slow >= 2 && n < PACES.length - 1) { if (now < (perf.raised || 0) + 30000) perf.top = n + 1; perf.scale = PACES[n + 1]; perf.slow = 0; perf.most = 3; applyQuality(); }      // a step up that didn't hold isn't tried again
  else if (perf.fast >= 10 && n > (perf.top || 0)) { perf.raised = now; perf.scale = PACES[n - 1]; perf.fast = 0; applyQuality(); }
}
const PACES = [1, 0.9, 0.8, 0.72, 0.64];           // how much of the picture's width a device that can't keep up draws itself; the rest is worked out along the edges
const paceNow = () => (settings.autoRes && !inspect.on && !state.photo ? Math.max(0, PACES.indexOf(perf.scale)) : 0);
/** Before the drive opens, one picture is timed, so a modest device starts at a pace that suits it instead of finding out on the road. */
function findPace() {
  if (perf.scale < 1 || inspect.on) return;
  const gl = renderer.getContext(), dot = new Uint8Array(4), done = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, dot);
  done(); let t = performance.now(); composer.render(); done(); t = performance.now() - t; if (t > 24) perf.tight = true; if (!settings.autoRes) return;
  if (t > 16) { perf.scale = PACES.find((k) => t * (0.3 + 0.7 * k * k) <= 16) || PACES.at(-1); applyQuality(); }
  if (t > 40) { perf.between = true; applyQuality(); }
}
function applyQuality() {
  // Resolution: how many pixels are drawn for each pixel of the window. The screen scales the picture to fit.
  // The screen itself always gets every one of its dots; only the world may be drawn with fewer and is then sharpened up to them.
  const full = Math.min(devicePixelRatio, 2), dots = viewW() * viewH() * full * full;
  const n = paceNow();
  const least = Math.min(1, Math.max(0.64, Math.sqrt(750000 / dots)));                  // a small window or phone is never drawn with so few dots that it blurs
  let k = { ultra: 1, high: Math.min(1, 1.5 / full), medium: 0.8, low: 0.72, verylow: 0.64 }[inspect.on ? "ultra" : settings.quality] ?? 1;
  k = Math.max(least, k * PACES[n]); if (k > 0.97) k = 1; if (inspect.on) k = Math.max(1, Math.min(1.6, Math.sqrt((LOW_MEM ? 2.1e6 : 3.3e6) / dots)));      // the Garage: finer than the screen, so that thin lines never break up
  if (renderer.getPixelRatio() !== full) renderer.setPixelRatio(full);
  renderer.setSize(viewW(), viewH());
  composer.smooth(TOUCH || !inspect.on && (LOW_MEM || perf.scale < 0.9 && settings.autoRes && !state.photo || ["medium", "low", "verylow"].includes(settings.quality) || perf.between && settings.between !== false) ? 0 : 4);      // smooth edges always: drawn four times over in High and Ultra, worked out from the finished picture where speed is wanted (Smooth motion needs that, too)
  if (sun?.shadow && (!FULL_DETAIL || TOUCH) && (!LOW_MEM || TOUCH)) {                       // touch devices use a smaller shadow target to reduce GPU work
    const slow = perf.scale < 0.9 && !inspect.on, half = slow ? 36 : 45, c = sun.shadow.camera;
    if (c.right !== half) { Object.assign(c, { left: -half, right: half, top: half, bottom: -half }); c.updateProjectionMatrix(); sun.shadow.mapSize.setScalar(TOUCH ? 1024 : slow ? 1640 : 2048); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  }
  composer.scale = k; composer._pixelRatio = full * k;
  composer.setSize(viewW(), viewH());
  lensPass.uniforms.uPx.value.set(1 / composer.world.width, 1 / composer.world.height);
  lensPass.uniforms.uSharp.value = !composer.world.samples ? 0.08 : 0.07; lensPass.uniforms.uGrain.value = k < 1 ? 0 : 0.03;
}

/* Time of day. The sky photo is a dusk; later times dim it, cool the light, bring out stars and switch the lamps on. */
const TIMES = {
  day:   { sky: 1,    env: 1.36, sun: 4.6,  sunCol: "#fff2df", hemi: 0.72, fog: 1,     glow: 0.1, stars: 0,   exp: 1.08, disc: 1, moon: 0, lights: false, beam: 0.09, haze: 0.4 },
  golden: { sky: 1.15, env: 1, sun: 5.6, sunCol: "#ffd59c", hemi: 0.42, fog: 1.05, glow: 0.8, stars: 0,   exp: 0.8,  disc: 0.6, moon: 0, lights: false, beam: 0.5, haze: 0.7, warm: [1.16, 0.97, 0.7] },
  sunset: { sky: 0.95, env: 0.7,  sun: 3.6, sunCol: "#ff8a48", hemi: 0.3, fog: 0.95, glow: 1.3, stars: 0,   exp: 0.68, disc: 0.55, moon: 0, lights: false, beam: 0.6, haze: 0.9 },
  dusk:  { sky: 1,    env: 0.8,  sun: 3.2,  sunCol: "#ffc89a", hemi: 0.35, fog: 1,    glow: 1,   stars: 0,   exp: 0.55, disc: 0, moon: 0, lights: false, beam: 0.5, haze: 0.5, warm: [1.08, 0.98, 0.82] },
  blue:  { sky: 0.4, env: 0.55, sun: 0.7,  sunCol: "#8ea6e6", hemi: 0.3, fog: 0.4, glow: 0.12, stars: 0.22, exp: 0.72, disc: 0, moon: 0.3, lights: true, beam: 0.25, haze: 2.2 },
  late:  { sky: 0.3,  env: 0.3,  sun: 0.9,  sunCol: "#ff9a6a", hemi: 0.16, fog: 0.4,  glow: 0.4, stars: 0.35, exp: 0.7, disc: 0, moon: 0.65, lights: true, beam: 0.4, haze: 1.6 },
  night: { sky: 0.035, env: 0.12, sun: 0.4, sunCol: "#8fa8e0", hemi: 0.2, fog: 0.06, glow: 0,   stars: 1,   exp: 0.95, disc: 0, moon: 1, lights: true, beam: 0, haze: 1.4 },
};
// how the film is coloured at each hour: shade, light, colour strength, contrast
const GRADES = { day: [[0.98, 1, 1.03], [1.02, 1, 0.98], 1.1, 1.04], golden: [[0.99, 0.97, 0.98], [1.14, 1.02, 0.8], 1.14, 1.06], sunset: [[0.92, 0.84, 1.16], [1.42, 0.86, 0.66], 1.32, 1.08], dusk: [[0.97, 0.98, 1.06], [1.05, 1, 0.95], 1.12, 1.03],
  blue: [[0.9, 0.97, 1.12], [1.08, 1, 0.94], 0.98, 1.05],
  late: [[0.95, 0.97, 1.08], [1.05, 1, 0.96], 1.08, 1], night: [[0.95, 0.98, 1.06], [1, 1, 1], 1.02, 1] };
/* Colour grading, on top of the hour's own colours: the look chosen in Settings, and a touch of each landscape's own. [the shade, the light, how rich the colours are, contrast] */
const LOOKS = { natural: [[1, 1, 1], [1, 1, 1], 1, 1], cinema: [[0.9, 1.0, 1.1], [1.07, 1.01, 0.92], 1.05, 1.07], vivid: [[0.98, 1, 1.02], [1.02, 1.01, 0.99], 1.22, 1.05], warm: [[1.03, 0.99, 0.93], [1.1, 1.02, 0.86], 1.05, 1.02], cool: [[0.92, 0.98, 1.12], [0.95, 1, 1.07], 0.98, 1.04], film: [[1.02, 1.02, 0.98], [1.05, 1.0, 0.93], 0.86, 0.96] };
const LAND_LOOKS = { "Pine Forest": [[0.97, 1.01, 1], [1.01, 1.01, 0.98], 1.02, 1.01], Lakeside: [[0.97, 1, 1.04], [1.01, 1, 0.99], 1.04, 1], "Coast Road": [[0.96, 1, 1.05], [1.03, 1.01, 0.97], 1.05, 1], "Desert Canyon": [[1.02, 0.98, 0.97], [1.06, 1.01, 0.93], 1.03, 1.03], "Snowy Pass": [[0.95, 0.99, 1.06], [0.99, 1, 1.02], 1, 1.03], "Autumn Woods": [[1.0, 0.98, 1], [1.05, 1.01, 0.94], 1.05, 1.02], "Highland Moor": [[0.97, 0.99, 1.04], [1, 1, 0.99], 0.96, 1.03], Savanna: [[1, 0.99, 0.98], [1.05, 1.02, 0.93], 1.03, 1.01], "Island Causeway": [[0.96, 1.01, 1.05], [1.02, 1.01, 0.98], 1.06, 1] };
const gradeNow = [1, 1, 1, 1, 1, 1, 1, 1];
function gradeColours(dt) {
  if (!lensPass || !scene.userData.look3) return; const dark = nowT.lights ? 0.45 : 1, l = LOOKS[settings.grade] || LOOKS.cinema, p = LAND_LOOKS[BIOMES[biomeIndex(state.z)].name] || LOOKS.natural, k = Math.min(1, dt * 0.9), L3 = lensPass.uniforms, u = scene.userData.look3;
  [...l[0].map((v, i) => v * p[0][i]), ...l[1].map((v, i) => v * p[1][i]), l[2] * p[2], l[3] * p[3]].forEach((v, i) => { gradeNow[i] += (1 + (v - 1) * dark - gradeNow[i]) * k; });      // it passes slowly from one land's colours to the next
  const g = gradeNow, s = L3.uShade.value, t = L3.uLit.value; s.r *= g[0]; s.g *= g[1]; s.b *= g[2]; t.r *= g[3]; t.g *= g[4]; t.b *= g[5]; L3.uTone.value.set(u[2] * g[6], u[3] * g[7]);
}
let hemi = null, stars = null;
const FOG0 = new THREE.Color(), FOG_RAW0 = new THREE.Color();
let fogSaved = false;                                    // the sky photo's own horizon colours, kept before any dimming
/** A clear midday sky, made here the first time it is wanted: blue overhead, pale at the horizon, a white sun high on the right. */
let dayMade = null, sunset0 = null;
function daySky() { if (!dayMade) for (const _ of daySteps()); return dayMade; }
function* daySteps() {
  const W = 1024, H = 512, a = new Uint16Array(W * H * 4), h16 = THREE.DataUtils.toHalfFloat, dir = NOON, one = h16(1);      // the sun of the day stands ahead, a little to the right, where it can be seen
  for (let y = 0; y < H; y++) {
    if (y % 8 === 7) yield;
    const lat = (0.5 - (y + 0.5) / H) * Math.PI, up = Math.sin(lat), k = Math.pow(1 - Math.max(0, up), 3.2), low = Math.min(1, Math.max(0, -up * 7));
    for (let x = 0; x < W; x++) {
      const phi = ((x + 0.5) / W - 0.5) * Math.PI * 2, c = Math.max(0, Math.cos(phi) * Math.cos(lat) * dir.x + up * dir.y + Math.sin(phi) * Math.cos(lat) * dir.z);
      const glow = Math.pow(c, 160) * 0.2 + Math.pow(c, 7) * 0.07, disc = c > 0.99985 ? 360 : 0, i = (y * W + x) * 4;
      const sky = [0.13 + 0.62 * k, 0.3 + 0.52 * k, 0.72 + 0.26 * k], land = [0.24, 0.24, 0.22];
      for (let j = 0; j < 3; j++) a[i + j] = h16(sky[j] * (1 - low) + land[j] * low + (glow + disc) * [1, 0.96, 0.88][j] * (1 - low));
      a[i + 3] = one;
    }
  }
  const tex = new THREE.DataTexture(a, W, H, THREE.RGBAFormat, THREE.HalfFloatType, THREE.EquirectangularReflectionMapping, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter);
  tex.colorSpace = THREE.LinearSRGBColorSpace; tex.flipY = true; tex.needsUpdate = true;
  yield; const env = lightMap(tex);
  dayMade = { tex, env, dir, raw: new THREE.Color(0.72, 0.8, 0.94), fog: new THREE.Color("#c3d3e4") };
}
/** The blue hour: the sun has just gone below the horizon ahead, and its light reaches only the high air. */
let blueMade = null;
function blueSky() {
  if (blueMade) return blueMade;
  const a = Math.atan2(sunset0.dir.z, sunset0.dir.x), down = -4.5 * Math.PI / 180, { tex, low } = scatterSky(new THREE.Vector3(Math.cos(a) * Math.cos(down), Math.sin(down), Math.sin(a) * Math.cos(down)));
  const env = lightMap(tex);
  const film = (v) => { v *= 0.72; v = (v * (2.51 * v + 0.03)) / (v * (2.43 * v + 0.59) + 0.14); return Math.min(1, Math.max(0, v)); };
  return blueMade = { tex, env, dir: new THREE.Vector3(Math.cos(a) * 0.94, 0.34, Math.sin(a) * 0.94).normalize(), raw: low, fog: new THREE.Color(film(low.r), film(low.g), film(low.b)).convertLinearToSRGB() };
}
/* Choosing a car: always clear daylight, the sharpest picture and full reflections, whatever is set for driving; that comes back
   on leaving. Nothing around the car moves here, so its surroundings and the shadows are drawn once and kept, not on every picture. */
const inspect = { on: false, wx: null, car: null, fresh: 0 };
/* "Automatic": the hours follow one another by themselves. Each stands for a while, then passes slowly into the next. */
const HOURS = [["golden", 75, 17, 5], ["sunset", 60, 19, 15], ["dusk", 50, 19, 40], ["blue", 60, 20, 5], ["late", 50, 20, 25], ["night", 95, 22, 10], ["blue", 50, 29, 20], ["golden", 60, 30, 40], ["day", 110, 36, 30]], TURN = 26;
const hours = { at: 0, stage: 0, k: 0, all: HOURS.reduce((n, h) => n + h[1], 0), making: null, light: null };
const hourSet = () => party.sky?.time || settings.time, hourMoves = () => !inspect.on && hourSet() === "auto";
/** Where the automatic clock stands: which hour, and how far it has passed into the next one (0..1). */
function readHours() {
  let left = hours.at % hours.all, n = 0; while (left >= HOURS[n][1]) left -= HOURS[n++][1];
  const x = Math.max(0, (left - HOURS[n][1] + TURN) / TURN); hours.stage = n; hours.k = x * x * (3 - 2 * x);
}
const hourAhead = () => HOURS[(hours.stage + 1) % HOURS.length][0];
/** The hour that shows most just now. */
const hourNow = () => (inspect.on ? "day" : hourMoves() ? (hours.k < 0.5 ? HOURS[hours.stage][0] : hourAhead()) : hourSet());
function passTime(dt) {
  if (!hourMoves()) return;
  const next = hourAhead(), made = next === "day" ? dayMade : next === "blue" ? blueMade : true;
  if (!made) {                                                      // its sky is made meanwhile, a few milliseconds in each picture
    if (next === "blue") { if (state.time > 6 || hours.at > 20) blueSky(); }
    else { hours.making ||= daySteps(); const t = performance.now(); while (performance.now() - t < 2) if (hours.making.next().done) { hours.making = null; break; } }
    if (hours.k > 0) return;                                                                   // the change waits for it
  }
  const was = hours.k, stage = hours.stage, key = hourNow(); hours.at += dt; readHours();
  if (hours.k !== was || hours.stage !== stage || key !== hourNow()) applyTime();
}
/** The light of two skies in one map, mixed a strip at a time: a whole one in every picture would cost too much. */
let greySky = null;                      // the light of a sky closed by cloud: brightest overhead, no sun anywhere
function closedSky() {
  const W = 64, H = 32, d = new Float32Array(W * H * 4);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const up = Math.sin(((y + 0.5) / H - 0.5) * Math.PI), soft = 1 + 0.10 * Math.sin(x / W * Math.PI * 4 + up * 5) + 0.07 * Math.sin(x / W * Math.PI * 10 - up * 9), v = up > 0 ? (0.72 + 0.5 * up) * soft : 0.72 * Math.exp(up * 7) + 0.16;
    d.set([v * 0.97, v, v * 1.045, 1], (y * W + x) * 4);
  }
  const t = new THREE.DataTexture(d, W, H, THREE.RGBAFormat, THREE.FloatType); t.mapping = THREE.EquirectangularReflectionMapping; t.magFilter = t.minFilter = THREE.LinearFilter; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.LinearSRGBColorSpace; t.needsUpdate = true;
  const env = lightMap(t); t.dispose(); return env;
}
function mixLight(a, b, k, veil = 0) {
  if (veil < 0.004) { if (a === b || k <= 0) return a; if (k >= 1) return b; } else greySky ||= closedSky();
  let L = hours.light;
  if (!L) {
    const w = a.image.width, h = a.image.height, rt = new THREE.WebGLRenderTarget(w, h, { type: THREE.HalfFloatType, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter, generateMipmaps: false, depthBuffer: false, colorSpace: THREE.LinearSRGBColorSpace });
    rt.texture.mapping = a.mapping; rt.scissorTest = true;
    const mat = new THREE.ShaderMaterial({ uniforms: { tA: { value: null }, tB: { value: null }, tC: { value: null }, k: { value: 0 }, uShut: { value: 0 }, uGrey: { value: new THREE.Color() } }, depthTest: false, depthWrite: false, vertexShader: "varying vec2 at; void main() { at = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }",
      fragmentShader: "uniform sampler2D tA, tB, tC; uniform float k, uShut; uniform vec3 uGrey; varying vec2 at; void main() { gl_FragColor = mix(texture2D(tA, at), texture2D(tB, at), k); if (uShut > 0.0) gl_FragColor.rgb = mix(gl_FragColor.rgb, texture2D(tC, at).rgb * uGrey, uShut); }" });
    L = hours.light = { rt, quad: new FullScreenQuad(mat), mat, strip: 0, a: null, b: null };
  }
  const N = 12, fresh = L.a !== a || L.b !== b || Math.abs(L.veil - veil) > 0.3, was = renderer.getRenderTarget(), auto = renderer.autoClear, h = L.rt.height / N; L.a = a; L.b = b; L.veil = veil; L.mat.uniforms.tC.value = greySky; L.mat.uniforms.uShut.value = veil; greyed(L.mat.uniforms.uGrey.value.copy(FOG_RAW), 0.85).multiplyScalar(nowT.lights ? 1.9 : 0.85);
  L.mat.uniforms.tA.value = a; L.mat.uniforms.tB.value = b; L.mat.uniforms.k.value = k; renderer.autoClear = false;
  L.rt.scissor.set(0, fresh ? 0 : L.strip * h, L.rt.width, fresh ? L.rt.height : h); renderer.setRenderTarget(L.rt); L.quad.render(renderer); renderer.setRenderTarget(was); renderer.autoClear = auto; L.strip = (L.strip + 1) % N;
  return L.rt.texture;
}
function setInspect(on) {
  if (inspect.on === on || !car) return;
  inspect.on = on; seeCar(true); if (car.userData.shade) { shadowInOne(car.userData); carInOne(car.userData); }
  if (on) inspect.wx = { ...wx }; else Object.assign(wx, inspect.wx);
  wetRoad.filled = false;
  // A new one each time the size changes: three.js works out the soft reflections of both sizes in one workplace, and a picture it had begun in the other size would come out dark.
  { const k = on ? "big" : "small"; reflect[k]?.dispose(); reflect.rt = reflect[k] = makeReflectRt(256); } reflect.face = 6; reflect.next = 0;
  wetRoad.rt.dispose(); wetRoad.rt.samples = on ? 4 : 0; wetRoad.rt.setSize(on ? 1600 : 640, on ? 900 : 320); wetRoad.drawn = false;      // smooth edges on the mirrored car, too
  renderer.shadowMap.autoUpdate = !on; renderer.shadowMap.needsUpdate = true; inspect.fresh = 0;
  applyTime(); applyQuality(); if (state.running) placeCar(0);
}
function keepShadows(u) {
  if (inspect.car !== car) { inspect.car = car; inspect.fresh = 0; }
  if (inspect.fresh++ < 4 || (u.openings || []).some((p) => Math.abs(p.want - p.a) > 0.0005)) renderer.shadowMap.needsUpdate = true;
}
/** Everything an hour stands for: its sky, where its sun is, the colour of the far air, and the numbers of TIMES. */
function hourLook(h) {
  const t = TIMES[h] || TIMES.dusk, own = h === "day" ? daySky() : h === "blue" ? blueSky() : null, fog = (own ? own.fog : FOG0).clone().multiplyScalar(t.fog), raw = (own ? own.raw : FOG_RAW0).clone().multiplyScalar(t.fog);
  if (t.warm) for (const c of [fog, raw]) { c.r *= t.warm[0]; c.g *= t.warm[1]; c.b *= t.warm[2]; }                    // golden hour: the far air turns to honey
  return { t, fog, raw, glow: own ? own.dir : sunset0.dir, dir: h === "night" ? MOON : h === "golden" || h === "sunset" ? LOW : own ? own.dir : sunset0.dir, tex: own ? own.tex : sunset0.bg, env: own ? own.env : sunset0.env, grade: GRADES[h] || GRADES.dusk, col: new THREE.Color(t.sunCol) };
}
const looks = {};
let nowT = TIMES.golden;                 // the numbers of TIMES as they stand now
function applyTime() {
  if (!fogSaved) { FOG0.copy(FOG); FOG_RAW0.copy(FOG_RAW); fogSaved = true; }
  sunset0 ||= { dir: SUN_DIR.clone(), env: scene.environment, bg: skyTex };
  const moves = hourMoves(), k = moves ? hours.k : 0, A = looks[moves ? HOURS[hours.stage][0] : hourNow()] ||= hourLook(moves ? HOURS[hours.stage][0] : hourNow()), B = k > 0 ? looks[hourAhead()] ||= hourLook(hourAhead()) : A;
  const mix = (a, b) => a + (b - a) * k, t = nowT = {}; for (const key in A.t) if (typeof A.t[key] === "number") t[key] = mix(A.t[key], B.t[key]);
  t.lights = (k < 0.5 ? A : B).t.lights;
  const D = skyDome.material.uniforms; D.uAmount.value = t.sky; D.tSky.value = A.tex; D.tNext.value = B.tex; D.uMix.value = A.tex === B.tex ? 0 : k;
  scene.environmentIntensity = t.env; hours.pair = [A.env, B.env, k]; scene.environment = mixLight(A.env, B.env, k, shut());
  scene.userData.baseSky = t.sky; scene.userData.baseEnv = t.env;
  sun.intensity = t.sun; sun.color.copy(A.col).lerp(B.col, k); (sun.userData.base ||= new THREE.Color()).copy(sun.color); sun.userData.baseI = t.sun;
  hemi.intensity = t.hemi; scene.userData.baseHemi = t.hemi; scene.userData.baseGlow = t.glow;
  SUN_DIR.copy(A.dir); if (k) SUN_DIR.lerp(B.dir, k).normalize(); lakeSky.sun.copy(SUN_DIR); lakeSky.glow = [A.glow, B.glow]; placeHeavens();
  FOG.copy(A.fog).lerp(B.fog, k); FOG_RAW.copy(A.raw).lerp(B.raw, k);                      // the clouds read FOG_RAW too
  setLens(fxOn);
  const G = A.grade, H = B.grade, look3 = scene.userData.look3 = [G[0].map((v, i) => mix(v, H[0][i])), G[1].map((v, i) => mix(v, H[1][i])), mix(G[2], H[2]), mix(G[3], H[3])], L3 = lensPass.uniforms;
  L3.uShade.value.setRGB(...look3[0]); L3.uLit.value.setRGB(...look3[1]); L3.uTone.value.set(look3[2], look3[3]);
  clouds.material.uniforms.uGlow.value = t.glow;
  mountains.material.color.setScalar(Math.max(0.08, t.fog));
  stars.visible = t.stars > 0; stars.userData.on = t.stars; D.uMoonOn.value = Math.min(1, t.moon || 0); D.uSunTone.value.copy(sun.color).multiplyScalar(t.disc || 0);

  renderer.toneMappingExposure = t.exp; (renderer.userData ||= {}).baseExposure = t.exp;
  if (lamps.night !== t.lights) { lamps.night = lamps.on = t.lights; lamps.high = false; }           // night falls: on; day breaks: off
}
function initStars() { stars = makeStars(LOW_MEM ? 2500 : 4200); scene.add(stars); }

/* Rear-view mirror: in the interior cameras a real mirror view of the road behind, drawn at the top of the screen. */
const mirror = { rt: null, cam: null, scene: null, ortho: null, el: null };
function initMirror() {
  mirror.rt = new THREE.WebGLRenderTarget(640, 200, { type: THREE.HalfFloatType, samples: 2 });
  mirror.cam = new THREE.PerspectiveCamera(32, 640 / 200, 0.2, 1500); mirror.cam.layers.enable(1);
  const tex = mirror.rt.texture;
  tex.repeat.x = -1; tex.offset.x = 1;                 // a mirror shows the world reversed
  tex.wrapS = THREE.RepeatWrapping;
  mirror.scene = new THREE.Scene();
  mirror.scene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.MeshBasicMaterial({ map: tex })));
  mirror.ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  mirror.el = document.getElementById("mirrorFrame");
}
function renderMirror(turn = -1) {
  const interior = !state.photo && !crashView() && ["hood", "bumper", "cockpit"].includes(state.cam);
  mirror.el.hidden = !(settings.mirror && interior && state.running);
  if (mirror.el.hidden) return;
  const { body, height: H } = car.userData;
  mirror.turn = turn < 0 ? ((mirror.turn || 0) + 1) % (LOW_MEM ? 3 : 2) : turn !== 1 && mirror.drawn ? 1 : 0; mirror.drawn = true;       // the view behind is redrawn every second or third frame, which looks the same and costs far less
  if (!mirror.turn) {
  body.updateMatrixWorld(true);
  mirror.cam.position.copy(body.localToWorld(new THREE.Vector3(0, H * 0.95, 0)));
  body.getWorldQuaternion(mirror.cam.quaternion);
  mirror.cam.rotateY(Math.PI);                          // looking back
  mirror.cam.rotateX(-0.02);
  const shown = car.visible; seeCar(false);
  const auto = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
  updateCrowd(mirror.cam, mirror.rt.height, 0);
  renderer.setRenderTarget(mirror.rt); renderer.render(scene, mirror.cam); renderer.setRenderTarget(null);
  renderer.shadowMap.autoUpdate = auto; seeCar(shown);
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
    lay(o, middle); centre = { cv, ctx: cv.getContext("2d", { willReadFrequently: true }), tex, mesh: o, next: 0 };
  }
  return { cv, ctx: cv.getContext("2d", { willReadFrequently: true }), tex, mesh, next: 0, onPanel: !!dials, centre };
}
const odo = (() => { try { return JSON.parse(localStorage.getItem("rfr-odometer")) || {}; } catch { return {}; } })();      // metres driven, car by car
function countOdometer(m) {
  const id = CARS[state.carIdx].id; odo[id] = (odo[id] || 0) + m;
  if (performance.now() > (countOdometer.next || 0)) { countOdometer.next = performance.now() + 5000; try { localStorage.setItem("rfr-odometer", JSON.stringify(odo)); } catch { /* private window */ } }
}
const HOUR_CLOCK = { day: 750, golden: 1025, sunset: 1155, dusk: 1180, blue: 1205, late: 1225, night: 1330 };
function clockText() {
  let t = (HOUR_CLOCK[hourSet()] || 0) + state.time / 60;
  if (hourSet() === "auto") {                            // the clock runs from one hour of the sky to the next
    let left = hours.at % hours.all, n = 0; while (left >= HOURS[n][1]) left -= HOURS[n++][1];
    const now = HOURS[n][2] * 60 + HOURS[n][3], then = HOURS[(n + 1) % HOURS.length]; let to = then[2] * 60 + then[3]; if (to < now) to += 1440; t = now + (to - now) * left / HOURS[n][1];
  }
  t = Math.floor(t); return String(Math.floor(t / 60) % 24).padStart(2, "0") + ":" + String(t % 60).padStart(2, "0");
}
/** The centre screen: a map of the real road ahead with the other cars on it, the clock, the weather, the place and the distance driven. */
function drawCentre(s, now) {
  if (now < s.next) return;
  s.next = now + (s.kind === "map" || !s.kind ? 250 : 120);
  if (s.kind && s.kind !== "map") {
    const mi = settings.units === "mph", per = mi ? 1609.34 : 1000, t = clockText(), far = (v) => (v / per).toFixed(1) + (mi ? " mi" : " km"); s.warm = Math.min(1, (s.warm || 0) + 0.002);
    drawMid(s, { share: Math.min(1, box.rpm / LIMIT), push: state.throttle ? 1 : 0, warm: s.warm, minutes: Number(t.slice(0, 2)) * 60 + Number(t.slice(3)), clock: t, weather: skyName(), place: BIOMES[biomeMix(state.z)[0][0]].name, trip: far(state.dist), odo: far(odo[CARS[state.carIdx].id] || 0),
      side: THREE.MathUtils.clamp(-state.speed * (state.yaw - (s.yaw ?? state.yaw)) / 0.12 / 12, -1.2, 1.2), pull: THREE.MathUtils.clamp((state.speed - (s.was ?? state.speed)) / 0.12 / 12, -1.2, 1.2) }); s.was = state.speed; s.yaw = state.yaw;
    s.tex.needsUpdate = true; return;
  }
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
  c.textAlign = "right"; c.font = "700 " + 24 * k + "px system-ui"; c.fillText(skyName(), W - 20, top / 2);
  c.textAlign = "left"; c.fillText(BIOMES[biomeMix(state.z)[0][0]].name, 20, (bot + H) / 2);
  c.textAlign = "right"; c.fillText(((odo[CARS[state.carIdx].id] || 0) / per).toFixed(1) + (mi ? " mi" : " km"), W - 20, (bot + H) / 2);
  s.tex.needsUpdate = true;
}
/** What only shows from the driver's seat is got ready during the first seconds of the drive, a little at a time, so that getting in costs nothing.
    (The dials are drawn in ordinary memory: a drawing made by the graphics chip would have to wait, each time, for all the chip still has to do.) */
function readySeat(u) {
  if (u.seatReady || performance.now() - (u.seatBorn ||= performance.now()) < 2500) return; u.seatReady = true; const g = car, cl = u.cluster;
  if (cl) { drawCluster(cl); for (const t of [cl.tex, cl.centre?.tex]) if (t) renderer.initTexture(t); }
  programsInTurn(g, 0).then(() => g === car && meshPictures(g, 0)).then(() => rehearse(g)).catch(() => {});
}
/** The whole view from the driver's seat, mirrors and all, drawn behind the loading screen: the mirrors want every surface of the land in a picture of another kind, which would take a second or more in the moment you get in. */
function sitOnce() {
  const cam = state.cam, on = state.running, held = state.paused; state.cam = "cockpit"; state.paused = false;
  try { placeCamera(0, true); camera.updateMatrixWorld(); composer.render(); state.running = true; for (let k = 0; k < 2; k++) { mirror.turn = 1; mirror.drawn = false; renderMirror(-1); } for (let k = 0; k < (car.userData.mirrors?.length || 0); k++) updateCarMirrors(); }
  catch (e) { console.warn("Seat", e); } finally { state.running = on; state.paused = held; state.cam = cam; mirror.drawn = false; placeCamera(0, true); mirror.el.hidden = true; }
}
/** Even with everything ready the graphics chip still stops for the first picture of a thing. So each part is drawn once beforehand, out of sight, in a picture of a few dots, one part between two pictures of the drive. */
async function rehearse(what, now) {      // now: while the loading screen is still up
  const seen = new Set(), all = []; what.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return; const k = o.geometry.uuid + [].concat(o.material).map((m) => m.uuid).join(); if (!seen.has(k)) { seen.add(k); all.push(o); } });
  const rt = rehearse.rt ||= lightFormat(new THREE.WebGLRenderTarget(8, 8, { type: THREE.HalfFloatType })); if (!now) await new Promise((go) => setTimeout(go, 1600)); let n = 0;
  for (const o of all) {
    if (!now || ++n % 12 === 0) await breathe(); while (!now && (state.paused || state.photo)) { if (what !== car && !car?.userData.body.getObjectById(what.id)) return; await new Promise((go) => setTimeout(go, 300)); }
    if (what !== car && !what.parent) return;
    const lit = [], one = new THREE.Mesh(o.geometry, o.material), was = renderer.getRenderTarget(), kids = scene.children, up = scene.matrixWorldAutoUpdate, sh = renderer.shadowMap.autoUpdate;
    scene.traverseVisible((l) => { if (l.isLight) lit.push([l, l.children]); });
    one.receiveShadow = o.receiveShadow; one.castShadow = false; one.frustumCulled = false; one.layers.mask = camera.layers.mask; one.matrixWorld.copy(o.matrixWorld);
    for (const l of lit) l[0].children = []; scene.children = [...lit.map((l) => l[0]), one]; scene.matrixWorldAutoUpdate = false; renderer.shadowMap.autoUpdate = false; renderer.setRenderTarget(rt);
    try { renderer.render(scene, camera); } finally { scene.children = kids; for (const [l, c] of lit) l.children = c; scene.matrixWorldAutoUpdate = up; renderer.shadowMap.autoUpdate = sh; renderer.setRenderTarget(was); }
  }
}
function drawCluster(cl) {
  const now = performance.now();
  if (cl.centre) drawCentre(cl.centre, now);
  if (now < cl.next) return;
  cl.next = now + (perf.scale < 0.9 ? 66 : 33);                                    // a needle moves smoothly at 30 updates a second
  if (cl.flip === undefined) {                           // some models are built mirrored: read the display the right way round
    cl.mesh.updateWorldMatrix(true, false);
    cl.flip = cl.mesh.matrixWorld.determinant() < 0;
    if (cl.flip) { cl.tex.repeat.x = -1; cl.tex.offset.x = 1; cl.tex.wrapS = THREE.RepeatWrapping; }
  }
  const spec = car.userData.spec || CARS[state.carIdx], mi = settings.units === "mph", per = mi ? 1609.34 : 1000, blink = blinkOn(), k = cl.look ||= dialsFor(spec), clock = clockText();
  drawDials(cl.ctx, k, { speed: speedIn(state.speed), unit: unitLabel(), top: spec.max * (mi ? 2.23694 : 3.6), rpm: box.rpm, red: REDLINE, limit: LIMIT, gear: state.speed < -0.3 ? "R" : state.speed < 0.5 && !state.throttle ? "N" : box.gear, manual: box.manual,
    clock, minutes: Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3)), trip: (state.dist / per).toFixed(1), far: mi ? "mi" : "km", odo: (odo[CARS[state.carIdx].id] || 0) / per,
    left: blink && (lamps.blink === "left" || lamps.blink === "hazard"), right: blink && (lamps.blink === "right" || lamps.blink === "hazard"), head: !!lamps.head, brake: state.braking || keys.has("Space"), check: state.damage > 0 || !!state.wrecked, door: car.userData.openings.some((p) => p.a > 0.02) });
  cl.tex.needsUpdate = true;
}

/* =====================================================================
   Weather. Six kinds; on "Auto" each landscape has its own climate and the weather changes along the road and over time.
   Everything follows it: clouds, sun and sky light, mist, wet shiny roads with less grip, spray from the tyres, rain or
   snow falling, snow settling on the land, wind in the grass and trees, rain and thunder sounds, lightning, headlights.
   ===================================================================== */
const WEATHERS = {
  clear:  { name: "Clear",       cover: 0,    rain: 0,   snow: 0, fog: 0.8, sun: 1,    sky: 1,    veil: 0, wet: 0,   wind: 0.7, grip: 1,    storm: 0 },
  cloudy: { name: "Cloudy",      cover: 0.6,  rain: 0,   snow: 0, fog: 1,   sun: 0.45, sky: 0.7,  veil: 0.3,  wet: 0,   wind: 1.1, grip: 1,    storm: 0 },
  rain:   { name: "Rain",        cover: 0.95, rain: 0.75, snow: 0, fog: 1.9, sun: 0.03, sky: 0.45, veil: 1, wet: 1,   wind: 1.6, grip: 0.78, storm: 0 },
  storm:  { name: "Thunderstorm", cover: 1,   rain: 1,   snow: 0, fog: 2.3, sun: 0.02, sky: 0.28, veil: 1, wet: 1,   wind: 3,   grip: 0.7,  storm: 1 },
  snow:   { name: "Snowfall",    cover: 0.95, rain: 0,   snow: 1, fog: 1.5, sun: 0.03, sky: 0.62, veil: 1, wet: 0.35, wind: 1.1, grip: 0.58, storm: 0 },
  fog:    { name: "Fog",         cover: 0.6,  rain: 0,   snow: 0, fog: 3.2, sun: 0.08, sky: 0.6,  veil: 0.95, wet: 0.25, wind: 0.3, grip: 0.95, storm: 0 },
};
/* The monsoons of the journey through India: each is one of the weathers above (base) with a character of its own, and comes only where it does in life.
   The desert and the salt plain stay dry, and the high passes lie in the rain shadow: there the monsoon brings wind and clouds. */
const MONSOONS = {
  mango:     { base: "rain",   name: "Mango showers",              cover: 0.86, rain: 0.42, snow: 0, fog: 1.35, sun: 0.05, sky: 0.62, veil: 0.86, wet: 0.8, wind: 1.3, grip: 0.84, storm: 0 },
  norwester: { base: "storm",  name: "Nor'wester · Kalbaisakhi",   cover: 1,    rain: 0.92, snow: 0, fog: 2.1,  sun: 0.02, sky: 0.24, veil: 1,    wet: 1,   wind: 4.6, grip: 0.7,  storm: 1 },
  arabian:   { base: "rain",   name: "Southwest monsoon · Arabian Sea", cover: 1, rain: 1,  snow: 0, fog: 2.5,  sun: 0.02, sky: 0.36, veil: 1,    wet: 1,   wind: 3.4, grip: 0.7,  storm: 0.35 },
  bengal:    { base: "storm",  name: "Southwest monsoon · Bay of Bengal", cover: 1, rain: 1, snow: 0, fog: 2.9, sun: 0.02, sky: 0.33, veil: 1,    wet: 1,   wind: 2.2, grip: 0.7,  storm: 0.66 },
  pause:     { base: "cloudy", name: "Break in the monsoon",       cover: 0.55, rain: 0,    snow: 0, fog: 1.35, sun: 0.5,  sky: 0.76, veil: 0.28, wet: 0.55, wind: 0.9, grip: 0.92, storm: 0 },
  retreat:   { base: "storm",  name: "Retreating monsoon",         cover: 0.92, rain: 0.55, snow: 0, fog: 1.6,  sun: 0.03, sky: 0.46, veil: 0.92, wet: 0.9, wind: 1.8, grip: 0.78, storm: 0.63 },
  northeast: { base: "rain",   name: "Northeast monsoon",          cover: 0.98, rain: 0.85, snow: 0, fog: 2,    sun: 0.03, sky: 0.42, veil: 1,    wet: 1,   wind: 2.7, grip: 0.74, storm: 0.2 },
  dry:       { base: "cloudy", name: "Dry monsoon winds",          cover: 0.7,  rain: 0,    snow: 0, fog: 1.7,  sun: 0.4,  sky: 0.7,  veil: 0.36, wet: 0,   wind: 3,   grip: 1,    storm: 0 },
  shadow:    { base: "cloudy", name: "Monsoon clouds · rain shadow", cover: 0.8, rain: 0,   snow: 0, fog: 1.2,  sun: 0.35, sky: 0.68, veil: 0.4,  wet: 0,   wind: 2,   grip: 1,    storm: 0 },
};
/* Which of them come to each place of that map, in the order of the year. */
const MONSOONS_OF = [["shadow"], ["shadow"], ["bengal", "pause", "retreat"], ["bengal", "pause", "retreat"], ["norwester", "bengal", "pause", "retreat"], ["dry"], ["dry"], ["mango", "arabian", "pause", "retreat"], ["mango", "arabian", "pause", "northeast", "retreat"], ["mango", "retreat", "northeast", "pause"], ["norwester", "bengal", "pause", "retreat"], ["norwester", "bengal", "arabian", "pause", "retreat"]];
const skyOf = (key) => MONSOONS[key] || WEATHERS[key], skyKind = (key) => MONSOONS[key]?.base || key, skyName = () => (skyOf(wx.monsoon || wx.kind)?.name || "");
/** The monsoon asked for ("monsoon": each in its turn), if it comes to this land, else what comes there instead; null off the map of India. */
function monsoonHere(want, land, turn) { const of = MONSOONS_OF[land - TEN]; if (!of) return null; if (of.length === 1) return of[0]; return MONSOONS[want] && !["dry", "shadow"].includes(want) ? want : of[mod(turn, of.length)]; }
// Each landscape's climate: the weathers "Auto" chooses from there
const CLIMATE = [["clear", "cloudy", "rain"], ["clear", "fog", "cloudy"], ["clear", "cloudy", "rain"], ["cloudy", "clear", "storm"],
  ["clear", "clear", "cloudy"], ["snow", "clear", "fog"], ["cloudy", "rain", "clear"], ["fog", "rain", "storm"], ["clear", "storm", "clear"], ["clear", "rain", "cloudy"]];
CLIMATE.push(...PLACES.map((p) => p.climate));
/** How closed the sky is: from this on nothing shines or mirrors the sun any more. */
const shut = () => Math.min(1, Math.max(0, (wx.veil - 0.25) / 0.55));
const wx = { ...WEATHERS.clear, kind: "clear", settle: 0, flash: 0, nextFlash: 0 };
/* Random (the default): any of the six, changing every couple of minutes and from one stretch of road to the next.
   Auto: only the weathers that suit each landscape's climate. */
/* Weathers that can happen in each landscape at all: no rain in the desert, no snow where it is warm. */
const SKIES = [["clear", "cloudy", "rain", "storm", "snow", "fog"], ["clear", "cloudy", "rain", "storm", "fog"], ["clear", "cloudy", "rain", "storm", "snow", "fog"], ["clear", "cloudy", "rain", "storm", "fog"],
  ["clear", "cloudy"], ["clear", "cloudy", "snow", "fog"], ["clear", "cloudy", "rain", "storm", "fog"], ["clear", "cloudy", "rain", "storm", "snow", "fog"], ["clear", "cloudy", "rain", "storm"], ["clear", "cloudy", "rain", "storm"]];
const DESERT = 4, WARM_LANDS = [3, 4, 8, 9]; SKIES.push(...PLACES.map((p) => p.skies)); const DESERTS = [DESERT, ...PLACES.flatMap((p, i) => (p.desert ? [TEN + i] : []))];
/** A weather someone chose, unless it cannot happen here: then the nearest that can. */
const possible = (kind, land) => MONSOONS[kind] ? monsoonHere(kind, land, 0) || possible(MONSOONS[kind].base, land) : land >= TEN ? (SKIES[land].includes(kind) ? kind : kind === "fog" ? "clear" : "cloudy") : (land === DESERT ? (SKIES[DESERT].includes(kind) ? kind : kind === "fog" ? "clear" : "cloudy") : kind === "snow" && WARM_LANDS.includes(land) ? "cloudy" : kind);
function weatherWanted() {
  const here = biomeIndex(state.z);
  if (party.sky) return possible(party.sky.weather, here);                        // in a friend's private drive: their weather
  const slot = Math.floor(state.time / 120), half = Math.floor((-state.z + BIOME_OFFSET) / (BIOME_LEN / 2)), rainy = settings.weather === "monsoon";   // a new draw every 2 minutes or 750 m
  if (settings.weather && settings.weather !== "auto" && settings.weather !== "random" && !rainy) return possible(settings.weather, here);
  if (performance.now() < clearTill) return "clear";      // sun or moon over the lake were asked for
  const list = settings.weather === "auto" ? CLIMATE[here] : SKIES[here], draw = rng(half * 7 + slot * 13 + 5);
  if (MONSOONS_OF[here - TEN] && (rainy || (half + slot) % 2)) return monsoonHere("monsoon", here, (half + slot) >> (rainy ? 0 : 1));      // in India every other draw is a monsoon
  return list[Math.floor(draw() * list.length)];
}
let seaFx = null;
/** Water thrown up where a big fish leaves the water or falls back (kind 0; size: about its length in m), or a whale's breath (kind 1). */
function seaSplash(x, y, z, size, kind) {
  if (kind === 2) return touch(x, z, size * 0.4, 0.012 * Math.sqrt(size)); if (!kind) touch(x, z, Math.max(1.2, size * 0.22), 0.05 * Math.sqrt(size));
  if (!seaFx || Math.hypot(x - camera.position.x, z - camera.position.z) > 260) return; const R = Math.random;
  if (kind) { for (let i = 0; i < 26; i++) { const up = (4 + 4.5 * R()) * size; seaFx.add(x + (R() - 0.5) * 0.7, y + R(), z + (R() - 0.5) * 0.7, (R() - 0.5) * 1.6, up, (R() - 0.5) * 1.6, 0.9 + 0.8 * R(), i % 3 ? 0 : 1); } return; }
  for (let i = 0, n = Math.min(130, 16 + size * 8); i < n; i++) { const a = R() * Math.PI * 2, r = size * (0.08 + 0.2 * R()), out = Math.sqrt(size) * (0.3 + 0.8 * R()), up = Math.sqrt(size) * (0.7 + 1.7 * R()); seaFx.add(x + Math.cos(a) * r, y + 0.1, z + Math.sin(a) * r, Math.cos(a) * out, up, Math.sin(a) * out, 0.7 + Math.sqrt(size) * 0.28 * R(), i % 6 ? 0 : 1); }
}
let rainFx = null, snowFx = null, sprayFx = null, fordFx = null;
function initWeather() {
  const N = 2600, box = (n, sz) => { const a = new Float32Array(n * sz); return a; };
  rainFx = makeRain(); sprayFx = makeSpray();
  // snow: soft flakes drifting down
  const sp = box(N, 3);
  for (let i = 0; i < N; i++) sp.set([(Math.random() - 0.5) * 50, Math.random() * 30, (Math.random() - 0.5) * 50], i * 3);
  const sg = new THREE.BufferGeometry(); sg.setAttribute("position", new THREE.BufferAttribute(sp, 3));
  const flake = document.createElement("canvas"); flake.width = flake.height = 32;
  { const g = flake.getContext("2d"), gr = g.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, "rgba(255,255,255,1)"); gr.addColorStop(0.5, "rgba(255,255,255,0.6)"); gr.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = gr; g.fillRect(0, 0, 32, 32); }
  snowFx = new THREE.Points(sg, new THREE.PointsMaterial({ map: new THREE.CanvasTexture(flake), color: "#ffffff", size: 0.2, transparent: true, opacity: 0, depthWrite: false, fog: false }));
  snowFx.frustumCulled = false;
  scene.add(rainFx, snowFx, sprayFx, (fordFx = carSplash(3600)), (seaFx = carSplash(900)));
  takeSky(weatherWanted()); if (wx.kind === "snow") wx.settle = 0.45;
}
/** The rain's light: the sky's, and the car's own headlamps at night. */
const rainO = { sky: new THREE.Color(), lamp: { at: new THREE.Vector3(), to: new THREE.Vector3(), power: 0 }, ground: (x, z) => (Math.abs(way ? across(x, z) : x - roadX(z)) < ROAD_W / 2 - 0.2 ? deckY(x, z) + 0.02 : null) };
function updateRain(dt) {
  const o = rainO, p = car.userData.places?.[0], L = o.lamp; o.camera = camera; o.dt = state.paused ? 0 : dt; o.amount = wx.rain; o.storm = wx.storm; o.wind = wx.wind; o.hide = tunnelAt(camera.position.z); o.car = car; o.high = composer.world?.height || innerHeight;
  o.sky.copy(skyTone).multiplyScalar(0.95 - 0.3 * wx.storm);
  o.lamps = lamps.head && p ? L : null; if (o.lamps) { L.at.set(0, p.y, p.z); car.localToWorld(L.at); L.to.set(0, -0.05, -1).transformDirection(car.matrixWorld); L.power = 0.25 + 0.75 * lamps.dark; }
  rainFx.update(o); wetRoad.u.uRain.value = rainFx.visible ? wx.rain : 0; wetRoad.u.uNow.value = (wetRoad.u.uNow.value + o.dt) % 600;
}
/** Snow and water stay where they fall: on the road and the land, on the car, on its windscreen. */
function settleWeather(dt) {
  const roof = tunnelAt(state.z), i0 = Math.floor(-state.z / CHUNK); let near = 1e6, next = 1e6;
  for (let i = i0 - 2; i <= i0 + 9; i++) if (tunnelIn(i)) { const z = -(i + 0.5) * CHUNK; if (Math.abs(z - state.z) < Math.abs(near - state.z)) { next = near; near = z; } else next = z; }
  {      // the stretch of desert nearest to here, where the road is a track of sand
    const k = Math.floor((-state.z + BIOME_OFFSET) / BIOME_LEN), at = ROUTE.length === 1 ? (DESERTS.includes(ROUTE[0]) ? 0 : null) : [k, k + 1, k - 1].find((q) => DESERTS.includes(ROUTE[mod(q, ROUTE.length)])) ?? null, s = wetRoad.u.uSand.value;
    wetRoad.u.uPave.value = way && at !== null && ROUTE.length > 1 ? 1 : 0;
    if (at === null) s.set(-1e6, -1e6); else if (ROUTE.length === 1) s.set(1e6, -1e6); else s.set(BIOME_OFFSET - at * BIOME_LEN, BIOME_OFFSET - (at + 1) * BIOME_LEN);
  }
  {      // and the pass where the road lies under snow
    const k = Math.floor((-state.z + BIOME_OFFSET) / BIOME_LEN), at = way && !way.valley ? [k, k + 1, k - 1].find((q) => BIOMES[ROUTE[mod(q, ROUTE.length)]].white > 0.5) ?? null : null, s = wetRoad.u.uWhite.value; if (at === null) s.set(-1e6, -1e6); else s.set(BIOME_OFFSET - at * BIOME_LEN, BIOME_OFFSET - (at + 1) * BIOME_LEN);
  }
  if (way) { wetRoad.u.uReach.value = way.REACH; const f = way.nearFord(state.z), a = state.z - f; let b = 1e6; for (const q of way.fords) for (const n of [-1, 0, 1]) { const zf = q + (Math.round((state.z - q) / way.around) + n) * way.around; if (Math.abs(zf - a) > 5 && Math.abs(zf - state.z) < Math.abs(b - state.z)) b = zf; } wetRoad.u.uFord.value.set(a, b); } else wetRoad.u.uFord.value.set(1e6, 1e6);
  const show = !inspect.on, U = wetRoad.u; WXLAND[0] = show ? wx.settle : 0; WXLAND[1] = show ? Math.max(wx.rain, wx.wet * 0.8 * (1 - wx.settle)) : 0; WXLAND[2] = near; WXLAND[3] = next; U.uSnowy.value = WXLAND[0]; U.uTun.value.set(near, next);
  const u = car?.userData; if (!u?.body) return;
  const fast = Math.min(1, Math.abs(state.speed) / 40), snowing = wx.snow > 0.3 && !roof && show, most = 1 - 0.5 * fast;      // the wind of driving blows part of it off again
  u.snow = !show ? 0 : snowing && (u.snow || 0) < most ? Math.min(most, (u.snow || 0) + dt / 45) : Math.max(0, (u.snow || 0) - dt / (snowing ? 60 : roof ? 45 : wx.rain > 0.3 ? 12 : 60));
  u.wetness = !show ? 0 : (u.wetness || 0) + ((roof ? 0 : wx.rain > 0.05 ? 1 : wx.snow > 0.3 ? 0.25 : 0) - (u.wetness || 0)) * Math.min(1, dt * (wx.rain > 0.05 && !roof ? 0.5 : 0.06));
  if (wash > 0.1 && show) u.wetness = Math.max(u.wetness, Math.min(1, u.wetness + dt * 5 * wash));      // the bonnet runs with water
  WXCAR[0] = u.snow; WXCAR[1] = u.wetness; WXCAR[2] = -Math.sin(car.rotation.y); WXCAR[3] = -Math.cos(car.rotation.y);
  if (u.screen) {
    let about = 0; const sp = Math.abs(state.speed);
    if (wx.wet > 0.35 && !roof && wx.settle < 0.4) { for (const t of traffic) if (!t.idle) { const dz = state.z - t.z, dx = Math.abs(t.x - state.x); if (dz > 0 && dz < 26 && dx < 5 && t.speed + sp > 14) about = Math.max(about, (1 - dz / 26) * (1 - dx / 7)); } if (sp > 20) about = Math.max(about, 0.25); }      // spray from the car in front, or from one coming past
    u.screen.userData.update({ dt: state.paused ? 0 : dt, rain: show ? Math.max(roof || (!WEATHERS[wx.kind].rain && wx.rain < 0.3) ? 0 : wx.rain, wash > 0.3 ? 0.35 + 0.65 * wash : 0) : 0, snow: show && !roof && (WEATHERS[wx.kind].snow || wx.snow > 0.4) ? wx.snow : 0, sky: rainO.sky, speed: sp, splash: show ? Math.max(about, wash) : 0, wave: show && wash > 0.35 });
  }
}
function updateWeather(dt) {
  const want = inspect.on ? "clear" : weatherWanted();
  if (inspect.on) { Object.assign(wx, WEATHERS.clear, { settle: 0 }); wx.kind = "clear"; wx.monsoon = null; }
  else if (want !== (wx.monsoon || wx.kind)) { wx.kind = skyKind(want); wx.monsoon = MONSOONS[want] ? want : null; if (state.running) flashWarn(skyName(), 2500); }
  const target = skyOf(wx.monsoon || wx.kind), k = Math.min(1, dt * 0.4);                      // weather changes over a few seconds
  for (const key of ["cover", "rain", "snow", "fog", "sun", "sky", "veil", "wet", "wind", "grip", "storm"]) wx[key] += ((key === "rain" && target.rain > wx.rain && wx.veil < 0.8 ? wx.rain : key !== "rain" && ["sun", "veil", "cover", "sky"].includes(key) && target.veil < wx.veil && wx.rain > 0.08 ? wx[key] : target[key]) - wx[key]) * k;      // the clouds close before the first drop falls, and the sun comes out only after the last one
  wx.settle = Math.max(0, Math.min(1, wx.settle + dt * (wx.snow > 0.5 ? 1 / 40 : wx.rain > 0.3 ? -1 / 25 : -1 / 70)));   // snow builds up, then melts; rain washes it away
  const dry = P(state.z, "canyon"); if (dry > 0.4) { wx.settle = Math.max(0, wx.settle - dt / 6); if (wx.rain < 0.1) wx.wet = Math.max(0, wx.wet - dt / 8); }      // the desert is dry
  settleWeather(dt);
  // falling rain and snow around the camera
  const c = camera.position;
  snowFx.position.set(c.x, c.y - 12, c.z); updateRain(dt);
  snowFx.material.opacity = 0.9 * wx.snow; snowFx.visible = wx.snow > 0.02 && !tunnelAt(c.z);
  if (snowFx.visible) {
    const a = snowFx.geometry.attributes.position.array, tm = state.time, gone = (snowFx.userData.at ||= c.clone()).clone().sub(c).negate(); snowFx.userData.at.copy(c);
    for (let i = 0; i < a.length; i += 3) {
      a[i] = mod(a[i] - gone.x + 25, 50) - 25; a[i + 2] = mod(a[i + 2] - gone.z + 25, 50) - 25;                    // they hang in the world: the car drives through them
      a[i + 1] -= (1.2 + (i % 7) * 0.12) * dt; a[i] += Math.sin(tm + i) * 0.5 * dt + wx.wind * 0.6 * dt; a[i + 2] += Math.cos(tm * 0.7 + i) * 0.4 * dt;
      if (a[i + 1] < 0) { a[i] = (Math.random() - 0.5) * 50; a[i + 1] = 30; a[i + 2] = (Math.random() - 0.5) * 50; }
    }
    snowFx.geometry.attributes.position.needsUpdate = true;
  }
  // sky, light and mist
  clouds.material.uniforms.uCover.value = wx.cover; clouds.material.uniforms.uGlow.value = (scene.userData.baseGlow ?? 1) * (1 - wx.veil);
  skyDome.material.uniforms.uVeil.value = wx.veil; skyDome.material.uniforms.uGrey.value.copy(skyTone);
  if (hours.pair) { const v = shut(); if (v > 0 || hours.shut) scene.environment = mixLight(...hours.pair, v); hours.shut = v; }      // what the wet road, the water and the cars mirror is the closed sky too
  if (hemi && scene.userData.baseHemi !== undefined) hemi.intensity = scene.userData.baseHemi * (1 + (nowT.lights ? 3.6 : 2.8) * wx.veil);      // under a closed sky the light comes softly from everywhere
  if (lensPass && scene.userData.look3) { const [a, b] = scene.userData.look3, L3 = lensPass.uniforms, v = wx.veil * 0.8; L3.uShade.value.setRGB(...a).lerp(tmpColor.setRGB(0.97, 0.99, 1.04), v); L3.uLit.value.setRGB(...b).lerp(tmpColor.setRGB(1, 1, 1.01), v); gradeColours(dt || 0.016); }
  if (sun.userData.baseI !== undefined) sun.intensity = sun.userData.baseI * wx.sun * (1 - shut());      // behind a closed sky no sun glints on a wet road
  scene.fog.color.copy(FOG_RAW).multiplyScalar(0.15 + 0.85 * wx.sky); greyed(scene.fog.color, wx.veil * 0.85); scene.fog.color.multiplyScalar(1 - 0.22 * smooth(1.6, 3, wx.fog)); greyed(skyTone.copy(FOG_RAW), wx.veil * 0.85);      // under dark clouds the mist is dark too, never a pale patch before the mountains
  if (scene.userData.baseSky !== undefined) { skyDome.material.uniforms.uAmount.value = scene.userData.baseSky * wx.sky; scene.environmentIntensity = scene.userData.baseEnv * (0.4 + 0.6 * wx.sky) * (1 - 0.35 * wx.veil); }
  for (const c of cardSheet ? [cardSheet] : impostors) c.mat.color.setScalar(scene.environmentIntensity / 0.8);             // the far trees are pictures taken at dusk: dim them with the light around them
  // wet roads: darker and shiny; snow: whitening roads and land
  // some water always stays on the road, except where it is dry country; rain fills the hollows
  if (inspect.on) wetRoad.u.uWater.value = 0.86;
  else wetRoad.u.uWater.value += (Math.max(0.2 * (1 - P(state.z, "sandy")) * (1 - 0.6 * P(state.z, "snow")), wx.wet * 0.95) * (1 - 0.7 * wx.settle) - wetRoad.u.uWater.value) * (wetRoad.filled ? Math.min(1, dt * 0.6) : 1); wetRoad.filled = true;
  mats.road.roughness = 1 - 0.3 * wx.wet;
  mats.road.color.setRGB(0.48, 0.48, 0.48).multiplyScalar(1 - 0.3 * wx.wet).lerp(tmpColor.setRGB(0.85, 0.87, 0.9), wx.settle * 0.45);
  mats.terrain.userData.snowAll.value = wx.settle;
  mats.grass.userData.gust.value = wx.wind;
  for (const f of flocks) f.im.visible = hourNow() !== "night" && wx.rain + wx.snow < 0.3;   // birds shelter from rain and snow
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
      f.x = x; f.z = z; f.yaw = f.to = Math.random() * 6.28; f.swing = f.pace = 0; f.timer = 0;
      if (!f.ok) { f.retry = (f.retry || 0) + dt; continue; }
    }
    const scared = far < 22 && Math.abs(state.speed) > 2;
    f.timer -= dt;
    if (scared) {                                                   // bolt away from the car
      f.to = Math.atan2(f.x - state.x, f.z - state.z); f.speed = 7; foxPlay(f, "Run");
    } else if (f.timer <= 0) {
      const walk = Math.random() < 0.6;
      f.speed = walk ? 1.3 : 0; if (walk) f.to = f.yaw + (Math.random() - 0.5) * 1.6; f.timer = 2 + Math.random() * 4;
      foxPlay(f, walk ? "Walk" : "Survey");
    }
    const turn = Math.atan2(Math.sin(f.to - f.yaw), Math.cos(f.to - f.yaw)), most = f.speed > 3 ? 2.2 : f.speed > 0 ? 0.9 : 0;      // round in a curve, never on the spot
    f.swing += (Math.max(-most, Math.min(most, turn * 1.8)) - f.swing) * Math.min(1, dt * 4); f.yaw += f.swing * dt; f.pace += (f.speed * (0.4 + 0.6 * Math.max(0, Math.cos(turn))) - f.pace) * Math.min(1, dt * 3);
    const nx = f.x + Math.sin(f.yaw) * f.pace * dt, nz = f.z + Math.cos(f.yaw) * f.pace * dt;
    if (Math.abs(across(nx, nz)) > ROAD_W / 2 + 3 && !inHill(nx, nz)) { f.x = nx; f.z = nz; } else { f.to = Math.atan2(f.x - roadX(f.z), f.z - state.z); f.pace = 0; if (!f.speed) { f.speed = 1.3; foxPlay(f, "Walk"); } }   // always behind the barrier
    f.m.position.set(f.x, landAt(f.x, f.z), f.z);
    f.m.rotation.y = f.yaw;
    f.mixer.update(dt * (f.speed > 3 ? 1.2 : 1));
  }
}

/* Your own animals (models/my-animals), looking exactly as they are. They live behind the barriers and never come onto the road:
   they stroll about, stop to look round, and run further off when a car comes close. The files have no skeleton, so the legs are
   swung as the animal is drawn: an easy lope, front legs then hind legs. The legs of a pair are joined in the models, so they go nearly together. */
const APART = 12;                         // clear metres between any two of them, besides their own size
const HERD = 100, EXTRA = 60, EACH = 8, FOXES = 6;     // animals beside the road on every map: up to eight of each of your own, a few foxes, and wild animals for all the rest; EXTRA ones on the two great journeys
let wild = null; const packs = [];
/** The tall animals are drawn smaller than life, so that none of them towers over the cars. */
const trims = {}, trim = (id) => (trims[id] ??= ((h) => (h > 0.9 ? (0.9 + (h - 0.9) * 0.45) / h : 1))(WILD[id]?.height || 1));
const critters = []; let critterTurn = 0, herdWay;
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
function addCritter(a, body, u, more) {
  const g = new THREE.Group().add(body), skin = [];
  body.traverse((o) => { if (o.isMesh) skin.push(o); });
  g.visible = false; scene.add(g);
  critters.push({ g, a, u, skin, x: 0, z: 0, yaw: 0, speed: 0, go: null, rest: 0, ok: false, wait: (critters.length % 40) * 0.04, late: 0, ...more });
}
async function foxHerd(count) {
  if (!foxTemplate || count <= 0) return;
  const a = { id: "fox", height: 0.66, near: 2, spread: 13, lands: HOMES_OF.fox }, u = () => ({ uStep: { value: 0 }, uGo: { value: 0 } });
  for (let i = 0; i < count; i++) {
    const body = SkeletonUtils.clone(foxTemplate.scene), mixer = new THREE.AnimationMixer(body), act = {};
    body.scale.setScalar(0.0085);
    body.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.layers.set(1); o.computeBoundingSphere?.(); if (o.boundingSphere) o.boundingSphere.radius *= 1.5; } });
    for (const clip of foxTemplate.animations) act[clip.name] = mixer.clipAction(clip);
    addCritter(a, body, u(), { mixer, act, mode: "" });
    if (i % 10 === 9) await new Promise((r) => setTimeout(r, 30));      // a few at a time, so the drive never stops for them
  }
}
/** The wild animals (wild.js) come in small packs of one kind, each kind where it is at home. */
async function wildHerd(count) {
  try {
    const got = await again(() => fetch(MODEL_DIR + "wild/animals.bin?v=2").then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }));
    wild = await inTurn(0, () => Wild.load(scene, got)); const one = new Set(), look = new THREE.Group(); for (const k of Object.values(wild.kinds)) for (const m of k.lods) if (!one.has(m.material)) { one.add(m.material); const t = new THREE.InstancedMesh(m.geometry, m.material, 1); t.receiveShadow = true; look.add(t); } await programsInTurn(look, 0);
  } catch (e) { console.warn("Couldn't load the wild animals", e); wild = null; return foxHerd(count); }
  for (let n = 0, left = 0; n < count; n++, left--) {
    if (!left) { left = 1 + packs.length % 2; packs.push({ n: packs.length, kind: "", all: [] }); }
    const pack = packs[packs.length - 1], f = { g: { visible: false }, a: { id: "wild", height: 1, near: 3, spread: 14 }, pack, big: 0.88 + Math.random() * 0.2, step: Math.random() * 6, go2: 0, graze: 0, tilt: 0, skin: [], x: 0, z: 0, yaw: 0, speed: 0, go: null, rest: 0, ok: false, wait: (n % 40) * 0.02, late: 0 };
    pack.all.push(f); critters.push(f);
  }
}
/** May this kind be here? Hunters and giants stay far from people and houses, other wild animals keep a little away, and only the animals people keep stand near them. */
function welcome(a, x, z) {
  if (a.tame) return true;
  const d = lay?.people ? lay.people(x, z) : P(z, "village") > 0.02 || P(z - 110, "village") > 0.02 || P(z + 110, "village") > 0.02 ? 0 : homesNear(x, z);
  return d > (a.fierce ? 95 : 32);
}
/** On the ten first maps: how far the nearest house is, from the pieces of road that stand there now. */
function homesNear(x, z) { let best = 999; for (const g of chunks.values()) for (const h of g.userData.homes || []) best = Math.min(best, Math.hypot(h[0] - x, h[1] - z)); return best; }
/** Which kind a pack is, for the land at z. The kinds take turns, so that every map shows ten or more of them at once. */
let aboutNow = null;
function packKind(pack, z) {
  const home = HOMES[BIOMES[biomeMix(z)[0][0]].name], about = aboutNow ||= new Set(packs.filter((p) => p !== pack && p.all.some((o) => o.ok)).map((p) => p.kind));
  const shy = (k) => wild.kinds[k].a.fierce, many = home.filter((k) => !shy(k));      // hunters and giants are rare: never more than one lot of each about
  return home.find((k) => !about.has(k) && (!shy(k) || Math.random() < 0.4)) || many[Math.floor(Math.random() * many.length)];
}
async function initCritters() {
  for (const a of ownAnimals) a.lands ||= HOMES_OF[Object.keys(HOMES_OF).find((k) => new RegExp("\\b" + k + "\\b").test(a.id))];
  await wildHerd(HERD + EXTRA); await foxHerd(FOXES);      // (as many wild ones are out as it takes to make a hundred, whoever else lives there)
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
    inner.traverse((o) => { if (o.isMesh) { o.receiveShadow = true; o.layers.set(1); if (o.material.map) o.material.map.anisotropy = 8; } });
    const trial = inner.clone(true); walkable(trial, trial); await programsInTurn(trial, 1); await meshPictures(trial, 1);      // its program and its pictures are ready before it walks in
    for (let i = 0; i < Math.min(EACH, a.count || 1); i++) {
      const body = inner.clone(true), u = walkable(body, body);
      u.uTall.value = a.height;
      addCritter(a, body, u);
    }
  } catch (e) { console.warn("Couldn't load " + a.id, e); foxHerd(Math.min(EACH, a.count || 1)); }
}
/** How much clear ground there is from here to the nearest other animal (m), counting where that one is walking to. */
function roomAt(x, z, f, enough = 0) {      // (looks no further once there is less than `enough`)
  let least = 999; const r = f.a.reach || f.a.height;
  for (const o of critters) if (o !== f && o.ok) { const s = r + (o.a.reach || o.a.height), most = Math.max(0, least) + s; if (Math.abs(o.x - x) > most && (!o.go || Math.abs(o.go[0] - x) > most) || Math.abs(o.z - z) > most && (!o.go || Math.abs(o.go[1] - z) > most)) continue; least = Math.min(least, Math.hypot(o.x - x, o.z - z) - s, o.go ? Math.hypot(o.go[0] - x, o.go[1] - z) - s : 999); if (least < enough) return least; }
  return least;
}
/** Can an animal stand here? Behind the barrier, on dry, fairly level, open ground. */
function grazing(x, z, side, a) {
  if (across(x, z) * side < Math.max(FENCE, RAIL + 0.6 + (a?.reach || 0)) || inHill(x, z) || inFall(x, z, a?.reach || 0) || (way ? way.canalQuiet(x, z) || way.covered(z, 6) || way.inRiver(x, z) || !!lay?.taken(x, z, 0.8 + (a?.reach || 0)) || ground(x, z) < landY(z) - (way.hilly(z) > 0.95 ? 14 : 1.5) : ground(x, z) < roadY(z) - 1.5) || Math.abs(ground(x + 1, z) - ground(x - 1, z)) > (way ? 2.2 : 1.6) || Math.abs(ground(x, z + 1) - ground(x, z - 1)) > (way ? 2.2 : 1.6)) return false;
  let clear = true; solidContacts(x, z, a?.wide || 0.8, () => { clear = false; });
  return clear;
}
/** Would the driver see it there, over the top of the barrier? (a sight line from the car's lane, 2 m up) */
function overRail(x, z, side, tall) {
  const lane = Math.max(-RAIL + 3, Math.min(RAIL - 3, across(state.x, state.z))) * side, d = across(x, z) * side - lane;
  return 2 + (ground(x, z) + tall * 0.4 - roadY(z) - 2) * (RAIL - lane) / d > 0.85;
}
const SEES = { ultra: 1, high: 1, medium: 0.85, low: 0.7, verylow: 0.55 };
function updateCritters(frame) {
  critterTurn++; let placing = 0, thinking = 0;
  if (herdWay !== tookRoute) { herdWay = tookRoute; for (const f of critters) { f.ok = f.seen = f.g.visible = false; f.go = null; f.wait = Math.random() * 0.5; } }      // another map or another landscape: its land lies otherwise, so they all find new places
  const here = BIOMES[biomeIndex(state.z - 60)].name; let wildRoom = way ? HERD + EXTRA : HERD; for (const f of critters) if (f.pack ? f.ok : !f.a.lands || f.a.lands.includes(here)) wildRoom--;
  for (let n = 0; n < critters.length; n++) {
    const f = critters[n], far = Math.hypot(f.x - state.x, f.z - state.z), view = Math.min(320, 190 + f.a.height * 75) * (way ? 1.5 : 1) * (SEES[settings.quality] || 1);     // small ones are lost from sight sooner
    let dt = frame;
    if (f.ok && far > 60) { f.late += frame; if ((critterTurn + n) % 3) continue; dt = Math.min(0.15, f.late); f.late = 0; }      // far away they take a step every third frame
    if (far > 700) f.seen = false;                                   // the car was put somewhere else: they are there already
    if (!f.ok || far > view + 45 || f.z - state.z > 25) {                  // appear somewhere ahead, behind a barrier
      f.g.visible = f.ok = false;
      if ((f.wait -= dt) > 0) continue;
      if (placing > 2) { f.wait = 0; continue; }                      // enough for this picture: the others are put there in the next ones
      f.wait = 0.3; if (f.pack && wildRoom <= 0) continue; const began = performance.now(); aboutNow = null;
      let x, z, side, best = 0; const p = f.pack, mate = p?.all.find((o) => o !== f && o.ok && o.z < state.z - 10 && Math.hypot(o.x - state.x, o.z - state.z) < view + 30);
      const tries = p ? (way ? 24 : 14) : 10, spot = [];            // of the places that will do, the one with the most room round it
      for (let k = f.from || 0; k < tries; k++) {
        if (performance.now() - began > 2.5) { if (!best) { f.from = k; f.wait = 0; } break; }      // the rest of the looking is done in the next picture
        f.from = 0; z = state.z - (f.seen ? view : 4) - Math.random() * (f.seen ? 35 : view); side = Math.random() < 0.5 ? -1 : 1; x = roadX(z) + side * wide(z) * (FENCE + 1 + (f.a.near || 4) * 0.5 + Math.random() ** 1.2 * (f.a.spread || 6) * 2.4);
        if (p) {
          if (mate && k < 8) { z = mate.z + (Math.random() < 0.5 ? -1 : 1) * (APART + mate.a.reach * 2 + 2 + Math.random() * 22); side = mate.side; }      // within sight of its own kind, never on top of it
          f.a = wild.kinds[mate ? mate.a.id : (p.kind = packKind(p, z))].a;
          x = roadX(z) + side * wide(z) * (RAIL + 1 + f.a.reach + Math.random() ** 1.2 * f.a.spread * (way ? 4 : 2.4));
        }
        if (f.a.lands && !f.a.lands.includes(BIOMES[biomeMix(z)[0][0]].name)) continue;
        if (p && !welcome(f.a, x, z)) continue; const room = roomAt(x, z, f, Math.max(APART, best)); if (room < APART || room <= best || (k < tries - 3 && !overRail(x, z, side, f.a.height)) || !grazing(x, z, side, f.a)) continue;
        best = room; spot[0] = x; spot[1] = z; spot[2] = side; spot[3] = f.a;
      }
      if (best && f.pack) wildRoom--;
      placing += performance.now() - began;
      if (!best) { if (way && !f.from) f.wait = 0.6 + Math.random() * 0.8; continue; }      // no room: it waits for the next stretch of road
      [x, z, side, f.a] = spot; if (p) p.kind = f.a.id;
      f.seen = true;
      Object.assign(f, { ok: true, x, z, side, home: [x, z], speed: 0, go: null, rest: Math.random(), yaw: Math.random() * 6.28, run: 1, swing: 0, tries: 0 }); f.y = f.y0 = f.y1 = landAt(x, z);
    }
    f.g.visible = far < view;
    if (!f.g.visible) continue;
    for (const o of f.skin) o.castShadow = far < 40;
    const p2 = f.pack, size = f.a.height, scared = far < 16 && Math.abs(state.speed) > 4;
    if (scared && !f.fled) {                                         // off, away from the road
      f.fled = true;
      for (let k = 0; k < 8; k++) { const z = f.z + (k < 5 ? Math.cos(f.yaw) * (6 + Math.random() * 8) : (Math.random() - 0.5) * 16), x = f.x + f.side * (6 + Math.random() * 8); if (roomAt(x, z, f, APART * 0.6) > APART * 0.6 && grazing(x, z, f.side, f.a) && (!f.pack || welcome(f.a, x, z))) { f.go = [x, z]; f.fast = true; f.home = [x, z]; break; } }
    } else if (far > 40) f.fled = false;
    if (!f.go && (f.rest -= dt) <= 0 && thinking < 1.5) {            // somewhere new to stroll to
      const began = performance.now();
      const back = Math.atan2(f.home[0] - f.x, f.home[1] - f.z), off = Math.hypot(f.home[0] - f.x, f.home[1] - f.z), tryN = f.tries = (f.tries || 0) + 1;
      const way = f.yaw + (off > 9 ? Math.max(-1.3, Math.min(1.3, Math.atan2(Math.sin(back - f.yaw), Math.cos(back - f.yaw)))) : 0) + (Math.random() - 0.5) * Math.min(6, 1.1 + tryN * 0.35), step = 5 + Math.random() * 9;      // mostly onwards; further round only when there is no way ahead
      const z = f.z + Math.cos(way) * step, x = f.x + Math.sin(way) * step;
      if (roomAt(x, z, f, APART * 0.85) > APART * 0.85 && grazing(x, z, f.side, f.a) && (!f.pack || welcome(f.a, x, z)) && (overRail(x, z, f.side, f.a.height) || Math.random() < 0.2)) { f.go = [x, z]; f.fast = Math.random() < 0.1; f.tries = 0; } else f.rest = 0.15;
      thinking += performance.now() - began;
    }
    // It walks in curves, as a real one does: its heading swings round no quicker than its pace and length allow, and starts and stops swinging gently.
    let want = 0, swing = 0; const long = Math.max(0.5, f.a.reach || size * 0.6);
    if (f.go) {
      const dx = f.go[0] - f.x, dz = f.go[1] - f.z, d = Math.hypot(dx, dz), way = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(way - f.yaw), Math.cos(way - f.yaw));
      if (d < 0.6 || (d < long * 2.5 && Math.abs(turn) > 1.2)) { f.go = null; f.fast = false; f.rest = 0.5 + Math.random() * (p2 ? 4.5 : 2.5); }      // there, or near enough
      else {
        const most = Math.min(f.fast ? 1.5 : 0.75, 0.22 + f.speed * 0.55 / long);
        swing = Math.max(-most, Math.min(most, turn * 1.4));
        want = (f.fast ? 3.2 + size * 2 : 0.6 + size * 0.5) * (Math.abs(turn) > 1.2 ? 0.45 : 0.45 + 0.55 * Math.cos(turn * 1.3) ** 2);
      }
    }
    f.swing = (f.swing || 0) + (swing - (f.swing || 0)) * Math.min(1, dt * 2.5); f.yaw += f.swing * dt;
    f.speed += (want - f.speed) * Math.min(1, dt * (want < f.speed ? 2.2 : 1.4));
    const sx = Math.sin(f.yaw), cz = Math.cos(f.yaw);
    if (f.run >= 0.5 && f.speed > 0.01) {                              // looks at the ground half a metre ahead, once every half metre
      if (grazing(f.x + sx * 0.6, f.z + cz * 0.6, f.side, f.a)) { f.run = 0; f.y0 = f.y; f.y1 = landAt(f.x + sx * 0.5, f.z + cz * 0.5); } else { f.go = null; f.rest = 0.15; f.tries = 6; f.speed = 0; }
    }
    f.x += sx * f.speed * dt; f.z += cz * f.speed * dt; f.run += f.speed * dt; f.y = f.y0 + (f.y1 - f.y0) * Math.min(1, f.run * 2);
    if (p2) {                                                        // a wild one: wild.js draws it from these numbers
      const R = wild.kinds[f.a.id].rig, run = Math.max(0, Math.min(1, (f.speed / R.h - 1.6) / 1.6)), l = (R.zF - R.zH) / 2;
      f.gallop = run; f.step = (f.step + dt * (f.speed + Math.abs(f.swing) * long * 0.5) / (R.h * f.big * trim(f.a.id)) * (8.4 - 5.6 * run)) % 628.318; f.go2 += (Math.min(1, (f.speed + Math.abs(f.swing) * long * 0.7) / (0.25 + R.h * 0.25)) - f.go2) * Math.min(1, dt * 5);
      f.graze += ((!f.go && f.rest > 0.8 && !f.fled ? 1 : 0) - f.graze) * Math.min(1, dt * 1.6);
      if (f.speed > 0.01 || f.turnedAt !== f.yaw) { f.turnedAt = f.yaw; f.lean = Math.max(-0.45, Math.min(0.45, Math.atan2(landAt(f.x + sx * l, f.z + cz * l) - landAt(f.x - sx * l, f.z - cz * l), 2 * l))); }
      f.tilt += ((f.lean || 0) - f.tilt) * Math.min(1, dt * 4); continue;
    }
    f.u.uStep.value += dt * (f.speed + Math.abs(f.swing) * long * 0.5) / size * 5.2; f.u.uGo.value += (Math.min(1, (f.speed + Math.abs(f.swing) * long * 0.7) / (0.5 + size * 0.4)) * (f.fast ? 1.25 : 0.85) - f.u.uGo.value) * Math.min(1, dt * 6);
    const go = f.u.uGo.value, step = f.u.uStep.value;
    if (f.mixer) {                                                   // a fox has a skeleton of its own
      foxPlay(f, f.speed > 2.4 ? "Run" : f.speed > 0.15 || Math.abs(f.swing) > 0.1 ? "Walk" : "Survey"); f.mixer.update(dt);
      f.g.position.set(f.x, f.y, f.z); f.g.rotation.set(0, f.yaw, 0); continue;
    }
    f.g.position.set(f.x, f.y + Math.abs(Math.sin(step)) * size * 0.025 * go, f.z);
    f.g.rotation.set(Math.sin(step * 2) * 0.02 * go, f.yaw, Math.sin(step) * 0.025 * go + Math.sin(state.time * 1.7 + f.home[0]) * 0.006, "YXZ");
  }
  if (wild) {
    const close = 26 * (SEES[settings.quality] || 1); wild.begin(state.time); camera.updateMatrixWorld(); wild.sees(settings.mirror && mirror?.cam && !inspect.on ? [camera, mirror.cam] : [camera]); let looked = 0; const eye = camera.position;
    for (const p of packs) for (const f of p.all) if (f.ok && f.g.visible) {
      const R = wild.kinds[f.a.id].rig, bob = Math.sin(f.step * (f.gallop > 0.5 ? 1 : 2)) * f.go2;
      const from = Math.hypot(f.x - state.x, f.z - state.z), tall = R.h * f.big * trim(f.a.id);
      if (from > 40) {                                               // out of view, or behind a hill: needn't be drawn
        if (!wild.seen(f.x, f.y + tall * 0.6, f.z, tall * 1.8 + 1)) continue;
        if (looked < 14 && state.time - (f.lookedAt ?? -9) > 0.35) { looked++; f.lookedAt = state.time; const y1 = f.y + tall * 1.5 + 1.5; f.behind = false; for (let k = 1; k < 10 && !f.behind; k++) { const q = k / 10; if (globalGround(eye.x + (f.x - eye.x) * q, eye.z + (f.z - eye.z) * q) > eye.y + (y1 - eye.y) * q + 0.6) f.behind = true; } }
        if (f.behind) continue;
      }
      wild.put(f.a.id, f.x, f.y + bob * R.h * trim(f.a.id) * (0.012 + 0.04 * f.gallop), f.z, f.yaw, -f.tilt - bob * f.gallop * 0.07, Math.sin(f.step) * 0.015 * f.go2, f.big * trim(f.a.id), f.step, f.go2, f.graze, f.gallop, from < close + R.h * 6, settings.quality !== "low" && settings.quality !== "verylow" && Math.hypot(f.x - eye.x, f.z - eye.z) < 11 + R.h * 5);
    }
    wild.end();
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
const makeReflectRt = (size) => new THREE.WebGLCubeRenderTarget(size, { type: THREE.HalfFloatType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
function initReflections() {
  reflect.rt = reflect.small = makeReflectRt(256);      // as large as the Garage's: with another size every paint, glass and metal would need a second program, made in the middle of the drive
  reflect.cam = new THREE.CubeCamera(0.5, 900, reflect.rt); for (const c of reflect.cam.children) c.userData.paint = true;
  scene.add(reflect.cam);
}
const reflectionsOff = () => !inspect.on && (settings.quality === "low" || settings.quality === "verylow" || LOW_MEM);
/** Live reflections on the car, or (when they're off) the sky photo every other surface reflects — never an empty picture. */
function useReflections(g, live = reflectionsOff() ? null : reflect.rt.done ? reflect.rt.texture : reflect.last || null) {
  g.userData.liveReflections = live;
  g.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !o.userData.lamp) { m.envMap = live; m.needsUpdate = true; } });
}
/** The Garage's larger mirror picture needs programs of its own for every paint, glass and metal of the car. They are made one after another,
    in the drive if there is time; until then the paint goes on mirroring the smaller picture. */
const readyPaint = () => (reflect.warming ||= paintSteps().finally(() => { reflect.warming = null; }));
async function paintSteps() {
  if (reflectionsOff() || reflect.warm === car) return; const g = car, seen = new Set(), all = [];
    const size = Object.assign(new THREE.Texture({ width: 768, height: 1024 }), { mapping: THREE.CubeUVReflectionMapping });      // stands for the larger picture: only its size goes into a program
    g.traverse((o) => { if (o.isMesh && !o.userData.lamp) for (const m of [].concat(o.material)) if (m.isMeshStandardMaterial && !seen.has(m)) { seen.add(m); all.push([o, m]); } });
    for (const [o, m] of all) {
      if (car !== g) return;
      await inTurn(() => (menu.showroom() ? -1 : 2), () => {
        const one = new THREE.Mesh(o.geometry, m), was = m.envMap, had = renderer.info.programs.length; one.receiveShadow = o.receiveShadow; one.castShadow = o.castShadow; if (was && was === reflect.big?.texture) return null;
        m.envMap = size; m.needsUpdate = true; const made = readyPrograms(one); programs.length = 0; m.envMap = was; m.needsUpdate = true; return renderer.info.programs.length > had ? made : null;
      }, "programs"); await breathe();
    }
    reflect.warm = g;
}
function updateReflections() {
  const now = performance.now();
  const live = reflectionsOff() ? null : reflect.rt.done ? reflect.rt.texture : (reflect.rt === reflect.small ? reflect.big : reflect.small)?.done ? (reflect.rt === reflect.small ? reflect.big : reflect.small).texture : reflect.last || null;             // until all six pictures are drawn once, the paint mirrors the last ones
  if (live) reflect.last = live;                                    // (stays on the paint until the next one is whole)
  if (car.userData.liveReflections !== live) { useReflections(car, live); reflect.next = 0; }   // resolution changed in the menu
  if (reflectionsOff()) return;
  if (reflect.face >= 6) {                                          // a new round of six pictures, from where the car is now
    if (now < reflect.next) return;
    reflect.next = inspect.on ? Infinity : now + (FULL_DETAIL ? 90 : 160);
    reflect.face = 0;
    reflect.cam.position.set(car.position.x, car.position.y + 0.7, car.position.z);
    reflect.cam.updateMatrixWorld(true);
    if (reflect.cam.coordinateSystem !== renderer.coordinateSystem) { reflect.cam.coordinateSystem = renderer.coordinateSystem; reflect.cam.updateCoordinateSystem(); }
  }
  // one direction per frame: the same refresh rate, without drawing the world six times in a single frame
  const f = reflect.face++, rt = reflect.rt, prevRt = renderer.getRenderTarget();
  const shown = car.visible, auto = renderer.shadowMap.autoUpdate, mips = rt.texture.generateMipmaps;
  seeCar(false); renderer.shadowMap.autoUpdate = false;
  rt.texture.generateMipmaps = f === 5 && mips;                     // the blurred levels are made once all six are in
  updateCrowd(reflect.cam.children[f], rt.height, 0);
  renderer.setRenderTarget(rt, f);
  renderer.render(scene, reflect.cam.children[f]);
  rt.texture.generateMipmaps = mips;
  renderer.setRenderTarget(prevRt);
  if (f === 5) { rt.texture.needsPMREMUpdate = true; if (rt !== reflect.big || reflect.warm === car || !perf.between) rt.done = true; else { const g = car; readyPaint().catch(() => {}).finally(() => { if (car === g) reflect.warm = g; reflect.next = 0; }); } }      // (then drawn once more, and shown)
  seeCar(shown); renderer.shadowMap.autoUpdate = auto;
}

/* Choosing a car. The last one asked for always wins: a slow download that is no longer wanted is put away when it arrives, and
   in the Garage the road stands empty until the chosen car is there, so the name and the car shown always belong together. */
let wantCar = -1, fetching = null, clicked = 0;
/* What stands in the Garage from the moment you click until the full car is ready: see preview.js. */
let previews = null;
const PHOTOS = new Map();
function startPreviews() {
  if (previews) return previews;
  previews = makePreviews({ stage: $("stage"), photos: PHOTOS, shadow: new THREE.MeshBasicMaterial({ map: softShadowTexture(), blending: THREE.MultiplyBlending, toneMapped: false, transparent: true, premultipliedAlpha: true, depthWrite: false }) });
  scene.add(previews.root); garage.photos = (async () => { for (const f of ["photos.json", "photos-mine.json"]) { if ([...OWN_CARS.keys()].every((k) => PHOTOS.has(k))) return; await fetch("models/preview/" + f).then((x) => x.json()).then((l) => { for (const [k, v] of Object.entries(l)) PHOTOS.set(k, v); }).catch(() => {}); } })();      // (the second one only on the computer that has all the cars)
  return previews;
}
/** Gets a newly built car ready for the graphics chip while something else is on the screen: its programs are made side by side in the
    background and its pictures go over a few at a time, so that showing it costs no pause. */
const lasting = new WeakSet();
async function readyCar(g, still) {
  useReflections(g);
  const shown = car?.visible, stood = standIn?.visible, rt = renderer.getRenderTarget();
  if (car) car.visible = false; if (standIn) standIn.visible = false;                       // the same number of lights as when it is on the road
  renderer.setRenderTarget(composer.renderTarget1);
  let made; try { made = renderer.compileAsync(g, camera, scene); } finally { renderer.setRenderTarget(rt); if (car) car.visible = shown; if (standIn) standIn.visible = stood; }
  await Promise.race([made.catch(() => {}), new Promise((go) => setTimeout(go, 12000))]);
  for (const p of renderer.info.programs) if (!lasting.has(p)) { lasting.add(p); p.usedTimes++; }      // kept for the next car, which mostly needs the same ones
  const pics = new Set(); g.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const v of Object.values(m)) if (v?.isTexture && v.image && !v.isRenderTargetTexture) pics.add(v); });
  // its shapes go over the same way, one part at a time
  const shapes = new Set(); g.traverse((o) => { if (o.isMesh) shapes.add(o.geometry); });
  const part = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false })), bench = new THREE.Scene(); part.frustumCulled = false; bench.add(part);
  readyCar.spot ||= new THREE.WebGLRenderTarget(1, 1);
  let t = performance.now(); for (const s of shapes) {
    if (!still()) return; const { start, count } = s.drawRange, now = renderer.getRenderTarget(); part.geometry = s; s.setDrawRange(0, 3); renderer.setRenderTarget(readyCar.spot);
    try { renderer.render(bench, camera); } finally { s.setDrawRange(start, count); renderer.setRenderTarget(now); }
    if (performance.now() - t > 12) { await breathe(); t = performance.now(); }
  }
  for (const p of pics) { if (!still()) return; await handOver(renderer, p); if (performance.now() - t > 12) { await breathe(); t = performance.now(); } }
}
function dropCar(g) { const seen = new Set(); for (const m of g.userData.mirrors || []) m.rt.dispose(); g.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((x) => seen.add(x)); } }); freeTemplate(g.userData.spec.model, seen); }
/* Building the full car takes the game a moment. That waits until you have settled on one: no click, key or movement over the list for a while. */
let lastMove = 0; for (const k of ["pointermove", "pointerdown", "keydown", "wheel"]) addEventListener(k, (e) => { if (k !== "pointermove" || e.target.closest?.(".m-panel")) lastMove = performance.now(); }, { passive: true, capture: true });
const browsing = () => { const t = performance.now(); return menu.showroom() && (t - clicked < 900 || (t - lastMove < 500 && t - clicked < 6000)); };
/** Fetches what every car looks like, nearest in the list first, during the drive: by the time the Garage is opened they are all there to be shown at once. */
function lookAhead() {
  if (garage.ahead) return; garage.ahead = true; startPreviews();
  const n = CARS.length, at = state.carIdx, order = CARS.map((c, i) => [Math.min((i - at + n) % n, (at - i + n) % n), c]).sort((x, y) => x[0] - y[0]).map(([, c]) => c.model);
  previews.quick(true, OWN_CARS.size > 2, order); if (perf.between) readyGarage();
  garage.photos.then(() => previews.ahead(order, carFirst));
}
const chosenCar = () => (wantCar >= 0 ? wantCar : state.carIdx);
function chooseCar(idx) {
  if (wantCar >= 0 && idx !== wantCar) ownStop?.(OWN_CARS.get(CARS[wantCar].model)?.id);
  wantCar = idx; clicked = performance.now();
  if (menu.showroom()) { const p = startPreviews(); p.paint(state.color || CARS[idx].color || null, state.finish, car?.userData.liveReflections || null); p.show(CARS[idx].model, !!CARS[idx].own); if (CARS[idx].own && !PHOTOS.has(CARS[idx].model)) garage.photos.then(() => { if (wantCar === idx && menu.showroom() && PHOTOS.has(CARS[idx].model)) p.show(CARS[idx].model, true); });      // chosen before the list of photographs was here
    garage.spin = p.photo ? 0 : 1; if (CARS[idx].own || p.photo) garage.yaw = 0.72; }
  menu.picked();
  let failed = "";
  return fetching ||= (async () => {
    while (wantCar >= 0) {
      const i = wantCar, model = CARS[i].model, still = () => wantCar === i;
      if (menu.showroom()) { const file = CAR_FILES[model] || craftedFile(model) || (OWN_CARS.has(model) ? null : `cars-real/${model}.glb`); if (file && !templates[model] && !window.RFR_FILES) fetch(MODEL_DIR + built(file)).then((x) => x.arrayBuffer()).catch(() => {}); while (still() && browsing()) await breathe(); if (!still()) continue; }      // not while you are still looking through the list
      try { if (!templates[model]) await loadCarModel(model); } catch (e) {
        if (!still()) continue;
        console.warn("Car not loaded:", CARS[i].name, e);
        if (wantCar === i) { wantCar = -1; flashWarn("Couldn't load " + CARS[i].name, 3000); failed = "Couldn't load " + CARS[i].name + ". Check the connection and choose it again."; previews?.hide(); }
        continue;
      }
      if (still() && i !== state.carIdx && renderer && car) {
        await breathe(); while (still() && browsing()) await breathe(); const g = still() ? await buildCalmly(CARS[i], still) : null; if (g) { await breathe(); await readyCar(g, still); }
        if (still()) { wantCar = -1; setCar(i, false, g); previews?.hide(true); } else if (g) dropCar(g); else freeTemplate(model);
        continue;
      }
      if (still()) { wantCar = -1; setCar(i); previews?.hide(true); } else if (i !== state.carIdx) freeTemplate(model);
    }
  })().finally(() => { fetching = null; menu.picked(); if (failed) $("menuHelp").textContent = failed; });
}
function freeTemplate(name, seen = new Set()) {
  if (!templates[name] || [...friends.values()].some((f) => f.model === name)) return;
  templates[name].traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((x) => seen.add(x)); } });
  for (const m of seen) { for (const v of Object.values(m)) if (v && v.isTexture) { v.dispose(); if (OWN_CARS.has(name) && v.image instanceof ImageBitmap) v.image.close(); } m.dispose(); }
  delete templates[name];
}
/** Shows or hides the car. While it is hidden a dark lamp stands in for its headlight: with one light fewer, every surface in the
    world would need a second program for the graphics chip. */
let standIn = null;
function seeCar(on) { car.visible = on; if (standIn) standIn.visible = !on; }
function setCar(idx, rebuild, built) {
  const model = CARS[idx].model;
  if (!templates[model]) {                 // fetch it first (a few MB), then come back
    if (!menu.isOpen()) flashWarn("Loading " + CARS[idx].name + "…", 4000);
    return chooseCar(idx);
  }
  if (idx !== state.carIdx && (state.damage > 0 || state.wrecked)) mend();      // another car: a whole one
  state.carIdx = idx;
  if (car) {
    scene.remove(car);
    for (const m of car.userData.mirrors || []) { m.rt.dispose(); m.mesh.geometry.dispose(); m.mesh.material.dispose(); }
    const old = car.userData.spec.model;
    if (old !== model) {                   // free the previous car's graphics memory
      const seen = new Set();
      // also the parts made for this car only: indicator lamps, the instrument display, the shadow under it
      car.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); [].concat(o.material).forEach((x) => seen.add(x)); } });
      freeTemplate(old, seen);
    }
  }
  car = built || buildPlayerCar(CARS[idx]);
  if (built) paintCar(car, state.color);                                     // the colour may have been changed meanwhile
  scene.add(car);
  if (standIn) { scene.remove(standIn, standIn.target); standIn.dispose(); }
  const lamp = car.userData.beam;
  standIn = new THREE.SpotLight("#000000", 0, lamp.distance, lamp.angle); standIn.map = lamp.map; standIn.visible = false;
  if (lamp.castShadow) { standIn.castShadow = true; standIn.shadow.mapSize.set(1, 1); standIn.shadow.autoUpdate = false; }
  scene.add(standIn, standIn.target);
  useReflections(car);
  reflect.next = 0;
  $("hudCar").textContent = CARS[idx].name;
  menu.picked();
  if (state.running) { placeCar(0); placeCamera(0, true); }
}

/* =====================================================================
   Engine sound (generated, no audio files)
   ===================================================================== */
const sound = { ctx: null, gain: null, osc: [], filter: null, muted: false };
function initSound() {
  if (sound.ctx) { if (sound.ctx.state === "suspended") sound.ctx.resume().catch(() => {}); return; }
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
    prepareBoom(ctx);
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
  const rev = box.rpm / LIMIT, cut = box.shiftLeft > 0;
  const freq = 30 + rev * 150;                            // the engine note follows the rev counter
  for (const o of sound.osc) o.frequency.setTargetAtTime(freq, t, cut ? 0.02 : 0.05);
  sound.filter.frequency.setTargetAtTime(350 + rev * 1900 + (state.throttle ? 500 : 0), t, 0.08);
  const vol = sound.muted || state.paused || state.photo || state.wrecked ? 0 : cut ? 0.02 : 0.03 + rev * 0.02 + (state.throttle ? 0.025 : 0);
  sound.gain.gain.setTargetAtTime(vol * carVol(), t, 0.1);
  const quiet = sound.muted || state.paused || state.photo, k = Math.min(1, sp / 70);
  const onRoad = Math.abs(across(state.x, state.z)) < ROAD_W / 2 + 0.8;
  sound.roar.gain.setTargetAtTime(quiet ? 0 : k * (onRoad ? 0.05 + 0.05 * feel : 0.14) * carVol() + (quiet || !way || !onRoad ? 0 : Math.min(1, sp / 12) * (0.09 * way.rough(state.z) + 0.1 * way.wet(state.z)) * carVol()) + (quiet || !way ? 0 : 0.11 * Math.max(0, 1 - Math.abs(way.ford(state.z)) / 170) ** 2 * carVol()), t, 0.15);       // gravel and grass are much louder
  sound.roarF.frequency.setTargetAtTime(onRoad ? 260 + k * 200 + (way ? 420 * way.rough(state.z) + 900 * way.wet(state.z) : 0) : 600, t, 0.2);
  sound.wind.gain.setTargetAtTime(quiet ? 0 : (k * k * 0.06 + wx.wind * wx.cover * 0.012) * carVol(), t, 0.2);
  if (sound.rain) sound.rain.gain.setTargetAtTime(quiet ? 0 : wx.rain * 0.05 * carVol(), t, 0.4);
  const skid = onRoad && sp > 3 && !state.air && (Math.abs(state.slide) > 0.16 || state.skid > 0.15 || state.wheelspin > 0.25 || (keys.has("Space") && sp > 6) || (state.braking && sp > 18));
  sound.squeal.gain.setTargetAtTime(quiet || !skid ? 0 : 0.05 * carVol(), t, 0.06);
  if (sound.horn) { let blow = keys.has("KeyG") ? 1 : 0; for (const f of friends.values()) if (f.horn && f.mesh) blow = Math.max(blow, Math.max(0, 1 - Math.hypot(f.x - state.x, f.z - state.z) / 180) ** 2); sound.horn.gain.setTargetAtTime(quiet ? 0 : 0.07 * blow, t, 0.02); }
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
const dial = createDial($("hudDial"), REDLINE), miniMap = createMap($("hudMap"), {
  state, traffic, get friends() { return friends; }, roadX, roadY, fine: () => !!way && !way.valley, P, ground, biomeMix, route: () => ROUTE.join(), snow: () => wx.settle || 0, river: (x, z) => !!way && way.inRiver(x, z), places: placesAhead, far: (m) => gapText(Math.max(0, Math.round(m / 10) * 10)) }, $("hudPlaces"));
/** What comes next along the road: landscapes, tunnels, sights and the finish, nearest first. */
function placesAhead() {
  const out = [], n = Math.floor((-state.z + BIOME_OFFSET) / BIOME_LEN), many = new Set(ROUTE).size > 1, add = (kind, name, z, x) => { const d = state.z - z; if (d > 0) out.push({ kind, name, z, x, d }); };
  for (let k = n; k <= n + 2; k++) {
    const start = BIOME_OFFSET - k * BIOME_LEN, land = ROUTE[mod(k, ROUTE.length)], s = land < TEN ? SCENIC[land] : [land, ...PLACES[land - TEN].see];
    if (many) add("land", BIOMES[land].name, start);
    if (s && !/Tunnel/.test(s[2])) add("view", s[2], start - s[1]);
    const i = Math.floor((-start + BIOME_LEN * 0.7) / CHUNK); for (let j = i - 1; j <= i + 1; j++) if (tunnelIn(j)) { add("tunnel", TUNNEL_NAMES[BIOMES[land].name] || "Tunnel", -(j + 0.5) * CHUNK + TUNNEL); break; }
  }
  if (way) for (const q of way.fords) add("water", "Water crossing", q + Math.floor((state.z - q) / way.around) * way.around);
  if (way) for (const b of way.spans) { const q = b.z + b.hb; add("view", b.name, q + Math.floor((state.z - q) / way.around) * way.around); }
  { const p = lakes.length ? lakeNear(lakes, state.z - 700, 800) : null; if (p) add("view", p.cinema ? TK_NAME : "Lake view parking", p.c); }
  for (const c of chunks.values()) for (const o of c.userData.wonders || []) if (o.type === "waterfall" || o.type === "fountain") add("water", o.type === "fountain" ? "Fountain" : "Waterfall", o.z, o.x);
  const r = race.now(); if (r) add("flag", "Finish", r.end); else if (trial) add("flag", "Finish", -trial.len);
  return out.sort((a, b) => a.d - b.d);
}
/** Everyone in the race, first to last, down the left side: how far ahead of you or behind you, and how far they have come. */
const raceRows = [];
function showBoard(list, len) {
  const box = $("hudRace"); box.hidden = !list; if (!list) return;
  while (raceRows.length < list.length) { const li = document.createElement("li"); li.innerHTML = "<i></i><b></b><span></span><small></small>"; box.append(li); raceRows.push([li, ...li.children]); }
  raceRows.forEach(([li, no, name, gap, gone], i) => {
    const o = list[i]; li.hidden = !o; if (!o) return; const put = (e, t) => { if (e.textContent !== t) e.textContent = t; }, m = Math.round(o.gap);
    put(no, place(i + 1)); put(name, o.name); put(gone, distText(o.gone, 2));
    put(gap, o.time !== undefined ? trialTime(o.time) : o.you ? distText(len - o.gone, 2) + " to go" : m === 0 ? "level" : gapText(Math.abs(m)) + (m > 0 ? " ahead" : " behind"));
    li.className = o.you ? "you" : o.time !== undefined ? "" : m > 0 ? "ahead" : "behind";
  });
}
const distText = (m, digits = 1) => (settings.units === "mph" ? (m / 1609.344).toFixed(digits) + " mi" : (m / 1000).toFixed(digits) + " km");
const fmtTime = (t) => Math.floor(t / 60) + ":" + String(Math.floor(t % 60)).padStart(2, "0");
let warnUntil = 0;
function flashWarn(text, ms) { $("hudWarn").textContent = text; warnUntil = performance.now() + ms; }

function updateHud(onRoad) {
  say("hudSpeed", speedIn(state.speed));
  say("hudUnit", unitLabel());
  dial(box.rpm);
  say("hudGear", state.speed < -0.3 ? "R" : state.speed < 0.5 && !state.throttle ? "N" : box.gear);
  say("hudMode", box.manual ? "MANUAL" : "AUTO");
  $("hudHead").classList.toggle("on", lamps.head);
  say("hudDist", distText(state.dist));
  say("hudNextIn", distText(BIOME_LEN - mod(-state.z + BIOME_OFFSET, BIOME_LEN)));
  if (settings.minimap && settings.instruments !== "off") miniMap(performance.now());
  say("hudTime", fmtTime(state.time));
  const bumping = performance.now() < warnUntil;
  if (!bumping) say("hudWarn", "OFF ROAD");
  { const el = $("hudWarn"), no = !!(!bumping && onRoad); if (el.hidden !== no) el.hidden = no; }
  if (state.wrecked) {
    say("hudWarn", inputMode === "touch" ? "WRECKED · TAP FIX" : inputMode === "pad" ? "WRECKED · D-PAD LEFT TO REPAIR" : "WRECKED · PRESS K TO REPAIR");
    { const el = $("hudWarn"), no = !!(false); if (el.hidden !== no) el.hidden = no; }
  }
  { const el = $("hudDamage"), no = !!(!(state.damage > 0) || state.wrecked); if (el.hidden !== no) el.hidden = no; }
  $("hud").classList.toggle("dmg-aside", !$("hudDamage").hidden && (race.on() || !!trial));      // the race or trial board stands on the left: the damage goes to the right
  if (state.damage > 0) damageList(); else damageShown = "";
  const b = biomeIndex(state.z);
  if (b !== state.biome) {
    state.biome = b;
    say("hudPlace", BIOMES[b].name);
    $("hudNextRow").hidden = new Set(ROUTE).size < 2;
    say("hudNext", BIOMES[ROUTE[mod(ROUTE.indexOf(b) + 1, ROUTE.length)]].name);
    const el = $("banner");
    el.innerHTML = `<small>${BIOMES[b].tag}</small>${BIOMES[b].name}`;
    el.hidden = true; void el.offsetWidth; el.hidden = false;   // restart the fade animation
  }
}

/* Settings: every one is read and changed here, whoever asks (the menu, a key or a button on the screen). */
if (settings.manual) box.manual = true;
if (settings.sound === false) sound.muted = true;
const LIVE = { effects: () => (state.running ? fxOn : settings.effects !== false), manual: () => box.manual, cam: () => state.cam, sound: () => !sound.muted, lowMem: () => LOW_MEM };
const getSetting = (key) => (LIVE[key] ? LIVE[key]() : settings[key]);
function setSetting(key, v) {
  if (key === "lowMem") { localStorage.setItem("rfr-lowmem", v ? "1" : "0"); location.reload(); return; }
  if (key === "fullDetail") { location.href = v ? "?full" : "./"; return; }
  if (key === "cam") { setCamera(v); if (state.running && state.paused) placeCamera(0, true); return; }
  settings[key] = v; saveSettings();
  if (key === "touchSteer") { letGo(); if (v === "tilt") startTilt(); }
  if (key === "effects") setLens(v);
  if (key === "manual") box.manual = v;
  if (key === "sound") { sound.muted = !v; updateSound(); }
  if (key === "fullscreen") { if (v) fullScreen.enter(); else fullScreen.exit(); }
  if (state.running) {
    if (key === "time") applyTime();
    if (key === "mode") applyMode();
    if (key === "traffic") startTraffic();
    if (key === "between") applyQuality();
    if (key === "quality" || key === "autoRes") { perf.scale = 1; perf.slow = perf.fast = perf.top = perf.raised = 0; applyQuality(); }
  }
  applyHud();
}
/** What is shown over the road, and how the touch controls sit, as chosen in Settings. */
function applyHud() {
  const b = document.body.classList, root = document.documentElement;
  b.toggle("hud-simple", settings.instruments === "simple"); b.toggle("hud-none", settings.instruments === "off");
  b.toggle("no-map", !settings.minimap || settings.instruments === "simple");
  root.classList.toggle("pedals-left", settings.wheelSide === "left");
  root.dataset.steer = settings.touchSteer; root.dataset.travel = settings.touchTravel;
  root.style.setProperty("--tp", { small: 0.82, large: 1.18 }[settings.touchSize] || 1);
  root.style.setProperty("--see", settings.touchSee);
  $("hudFps").hidden = !settings.showFps;
  $("hudSound").setAttribute("aria-pressed", String(!sound.muted));
}

/* Where you are: starting a new drive anywhere on the route, one place you can save, and the last drive, kept so it can go on. */
const stored = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
let resumeDrive = null, trial = null, trialNext = 0;
settings.mode = "free";                                  // the drive begins at once, always as a free ride; Journey is a choice in the menu
const driveBefore = stored("rfr-drive");                 // kept from the last visit, as this one soon saves over it
const landStart = (i) => (i ? -(i * BIOME_LEN - BIOME_OFFSET + 220) : 0);               // just past the border, where the new landscape is fully itself
function goTo(z) {
  if (PACKED && state.running) loadLand(z).catch(() => {});                         // its own scenery first
  resetToRoad(z); state.biome = -1; look.yaw = look.pitch = 0;
  updateChunks(); startTraffic();
  placeCar(0); placeCamera(0, true);
}
function keepDrive() { if (state.running && !trial && !race.on() && state.dist > 50) localStorage.setItem("rfr-drive", JSON.stringify({ z: state.z, route: settings.route, car: CARS[state.carIdx].model, dist: state.dist, time: state.time })); }
addEventListener("pagehide", keepDrive);
/** Starts the drive that was asked for: loads the world first if it is not here yet. */
function play() { menu.close(); playBtn.click(); }
/* Places worth starting at: the landscape, how far into it (m), and what is there. */
const SCENIC = [[0, 860, "Tunnel in the pines"], [1, 520, "Along the lake shore"], [2, 560, "Village street"], [3, 520, "Road above the sea"], [4, 480, "Canyon walls"], [5, 480, "Snow under the peaks"], [6, 480, "Falling leaves"], [7, 520, "Heather hills"], [8, 480, "Golden plain"], [9, 480, "Water on both sides"],
  /* after the ten, one of each landscape: the places to park by a lake */ [1, 540, "Lake view parking"], [TEN + 4, 420, "Lake view parking"], [TEN + 12, 2070, "Lake view parking"]];
/** Runs then() once the two maps' models are here (at once for every other route). */
function whenHere(route, then) {
  if (!MAPS[route] || lands.ready) return then();
  $("menuHelp").textContent = "Loading the map…"; fetchLands().then(then, () => { $("menuHelp").textContent = "The map couldn't be loaded. Check your connection and try again."; });
}
/** A new drive on one of the two maps, at landscape i of it. */
function startMap(i, into = PLACES[i - TEN].see[0] - 170) {
  if (party.net.status === "on" && state.running) return party.net.role === "host" ? togetherTo(i, BIOME_OFFSET - into - (i === TEN + 12 ? 0 : (i - TEN) * BIOME_LEN)) : hostPicks();
  const name = i === TEN + 12 ? "valley" : "india";
  whenHere(name, () => {
    if (settings.mode === "journey") { settings.mode = "free"; if (state.running) applyMode(); }
    stopTrial(); race.stop(); settings.route = name; saveSettings();
    const at = BIOME_OFFSET - into - (name === "india" ? (i - TEN) * BIOME_LEN : 0);
    if (!state.running) { resumeDrive = { z: at }; if (world_built) setRoute(name); else takeRoute(name); return play(); }
    layRoad(name, at, () => { state.dist = 0; state.time = 0; state.biome = -1; goTo(at); setPaused(false); });
  });
}
const hostPicks = () => { $("menuHelp").textContent = "In a private drive the host chooses the map."; };
/** A new drive in landscape i; `into` is how far into it, or nothing for its beginning. */
function startAt(i, into) {
  if (i >= TEN) return startMap(i, into);
  if (party.net.status === "on" && state.running) return party.net.role === "host" ? togetherTo(i, into ? BIOME_OFFSET - into - i * BIOME_LEN : undefined) : hostPicks();
  if (MAPS[settings.route]) { settings.route = "all"; saveSettings(); if (!state.running) takeRoute("all"); }
  const one = settings.route !== "all"; stopTrial(); race.stop();
  if (one) { settings.route = String(i); saveSettings(); }
  const at = into ? BIOME_OFFSET - into - (one ? 0 : i * BIOME_LEN) : one ? 0 : landStart(i);
  if (!state.running) { resumeDrive = { z: at }; return play(); }
  layRoad(settings.route, at, () => { state.dist = 0; state.time = 0; goTo(at); setPaused(false); });
}
/* Straight to a lake with its wooden drive. [landscape, how far into it, what is there, the hour] */
const VIEWS = [[1, 540, "Morning sun", "golden"], [1, 540, "Moon at night", "night"], [1, 540, "Lake view"], [TEN + 4, 420, "Lake view"], [TEN + 12, 2070, "Lake view"]];
let viewWanted = null, clearTill = 0;
function startView(k) { const [land, into, , hour] = VIEWS[k]; if (party.net.status !== "on") viewWanted = { hour, map: land < TEN ? 0 : land === TEN + 12 ? 2 : 1 }; startAt(land, into); }
function arriveAtView() {
  const { hour } = viewWanted; viewWanted = null;
  if (hour) { clearTill = performance.now() + 240000; wx.monsoon = null; Object.assign(wx, WEATHERS[(wx.kind = "clear")]); wx.settle = 0; if (settings.time === "auto") { const n = hour === "night" ? HOURS.findIndex((h) => h[0] === "night") : HOURS.length - 2; hours.at = HOURS.slice(0, n).reduce((a, h) => a + h[1], 0) + 2; readHours(); } else settings.time = hour; applyTime(); }
  const p = lakes.length && lakeNear(lakes, state.z, 1600); if (!p) return; const c = p.c; goTo(c + 2); p.c = c;
  const D = pierOf(p, roadSpot), [x, z] = roadSpot(c, p.side * 21); Object.assign(state, { x, z, yaw: Math.atan2(-D.ux, -D.uz), speed: 0, y: lakeTop(p, x, z) }); placeCar(0); placeCamera(0, true); flashWarn("Drive on to the wooden platform", 4500);
}
/** The drive that was under way when the game was last closed. */
function lastDrive() { const d = driveBefore; return d && { text: distText(d.dist), go() { whenHere(d.route, () => {
  stopTrial(); race.stop();
  if (settings.route !== (d.route ?? "all")) { settings.route = d.route ?? "all"; saveSettings(); }
  const i = CARS.findIndex((c) => c.model === d.car); if (i >= 0 && i !== chosenCar() && !(settings.mode === "journey" && journey?.isCarLocked(d.car))) chooseCar(i);
  layRoad(settings.route, d.z, () => { state.dist = d.dist; state.time = d.time || 0; goTo(d.z); setPaused(false); });
}); } }; }

/* Time trial: a standing start on an empty road, against your own best over the same distance. */
let world_built = false;
const trialTime = (t) => Math.floor(t / 60) + ":" + (t % 60).toFixed(1).padStart(4, "0");
const trialBests = () => stored("rfr-trials-2") || {};
const gapText = (m) => (m >= 1000 ? distText(m) : settings.units === "mph" ? Math.round(m * 1.0936) + " yd" : Math.round(m) + " m");
function startTrial(len) {
  if (!state.running) { trialNext = len; return play(); }
  if (settings.route !== "all") { settings.route = "all"; saveSettings(); }
  layRoad("all", 0, () => trialFrom(len), settings.trialRival !== "off" ? race.needs(5) : 0);
}
function trialFrom(len) {
  startTraffic(); race.stop(); mend();
  trial = { len, go: 0, splits: [], best: trialBests()[len] };
  repairAll(); state.dist = 0; state.time = 0; goTo(0); trial.go = 3.4; trial.shown = 0;
  trial.rival = settings.trialRival !== "off" ? race.duel(settings.trialRival, 0) : null;
  $("trialRival").hidden = !trial.rival; $("trialRival").textContent = trial.rival ? `${trial.rival.name} · ${carName(trial.rival.car.model)}` : "";
  $("trialName").textContent = `Time trial · ${len / 1000} km`;
  $("hudTrial").hidden = false;
  race.setGates(-6, -len);
  setPaused(false);
}
function stopTrial() {
  if (!trial) return;
  const r = trial.rival?.car, was = r && { z: r.z, row: r.rival.row, speed: r.speed }, done = trial.done;
  trial = null; race.endDuel(); race.clearGates(); $("hudTrial").hidden = $("trialRival").hidden = true;
  if (state.running) startTraffic();
  if (r && done && state.running && trafficShare() > 0) Object.assign(r, was, { idle: false, lane: 1, cruise: 24 }), r.mesh.visible = true;      // the rival drives on with the rest
}
function updateTrial(dt) {
  if (!trial) return;
  const t = state.time - trial.go, gap = $("trialGap"), r = trial.rival;
  if (r) {
    race.moveDuel(dt, t >= 0);
    if (r.time === undefined && r.car.z <= -trial.len) r.time = t;
    if (t >= 0) { const d = state.z - r.car.z, line = $("trialRival"); line.textContent = r.time !== undefined ? `${r.name} finished: ${trialTime(r.time)}` : `${r.name} ${Math.abs(d) < 1 ? "level with you" : gapText(Math.abs(d)) + (d > 0 ? " ahead" : " behind")}`; line.className = d > 0 ? "behind" : "ahead"; }
  }
  if (t < 0) {                                                       // held at the line until the count is over
    state.speed = 0; state.z = 0; state.dist = 0;
    $("trialTime").textContent = String(Math.min(3, Math.ceil(-t))); gap.textContent = "Get ready"; gap.className = "";
    return;
  }
  const k = Math.floor(-state.z / 100);
  while (trial.splits.length <= k) trial.splits.push(t);
  $("trialTime").textContent = trialTime(t);
  const was = trial.best?.splits[k];
  if (was !== undefined && k > 0) { const d = trial.splits[k] - was; gap.textContent = (d < 0 ? "−" : "+") + Math.abs(d).toFixed(1); gap.className = d < 0 ? "ahead" : "behind"; }
  else gap.textContent = distText(Math.max(0, trial.len + state.z)) + " to go";
  if (-state.z >= trial.len) {
    const first = !trial.best, won = first || t < trial.best.time, len = trial.len;
    if (won) localStorage.setItem("rfr-trials-2", JSON.stringify({ ...trialBests(), [len]: { time: t, car: CARS[state.carIdx].name, splits: trial.splits.map((x) => Math.round(x * 100) / 100) } }));
    const duel = !r ? "" : r.time !== undefined ? `${r.name} won by ${(t - r.time).toFixed(1)} s · ` : `You beat ${r.name} by ${gapText(r.car.z - state.z)} · `;
    trial.done = true; stopTrial(); party.send({ t: "best", len, time: t });
    const el = $("banner"); el.innerHTML = `<small>${duel}${won ? "New personal best" : `Best ${trialTime(trialBests()[len].time)}`}</small>${trialTime(t)}`;
    el.hidden = true; void el.offsetWidth; el.hidden = false;
  }
}

/* Road race: rivals from the garage of road cars, or the friends in your private drive. */
const placeMe = () => `<small>${place(race.order().findIndex((o) => o.you) + 1)} of ${race.order().length}</small>`;
const race = createRace({
  THREE, state, traffic, roadX, roadY, roadYaw, fordSpeed, wide, across, along: (z) => (way ? way.along(z) : -z), past: pastBy, beside: besideZ, spot: roadSpot, rail: RAIL, inTunnel: (z) => !!tunnelAt(z, 4), time: trialTime, dist: distText, get scene() { return scene; },
  friends: () => [...friends.values()], me: () => party.net.id, lane: (row) => LANE + (row - 1) * LANE_W, grip: () => wx.grip,
  top: (t) => CARS.find((c) => c.model === t.model)?.max || 80, pull: (t) => paceOf(CARS.find((c) => c.model === t.model) || { max: 80, acc: 18 }).rate, carName: (t) => (t ? carName(t.model) : CARS[state.carIdx].name),
  show(small, big, line) { $("trialName").textContent = small; $("trialTime").textContent = big; $("trialGap").textContent = line; $("trialGap").className = ""; $("hudTrial").hidden = false; },
  hide() { $("hudTrial").hidden = true; }, board: showBoard,
  finished(t) {
    const r = race.now(), won = race.order().findIndex((o) => o.you) + 1, key = r.len + "-" + r.level, all = stored("rfr-races-2") || {}, was = all[key];
    if (r.friends) party.send({ t: "fin", time: t });
    else if (!was || won < was.place || (won === was.place && t < was.time)) localStorage.setItem("rfr-races-2", JSON.stringify({ ...all, [key]: { place: won, of: race.order().length, time: t, car: CARS[state.carIdx].name } }));
    showBanner(placeMe() + trialTime(t));
    setTimeout(() => { if (race.now() === r && state.running && !menu.isOpen()) { setPaused(true); menu.open("results"); } }, 2600);
  },
});
function showBanner(html) { const el = $("banner"); el.innerHTML = html; el.hidden = true; void el.offsetWidth; el.hidden = false; }
/** The place m metres farther on along the road. */
function pastBy(z, m) { if (!way) return z - m; const want = way.along(z) + m; let a = z, b = z - m; for (let k = 0; k < 40; k++) { const c = (a + b) / 2; if (way.along(c) < want) a = c; else b = c; } return b; }
/** Which roads landscape i is on, and where on them its drive begins: 0 to 9, the twelve places of India, the valley. */
const placeOf = (i) => (i < TEN ? { route: "all", z: landStart(i) } : { route: i === TEN + 12 ? "valley" : "india", z: BIOME_OFFSET - (PLACES[i - TEN].see[0] - 170) - (i === TEN + 12 ? 0 : (i - TEN) * BIOME_LEN) });
const everyPlace = () => BIOMES.map((b, i) => [i, b.name]);
/** Onto other roads, then on with then(). */
function ontoRoute(v, then, z = 0) { whenHere(v, () => { if (MAPS[v] && settings.mode === "journey") { settings.mode = "free"; if (state.running) applyMode(); } if (settings.route === v) return then?.(); settings.route = v; saveSettings(); if (state.running) layRoad(v, z, () => { goTo(z); then?.(); }); else { takeRoute(v); then?.(); } }); }
let raceNext = null;
function startRace(o) {
  if (!state.running) { raceNext = o; return play(); }
  const { route, z: from } = placeOf(o.land); if (settings.route !== route || MAPS[route] && !lands.ready) { stopTrial(); race.stop(); party.route = route; return ontoRoute(route, () => startRace(o), from); }
  layRoad(route, from, () => raceFrom(o, from), o.friends ? 0 : race.needs(o.rivals ?? settings.raceRivals));
}
function raceFrom(o, from) {
  stopTrial(); race.stop(); repairAll(); mend();
  for (const f of friends.values()) f.time = undefined;
  state.dist = 0; state.time = 0; goTo(from);
  race.start({ level: settings.raceLevel, rivals: settings.raceRivals, ...o, from }); if (o.friends) { party.set = true; party.send({ t: "set" }); party.waitTill = performance.now() + 25000; tryBegin(); }
  for (const t of traffic) if (!t.rival) rest(t);
  setPaused(false);
}

/* Private drive: friends on the same road, each driving on their own device. Every car is drawn a moment late, between the last two
   places heard from it, so it moves smoothly. */
const friends = new Map();
const heard = {
  change: () => { menu.refresh(); showVoice(); },
  joined(id, me) {
    if (me) { openCinema(true); if (id) party.sky = { time: settings.time, weather: "clear" }; sayHi(); party.near = !!id; if (state.running) enterParty(); menu.refresh(); return; }
    party.sendTo(id, hello()); party.sendTo(id, { ...skyNow(), at: hours.at });
  },
  message(id, m) {
    let f = friends.get(id);
    if (m.t === "sig") return voice.signal(id, m); if (m.t === "fsig" || m.t === "film" || m.t === "ask") return film.heard(id, m);
    if (m.t === "snake") { serpent?.follow(m.k, (party.now() - m.at) / 1000); return; } if (m.t === "set") { f && (f.set = true); return tryBegin(); } if (m.t === "begin") { race.begin(performance.now() + m.at - party.now()); return; }
    if (m.t === "hi") {
      const fresh = !f; if (!f) friends.set(id, f = { id, z: 0, x: 0, speed: 0, seen: [] });
      Object.assign(f, { name: m.name, color: m.color, finish: isFinish(m.finish) ? m.finish : "", mic: m.mic, ready: m.ready });
      const spec = CARS.find((c) => c.model === m.car); f.want = spec || null; f.carName = spec?.name || m.carName || "Another car";
      if (fresh) { flashWarn(f.name + " joined", 2500); if (party.net.role === "guest") sayHi(); voice.meet(id); }
      if (state.running) dressFriend(f); menu.refresh(); showVoice(); return;
    }
    if (m.t === "sky") { if (m.time === "auto" && m.at >= 0) { const at = m.at % hours.all, off = Math.abs(at - hours.at); if (off > 1.5 && hours.all - off > 1.5) { hours.at = at; readHours(); } } party.sky = { time: m.time === "auto" || TIMES[m.time] ? m.time : "golden", weather: Object.hasOwn(WEATHERS, m.weather) || Object.hasOwn(MONSOONS, m.weather) ? m.weather : "clear" }; if (party.route !== m.route) { party.route = m.route; if (state.running && !race.on()) followHost(); else if (MAPS[m.route]) fetchLands().catch(() => {}); } if (state.running) applyTime(); return; }
    if (m.t === "map") { party.route = m.route; if (!state.running) return; race.stop(); ontoRoute(m.route, () => { party.near = false; const at = m.z + 14 * seat(); layRoad(m.route, at, () => { goTo(at); if (m.park) parkAtTalkies(); setPaused(false); flashWarn(m.park ? "Welcome to " + TK_NAME : "The host chose " + BIOMES[biomeIndex(m.z)].name, 3000); }); }, m.z + 14); return; }
    if (m.t === "race") { if (state.running && m.grid.includes(party.net.id)) { for (const o of friends.values()) o.set = false; startRace({ len: m.len, land: m.land, friends: m.grid }); } return; }      // someone still loading joins the next one
    if (!f) return;
    if (m.t === "at") { sawFriend(f, m.p); if (party.near && id === 0 && state.running && settings.route === (party.route || "all")) { party.near = false; goTo(m.p[2] + 14 * seat()); } }
    if (m.t === "fin") { f.time = m.time; if (menu.screen() === "results") menu.refresh(); else flashWarn(f.name + " finished: " + trialTime(m.time), 2500); }
    if (m.t === "best") flashWarn(`${f.name}: ${m.len / 1000} km in ${trialTime(m.time)}`, 4000);
  },
  left(id) { voice.left(id); film.left(id); setTimeout(tryBegin, 0); const f = friends.get(id); if (!f) return; dropFriend(f); flashWarn(f.name + " left", 2500); menu.refresh(); showVoice(); },
  closed(why) { endParty(); flashWarn(why, 4000); },
};
const party = Object.assign(createNet(heard), { sky: null, near: false, route: null });
/** A guest goes where the host is: onto the same map, and beside them. */
function followHost() { if (party.net.role !== "guest" || !party.route) return; ontoRoute(party.route, () => { party.near = true; }); }
/** A race of all the friends who are on the road. */
function raceAll(len, land) { const grid = [0, ...[...friends.values()].filter((f) => f.ready).map((f) => f.id)].sort((a, b) => a - b); for (const f of friends.values()) f.set = false; party.send({ t: "race", len, land, grid }); startRace({ len, land, friends: grid }); }
/** Which place in the row of friends is this device's: 0 for the host. */
const seat = () => [party.net.id, ...friends.keys()].sort((a, b) => a - b).indexOf(party.net.id);
/** The host gives the start once everyone stands on the grid (or after 25 s): on every device the lights go out at the same moment. */
function tryBegin() {
  const r = race.now(); if (party.net.role !== "host" || !r?.friends || r.since !== Infinity) return;
  if (performance.now() < party.waitTill && r.friends.some((id) => id !== 0 && friends.has(id) && !friends.get(id).set)) { clearTimeout(party.wait); party.wait = setTimeout(tryBegin, 500); return; }
  const at = Math.round(party.now() + 4200); party.send({ t: "begin", at }); race.begin(performance.now() + 4200);
}
/* ---------- Movie Talkies (talkies.js, film.js) ---------- */
const film = createFilm({ send: (m) => party.send(m), sendTo: (id, m) => party.sendTo(id, m), me: () => party.net.id, friends: () => [...friends.values()].filter((f) => f.ready).map((f) => f.id), change: () => tkPanel?.draw(), say: (t) => { if (state.running) flashWarn(t, 2600); } });
let talkies = null, tkPanel = null, tkView = 0, tkNear = 0, tkDim = "";
/** In a private drive the cinema stands there; before and after, the land is as it was. */
function openCinema(yes) {
  if (cinemaOpen === yes) return; cinemaOpen = yes; if (!yes) { tkView = 0; tkPanel?.show(false); if (talkies) talkies.group.visible = false; if (state.cam === "cinema") setCamera("chase"); }
  if (!way || way.valley) return; const was = way.talkies, z = state.z; findLakes(); const p = way.talkies || was;
  if (state.running && p && Math.abs(z - (p.z + Math.round((z - p.z) / p.around) * p.around)) < 2600) { tookRoute = null; layRoad(settings.route, z, () => { goTo(z); }); } else { const v = tookRoute; if (v) takeRoute(v); }
}
const talkiesHere = (reach) => { const p = cinemaOpen && lakes.find((o) => o.cinema); return p ? lakeNear([p], besideZ(state.x, state.z), reach) : null; };
/** Everyone parks side by side, facing the screen. */
function parkAtTalkies() {
  const p = talkiesHere(400); if (!p) return; const s = [-5, 5, -15, 15][seat() % 4], z = p.c - s / wide(p.c), [x, zz] = roadSpot(z, p.side * 23), [fx, fz] = roadSpot(z, p.side * 40);
  Object.assign(state, { x, z: zz, yaw: Math.atan2(x - fx, zz - fz), speed: 0, slide: 0, y: lakeTop(p, x, zz) }); placeCar(0); placeCamera(0, true);
}
/** Host: all go there together. Guest: this device goes there, if it is on that map already. */
function toTalkies() {
  if (party.net.status !== "on") return; const go = () => { const p = lakes.find((o) => o.cinema); if (!p) return flashWarn("No room for the cinema on this road", 2500); const z = p.z + 30; if (party.net.role === "host") party.send({ t: "map", route: "india", z, park: true }); layRoad("india", z, () => { state.dist = 0; state.time = 0; goTo(z); parkAtTalkies(); setPaused(false); flashWarn("Welcome to " + TK_NAME, 2600); }); };
  if (party.net.role !== "host" && settings.route !== "india") return flashWarn("The host chooses the map: ask them to take you there", 3000);
  $("menuHelp").textContent = "Loading the map…"; stopTrial(); race.stop(); party.route = "india"; ontoRoute("india", go, BIOME_OFFSET - PLACES.findIndex((_, i) => BIOMES[TEN + i].name === "Goa & Konkan") * BIOME_LEN - 1350);
}
/** The view from behind the cars: the whole screen, and the cars before it. Or the screen alone. */
function talkiesCamera(p) {
  const [x, z] = roadSpot(p.c, p.side * 7.5), [sx, sz] = roadSpot(p.c, p.side * TK_FAR), y0 = topAt(p, p.c, 50, roadY), only = tkView === 2, t = performance.now() / 1000, X = x + Math.cos(t * 0.11) * (only ? 0 : 0.5), aspect = camera.aspect;
  camera.position.set(X, y0 + (only ? TK_FOOT + TK_HIGH / 2 - 2 : 5.6), z); const far = Math.hypot(sx - X, sz - z), tall = only ? TK_HIGH * 1.03 : 39, broad = only ? 33 : 43, open = Math.max(tall / 2, broad / 2 / aspect) / far;
  camera.fov = Math.min(80, Math.atan(open) * 360 / Math.PI); camera.updateProjectionMatrix(); camera.lookAt(sx, y0 + (only ? TK_FOOT + TK_HIGH / 2 : 8), sz); cine.until = 0;
}
function talkiesNow(dt) {
  const p = talkiesHere(900); if (!p) { if (talkies) talkies.group.visible = false; tkNear = 0; tkPanel?.show(false); return; }
  if (!talkies) { talkies = makeTalkies(film); scene.add(talkies.group); talkies.group.traverse((o) => { o.frustumCulled = o.isInstancedMesh ? false : o.frustumCulled; }); }
  const [x, z] = roadSpot(p.c, p.side * TK_FAR), [rx, rz] = roadSpot(p.c, 0), g = talkies.group; g.visible = !inspect.on; g.position.set(x, topAt(p, p.c, 50, roadY), z); g.rotation.y = Math.atan2(rx - x, rz - z); talkies.tick(dt, TIMES[hourNow()]?.lights ? 1 : 0, renderer.toneMappingExposure);
  const d = Math.hypot(state.x - x, state.z - z), in_ = !!lakeGround(state.x, state.z, 1); tkNear = Math.max(0, Math.min(1, 1 - (d - 62) / 110)); tkPanel ||= talkiesPanel($("talkies"), { film, who: (id) => friends.get(id)?.name || "a friend", view: () => (state.cam === "cinema" ? Math.max(1, tkView) : 0), look() { const v = state.cam === "cinema" ? Math.max(1, tkView) : 0; tkView = (v + 1) % 3; if (tkView === 0) setCamera("chase"); else if (state.cam !== "cinema") setCamera("cinema"); }, vol(v) { if (v !== undefined) { settings.filmVol = v; saveSettings(); filmLoud(); } return settings.filmVol ?? 0.9; } });
  tkPanel.show(in_ && !inspect.on); if (!in_ && tkView) tkView = 0;
  if (in_ && film.on && Math.abs(state.speed) < 0.5 && !tkDim) { tkDim = lamps.on ? "lit" : "dark"; if (lamps.on) { lamps.on = false; flashWarn("Headlights off for the film", 2000); } } else if (!in_ && tkDim) { if (tkDim === "lit" && !state.wrecked) lamps.on = true; tkDim = ""; }      // as at every open-air cinema
}
/** How loud the film is: full in the car park, softer with every metre away from it, and it makes room for a voice. */
function filmLoud() { film.loud(sound.muted || !film.on ? 0 : (settings.filmVol ?? 0.9) * tkNear * tkNear * (voice.talking ? 0.45 : 1)); }
setInterval(() => { if (film.on || film.el.volume > 0) filmLoud(); }, 200);
/** The host takes everyone to a map, for a free ride. */
function togetherTo(i, at) {
  const p = placeOf(i), z = at ?? p.z; $("menuHelp").textContent = "Loading the map…";
  ontoRoute(p.route, () => { stopTrial(); race.stop(); party.route = p.route; party.send({ t: "map", route: p.route, z }); layRoad(p.route, z, () => { state.dist = 0; state.time = 0; goTo(z); setPaused(false); }); }, z);
}
/** The part of joining that needs the road: at once, or as soon as it is built. */
function enterParty() { if (party.net.role === "host") party.route = settings.route; else followHost(); stopTrial(); race.stop(); startTraffic(); applyTime(); for (const f of friends.values()) dressFriend(f); sayHi(); }
const myName = () => cleanName(settings.driver) || "Driver" + (party.net.id ? " " + (party.net.id + 1) : "");
const hello = () => { const c = CARS[state.carIdx] || CARS[0]; return { t: "hi", name: myName(), mic: voice.mic, ready: state.running, car: c.model, carName: c.name, color: state.color, finish: state.finish }; };
const sayHi = () => party.send(hello());
const skyNow = () => ({ t: "sky", time: settings.time, weather: wx.monsoon || wx.kind, route: settings.route });
function endParty() { voice.stop(); film.stop(); openCinema(false); const r = race.now(); if (r?.friends) race.stop(); for (const f of friends.values()) dropFriend(f); party.sky = null; party.near = false; party.route = null; if (state.running) { wx.kind = weatherWanted(); applyTime(); startTraffic(); } showVoice(); }
function dropFriend(f) {
  friends.delete(f.id); if (f.mesh) scene.remove(f.mesh); f.tag?.material.map.dispose(); f.tag?.material.dispose();
  if (f.model && f.model !== CARS[state.carIdx].model && f.model !== CARS[wantCar]?.model) freeTemplate(f.model);
}
let dressing = Promise.resolve();
/** Puts a friend in their own car. A car this copy of the game doesn't have (your own models stay on your device) is shown as another one. */
function dressFriend(f) {
  dressing = dressing.then(async () => {
    if (!friends.has(f.id) || !scene) return;
    const spec = f.want, look = [spec?.model, f.color, f.finish, f.name].join(); if (f.look === look) return;
    f.look = look;
    let g = null;
    if (spec) try { if (!templates[spec.model]) await loadCarModel(spec.model); if (friends.has(f.id)) g = buildFriendCar(spec); } catch (e) { console.warn("Friend's car not loaded:", spec.name, e); }
    if (!friends.has(f.id)) return;
    const was = f.model; if (f.mesh) scene.remove(f.mesh);
    f.model = g ? spec.model : null; if (!g) { await trafficModel?.(TRAFFIC_MODELS[1]); g = buildTrafficCar(1); }
    f.mesh = g; if (g.userData.paint !== undefined) paintCar(g, f.color, f.finish);
    g.visible = false; scene.add(g);
    if (was && was !== f.model && was !== CARS[state.carIdx].model) freeTemplate(was);
    f.tag?.material.map.dispose(); f.tag = nameTag(f.name); f.tag.position.y = g.userData.height + 0.75; g.add(f.tag);
  }).catch((e) => console.warn("Friend's car:", e));
}
function buildFriendCar(spec) {
  const g = new THREE.Group(), model = modelInstance(templates[spec.model]), size = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3());
  if (!spec.own) { fitBadges(model, spec.name); roadLamps(model); }
  g.add(model, blobShadow(size.z, size.x)); const throwRoom = carGlow(g, size, roadPlaces(g, model, size)), { paint, brakeMats } = ownPaintwork(model, spec);
  g.userData = { throwRoom, spec, paint, brakeMats, body: g, length: size.z, width: size.x, height: size.y, wheels: model.userData.wheels, wheelR: model.userData.wheelR };
  return g;
}
function nameTag(name) {
  const c = document.createElement("canvas"); c.width = 512; c.height = 96; const x = c.getContext("2d");
  x.font = '600 52px Bahnschrift, "DIN Alternate", sans-serif'; const wide = Math.min(500, x.measureText(name).width + 56);
  x.fillStyle = "rgba(10,16,34,.72)"; x.fillRect(256 - wide / 2, 6, wide, 80); x.fillStyle = "#f6a62a"; x.fillRect(256 - wide / 2, 6, 8, 80);
  x.fillStyle = "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText(name, 260, 49, 440);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false })); s.renderOrder = 5; s.userData.lamp = true; return s;
}
const turn = (a, b, k) => a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) * k;
/* Where a friend's car is: each place comes with the moment it was true on the friend's own clock. It is shown a little later than that (f.wait, as much as the
   line needs just now), so that there is a place before and one after it, and the car runs along a smooth curve through them, however unevenly they arrive. */
function sawFriend(f, p) {
  const now = performance.now(), S = f.seen; let t = p.length > 9 ? p[9] : now; if (p.length > 9 && S.length) { const last = S.at(-1).t; t += Math.round((last - t) / 1e6) * 1e6; if (t <= last) { if (last - t < 3000) return; S.length = 0; f.off = undefined; } }      // (the clock is sent modulo 1000 s; one that comes too late is out of date)
  const off = now - t; if (f.off === undefined || Math.abs(off - f.off) > 4000) { f.off = off; f.jit = 0; f.wait = 140; f.play = undefined; }
  f.off = off < f.off ? off : f.off + (off - f.off) * 0.004; f.jit = Math.max(off - f.off, f.jit * 0.985); const gap = S.length ? Math.min(400, t - S.at(-1).t) : 60; f.gap = Math.max(gap, (f.gap || 60) * 0.97); f.wait += (Math.min(420, Math.max(70, f.gap * 1.15 + f.jit + 12)) - f.wait) * 0.08;
  S.push({ t, p }); if (S.length > 40) S.shift();
}
const bow = (a, b, c, d, i, u) => { const h = c.t - b.t, m1 = a === b ? (c.p[i] - b.p[i]) : (c.p[i] - a.p[i]) / (c.t - a.t) * h, m2 = d === c ? (c.p[i] - b.p[i]) : (d.p[i] - b.p[i]) / (d.t - b.t) * h, u2 = u * u, u3 = u2 * u; return (2 * u3 - 3 * u2 + 1) * b.p[i] + (u3 - 2 * u2 + u) * m1 + (3 * u2 - 2 * u3) * c.p[i] + (u3 - u2) * m2; };
function updateFriends() {
  const now = performance.now(), dt = Math.min(1, Math.max(0, (now - (updateFriends.at || now)) / 1000)); updateFriends.at = now;      // the time that has really gone by, however long the last picture took
  for (const f of friends.values()) {
    if (!f.mesh || !f.seen.length) continue;
    const S = f.seen, want = now - f.off - f.wait; if (f.play === undefined || Math.abs(want - f.play) > 600) f.play = want; else { f.play += dt * 1000; f.play += Math.max(-dt * 120, Math.min(dt * 120, want - f.play)); }      // it runs at most an eighth faster or slower than real time, never by jumps
    const T = f.play; while (S.length > 3 && S[2].t <= T) S.shift(); let k = 0; while (k < S.length - 2 && S[k + 1].t <= T) k++;
    const b = S[k], c = S[k + 1] || b, a = S[k - 1] || b, d = S[k + 2] || c, h = c.t - b.t, far = Math.hypot(c.p[0] - b.p[0], c.p[2] - b.p[2]), cut = far > 25 + Math.abs(c.p[5]) * h / 1000 * 2.5; let u = h > 0 ? Math.max(0, (T - b.t) / h) : 0; const late = u > 1 ? Math.min(0.35, (T - c.t) / 1000) : 0; if (u > 1) u = 1; if (cut) u = 1;
    const P = (i) => b.p[i] + (c.p[i] - b.p[i]) * u, yaw = turn(b.p[3], c.p[3], u), sp = P(5); f.speed = sp; let x, z;
    if (cut || h <= 0) { x = c.p[0]; z = c.p[2]; } else { x = bow(a, b, c, d, 0, u); z = bow(a, b, c, d, 2, u); if (late > 0) { const g = late - late * late / 0.9; x += (c.p[0] - b.p[0]) / h * 1000 * g; z += (c.p[2] - b.p[2]) / h * 1000 * g; } }
    if (f.err === undefined || cut) f.err = [0, 0]; else if (f.was) { const ex = f.was[0] + f.was[2] * dt - x, ez = f.was[1] + f.was[3] * dt - z, off = Math.hypot(ex, ez); if (off > 0.25 && off < 9) f.err = [ex, ez]; else if (off >= 9) f.err = [0, 0]; }      // news that changes the course is taken up gently
    const soft = Math.exp(-dt * 7); f.err[0] *= soft; f.err[1] *= soft; const nx = x + f.err[0], nz = z + f.err[1]; f.was = dt > 0 && !cut && f.x !== undefined && f.shown ? [nx, nz, (nx - f.x) / dt, (nz - f.z) / dt] : null; f.x = nx; f.z = nz; f.shown = true;
    const g = f.mesh, U = g.userData, flags = c.p[8] | 0; g.visible = true;
    g.position.set(f.x, P(1) + 0.034, f.z); g.rotation.set(P(4), yaw + P(7), 0, "YXZ"); f.wrecked = !!(flags & 32); f.horn = !!(flags & 4);
    for (const w of U.wheels) { w.spin.rotation.x += (sp * dt) / U.wheelR; if (w.steer.userData.front) w.steer.rotation.y = P(6) * 0.45; }
    for (const m of U.brakeMats || []) m.emissiveIntensity = flags & 1 ? 6 : lamps.night && flags & 2 ? 0.9 : 0;
    if (f.lampsOn !== !!(flags & 2)) { f.lampsOn = !!(flags & 2); g.traverse((o) => { if (o.userData.glow) o.visible = f.lampsOn; }); }
    const away = camera.position.distanceTo(g.position), s = Math.min(9, 2.2 * Math.max(1, away / 16)); f.tag.scale.set(s, s * 0.1875, 1); f.tag.visible = away > 5 && away < 700;
  }
}
/** Tells the others where this car is: after each picture, up to twenty times a second, with the moment it was true. */
function tellPlace(t) {
  if (party.net.status !== "on" || !state.running || !car || t - (tellPlace.at || 0) < 48) return; tellPlace.at = t; const r = (v, n = 1000) => Math.round(v * n) / n;
  party.sendFast({ t: "at", p: [r(state.x), r(state.y), r(state.z), r(Math.atan2(Math.sin(state.yaw), Math.cos(state.yaw)), 1e4), r(car.rotation.x, 1e4), r(state.paused ? 0 : state.speed), r(state.steer), r(state.slide), (state.braking ? 1 : 0) | (lamps.head ? 2 : 0) | (keys.has("KeyG") && !state.paused ? 4 : 0) | (state.wrecked ? 32 : 0), Math.round(t * 10 % 1e7) / 10] });
}
let skySent = "", hiSent = "", skyTold = 0;
setInterval(() => {
  if (party.net.status !== "on" || !state.running || !car) return;
  const h = JSON.stringify(hello());
  const t = performance.now(); if (t - (tellPlace.at || 0) > 400) tellPlace(t);      // no pictures are being made (another window lies in front): the others still hear from it
  if (h !== hiSent) { hiSent = h; party.send(JSON.parse(h)); }
  if (party.net.role === "host") { const s = JSON.stringify(skyNow()); if (s !== skySent || performance.now() - skyTold > 6000) { skySent = s; skyTold = performance.now(); party.send({ ...JSON.parse(s), at: hours.at }); } }
}, 80);
let partyNext = false;
/* Talking: the microphone, the friends' voices and who is speaking, on the screen from the first moment of loading to the end of the drive. */
const voice = createVoice({ send: (to, m) => party.sendTo(to, m), me: () => party.net.id, change(light) { if (!light) { sayHi(); menu.refresh(); } showVoice(); } });
const carVol = () => settings.carVol * (voice.talking ? 0.3 : 1), musicVol = () => settings.musicVol * (voice.talking ? 0.35 : 1) * (film.on && !film.paused() ? 1 - tkNear : 1);      // the car makes room for a voice
function showVoice() {
  const n = party.net, on = n.status === "on", box = $("voice"); box.hidden = n.status === "off" && !(partyNext && n.why);
  document.body.classList.toggle("in-party", !box.hidden); if (box.hidden) return;
  $("voiceMic").setAttribute("aria-pressed", String(voice.mic)); $("voiceMic").classList.toggle("talks", voice.speaking("me"));
  $("voiceSpeaker").setAttribute("aria-pressed", String(voice.speaker));
  $("voiceRow").hidden = $("voiceWho").hidden = !on; $("voiceInvite").hidden = n.role !== "host" || state.running; $("voiceName").hidden = !on || state.running;
  $("voiceNote").textContent = voice.why || (n.why ? n.why : !on ? (n.role === "host" ? "Opening your private drive…" : "Joining your friend…") : voice.asking ? "Allow the microphone to talk" : voice.held ? (TOUCH ? "Touch the screen to hear your friends" : "Click or press a key to hear your friends") : state.running ? "" : n.role === "host" ? "Code " + n.code + " · friends can join now" : "You're in. The road is still loading, but you can talk.");
  const rows = [...friends.values()].map((f) => [f.id, f.name + (f.ready ? "" : " · loading"), f.mic]), key = JSON.stringify(rows), ul = $("voiceWho");
  if (ul.dataset.key !== key) { ul.dataset.key = key; ul.replaceChildren(...rows.map(([id, name, mic]) => { const li = document.createElement("li"); li.dataset.id = id; li.className = mic ? "mic" : ""; li.textContent = name; return li; })); }
  for (const li of ul.children) li.classList.toggle("talks", voice.speaking(Number(li.dataset.id)));
}
/** Opens or joins a private drive; from the welcome screen the road is loaded first. */
function openParty(code) {
  if (code == null) party.host(); else party.join(code);                               // straight away: the road goes on loading meanwhile
  if (!state.running) { partyNext = true; play(); showVoice(); }
}
function leaveParty() { party.leave(); endParty(); if (new URLSearchParams(location.search).has("join")) history.replaceState(null, "", location.pathname + location.hash); }
const inviteLink = () => location.origin + location.pathname + "?join=" + party.net.code;

/* The picture behind the menus: the car stands in the open part of the screen, beside the panel; in the Garage the camera
   walks slowly round it, and dragging turns it. */
const garage = { zoom: 1, yaw: 0.72, rise: 1.15, touched: 0, shift: 0, at: 0, spin: 0, ahead: false, mid: new THREE.Vector3() };
const garageHall = () => (garage.hall ||= makeShowroom({ scene, mirror: wetRoad.u, keep: () => new Set([car, previews?.root, skyDome, mountains, clouds, reflect.cam]) }));
/** During the drive, a little at a time: the cars' emblems and the Garage floor, so that the Garage opens without a pause. */
async function readyGarage() {
  for (const c of CARS) if (!c.user) { badgeURL(c.name); await breathe(); await breathe(); }      // (3 ms each)
  for (const o of garageHall().parts) await programsInTurn(o, 2);
  await readyPaint();
}
function menuCamera(t) {
  const dt = Math.min(0.1, (t - garage.at) / 1000 || 0), show = menu.showroom(); garage.at = t;
  const inside = ["hood", "cockpit", "bumper"].includes(state.cam), want = menu.isOpen() && (show || !inside) ? Math.min(0.3, menu.panelShare() && Math.max(show ? 0.24 : 0.22, menu.panelShare() / 2)) : 0;
  const before = garage.shift;
  garage.shift += (want - before) * Math.min(1, dt * 9);
  if (Math.abs(want - garage.shift) < 0.002) garage.shift = want;
  const W = viewW(), H = viewH();
  const lift = show && W < H * 0.8 ? 0.25 : 0;                          // an upright phone: the car stands above the panel, not beside it
  if (garage.shift || lift) camera.setViewOffset(W, H, -garage.shift * W, lift * H, W, H); else if (camera.view?.enabled) camera.clearViewOffset();
  if (car && inspect.on !== show) { setInspect(show); if (!show) { previews?.hide(); openRail(0); garage.hall?.place(false); } }
  if (!show || !car) return before !== garage.shift;
  const early = wantCar >= 0 && previews?.now, u = early || car.userData;
  if (!early && u.shownFor !== "garage") { u.shownFor = "garage"; car.traverse((o) => { if (o.isMesh && !o.userData.lamp) o.visible = true; }); }
  if (performance.now() - garage.touched > 3000 && !previews?.photo) garage.yaw += dt * 0.1;
  garage.spin = garage.spin > 0.002 ? garage.spin * Math.exp(-Math.min(dt, 0.05) * 4.5) : 0;                    // a newly chosen car swings round into view
  camera.fov = 34; camera.near = 0.1;
  const free = 1 - garage.shift * 2, half = Math.tan((camera.fov * Math.PI) / 360), d = Math.max((u.length * 1.27) / (2 * half * (W / H) * free), (u.height * 1.9) / (2 * half)) * garage.zoom, a = state.yaw + garage.yaw - (previews?.photo ? 0 : garage.spin * 2.4);
  camera.position.set(car.position.x + Math.sin(a) * d, car.position.y + garage.rise, car.position.z + Math.cos(a) * d);
  camera.lookAt(car.position.x, car.position.y + u.height * 0.42, car.position.z);
  { const out = across(camera.position.x, camera.position.z); openRail(Math.abs(out) > RAIL - 0.3 ? Math.sign(out) : 0); }
  const shown = wantCar < 0 || (!early && performance.now() - clicked < 1500);                                  // the last car stays until the next one is there to see
  if (car.visible !== shown) { seeCar(shown); inspect.fresh = 0; }
  { const hall = garageHall(); hall.place(true, car, wetRoad.show, scene.fog.color); }
  if (previews) {
    const p = previews; if (p.root.visible) { p.root.position.copy(car.position); p.root.quaternion.copy(car.quaternion); p.paint(state.color || CARS[chosenCar()].color || null, state.finish, car.userData.liveReflections || null); if (p.lastBorn !== p.born) { p.lastBorn = p.born; inspect.fresh = 0; } }
    if (p.photo) { const v = garage.mid.set(car.position.x, car.position.y + p.photo.height * 0.42, car.position.z); camera.updateMatrixWorld(); v.project(camera); p.place((v.x * 0.5 + 0.5) * W, (0.5 - v.y * 0.5) * H, H * p.photo.far / d); }
  } else { startPreviews(); }
  if (previews && wantCar < 0 && inspect.on && reflect.big?.done && !previews.warmed) previews.warm(car.userData.liveReflections, (g) => { const rt = renderer.getRenderTarget(); renderer.setRenderTarget(composer.renderTarget1); g.visible = true; try { renderer.compileAsync(g, camera, scene).then(() => { garage.trial = g; }).catch(() => {}); } finally { g.visible = false; renderer.setRenderTarget(rt); } });
  if (garage.trial && wantCar < 0 && inspect.on) { const g = garage.trial, rt = renderer.getRenderTarget(); garage.trial = null; seeCar(false); g.visible = true; renderer.setRenderTarget(composer.renderTarget1); try { renderer.render(scene, camera); } finally { renderer.setRenderTarget(rt); g.visible = false; seeCar(true); } }      // drawn once out of sight, so that the first click costs nothing extra
  if (inspect.on) lookAhead();
  if (!early) moveOpenings(u.openings, dt); keepShadows(early ? {} : u);
  return true;
}
addEventListener("wheel", (e) => {                                   // closer to the car, or further off
  if (!menu.showroom() || e.target.closest?.(".m-panel")) return;
  garage.zoom = Math.max(0.5, Math.min(1.35, garage.zoom * (1 + Math.sign(e.deltaY) * 0.07))); garage.touched = performance.now();
}, { passive: true });
/** From the car's own numbers and the same sums the drive uses. */
function carFacts(c) {
  const mph = settings.units === "mph", goal = mph ? 26.82 : 27.78;
  const b = bodyOf(c); let v = 0, t = 0, gear = 1, wait = 0;
  while (v < goal && t < 90) {
    const top = c.max * GEAR_TOP[gear - 1];
    if (IDLE + (LIMIT - IDLE) * v / top > 7400 && gear < 7) { gear++; wait = 0.18; }
    v += (Math.min(b.muLong * 9.81, enginePush(b, v, 900 + 7600 * v / (c.max * GEAR_TOP[gear - 1]), wait > 0 ? 0.2 : 1)) - b.roll - b.drag * v * v) * 0.02;
    wait -= 0.02; t += 0.02;
  }
  return { top: speedIn(c.max) + " " + (mph ? "mph" : "km/h"), sprintName: mph ? "0–60 mph" : "0–100 km/h", sprint: t.toFixed(1) + " s", ...powerAndWeight(c, mph), grip: Math.max(0.1, Math.min(1, (c.turn - 1.1) / 0.85)) };
}

/* Your own songs, from the files on this device (see music.js). */
const songs = createSongs({ settings, save: saveSettings, audio: () => sound.ctx, say: (t) => { if (state.running && !state.paused) flashWarn(t, 2500); },
  changed() { menu.tunes(); $("hudMusic").classList.toggle("on", songs.on); } });
const menu = createMenu({
  songs,
  state, settings, CARS, COLORS: CAR_COLORS, get: getSetting, set: setSetting, canFullScreen: fullScreen.can, fullDetail: FULL_DETAIL, canFullDetail: () => fullHere, carFacts, lastDrive,
  running: () => state.running, distance: () => distText(state.dist), placeName: () => (state.biome >= 0 ? BIOMES[state.biome].name : ""), landHere: () => (state.running && !way ? biomeIndex(state.z) : 0),
  isCarLocked: (m) => !!(state.running && journey?.isCarLocked(m)), isColorLocked: (h) => !!(state.running && journey?.isColorLocked(h)),
  events: { race, party, friends, trialTime, distText, startRace, openParty, inviteLink, cleanCode, cleanName, leaveParty, voice, myName, raceBest: (len, level) => (stored("rfr-races-2") || {})[len + "-" + level],
    everyPlace, togetherTo, toTalkies, film, raceTogether: raceAll,
    gotoFriend(id) { const f = friends.get(id); if (!f) return; race.stop(); const z = f.z + 14; layRoad(settings.route, z, () => { goTo(z); setPaused(false); }); }, endRace() { race.stop(); startTraffic(); setPaused(false); } },
  leave() { if (race.now()?.over) { race.stop(); startTraffic(); }
    if (state.running) { setPaused(false); fullScreen.enter(); } else { menu.close(); playBtn.focus({ preventScroll: true }); } },
  onScreen() { if (state.running && car && !menu.showroom() && car.userData.shownFor === "garage") placeCamera(0, true); },
  pickCar(i) { if (state.running) return chooseCar(i); state.carIdx = i; }, chosen: chosenCar, loading: () => wantCar >= 0,              // chosen on the welcome screen: used when the drive starts
  setColor: setCarColor, setFinish: setCarFinish, FINISHES,
  partOpen(kind) { const p = state.running && wantCar < 0 && car?.userData.openings?.find((o) => o.kind === kind); return p ? !!p.want : null; },
  part(kind) { const list = car.userData.openings.filter((p) => p.kind === kind), open = list[0]?.want ? 0 : 1; if (!list.length) { $("menuHelp").textContent = "This model has no separate " + kind + " to open."; return; } for (const p of list) p.want = open; },
  atlas(tab) { setPaused(false); journey.open(tab); },
  photo() { setPaused(false); setPhoto(true); },
  onRoad() { goBack(); setPaused(false); },
  restart() { if (trial) return startTrial(trial.len); if (race.on() && !race.now().friends) { const r = race.now(); return startRace({ len: r.len, land: r.land }); } race.stop(); layRoad(settings.route, 0, () => { state.dist = 0; state.time = 0; goTo(0); setPaused(false); }); },
  route() {
    const heights = []; for (let k = 0; k <= 200; k++) heights.push(tenY(-(k / 200) * BIOME_LEN * 10));
    const lap = BIOME_LEN * 10;
    return { heights, at: way ? 0 : mod(-state.z, lap) / lap, length: distText(lap), mark: (f) => distText(lap * f).replace(/ .*/, ""), tunnels: BIOMES.slice(0, TEN).map((b, i) => (i * BIOME_LEN + BIOME_LEN * 0.7 - BIOME_OFFSET) / lap), places: BIOMES.slice(0, TEN).map((b, i) => ({ name: b.name, f: -landStart(i) / lap, text: distText(-landStart(i)) })) };
  },
  setRoute(v) { if (party.net.status === "on") return; settings.route = v; saveSettings(); stopTrial(); race.stop(); if (state.running) layRoad(v, 0, () => goTo(0)); },
  maps() { fetchLands().catch(() => {}); return { on: way ? settings.route : "", here: way ? biomeIndex(state.z) : -1, length: distText(BIOME_LEN * 12), india: MAPS.india.map((i) => ({ i, name: BIOMES[i].name, tag: BIOMES[i].tag })), valley: MAPS.valley[0] }; },
  startAt, scenic: () => SCENIC.map(([land, d, name]) => ({ name, land: BIOMES[land].name, text: land < TEN ? distText(land * BIOME_LEN + d - BIOME_OFFSET) : land < TEN + 12 ? "India" : "The valley" })), startScenic: (i) => startAt(SCENIC[i][0], SCENIC[i][1]), startView, views: () => VIEWS.map(([land, , name]) => ({ name, land: land < TEN ? BIOMES[land].name : land < TEN + 12 ? "India" : "Valley of Flowers" })), savedPlace() { const p = stored("rfr-place"); return p && { text: distText(p.dist), place: "Saved in " + p.name + "." }; },
  savePlace() { localStorage.setItem("rfr-place", JSON.stringify({ z: state.z, route: settings.route, dist: state.dist, name: BIOMES[biomeIndex(state.z)].name })); },
  gotoSaved() {
    const p = stored("rfr-place"); if (!p) return; if (MAPS[p.route] && !lands.ready) return whenHere(p.route, () => this.gotoSaved());
    stopTrial(); race.stop(); if (party.net.status === "on" && p.route !== settings.route) return flashWarn("That place is on another map", 2500); settings.route = p.route; saveSettings();
    if (!state.running) { resumeDrive = p; return play(); }
    layRoad(p.route, p.z, () => { state.dist = p.dist; goTo(p.z); setPaused(false); });
  },
  startTrial, trialOn: () => !!trial, stopTrial() { stopTrial(); setPaused(false); }, trialBest(len) { const b = trialBests()[len]; return b && { text: trialTime(b.time), car: b.car }; },
});
const goBack = () => { resetToRoad(); placeCar(0); placeCamera(0, true); };
$("photoCam").addEventListener("click", () => { photoView(photo.set.view + 1); photo.panel.draw(); });
$("photoLight").addEventListener("click", () => { photoLight(); photo.panel.draw(); });
$("photoOptions").addEventListener("click", () => photo.panel.fold());
$("photoLens").addEventListener("click", () => { photo.set.stop = (photo.set.stop + 1) % STOPS.length; photoChanged("stop"); photo.panel.draw(); });
$("photoSave").addEventListener("click", savePhoto);
$("photoExit").addEventListener("click", () => setPhoto(false));

/** Drive one landscape forever, or all ten in turn ("all"). Rebuilds the world and starts at the beginning of the route. */
function setRoute(v) {
  takeRoute(v);
  if (!state.running) return;
  clearRoad();
  resetToRoad(0); state.biome = -1;
  updateChunks(); startTraffic();
  placeCar(0); placeCamera(0, true);
  scene.fog.density = 0.0007 * mistAt(state.z);
}
/** Another road, or another place on it: laid in small pieces while the menu goes on, only where the drive will begin; then on with then(). */
let laying = null;
function layRoad(v, z, then, cars = 0) {      // cars: how many others must be ready to start
  if (laying) { laying.then(() => layRoad(v, z, then, cars)); return; }
  const c = Math.floor(-z / CHUNK), want = [c, c + 1, c + 2, c - 1, c + 3, c + 4, c + 5, c + 6];
  if (tookRoute === v && want.every((i) => chunks.has(i)) && traffic.length >= cars) return then();
  plan = null;
  laying = (async () => {
    if (tookRoute !== v) { takeRoute(v); clearRoad(); }
    if (PACKED) loadLand(z).catch(() => {});
    resetToRoad(z); state.biome = -1; let n = 0; const others = traffic.length < cars ? needCars(cars).catch((e) => console.warn("The other cars:", e)) : null;      // side by side with the road
    for (const i of want) { $("menuHelp").textContent = `Laying the road… ${Math.round(100 * n++ / want.length)}%`; while (!chunks.has(i)) { makeOn(i, 22); await breathe(); } }
    if (traffic.length < cars) $("menuHelp").textContent = "Getting the other cars ready…";
    for (const o of showing) o.visible = true; showing.length = 0;
    placeCar(0); placeCamera(0, true); updateCrowd(); await readyPictures(breathe, 1500); await calmly(sceneSteps(), 14); const made = Promise.all(programs); await Promise.race([made, new Promise((r) => setTimeout(r, 4000))]); programs.length = 0; await others;      // so that the first picture there doesn't have to wait for them. (The pictures first: behind hundreds of programs each of them would stand waiting)
    scene.fog.density = 0.0007 * mistAt(z); $("menuHelp").textContent = "";
  })().catch((e) => console.warn("The road:", e)).finally(() => { laying = null; });
  laying.then(then);
}
function clearRoad() {
  const shared = SHARED();
  for (const [, g] of chunks) {
    scene.remove(g);
    journey?.forgetChunk(g);
    g.traverse((o) => { if (o.geometry && !shared.has(o.geometry) && !o.userData.keep) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); o.userData.loose?.(); if (o.material?.userData?.chunkOwned) o.material.dispose(); });
  }
  chunks.clear(); making = null; showing.length = 0;
}

/** A phone's own back button or gesture closes an open menu instead of leaving the game: opening one adds a step for it to undo. */
function holdBack() { try { if (!history.state?.rfrMenu) history.pushState({ rfrMenu: 1 }, ""); } catch {} }
if (history.state?.rfrMenu) history.replaceState(null, "");     // left over from before a reload
addEventListener("popstate", () => {
  if (menu.isOpen()) { if (menu.back()) holdBack(); }
  else document.querySelector(".jr-atlas:not([hidden]) .jr-close")?.click();
});

/** Pause without the menu (Journey's atlas and letters). */
function pauseQuiet(p) { if (p) holdBack(); state.paused = p; keys.clear(); updateSound(); }
/** Free Ride or Journey: the same drive; Journey adds its goals on top. Can be switched any time in Settings. */
function applyMode() {
  const on = settings.mode === "journey";
  if (on && way) { settings.route = "all"; saveSettings(); setRoute("all"); }      // Journey's sights are in the ten landscapes
  journey?.setEnabled(on);
  document.body.classList.toggle("journey", on);
  if (on && journey && car && journey.isCarLocked(CARS[state.carIdx].model)) setCar(journey.starterIndex());
  if (on && journey?.isColorLocked(state.color)) setCarColor(null);
  renderCarButtons();
}
function setPaused(p, screen = "main") {
  document.body.classList.toggle("paused", p);
  state.paused = p;
  keys.clear();
  if (p) { holdBack(); document.body.classList.add("menu-over-road"); keepDrive(); menu.open(screen); } else menu.close();
  updateSound();
}
const renderCarButtons = () => menu.refresh();
function setCarColor(hex) {
  state.color = settings.paint = hex; saveSettings();
  if (car) paintCar(car, state.color);
}
function setCarFinish(kind) {
  state.finish = settings.finish = isFinish(kind) ? kind : ""; saveSettings();
  if (car) { paintCar(car, state.color); inspect.fresh = 0; }
}
$("hudMenuBtn").addEventListener("click", () => { if (state.running && !state.photo) setPaused(true); });
/** The Settings button over the road: every mode, the cars and all the settings. */
function openSettings() { if (state.running && !state.paused && !state.photo) setPaused(true, "start"); }
$("hudSetBtn").addEventListener("click", openSettings);
$("voiceMic").addEventListener("click", (e) => { voice.setMic(!voice.mic); e.currentTarget.blur(); });
$("voiceSpeaker").addEventListener("click", (e) => { voice.setSpeaker(!voice.speaker); e.currentTarget.blur(); });
$("voiceInvite").addEventListener("click", async (e) => {
  const b = e.currentTarget, url = inviteLink(), say = (t) => { b.textContent = t; setTimeout(() => { b.textContent = "Copy link"; }, 2000); };
  try { if (navigator.share && TOUCH) await navigator.share({ title: "Roam Free Ride", text: "Join my private drive", url }); else { await navigator.clipboard.writeText(url); say("Copied"); } } catch (x) { if (x?.name !== "AbortError") $("voiceNote").textContent = url; }
});
$("voiceYou").value = settings.driver || "";
$("voiceYou").addEventListener("input", (e) => { settings.driver = cleanName(e.target.value); saveSettings(); });
$("voiceYou").addEventListener("change", () => sayHi());
$("hudMusic").addEventListener("click", (e) => { e.currentTarget.blur(); setPaused(true); menu.music(); });
$("hudSound").addEventListener("click", (e) => { setSetting("sound", sound.muted); e.currentTarget.blur(); });


const GAME_KEYS = ["KeyW", "KeyA", "KeyS", "KeyD", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "Space", "KeyQ", "KeyE", "KeyB", "KeyG", "Slash"];
addEventListener("keydown", (e) => {
  if (!state.running) {
    return;
  }
  if (state.photo) {                       // photo mode: only its own keys
    if (e.code === "KeyO" || e.code === "Escape") setPhoto(false);
    if (e.code === "Enter") savePhoto();
    if (/^(Key[WASDRFZX]|Arrow(Up|Down|Left|Right)|ShiftLeft)$/.test(e.code)) { keys.add(e.code); e.preventDefault(); return; }
    if (e.repeat) return;
    if (e.code === "KeyC") { photoView(photo.set.view + (e.shiftKey ? -1 : 1)); photo.panel.draw(); }
    if (e.code === "KeyL") { photoLight(); photo.panel.draw(); }
    if (e.code === "KeyH") document.body.classList.toggle("ph-clean");
    if (e.code === "KeyT") photo.panel.fold();
    if (e.code === "KeyP") setLens(!fxOn);
    return;
  }
  if (e.code === "Escape") { setPaused(!state.paused); return; }
  if (state.paused) return;
  if (e.code === "KeyK") { repairAll(); return; }
  if (GAME_KEYS.includes(e.code)) { keys.add(e.code); e.preventDefault(); }
  if (e.repeat) return;
  if (e.code === "KeyC") setCamera(CAM_MODES[(CAM_MODES.indexOf(state.cam) + (e.shiftKey ? CAM_MODES.length - 1 : 1)) % CAM_MODES.length]);
  if (/^Digit[1-9]$/.test(e.code) && !(party.net.status === "on" && e.code > "Digit7")) setCamera(CAM_MODES[Number(e.code[5]) - 1]);
  if (e.code === "KeyO") setPhoto(true);
  if (e.code === "Backquote") { setSetting("showFps", !settings.showFps); }
  if (e.code === "KeyT") { box.manual = !box.manual; flashWarn(box.manual ? "Manual gears — X up, Z down" : "Automatic gears", 1600); }
  if (e.code === "KeyX" && box.manual) shift(box.gear + 1);
  if (e.code === "KeyZ" && box.manual) shift(box.gear - 1);
  if (e.code === "KeyL") {                                // low beam, high beam, off
    if (state.wrecked) return flashWarn("Lights broken · K to repair", 1500);
    if (!lamps.on) { lamps.on = true; lamps.high = false; } else if (!lamps.high) lamps.high = true; else lamps.on = lamps.high = false;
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
  if (songs.list.length && e.code === "BracketRight") songs.next();
  if (songs.list.length && e.code === "BracketLeft") songs.before();
  if (e.code === "KeyN" && songs.list.length) { songs.toggle(); if (!songs.on) flashWarn("Music off", 1200); }
  else if (e.code === "KeyN") { music.on = !music.on; flashWarn(music.on ? "Music on" : "Music off", 1200); }
  if (e.code === "KeyR") { resetToRoad(); placeCar(0); placeCamera(0, true); }
  if (e.code === "KeyM") setSetting("sound", sound.muted);
  if (party.net.status === "on" && e.code === "Digit8") voice.setMic(!voice.mic);
  if (party.net.status === "on" && e.code === "Digit9") voice.setSpeaker(!voice.speaker);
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
const PAD_MENU = { 0: "Enter", 1: "Escape", 4: "KeyQ", 5: "KeyE", 9: "Escape", 12: "ArrowUp", 13: "ArrowDown", 14: "ArrowLeft", 15: "ArrowRight" };
const PAD_HOLDS = { 0: "Space", 11: "KeyG" };
/** The controller trembles on rough ground and in a slide, and jolts in a crash. */
let shakeAt = 0, hurt = 0;
function shake(gp) {
  const now = performance.now(), hit = (state.damage || 0) - hurt; hurt = state.damage || 0;
  if (!settings.vibration || !state.running || state.paused || !gp.vibrationActuator?.playEffect || (now < shakeAt && hit <= 0)) return;
  const v = Math.abs(state.speed), rough = v > 4 && Math.abs(across(state.x, state.z)) > ROAD_W / 2 + 0.8 ? 0.35 : 0, slip = v > 12 ? Math.min(0.5, Math.abs(state.slide)) : 0, k = hit > 0 ? Math.min(1, 0.5 + hit * 2) : Math.max(rough, slip, feel * 0.45, harm.flats.size && v > 2 ? 0.3 : 0);
  if (k < 0.06) return;
  shakeAt = now + 110;
  gp.vibrationActuator.playEffect("dual-rumble", { duration: hit > 0 ? 260 : 130, strongMagnitude: k, weakMagnitude: k * 0.7 }).catch(() => {});
}
function pollPad() {
  const gp = [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected && g.mapping === "standard") ||
             [...(navigator.getGamepads?.() || [])].find((g) => g && g.connected);
  if (!gp) {
    if (pad.on) { pad.on = false; pad.steer = pad.gas = pad.brake = 0; for (const c of Object.values(PAD_HOLDS)) keys.delete(c); }
    return;
  }
  const val = (i) => gp.buttons[i]?.value || 0;
  const dz = (v) => (Math.abs(v) < 0.15 ? 0 : (v - Math.sign(v) * 0.15) / 0.85);
  shake(gp);
  pad.steer = -dz(gp.axes[0] || 0); pad.gas = val(7); pad.brake = val(6);
  if (pad.gas > 0.1 || pad.brake > 0.1 || pad.steer || gp.buttons.some((b) => b.pressed)) { pad.on = true; setInput("pad"); }
  for (const [i, code] of Object.entries(PAD_HOLDS)) { if (val(i) > 0.5) keys.add(code); else if (pad.prev[i]) keys.delete(code); }
  gp.buttons.forEach((b, i) => {
    if (b.pressed && !pad.prev[i] && menu.isOpen()) { if (PAD_MENU[i]) menu.press(PAD_MENU[i]); }
    else if (b.pressed && !pad.prev[i] && PAD_TAPS[i]) {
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
/* On-screen steering wheel: put a finger on it and turn it like a real wheel. 90°, 140° or 220° each way is full lock, as chosen;
   let go and it springs back to straight ahead. Works alongside a second finger on the pedals. */
const WHEEL_LOCK = { short: 90, normal: 140, long: 220 };
/** How a lean of the phone turns the wheels. sens 0.1 to 1: full lock at 70 down to 16 degrees. Small leans turn less than their share, so a hand that isn't quite still doesn't sway the car. */
const tiltSteer = (deg, sens) => { const lock = 16 * (70 / 16) ** ((1 - Math.max(0.1, Math.min(1, sens || 0.4))) / 0.9), t = Math.min(1, Math.max(0, Math.abs(deg) - 2) / (lock - 2)); return -Math.sign(deg) * t ** 1.4 || 0; };
/** Straight ahead again, whichever way of steering was in use. */
function letGo() { wheel.angle = wheel.steer = 0; wheel.held = false; keys.delete("KeyA"); keys.delete("KeyD"); wheel.show?.(); }
/* A slider: put your thumb anywhere on it and move it sideways; let go and it returns to the middle. */
function initTouchSlider() {
  const el = $("touchSlide"), knob = el.querySelector("i"); let id = null, from = 0;
  const at = (e) => { const r = el.getBoundingClientRect(); return ROTATED ? (e.clientY - r.top) / r.height : (e.clientX - r.left) / r.width; };
  const show = () => { knob.style.left = 50 - wheel.steer * 41 + "%"; };
  el.addEventListener("pointerdown", (e) => { e.preventDefault(); if (id !== null) return; id = e.pointerId; from = at(e); wheel.held = true; el.classList.add("on"); try { el.setPointerCapture(e.pointerId); } catch {} });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    const d = (at(e) - from) / 0.41, k = Math.max(-1, Math.min(1, d));
    from += (d - k) * 0.41; wheel.steer = -k; show();                       // past the end the middle follows, so it answers at once on the way back
  });
  const release = (e) => { if (e.pointerId !== id) return; id = null; wheel.held = false; wheel.steer = 0; el.classList.remove("on"); show(); };
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(ev, release);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  return show;
}
/* Tilting: hold the phone like a steering wheel and turn it. How far it leans is measured against the ground, however far back you hold it. */
const tilt = { on: false, seen: false, zero: 0, roll: 0 };
function readTilt(e) {
  if (e.beta == null || e.gamma == null) return;
  tilt.seen = true;
  const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180, a = ((screen.orientation?.angle ?? window.orientation ?? 0) + (ROTATED ? 90 : 0)) * Math.PI / 180;
  const right = -Math.cos(b) * Math.sin(g) * Math.cos(a) - Math.sin(b) * Math.sin(a);                 // "up", as seen along the picture's own left-right line
  tilt.roll = Math.asin(Math.max(-1, Math.min(1, -right))) * 180 / Math.PI;
  if (settings.touchSteer !== "tilt" || !state.running || state.paused) return;
  const now = performance.now(), k = 1 - Math.exp(-Math.min(100, now - (tilt.at || 0)) / 70); tilt.at = now;       // the sensor trembles: its readings are evened out over a few hundredths of a second
  wheel.steer += (tiltSteer(tilt.roll - tilt.zero, settings.tiltSens) - wheel.steer) * k; if (Math.abs(wheel.steer) < 0.004) wheel.steer = 0; wheel.show();
}
async function startTilt() {
  try { if (window.DeviceOrientationEvent?.requestPermission && await DeviceOrientationEvent.requestPermission() !== "granted") throw 0; }        // iPhones ask first
  catch { if (state.running) flashWarn("TILT NOT ALLOWED · TAP THE BAR", 2500); return; }
  if (!tilt.on) { tilt.on = true; addEventListener("deviceorientation", readTilt); }
  setTimeout(() => { if (!tilt.seen && settings.touchSteer === "tilt" && TOUCH) { setSetting("touchSteer", "wheel"); flashWarn("NO TILT SENSOR · WHEEL IS BACK", 3000); menu.refresh(); } }, 2500);
}
function initTouchTilt() {
  const el = $("touchTilt"), dot = el.querySelector("i");
  el.addEventListener("click", () => { tilt.zero = tilt.roll; wheel.steer = 0; startTilt(); flashWarn("STRAIGHT AHEAD SET", 1000); });
  return () => { dot.style.left = 50 - wheel.steer * 44 + "%"; };
}
function initTouchWheel() {
  const el = document.getElementById("touchWheel"), rim = el.querySelector("svg");
  let last = 0, id = null;
  let rect = null;
  const angleAt = (e, r) => Math.atan2(e.clientY - (r.top + r.height / 2), e.clientX - (r.left + r.width / 2)) * 180 / Math.PI;
  const show = () => { rim.style.transform = "rotate(" + wheel.angle + "deg)"; }, lock = () => WHEEL_LOCK[settings.touchTravel] || 140;
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    if (id !== null) return;
    id = e.pointerId; wheel.held = true; rect = el.getBoundingClientRect(); last = angleAt(e, rect);
    el.classList.add("on"); rim.style.transition = "none";
    try { el.setPointerCapture(e.pointerId); } catch {}
  });
  el.addEventListener("pointermove", (e) => {
    if (e.pointerId !== id) return;
    const now = angleAt(e, rect), d = ((now - last + 540) % 360) - 180, L = lock();      // the shortest way round, so crossing the left side doesn't jump
    last = now;
    wheel.angle = Math.max(-L, Math.min(L, wheel.angle + d));                       // at full lock: hold there
    wheel.steer = -wheel.angle / L;                  // clockwise (right) steers right
    show();
  });
  const release = (e) => {
    if (e.pointerId !== id) return;
    id = null; rect = null; wheel.held = false; wheel.angle = 0; wheel.steer = 0;
    el.classList.remove("on");
    rim.style.transition = "transform .35s cubic-bezier(.3,1.4,.5,1)";    // springs back to centre
    show();
  };
  for (const ev of ["pointerup", "pointercancel", "lostpointercapture"]) el.addEventListener(ev, release);
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  return show;
}

function initTouchControls() {
  const shows = [initTouchWheel(), initTouchSlider(), initTouchTilt()];
  wheel.show = () => shows.forEach((f) => f());
  if (settings.touchSteer === "tilt") { if (!window.DeviceOrientationEvent?.requestPermission) startTilt(); else playBtn.addEventListener("click", startTilt, { once: true }); }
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
    if (b.dataset.tap === "Settings") { openSettings(); return; }
    dispatchEvent(new KeyboardEvent("keydown", { code: b.dataset.tap }));
  });
}
addEventListener("blur", () => { keys.clear(); if (!voice.asking && state.running && !state.paused && !state.photo) setPaused(true); });

let last = 0;
// how far the wind bends each kind of plant, a metre up (m)
const SWAYS = { conifer: 0.0005, youngtree: 0.0012, broadleaf: 0.0012, bigtree: 0.0005, deserttree: 0.001, palm: 0.0012, sapling: 0.004, bush: 0.02, shrub2: 0.02, fern: 0.05, wildflower: 0.12 };
// Mouse: drag to look around, wheel to zoom the orbit and photo cameras.
addEventListener("pointerdown", (e) => { if (state.running && (!state.paused || menu.showroom()) && (e.target === renderer?.domElement || e.target === $("menu"))) { look.drag = true; look.px = e.clientX; look.py = e.clientY; } });
addEventListener("pointerup", () => { look.drag = false; });
addEventListener("pointermove", (e) => {
  if (!look.drag) return;
  const dx = ROTATED ? e.clientY - look.py : e.clientX - look.px, dy = ROTATED ? look.px - e.clientX : e.clientY - look.py;
  if (menu.showroom()) { garage.yaw -= dx * 0.008; garage.rise = Math.max(0.15, Math.min(3, garage.rise + dy * 0.01)); garage.touched = performance.now(); look.px = e.clientX; look.py = e.clientY; return; }
  look.yaw -= dx * 0.006;
  look.pitch = state.photo ? Math.max(-0.45, Math.min(1.55, look.pitch + dy * 0.004)) : Math.max(-0.5, Math.min(1.2, look.pitch + dy * 0.004)); if (state.photo) { photoTell(); photo.panel?.follow(); photo.rev++; }
  look.px = e.clientX; look.py = e.clientY;
});
addEventListener("wheel", (e) => { if (state.photo) { if (e.target.closest?.(".ph-panel")) return; const S = photo.set, k = e.deltaY > 0 ? 1.08 : 1 / 1.08; if (PHOTO_VIEWS[S.view].dist) S.dist = Math.max(0.4, Math.min(120, S.dist * k)); else S.mm = Math.max(10, Math.min(300, S.mm / k)); photo.rev++; photo.panel?.follow(); return; } if (state.running) look.dist = Math.max(4, Math.min(30, look.dist * (e.deltaY > 0 ? 1.1 : 0.9))); }, { passive: true });

const snapA = new THREE.Vector3(), snapB = new THREE.Vector3();
/** Everything round the drive that has to stand right before a picture is begun: the light, the mist, the water, the far hills. */
function setScene(t, dt) {
  nearLake(dt); placeHeavens();
  sun.target.position.copy(car.position);                           // keep the shadow square round the car
  if (sun.shadow.camera.right < 45) { const ahead = ["hood", "cockpit", "bumper", "chase", "far"].includes(state.cam) && !state.photo ? 14 : 0; sun.target.position.x -= Math.sin(state.yaw) * ahead; sun.target.position.z -= Math.cos(state.yaw) * ahead; }      // the smaller one reaches further forward than back
  {      // the square moves on by whole dots of its own picture: the edges of the shadows then stand still on the ground instead of trembling
    const c = sun.shadow.camera, dot = (c.right - c.left) / sun.shadow.mapSize.x, a = snapA.set(SUN_DIR.z, 0, -SUN_DIR.x).normalize(), b = snapB.crossVectors(SUN_DIR, a).normalize(), p = sun.target.position, x = p.dot(a), y = p.dot(b);
    p.addScaledVector(a, Math.round(x / dot) * dot - x).addScaledVector(b, Math.round(y / dot) * dot - y);
  }
  sun.position.copy(sun.target.position).addScaledVector(SUN_DIR, 200);
  if (lakes.length || waterU.uHills.value) { const p = lakes.length ? lakeNear(lakes, state.z, 1000) : null, to = p && (p.own || !way) ? 1 - Math.min(1, Math.max(0, (Math.abs(state.z - p.c) - 750) / 250)) : 0; waterU.uHills.value += (to - waterU.uHills.value) * Math.min(1, dt * 2); }
  if (mats.water) mats.water.normalMap.offset.set(t * 0.00002, t * 0.000035);   // drifting ripples
  if (mats.fall) { mats.fall.map.offset.y = (t * 0.0009) % 1; mats.fallSheet.map.offset.y = (t * 0.0012) % 1; mats.river.map.offset.y = -(t * 0.0004) % 1; } flowTunnels(t);   // falling and flowing water
  if (way) { const c = Math.floor(-state.z / CHUNK), w = P3(state.z, "water"); mats.terrain.userData.maps.value = 1; lands.tick(t / 1000 % 10000, TIMES[hourNow()]?.lights ? 1 : 0, wx.settle); wetRoad.tone.value.set(...w); if (!state.paused) for (let k = c - 1; k <= c + 2; k++) if (chunks.has(k)) live(way, chunks.get(k), dt, party.net.status === "on" ? worldTime(t) : t / 1000, state.z, 0, seaSplash); if (!state.paused) for (const [k, g] of chunks) if (g.userData.sea && k >= c - 3 && k <= c + 5) sail(g.userData.sea, worldTime(t), seaSplash, camera.position); if (seaFx && !state.paused) seaFx.tick(dt, mats.waters.spray.uniforms.uSky.value); } else if (mats.waters) { lands.tick(t / 1000 % 10000, 0, wx.settle); wetRoad.tone.value.set(...P3(state.z, "water")); if (seaFx && !state.paused && lakes.length) seaFx.tick(dt, mats.waters.spray.uniforms.uSky.value); }
  if (lakes.length && !state.paused) for (const g of chunks.values()) if (g.userData.lakes) swimLake(g, dt, worldTime(t), state.z, lakeWorld, seaSplash);
  serpentNow(dt); talkiesNow(dt);
  if (mats.waters) mats.waters.spray.uniforms.uSky.value = rainO.sky.r !== undefined ? Math.max(0.05, (rainO.sky.r + rainO.sky.g + rainO.sky.b) / 3) : 1;
  else mats.terrain.userData.maps.value = 0;
  mats.grass.userData.time.value = t / 1000;
  clouds.position.copy(camera.position);
  scene.fog.density += (0.0016 * mistAt(state.z) * (wx.fog - 0.45 * Math.max(0, 1.6 - wx.fog)) - scene.fog.density) * 0.02;   // each landscape's own mist, changing gently
  {                                                   // and its own light: warm desert gold, cold blue snow, grey moorland…
    const L = P3(state.z, "light"), Wt = P3(state.z, "water");
    if (sun.userData.base) sun.color.copy(sun.userData.base).multiply(tmpColor.setRGB(L[0], L[1], L[2]));
    if (renderer.userData?.baseExposure) renderer.toneMappingExposure = renderer.userData.baseExposure * P(state.z, "exposure");
    mats.water.color.copy(WATER_BASE).multiply(tmpColor.setRGB(Wt[0], Wt[1], Wt[2]));
  }
  stars.position.copy(camera.position); { const u = stars.material.uniforms; u.uOn.value = (stars.userData.on || 0) * (1 - shut()); u.uT.value = t / 1000 % 3600; u.uDots.value = Math.max(1, composer.world.height / 900); }
  mountains.position.set(camera.position.x, roadY(state.z), camera.position.z); mountains.scale.y = way ? 0.22 + 0.78 * way.hilly(state.z) : 1;      // the plains have low hills on the horizon
  { greyed(farTone.copy(FOG_RAW), shut() * 0.92).multiplyScalar(1 - 0.35 * shut() * (1 - wx.sky)); const u = mountains.material.userData.u; u.uDust.value = P(state.z, "sandy"); mats.terrain.userData.haze.value = Math.min(0.5, 0.18 + 0.045 * wx.fog * wx.fog); waterU.uFarMost.value = mats.terrain.userData.hazeLow.value = Math.min(0.5, 0.1 + 0.05 * wx.fog * wx.fog); u.uSnowLine.value = 330 - 240 * P(state.z, "snow") + (way ? 700 * (1 - smooth(0, 0.4, P(state.z, "icy"))) - 190 * P(state.z, "icy") : 0) + 130 * u.uDust.value; u.uAir.value = 0.14 + 0.1 * wx.fog * wx.fog; u.uThick.value = smooth(1.2, 2.8, wx.fog); }      // ice caps on every range: far down on the pass, only on the highest tops over the desert
  { const k = lakeSky.k, M = mountains; if (k > 0) { M.scale.set(1 + 0.04 * k, lakeSky.tall, 1 + 0.04 * k); M.position.y -= 3 * k; M.material.userData.u.uAir.value += 0.05 * k; } else M.scale.x = M.scale.z = 1; }      // seen from a lake the mountains draw back a little
  updateMusic();
}
/** And what lives and moves by itself: clouds, birds, animals, the weather. */
function setLife(t, dt) {
  clouds.update(renderer, state.paused ? 0 : dt, wx.wind, perf.tight ? 15 : 45);
  updateBirds(t / 1000);
  if (!state.paused && !state.photo) { updateFoxes(dt); updateCritters(dt); }
  journey?.update(dt, t / 1000);
  if (!state.paused || party.net.status === "on") passTime(Math.min(0.1, dt));
  updateWeather(Math.min(plan ? 0.15 : 0.05, dt));
  updateAir(dt);
}
function shakeView(dt) {
  if (crashShake > 0.01) {                                  // the jolt of a crash
    camera.position.x += (Math.random() - 0.5) * crashShake * 0.25; camera.position.y += (Math.random() - 0.5) * crashShake * 0.2;
    crashShake *= Math.exp(-dt * 5);
  }
}
/** The cars that move on their own way through the picture, the player's first. */
function moving() {
  const u = car.userData, L = [{ mesh: car, wide: u.width, long: u.length, high: u.height || 1.3, d: -1 }];
  const add = (m) => { if (!m?.visible) return; const d = Math.hypot(m.position.x - camera.position.x, m.position.z - camera.position.z), v = m.userData; if (d < 140) L.push({ mesh: m, wide: v.width || 2, long: v.length || 4.6, high: v.height || 1.5, d }); };
  for (const o of traffic) add(o.mesh); for (const f of friends.values()) add(f.mesh); return L.sort((a, b) => a.d - b.d).slice(0, 10);
}
const eyeOf = () => ({ p: new THREE.Vector3(), q: new THREE.Quaternion(), fov: 0, near: 0, a: new THREE.Matrix4(), b: new THREE.Matrix4(), c: new THREE.Matrix4(), d: new THREE.Matrix4() }), liveEye = eyeOf(), heldEye = eyeOf();
function holdEye(e) { e.p.copy(camera.position); e.q.copy(camera.quaternion); e.fov = camera.fov; e.near = camera.near; e.a.copy(camera.projectionMatrix); e.b.copy(camera.projectionMatrixInverse); e.c.copy(camera.matrixWorld); e.d.copy(camera.matrixWorldInverse); }
function takeEye(e) { camera.position.copy(e.p); camera.quaternion.copy(e.q); camera.fov = e.fov; camera.near = e.near; camera.projectionMatrix.copy(e.a); camera.projectionMatrixInverse.copy(e.b); camera.matrixWorld.copy(e.c); camera.matrixWorldInverse.copy(e.d); }
/** Is the view being swung round, or the car sliding about? Too much then comes into sight that the last full picture never saw: only pictures drawn in full are shown until it is steady again. */
const snapQ = new THREE.Quaternion();
/** In a turn the full picture is drawn wider on the side that is about to come into view, so that the in-between ones find everything there while the camera swings on. */
function lookAheadIn(pose, t) {
  const gap = swing.gap = Math.min(300, (swing.gap || 90) * 0.7 + 0.3 * Math.min(400, t - (swing.last || t))), rate = Math.abs(swing.turn); swing.last = t; if (rate < 0.12) return;
  const far = Math.min(0.42, rate * gap * 0.0017 + 0.02), m = camera.projectionMatrix, e = m.elements, T = 1 / e[0], mid = e[8] * T, more = Math.min(T * 0.6, Math.tan(Math.min(1.3, Math.atan(T) + far)) - T), spare = more * 0.12;
  const L = T - mid + (swing.turn > 0 ? more : spare), R = T + mid + (swing.turn > 0 ? spare : more); e[0] = 2 / (L + R); e[8] = (R - L) / (R + L);
  camera.projectionMatrixInverse.copy(m).invert(); pose.seen = m.clone(); pose.most = far;
}
const swing = { q: new THREE.Quaternion(), rate: 0, turn: 0, hard: false, since: 0 };
function watchSwing(t, real) {
  if (swing.view !== glide.mode) { swing.view = glide.mode; swing.q.copy(camera.quaternion); swing.rate = swing.turn = 0; swing.hard = false; }      // another camera is a cut, not a hard turn: whole pictures one upon the other would then hold the chip up for most of a second
  if (real > 0) { const w = snapQ.copy(swing.q).invert().multiply(camera.quaternion); swing.turn += (2 * w.y * Math.sign(w.w || 1) / real - swing.turn) * Math.min(1, real * 14); }      // to the left: more than 0
  if (real > 0) swing.rate += (camera.quaternion.angleTo(swing.q) / real - swing.rate) * Math.min(1, real * 14); swing.q.copy(camera.quaternion);
  if (swing.rate > 2.6 || state.whirl || state.wrecked && Math.abs(state.speed) > 0.3 || Math.abs(state.slide) > 0.5) { swing.hard = true; swing.since = t; } else if (swing.hard && swing.rate < 1.6 && t - swing.since > 250) swing.hard = false;
}
/** How deep the gaps between the stones of the road and the ground are drawn. At speed they stream by too fast for the eye, so a chip that has its hands full leaves them out then; as you slow down they are all there again. */
const stoneDepth = () => (perf.tight && !inspect.on && !state.photo ? Math.min(1, Math.max(0, (17 - Math.abs(state.speed)) / 7)) : 1);
const smoothNow = () => false && perf.between && !swing.hard && settings.between !== false && state.running && !state.paused && !state.photo && !inspect.on && !photo.pass?.enabled && !composer.world.samples;
/** One full picture, a part of it for each turn of the screen. */
function* fullPicture(t, dt, pose, cars) {
  { const c = Math.floor(-state.z / CHUNK), here = chunks.has(c) && chunks.has(c + 1); updateChunks(99, true); }
  updateLods(); updateTrafficDetail(); setScene(t, dt); lightInCar();
  const turn = [0, 3, 1, 0, 3, 2][frame.n = ((frame.n || 0) + 1) % 6];
  camera.updateMatrixWorld(); scene.updateMatrixWorld(); wetRoad.u.uPom.value = settings.quality === "high" || settings.quality === "ultra" ? stoneDepth() : 0;
  ripplesNow(dt);
  if (turn < 1) { updateWetRoad(); yield; }
  updateCrowd(); wetRoad.u.uReflOn.value = wetRoad.show; { const W = composer.world, S = renderer.getDrawingBufferSize(tmpSize); between.setSize(S.x, S.y, W.width, W.height); between.has = false; goes.sun = sun; goes.dark = () => cars.slice(0, 3).map((c) => (c.mesh.userData.blob ??= (() => { let b = null; c.mesh.traverse((o) => { if (o.material === carMats.shadow) b = o; }); return b; })())).filter((o) => o?.visible); goes.last = new Set(cars.slice(0, 3).map((c) => c.mesh)); goes.between = () => between.putBy(renderer, W, camera, pose, cars); } goes.begin(composer.world, camera); between.shade(sun, goes.maps, pose, cars); wetRoad.u.uReflOn.value = 0; yield;
  const half = perf.stride > 1 ? goes.left : Math.ceil(goes.left * perf.first); let end = false;
  while (!end) { wetRoad.u.uReflOn.value = wetRoad.show; end = goes.go(composer.world, camera, half === goes.left || goes.at ? 1e5 : half); wetRoad.u.uReflOn.value = 0; yield; }
  const w = composer.world, full = renderer.getDrawingBufferSize(tmpSize); between.setSize(full.x, full.y, w.width, w.height);
  lensPass.uniforms.uTime.value = t / 1000; lensPass.uniforms.uBlur.value = !settings.motionBlur ? 0 : Math.max(0, Math.abs(state.speed) - 25) / 50;
  composer.drawn = true; composer.out = between.picture; try { composer.render(); } finally { composer.drawn = false; composer.out = null; }
  if (between.has) composer.finish(between.raw, between.under, (t) => between.part(t));
  between.keep(renderer, w, camera, pose, cars, SUN_DIR, drawn); perf.full++;
  setLife(t, dt); yield;
  if (turn === 1) { updateCarMirrors(); renderMirror(1); yield; } else if (turn === 2) { updateReflections(); yield; }
}
const tmpSize = new THREE.Vector2();
function smoothFrame(t, real) {
  shakeView(real); let cars = moving(); const P = between.poses.at(-1);
  if (P && (P.pos.distanceTo(camera.position) > 4 + Math.abs(state.speed) * real * 2.5 || t - P.t > 700)) { plan = null; between.forget(); }      // the view was cut to another place
  const pose = between.note(t, camera, cars), size = renderer.getDrawingBufferSize(tmpSize); if (between.picture.width !== size.x || between.picture.height !== size.y || between.deep.width !== composer.world.width) { plan = null; between.ready = false; }
  holdEye(liveEye); const chosen = car;
  let parts = perf.stride, whole = false;
  do {
    if (plan && plan.car !== chosen) plan = null;
    if (!plan) { takeEye(liveEye); lookAheadIn(pose, t); plan = { car: chosen, steps: fullPicture(t, Math.min(0.15, (t - (smoothFrame.t || t)) / 1000), pose, cars) }; smoothFrame.t = t; camera.updateMatrixWorld(); holdEye(heldEye); } else takeEye(heldEye);
    if (plan.steps.next().done) { plan = null; whole = true; }
  } while (!between.ready || --parts > 0 && !whole);
  takeEye(liveEye); between.show(renderer, t); renderMirror(3);
}
/** The time by which fish and ships move: in a private drive the same on every device. */
const worldTime = (t) => (party.net.status === "on" ? party.now() : t) / 1000 % 10000;
/* The water serpent (serpent.js): it lies off the end of the nearest lake's wooden drive, and wakes when a car comes on to the planks. */
let serpent = null, gaze = 0; const gazeAt = new THREE.Vector3(), gazeTurn = new THREE.Quaternion(), gazeM = new THREE.Matrix4();
const serpentWorld = { night: 0, sky: 1, touch: (x, z, broad, power) => touch(x, z, broad, power), sound(k) {      // a great splash
  const c = sound.ctx; if (!c || !sound.noiseBuf || sound.muted || state.paused || state.photo) return; const t = c.currentTime, src = c.createBufferSource(), low = c.createBiquadFilter(), g = c.createGain(); src.buffer = sound.noiseBuf; low.type = "lowpass"; low.frequency.setValueAtTime(1500, t); low.frequency.exponentialRampToValueAtTime(260, t + 2);
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(0.4 * k * carVol(), t + 0.09); g.gain.exponentialRampToValueAtTime(0.0001, t + 2.1); src.connect(low).connect(g).connect(c.destination); src.start(t); src.stop(t + 2.2); } };
function serpentNow(dt) {
  if (!serpent || state.paused) return; const near_ = lakes.length && !inspect.on ? lakeNear(lakes, besideZ(state.x, state.z), 420) : null, p = near_?.cinema ? null : near_, D = p && pierOf(p, roadSpot); if (!p) { gaze = 0; return serpent.tick(dt, null, false, serpentWorld); }
  const own = onPier(p, roadSpot, state.x, state.z, 0.5), far_ = party.net.status === "on" ? [...friends.values()].filter((f) => f.mesh?.visible && onPier(p, roadSpot, f.x, f.z, 0.5)) : [], on = own || far_.length > 0, [x0, z0] = roadSpot(p.c, p.side * D.from), end = { c: p.c + "/" + D.len + "/" + (way ? way.valley ? 2 : 1 : 0), x: x0 + D.ux * D.len, z: z0 + D.uz * D.len, ux: D.ux, uz: D.uz, wl: p.own ? roadY(p.c) - 3 : landY(p.c) - 3, level: p.own ? null : (x, z) => landY(besideZ(x, z)) - 3 };
  serpentWorld.night = TIMES[hourNow()]?.lights ? 1 : 0; serpentWorld.sky = mats.waters ? mats.waters.spray.uniforms.uSky.value : 1; serpentWorld.hold = party.net.status === "on" && !(own && far_.every((f) => f.id > party.net.id));      // among friends the first of those on the planks wakes it for all
  const had = serpent.shows; serpent.tick(dt, end, on, serpentWorld); if (serpent.shows !== had && party.net.status === "on" && !serpentWorld.hold) party.send({ t: "snake", k: serpent.which, at: Math.round(party.now()) });
  // while the car stands or rolls slowly on the planks, the view follows the serpent; drive on, or look round yourself, and it is yours again
  const want = own && serpent.out > 0 && !look.drag && Math.abs(state.speed) < 5 && !state.photo ? serpent.out : 0; gaze += clampBy(want - gaze, dt * 0.7); if (serpent.eye) { gazeAt.lerp(serpent.eye, Math.min(1, dt * 3)); if (gazeAt.distanceTo(serpent.eye) > 90) gazeAt.copy(serpent.eye); }
}
const clampBy = (v, most) => Math.min(most, Math.max(-most, v));
/** Turns the camera behind the car towards the serpent, as far as `gaze` says; the car stays in the picture as long as it can. */
function gazeUp() {
  if (gaze < 0.002) return; const dx = gazeAt.x - camera.position.x, dy = gazeAt.y - camera.position.y, dz = gazeAt.z - camera.position.z, far = Math.hypot(dx, dz), up = Math.max(-0.12, Math.atan2(dy, far) - 0.16);
  gazeM.lookAt(camera.position, camPos.clone().set(camera.position.x + dx, camera.position.y + Math.tan(Math.min(1.25, up)) * far, camera.position.z + dz), THREE.Object3D.DEFAULT_UP); gazeTurn.setFromRotationMatrix(gazeM); camera.quaternion.slerp(gazeTurn, gaze * gaze * (3 - 2 * gaze));
}
/** Sun and moon stand ahead over the road; once you turn in to a lake they glide over the water, into the gap between the mountains there. */
function nearLake(dt) {
  const near_ = lakes.length ? lakeNear(lakes, besideZ(state.x, state.z), 620) : null, p = near_?.cinema ? null : near_, D = p && pierOf(p, roadSpot), there = !!p && across(state.x, state.z) * p.side > RAIL + 0.5 && !!lakeGround(state.x, state.z, 1), L = lakeSky;
  if (D) { L.out = { x: D.ux, z: D.uz }; L.least = p.own ? 13 : 0; }      // (trees stand on the far shore of the valley's lake)
  L.near = p ? Math.min(1, Math.max(0, L.near + (there ? 1 : -1) * dt / 4)) : 0;
  const near = inspect.on ? 0 : L.near; L.k = near * near * (3 - 2 * near); L.tall = (way ? 0.22 + 0.78 * way.hilly(state.z) : 1) * (1 - 0.28 * L.k);
}
function placeHeavens() {
  const L = lakeSky, near = inspect.on ? 0 : L.near, S = skyDome.material.uniforms; overLake(MOON, mountains, L.out, near, L.tall, moon, L.least, 5); const turned = overLake(L.sun, mountains, L.out, near, L.tall, SUN_DIR, L.least), lit = Math.atan2(L.sun.x, -L.sun.z); S.uTurn.value.set(...L.glow.map((g) => turned + (lit - Math.atan2(g.x, -g.z)) * L.k)); S.uSunAt.value.copy(SUN_DIR);      // (the sky's own bright spot goes with it)
  S.uCalm.value = 0.55 * L.k * Math.min(1, nowT.disc || 0); clouds.material.uniforms.uGap.value = L.k;
  if (near === 0 || near === 1) L.clouds.copy(SUN_DIR);      // (the clouds are lit anew only once it stands still)
}
const lakeSky = { near: 0, k: 0, tall: 1, least: 0, glow: [new THREE.Vector3(0, 0, -1), new THREE.Vector3(0, 0, -1)], out: null, sun: new THREE.Vector3(0, 1, 0), clouds: new THREE.Vector3(0, 1, 0) };
/** The ripples: round the car at a crossing, and round the middle of a bridge. */
function ripplesNow(dt) {
  if (way && !state.paused && !inspect.on && settings.quality !== "low" && settings.quality !== "verylow") {      // the ripples: round the car at a crossing, and round the middle of a bridge
    const f = Math.abs(way.ford(state.z)), B = way.span(state.z), at = f < 110 ? { x: car.position.x, z: car.position.z, size: 72, speed: 2.6, fade: 0.987 } : B.b && Math.abs(B.d) < B.b.hb + 260 ? { x: B.b.cx, z: state.z - B.d, size: 300, speed: 6, fade: 0.994 } : null; ripple(renderer, dt, at, f < 110 ? wetRoad.u.uRain.value : 0);
  } else if (!state.paused) ripple(renderer, dt, null);
}
let pausedFrames = 0;
let drawn = 0;
/* Pace: a browser lets three pictures wait in line for the graphics chip. On a device that needs long for each, what one steers was then only seen half a second later. So the next
   picture is begun just early enough to be ready when the chip has finished the one before: never more than that one waits, and the chip never idles. Devices that make sixteen pictures a second or more are left alone. */
const rhythm = { marks: [], wait: 0, held: false, room: 0.35, full: 0, step: 0, debt: 0, on: true };      // wait: how long after handing over one picture the next is begun (ms); it is learnt
function paced() {
  const gl = renderer.getContext(), M = rhythm.marks, now = performance.now(); if (!rhythm.on || document.hidden || gl.isContextLost()) { for (const m of M) gl.deleteSync(m.sync); M.length = 0; rhythm.wait = 0; return true; }
  while (M.length && gl.getSyncParameter(M[0].sync, gl.SYNC_STATUS) === gl.SIGNALED) {
    const m = M.shift(); gl.deleteSync(m.sync); const spare = M.length ? now - M[0].sent : -(now - m.sent - rhythm.wait > 0 ? 24 : 0);      // how long the next one had been waiting when this was done; none was there: the chip stood idle
    rhythm.wait = Math.max(0, Math.min(500, rhythm.wait + (spare - rhythm.step * rhythm.room) * (spare < 16 ? 0.6 : 0.3)));
  }
  if (!rhythm.held) { rhythm.wait = 0; if (M.length > 1) { if (++rhythm.full > 5) rhythm.held = true; } else rhythm.full = 0; return true; }      // only where pictures really pile up is anything held back
  if (rhythm.step < 48) { rhythm.held = false; rhythm.full = 0; return true; }
  if (!M.length) return true; if (M.length > 1) return now - M[0].sent > 1200; return now >= M[0].sent + rhythm.wait;
}
function paceMark() { if (!rhythm.on || rhythm.step < 60 && !rhythm.held) return; const gl = renderer.getContext(); rhythm.marks.push({ sync: gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0), sent: performance.now() }); gl.flush(); }
/** How much time this picture carries the world on (ms): on a slow device evened out, so that one long picture between short ones isn't felt as a jerk. No time is lost. */
function evened(gone) {
  if (gone < 21 || gone > 1000) { const all = gone + rhythm.debt; rhythm.debt = 0; rhythm.step = gone; return all; }
  rhythm.step += (gone - rhythm.step) * (rhythm.step ? 0.2 : 1); rhythm.debt = Math.min(260, rhythm.debt + gone); const use = Math.min(rhythm.debt, Math.max(gone * 0.4, rhythm.step + (rhythm.debt - rhythm.step) * 0.4)); rhythm.debt -= use; return use;
}
// A tab or app switch can leave a large gap between animation frames. Reset the clock on return
// so physics never tries to catch up in one burst on mobile Safari or backgrounded laptops.
document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    last = performance.now();
    rhythm.debt = 0;
    rhythm.step = 0;
    perf.slow = perf.fast = 0;
  }
});

function frame(t) {
  if (state.running && !paced()) { setTimeout(() => frame(performance.now()), 3); return; }      // (while the chip is busy the browser gives no pictures' signals: a clock is asked instead)
  if (viewWanted && !laying && state.running && !state.paused && viewWanted.map === (way ? way.valley ? 2 : 1 : 0)) arriveAtView();
  if (laying) { last = t; requestAnimationFrame(frame); return; }      // between two roads: the last picture stays, the menu goes on
  if (settings.fpsLimit && !state.paused && t - drawn < 1000 / settings.fpsLimit - 3) { requestAnimationFrame(frame); return; }
  drawn = t;
  const turning = menuCamera(t);
  if (state.paused && !state.photo && (pausedFrames++ % (party.net.status === "wait" ? 60 : turning ? 1 : 8))) { last = t; pollPad(); requestAnimationFrame(frame); return; }
  if (!state.paused) pausedFrames = 0;
  countFrames(t);
  if (traffic.length < TRAFFIC_MODELS.length && !initTraffic.busy && t > (initTraffic.next || 0)) { initTraffic(traffic.length + 1, false); initTraffic.next = performance.now() + (perf.between ? 2500 : 400); }
  pollPad();
  const real = Math.max(0, Math.min(0.25, evened(t - last) / 1000 || 0)), dt = Math.min(0.05, real);
  const steps = Math.max(1, Math.ceil(real / 0.05 - 0.001)), step = real / steps;      // a slow picture must not slow the car: the time is driven in full, in small steps
  last = t;
  if (!state.paused && !state.photo) {
    let onRoad = true;
    for (let k = 0; k < steps; k++) { onRoad = physics(step); updateTraffic(step); checkCollisions(step); updateTrial(step); race.update(step); }
    const smooth = smoothNow(); if (!smooth) { const c = Math.floor(-state.z / CHUNK), here = chunks.has(c) && chunks.has(c + 1); updateChunks(99, true); }
    placeCar(real);
    placeCamera(real, false); watchSwing(t, real); tellPlace(t - rhythm.debt);
    updateWrecks(dt);
    if (!smooth) { updateLods(); updateTrafficDetail(); }
    updateTyreEffects(dt, onRoad, real);
    if (!onRoad && Math.abs(state.speed) > 3 && (car.userData.dirt || 0) < 1) {
      car.userData.dirt = Math.min(1, (car.userData.dirt || 0) + dt * Math.abs(state.speed) / 900);
      applyDirt(car);
    }
    if (!smooth || (frame.hud = !frame.hud)) updateHud(onRoad);
    updateSound();
    if (smooth) {
      updateFriends(dt); rideAll(dt); smoothFrame(t, real);
      if (t > (keepDrive.next || 0)) { keepDrive.next = t + 10000; keepDrive(); }
      if (car.userData.cluster && ["hood", "cockpit"].includes(state.cam)) drawCluster(car.userData.cluster);
      readySeat(car.userData); requestAnimationFrame(frame); return;
    }
  } else if (state.photo) { updateLamps(); updateParts(dt); photoPose.dt = dt; poseCamera(dt, true); photoTone(); }      // the hour can be changed here: the lamps follow
  updateFriends(dt); rideAll(dt);
  if (plan || between?.ready) { plan = null; between.forget(); }
  if (state.photo && !document.hidden && finePhoto(t)) { requestAnimationFrame(frame); return; }
  setScene(t, dt); setLife(t, dt); shakeView(dt);
  // Each of the extra views (the wet road's mirror image, the mirrors, what the paint reflects) draws the world again: a modest device does one at a time, with a picture free of them between
  const turn = perf.between && swing.hard && !inspect.on && !state.photo && !state.paused ? 3 : (TOUCH || perf.scale < 1 || perf.tight) && !inspect.on && !state.photo ? [0, 1, 0, 2][frame.n = ((frame.n || 0) + 1) % 4] : -1;      // (what they show is the same, only made anew a little less often)
  wetRoad.u.uPom.value = settings.quality === "high" || settings.quality === "ultra" ? stoneDepth() : 0;
  ripplesNow(Math.min(real, 0.2));
  if (turn < 1) updateWetRoad(); else if (turn > 0) camera.updateMatrixWorld();
  if (turn < 0 || turn === 1) updateCarMirrors();
  updateCrowd();
  if (photo.pass?.enabled) photo.pass.uniforms.focus.value = photoFar();
  wetRoad.u.uReflOn.value = wetRoad.show;                           // only the main view knows its place in the mirrored picture
  {
    lensPass.uniforms.uTime.value = t / 1000;
    lensPass.uniforms.uBlur.value = !settings.motionBlur || state.photo ? 0 : Math.max(0, Math.abs(state.speed) - 25) / 50;
    composer.render();
  }
  wetRoad.u.uReflOn.value = 0;
  renderMirror(turn);
  if (turn < 0 || turn === 2) updateReflections();
  if (t > (keepDrive.next || 0) && !state.paused) { keepDrive.next = t + 10000; keepDrive(); }
  if (car.userData.cluster && (["hood", "cockpit"].includes(state.cam) || state.photo && photo.inside)) drawCluster(car.userData.cluster);
  paceMark(); requestAnimationFrame(frame);
}

function swayKind(kind, list = pieces[kind]) { if (SWAYS[kind] || PACKED) for (const piece of list || []) for (const part of piece.parts) if (part.mat !== GLOW) sway(part.mat, SWAYS[kind] || 0, mats.grass.userData.time, mats.grass.userData.gust); }
/** The graphics chip readies its programs in the background while the rest is still being built, instead of at the first picture. */
const programs = [];
function readyPrograms(what = scene) {
  const was = renderer.getRenderTarget();
  renderer.setRenderTarget(composer.world);
  const p = renderer.compileAsync(what, camera, scene).catch(() => {});
  renderer.setRenderTarget(was);
  programs.push(p); return p;
}
/** The same for one new thing in the middle of the drive, one material at a time. */
function* askPrograms(what) {
  const seen = new Set(), all = []; what.traverse((o) => { if (o.isMesh || o.isSprite) for (const m of [].concat(o.material)) if (!seen.has(m)) { seen.add(m); all.push([o, m]); } });
  for (const [o, m] of all) { const was = renderer.getRenderTarget(), one = new o.constructor(o.geometry || m, m); one.receiveShadow = o.receiveShadow; one.castShadow = o.castShadow; if (o.isSprite) one.material = m; renderer.setRenderTarget(composer.world); renderer.compile(one, camera, scene); renderer.setRenderTarget(was); yield; }
}
/** And here each one is waited for before the next is asked for, so that making them never takes the whole machine. */
async function programsInTurn(what, rank) {      // what: a thing, or a list of [thing, surface]
  const seen = new Set(), all = Array.isArray(what) ? what : []; if (all !== what) what.traverse((o) => { if (o.isMesh || o.isSprite) for (const m of [].concat(o.material)) if (!seen.has(m)) { seen.add(m); all.push([o, m]); } });
  let t = performance.now();
  for (const [o, m] of all) {
    let one = o; if (Array.isArray(o.material) || !o.isInstancedMesh) { one = new o.constructor(o.geometry || m, m); one.receiveShadow = o.receiveShadow; one.castShadow = o.castShadow; if (o.isSprite) one.material = m; }
    await inTurn(rank, () => { const had = renderer.info.programs.length, made = readyPrograms(one); programs.length = 0; return renderer.info.programs.length > had ? made : null; }, "programs");      // (most of them turn out to be there already)
    if (performance.now() - t > 5) { await breathe(); t = performance.now(); }
  }
}
/** Everything in the scene, asked for one surface at a time, for the graphics chip to make side by side. */
function* sceneSteps() {
  const seen = new Set(), all = []; scene.traverseVisible((o) => { if (o.isMesh || o.isSprite || o.isPoints) for (const m of [].concat(o.material)) { const k = m.uuid + !!o.isInstancedMesh + !!o.instanceColor + !!o.isSkinnedMesh + o.receiveShadow; if (!seen.has(k)) { seen.add(k); all.push([o, m]); } } });
  for (const [o, m] of all) { let one = o; if (!o.isInstancedMesh && !o.isSkinnedMesh && !o.isPoints && (Array.isArray(o.material) || o.children.length)) { one = new o.constructor(o.geometry || m, m); one.receiveShadow = o.receiveShadow; one.castShadow = o.castShadow; if (o.isSprite) one.material = m; } readyPrograms(one); yield; }
}
/** The programs for one kind of scenery, asked for before it is put anywhere, so nothing stops for them during the drive. */
function warm(kind, list) {
  if (!composer) return;
  const g = new THREE.Group(), white = new THREE.Color(1, 1, 1);
  for (const m of new Set(list.flatMap((p) => p.parts.map((x) => x.mat)))) {
    const im = new THREE.InstancedMesh(list.flatMap((p) => p.parts).find((x) => x.mat === m).geo, m, 1);
    im.receiveShadow = true; im.setColorAt(0, white); g.add(im);
  }
  return state.running && perf.between ? programsInTurn(g, 1) : readyPrograms(g);
}
/** Hands the pictures to the graphics chip a few at a time. */
async function readyPictures(onShare, most = 1e9) {      // most: how long it may take (ms); what is left goes over when it is first seen
  const all = new Set();
  scene.traverseVisible((o) => { if (o.isMesh) for (const m of [].concat(o.material)) for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "emissiveMap", "clearcoatNormalMap"]) if (m?.[k]?.isTexture && !m[k].isRenderTargetTexture && m[k].image) all.add(m[k]); });
  let n = 0, t = performance.now(); const end = t + most;
  for (const x of all) { if (performance.now() > end) return; if (most < 1e9) await handOver(renderer, x); else renderer.initTexture(x); n++; if (performance.now() - t > (most < 1e9 ? 25 : 120)) { await onShare(n / all.size); t = performance.now(); } }
}
/** Builds the world, a step at a time, so the loading screen keeps moving. step(share done) shows how far it is. Each part waits only
    for the files it needs itself (need), so most of it is done while the others are still on their way. */
const need = {};
let building = null;
async function build(step) {
  await need.sky;
  initScene();
  initCarMaterials();
  initWorldMaterials();
  await step(0.1);
  mats.water.normalMap.repeat.set(0.6, 0.6);
  livingWater(mats.water); livingWater(mats.riverBed, true); peelingPaint(mats.wall); tileColours(mats.roof); roomsBehind(mats.window);
  for (const kind in PACKED ? pieces : SWAYS) swayKind(kind);
  glowFlies = fireflies(scene); lakeFlies = fireflies(scene, 420, 1.5);
  cabin = new THREE.PointLight("#ffd9a8", 0, 1.9, 1.6); scene.add(cabin);
  await need.cards;
  buildImpostors();
  await step(0.15);
  initTyreEffects();
  initClouds();
  initMountains();
  await step(0.2);
  initBirds();
  await need.fox;
  initFoxes();
  initStars();
  initWeather();
  journey = createJourney({
    THREE, scene, state, settings, across, BIOMES: BIOMES.slice(0, TEN), SKIES: SKIES.slice(0, TEN), CARS, CAR_COLORS, wx, foxes, chunks, SUN_DIR, CHUNK, ROAD_W, LANE, BIOME_LEN, BIOME_OFFSET,
    biomeIndex, roadX, roadY, roadYaw, ground: landAt, getRoute: () => ROUTE, getCamera: () => camera, getCar: () => car, getAudio: () => sound.ctx,
    setCar, setColor: setCarColor, renderCarButtons, pauseQuiet, hour: hourNow,
  });
  journey.setEnabled(settings.mode === "journey");            // before the first stretches of road are built
  initMirror();
  initWetRoad();
  initReflections();
  if (PACKED && !reflectionsOff()) reflect.rt.done = true;                                // filled before the first picture, in begin()
  applyQuality();
  applyTime();
  initTouchControls();
  if (MAPS[settings.route]) await fetchLands().catch(() => { settings.route = "all"; });
  world_built = true; setRoute(settings.route);
  let chosen = CARS[state.carIdx] ? state.carIdx : 0;       // picked on the welcome screen (already loaded by then)
  if (settings.mode === "journey" && journey.isCarLocked(CARS[chosen].model)) chosen = journey.starterIndex();
  await step(0.3);
  await need.car;
  if (PACKED) { chosen = state.carIdx; firstCar(); }
  setCar(templates[CARS[chosen].model] ? chosen : 0);
  if (state.carIdx !== chosen) setCar(chosen);
  const note = sessionStorage.getItem("rfr-recovered");
  if (note) { sessionStorage.removeItem("rfr-recovered"); setTimeout(() => flashWarn(note, 9000), 1500); }
  resetToRoad(resumeDrive?.z ?? 0);
  placeCar(0); placeCamera(0, true);
  for (let k = 0; k <= AHEAD + BEHIND; k++) { await step(0.35 + 0.05 * k); updateChunks(1); updateCrowd(); if (!k) readyPrograms(); }
  await step(0.75);
  initTraffic(1);
  placeCar(0);
  placeCamera(0, true);
  readyPrograms();
  await step(1);
  if (wantPlay) initSound();      // here, while the last files are still on their way: opening the sound can take a second or more
}
/** The browser needs up to a second for the first painting of a rounded, softly shaded frame, and the whole picture waits for it. So what appears over the drive later on (the mirror's frame
    when you sit inside, the banners) is painted once behind the loading screen, too faint to be seen. */
function paintOnce() {
  const box = document.createElement("div"), hud = document.createElement("div"); box.setAttribute("aria-hidden", "true"); box.style.cssText = "position:absolute;inset:0;z-index:9999;opacity:.01;pointer-events:none;will-change:opacity"; hud.className = "hud"; box.append(hud);
  for (const [id, to] of [["mirrorFrame", box], ["hudWarn", hud], ["banner", hud], ["hudFps", hud]]) { const el = $(id)?.cloneNode(true); if (!el) continue; el.removeAttribute("id"); el.hidden = false; if (id !== "mirrorFrame") el.textContent = "Driver's seat"; to.append(el); }
  $("stage").append(box); return box;
}
/** The last part, once Play was pressed and every file is here. */
async function begin(step) {
  const painted = paintOnce();
  updateCrowd();
  { const u = car.userData; if (!LOW_MEM && settings.gloves !== "off" && u.steeringWheel && u.hands === undefined) try { atOnce(skinSteps()); u.hands = makeHands(u.steeringWheel, u.body, settings.gloves); if (u.hands) { u.hands.frame.visible = false; indoors(u.hands); } } catch (e) { console.warn("Gloves", e); } }      // the driver's gloves too: whoever sits inside at once finds them there
  initSound(); songs.load();
  sound.muted = settings.sound === false;
  if (resumeDrive) { state.biome = -1; startTraffic(); state.dist = resumeDrive.dist || 0; state.time = resumeDrive.time || 0; resumeDrive = null; }
  if (settings.between !== false) programs.push(...between.ask(renderer, camera, [mats.signWarn.map]));
  await readyPictures((k) => step(0.5 * k));
  readyPrograms();
  await Promise.race([Promise.all(programs), new Promise((r) => setTimeout(r, 25000))]);
  await step(0.7);
  if (!reflectionsOff()) { reflect.next = 0; reflect.face = 6; do updateReflections(); while (reflect.face < 6); reflect.next = 0; }          // what the paint mirrors, before the first picture
  await step(0.85);
  updateAir(0.016); composer.render();                                                 // the first picture, while the loading screen still covers it
  findPace(); if (perf.between) composer.render();                                    // once more at the pace just found: the way straight to the screen, which a hard turn or a crash will want in an instant
  if (settings.mirror) { renderer.setRenderTarget(mirror.rt); renderer.clear(); renderer.setRenderTarget(null); renderer.autoClear = false; renderer.render(mirror.scene, mirror.ortho); renderer.autoClear = true; }      // and the mirror over the windscreen, for the first time you sit inside
  if (perf.between) { between.tryOut(renderer); if (car.userData.cluster) drawCluster(car.userData.cluster); await rehearse(car, true); car.userData.seatReady = true; sitOnce(); await breathe(); }      // the driver's seat too, behind the loading screen
  await step(0.99);
  painted.remove();
  $("poster").hidden = true;
  menu.close();
  applyMode(); applyHud();
  $("hud").hidden = false;
  state.running = true;
  initTraffic.next = performance.now() + (perf.between ? 2500 : 0);      // the first moments belong to the drive alone
  takeTurns(() => perf.between && state.running, () => menu.showroom());
  setTimeout(lookAhead, LOW_MEM ? 8000 : 3000);
  state.paused = false;
  requestAnimationFrame((t) => {
    last = t; frame(t);
    initCritters();                                                      // the animals arrive a little later; the drive doesn't wait for them
    if (trialNext) { startTrial(trialNext); trialNext = 0; }
    if (raceNext) { startRace(raceNext); raceNext = null; }
    if (party.net.status === "on") enterParty();
    if (partyNext) { partyNext = false; if (party.net.status !== "on" || party.net.role === "host") { setPaused(true); menu.go("events"); menu.go("friends"); } showVoice(); }      // a guest drives off at once
  });
}

// Testing aid: open the page with #debug to reach the game state from the browser console.
if (location.hash === "#debug") window.__rfr = { rhythm, get matsNow() { return mats; }, film, toTalkies, raceTogether: raceAll, talkiesHere, get talkies() { return talkies; }, get lakesNow() { return lakes; }, get serpent() { return serpent; }, get gaze() { return gaze; }, camera, startView, lakeSky, pierNow: () => { const p = lakeNear(lakes, state.z, 1600); return p && pierOf(p, roadSpot); }, packs: () => packs, get mountains() { return mountains; }, get stars() { return stars; }, get skyDome() { return skyDome; }, get farShade() { return farShade; }, get composer() { return composer; }, get wetRoad() { return wetRoad; }, get sun() { return sun; }, get crowd() { return crowd; }, get between() { return between; }, wild: () => wild, setPhoto, photoLens, look, fine, heard, checkCollisions, lakes: () => lakes, togetherTo, landName: (z) => BIOMES[biomeIndex(z)].name, lakeWhy: (z) => ({ tunnel: tunnelAt(z, 74), cov: way.covered(z, 84), ford: way.ford(z), span: way.onSpan(z, 130), rough: way.rough(z), bend: way.bends(z), wide: wide(z), canal: way.canalWithin(z, -1, LAKE_HALF + 16), hilly: way.hilly(z), lakeL: P(z, 'lakeL'), kept: way.kept(z) }), lakeGround, fetchGreen, traffic, sendOncoming, fordSpeed, startAt, fallOf, goTo, settings, across, ground, landAt, roadY, roadX, wx, critters, RAIL, get chunks() { return chunks; }, get laying() { return laying; }, get way() { return way; }, get lay() { return lay; }, CARS, setCamera, state, hours, applyTime, readHours, mixLight, get nowT() { return nowT; }, physics, keys, updateCrowd, updateReflections, updateChunks, updateTraffic, look, songs, harm, pace, damagePlayer, mend, settleWeather, updateWeather, packPreview, garage, get previews() { return previews; },  get rainFx() { return rainFx; }, get clouds() { return clouds; }, critters, updateCritters, landAt, roadX, roadY, RAIL, get journey() { return journey; }, get car() { return car; }, get composer() { return composer; }, get wild() { return wild; }, packs, BIOMES, renderer, menu, inspect, garage, wetRoad, get railOpen() { return railOpen; }, chooseCar, setCarColor, setCarFinish, startTrial, race, party, friends, startRace, setPhoto, perf, togglePart, updateParts, updateCritters, across, tunnelAt, checkRails, wreckTraffic, resetToRoad, updateChunks, physics, updateTraffic, checkCollisions, repairAll, wreckPlayer, foxes, critters, roadX, roadY, roadYaw, LANE, CARS, wx, WEATHERS, setRoute, setCar, settings, applyTime, applyQuality, mirror, drawCluster, box, lamps, updateHud, updateLamps, signal, fx, updateTyreEffects, physics, keys, state, pieces, resetToRoad, placeCar, placeCamera, updateChunks, updateTraffic, biomeIndex, traffic, chunks,
  get renderer() { return renderer; }, get scene() { return scene; }, get camera() { return camera; } };

applyHud();
const playBtn = $("playBtn");
let fullHere = FULL_DETAIL;                // full detail is offered only where its large models are actually present
if (!FULL_DETAIL) fetch(MODEL_DIR + "polyhaven/pine_tree_01/pine_tree_01.gltf", { method: "HEAD" }).then((r) => { fullHere = r.ok; }).catch(() => {});
window.RFR_LOADING = true;   // tells the page the engine arrived, so it doesn't show the "couldn't load" message
/* Loading: the world starts downloading as soon as the page opens. Pressing Play shows the loading screen (slideshow and
   loading bar) until it is ready, then the drive starts by itself. */
let modelsReady = false, wantPlay = false, shownAt = 0;
function showProgress(p) {
  $("loadFill").style.width = p + "%";
  $("loadPct").textContent = Math.round(p) + "%";
  $("loadText").textContent = share.files < 1 ? "Loading the world…" : p < 100 ? "Building the road…" : "Starting the engine…";
}
if (settings.route !== "all") takeRoute(settings.route);      // so the right landscape is loaded first
const share = { files: 0, built: 0 };                                                            // never run backwards
const showShare = () => showProgress(share.files * 60 + share.built * 25);
/** Lets the screen draw between two steps of the building. */
const breathe = () => new Promise((go) => { const t = setTimeout(go, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); go(); }, 0)); });
const buildStep = (k) => { share.built = Math.max(share.built, k); showShare(); return breathe(); };
/** Opened from a friend's link: joining takes a second or two and goes first, for the loading keeps the device too busy to hear the answer. */
async function joinFirst() {
  if (cleanCode(new URLSearchParams(location.search).get("join")).length !== 6) return;
  const t = performance.now(), free = () => (party.net.status === "on" ? voice.state(0) === "connected" || performance.now() - t > 5000 : party.net.status === "off" || performance.now() - t > 10000);
  do await new Promise((go) => setTimeout(go, 50)); while (!free());
}
joinFirst().then(() => loadModels((done, total) => { share.files = Math.max(share.files, Math.min(1, done / total)); showShare(); }))
  .then(() => PACKED || shrinkTextures().catch((e) => console.warn("Couldn't shrink textures", e)))
  .then(() => { modelsReady = true; share.files = 1; showShare(); if (wantPlay) finishLoading(); })
  .catch((err) => {
    console.error(err);
    $("loadText").textContent = "Couldn't load the 3D models. Check your connection and reload.";
    $("loadMsg").textContent = "Couldn't load the 3D models. Check your connection and reload.";
  });
/** Journey starts in a car from its garage. */
function firstCar() {
  if (settings.mode === "journey") {
    let owned = [];
    try { owned = JSON.parse(localStorage.getItem("rfr-journey") || "{}").cars || []; } catch {}
    const m = CARS[state.carIdx]?.model, starter = CARS.findIndex((c) => c.model === "rear-engine-sports-coupe");
    if (starter >= 0 && m !== "rear-engine-sports-coupe" && !owned.includes(m) && !m?.startsWith("own:")) state.carIdx = starter;
  }
  if (!CARS[state.carIdx]) state.carIdx = 0;
}
function finishLoading() {
  firstCar();
  const want = CARS[state.carIdx];                     // a car picked on the welcome screen: fetch it before the drive starts
  if (want && !templates[want.model] && !finishLoading.fetching) {
    finishLoading.fetching = true;
    $("loadText").textContent = "Loading your car…";
    const go = () => finishLoading();
    return loadCarModel(want.model).then(go, go);
  }
  const wait = Math.max(0, 1600 - (performance.now() - shownAt));   // let the first slide be seen
  setTimeout(async () => {
    try {
      if (building?.failed) { if (renderer) return location.reload(); building = null; }           // "Try again"
      await (building ||= build(buildStep));
      if (car && CARS[state.carIdx].model !== car.userData.spec.model) setCar(state.carIdx);
      await Promise.race([treesNear, new Promise((r) => setTimeout(r, 1500))]);                       // a quick device has them all by now
      await begin((k) => { showProgress(85 + 15 * k); return breathe(); });
      showProgress(100);
    }
    catch (err) {
      console.error(err);
      building = Object.assign(Promise.reject(err), { failed: true }); building.catch(() => {});
      renderer?.domElement.remove();                      // a half-made picture would only get in the way of the next try
      $("loader").hidden = true; $("poster").hidden = false; wantPlay = false;
      $("loadMsg").textContent = whyNo3D();
      playBtn.querySelector(".m-label").textContent = "Try again";
      return;
    }
    const L = $("loader");
    L.classList.add("done");                               // fade the loading screen away over the first view of the road
    setTimeout(() => { L.hidden = true; L.classList.remove("done"); }, 700); setTimeout(fetchGreen, 1200); setTimeout(() => startPreviews().quick(false, OWN_CARS.size > 2), 1500);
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
  fullScreen.enter();
  menu.close();
  wantPlay = true; shownAt = performance.now();
  $("loadMsg").textContent = "";
  $("loader").hidden = false;
  window.RFR_startSlides?.();
  if (modelsReady) finishLoading();
});
if (sessionStorage.getItem("rfr-goon")) { sessionStorage.removeItem("rfr-goon"); playBtn.click(); }      // it was loading when the graphics gave up: no second press of Play
// The game starts after loading, not on the click itself, so the browser may hold the sound back: let it play at the first key or touch.
const wakeSound = () => { voice.wake(); film.wake(); if (sound.ctx && sound.ctx.state === "suspended") sound.ctx.resume(); };
addEventListener("keydown", wakeSound, true); addEventListener("pointerdown", wakeSound, true);
{ const code = cleanCode(new URLSearchParams(location.search).get("join")); if (code.length === 6) { openParty(code); addEventListener("pointerup", () => fullScreen.enter(), { once: true }); } }      // opened from a friend's link: joined at once, while everything loads
