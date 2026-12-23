// Opens one of your own cars beside the game instead of inside it. These files are large, and reading one takes seconds: done here, the Garage
// never stops meanwhile. What comes back is the same car, number for number; the pictures are fetched by the game itself (see carload.js).
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { loadOwnModel, standCar, useFbx, alphaFrom } from "./mycars.js";

// The loaders expect a page around them. This is the little of it that they use: pictures and canvases.
const blobs = new Map(), makeURL = URL.createObjectURL.bind(URL);
URL.createObjectURL = (b) => { const u = makeURL(b); blobs.set(u, b); return u; };
class Picture extends EventTarget {
  #src = "";
  get src() { return this.#src; }
  set src(u) {
    this.#src = u;
    (blobs.has(u) ? Promise.resolve(blobs.get(u)) : fetch(u).then((r) => { if (!r.ok) throw new Error(u); return r.blob(); }))
      .then((b) => createImageBitmap(b)).then((b) => { this.bitmap = b; this.width = b.width; this.height = b.height; this.dispatchEvent(new Event("load")); }).catch(() => this.dispatchEvent(new Event("error")));
  }
}
const make = (name) => (name === "canvas" ? new OffscreenCanvas(1, 1) : new Picture());
self.window = self; self.document = { createElement: make, createElementNS: (_n, name) => make(name) };
const pen = OffscreenCanvasRenderingContext2D.prototype, draw = pen.drawImage;
pen.drawImage = function (i, ...a) { return draw.call(this, i instanceof Picture ? i.bitmap : i, ...a); };
let answered = null;
useFbx(FBXLoader, async (scene, holes) => {
  const looks = new Set(); scene.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.alphaMap) for (const t of [m.alphaMap, m.map]) if (t?.image instanceof Picture && t.image.width) looks.add(t.image); });
  if (!looks.size) return;
  const list = [...looks], says = new Promise((r) => { answered = r; });
  self.postMessage({ look: list.map((i) => ({ blob: blobs.get(i.src) || null, url: i.src })) });
  (await says).forEach((h, k) => holes.set(list[k], h));
});

function pack(root) {
  const send = [], geos = [], mats = [], texs = [], imgs = [], ids = new Map();
  const once = (list, o, fn) => { if (!ids.has(o)) { ids.set(o, list.length); const at = list.push(null) - 1; list[at] = fn(o); } return ids.get(o); };
  const value = (v) => (v?.isColor ? { c: [v.r, v.g, v.b] } : v?.isVector2 || v?.isVector3 ? { v: v.toArray() } : v?.isTexture ? { t: once(texs, v, texture) } : v?.isMatrix3 || v?.isEuler ? undefined : typeof v === "function" ? undefined : v && typeof v === "object" ? { o: v } : { p: v });
  const props = (o, skip) => { const out = {}; for (const k of Object.keys(o)) if (!skip.includes(k)) { const v = value(o[k]); if (v) out[k] = v; } return out; };
  const image = (i) => {
    if (i instanceof Picture) return { url: blobs.has(i.src) ? null : i.src, blob: blobs.get(i.src) || null };
    if (i instanceof ImageBitmap) { send.push(i); return { bitmap: i }; }
    return null;
  };
  const texture = (t) => { const written = alphaFrom.get(t.image), from = written || t.image; return { image: from ? once(imgs, from, image) : -1, alpha: !!written, props: props(t, ["uuid", "id", "source", "userData", "mipmaps", "version", "matrix", "_listeners", "isTexture", "onUpdate"]) }; };
  const array = (a) => { if (a.isInterleavedBufferAttribute) a = a.clone(); if (!send.includes(a.array.buffer)) send.push(a.array.buffer); return { a: a.array, n: a.itemSize, u: a.normalized }; };
  const geometry = (g) => ({ attrs: Object.fromEntries(Object.entries(g.attributes).map(([k, a]) => [k, array(a)])), index: g.index && array(g.index), groups: g.groups });
  const material = (m) => ({ type: m.type, props: props(m, ["uuid", "id", "type", "version", "_listeners", "isMaterial"]) });
  const node = (o) => ({ name: o.name, mesh: !!o.isMesh, at: o.position.toArray(), turn: o.quaternion.toArray(), size: o.scale.toArray(), visible: o.visible, user: o.userData, geo: o.isMesh ? once(geos, o.geometry, geometry) : -1, mat: o.isMesh ? (Array.isArray(o.material) ? o.material.map((m) => once(mats, m, material)) : once(mats, o.material, material)) : -1, kids: o.children.map(node) });
  return [{ root: node(root), geos, mats, texs, imgs }, send];
}
self.onmessage = async ({ data: { base, spec, holes } }) => {
  if (holes) return answered(holes);
  try {
    const [car, send] = pack(standCar(await loadOwnModel(base, spec, new GLTFLoader()), spec, true));
    self.postMessage({ car }, send);
  } catch (e) { self.postMessage({ error: String(e?.stack || e) }); }
};
