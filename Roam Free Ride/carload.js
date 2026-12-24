// Your own cars, opened by carworker.js beside the game and put together again here.
import * as THREE from "three";
import { linked } from "./linked.js";
import { loadOwnModel, standCar, alphaOf, hasHoles, tyresOf } from "./mycars.js";

let working = true;
const stops = new Map();
/** Gives up a car that is still being opened: another one was chosen. */
export const dropOwn = (id) => stops.get(id)?.();

const picture = (url) => new Promise((ok, no) => { const i = new Image(); i.crossOrigin = "anonymous"; i.src = url; i.decode().then(() => ok(i), () => (i.naturalWidth ? ok(i) : no(new Error("picture")))); });
const open = async (i) => { if (!i) return null; if (i.bitmap) return i.bitmap; const u = i.blob ? URL.createObjectURL(i.blob) : i.url; try { return await picture(u); } catch { return null; } finally { if (i.blob) URL.revokeObjectURL(u); } };
async function unpack(d) {
  const images = await Promise.all(d.imgs.map(open));
  const sources = images.map((i) => new THREE.Source(i)), written = {}, texs = [];
  const fill = (o, props) => { for (const [k, v] of Object.entries(props)) { if (v.c) (o[k]?.isColor ? o[k] : (o[k] = new THREE.Color())).setRGB(...v.c, THREE.LinearSRGBColorSpace); else if (v.v) { if (o[k]?.fromArray) o[k].fromArray(v.v); else o[k] = new (v.v.length === 2 ? THREE.Vector2 : THREE.Vector3)(...v.v); } else if ("t" in v) o[k] = texs[v.t]; else o[k] = "o" in v ? v.o : v.p; } return o; };
  for (const t of d.texs) { const x = fill(new THREE.Texture(), t.props), i = t.image; if (i >= 0 && images[i]) { x.source = t.alpha ? (written[i] ||= alphaOf(new THREE.Texture(images[i])).source) : sources[i]; x.needsUpdate = true; } texs.push(x); }
  const mats = d.mats.map((m) => fill(new THREE[m.type](), m.props));
  const geos = d.geos.map((g) => { const b = new THREE.BufferGeometry(); for (const [k, a] of Object.entries(g.attrs)) b.setAttribute(k, new THREE.BufferAttribute(a.a, a.n, a.u)); if (g.index) b.setIndex(new THREE.BufferAttribute(g.index.a, g.index.n)); b.groups = g.groups; return b; });
  const node = (n) => { const o = n.mesh ? new THREE.Mesh(geos[n.geo], Array.isArray(n.mat) ? n.mat.map((i) => mats[i]) : mats[n.mat]) : new THREE.Group(); o.name = n.name; o.position.fromArray(n.at); o.quaternion.fromArray(n.turn); o.scale.fromArray(n.size); o.visible = n.visible; o.userData = n.user; for (const k of n.kids) o.add(node(k)); return o; };
  return node(d.root);
}
async function beside(base, spec) {
  const w = new Worker(await linked(new URL("./carworker.js", import.meta.url).href), { type: "module" });
  try {
    return await new Promise((ok, no) => {
      stops.set(spec.id, () => no(new Error("another car was chosen")));
      w.onmessage = async ({ data }) => (data.look ? w.postMessage({ holes: await Promise.all(data.look.map(async (i) => hasHoles({ image: await open(i) }))) }) : data.car ? ok(data.car) : no(new Error(data.error))); w.onerror = (e) => no(new Error(e.message || "worker"));
      w.postMessage({ base: new URL(base, location.href).href, spec: JSON.parse(JSON.stringify(spec)) });
    });
  } finally { stops.delete(spec.id); w.terminate(); }
}
/* The quick copy: what carworker.js makes of a car, kept in a file. The same car number for number (nothing is rounded, joined or left out); only the
   seconds of reading the maker's file are saved. The maker's file stays as it is and is still opened when the copy is missing or was made for
   another description of the car. (QUICK goes up when the way of writing changes; it is in the address too, so no browser keeps an old one.) Make it again after changing the car's line in cars.json, or how mycars.js or carworker.js read a car. */
const QUICK = 2, same = (spec) => { const { quick, ...rest } = spec; return JSON.stringify([QUICK, rest]); };
/** Makes the file. With #debug: (await import("./carload.js")).packOwn(folder, spec) */
export async function packOwn(base, spec) {
  const d = await beside(base, spec), at = new URL(base, location.href).href, parts = []; let n = 0;
  if (d.imgs.some((i) => i && !i.url)) throw new Error("this car's pictures are inside its file");
  const put = (x) => { const gap = (4 - (n & 3)) & 3, from = n + gap; parts.push(new Uint8Array(gap), new Uint8Array(x.buffer, x.byteOffset, x.byteLength)); n = from + x.byteLength; return { at: from, n: x.length, type: x.constructor.name }; };
  const geos = d.geos.map((g) => ({ attrs: Object.fromEntries(Object.entries(g.attrs).map(([k, a]) => [k, { ...a, a: put(a.a) }])), index: g.index && { ...g.index, a: put(g.index.a) }, groups: g.groups }));
  const head = new TextEncoder().encode(JSON.stringify({ made: same(spec), car: { ...d, geos, imgs: d.imgs.map((i) => i && { url: i.url.replace(at, "") }) } }));
  const file = new Blob([new Uint32Array([head.length]), head, new Uint8Array((4 - (head.length & 3)) & 3), ...parts]);
  return new Response(file.stream().pipeThrough(new CompressionStream("gzip"))).blob();
}
/* A big file in pieces of 4 MB, three at a time: a line that breaks costs one piece, not the whole file. */
async function inPieces(url, signal) {
  const SIZE = 4 << 20, ask = async (at) => { signal.throwIfAborted(); const r = await fetch(url, { signal, priority: "high", headers: { Range: `bytes=${at}-${at + SIZE - 1}` } }); if (!r.ok) throw new Error("no quick copy"); return r; };
  const one = await ask(0), first = await one.arrayBuffer(), all = +/\/(\d+)$/.exec(one.headers.get("content-range") || "")?.[1];
  if (one.status !== 206 || !all) return first;                       // this server sends whole files only
  const out = new Uint8Array(all); out.set(new Uint8Array(first)); let next = SIZE;
  const lane = async () => { while (next < all) { const at = next; next += SIZE; const r = await ask(at), b = new Uint8Array(await r.arrayBuffer()); if (r.status !== 206 || b.length !== Math.min(SIZE, all - at)) throw new Error("a piece is missing"); out.set(b, at); } };
  await Promise.all([lane(), lane(), lane()]); return out.buffer;
}
async function quick(base, spec, signal) {
  for (const t of spec.textures || []) picture(new URL(base + t, location.href).href).catch(() => {});      // its pictures are fetched beside it, not after it
  let b = await inPieces(base + spec.quick + "?" + QUICK, signal); const two = new Uint8Array(b, 0, 2);
  if (two[0] === 31 && two[1] === 139) b = await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  const n = new DataView(b).getUint32(0, true), { made, car } = JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))), from = (4 + n + 3) & ~3;
  if (made !== same(spec)) throw new Error("the quick copy is of another description");
  const types = { Float32Array, Uint32Array, Uint16Array, Uint8Array, Int8Array, Int16Array, Int32Array }, take = (a) => (a.by ? undo(a) : new types[a.type](b, from + a.at, a.n));
  // written as the difference from the number before, first bytes together, then second bytes (tools/quick-car.mjs): back to the very same numbers
  const undo = (a) => {
    const w = types[a.type].BYTES_PER_ELEMENT, out = new types[a.type](a.n), u = w === 4 ? new Int32Array(out.buffer) : new Uint16Array(out.buffer), n = a.n / a.by, z = new Uint8Array(b, from + a.at, a.n * w);
    for (let c = 0; c < a.by; c++) {
      let last = 0, p = c * w * n;
      if (w === 4) for (let i = 0, k = c; i < n; i++, k += a.by, p++) { const d = z[p] | (z[p + n] << 8) | (z[p + 2 * n] << 16) | (z[p + 3 * n] << 24); u[k] = last = (last + ((d >>> 1) ^ -(d & 1))) | 0; }
      else for (let i = 0, k = c; i < n; i++, k += a.by, p++) { const d = z[p] | (z[p + n] << 8); u[k] = last = (last + ((d >>> 1) ^ -(d & 1))) & 65535; }
    }
    return out;
  };
  let t = performance.now();
  for (const g of car.geos) { for (const a of Object.values(g.attrs)) a.a = take(a.a); if (g.index) g.index.a = take(g.index.a); if (performance.now() - t > 12) { await new Promise((go) => setTimeout(go)); t = performance.now(); } }
  for (const i of car.imgs) if (i) i.url = new URL(base + i.url, location.href).href;
  return car;
}
/** One of your own cars, standing ready for the game. calm: waits until the player is not busy choosing. */
export async function openOwn(base, spec, gltf, calm) {
  if (spec.quick && !window.RFR_FILES) {
    let given = false; const line = new AbortController(); stops.set(spec.id, () => { given = true; line.abort(); });
    try { const car = await quick(base, spec, line.signal); if (!given) { await calm?.(); const m = await unpack(car); tyresOf(m, spec); return m; } }
    catch (e) { if (/another car/.test(e.message)) throw e; if (!given) console.warn("The quick copy of this car can't be used:", e); }
    finally { stops.delete(spec.id); }
    if (given) throw new Error("another car was chosen");
  }
  if (working && !window.RFR_FILES) {
    let car = null;
    try { car = await beside(base, spec); } catch (e) { if (/another car/.test(e.message)) throw e; working = false; console.warn("Opening cars beside the game is not possible here:", e); }
    if (car) { await calm?.(); const m = await unpack(car); tyresOf(m, spec); return m; }
  }
  return standCar(await loadOwnModel(base, spec, gltf), spec);
}
