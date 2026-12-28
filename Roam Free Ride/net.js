// Private drive: up to four friends on the same road. One of them hosts; the others join with the code. The devices talk to each
// other directly (WebRTC); PeerJS's free public service only introduces them. The library is fetched when a private drive is first opened.
import { cleanSignal } from "./voice.js";
import { cleanFilm, cleanFilmSignal } from "./film.js";
const LIB = "https://cdn.jsdelivr.net/npm/peerjs@1.5.4/dist/peerjs.min.js", PREFIX = "roam-free-ride-";
const LETTERS = "ABCDEFGHJKMNPQRSTUVWXYZ23456789", SEATS = 4;
export const cleanCode = (s) => String(s || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
export const cleanName = (s) => String(s || "").replace(/[^\p{L}\p{N} .'-]/gu, "").replace(/\s+/g, " ").trim().slice(0, 14);
const newCode = () => [...crypto.getRandomValues(new Uint32Array(6))].map((n) => LETTERS[n % LETTERS.length]).join("");
const num = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const text = (v, n) => (typeof v === "string" ? v.slice(0, n) : "");

const roads = (v) => (/^(all|india|valley|[0-9])$/.test(v) ? v : "all");                 // which roads the drive is on
/** What arrives comes from another person's device: only these messages, with only these values, are let through. */
const READ = {
  hi: (m) => ({ t: "hi", name: cleanName(m.name) || "Friend", car: text(m.car, 90), carName: text(m.carName, 40), color: /^#[0-9a-f]{6}$/i.test(m.color) ? m.color : null, finish: text(m.finish, 12), mic: m.mic === true, ready: m.ready !== false }),
  sig: cleanSignal, fsig: cleanFilmSignal, film: cleanFilm,
  ask: (m) => ({ t: "ask", run: m.run === true, seek: num(m.seek, 0, 86400) ? m.seek : null }),
  snake: (m) => (Number.isInteger(m.k) && num(m.k, 0, 9) && num(m.at, 0, 1e12) ? { t: "snake", k: m.k, at: m.at } : null),
  set: () => ({ t: "set" }), begin: (m) => (num(m.at, 0, 1e12) ? { t: "begin", at: m.at } : null),
  at: (m) => (Array.isArray(m.p) && (m.p.length === 9 || m.p.length === 10) && m.p.every((v) => num(v, -1e7, 1e7)) && Math.abs(m.p[4]) < 7 && Math.abs(m.p[5]) < 200 ? { t: "at", p: m.p } : null),
  sky: (m) => ({ t: "sky", time: text(m.time, 12), weather: text(m.weather, 12), route: roads(m.route), at: num(m.at, 0, 1e6) ? m.at : -1 }),
  map: (m) => (num(m.z, -1e7, 1e7) ? { t: "map", route: roads(m.route), z: m.z, park: m.park === true } : null),
  race: (m) => ([3000, 5000, 10000].includes(m.len) && num(m.land, 0, 22) && Array.isArray(m.grid) && m.grid.length <= SEATS && m.grid.every((v) => num(v, 0, 99)) ? { t: "race", len: m.len, land: Math.floor(m.land), grid: m.grid } : null),
  fin: (m) => (num(m.time, 1, 7200) ? { t: "fin", time: m.time } : null),
  best: (m) => ([3000, 5000, 10000].includes(m.len) && num(m.time, 1, 7200) ? { t: "best", len: m.len, time: m.time } : null),
};
const HOST_ONLY = new Set(["sky", "race", "map", "begin"]);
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
  if (window.RFR_PEER) { const early = window.RFR_PEER; window.RFR_PEER = null; return early.then(() => ok(window.Peer), no); }      // already on its way: opened from a friend's link
  const s = document.createElement("script"); s.src = LIB; s.crossOrigin = "anonymous"; s.onload = () => (window.Peer ? ok(window.Peer) : no()); s.onerror = no; document.head.append(s);
}).catch((e) => { lib = null; throw e; }));

/** on: { change(), message(id, m), joined(id), left(id), closed(why) } */
export function createNet(on) {
  const net = { role: null, status: "off", code: "", why: "", id: 0, ahead: 0 };      // ahead: how far the host's clock is ahead of this device's (ms)
  let peer = null, links = new Map(), next = 1, run = 0, timer = 0, beat = 0;                // links: host: id -> connection; guest: 0 -> the host
  const set = (o) => { Object.assign(net, o); on.change(); };
  function shut(now) {
    run++; clearTimeout(timer); clearInterval(beat); const p = peer; peer = null;
    if (net.role === "host") for (const c of links.values()) post(c, { bye: 1 });
    links.clear(); if (p) now === true ? p.destroy() : setTimeout(() => p.destroy(), 250);                 // long enough for the goodbye to leave
  }
  /* Beside the line that brings everything in order there is a fast one: where the cars are. A place that got lost is not sent again, so a lost one never holds up those after it. */
  function quick(c, got) {
    try { const f = c.peerConnection.createDataChannel("fast", { negotiated: true, id: 101, ordered: false, maxRetransmits: 0 }); f.onmessage = (e) => { if (typeof e.data !== "string" || e.data.length > 600) return; let d; try { d = JSON.parse(e.data); } catch { return; } got(d); }; c.fast = f; } catch {}
  }
  const dash = (c, m) => { if (c?.fast?.readyState === "open" && c.fast.bufferedAmount < 4000) try { c.fast.send(JSON.stringify(m)); return; } catch {} if (c?.fast?.readyState !== "open") post(c, m); };
  /* One clock for all: the guests ask the host for the time, and the answers that came back quickest count. */
  let answers = [];
  const askTime = () => dash(links.get(0), { ck: performance.now() });
  function toldTime(d) { const now = performance.now(), took = now - d.ck; if (!(took >= 0 && took < 5000) || !num(d.b, 0, 1e12)) return; answers.push({ took, ahead: d.b + took / 2 - now }); if (answers.length > 12) answers.shift(); const best = [...answers].sort((a, b) => a.took - b.took).slice(0, 3); net.ahead = best.reduce((a, b) => a + b.ahead, 0) / best.length; }
  /** Every four seconds a sign of life goes to the other side; one that has been silent for half a minute is gone, whatever its connection says. */
  function watch(gone) {
    clearInterval(beat);
    beat = setInterval(() => { if (net.role === "guest") askTime(); for (const [id, c] of [...links]) { post(c, { k: 1 }); if ((c.quiet = (c.quiet || 0) + 1) > 7) gone(id, c); } }, 4000);
  }
  /** The service can forget a host whose own side still looks connected, and then nobody could join any more. So the host writes to itself now and then; with no answer it signs in again. The drive goes on meanwhile. */
  function stayKnown(o) {
    let asked = 0, wait = 0, socket = null;
    const check = () => {
      const p = o.p; if (!o.live()) { clearInterval(every); document.removeEventListener("visibilitychange", check); return; }
      if (p.disconnected || p.destroyed) return;
      if (socket !== p.socket) { socket = p.socket; asked = 0; socket?.on?.("message", (m) => { if (m?.src === p.id) asked = 0; }); }
      if (asked && ++wait > 2) { asked = 0; p.disconnect(); return; }                       // "disconnected" signs in again
      if (!asked) wait = 0;
      asked = 1; socket?.send?.({ type: "CANDIDATE", payload: {}, dst: p.id });
    };
    const every = setInterval(check, 5000); document.addEventListener("visibilitychange", check); check();
  }
  function fail(why) { const was = net.status; shut(); set({ role: null, status: "off", why, id: 0 }); if (was === "on") on.closed(why); }
  const post = (c, m) => { if (c?.open) try { c.send(m); } catch {} };
  /** Sends a message to everyone else. */
  function send(m) { if (net.status !== "on") return; for (const c of links.values()) post(c, net.role === "host" ? { f: 0, m } : m); }
  /** The same by the fast line: for what is out of date a moment later. */
  function sendFast(m) { if (net.status !== "on") return; for (const c of links.values()) dash(c, net.role === "host" ? { f: 0, m } : m); }

  /** Signs in at the service; it sometimes takes the call and then says nothing, so after eight seconds it is called afresh. wire(o) listens to the new line. */
  async function open(id, wire) {
    const mine = ++run; let Peer;
    try { Peer = await loadLib(); } catch { if (mine === run) fail(OFFLINE); return; }
    if (mine !== run) return;
    timer = setTimeout(() => { if (mine === run && net.status === "wait") fail(net.found ? BLOCKED : OFFLINE); }, 45000);                                               // a slow phone or laptop needs its time
    const call = () => {
      const p = peer = new Peer(id, { debug: 0 }), o = { p, live: () => mine === run && peer === p };
      p.on("disconnected", () => { if (o.live() && net.status === "on" && !p.destroyed) setTimeout(() => { if (o.live() && p.disconnected && !p.destroyed) p.reconnect(); }, 1500); });      // drives already joined go on without the service
      wire(o);
      setTimeout(() => { if (o.live() && !p.open && net.status === "wait") { peer = null; p.destroy(); call(); } }, 8000);
    };
    call();
  }
  function host() {
    shut(); set({ role: "host", status: "wait", why: "", code: newCode(), id: 0, found: false });
    open(PREFIX + net.code, (o) => {
      o.p.on("open", () => { if (o.live() && net.status !== "on") { clearTimeout(timer); set({ status: "on" }); on.joined(0, true); watch((id, c) => { c.lost?.(); c.close(); }); stayKnown(o); } });
      o.p.on("error", (e) => { if (!o.live() || net.status === "on") return; if (e.type === "unavailable-id") return host(); fail(WHY[e.type] || OFFLINE); });
      o.p.on("connection", (c) => {
        if (!o.live()) return c.close();
        let id = 0, count = 0, tick = 0;
        const gone = () => { if (id && links.get(id) === c) { links.delete(id); for (const k of links.values()) post(k, { f: id, gone: 1 }); on.left(id); on.change(); } };
        c.lost = gone;
        c.on("open", () => {
          if (links.size >= SEATS - 1) { post(c, { full: 1 }); setTimeout(() => c.close(), 500); return; }
          id = next++; links.set(id, c); quick(c, got); post(c, { you: id }); on.joined(id); on.change();
        });
        const got = (d) => {
          c.quiet = 0; if (d?.k) return; if (num(d?.ck, 0, 1e12)) return dash(c, { ck: d.ck, b: performance.now() });
          const now = performance.now(); if (now - tick > 1000) { tick = now; count = 0; } if (++count > 120 || !id) return;
          const m = read(d); if (!m || HOST_ONLY.has(m.t)) return;
          if (m.t === "sig" || m.t === "fsig") { if (!m.to) on.message(id, m); else if (m.to !== id) post(links.get(m.to), { f: id, m }); return; }      // for one device only
          for (const [k, other] of links) if (k !== id) (m.t === "at" ? dash : post)(other, { f: id, m });
          on.message(id, m);
        };
        c.on("data", got);
        c.on("close", gone); c.on("error", gone);
      });
    });
  }
  function join(code) {
    shut(); code = cleanCode(code); set({ role: "guest", status: "wait", why: "", code, id: 0, found: false });
    if (code.length !== 6) return fail("A code has six letters and numbers.");
    open(PREFIX + "guest-" + newCode() + newCode(), (o) => {      // a name of its own saves asking the service for one
      let tries = 0;
      o.p.on("error", (e) => {
        if (!o.live() || net.status === "on") return;
        if (e.type === "peer-unavailable" && tries < 3) return;               // the host may be a moment behind the link: call() tries again
        fail(WHY[e.type] || OFFLINE);
    });
      o.p.on("open", call);
      function call() {
        if (!o.live() || links.size) return;
        net.found = true; const c = o.p.connect(PREFIX + code, { reliable: true, serialization: "json" }); links.set(0, c);
        // A call can get lost, and the service doesn't say when nobody has the code: no answer means calling again, and after four calls that the drive isn't there.
        // Counted in quarter seconds this device was free to listen: while it is busy building the road, an answer may lie waiting.
        let left = [10, 16, 24, 32][tries], answered = false;
        const look = setInterval(() => {
          if (!o.live() || links.get(0) !== c || net.status !== "wait") return clearInterval(look);
          if (!answered && c.peerConnection?.remoteDescription) { answered = true; left = 40; }         // the way between the devices is being found
          if (--left > 0) return;
          clearInterval(look); links.clear(); c.close(); if (++tries < 4) call(); else fail(answered ? BLOCKED : WHY["peer-unavailable"]);
        }, 250);
        c.on("open", () => quick(c, got));
        const got = (d) => {
          if (!o.live() || !d || typeof d !== "object") return;
          c.quiet = 0; if (d.k) return; if (num(d.ck, 0, 1e12)) return toldTime(d);
          if (d.bye) return fail("The host ended the private drive.");
          if (d.full) return fail("That drive is full: four drivers is the most.");
          if (num(d.you, 1, 999)) { clearTimeout(timer); set({ status: "on", id: d.you }); answers = []; for (const w of [0, 150, 400, 800, 1500]) setTimeout(askTime, w); on.joined(d.you, true); watch(lost); return; }
          if (!num(d.f, 0, 999) || d.f === net.id) return;
          if (d.gone) return on.left(d.f);
          const m = read(d.m); if (m && (d.f === 0 || !HOST_ONLY.has(m.t))) on.message(d.f, m);
        };
        c.on("data", got);
        c.on("close", () => { if (o.live() && links.get(0) === c) { if (net.status === "on") lost(); else fail(BLOCKED); } });
        c.on("error", () => { if (o.live() && links.get(0) === c) { if (net.status === "on") lost(); else fail(BLOCKED); } });
      }
    });
  }
  /** The way to the host broke without a goodbye: joined again with the same code. */
  function lost() { const code = net.code; on.closed("Connection lost · joining again"); join(code); }
  function leave() { shut(); set({ role: null, status: "off", why: "", code: "", id: 0, ahead: 0 }); }
  addEventListener("pagehide", () => shut(true));
  return { net, host, join, leave, send, sendFast, /** The time all of them share (ms). */ now: () => performance.now() + (net.role === "guest" ? net.ahead : 0), /** To one of the others: a guest's message goes by way of the host. */
    sendTo(id, m) { if (net.role === "host") post(links.get(id), { f: 0, m }); else post(links.get(0), m); } };
}
