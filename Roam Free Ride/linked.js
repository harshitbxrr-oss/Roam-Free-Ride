/* A worker does not know where "three" is, so the addresses are written into a copy of its code first. */
const made = new Map();
export function linked(url) {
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
