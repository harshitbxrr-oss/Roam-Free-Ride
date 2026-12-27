// The car the moment you choose it. Each of the game's own cars has a small stand-in (models/preview, made by packPreview below) that is there at
// once and turns while the full car is fetched and built out of sight. A car you added yourself is never copied: its photograph stands there instead.
import * as THREE from "three";
import { raisePreview } from "./taller.js";
import { inTurn } from "./turns.js";

const DIR = "models/preview/", kept = new Map(), ready = new Map(), thumbs = new Map();      // ready, thumbs: what can be shown without waiting for anything
const pics = new Map(), picture = (model) => { if (!pics.has(model)) { const i = new Image(); i.src = DIR + nameOf(model) + ".webp?v=3"; pics.set(model, i); } return pics.get(model); };
/** A photograph kept unpacked, a little smaller, so that it is on the screen the moment it is asked for; the full one takes its place as soon as it is unpacked too. */
async function thumb(model) {
  if (thumbs.has(model)) return;
  const b = await (await fetch(DIR + nameOf(model) + ".webp?v=3")).blob(), i = await inTurn(rankOf(model, 6), () => createImageBitmap(b, { resizeWidth: 960, resizeQuality: "high" })), c = document.createElement("canvas");
  c.width = i.width; c.height = i.height; c.getContext("bitmaprenderer").transferFromImageBitmap(i); thumbs.set(model, c); if (quick.has(model)) quick.get(model).canvas = null;
}
/* One small file with a picture of every one of the game's own cars: fetched as the drive begins, so that even the very first click in the Garage
   shows the car whose name was clicked. The stand-in takes the picture's place as soon as it is there. */
const quick = new Map(); let quickJob = null, first = "";      // first: the car just chosen, which goes before all others
const rankOf = (model, rank) => () => (model === first ? -2 : rank);
const fetchQuick = (mine) => (quickJob ||= (async () => {
  for (const f of mine ? ["quick.bin?v=3", "quick-mine.bin?v=3"] : ["quick.bin?v=3"]) {      // (the second one only on the computer that has all the cars)
  const r = await fetch(DIR + f, { priority: "low" }); if (!r.ok) { if (f.startsWith("quick-mine")) continue; throw new Error("no pictures"); }
  const b = await r.arrayBuffer(), n = new DataView(b).getUint32(0, true); let at = 4 + n;
  for (const [model, p] of Object.entries(JSON.parse(new TextDecoder().decode(new Uint8Array(b, 4, n))))) { quick.set(model, { ...p, blob: new Blob([new Uint8Array(b, at, p.size)], { type: "image/webp" }) }); at += p.size; }
  }
})().catch(() => { quickJob = null; }));
const openOne = (model) => { const p = quick.get(model); return p.canvas || ready.has(model) || thumbs.has(model) ? null : (p.job ||= createImageBitmap(p.blob, { resizeWidth: 960, resizeQuality: "high" }).then((i) => { const c = document.createElement("canvas"); c.width = i.width; c.height = i.height; c.getContext("bitmaprenderer").transferFromImageBitmap(i); if (!ready.has(model)) p.canvas = c; }).catch(() => {}).finally(() => { p.job = null; })); };
const openQuick = async (mine, order = []) => { await fetchQuick(mine); await Promise.all([...new Set([...order, ...quick.keys()])].filter((model) => quick.has(model)).map((model) => inTurn(rankOf(model, 5), () => openOne(model)))); };
const nameOf = (model) => model.replace(/^own:/, "own-").replace(/[^\w-]/g, "_");
const ask = (model) => {
  if (!kept.has(model)) kept.set(model, (async () => {
    const r = await fetch(DIR + nameOf(model) + ".rfp?v=13"); if (!r.ok) throw new Error("no preview");
    let b = new Uint8Array(await r.arrayBuffer());
    if (b[0] === 31 && b[1] === 139) b = await inTurn(rankOf(model, 6), async () => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer()));
    const n = new DataView(b.buffer).getUint32(0, true), h = JSON.parse(new TextDecoder().decode(b.subarray(4, 4 + n))); let at = 4 + n;
    const take = (T, k) => { at = (at + 3) & ~3; const a = new T(b.buffer, at, k); at += a.byteLength; return a; }, g = new THREE.BufferGeometry();
    const at3 = take(Uint16Array, h.verts * 3); raisePreview(model, h, at3); g.setAttribute("position", new THREE.BufferAttribute(at3, 3, true)); g.setAttribute("normal", new THREE.BufferAttribute(take(Int8Array, h.verts * 3), 3, true));
    g.setAttribute("color", new THREE.BufferAttribute(take(Uint8Array, h.verts * 3), 3, true)); g.setAttribute("look", new THREE.BufferAttribute(take(Uint8Array, h.verts * 3), 3, true));
    g.setIndex(new THREE.BufferAttribute(take(Uint32Array, h.corners), 1)); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0.5, 0.5, 0.5), 0.9);
    const p = { ...h, geometry: g }; ready.set(model, p); if (quick.has(model)) quick.get(model).canvas = null; return p;
  })().catch(() => { kept.delete(model); return null; }));
  return kept.get(model);
};

const PAINT = { metallic: [0.3, 0.86], gloss: [0.16, 0], fibre: [0.34, 0.55] };
export function makePreviews({ stage, shadow, photos }) {
  const u = { uPaint: { value: new THREE.Color() }, uOwn: { value: 1 }, uRough: { value: 0 }, uMetal: { value: 0 }, uFinish: { value: 0 } };
  const m = new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 1, metalness: 1, clearcoat: 1, clearcoatRoughness: 0.03, side: THREE.DoubleSide });      // (both sides: the inside of an air intake is seen from behind)
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, u);
    s.vertexShader = "attribute vec3 look; varying vec3 vLook;\n" + s.vertexShader.replace("#include <begin_vertex>", "#include <begin_vertex>\nvLook = look;");
    s.fragmentShader = "uniform vec3 uPaint; uniform float uOwn, uRough, uMetal, uFinish; varying vec3 vLook;\n" + s.fragmentShader
      .replace("#include <color_fragment>", "vec3 own = vColor * vColor * (vColor * 0.305306 + 0.682171) + vColor * 0.012523;\ndiffuseColor.rgb = mix(own, uPaint, vLook.z * (1.0 - uOwn));")
      .replace("#include <roughnessmap_fragment>", "float roughnessFactor = mix(vLook.x, uRough, vLook.z * uFinish);").replace("#include <metalnessmap_fragment>", "float metalnessFactor = mix(vLook.y, uMetal, vLook.z * uFinish);")
      .replace("#include <clearcoat_normal_fragment_begin>", "#include <clearcoat_normal_fragment_begin>").replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\nmaterial.clearcoat *= vLook.z;");
  };
  const mesh = new THREE.Mesh(new THREE.BufferGeometry(), m), under = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), shadow), root = new THREE.Group().add(mesh, under);
  mesh.castShadow = mesh.receiveShadow = true; under.position.y = 0.02; under.renderOrder = 2; root.visible = false; mesh.frustumCulled = false;
  const box = document.createElement("div"); box.className = "car-photo"; box.hidden = true; box.setAttribute("aria-hidden", "true"); box.innerHTML = "<i></i><b></b>"; stage.append(box); const frame = box.querySelector("b");
  const all = { root, material: m, now: null, turn: 0, born: 0, photo: null };
  let wanted = "", fading = 0;
  /** Shows this car at once; true when there is something to show. */
  const stand = (model, p) => { all.photo = null; box.hidden = true; mesh.geometry = p.geometry; mesh.position.fromArray(p.lo); mesh.scale.fromArray(p.span); under.scale.set(p.width * 1.16, 1, p.length * 1.15); all.now = { length: p.length, height: p.height, model }; root.visible = true; all.born = performance.now(); return true; };
  const hang = (model, picture) => { root.visible = false; frame.replaceChildren(picture); all.photo = photos.get(model) || quick.get(model); all.now = { ...all.photo, model }; box.hidden = false; box.classList.remove("go", "in"); void box.offsetWidth; box.classList.add("in"); all.born = performance.now(); return true; };
  all.show = (model, own) => {
    wanted = first = model; clearTimeout(fading);
    if (!own) {
      if (ready.has(model)) return stand(model, ready.get(model));
      const small = quick.get(model)?.canvas; if (small) hang(model, small); else if (quick.has(model)) openOne(model)?.then(() => { const c = quick.get(model)?.canvas; if (c && wanted === model) hang(model, c); });      // chosen before its picture was unpacked: this one goes first
      return ask(model).then((p) => (wanted !== model ? true : p ? stand(model, p) : small ? true : (all.hide(), false)));
    }
    if (!photos.has(model) && !quick.has(model)) return all.hide(), false;
    const small = thumbs.get(model) || quick.get(model)?.canvas, full = picture(model); if (small) hang(model, small);
    return full.decode().then(() => { if (wanted !== model) return true; full.alt = ""; if (small) { if (all.now?.model === model) frame.append(full); } else hang(model, full); return true; }, () => { pics.delete(model); if (wanted === model && !small) all.hide(); return !!small; });
  };
  all.hide = (soft) => { wanted = ""; root.visible = false; all.now = null; if (soft && !box.hidden) { box.classList.add("go"); fading = setTimeout(() => { box.hidden = true; all.photo = null; }, 380); } else { box.hidden = true; all.photo = null; } };
  all.paint = (hex, finish, env) => { u.uOwn.value = hex ? 0 : 1; if (hex) u.uPaint.value.set(hex); const f = PAINT[finish]; u.uFinish.value = f ? 1 : 0; if (f) [u.uRough.value, u.uMetal.value] = f; if (m.envMap !== env) { if (!m.envMap !== !env) m.needsUpdate = true; m.envMap = env; } };
  /** x, y: where the middle of the car is on the page; high: how tall the photograph is drawn. */
  all.place = (x, y, high) => { if (all.photo) box.style.cssText = `left:${x.toFixed(1)}px;top:${y.toFixed(1)}px;height:${high.toFixed(1)}px;width:${(high * all.photo.wide).toFixed(1)}px`; };
  /** Has the graphics chip make this surface's program beforehand, so the first click is as quick as the rest. */
  all.warm = (env, compile) => { if (all.warmed || !env) return; all.warmed = true; all.paint(null, "", env); const g = new THREE.BufferGeometry(); for (const k of ["position", "normal", "color", "look"]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(9), 3)); if (!all.now) mesh.geometry = g; compile(root); };
  /** Fetches the small cars one after another while nothing else is going on, nearest first; they wait while hold() says so. */
  all.ahead = async (models, hold) => {
    const left = [...models], one = async () => { for (let x; (x = left.shift()); ) { while (hold?.()) await new Promise((r) => setTimeout(r, 200)); try { if (x.startsWith("own:")) { if (photos.has(x)) await thumb(x); } else await ask(x); } catch { /* asked for again when it is chosen */ } await new Promise((r) => setTimeout(r, 30)); } };
    await Promise.all([one(), one(), one()]);
  };
  all.quick = (open, mine, order) => (open ? openQuick(mine, order) : fetchQuick(mine));
  all.has = (model) => ready.has(model) || thumbs.has(model);
  return all;
}

/** Makes the stand-in of a car the game has built: the same shape within a centimetre, each part in its own colour. With #debug in the address, __rfr.packPreview(__rfr.car, __rfr.renderer) gives the file (data) for the car on the road; it goes into models/preview. */
export async function packPreview(car, renderer, most = 60000) {
  car.updateMatrixWorld(true); const inv = new THREE.Matrix4().copy(car.matrixWorld).invert(), rel = new THREE.Matrix4(), nm = new THREE.Matrix3(), v = new THREE.Vector3(), c = new THREE.Color(), tris = [], parts = [], u = car.userData;
  const mean = new Map(), dot = document.createElement("canvas"); dot.width = dot.height = 8; const pen = dot.getContext("2d", { willReadFrequently: true });
  const shade = (t) => { if (!t?.image?.width) return [1, 1, 1]; if (!(t.image instanceof Element) && !(t.image instanceof ImageBitmap)) return [0.35, 0.42, 0.5];      /* a live mirror has no picture to read */ if (!mean.has(t.image)) { pen.clearRect(0, 0, 8, 8); pen.drawImage(t.image, 0, 0, 8, 8); const d = pen.getImageData(0, 0, 8, 8).data, s = [0, 0, 0]; for (let i = 0; i < 256; i++) if (i % 4 < 3) s[i % 4] += Math.pow(d[i] / 255, 2.2) / 64; mean.set(t.image, s); } return mean.get(t.image); };
  // a part with a picture on it takes its colour from the very spot of the picture, not from the picture's average
  const pages = new Map(), page = (t) => { if (!(t?.image instanceof Element) && !(t?.image instanceof ImageBitmap)) return null; if (!pages.has(t.image)) { const S = 256, c = document.createElement("canvas"); c.width = c.height = S; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(t.image, 0, 0, S, S); pages.set(t.image, x.getImageData(0, 0, S, S).data); } return pages.get(t.image); };
  const at2 = new THREE.Vector2(), hue = new THREE.Color(), spotOf = (p, i) => { const uv = p.o.geometry.attributes[p.m.map.channel ? "uv" + p.m.map.channel : "uv"]; at2.fromBufferAttribute(uv, i); p.m.map.updateMatrix(); at2.applyMatrix3(p.m.map.matrix); const q = (n) => Math.min(255, Math.floor((n - Math.floor(n)) * 256)), k = (q(p.m.map.flipY ? 1 - at2.y : at2.y) * 256 + q(at2.x)) * 4; hue.setRGB(...[0, 1, 2].map((e) => Math.pow(p.page[k + e] / 255, 2.2) * [p.m.color.r, p.m.color.g, p.m.color.b][e])).convertLinearToSRGB(); return [hue.r, hue.g, hue.b].map((n) => Math.round(Math.min(1, n) * 255)); };
  car.traverse((o) => {
    if (!o.isMesh || o.userData.lamp || !o.visible || !o.geometry.attributes.normal || o.geometry.type === "PlaneGeometry") return; for (let p = o.parent; p && p !== car; p = p.parent) if (!p.visible) return;
    const list = [].concat(o.material), ix = o.geometry.index, all = (ix || o.geometry.attributes.position).count, groups = Array.isArray(o.material) ? o.geometry.groups : [{ start: 0, count: all, materialIndex: 0 }]; rel.multiplyMatrices(inv, o.matrixWorld); nm.getNormalMatrix(rel);
    for (const g of groups) { const m = list[g.materialIndex]; if (!m || m.isShaderMaterial || (m.transparent && m.opacity < 0.12 && !/glass/i.test(m.name))) continue;
      const glass = m.transparent || m.transmission > 0, s = m.userData.flat || shade(m.map); c.setRGB(m.color.r * s[0], m.color.g * s[1], m.color.b * s[2]); if (glass) c.multiplyScalar(0.1); if (m.emissive && m.emissiveIntensity) c.add(new THREE.Color(m.emissive).multiplyScalar(Math.min(1, m.emissiveIntensity) * 0.6)); c.r = Math.min(1, c.r); c.g = Math.min(1, c.g); c.b = Math.min(1, c.b); c.convertLinearToSRGB();
      parts.push({ m, page: !glass && m.map && o.geometry.attributes[m.map.channel ? "uv" + m.map.channel : "uv"] ? page(m.map) : null, o, g, ix, rel: rel.clone(), nm: nm.clone(), turn: rel.determinant() < 0, rgb: [c.r, c.g, c.b].map((n) => Math.round(n * 255)), look: [glass ? 0.04 : m.roughness ?? 0.6, glass ? 0 : m.metalness ?? 0, m === u.paint ? 1 : 0].map((n) => Math.round(Math.min(1, n) * 255)) }); }
  });
  // only what can be seen from outside is kept: every triangle is drawn in a colour of its own from all round, and the ones that show are ticked off
  let total = 0; for (const p of parts) { p.end = Math.min((p.ix || p.o.geometry.attributes.position).count, p.g.start + p.g.count); p.first = total; total += Math.max(0, Math.floor((p.end - p.g.start) / 3)); }
  const spot = new Float32Array(total * 9), code = new Uint8Array(total * 9), seen = new Uint8Array(total); let w = 0;
  for (const p of parts) for (let t = p.g.start, id = p.first + 1; t + 2 < p.end; t += 3, id++) for (let e = 0; e < 3; e++) { v.fromBufferAttribute(p.o.geometry.attributes.position, p.ix ? p.ix.getX(t + e) : t + e).applyMatrix4(p.rel).toArray(spot, w); code[w++] = id & 255; code[w++] = (id >> 8) & 255; code[w++] = id >> 16; }
  {
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(spot, 3)); g.setAttribute("code", new THREE.BufferAttribute(code, 3, true));
    const m = new THREE.ShaderMaterial({ side: THREE.DoubleSide, blending: THREE.NoBlending, vertexShader: "attribute vec3 code; flat varying vec3 c; void main() { c = code; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }", fragmentShader: "flat varying vec3 c; void main() { gl_FragColor = vec4(c, 1.0); }" });
    const S = 1536, R = Math.hypot(u.length, u.width) / 2 + 0.1, cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, 40), t = new THREE.WebGLRenderTarget(S, S), w1 = new THREE.Scene().add(new THREE.Mesh(g, m)), px = new Uint8Array(S * S * 4), was = renderer.getRenderTarget(), col = renderer.getClearColor(new THREE.Color()), al = renderer.getClearAlpha(); w1.children[0].frustumCulled = false;
    renderer.setClearColor(0, 0);
    for (const [n, up] of [[16, 0.12], [12, 0.5], [6, 1.1], [1, 1.57]]) for (let i = 0; i < n; i++) { const a = (i + 0.3) / n * Math.PI * 2; cam.position.set(Math.sin(a) * Math.cos(up) * 15, Math.sin(up) * 15 + 0.6, Math.cos(a) * Math.cos(up) * 15); cam.lookAt(0, 0.6, 0); renderer.setRenderTarget(t); renderer.clear(); renderer.render(w1, cam); renderer.readRenderTargetPixels(t, 0, 0, S, S, px); for (let k = 0; k < px.length; k += 4) { const id = px[k] | (px[k + 1] << 8) | (px[k + 2] << 16); if (id) seen[id - 1] = 1; } }
    renderer.setRenderTarget(was); renderer.setClearColor(col, al); t.dispose(); g.dispose(); m.dispose();
  }
  const build = (cell) => {
    const ids = new Map(), shared = new Map(), home = [], P = [], N = [], K = [], L = [], count = [], out = [], n = new THREE.Vector3();
    parts.forEach((p, k) => { const pos = p.o.geometry.attributes.position, nor = p.o.geometry.attributes.normal, to = new Map();
      const at = (i) => { let j = to.get(i); if (j !== undefined) return j; v.fromBufferAttribute(pos, i).applyMatrix4(p.rel); n.fromBufferAttribute(nor, i).applyMatrix3(p.nm).normalize(); const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z), face = ax > ay && ax > az ? (n.x > 0 ? 0 : 1) : ay > az ? (n.y > 0 ? 2 : 3) : n.z > 0 ? 4 : 5;
        const key = k + "," + Math.round(v.x / cell) + "," + Math.round(v.y / cell) + "," + Math.round(v.z / cell) + "," + face; j = ids.get(key); if (j === undefined) { j = count.length; ids.set(key, j); count.push(0); P.push(0, 0, 0); N.push(0, 0, 0); K.push(...(p.page ? spotOf(p, i) : p.rgb)); L.push(...p.look); const spot = key.slice(key.indexOf(",") + 1); if (!shared.has(spot)) shared.set(spot, [0, 0, 0, 0]); home.push(shared.get(spot)); }
        const h = home[j]; h[0] += v.x; h[1] += v.y; h[2] += v.z; h[3]++;
        count[j]++; P[j * 3] += v.x; P[j * 3 + 1] += v.y; P[j * 3 + 2] += v.z; N[j * 3] += n.x; N[j * 3 + 1] += n.y; N[j * 3 + 2] += n.z; to.set(i, j); return j; };
      for (let t = p.g.start, id = p.first; t + 2 < p.end; t += 3, id++) { if (!seen[id]) continue; const q = [0, 1, 2].map((e) => at(p.ix ? p.ix.getX(t + e) : t + e)); if (q[0] === q[1] || q[1] === q[2] || q[0] === q[2]) continue; out.push(...(p.turn ? [q[0], q[2], q[1]] : q)); }
    });
    for (let j = 0; j < count.length; j++) for (let e = 0; e < 3; e++) P[j * 3 + e] = home[j][e] / home[j][3] * count[j];      // where two parts meet they share the very same corner, so no crack opens between them
    return { P, N, K, L, count, out };
  };
  let cell = 0.006, r = build(cell); while (r.count.length > most) { cell *= 1.3; r = build(cell); }
  const V = r.count.length, lo = [9, 9, 9], hi = [-9, -9, -9]; for (let i = 0; i < V; i++) for (let e = 0; e < 3; e++) { r.P[i * 3 + e] /= r.count[i]; lo[e] = Math.min(lo[e], r.P[i * 3 + e]); hi[e] = Math.max(hi[e], r.P[i * 3 + e]); }
  const span = hi.map((h, e) => h - lo[e]), pos = new Uint16Array(V * 3), nor = new Int8Array(V * 3); for (let i = 0; i < V; i++) { const l = Math.hypot(r.N[i * 3], r.N[i * 3 + 1], r.N[i * 3 + 2]) || 1; for (let e = 0; e < 3; e++) { pos[i * 3 + e] = Math.round((r.P[i * 3 + e] - lo[e]) / span[e] * 65535); nor[i * 3 + e] = Math.round(r.N[i * 3 + e] / l * 127); } }
  let head = JSON.stringify({ verts: V, corners: r.out.length, lo, span, length: u.length, width: u.width, height: u.height }); while ((head.length + 4) % 4) head += " ";
  const list = [new Uint32Array([head.length]), new TextEncoder().encode(head), pos, nor, new Uint8Array(r.K), new Uint8Array(r.L), new Uint32Array(r.out)], bits = []; for (const a of list) { bits.push(a); const w = a.byteLength % 4; if (w) bits.push(new Uint8Array(4 - w)); }
  const data = await new Response(new Blob(bits).stream().pipeThrough(new CompressionStream("gzip"))).arrayBuffer(); return { data, verts: V, corners: r.out.length, cell, KB: data.byteLength >> 10 };
}
