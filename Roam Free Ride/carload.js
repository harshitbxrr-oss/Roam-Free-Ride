// Your own cars, opened by carworker.js beside the game and put together again here.
import * as THREE from "three";
import { loadOwnModel, standCar, alphaOf, hasHoles, tyresOf } from "./mycars.js";

/* A worker does not know where "three" is, so the addresses are written into a copy of its code first. */
const made = new Map();
function linked(url) {
  if (!made.has(url)) made.set(url, (async () => {
    const r = await fetch(url); if (!r.ok) throw new Error(url); let s = await r.text(); const wants = new Map();
    const IMPORT = /(\bfrom\s*|\bimport\s*)(["'])(three(?:\/[^"']+)?|\.{1,2}\/[^"']+)\2/g;
    for (const [, , , spec] of s.matchAll(IMPORT)) if (!wants.has(spec)) wants.set(spec, spec === "three" ? import.meta.resolve("three") : linked(spec.startsWith("three/") ? import.meta.resolve(spec) : new URL(spec, url).href));
    for (const [k, v] of wants) wants.set(k, await v);
    s = s.replace(IMPORT, (_all, how, q, spec) => how + q + wants.get(spec) + q);
    return URL.createObjectURL(new Blob([s], { type: "text/javascript" }));
  })());
  return made.get(url);
}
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
/** One of your own cars, standing ready for the game. calm: waits until the player is not busy choosing. */
export async function openOwn(base, spec, gltf, calm) {
  if (working && !window.RFR_FILES) {
    let car = null;
    try { car = await beside(base, spec); } catch (e) { if (/another car/.test(e.message)) throw e; working = false; console.warn("Opening cars beside the game is not possible here:", e); }
    if (car) { await calm?.(); const m = await unpack(car); tyresOf(m, spec); return m; }
  }
  return standCar(await loadOwnModel(base, spec, gltf), spec);
}
