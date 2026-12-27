// Opening the packed scenery: the shapes in a file, and the coarser ones for further away. No picture work here, so a worker
// beside the game can do it (treeworker.js) while the drive or the loading screen goes on.
import * as THREE from "three";
const pause = () => typeof document === "undefined" ? null : new Promise((go) => setTimeout(go, 0)), utf8 = new TextDecoder();
const unzig = (v) => (v >>> 1) ^ -(v & 1);
export function shape(h, b, at) {
  const n = h.v, pos = new Float32Array(n * 3), nor = new Int8Array(n * 4), wide = Array.isArray(h.uv), uv = wide ? new Float32Array(n * 2) : new Uint16Array(n * 2);
  let o = at;
  for (let k = 0; k < 3; k++, o += 2 * n) { const s = h.size[k] / 65535, l = h.lo[k]; for (let i = 0, x = 0; i < n; i++) { x = (x + unzig(b[o + i] | b[o + n + i] << 8)) & 65535; pos[i * 3 + k] = l + x * s; } }
  for (let k = 0; k < 3; k++, o += n) for (let i = 0, x = 0; i < n; i++) { x = (x + unzig(b[o + i])) & 255; nor[i * 4 + k] = x << 24 >> 24; }
  for (let k = 0; k < 2; k++, o += 2 * n) for (let i = 0, x = 0; i < n; i++) { x = (x + unzig(b[o + i] | b[o + n + i] << 8)) & 65535; uv[i * 2 + k] = wide ? h.uv[k] + x / 65535 * h.uv[k + 2] : x; }
  const idx = n > 65535 ? new Uint32Array(h.i) : new Uint16Array(h.i);
  for (let j = 0, high = 0; j < h.i; j++) { let c = 0, sh = 0, v; do { v = b[o++]; c |= (v & 127) << sh; sh += 7; } while (v > 127); idx[j] = high - c; if (!c) high++; }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  if (h.n) g.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(nor, 4), 3, 0, true));
  if (h.uv) g.setAttribute("uv", new THREE.BufferAttribute(uv, 2, !wide));
  g.setIndex(new THREE.BufferAttribute(idx, 1));
  return [g, at + n * 13 + h.ib];
}
/** The same shape with nothing finer than `cell` metres in it. Seams in the picture and turned-away sides stay apart, so it looks the
    same from as far away as `cell` is smaller than a dot on the screen. */
export function thin(geo, cell) { const s = thinSteps(geo, cell); let r; do r = s.next(); while (!r.done); return r.value; }
/** The same, stopping for breath now and then. */
export function* thinSteps(geo, cell) {
  const paint = geo.attributes.color, p = geo.attributes.position, q = geo.attributes.normal, uv = geo.attributes.uv, ix = geo.index.array, n = p.count;
  let size = 1024; while (size < n * 1.5) size *= 2;
  const table = new Int32Array(size).fill(-1), k1 = new Int32Array(n), k2 = new Int32Array(n), to = new Uint32Array(n), first = [], P = [], N = []; let made = 0;
  for (let i = 0; i < n; i++) {
    if (i % 8192 === 8191) yield;
    const x = Math.round(p.getX(i) / cell) & 1023, y = Math.round(p.getY(i) / cell) & 1023, z = Math.round(p.getZ(i) / cell) & 1023;
    const a = x | y << 10 | z << 20, b = (q ? (q.getX(i) > 0 ? 1 : 0) | (q.getY(i) > 0 ? 2 : 0) | (q.getZ(i) > 0 ? 4 : 0) : 0) | (paint ? (paint.getX(i) * 31 & 31) << 3 | (paint.getY(i) * 31 & 31) << 8 | (paint.getZ(i) * 31 & 31) << 13 : 0) | (uv ? (Math.floor(uv.getX(i) * 12) & 63) << 3 | (Math.floor(uv.getY(i) * 12) & 63) << 9 : 0);
    let h = (Math.imul(a, 0x9E3779B1) ^ Math.imul(b, 0x85EBCA6B)) >>> 0; h = (h ^ h >>> 15) & size - 1;
    while (table[h] >= 0 && (k1[table[h]] !== a || k2[table[h]] !== b)) h = h + 1 & size - 1;
    let m = table[h];
    if (m < 0) { m = table[h] = made++; k1[m] = a; k2[m] = b; first.push(i); P.push(0, 0, 0); N.push(0); }
    to[i] = m; P[m * 3] += p.getX(i); P[m * 3 + 1] += p.getY(i); P[m * 3 + 2] += p.getZ(i); N[m]++;
  }
  const idx = []; for (let t = 0; t < ix.length; t += 3) { const a = to[ix[t]], b = to[ix[t + 1]], c = to[ix[t + 2]]; if (a !== b && b !== c && a !== c) idx.push(a, b, c); }
  yield; if (idx.length < 12 || idx.length > ix.length * 0.75) return null;
  const pos = new Float32Array(made * 3); for (let m = 0; m < made; m++) for (let c = 0; c < 3; c++) pos[m * 3 + c] = P[m * 3 + c] / N[m];
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  if (q) { const d = new Int8Array(made * 4); for (let m = 0; m < made; m++) { d[m * 4] = q.getX(first[m]) * 127; d[m * 4 + 1] = q.getY(first[m]) * 127; d[m * 4 + 2] = q.getZ(first[m]) * 127; } g.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(d, 4), 3, 0, true)); }
  if (uv) { const wide = !uv.normalized, d = wide ? new Float32Array(made * 2) : new Uint16Array(made * 2); for (let m = 0; m < made; m++) for (let c = 0; c < 2; c++) d[m * 2 + c] = uv.array[first[m] * 2 + c]; g.setAttribute("uv", new THREE.BufferAttribute(d, 2, !wide)); }
  if (paint) { const d = new Float32Array(made * 3); for (let m = 0; m < made; m++) { d[m * 3] = paint.getX(first[m]); d[m * 3 + 1] = paint.getY(first[m]); d[m * 3 + 2] = paint.getZ(first[m]); } g.setAttribute("color", new THREE.BufferAttribute(d, 3)); }
  g.setIndex(new THREE.BufferAttribute(made > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
  return g;
}
const CELLS = [0.02, 0.06, 0.16, 0.4];
/** Foliage for further away: a third, a ninth, a twenty-seventh of the leaves, each so much larger that the tree stays as full. A shape is only used
    where even its larger leaves are about two dots on the screen. Trunks and branches stay whole. null: this is not foliage. */
async function fewerLeaves(geo) {
  const A = geo.attributes, p = A.position, ix = geo.index.array, n = p.count; if (ix.length < 9000) return null;
  const up = new Int32Array(n); for (let i = 0; i < n; i++) up[i] = i;
  const top = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; };
  for (let t = 0; t < ix.length; t += 3) { const a = top(ix[t]); up[top(ix[t + 1])] = a; up[top(ix[t + 2])] = a; }
  const id = new Int32Array(n).fill(-1), of = new Int32Array(n), box = []; let made = 0;
  for (let i = 0; i < n; i++) {
    const r = top(i); if (id[r] < 0) { id[r] = made++; box.push(0, 1e9, 1e9, 1e9, -1e9, -1e9, -1e9); }
    const c = of[i] = id[r], o = c * 7, x = p.getX(i), y = p.getY(i), z = p.getZ(i); box[o]++;
    if (x < box[o + 1]) box[o + 1] = x; if (y < box[o + 2]) box[o + 2] = y; if (z < box[o + 3]) box[o + 3] = z; if (x > box[o + 4]) box[o + 4] = x; if (y > box[o + 5]) box[o + 5] = y; if (z > box[o + 6]) box[o + 6] = z;
  }
  if (made < 400) return null;
  const long = (c) => Math.hypot(box[c * 7 + 4] - box[c * 7 + 1], box[c * 7 + 5] - box[c * 7 + 2], box[c * 7 + 6] - box[c * 7 + 3]), sizes = new Float32Array(made); for (let c = 0; c < made; c++) sizes[c] = long(c);
  const usual = sizes.slice().sort()[made >> 1], leaf = new Int32Array(made).fill(-1); let leaves = 0, own = 0;
  for (let c = 0; c < made; c++) if (box[c * 7] <= 24 && sizes[c] < usual * 3) leaf[c] = leaves++;
  for (let t = 0; t < ix.length; t += 3) if (leaf[of[ix[t]]] >= 0) own++;
  if (leaves < 300 || own * 6 < ix.length) return null;                                  // mostly solid wood or stone
  await pause();
  const list = [];
  for (const m of [3, 9, 27]) {
    const grow = m ** 0.47, to = new Int32Array(n).fill(-1), from = [], idx = [], keep = (c) => leaf[c] < 0 || leaf[c] % m === 0;
    for (let t = 0; t < ix.length; t += 3) if (keep(of[ix[t]])) for (let e = 0; e < 3; e++) { const i = ix[t + e]; if (to[i] < 0) { to[i] = from.length; from.push(i); } idx.push(to[i]); }
    if (idx.length > (list.at(-1)?.[0].index.count || ix.length) * 0.75) break;
    const g = new THREE.BufferGeometry(), k = from.length, pos = new Float32Array(k * 3);
    for (let j = 0; j < k; j++) { const i = from[j], c = of[i], s = leaf[c] < 0 ? 1 : grow; for (let a = 0; a < 3; a++) { const mid = (box[c * 7 + 1 + a] + box[c * 7 + 4 + a]) / 2; pos[j * 3 + a] = mid + (p.getComponent(i, a) - mid) * s; } }
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    if (A.normal) { const d = new Int8Array(k * 4); for (let j = 0; j < k; j++) for (let a = 0; a < 3; a++) d[j * 4 + a] = A.normal.getComponent(from[j], a) * 127; g.setAttribute("normal", new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(d, 4), 3, 0, true)); }
    if (A.uv) { const wide = !A.uv.normalized, d = wide ? new Float32Array(k * 2) : new Uint16Array(k * 2); for (let j = 0; j < k; j++) for (let a = 0; a < 2; a++) d[j * 2 + a] = A.uv.array[from[j] * 2 + a]; g.setAttribute("uv", new THREE.BufferAttribute(d, 2, !wide)); }
    if (A.color) { const d = new Float32Array(k * 3); for (let j = 0; j < k; j++) for (let a = 0; a < 3; a++) d[j * 3 + a] = A.color.getComponent(from[j], a); g.setAttribute("color", new THREE.BufferAttribute(d, 3)); }
    g.setIndex(new THREE.BufferAttribute(k > 65535 ? new Uint32Array(idx) : new Uint16Array(idx), 1));
    list.push([g, usual * grow / 2.2]); await pause();
  }
  return list.length ? list : null;
}
/** A shape and its coarser ones: [shape, size of its smallest detail in metres]. cell: a coarser one that is there already. */
async function shapesOf(g, cell) {
  const light = await fewerLeaves(g); if (light) return { list: [[g, 0], ...light], light: true };
  const list = [[g, 0]]; for (const c of CELLS) if (!cell || c < cell) { const t = thin(list.at(-1)[0], c); if (t) list.push([t, c]); await pause(); }
  return { list, light: false };
}
/** Opens a packed file. skip: the parts whose shape isn't wanted; cells: see shapesOf. Gives the file's description, its parts, and the pictures behind them. */
export async function openPack(b, skip = [], cells = []) {
  if (b[0] === 31 && b[1] === 139) b = new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
  const hl = new DataView(b.buffer, b.byteOffset).getUint32(0, true), head = JSON.parse(utf8.decode(b.subarray(4, 4 + hl))), parts = [];
  let at = 4 + hl, k = 0;
  for (const piece of head.pieces) for (const h of piece) {
    if (skip[k]) { at += h.v * 13 + h.ib; parts.push(null); k++; continue; }
    const [g, next] = shape(h, b, at); at = next; g.computeBoundingSphere(); await pause(); parts.push(await shapesOf(g, cells[k])); k++;
  }
  return { head, parts, pics: b.slice(at) };
}
/* Shapes on their way from the worker to the game. */
const flat = (a, send) => { const d = a.isInterleavedBufferAttribute ? a.data.array : a.array; send.push(d.buffer); return { d, n: a.itemSize, u: a.normalized, every: a.isInterleavedBufferAttribute ? a.data.stride : 0 }; };
export function packShapes(p) {
  const send = [p.pics.buffer];
  return [{ ...p, parts: p.parts.map((x) => x && { light: x.light, list: x.list.map(([g, c]) => [{ at: Object.entries(g.attributes).map(([k, a]) => [k, flat(a, send)]), ix: flat(g.index, send), ball: g.boundingSphere && [...g.boundingSphere.center.toArray(), g.boundingSphere.radius] }, c]) }) }, send];
}
export function unpackShapes(p) {
  const attr = (a) => (a.every ? new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(a.d, a.every), a.n, 0, a.u) : new THREE.BufferAttribute(a.d, a.n, a.u));
  for (const x of p.parts) if (x) x.list = x.list.map(([d, c]) => { const g = new THREE.BufferGeometry(); for (const [k, a] of d.at) g.setAttribute(k, attr(a)); g.setIndex(attr(d.ix)); if (d.ball) g.boundingSphere = new THREE.Sphere(new THREE.Vector3(...d.ball), d.ball[3]); return [g, c]; });
  return p;
}
