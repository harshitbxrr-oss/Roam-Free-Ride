// Reads the small copies of the scenery, ground pictures and sky in models/packed/ (made by tools/pack.js), and draws the far trees.
import * as THREE from "three";
import { linked } from "./linked.js";
import { openPack, unpackShapes } from "./shapes.js";
import { cutBlack } from "./black.js";
import { inTurn } from "./turns.js";

const DIR = "models/packed/", utf8 = new TextDecoder();
export const canUnpack = () => typeof DecompressionStream === "function" && typeof createImageBitmap === "function";
export const pause = () => new Promise((go) => setTimeout(go, 0));
/** later: files that others should overtake, as the building can start without them. */
const get = async (name, later) => { const b = await grab(name, later); return { arrayBuffer: async () => b, json: async () => JSON.parse(utf8.decode(b)) }; };
const nap = (ms) => new Promise((go) => setTimeout(go, ms));
/** Runs ask(0); when that fails, or has not answered within a while, runs it anew. The first good answer counts. */
export const again = (ask, tries = 4, patience = 40000) => new Promise((ok, no) => {
  let n = 0, open = 0, done = false;
  const go = () => {
    if (done || n >= tries) return;
    const mine = n++; let passed = false; open++;
    const next = () => { if (!passed) { passed = true; go(); } }, t = setTimeout(next, patience);
    Promise.resolve(mine).then(ask).then((v) => { done = true; clearTimeout(t); ok(v); }, async (e) => { clearTimeout(t); open--; if (n >= tries) { if (!open) no(e); return; } await nap(500 * (mine + 1)); next(); });
  };
  go();
});
/** One file, however bad the connection: a line that has gone quiet, or a device short of memory for a moment, is tried again. */
let came = 0;                                                    // how many pieces of any file have come in
async function grab(name, later) {
  for (let n = 0; ; n++) {
    const stop = new AbortController(); let own = 0, all = 0, seen = came, begun = false;                                    // seconds without news; counted in ticks, so a moment when the device was busy is no silence
    const watch = setInterval(() => { own++; all++; if (came !== seen) { seen = came; all = 0; } if (all > 12 || own > (begun ? 60 : 180)) stop.abort(); }, 1000);
    try {
      const r = await fetch(DIR + name, { priority: later && !n ? "low" : "high", signal: stop.signal, cache: n > 1 ? "reload" : "default" });
      if (!r.ok) { const e = new Error(name + " " + r.status); e.gone = r.status === 404; throw e; }
      const parts = [], from = r.body.getReader(); let size = 0; begun = true; own = 0;      // before that it may only be waiting its turn on a slow line
      for (;;) { const { done, value } = await from.read(); own = 0; came++; if (done) break; parts.push(value); size += value.length; }
      const whole = new Uint8Array(size); let at = 0; for (const p of parts) { whole.set(p, at); at += p.length; }
      return whole.buffer;
    } catch (e) { if (e.gone || n >= 5) throw e; await nap(400 * 2 ** n); } finally { clearInterval(watch); }
  }
}
const fetchBytes = async (name) => (await get(name, name !== "sky.rfr")).arrayBuffer();
/** Files asked for ahead of time, so that they arrive side by side while the ones before them are still being unpacked. */
const asked = new Map();
export async function askFor(ids) {
  const first = await inTwoGoes();
  for (const id of ids) { const name = id + (first.has(id) ? "-first.rfr" : ".rfr"); if (asked.has(name)) continue; const p = fetchBytes(name); p.catch(() => {}); asked.set(name, p); }
}
const bytesOf = (name) => { const early = asked.get(name); asked.delete(name); return early ? early.catch(() => fetchBytes(name)) : fetchBytes(name); };
/* The workers beside the game. Where one can't be had, the game opens the files itself. */
let helpers = null, jobs = 0; const waiting = new Map();
async function helper() {
  helpers ||= Promise.all(Array.from({ length: (navigator.hardwareConcurrency || 2) > 3 && (navigator.deviceMemory || 4) > 4 && localStorage.getItem("rfr-lowmem") !== "1" ? 2 : 1 }, async () => {
    const w = new Worker(await linked(new URL("./treeworker.js", import.meta.url).href), { type: "module" });
    w.onmessage = ({ data }) => { const j = waiting.get(data.id); waiting.delete(data.id); data.p ? j?.ok(data.p) : j?.no(new Error(data.error)); };
    w.onerror = (e) => { helpers = Promise.resolve([]); for (const j of waiting.values()) j.no(new Error(e.message || "worker")); waiting.clear(); };
    return w;
  })).catch(() => []);
  const all = await helpers; return all[jobs % (all.length || 1)];
}
async function opened(name, skip, cells, rank = 1) {
  let b = await bytesOf(name); const w = window.RFR_FILES ? null : await helper();
  if (w) try {      // the file itself goes over to the worker, not a second copy of it: the memory is needed for the drive
    const id = ++jobs; return await inTurn(rank, async () => unpackShapes(await new Promise((ok, no) => { waiting.set(id, { ok, no }); w.postMessage({ id, b, skip, cells }, [b]); })));
  } catch (e) { console.warn("Opened inside the game instead:", name, e.message); if (!b.byteLength) b = await fetchBytes(name); }
  return openPack(new Uint8Array(b), skip, cells);
}
export async function unpack(name) {
  const b = new Uint8Array(await bytesOf(name));
  if (b[0] !== 31 || b[1] !== 139) return b;                             // the server already undid the squeezing
  return new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
}
/** The picture is only needed until it is on the graphics chip; letting go of it then frees a few MB each. */
const letGo = (img) => () => setTimeout(() => img.close?.(), 0);
async function bitmap(bytes, max, flip, rank = 1) {
  for (let n = 0; ; n++) try { return await inTurn(rank, () => decode(bytes, max, flip)); } catch (e) { if (n >= 4) throw e; await nap(500 * 2 ** n); }      // no memory for it just now: a moment later there is
}
async function decode(bytes, max, flip) {
  const o = { premultiplyAlpha: "none", colorSpaceConversion: "none", imageOrientation: flip ? "flipY" : "from-image" };
  let b = await createImageBitmap(new Blob([bytes], { type: "image/webp" }), o);
  const k = max / Math.max(b.width, b.height);
  if (k < 1) { const s = await createImageBitmap(b, { ...o, imageOrientation: "from-image", resizeWidth: Math.round(b.width * k), resizeHeight: Math.round(b.height * k), resizeQuality: "high" }); b.close(); b = s; }
  return b;
}
/** Leaves whose pictures came with black round them instead of clear: that black is cut away. (Measured: these show it on 5 to 72 % of their leaves.) */
const BLACK = new Set(["celandine_01", "dandelion_01", "fir_sapling_medium", "flower_empodium", "flower_stinkkruid", "flower_ursinia", "jacaranda_tree", "moss_01", "nettle_plant", "othonna_cerarioides", "searsia_burchellii", "searsia_lucida", "wild_rooibos_bush"]);
/** Done beside the game where possible: every dot of the picture is looked at, which would hold up the drive. */
async function clearBlack(img) {
  const w = window.RFR_FILES ? null : await helper();
  if (w) try { const id = ++jobs; return await new Promise((ok, no) => { waiting.set(id, { ok, no }); w.postMessage({ id, black: img }); }); } catch (e) { console.warn("Cut out inside the game instead:", e.message); }
  return cutBlack(img);
}
const dots = {};
function dot(r, g, b, colour) {
  const key = [r, g, b, !!colour].join(); if (dots[key]) return dots[key];
  const t = dots[key] = new THREE.DataTexture(new Uint8Array([r, g, b, 255]), 1, 1); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; return t;
}
/** One scenery model: its separate pieces, each standing on y = 0 at x = z = 0. */
/** The heaviest plants and rocks come in two goes: first a file without the finest details (under 2 or 6 cm, or with fewer but larger leaves), then every detail
    (readFine) as soon as the start screen is up. The list of those is made by tools/pack.js. */
let twoGoes = null;
const inTwoGoes = () => (twoGoes ||= get("first.json").then((r) => r.json()).then((l) => new Set(l)).catch(() => new Set()));
export async function readFine(id, pieces) {
  const all = pieces.flatMap((p) => p.parts), changed = [], { parts } = await opened(id + ".rfr", all.map((p) => !!p.whole), all.map((p) => p.cell || 0), 4);
  parts.forEach((x, k) => {
    if (!x) return;
    const part = all[k], cell = part.cell, from = part.shapes;
    part.shapes = x.light ? x.list : [...x.list, ...(cell ? [[part.geo, cell], ...from.filter((s) => s[1] > cell)] : [])]; part.geo = x.list[0][0]; part.whole = true; changed.push(part);
  });
  return changed;
}
export async function readModel(id, { big, small, aniso, glow }) {
  const first = (await inTwoGoes()).has(id), { head, parts, pics: b } = await opened(id + (first ? "-first.rfr" : ".rfr"));
  let at = 0;
  const size = head.images.map(() => small);
  for (const m of head.mats) if (m.map) size[m.map.i] = big;
  const pics = await Promise.all(head.images.map((n, i) => bitmap(b.subarray(at, at += n), size[i])));
  const cuts = new Map(); if (BLACK.has(id)) for (const m of head.mats) if (m.cut && m.map) { if (!cuts.has(m.map.i)) cuts.set(m.map.i, await inTurn(1, () => clearBlack(pics[m.map.i]))); m.solid = 0; }
  const made = new Map(), tex = (t, colour, cut) => {
    if (!t) return null;
    const key = JSON.stringify(t) + !!colour + !!cut; if (made.has(key)) return made.get(key);
    const x = new THREE.Texture(cut || pics[t.i]); x.flipY = false; x.wrapS = t.ws; x.wrapT = t.wt; x.anisotropy = colour ? aniso : Math.min(aniso, 4);
    if (colour) x.colorSpace = THREE.SRGBColorSpace;
    if (t.o) { x.offset.fromArray(t.o); x.repeat.fromArray(t.r); x.rotation = t.a; }
    x.onUpdate = letGo(cut || pics[t.i]); x.needsUpdate = true; made.set(key, x); return x;
  };
  const mats = head.mats.map((m) => {
    if (m.glow) return glow;
    const x = new THREE.MeshPhysicalMaterial(m.phys ? { ior: m.ior, specularIntensity: m.spec } : {});
    if (m.phys) x.specularColor.fromArray(m.specCol);
    x.name = m.name; x.color.fromArray(m.c); x.roughness = m.r; x.metalness = m.m; x.side = m.cut ? THREE.DoubleSide : m.side; x.normalScale.fromArray(m.ns);
    if (m.cut && !m.solid) x.alphaTest = cuts.size ? 0.33 : 0.5;
    // A picture that is missing is replaced by one plain dot: the look is the same, and all scenery can share the same few programs,
    // which the graphics chip needs a good half second each to prepare.
    x.map = tex(m.map, true, m.cut && cuts.get(m.map?.i)) || dot(255, 255, 255, true); x.normalMap = tex(m.nor) || dot(128, 128, 255); x.roughnessMap = tex(m.rough) || dot(255, 255, 255); x.metalnessMap = tex(m.metal) || dot(255, 255, 255); x.aoMap = tex(m.ao) || dot(255, 255, 255);
    return x;
  });
  let k = 0;
  return head.pieces.map((list) => ({ first, parts: list.map((p) => ({ shapes: parts[k].list, geo: parts[k++].list[0][0], mat: mats[p.m], whole: !first || !!p.whole, cell: p.cell })) }));
}
const nextPicture = () => new Promise((go) => { const t = setTimeout(go, 120); requestAnimationFrame(() => setTimeout(() => { clearTimeout(t); go(); }, 0)); });
/** Hands a picture to the graphics chip. A large one (4096 dots across take a whole second in one go) goes over in strips, a few milliseconds of
    them between two frames; it ends up there dot for dot the same. Only for a picture that nothing on the screen is using yet. */
export async function handOver(renderer, t) {
  const im = t.image, P = renderer.properties, gl = renderer.getContext();
  if (!(im instanceof ImageBitmap) || im.width * im.height < 1.5e6 || t.flipY || t.format !== THREE.RGBAFormat || t.type !== THREE.UnsignedByteType || t.mipmaps.length || P.get(t.source).__version !== undefined) { renderer.initTexture(t); return; }
  const told = t.onUpdate; t.onUpdate = null; t.source.dataReady = false;
  try { renderer.initTexture(t); } finally { t.source.dataReady = true; t.onUpdate = told; }      // makes room for it, still empty
  const own = P.get(t).__webglTexture; let y = 0, rows = 32, dear = 0;
  while (y < im.height) {
    const began = performance.now(); let sent = 0;
    renderer.state.bindTexture(gl.TEXTURE_2D, own);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, t.premultiplyAlpha); gl.pixelStorei(gl.UNPACK_ALIGNMENT, t.unpackAlignment); gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL, gl.NONE);
    do {
      const h = Math.min(rows, im.height - y), at = performance.now(); sent += h * im.width * 4; gl.pixelStorei(gl.UNPACK_SKIP_ROWS, y);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, y, im.width, h, gl.RGBA, gl.UNSIGNED_BYTE, im); y += h;
      const took = performance.now() - at; dear = took > 120 ? dear + 1 : 0; rows = dear > 3 ? im.height : Math.max(16, Math.min(256, Math.round(rows * 8 / Math.max(2, took))));      // (where every strip costs as much as the whole, the rest goes at once; a single slow one only means that the chip was busy)
    } while (y < im.height && performance.now() - began < 8 && sent < 2.5e6);      // (and no more than so many bytes: the calls come back at once, but the chip has to take them all in before the next picture)
    gl.pixelStorei(gl.UNPACK_SKIP_ROWS, 0);
    if (y < im.height) await nextPicture();
  }
  renderer.state.bindTexture(gl.TEXTURE_2D, own); if (t.generateMipmaps) gl.generateMipmap(gl.TEXTURE_2D);
  told?.(t);
}
/** Puts a sharper picture in place of the one that is on show: it is handed over first, then the two change places. */
async function changePicture(renderer, t, im) {
  const n = t.clone(), was = t.image; n.source = new THREE.Source(im); n.needsUpdate = true;
  await handOver(renderer, n); t.dispose(); t.source = n.source; t.version++; renderer.initTexture(t); n.dispose(); was.close?.();
}
/** A ground, road or wall picture. */
export function readTexture(name, max) {
  const t = new THREE.Texture(null);                       // usable at once; its picture follows
  t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16;
  const read = async (file) => bitmap(await (await get(file, true)).arrayBuffer(), max, true, 1);
  t.userData.ready = (async () => {
    const first = (await inTwoGoes()).has(name); t.image = await read(name + (first ? "-first.webp" : ".webp")); t.needsUpdate = true;
    if (first && max > t.image.width) fuller.push(async (renderer) => changePicture(renderer, t, await read(name + ".webp")));
  })();
  return t;
}
/** The large ground pictures come at half size first; each of these fetches one at its full size. */
export const fuller = [];
/** The evening sky, already turned so its sun stands ahead of the road. Colours and brightness are stored apart; here they are put together again. */
export async function readSky() {
  const b = await unpack("sky.rfr"), v = new DataView(b.buffer, b.byteOffset), hl = v.getUint32(0, true), h = JSON.parse(utf8.decode(b.subarray(4, 4 + hl))), { W, H, B } = h, q = W / B + 1, n = q * (H / B + 1), half = h.raw.length * B * B * 3;
  let at = 4 + hl;
  const grid = new Float32Array(b.slice(at, at += n * 4).buffer), raw = new Uint16Array(b.slice(at, at += half * 2).buffer), pic = await createImageBitmap(new Blob([b.subarray(at)], { type: "image/webp" }), { colorSpaceConversion: "none" });
  const lin = new Float32Array(256); for (let i = 0; i < 256; i++) { const s = i / 255; lin[i] = s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; }
  // four bytes a point (nine bits each for red, green and blue, and a shared scale): half the memory of the usual way
  const data = new Uint32Array(W * H), STEP = 256, c = new OffscreenCanvas(W, STEP), g = c.getContext("2d", { willReadFrequently: true });
  const pow = new Float64Array(32); for (let e = 0; e < 32; e++) pow[e] = 2 ** (24 - e);
  const pack = (r, gr, bl) => { const m = Math.max(r, gr, bl, 1e-9), e = Math.min(31, Math.max(0, 16 + Math.floor(Math.log2(m)))), s = pow[e], j = (x) => Math.min(511, x * s + 0.5 | 0); return (e << 27 | j(bl) << 18 | j(gr) << 9 | j(r)) >>> 0; };
  for (let y0 = 0; y0 < H; y0 += STEP) {
    g.drawImage(pic, 0, y0, W, STEP, 0, 0, W, STEP);
    const px = g.getImageData(0, 0, W, STEP).data;
    for (let y = 0; y < STEP; y++) {
      const gy = (y0 + y) / B, r = gy | 0, t = gy - r, to = (H - 1 - y0 - y) * W;         // stored foot first, as the graphics chip wants it
      for (let gx = 0; gx < q - 1; gx++) {
        const a = grid[r * q + gx] * (1 - t) + grid[(r + 1) * q + gx] * t, d = ((grid[r * q + gx + 1] * (1 - t) + grid[(r + 1) * q + gx + 1] * t) - a) / B;
        for (let x = 0; x < B; x++) { const X = gx * B + x, i = (y * W + X) * 4, M = a + d * x; data[to + X] = pack(lin[px[i]] * M, lin[px[i + 1]] * M, lin[px[i + 2]] * M); }
      }
    }
    await pause();
  }
  pic.close();
  h.raw.forEach((k, j) => { const f = THREE.DataUtils.fromHalfFloat, ty = (k / (q - 1) | 0) * B, tx = k % (q - 1) * B; for (let y = 0; y < B; y++) for (let x = 0; x < B; x++) { const i = (j * B * B + y * B + x) * 3; data[(H - 1 - ty - y) * W + tx + x] = pack(f(raw[i]), f(raw[i + 1]), f(raw[i + 2])); } });
  const tex = new THREE.DataTexture(data, W, H, THREE.RGBFormat, THREE.UnsignedInt5999Type, THREE.EquirectangularReflectionMapping, THREE.RepeatWrapping, THREE.ClampToEdgeWrapping, THREE.LinearFilter, THREE.LinearFilter);
  tex.internalFormat = "RGB9_E5"; tex.colorSpace = THREE.LinearSRGBColorSpace; tex.needsUpdate = true;
  return { tex, by: h.by, H, sum: h.sum };
}
/** The far trees: one sheet with a picture of every tree, and one drawing order for a whole stretch of forest. */
export async function readCards() {
  const [list, pic] = await Promise.all([get("cards.json").then((r) => r.json()), get("cards.webp").then((r) => r.arrayBuffer()).then((b) => bitmap(b, 1e9))]);
  const map = new THREE.Texture(pic); map.flipY = false; map.anisotropy = 4; map.onUpdate = letGo(pic); map.needsUpdate = true;
  return { list, map };
}
// Thin mist pales a far thing only so far: fully faded, a bush or a rock would stand white against the dark mountains. Real fog (dense) still hides everything.
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace("gl_FragColor.rgb = mix(", "fogFactor = min( fogFactor, clamp( fogDensity * fogDensity * 25000.0, 0.2, 1.0 ) );\n\tgl_FragColor.rgb = mix(");
const CARD = `attribute vec4 card; attribute vec2 big;\n`;
const cardSize = "transformed.x *= big.x; transformed.z *= big.x; transformed.y *= big.y;";
export function cardMaterials(map, wind, gust) {
  const mat = new THREE.MeshBasicMaterial({ map, alphaTest: 0.45, side: THREE.DoubleSide });
  mat.onBeforeCompile = (sh) => {
    // mist only pales a far tree so far: fully faded it would stand white against the dark hills behind it
    sh.fragmentShader = sh.fragmentShader.replace("#include <fog_fragment>", THREE.ShaderChunk.fog_fragment.replace("gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, fogFactor );", "gl_FragColor.rgb = mix( gl_FragColor.rgb, fogColor, min( fogFactor, min( 0.4, fogDensity * 80.0 ) ) );"));
    sh.uniforms.uWind = wind; sh.uniforms.uGust = gust;
    sh.vertexShader = "uniform float uWind, uGust;\n" + CARD + sh.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = card.xy + uv * card.zw;").replace("#include <begin_vertex>", `#include <begin_vertex>
      ${cardSize}
      vec2 at = vec2(instanceMatrix[3].x, instanceMatrix[3].z);
      float k = 0.0;      // trees stand still
      transformed.x += sin(uWind * 1.1 + at.x * 0.07 + at.y * 0.05) * k; transformed.z += cos(uWind * 0.9 + at.y * 0.06) * k * 0.6;`);
  };
  const shade = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map, alphaTest: 0.45, side: THREE.DoubleSide });
  shade.onBeforeCompile = (sh) => { sh.vertexShader = CARD + sh.vertexShader.replace("#include <uv_vertex>", "#include <uv_vertex>\nvMapUv = card.xy + uv * card.zw;").replace("#include <begin_vertex>", `#include <begin_vertex>\n${cardSize}`); };
  return { mat, shade };
}
const POS = [-1, 1, 0, 1, 1, 0, -1, 0, 0, 1, 0, 0, 0, 1, 1, 0, 1, -1, 0, 0, 1, 0, 0, -1], UV = [0, 1, 1, 1, 0, 0, 1, 0, 0, 1, 1, 1, 0, 0, 1, 0], IDX = [0, 2, 1, 2, 3, 1, 4, 6, 5, 6, 7, 5];
/** Trees whose leaves have a colour of their own: an instance colour of 4 and more is that colour plus 4. Only what is green in the picture is painted, light and
    shade kept, so trunks and branches stay as they are. */
THREE.ShaderChunk.color_fragment = `
#ifdef USE_COLOR
  if ( vColor.r >= 3.9 ) {
    vec3 own = diffuseColor.rgb; float day = min( 1.0, max( diffuse.r, max( diffuse.g, diffuse.b ) ) ), lum = dot( own, vec3( 0.3, 0.6, 0.1 ) ), green = smoothstep( -0.06, 0.05, min( own.g - own.b * 1.05, own.g - own.r * 0.94 ) / max( own.g, 0.002 ) );
    diffuseColor.rgb = mix( own, ( vColor.rgb - 4.0 ) * min( 1.25 * day, 0.3 * day + lum * 7.0 ), green );      // (day: how light it is, so that they don't shine in the dark)
  } else {
` + THREE.ShaderChunk.color_fragment + `
  }
#endif`;
/** A stretch of forest. trees: [card, matrix, colour]. */
export function forest(trees, mats, shadow) {
  trees.sort((a, b) => b[1].elements[14] - a[1].elements[14]);                              // nearest first, so what hides behind them isn't worked out
  const n = trees.length, g = new THREE.BufferGeometry(), card = new Float32Array(n * 4), big = new Float32Array(n * 2);
  g.setAttribute("position", new THREE.Float32BufferAttribute(POS, 3)); g.setAttribute("uv", new THREE.Float32BufferAttribute(UV, 2)); g.setIndex(IDX);
  const im = new THREE.InstancedMesh(g, mats.mat, n), box = new THREE.Box3(), v = new THREE.Vector3();
  trees.forEach(([c, m, colour], i) => {
    card.set(c.uv, i * 4); big[i * 2] = c.hw; big[i * 2 + 1] = c.h; im.setMatrixAt(i, m); im.setColorAt(i, colour);
    const r = Math.max(c.hw, c.h) * 1.5, e = m.elements; box.expandByPoint(v.set(e[12] - r, e[13], e[14] - r)); box.expandByPoint(v.set(e[12] + r, e[13] + r, e[14] + r));
  });
  g.setAttribute("card", new THREE.InstancedBufferAttribute(card, 4)); g.setAttribute("big", new THREE.InstancedBufferAttribute(big, 2));
  im.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); im.renderOrder = 3; im.castShadow = shadow; if (shadow) im.customDepthMaterial = mats.shade;
  return im;
}

/* ---- many copies ---- */
const MANY_SHADE = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });      // for many copies at once: sharing it with single things would have its program looked up again and again
/** All loose scenery along the road. Each copy is drawn in the coarsest shape whose details are smaller than a dot on the screen from where
    you are, and every copy of the same shape in one go. */
const grow = (s) => { if ((s.n + 1) * 16 > s.m.length) { const more = Math.max(8, s.n * 2), m = new Float32Array(more * 16), c = new Float32Array(more * 3); m.set(s.m); if (s.c) c.set(s.c); s.m = m; s.c = c; } };
/** Whether these copies differ from the ones the graphics chip was last given (if not, they needn't be sent again). */
function moved(s) {
  const n = s.n * 16; let same = s.sentN === s.n && s.sent?.length === s.m.length;
  if (same) for (let i = 0; i < n; i++) if (s.sent[i] !== s.m[i]) { same = false; break; }
  if (same) return false;
  if (s.sent?.length !== s.m.length) s.sent = new Float32Array(s.m.length);
  s.sent.set(s.m.subarray(0, n)); s.sentN = s.n; return true;
}
export class Crowd {
  constructor(scene) { this.scene = scene; this.pools = new Map(); this.sight = new THREE.Frustum(); this.ball = new THREE.Sphere(); this.m = new THREE.Matrix4(); this.shades = new Map(); this.fine = 1; }
  /** A part has got new shapes: its copies are set out afresh with the next picture. */
  forget(part) { for (const s of this.pools.get(part) || []) if (s.mesh) { this.scene.remove(s.mesh); s.mesh.dispose(); } this.pools.delete(part); }
  /** What throws shadows: the copies within the shadows' reach, in the coarsest shape a shadow's edge can still tell. These are only there while the shadows are drawn. */
  shade(t, shapes, reach, cx, cy, cz) {
    let s = this.shades.get(t.part);
    if (!s || s.shapes !== shapes) { if (s?.mesh) { this.scene.remove(s.mesh); s.mesh.dispose(); } let k = shapes.length - 1; while (k && shapes[k][1] > (t.exact ? 0.03 : 0.12)) k--; this.shades.set(t.part, s = { shapes, geo: shapes[k][0], n: 0, m: new Float32Array(0), mesh: null }); }
    for (let j = 0; j < t.n; j++) {
      const o = j * 16, M = t.m, size = Math.hypot(M[o], M[o + 1], M[o + 2]);
      if (Math.hypot(M[o + 12] - cx, M[o + 13] - cy, M[o + 14] - cz) - reach * size > 72) continue;
      if ((s.n + 1) * 16 > s.m.length) { const m = new Float32Array(Math.max(8, s.n * 2) * 16); m.set(s.m); s.m = m; }
      for (let i = 0; i < 16; i++) s.m[s.n * 16 + i] = M[o + i]; s.n++;
    }
    if (s.n && s.mesh?.instanceMatrix.array !== s.m) {
      if (s.mesh) { this.scene.remove(s.mesh); s.mesh.dispose(); }
      const im = s.mesh = new THREE.InstancedMesh(s.geo, t.part.mat, 0); im.instanceMatrix = new THREE.InstancedBufferAttribute(s.m, 16); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      im.frustumCulled = false; im.castShadow = true; im.matrixAutoUpdate = false; im.visible = false; if (!t.part.mat.alphaTest) im.customDepthMaterial = MANY_SHADE; if (t.low) im.layers.set(1); this.scene.add(im);
    }
  }
  /** The same for the far shadows: every copy round `p`, in its coarsest shape. Gives the meshes (they belong to no scene). */
  farShades(groups, p, reach_) {
    const F = this.far ||= new Map(), out = []; for (const s of F.values()) s.n = 0;
    for (const things of groups) for (const t of things) {
      if (!t.shadow || t.low) continue; const shapes = t.part.shapes; let s = F.get(t.part); if (!s || s.shapes !== shapes) { s?.mesh?.dispose(); F.set(t.part, s = { shapes, geo: shapes.at(-1)[0], n: 0, m: new Float32Array(0), mesh: null, mat: t.part.mat }); }
      const ball = t.part.geo.boundingSphere || (t.part.geo.computeBoundingSphere(), t.part.geo.boundingSphere), tall = ball.center.length() + ball.radius;
      for (let j = 0; j < t.n; j++) {
        const o = j * 16, M = t.m; if (Math.abs(M[o + 12] - p.x) > reach_ || Math.abs(M[o + 14] - p.z) > reach_ || tall * Math.hypot(M[o], M[o + 1], M[o + 2]) < 0.9) continue;      // (what is lower than a dot of it can't be told)
        if ((s.n + 1) * 16 > s.m.length) { const m = new Float32Array(Math.max(16, s.n * 2) * 16); m.set(s.m); s.m = m; } for (let i = 0; i < 16; i++) s.m[s.n * 16 + i] = M[o + i]; s.n++;
      }
    }
    for (const s of F.values()) {
      if (!s.n) continue;
      if (s.mesh?.instanceMatrix.array !== s.m) { s.mesh?.dispose(); const im = s.mesh = new THREE.InstancedMesh(s.geo, s.mat, 0); im.instanceMatrix = new THREE.InstancedBufferAttribute(s.m, 16); im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.frustumCulled = false; im.castShadow = true; im.matrixAutoUpdate = false; if (!s.mat.alphaTest) im.customDepthMaterial = MANY_SHADE; }
      s.mesh.count = s.n; s.mesh.instanceMatrix.needsUpdate = true; out.push(s.mesh);
    }
    return out;
  }
  /** Shows (or puts away) the shadow throwers. */
  shadows(on) { for (const s of this.shades.values()) if (s.mesh) s.mesh.visible = on && s.n > 0; }
  /** Puts in place what `camera` is about to see. groups: lists of { part, n, m: matrices, c: colours, low, shadow }. dots: how many dots a
      metre covers at one metre away. near: this is the main view, so what throws shadows is set out too. */
  update(camera, dots, groups, near = 0) {
    if (near) for (const s of this.shades.values()) s.n = 0;
    camera.updateMatrixWorld(); this.sight.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
    const cx = camera.matrixWorld.elements[12], cy = camera.matrixWorld.elements[13], cz = camera.matrixWorld.elements[14];
    for (const p of this.pools.values()) for (const s of p) s.n = 0;
    for (const things of groups) for (const t of things) {
      let pool = this.pools.get(t.part); if (pool && pool.shapes !== t.part.shapes) { this.forget(t.part); pool = null; }      // its finer shapes have just arrived
      if (!pool) { this.pools.set(t.part, pool = t.part.shapes.map(() => ({ n: 0, m: new Float32Array(0), c: null, mesh: null }))); pool.shapes = t.part.shapes; }
      const shapes = t.part.shapes, whole = t.part.geo.boundingSphere || (t.part.geo.computeBoundingSphere(), t.part.geo.boundingSphere), reach = whole.center.length() + whole.radius;
      for (let j = 0; j < t.n; j++) {
        const o = j * 16, M = t.m, size = Math.hypot(M[o], M[o + 1], M[o + 2]), whole = Math.hypot(M[o + 12] - cx, M[o + 13] - cy, M[o + 14] - cz), d = Math.max(1, whole - reach * size * 0.5);
        this.ball.center.set(M[o + 12], M[o + 13], M[o + 14]); this.ball.radius = reach * size; if (!this.sight.intersectsSphere(this.ball)) continue;
        let k = shapes.length - 1; while (k && shapes[k][1] * size * dots * (t.exact ? this.fine : 1) > d) k--;
        const s = pool[k];
        grow(s);
        for (let i = 0; i < 16; i++) s.m[s.n * 16 + i] = M[o + i];
        for (let i = 0; i < 3; i++) s.c[s.n * 3 + i] = t.c[j * 3 + i];
        s.n++;
      }
      pool.like = t;
      if (near && t.shadow) this.shade(t, shapes, reach, cx, cy, cz);
    }
    if (near) for (const s of this.shades.values()) { if (s.mesh) { s.mesh.count = s.n; if (moved(s)) s.mesh.instanceMatrix.needsUpdate = true; } }
    // a few copies are cheaper in one go in the finest shape any of them needs than in a go for each shape
    for (const pool of this.pools.values()) { const used = pool.filter((s) => s.n); if (used.length > 1) for (let k = pool.indexOf(used[0]) + 1, to = used[0]; k < pool.length; k++) {
      const s = pool[k]; if (!s.n) continue; if (s.n * (pool.like.part.shapes[pool.indexOf(to)][0].index.count - pool.like.part.shapes[k][0].index.count) > 8000) { to = s; continue; }
      for (let j = 0; j < s.n; j++) { grow(to); to.m.set(s.m.subarray(j * 16, j * 16 + 16), to.n * 16); to.c.set(s.c.subarray(j * 3, j * 3 + 3), to.n * 3); to.n++; }
      s.n = 0;
    } }
    for (const [part, pool] of this.pools) pool.forEach((s, k) => {
      if (!s.n) { if (s.mesh) s.mesh.visible = false; return; }
      if (!s.mesh || s.mesh.instanceMatrix.array !== s.m) {
        if (s.mesh) { this.scene.remove(s.mesh); s.mesh.dispose(); }
        const im = s.mesh = new THREE.InstancedMesh(part.shapes[k][0], part.mat, 0);
        im.instanceMatrix = new THREE.InstancedBufferAttribute(s.m, 16); im.instanceColor = new THREE.InstancedBufferAttribute(s.c, 3);
        im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.instanceColor.setUsage(THREE.DynamicDrawUsage);
        im.frustumCulled = false; im.receiveShadow = true; im.castShadow = false; im.matrixAutoUpdate = false; if (pool.like.low) im.layers.set(1);
        this.scene.add(im);
      }
      const im = s.mesh; im.visible = true; im.count = s.n; if (moved(s)) im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true;
    });
  }
}
