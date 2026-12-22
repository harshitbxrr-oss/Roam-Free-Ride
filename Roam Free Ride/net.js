// Private drive: up to four friends on the same road. One of them hosts; the others join with the code. The devices talk to each
// other directly (WebRTC); PeerJS's free public service only introduces them. The library is fetched when a private drive is first opened.
const LIB = "https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js", PREFIX = "roam-free-ride-";
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", SEATS = 4;
export const cleanCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
export const cleanName = (s) => String(s || "").replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14);
const newCode = () => [...crypto.getRandomValues(new Uint32Array(6))].map((n) => LETTERS[n % LETTERS.length]).join("");
const num = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const text = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");

/** What arrives comes from another person's device: only these messages, with only these values, are let through. */
const READ = {
  hi: (m) => ({ t: "hi", name: cleanName(m.name) || "Friend", car: text(m.car, 90), carName: text(m.carName, 40), color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : null, finish: text(m.finish, 12) }),
  at: (m) => (Array.isArray(m.p) && m.p.length === 9 && m.p.every((v) => num(v, -1e7, 1e7)) && Math.abs(m.p[4]) < 7 && Math.abs(m.p[5]) < 200 ? { t: "at", p: m.p } : null),
  sky: (m) => ({ t: "sky", time: text(m.time, 12), weather: text(m.weather, 12) }),
  race: (m) => ([3000, 5000, 10000].includes(m.len) && num(m.land, 0, 9) && Array.isArray(m.grid) && m.grid.length <= SEATS && m.grid.every((v) => num(v, 0, 99)) ? { t: "race", len: m.len, land: Math.floor(m.land), grid: m.grid } : null),
  fin: (m) => (num(m.time, 1, 7200) ? { t: "fin", time: m.time } : null),
  best: (m) => ([3000, 5000, 10000].includes(m.len) && num(m.time, 1, 7200) ? { t: "best", len: m.len, time: m.time } : null),
};
const HOST_ONLY = new Set(["sky", "race"]);
const read = (m) => (m && typeof m === "object" && Object.hasOwn(READ, m.t) ? READ[m.t](m) : null);

const WHY = {
  "peer-unavailable": "No private drive has that code. Check it with your friend: the drive has to be open on their device.",
  "browser-incompatible": "This browser can't connect to other players. Try a current Chrome, Edge, Firefox or Safari.",
};
const OFFLINE = "Couldn't reach the service that connects players. Check the internet connection and try again.";
const BLOCKED = "Found the drive but couldn't connect to it. Some school, office and mobile networks block direct connections: try another network.";

let lib = null;
const loadLib = () => (lib ||= new Promise((ok, no) => {
  if (window.Peer) return ok(window.Peer);
  const s = document.createElement("script"); s.src = LIB; s.crossOrigin = "anonymous"; s.onload = () => (window.Peer ? ok(window.Peer) : no()); s.onerror = no; document.head.append(s);
}).catch((e) => { lib = null; throw e; }));

/** on: { change(), message(id, m), joined(id), left(id), closed(why) } */
export function createNet(on) {
  const net = { role: null, status: "off", code: "", why: "", id: 0 };
  let peer = null, links = new Map(), next = 1, run = 0, timer = 0;                // links: host: id -> connection; guest: 0 -> the host
  const set = (o) => { Object.assign(net, o); on.change(); };
  function shut() { run++; clearTimeout(timer); const p = peer; peer = null; links.clear(); if (p) p.destroy(); }
  function fail(why) { const was = net.status; shut(); set({ role: null, status: "off", why, id: 0 }); if (was === "on") on.closed(why); }
  const post = (c, m) => { if (c?.open) try { c.send(m); } catch {} };
  /** Sends a message to everyone else. */
  function send(m) { if (net.status !== "on") return; for (const c of links.values()) post(c, net.role === "host" ? { f: 0, m } : m); }

  async function open(id) {
    const mine = ++run; let Peer;
    try { Peer = await loadLib(); } catch { if (mine === run) fail(OFFLINE); return null; }
    if (mine !== run) return null;
    peer = id ? new Peer(id, { debug: 0 }) : new Peer({ debug: 0 });
    const p = peer;
    timer = setTimeout(() => { if (mine === run && net.status === "wait") fail(net.found ? BLOCKED : OFFLINE); }, 45000);                                               // a slow phone or laptop needs its time
    p.on("disconnected", () => { if (mine === run && net.status === "on" && !p.destroyed) setTimeout(() => { if (mine === run && p.disconnected && !p.destroyed) p.reconnect(); }, 3000); });      // drives already joined go on without the service
    return { p, live: () => mine === run };
  }
  async function host() {
    shut(); set({ role: "host", status: "wait", why: "", code: newCode(), id: 0, found: false });
    const o = await open(PREFIX + net.code); if (!o) return;
    o.p.on("open", () => { if (o.live() && net.status !== "on") { clearTimeout(timer); set({ status: "on" }); on.joined(0, true); } });
    o.p.on("error", (e) => { if (!o.live() || net.status === "on") return; if (e.type === "unavailable-id") return host(); fail(WHY[e.type] || OFFLINE); });
    o.p.on("connection", (c) => {
      if (!o.live()) return c.close();
      let id = 0, count = 0, tick = 0;
      const gone = () => { if (id && links.get(id) === c) { links.delete(id); for (const k of links.values()) post(k, { f: id, gone: 1 }); on.left(id); on.change(); } };
      c.on("open", () => {
        if (links.size >= SEATS - 1) { post(c, { full: 1 }); setTimeout(() => c.close(), 500); return; }
        id = next++; links.set(id, c); post(c, { you: id }); on.joined(id); on.change();
      });
      c.on("data", (d) => {
        const now = performance.now(); if (now - tick > 1000) { tick = now; count = 0; } if (++count > 60 || !id) return;
        const m = read(d); if (!m || HOST_ONLY.has(m.t)) return;
        for (const [k, other] of links) if (k !== id) post(other, { f: id, m });
        on.message(id, m);
      });
      c.on("close", gone); c.on("error", gone);
    });
  }
  async function join(code) {
    shut(); code = cleanCode(code); set({ role: "guest", status: "wait", why: "", code, id: 0, found: false });
    if (code.length !== 6) return fail("A code has six letters and numbers.");
    const o = await open(); if (!o) return;
    o.p.on("error", (e) => { if (o.live() && net.status !== "on") fail(WHY[e.type] || OFFLINE); });
    o.p.on("open", () => {
      if (!o.live() || links.size) return;
      net.found = true; const c = o.p.connect(PREFIX + code, { reliable: true, serialization: "json" }); links.set(0, c);
      c.on("data", (d) => {
        if (!o.live() || !d || typeof d !== "object") return;
        if (d.full) return fail("That drive is full: four drivers is the most.");
        if (num(d.you, 1, 999)) { clearTimeout(timer); set({ status: "on", id: d.you }); on.joined(d.you, true); return; }
        if (!num(d.f, 0, 999) || d.f === net.id) return;
        if (d.gone) return on.left(d.f);
        const m = read(d.m); if (m && (d.f === 0 || !HOST_ONLY.has(m.t))) on.message(d.f, m);
      });
      c.on("close", () => { if (o.live()) fail(net.status === "on" ? "The host ended the private drive." : BLOCKED); });
      c.on("error", () => { if (o.live()) fail(BLOCKED); });
    });
  }
  function leave() { shut(); set({ role: null, status: "off", why: "", code: "", id: 0 }); }
  addEventListener("pagehide", shut);
  return { net, host, join, leave, send, sendTo(id, m) { post(links.get(id), { f: 0, m }); } };
}
