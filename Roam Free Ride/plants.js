/* The trees, bushes and flowers of every landscape: our own models (tools/lands/plants.py, models/lands/plants.bin). Each landscape has its own mix,
   of kinds that would grow there. firs and leafy: [kind, share]; low: bushes, plants and flowers; trees, plants: how many on 200 m of road. */
const TAU = Math.PI * 2;
export const GREEN = {
  "Pine Forest": { trees: 26, plants: 60, firs: [["spruce", 4], ["redpine", 3], ["bluespruce", 1]], leafy: [["silverbirch", 3], ["oak", 1], ["rowan", 1]], low: [["bigfern", 5], ["foxglove", 2], ["hosta", 2], ["goldbush", 1]] },
  "Lakeside": { trees: 26, plants: 84, firs: [["spruce", 1], ["redpine", 1]], leafy: [["willow", 4], ["silverbirch", 3], ["poplar", 2], ["cherry", 2], ["greenmaple", 2]], low: [["reeds", 4], ["iris", 3], ["lupin", 3], ["hosta", 1], ["azalea", 1], ["buttercup", 2]] },
  "Hill Village": { trees: 22, plants: 90, firs: [["cypress", 2]], leafy: [["cherrywhite", 3], ["cherry", 3], ["poplar", 2], ["oak", 2], ["rowan", 2]], low: [["roses", 3], ["hydrangea", 3], ["tulip", 3], ["lavender", 3], ["sunflower", 2], ["marigold", 2]] },
  "Coast Road": { trees: 20, plants: 70, firs: [["cypress", 3], ["redpine", 4]], leafy: [["fanpalm", 2], ["jacarandas", 2]], low: [["agave", 3], ["lavender", 3], ["pampas", 2], ["goldbush", 2], ["redpoppy", 2]] },
  "Desert Canyon": { trees: 15, plants: 34, firs: [], leafy: [["saguaro", 4], ["joshua", 4], ["snag", 1]], low: [["agave", 5], ["juniper", 2], ["goldbush", 1]] },
  "Snowy Pass": { trees: 26, plants: 0, firs: [["snowfir", 5], ["bluespruce", 3], ["spruce", 2]], leafy: [["snag", 1]], low: [] },
  "Autumn Woods": { trees: 28, plants: 70, firs: [["larch", 3], ["spruce", 1]], leafy: [["maple", 5], ["rowan", 2], ["silverbirch", 2], ["oak", 2]], low: [["bigfern", 2], ["aster", 3], ["pampas", 1], ["heather", 2], ["marigold", 1]] },
  "Highland Moor": { trees: 16, plants: 90, firs: [["redpine", 3], ["larch", 1]], leafy: [["rowan", 3], ["silverbirch", 3], ["snag", 1]], low: [["heather", 7], ["thistle", 3], ["goldbush", 3], ["juniper", 1]] },
  "Savanna": { trees: 15, plants: 46, firs: [], leafy: [["acacia", 5], ["baobab", 2], ["flame", 1], ["snag", 1]], low: [["pampas", 5], ["agave", 1], ["goldbush", 1]] },
  "Island Causeway": { trees: 22, plants: 60, firs: [], leafy: [["coconut", 5], ["fanpalm", 3], ["banana", 3], ["flame", 2], ["jacarandas", 1]], low: [["orchid", 3], ["hydrangea", 2], ["hosta", 2], ["lily", 2], ["azalea", 1]] },
  "Ladakh": { trees: 7, plants: 26, firs: [["juniper", 0]], leafy: [["poplar", 5], ["willow", 2]], low: [["juniper", 4], ["edelweiss", 3], ["thistle", 1]] },
  "Spiti Valley": { trees: 6, plants: 24, firs: [], leafy: [["poplar", 4], ["willow", 1]], low: [["juniper", 4], ["edelweiss", 3]] },
  "Manali": { trees: 16, plants: 70, firs: [["spruce", 2], ["bluespruce", 1], ["redpine", 1]], leafy: [["cherrywhite", 2], ["poplar", 1], ["greenmaple", 2], ["willow", 1]], low: [["bigfern", 3], ["iris", 2], ["lupin", 2], ["foxglove", 1], ["azalea", 1]] },
  "Uttarakhand": { trees: 16, plants: 70, firs: [["redpine", 4], ["spruce", 1]], leafy: [["oak", 2], ["cherry", 2], ["rowan", 1]], low: [["bigfern", 3], ["goldbush", 1], ["azalea", 2], ["aster", 2]] },
  "Agra & Varanasi": { trees: 14, plants: 60, firs: [], leafy: [["flame", 2], ["jacarandas", 1], ["eucalypt", 2], ["banana", 1], ["datepalm", 1]], low: [["marigold", 5], ["roses", 2], ["pampas", 2], ["reeds", 1]] },
  "Rajasthan": { trees: 9, plants: 34, firs: [], leafy: [["datepalm", 3], ["acacia", 4], ["snag", 1]], low: [["agave", 3], ["pampas", 2], ["goldbush", 1]] },
  "Rann of Kutch": { trees: 3, plants: 0, firs: [], leafy: [["acacia", 1]], low: [] },
  "Goa & Konkan": { trees: 18, plants: 64, firs: [], leafy: [["coconut", 6], ["banana", 3], ["fanpalm", 1], ["flame", 2]], low: [["hosta", 2], ["orchid", 2], ["hydrangea", 1], ["lily", 2], ["bigfern", 1]] },
  "Munnar": { trees: 13, plants: 50, firs: [["cypress", 1]], leafy: [["eucalypt", 4], ["jacarandas", 2], ["flame", 1], ["bamboo", 2]], low: [["bigfern", 4], ["hydrangea", 2], ["orchid", 2]] },
  "Tamil Coast": { trees: 15, plants: 44, firs: [], leafy: [["fanpalm", 5], ["coconut", 3], ["banana", 1], ["flame", 1]], low: [["marigold", 2], ["agave", 2], ["lily", 1]] },
  "Darjeeling & Sikkim": { trees: 16, plants: 74, firs: [["spruce", 2], ["cypress", 2]], leafy: [["cherry", 2], ["cherrydeep", 1], ["bamboo", 2], ["rowan", 1]], low: [["bigfern", 4], ["orchid", 3], ["azalea", 3], ["hydrangea", 1]] },
  "Meghalaya & Tawang": { trees: 17, plants: 74, firs: [["redpine", 2]], leafy: [["bamboo", 5], ["banana", 3], ["cherry", 1]], low: [["bigfern", 5], ["orchid", 3], ["hosta", 2]] },
  "Valley of Flowers": { trees: 36, plants: 96, firs: [["spruce", 3], ["bluespruce", 2], ["redpine", 1], ["larch", 1]], leafy: [["cherry", 5], ["cherrydeep", 4], ["cherrywhite", 3], ["weepingcherry", 3], ["silverbirch", 2], ["rowan", 1], ["greenmaple", 1], ["willow", 1], ["jacarandas", 1]], low: [["azalea", 3], ["hydrangea", 2], ["roses", 2], ["goldbush", 1], ["heather", 2], ["juniper", 1], ["bigfern", 2], ["hosta", 2], ["pampas", 1], ["thistle", 1], ["reeds", 1]] },
};
/** The flowers that grow in great beds in the Valley of Flowers, besides those it has had. */
export const BEDS = ["tulip", "lupin", "redpoppy", "lavender", "sunflower", "iris", "lily", "marigold", "foxglove", "allium", "cornflower", "aster", "buttercup", "edelweiss", "delphinium", "orchid"];
export const pick = (list, u) => { let all = 0; for (const [, n] of list) all += n; u *= all; for (const [name, n] of list) if ((u -= n) < 0) return name; return list.at(-1)?.[0]; };
/** One tree's own shade: a little lighter or darker than its neighbour. */
const shade = (r) => { const g = 0.86 + r() * 0.3, w = (r() - 0.5) * 0.1; return [g * (1 + w), g, g * (1 - w)]; };
/** Sinks in slopes and stands clear of the road by its own width. Sets out the plants of one piece of road.
    o: { L, name, r, z0, z1, spot(z, d) → [x, z], ground, free(x, z, room), rail, road(z), solid, trees: whether the trees too }. Gives a map of kind → places. */
export function* setOut(o) {
  const G = GREEN[o.name], { L, r, z0, z1 } = o, lists = new Map(), put = (name, s) => { if (!lists.has(name)) lists.set(name, []); lists.get(name).push(s); }; if (!G) return lists;
  const wood = o.trees ? [...G.firs, ...G.leafy].filter((k) => k[1] > 0 && L.g[k[0]]) : [], many = Math.round((G.trees || 0) * (o.less || 1)); let tries = 0;
  for (let n = 0; wood.length && n < many && tries < many * 5; tries++) {
    if (tries % 12 === 11) yield; const name = pick(wood, r()), I = L.info[name], k = 0.72 + r() * 0.62, wide = Math.max(I.hi[0], -I.lo[0], I.hi[2], -I.lo[2]) * k, z = z0 - r() * (z0 - z1), side = r() < 0.5 ? -1 : 1, d = o.rail + 2.2 + wide + Math.pow(r(), 1.5) * 62, [x, zz] = o.spot(z, side * d);
    if (zz > z0 || zz < z1 || !o.free(x, zz, Math.min(3.2, wide * 0.6))) continue; const h = o.ground(x, zz), rise = Math.hypot(o.ground(x + 2, zz) - h, o.ground(x, zz + 2) - h) / 2; if (rise > 0.9 || h - o.road(zz) < -2 || h - o.road(zz) > 70) continue;
    put(name, [x, h - 0.12 - rise * 0.35, zz, r() * TAU, k, shade(r)]); o.solid.push({ x, z: zz, r: Math.min(1.1, name === "baobab" ? 1.1 * k : 0.34 * k) }); n++;
  }
  const low = G.low.filter((k) => L.g[k[0]]), all = Math.round((G.plants || 0) * (o.less || 1));
  for (let n = 0, t = 0; low.length && n < all && t < all; t++) {              // in small groups of one kind
    if (t % 6 === 5) yield; const name = pick(low, r()), z = z0 - r() * (z0 - z1), side = r() < 0.5 ? -1 : 1, d = o.rail + 1.6 + Math.pow(r(), 1.5) * 34, some = 2 + Math.floor(r() * 5);
    for (let c = 0; c < some && n < all; c++) { const k = 0.8 + r() * 0.6, [x, zz] = o.spot(z + (r() - 0.5) * 5, side * (d + (r() - 0.2) * 4)); if (zz > z0 || zz < z1 || !o.free(x, zz, 0.6)) continue; const h = o.ground(x, zz), rel = h - o.road(zz); if (rel < -2.2 || rel > 30 || Math.abs(o.ground(x + 1.5, zz) - h) > 1.2) continue; put(name, [x, h - 0.05, zz, r() * TAU, k, shade(r)]); n++; }
  }
  return lists;
}
/** Puts them there. lod(mesh, near, far): changes to the simpler shape at a distance. */
export function plantAll(L, lists, group, close, lod) {
  for (const [name, spots] of lists) { const far = L.g[name + "far"], tree = !!far || ["banana", "saguaro", "joshua", "snag"].includes(name), im = L.many(name, spots, "leaf", tree); if (!im) continue; im.name = name; (tree ? group : close || group).add(im); if (far) lod(im, L.g[name], far); }
}
