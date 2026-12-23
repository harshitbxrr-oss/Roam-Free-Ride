// Loads the models you added yourself (models/my-cars, models/my-animals) exactly as they are: the files are never changed.
import * as THREE from "three";
import { partKind, findWheel, cutPanel } from "./parts.js";
import { blackTyres, finishCopy, finishShader, BARE_FIBRE } from "./finish.js";

let fbx = null;
let asked = null;                                           // carworker.js: has the page look at the pictures first, as only a page can draw them exactly
export const useFbx = (F, ask) => { fbx = F; asked = ask; };
const BLANK = "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8/5+hHgAHggJ/PchI7wAAAABJRU5ErkJggg==";
const plain = (s) => decodeURIComponent(s).split(/[\\/]/).pop().toLowerCase().trim();

/** base = the folder's address, spec = its line in cars.json, gltf = the game's own .glb loader. */
export async function loadOwnModel(base, spec, gltf) {
  const url = (f) => base + f.split("/").map(encodeURIComponent).join("/");
  if (!/\.fbx$/i.test(spec.file)) {
    const s = (await gltf.loadAsync(url(spec.file))).scene;
    // A screen can't show brighter than white. One file asks for a glow a million times white, which would flood the whole view.
    s.traverse((o) => { if (o.isMesh) for (const m of [].concat(o.material)) if (m.emissiveIntensity > 1) m.emissiveIntensity = 1; });
    return s;
  }
  fbx ||= (await import("three/addons/loaders/FBXLoader.js")).FBXLoader;
  const at = new Map();                                    // picture name -> where it really is
  for (const t of spec.textures || []) if (!at.has(plain(t))) at.set(plain(t), url(t));
  const missing = new Set(), manager = new THREE.LoadingManager();
  manager.setURLModifier((u) => {
    if (/^(blob|data):/.test(u) || /\.fbx$/i.test(u)) return u;
    const hit = at.get(plain(u));
    if (!hit) missing.add(plain(u));
    return hit || BLANK;
  });
  const pictures = new Promise((done) => { manager.onLoad = done; });
  const scene = await new fbx(manager).loadAsync(url(spec.file));
  await pictures;
  scene.userData.missing = [...missing];
  if (asked) await asked(scene, holes);
  asWritten(scene, missing);
  if (spec.pictures) await connectPictures(scene, spec.pictures, url);
  return scene;
}

/** A file can arrive with its own pictures but no link to them. cars.json says which supplied picture belongs to which part; nothing else changes. */
async function connectPictures(root, pictures, url) {
  const parts = new Set();
  root.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => parts.add(m)); });
  const get = async (f) => { const t = await new THREE.TextureLoader().loadAsync(url(f)); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };
  await Promise.all([...parts].filter((m) => pictures[m.name]).map(async (m) => {
    const p = pictures[m.name];
    if (p.map) { m.map = await get(p.map); m.map.colorSpace = THREE.SRGBColorSpace; m.color.set("#fff"); }   // the picture takes the place of the plain grey
    if (p.bump) m.bumpMap = await get(p.bump);
    m.needsUpdate = true;
  }));
}

/* FBX files describe surfaces in an older way that this game's lighting draws black. This writes the same surface in the newer
   way using only the file's own numbers: its colour, pictures, see-through amount, highlight colour, sharpness and reflection. */
function asWritten(root, missing) {
  const all = new Set(), made = new Map();
  root.traverse((o) => { if (o.isMesh) [].concat(o.material).forEach((m) => all.add(m)); });
  const says = [...all].some((a) => a.reflectivity !== 1);      // when every value is 1 the file gave none (that is the loader's default)
  for (const a of all) {
    const sharp = a.shininess ?? 30, refl = says ? a.reflectivity : 0, mirrored = !!a.envMap;
    const b = new THREE.MeshPhysicalMaterial({ name: a.name, color: a.color, map: a.map, normalMap: a.normalMap, bumpMap: a.bumpMap, bumpScale: a.bumpScale,
      alphaMap: a.alphaMap, transparent: a.transparent, opacity: a.opacity, side: a.side, vertexColors: a.vertexColors,
      emissive: a.emissive, emissiveMap: a.emissiveMap, emissiveIntensity: a.emissiveIntensity, aoMap: a.aoMap,
      roughness: Math.sqrt(2 / (sharp + 2)), metalness: refl >= 0.75 && sharp >= 49 ? refl : 0 });
    if (a.normalMap) b.normalScale.copy(a.normalScale);
    if (mirrored || refl) { b.clearcoat = mirrored ? 1 : refl; b.clearcoatRoughness = 0.05; }
    if (mirrored && !a.map && a.color.getHex() === 0) b.specularColor.setScalar(Math.max(1, sharp / 4));   // black that only reflects: a mirror as strong as its sharpness
    if (a.alphaMap?.name === "alpha_texture") {                  // "see-through where the picture is": the picture carries that itself
      b.alphaMap = null;
      const lost = missing.size && a.map?.image?.width === 1;
      b.transparent = !lost && hasHoles(a.map);
    }
    else if (b.alphaMap?.image && hasHoles(b.alphaMap)) {        // the see-through amount is in the picture's own alpha, not in how bright it is
      const same = b.map?.image === b.alphaMap.image;
      b.alphaMap = same ? null : alphaOf(b.alphaMap);
      b.transparent = false; b.alphaTest = 0.4;
    }
    if (b.transparent && (b.alphaMap || b.map)) b.depthWrite = false;
    made.set(a, b);
  }
  root.traverse((o) => { if (o.isMesh) o.material = Array.isArray(o.material) ? o.material.map((m) => made.get(m)) : made.get(o.material); });
}
/** A picture's alpha channel written out as brightness, which is where a see-through map is read from. */
const alphas = new WeakMap();
export const alphaFrom = new WeakMap();      // written-out picture -> the picture it came from
export function alphaOf(tex) {
  if (alphas.has(tex.image)) return alphas.get(tex.image);
  const c = document.createElement("canvas"); c.width = tex.image.width; c.height = tex.image.height;
  const g = c.getContext("2d", { willReadFrequently: true }); g.drawImage(tex.image, 0, 0);
  const d = g.getImageData(0, 0, c.width, c.height);
  for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = d.data[i + 3]; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  alphaFrom.set(c, tex.image);
  const t = tex.clone(); t.image = c; t.source = new THREE.Source(c); t.needsUpdate = true;
  alphas.set(tex.image, t);
  return t;
}
/** Does this picture have any see-through part? */
const holes = new WeakMap();
export function hasHoles(t) {
  const img = t?.image;
  if (!img?.width) return false;
  if (!holes.has(img)) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 128;
    const g = cv.getContext("2d", { willReadFrequently: true });
    g.drawImage(img, 0, 0, 128, 128);
    const d = g.getImageData(0, 0, 128, 128).data; let n = 0;
    for (let i = 3; i < d.length; i += 4) if (d[i] < 250) n++;
    holes.set(img, n > 128 * 128 * 0.02);
  }
  return holes.get(img);
}

/** Lays a car along z at its own size, on the ground, nose towards +z, and finds its four wheels so they can turn. */
export function standCar(m, spec, plainTyres) {
  const inner = new THREE.Group().add(m), W = new THREE.Group().add(inner), box = new THREE.Box3(), size = new THREE.Vector3(), c = new THREE.Vector3();
  const lights = []; m.traverse((o) => { if (o.isLight || o.isCamera) lights.push(o); }); lights.forEach((o) => o.removeFromParent());
  for (const o of spec.hide || []) m.getObjectByName(o)?.removeFromParent();
  inner.rotation.y = (spec.turn || 0) * Math.PI / 180;
  W.updateMatrixWorld(true); box.setFromObject(W).getSize(size);
  if (size.x > size.z) { inner.rotation.y += Math.PI / 2; W.updateMatrixWorld(true); box.setFromObject(W).getSize(size); }
  // Its own size. Files count in metres, centimetres or tenths, so only the unit is worked out.
  let unit = 1;
  while (size.z * unit > 10) unit /= 10;
  while (size.z * unit < 1.5) unit *= 10;
  inner.scale.setScalar(spec.length ? spec.length / size.z : unit);      // (length: only for a file stored at no real scale)
  W.updateMatrixWorld(true); box.setFromObject(W).getCenter(c);
  inner.position.set(-c.x, -box.min.y, -c.z);
  W.updateMatrixWorld(true);
  if (spec.windows) {                       // asked for in cars.json: this glass is see-through in the cabin windows (not over the lamps)
    const clear = new Map(), swap = (mat) => {
      if (![].concat(spec.windows.part).includes(mat.name)) return mat;
      if (!clear.has(mat)) { const k = mat.clone(); Object.assign(k, { transparent: true, opacity: spec.windows.opacity, depthWrite: false }); clear.set(mat, k); }
      return clear.get(mat);
    };
    W.traverse((o) => {
      if (!o.isMesh) return;
      box.setFromObject(o).getCenter(c);
      if (c.y > 0.7 && Math.abs(c.z) < 1.7) o.material = Array.isArray(o.material) ? o.material.map(swap) : swap(o.material);
    });
  }
  const out = new THREE.Group();
  const tyre = new RegExp(spec.tyre || "tyre|tire", "i");
  const body = flatten(W, findHubs(W, tyre), tyre, spec); out.add(body);
  if (!plainTyres) blackTyres(body, tyre);
  // a door moulded into the body opens along the door line drawn on it (corners in cars.json); shut, nothing looks different
  if (spec.doors?.cut) for (const side of [1, -1]) cutPanel(body, { name: side > 0 ? "Door_L" : "Door_R", side, outlines: spec.doors.cut });
  return out;
}

/** Black rubber for a car that came back from carworker.js. */
export const tyresOf = (car, spec) => blackTyres(car.children[0], new RegExp(spec.tyre || "tyre|tire", "i"));

const V = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
function eachTriangle(o, fn) {
  const pos = o.geometry.attributes.position, idx = o.geometry.index, n = idx ? idx.count : pos.count;
  for (let t = 0; t < n; t += 3) {
    for (let k = 0; k < 3; k++) V[k].fromBufferAttribute(pos, idx ? idx.getX(t + k) : t + k).applyMatrix4(o.matrixWorld);
    fn(t / 3, V);
  }
}
/** The four hubs, measured from the tyres' own shapes. */
function findHubs(W, tyre) {
  const tyres = [];
  W.traverse((o) => { if (o.isMesh && tyre.test([].concat(o.material).map((x) => x.name).join() + o.name) && !/spare/i.test(o.name)) tyres.push(o); });
  const hubs = ["FL", "FR", "RL", "RR"].map((key) => ({ key, box: new THREE.Box3() }));
  for (const o of tyres) eachTriangle(o, (_t, v) => {
    const x = (v[0].x + v[1].x + v[2].x) / 3, z = (v[0].z + v[1].z + v[2].z) / 3, b = hubs[(z > 0 ? 0 : 2) + (x > 0 ? 0 : 1)].box;
    if (Math.abs(x) < 0.4 || Math.abs(z) < 0.6) return;
    for (const p of v) b.expandByPoint(p);
  });
  for (const h of hubs) {
    if (h.box.isEmpty()) return null;
    h.at = h.box.getCenter(new THREE.Vector3()); const s = h.box.getSize(new THREE.Vector3());
    h.r = Math.max(s.y, s.z) / 2;
    if (h.r < 0.22 || h.r > 0.5 || Math.abs(s.y - s.z) > 0.12) return null;
  }
  return hubs;
}
const GROUP = { doorL: "Door_L", doorR: "Door_R", bonnet: "Bonnet", boot: "Boot", steer: "Steering", wiper: "Wiper", lampF: "Lamp_front", lampR: "Lamp_rear", turnL: "Turn_L", turnR: "Turn_R" }, box2 = new THREE.Box3(), mid = new THREE.Vector3();
function movable(o, mats) {
  if (/mirror_glass/i.test(o.name) || /^mirror(left|right|middle|_rearview_r)?$/i.test(mats[0]?.name || "")) return "mirror";
  const k = partKind(o);
  if (!k && mats.length === 1) {                           // lamps that share one surface front and rear are told apart by where they are
    if (/turn/i.test(mats[0].name)) return box2.setFromObject(o).getCenter(mid).x > 0 ? "turnL" : "turnR";
    if (/Light[A-D]_Material|^glass_lens|^Light_Glass/i.test(mats[0].name)) return "lamp";
  }
  return k === "door" ? (box2.setFromObject(o).getCenter(mid).x > 0 ? "doorL" : "doorR") : k;
}
/** The separate pieces a mesh is made of (triangles that share corners), each with its box. */
function pieces(o) {
  const p = o.geometry.attributes.position, ix = o.geometry.index, n = (ix || p).count, ids = new Map(), up = [], first = new Int32Array(n / 3), v = new THREE.Vector3(), out = new Map();
  const root = (i) => { while (up[i] !== i) i = up[i] = up[up[i]]; return i; }, at = [];
  for (let t = 0; t < n; t += 3) {
    let r = -1;
    for (let k = 0; k < 3; k++) {
      v.fromBufferAttribute(p, ix ? ix.getX(t + k) : t + k).applyMatrix4(o.matrixWorld);
      const key = (Math.round((v.x + 4) * 1000) * 8192 + Math.round((v.y + 1) * 1000)) * 16384 + Math.round((v.z + 6) * 1000);
      let id = ids.get(key); if (id === undefined) { ids.set(key, id = up.length); up.push(id); at.push(v.x, v.y, v.z); }
      if (k) up[root(id)] = r; else { first[t / 3] = id; r = root(id); }
      r = root(r);
    }
  }
  for (let t = 0; t < first.length; t++) { const r = root(first[t]); (out.get(r) || out.set(r, { tris: [], box: new THREE.Box3() }).get(r)).tris.push(t); }
  for (let i = 0; i < up.length; i++) out.get(root(i))?.box.expandByPoint(v.fromArray(at, i * 3));
  return [...out.values()];
}
/** Door glass, mirrors and lamps are often separate pieces in the file. This works out which door or lid each one is fixed to,
    so it moves with it and is never left hanging in the air. */
function fittings(W, spec) {
  const at = new Map(), panels = {}, joins = Object.entries(spec.joins || {}).map(([k, is]) => [k, new RegExp(is)]), b = new THREE.Box3(), c = new THREE.Vector3();
  const set = (o, tris, where) => { let m = at.get(o); if (!m) at.set(o, m = new Map()); for (const t of tris) m.set(t, where); };
  const D = spec.doors && spec.doors.box;                  // doors that have no name in the file: everything within this box, on either side
  W.traverse((o) => {
    if (!o.isMesh) return;
    const k = joins.find(([, is]) => is.test(o.name))?.[0];
    if (k) { const n = (o.geometry.index || o.geometry.attributes.position).count / 3; set(o, Array(n).keys(), k); (panels[k] ||= new THREE.Box3()).expandByObject(o); return; }
    const kind = movable(o, [].concat(o.material));
    if (/^(door[LR]|bonnet|boot)$/.test(kind || "")) (panels[kind] ||= new THREE.Box3()).expandByObject(o);
  });
  if (D) { panels.doorL = new THREE.Box3(new THREE.Vector3(D[0], D[1], D[2]), new THREE.Vector3(1.3, D[3], D[4])); panels.doorR = new THREE.Box3(new THREE.Vector3(-1.3, D[1], D[2]), new THREE.Vector3(-D[0], D[3], D[4])); }
  if (!Object.keys(panels).length) return at;
  const inDoor = (q, glass) => ["doorL", "doorR"].find((k) => {
    const d = panels[k]; if (!d) return false;
    const s = k === "doorL" ? 1 : -1, inner = s > 0 ? q.min.x : -q.max.x, edge = s > 0 ? d.min.x : -d.max.x;
    return inner > Math.max(0.02, edge - (glass ? 0.3 : 0.005)) && q.min.z > d.min.z - 0.04 && q.max.z < d.max.z + 0.04 && q.min.y > d.min.y - 0.01 && q.max.y < d.max.y + (glass ? 0.2 : 0.02);
  });
  W.traverse((o) => {
    if (!o.isMesh || at.has(o)) return;
    const label = o.name + " " + [].concat(o.material).map((m) => m.name).join(), mirror = /mirror/i.test(label), glass = /glass|window|windwo|windwis/i.test(label) && !/lens|lamp|light|black_glass/i.test(label);
    const mine = movable(o, [].concat(o.material)); if (mine && mine !== "mirror" && !/^lamp/.test(mine)) return;
    b.setFromObject(o);
    const near = D && (b.intersectsBox(panels.doorL) || b.intersectsBox(panels.doorR));
    if (!mirror && !glass && !near && !(spec.doors?.also || []).includes(o.name)) return;
    if (/^wheel|tyre|tire|rim_|calip/i.test(o.name)) return;
    for (const q of pieces(o)) {
      let k = inDoor(q.box, glass || mirror);
      if (!k && (spec.doors?.also || []).includes(o.name)) k = q.box.getCenter(c).x > 0 ? "doorL" : "doorR";
      if (!k && mirror && panels.bonnet?.containsPoint(q.box.getCenter(c))) k = "bonnet";
      if (!k && glass && panels.boot) { const p = panels.boot; if (q.box.min.x > p.min.x - 0.03 && q.box.max.x < p.max.x + 0.03 && q.box.min.z > p.min.z - 0.03 && q.box.max.z < p.max.z + 0.35 && q.box.min.y > p.min.y && q.box.max.z < 0) k = "boot"; }
      if (k) set(o, q.tris, k);
    }
  });
  return at;
}
/* Hundreds of little parts would each cost a drawing step. They're drawn together by surface instead, looking just the same,
   with everything inside a wheel (tyre, rim, disc, not the caliper) gathered into that wheel. */
function flatten(W, hubs, tyre, spec) {
  const groups = new Map(), wheelTris = findWheel(W, spec.wheel?.box), fixed = fittings(W, spec);    // "where|surface" -> triangles
  const put = (where, mat, o, tris) => {
    const k = where + "|" + mat.uuid;
    (groups.get(k) || groups.set(k, { where, mat, parts: [] }).get(k)).parts.push({ o, tris });
  };
  W.traverse((o) => {
    if (!o.isMesh || !o.visible) return;
    const g = o.geometry, mats = [].concat(o.material), count = (g.index || g.attributes.position).count / 3;
    const matOf = (t) => { if (mats.length === 1 || !g.groups.length) return mats[0];
      const r = g.groups.find((q) => t * 3 >= q.start && t * 3 < q.start + q.count); return mats[r?.materialIndex ?? 0] || mats[0]; };
    const where = new Array(count).fill("body");
    if (hubs && !/caliper|fender|arch|liner|mud|body|glass|bumper|chassis|paint/i.test(o.name + mats.map((x) => x.name).join())) {
      let inside = 0;
      eachTriangle(o, (t, v) => {
        for (const h of hubs) if (v.every((p) => Math.hypot(p.y - h.at.y, p.z - h.at.z) < h.r * 1.03 && p.x > h.box.min.x - 0.08 && p.x < h.box.max.x + 0.08)) { where[t] = h.key; inside++; break; }
      });
      if (inside < count * 0.98) where.fill("body");
    } else if (hubs && /tyre|tire|rim|wheel/i.test(mats.map((x) => x.name).join()) && !/caliper/i.test(o.name)) {
      eachTriangle(o, (t, v) => { for (const h of hubs) if (v.every((p) => Math.hypot(p.y - h.at.y, p.z - h.at.z) < h.r * 1.03 && Math.abs(p.x - h.at.x) < 0.3)) { where[t] = h.key; break; } });
    }
    const rim = wheelTris.get(o);                          // a steering wheel found by its shape
    if (rim) for (let t = 0; t < count; t++) if (rim[t]) where[t] = "steer";
    const fit = fixed.get(o); if (fit) for (const [t, k] of fit) if (where[t] === "body") where[t] = k;
    const part = movable(o, mats);                         // doors, bonnet, boot, steering wheel, wipers and mirror glass stay separate, so they can work
    if (part === "lamp") eachTriangle(o, (t, v) => { if (where[t] === "body") where[t] = v[0].z > 0 ? "lampF" : "lampR"; });
    else if (part) for (let t = 0; t < count; t++) if (where[t] === "body") where[t] = part;
    const lists = new Map();
    for (let t = 0; t < count; t++) { const mt = matOf(t), k = where[t] + mt.uuid; let l = lists.get(k); if (!l) lists.set(k, l = { where: where[t], mat: mt, tris: [] }); l.tris.push(t); }
    for (const l of lists.values()) put(l.where, l.mat, o, l.tris);
  });
  const root = new THREE.Group(), wheels = {};
  if (hubs) for (const h of hubs) { const w = wheels[h.key] = new THREE.Group(); w.name = "Wheel_" + h.key; w.position.copy(h.at); root.add(w); }
  for (const k in GROUP) if ([...groups.values()].some((g) => g.where === k)) { const w = wheels[k] = new THREE.Group(); w.name = GROUP[k]; root.add(w); }
  const v = new THREE.Vector3(), nm = new THREE.Matrix3();
  for (const { where, mat, parts } of groups.values()) {
    const corners = parts.reduce((a, p) => a + p.tris.length * 3, 0), P = new Float32Array(corners * 3), N = new Float32Array(corners * 3);
    const uvs = ["uv", "uv1"].filter((k) => parts.some((p) => p.o.geometry.attributes[k])).map((k) => ({ k, a: new Float32Array(corners * 2) }));
    const col = mat.vertexColors && parts.some((p) => p.o.geometry.attributes.color) ? new Float32Array(corners * 3).fill(1) : null;
    const from = wheels[where]?.position || new THREE.Vector3();
    let i = 0;
    for (const { o, tris } of parts) {
      const g = o.geometry, A = g.attributes, flip = o.matrixWorld.determinant() < 0;
      if (!A.normal) g.computeVertexNormals();
      nm.getNormalMatrix(o.matrixWorld);
      for (const t of tris) for (let k = 0; k < 3; k++, i++) {
        const q = t * 3 + (flip ? 2 - k : k), j = g.index ? g.index.getX(q) : q;
        v.fromBufferAttribute(A.position, j).applyMatrix4(o.matrixWorld).sub(from).toArray(P, i * 3);
        v.fromBufferAttribute(g.attributes.normal, j).applyMatrix3(nm).normalize().toArray(N, i * 3);
        for (const u of uvs) { const s = A[u.k]; if (s) { u.a[i * 2] = s.getX(j); u.a[i * 2 + 1] = s.getY(j); } }
        if (col && A.color) { col[i * 3] = A.color.getX(j); col[i * 3 + 1] = A.color.getY(j); col[i * 3 + 2] = A.color.getZ(j); }
      }
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(P, 3)); geo.setAttribute("normal", new THREE.BufferAttribute(N, 3));
    for (const u of uvs) geo.setAttribute(u.k, new THREE.BufferAttribute(u.a, 2));
    if (col) geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(geo, mat);
    if (/^mirror/i.test(mat.name) && wheels[where]) mesh.name = "Mirror_glass"; else
    mesh.name = where === "mirror" ? "Mirror_glass" : wheels[where] && where.length === 2 ? where + "_" + mat.name.replace(/wheel|tire|tyre|rim/gi, "part") : "part";
    (wheels[where] || root).add(mesh);
  }
  root.userData.rigged = !!hubs;
  return root;
}

/* Paint chosen in the Garage. The car's own materials are never changed: a repainted copy of the bodywork takes their place
   while a colour is chosen, and the originals go back for "Factory paint". Where the paint is part of a picture, only the
   shades of the paint itself take the new colour; badges, stripes, trim and shadows drawn in the picture stay as they are. */
// from: the paint's own shade; dark: its black or bare-carbon panels are bodywork too; glow: a light of its own is part of the colour and goes with it
export const OWN_PAINT = {
  "1960-chevrolet-corvette-c1": { mats: /^body$/, from: "#ffffff" }, "1967-chevrolet-corvette-sting-ray-427": { mats: /^body$/, from: "#ffffff" },
  "1970-buick-gsx": { mats: /^body$/, from: "#ffffff" }, "1987-buick-regal-gnx": { mats: /^body$/, from: "#ffffff" },
  "2009-bugatti-veyron-164": { mats: /^body(_2)?$/, from: "#480404", dark: true }, "2011-bugatti-veyron-164-super-sport": { mats: /^(body(_2)?|carbon_fiber)$/, from: "#ff1800", dark: true },
  "2009-pagani-zonda-r": { mats: /^(paint_satin_black|carbon_4step_(gloss|matt))$/, from: "#0c0c0d", dark: true },
  "2019-ajlani-drakuma": { mats: /^carpaint_custom02/, from: "#dd8800" },
  "2021-toyota-gr-supra-a91-cf-edition": { mats: /PaintTNR/ }, "2024-kuhl-gr-supra-90r-gtwr-spec-d": { mats: /PaintTNR/ },
  "2025-kuhl-racing-a90-gr-supra-spec-d": { mats: /PaintTNR/ }, "2025-toyota-gr-supra-adro-widebody-kit": { mats: /PaintTNR/ },
  "2024-lotus-evija-x": { mats: /^Ext$/, from: "#202020" },
  "2025-tushek-aeon-e": { mats: /^carpaint_(custom01|roof)$/, from: "#f4f4f4", glow: true }, "2026-tushek-aeon-r-concept": { mats: /^paint_(yellow_)?shader/ },
  "koenigsegg-jesko-attack": { mats: /^carpaint/, from: "#441678" }, "lamborghini-aventador-roadster-wwwvecarzcom": { mats: /^car_paint$/, from: "#cccccc" },
  "lamborghini-terzo-millenio": { mats: /^carpaint(?!_carbon)/, from: "#022f88" }, "mclaren-620r-250-followers": { mats: /^body$/, from: "#050505", dark: true },
  "pagani-huayra-bc": { mats: /^carpaint/, from: "#e88404" }, "pininfarina-h2-speed": { mats: /^carpaint/, from: "#d88404" },
  "shelby-cobra-daytona-coupe-200-followers": { mats: /^Flipflop blueblack1?$/ },
};
const painted = new WeakMap();
function repainted(THREE, m, from, hex, finish, spec) {
  let all = painted.get(m); if (!all) painted.set(m, all = {});
  let p = all[finish];
  if (!p) {
    p = all[finish] = finish ? finishCopy(THREE, m, finish) : m.clone(); p.name = m.name; const glow = spec.glow && p.emissive?.clone();
    if (glow) p.userData.glow = glow;
    const own = p.userData.ownColour = { value: 0 };
    const u = p.userData.paintTo = { value: new THREE.Color() }, k = { value: new THREE.Color(from) }, before = m.onBeforeCompile;
    p.onBeforeCompile = (sh, r) => {
      before?.call(m, sh, r);
      sh.uniforms.uPaintTo = u; sh.uniforms.uPaintFrom = k; sh.uniforms.uOwnColour = own;
      if (finish) finishShader(sh, finish);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uPaintTo, uPaintFrom; uniform float uOwnColour;")
        .replace("#include <map_fragment>", `#include <map_fragment>
          {
            const vec3 L = vec3(0.2126, 0.7152, 0.0722);
            float lum = dot(diffuseColor.rgb, L), shade = lum / max(dot(uPaintFrom, L), 0.002);
            float off = distance(sqrt(max(diffuseColor.rgb, 0.0)), sqrt(uPaintFrom * shade));
            float other = smoothstep(0.1, 0.24, off);${spec.dark ? `
            float black = 1.0 - smoothstep(0.02, 0.09, max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b))); other = min(other, 1.0 - black); shade = mix(shade, 1.0, black);` : ""}
            shade = min(shade, 1.25);
            diffuseColor.rgb = mix(uPaintTo * shade, diffuseColor.rgb, max(other, uOwnColour));${finish ? "\n            finMask = 1.0 - other;" : ""}
          }`);
    };
    p.customProgramCacheKey = () => "own-paint" + finish + (spec.dark ? "dark" : "") + (m.customProgramCacheKey?.() || "");
  }
  p.userData.ownColour.value = hex ? 0 : 1; if (hex) p.userData.paintTo.value.set(hex);
  if (p.userData.glow) hex ? p.emissive.set(0) : p.emissive.copy(p.userData.glow);
  return p;
}
/** All the pieces of bodywork on a car, found once per car. */
export function bodywork(root, id) {
  const spec = OWN_PAINT[id] || { mats: /^(body|car_?paint|paint)/i }, list = [];
  root.traverse((o) => {
    if (!o.isMesh || o.userData.lamp) return;
    [].concat(o.material).forEach((m, i) => { if (spec.mats.test(m.name) && !(spec.not?.test(o.name))) list.push({ o, i, m, spec, from: spec.from || (m.map ? "#ffffff" : "#" + m.color.getHexString()) }); });
  });
  return list;
}
export function paintOwn(THREE, list, hex, finish = "") {
  if (finish === "fibre" && !hex) hex = BARE_FIBRE;
  for (const { o, i, m, from, spec } of list) {
    const use = hex || finish ? repainted(THREE, m, from, hex, finish, spec) : m;
    if (Array.isArray(o.material)) { o.material = o.material.slice(); o.material[i] = use; } else o.material = use;
  }
}
