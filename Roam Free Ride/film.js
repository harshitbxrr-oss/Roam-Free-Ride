// A film watched together in a private drive. Whoever adds it plays the file on their own device; picture and sound go straight to each friend
// (WebRTC, encrypted), so everyone sees the same moment. The file itself is never uploaded or kept anywhere.
const num = (v, lo, hi) => typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi;
const SERVERS = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };
const TYPES = "video/*,.mp4,.m4v,.mov,.webm,.mkv,.ogv,.ogg,.avi,.wmv,.flv,.ts,.m2ts,.mts,.mpg,.mpeg,.vob,.3gp,.divx";

/** What a friend's device may say about its film. */
export const cleanFilm = (m) => (m.on === true ? { t: "film", on: true, name: typeof m.name === "string" ? m.name.replace(/[\u0000-\u001f<>]/g, "").slice(0, 80) : "", long: num(m.long, 0, 864000) ? m.long : 0, at: num(m.at, 0, 864000) ? m.at : 0, run: m.run === true } : { t: "film", on: false });
/** ... and to set up the way for picture and sound. */
export function cleanFilmSignal(m) {
  const to = Number.isInteger(m.to) && m.to >= 0 && m.to < 1000 ? m.to : -1; if (to < 0) return null;
  if (m.d) { const { type, sdp } = m.d; return ["offer", "answer"].includes(type) && typeof sdp === "string" && sdp.length < 40000 && !/^m=(?!audio|video)/m.test(sdp) ? { t: "fsig", to, d: { type, sdp } } : null; }
  if (!Array.isArray(m.c) || m.c.length > 40) return null;
  return { t: "fsig", to, c: m.c.filter((x) => x && typeof x.candidate === "string" && x.candidate.length < 500).map((x) => ({ candidate: x.candidate, sdpMid: x.sdpMid == null ? null : String(x.sdpMid).slice(0, 16), sdpMLineIndex: Number.isInteger(x.sdpMLineIndex) ? x.sdpMLineIndex : null })) };
}

/* The game keeps this page busy, and a film sent from here would reach the friends in jerks. So a second, silent copy of it runs in a little page of its own, which the browser
   gives a process of its own, and is sent from there at its full number of pictures. It is told what the film on the screen is doing, and keeps in step with it. */
const BOX = `<body><script>
const v = document.createElement("video"), peers = new Map(); v.muted = true; v.playsInline = true; v.preload = "auto"; document.body.append(v); let cfg = {}, strong = false, stream = null, url = "", friends = [];
const say = (m) => parent.postMessage(m, "*"), take = v.captureStream || v.mozCaptureStream;
const rich = (sdp) => sdp.replace(/(a=fmtp:\\d+ [^\\r\\n]*minptime=10[^\\r\\n]*)/g, (l) => (/stereo=1/.test(l) ? l : l + ";stereo=1;sprop-stereo=1;maxaveragebitrate=160000"));
function tune(p) { const n = Math.max(1, peers.size), rows = strong ? (n > 2 ? 720 : 1080) : n > 2 ? 540 : 720; for (const s of p.pc.getSenders()) { if (!s.track) continue; try { const q = s.getParameters(); if (!q.encodings || !q.encodings[0]) continue; const e = q.encodings[0]; if (s.track.kind === "video") { e.maxBitrate = strong ? 6000000 : 3200000; e.maxFramerate = 30; e.scaleResolutionDownBy = Math.max(1, (v.videoHeight || rows) / rows); q.degradationPreference = "balanced"; } else e.maxBitrate = 160000; s.setParameters(q).catch(() => {}); } catch (x) {} } }
function tracks() { stream = take.call(v); const a = stream.getAudioTracks()[0] || null, i = stream.getVideoTracks()[0] || null; try { if (i) i.contentHint = "motion"; if (a) a.contentHint = "music"; } catch (x) {} for (const p of peers.values()) { p.video.replaceTrack(i).then(() => tune(p), () => {}); p.audio.replaceTrack(a).catch(() => {}); } friends.forEach(meet); }
const job = (p, g) => (p.jobs = p.jobs.then(() => (peers.get(p.id) === p ? g() : null)).catch((e) => console.warn("Film:", e)));
const offer = (p) => job(p, async () => { const o = await p.pc.createOffer(); await p.pc.setLocalDescription({ type: "offer", sdp: rich(o.sdp) }); say({ to: p.id, d: { type: "offer", sdp: p.pc.localDescription.sdp } }); });
function meet(id) {
  if (!stream || peers.has(id)) return; const p = { id, pc: new RTCPeerConnection(cfg), out: [], late: [], flush: 0, jobs: Promise.resolve(), again: 0 }, ms = new MediaStream(); peers.set(id, p);
  p.pc.onicecandidate = (e) => { if (!e.candidate || !e.candidate.candidate) return; p.out.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex }); p.flush = p.flush || setTimeout(() => { p.flush = 0; if (peers.get(id) === p) say({ to: id, c: p.out.splice(0, 40) }); }, 120); };
  p.pc.onconnectionstatechange = () => { if (peers.get(id) !== p) return; const s = p.pc.connectionState; if (s === "connected") { p.again = 0; tune(p); } if (s === "failed" && p.again++ < 5) setTimeout(() => { if (peers.get(id) === p) { p.pc.restartIce(); offer(p); } }, 1200); };
  const tv = p.pc.addTransceiver(stream.getVideoTracks()[0] || "video", { direction: "sendonly", streams: [ms] }), ta = p.pc.addTransceiver(stream.getAudioTracks()[0] || "audio", { direction: "sendonly", streams: [ms] }); p.video = tv.sender; p.audio = ta.sender;
  try { const all = RTCRtpSender.getCapabilities("video").codecs, first = all.filter((c) => /h264/i.test(c.mimeType)); if (first.length) tv.setCodecPreferences(first.concat(all.filter((c) => !/h264/i.test(c.mimeType)))); } catch (x) {}
  offer(p);
}
function part(id) { const p = peers.get(id); if (!p) return; peers.delete(id); clearTimeout(p.flush); p.pc.close(); for (const o of peers.values()) tune(o); }
function signal(id, m) { const p = peers.get(id); if (!p) return; if (m.c) return job(p, async () => { if (p.pc.remoteDescription) for (const c of m.c) await p.pc.addIceCandidate(c).catch(() => {}); else p.late.push(...m.c); }); if (m.d.type === "answer") job(p, async () => { await p.pc.setRemoteDescription(m.d); for (const c of p.late.splice(0)) await p.pc.addIceCandidate(c).catch(() => {}); }); }
v.onplaying = tracks;
onmessage = async (e) => {
  if (e.source !== parent) return; const m = e.data;
  if (m.cfg) { cfg = m.cfg; strong = m.strong; }
  if (m.file) { if (url) URL.revokeObjectURL(url); stream = null; v.src = url = URL.createObjectURL(m.file); }
  if (m.step) { const at = m.step.at + (m.step.run ? (Date.now() - m.step.when) / 1000 : 0), off = at - v.currentTime; v.loop = m.step.loop; if (Math.abs(off) > 0.4 && v.readyState > 0) { v.currentTime = Math.max(0, at); v.playbackRate = 1; } else v.playbackRate = Math.abs(off) > 0.06 ? 1 + Math.max(-0.06, Math.min(0.06, off * 0.25)) : 1; if (m.step.run && v.paused) v.play().catch(() => {}); if (!m.step.run && !v.paused) v.pause(); }
  if (m.friends) { friends = m.friends; for (const id of [...peers.keys()]) if (!friends.includes(id)) part(id); friends.forEach(meet); }
  if (m.sig) signal(m.id, m.sig);
  if (m.end) { for (const id of [...peers.keys()]) part(id); v.pause(); stream = null; if (url) URL.revokeObjectURL(url); url = ""; v.removeAttribute("src"); v.load(); }
  if (m.count) { const out = []; for (const p of peers.values()) (await p.pc.getStats()).forEach((r) => { if (r.type === "outbound-rtp") out.push([r.kind, r.framesEncoded || r.packetsSent, (r.frameWidth || 0) + "x" + (r.frameHeight || 0), r.bytesSent]); }); say({ counted: out, at: v.currentTime }); }
};
say({ ready: !!take && !!window.RTCPeerConnection });
<\/script>`;

/** on: { send(m) to all, sendTo(id, m), me(), friends() → ids that are there, change(), say(text), party() } */
export function createFilm(on) {
  const el = document.createElement("video"), pick = Object.assign(document.createElement("input"), { type: "file", multiple: true, accept: TYPES, hidden: true });
  Object.assign(el, { playsInline: true, preload: "auto" }); el.setAttribute("playsinline", ""); el.disableRemotePlayback = true; document.body.append(pick);
  const f = { el, list: [], at: -1, by: null, name: "", long: 0, pos: 0, run: false, note: "", volume: 1, held: false, get on() { return f.by !== null; }, get mine() { return f.by === "me"; }, /** There is a picture to show. */ get seen() { return f.by !== null && el.videoWidth > 0 && el.readyState >= 2; } };
  const peers = new Map(); let url = "", stream = null, spare = null, told = 0, heardAt = 0, box = null, boxOn = null, now_ = null;      // boxOn: null not known yet, true: the film is sent from the page of its own, false: from here
  const tell = (now) => { if (!f.mine) return; const t = performance.now(); if (!now && t - told < 1900) return; told = t; on.send({ t: "film", on: true, name: f.name, long: f.long, at: Math.round(el.currentTime * 10) / 10, run: !el.paused }); };

  /* ---------------- the page of its own */
  const post = (m) => { if (boxOn) box.contentWindow.postMessage(m, "*"); };
  function openBox() {
    if (box) return; box = document.createElement("iframe"); box.sandbox = "allow-scripts"; box.allow = "autoplay"; box.setAttribute("aria-hidden", "true"); box.tabIndex = -1; box.style.cssText = "position:absolute;left:0;bottom:0;width:32px;height:18px;border:0;opacity:0.01;pointer-events:none;z-index:-1"; const late = setTimeout(() => settle(false), 6000);
    const settle = (yes) => { if (boxOn !== null) return; clearTimeout(late); boxOn = yes; if (yes) { post({ cfg: window.peerjs?.util?.defaultConfig || SERVERS, strong }); if (f.mine) { post({ file: f.list[f.at] }); step(); } } else if (f.mine && !el.paused) takeTracks(); };
    addEventListener("message", (e) => { if (e.source !== box.contentWindow || !e.data) return; const m = e.data; if ("ready" in m) return settle(m.ready === true); if (m.counted) { now_?.(m); return; } if (f.mine && Number.isInteger(m.to)) on.sendTo(m.to, { t: "fsig", to: m.to, ...(m.d ? { d: m.d } : { c: m.c }) }); });
    box.srcdoc = BOX; document.body.append(box);
  }
  /** Tells it where the film is, and who sees it. */
  const step = () => post({ step: { at: el.currentTime, when: Date.now(), run: !el.paused, loop: el.loop }, friends: on.friends() });

  /* ---------------- picture and sound of the film that plays here */
  function capture() {
    if (el.captureStream) return el.captureStream(); if (el.mozCaptureStream) return el.mozCaptureStream();
    spare ||= (() => {                                              // a browser that cannot take them from a film directly: drawn on a canvas, the sound led past the loudspeaker
      const c = document.createElement("canvas"), g = c.getContext("2d"), s = c.captureStream(30), draw = () => { if (f.mine && !el.paused && el.videoWidth) { if (c.width !== el.videoWidth) { c.width = el.videoWidth; c.height = el.videoHeight; } g.drawImage(el, 0, 0); } }; setInterval(draw, 33);
      try { const a = new AudioContext(), from = a.createMediaElementSource(el), out = a.createMediaStreamDestination(); from.connect(out); from.connect(a.destination); s.addTrack(out.stream.getAudioTracks()[0]); f.ears = a; } catch {}
      return s;
    })(); return spare;
  }
  const strong = (navigator.hardwareConcurrency || 4) >= 8;
  function tune(p) {                                                // as sharp as this device can send to all of them at once
    const n = Math.max(1, peers.size), rows = strong ? (n > 2 ? 720 : 1080) : n > 2 ? 540 : 720;
    for (const s of p.pc.getSenders()) { if (!s.track) continue; try { const q = s.getParameters(); if (!q.encodings?.[0]) continue; const e = q.encodings[0]; if (s.track.kind === "video") { e.maxBitrate = strong ? 6000000 : 3200000; e.maxFramerate = 30; e.scaleResolutionDownBy = Math.max(1, (el.videoHeight || rows) / rows); q.degradationPreference = "balanced"; } else e.maxBitrate = 160000; s.setParameters(q).catch(() => {}); } catch {} }
  }
  function takeTracks() {
    if (!f.mine || boxOn !== false) return; stream = capture(); const v = stream.getVideoTracks()[0] || null, a = stream.getAudioTracks()[0] || null; if (v) try { v.contentHint = "motion"; } catch {} if (a) try { a.contentHint = "music"; } catch {}
    for (const p of peers.values()) { p.video?.replaceTrack(v).then(() => tune(p), () => {}); p.audio?.replaceTrack(a).catch(() => {}); }
    for (const id of on.friends()) meet(id);
  }
  el.addEventListener("playing", () => { if (f.mine) { takeTracks(); step(); f.note = ""; tell(true); setTimeout(hears, 4000); } on.change(); });
  /** Some films carry sound this browser has no decoder for. */
  function hears() { if (f.mine && !el.paused && el.currentTime > 2 && el.webkitAudioDecodedByteCount === 0) { f.note = "This browser can't play this film's sound. An MP4 with AAC sound works everywhere."; on.change(); } }
  for (const n of ["pause", "seeked", "durationchange", "loadeddata"]) el.addEventListener(n, () => { if (f.mine) { f.long = Number.isFinite(el.duration) ? el.duration : 0; step(); tell(true); } on.change(); });
  el.addEventListener("ended", () => { if (!f.mine) return; if (f.at + 1 < f.list.length) show(f.at + 1); else { tell(true); on.change(); } });
  el.addEventListener("error", () => { if (!f.mine || !el.error || !url) return; f.note = `This browser can't play “${f.name}”. MP4 (H.264), WebM and most MKV files work; other films must be converted to MP4 first.`; f.failed = true; on.send({ t: "film", on: false }); on.change(); });

  /* ---------------- the way to the friends */
  function make(id) {
    const p = { id, pc: new RTCPeerConnection(window.peerjs?.util?.defaultConfig || SERVERS), out: [], late: [], flush: 0, jobs: Promise.resolve(), again: 0 }; peers.set(id, p);
    p.pc.onicecandidate = (e) => { if (!e.candidate?.candidate) return; p.out.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex }); p.flush ||= setTimeout(() => { p.flush = 0; if (peers.get(id) === p) on.sendTo(id, { t: "fsig", to: id, c: p.out.splice(0, 40) }); }, 120); };
    p.pc.onconnectionstatechange = () => { if (peers.get(id) !== p) return; const s = p.pc.connectionState; if (s === "connected") { p.again = 0; tune(p); } if (s === "failed" && f.mine && p.again++ < 5) setTimeout(() => { if (peers.get(id) === p) { p.pc.restartIce(); offer(p); } }, 1200); };
    p.pc.ontrack = (e) => { if (f.by !== id) return; try { e.receiver.jitterBufferTarget = 250; } catch {} p.got ||= new MediaStream(); p.got.addTrack(e.track); if (el.srcObject !== p.got) el.srcObject = p.got; start(); };
    return p;
  }
  const job = (p, g) => (p.jobs = p.jobs.then(() => (peers.get(p.id) === p ? g() : null)).catch((e) => console.warn("Film:", e)));
  const rich = (sdp) => sdp.replace(/(a=fmtp:\d+ [^\r\n]*minptime=10[^\r\n]*)/g, (l) => (/stereo=1/.test(l) ? l : l + ";stereo=1;sprop-stereo=1;maxaveragebitrate=160000"));      // a film's sound in stereo, not as a telephone's
  const offer = (p) => job(p, async () => { const o = await p.pc.createOffer(); await p.pc.setLocalDescription({ type: "offer", sdp: rich(o.sdp) }); on.sendTo(p.id, { t: "fsig", to: p.id, d: { type: "offer", sdp: p.pc.localDescription.sdp } }); });
  function meet(id) {
    if (!f.mine || boxOn !== false || !stream || peers.has(id) || !window.RTCPeerConnection) return; const p = make(id), ms = new MediaStream(), v = stream.getVideoTracks()[0], a = stream.getAudioTracks()[0];
    const tv = p.pc.addTransceiver(v || "video", { direction: "sendonly", streams: [ms] }), ta = p.pc.addTransceiver(a || "audio", { direction: "sendonly", streams: [ms] }); p.video = tv.sender; p.audio = ta.sender;
    try { const all = RTCRtpSender.getCapabilities("video").codecs, first = all.filter((c) => /h264/i.test(c.mimeType)); if (first.length) tv.setCodecPreferences([...first, ...all.filter((c) => !/h264/i.test(c.mimeType))]); } catch {}      // the graphics chip can do this one by itself
    offer(p);
  }
  function signal(id, m) {
    if (!window.RTCPeerConnection || id === on.me()) return; if (f.mine && boxOn) { if (m.d?.type !== "offer") post({ id, sig: m.d ? { d: m.d } : { c: m.c } }); return; } let p = peers.get(id);
    if (!p) { if (m.d?.type !== "offer" || f.by !== id) return; p = make(id); }
    if (m.c) return job(p, async () => { if (p.pc.remoteDescription) for (const c of m.c) await p.pc.addIceCandidate(c).catch(() => {}); else p.late.push(...m.c); });
    job(p, async () => {
      if ((m.d.type === "offer") === f.mine) return; await p.pc.setRemoteDescription(m.d); for (const c of p.late.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      if (m.d.type !== "offer") return; const a = await p.pc.createAnswer(); await p.pc.setLocalDescription({ type: "answer", sdp: rich(a.sdp) }); on.sendTo(id, { t: "fsig", to: id, d: { type: "answer", sdp: p.pc.localDescription.sdp } });
    });
  }
  function part(id) { const p = peers.get(id); if (!p) return; peers.delete(id); clearTimeout(p.flush); p.pc.close(); }
  function clear() { if (f.mine) post({ end: true }); for (const id of [...peers.keys()]) part(id); el.pause(); el.srcObject = null; if (url) { URL.revokeObjectURL(url); url = ""; } el.removeAttribute("src"); el.load(); stream = null; Object.assign(f, { by: null, name: "", long: 0, pos: 0, run: false, held: false, failed: false }); }
  const start = () => el.play().then(() => { f.held = false; on.change(); }, (e) => { if (e?.name === "NotAllowedError") { f.held = true; on.change(); } });      // the browser wants a touch or a key first: see wake()

  /* ---------------- what one can do */
  function show(i) {
    const file = f.list[i]; if (!file) return; const was = f.mine; if (!was) clear(); else if (url) URL.revokeObjectURL(url);
    f.at = i; f.by = "me"; f.name = file.name.replace(/\.[a-z0-9]{2,5}$/i, "").slice(0, 80); f.note = ""; f.failed = false; el.srcObject = null; el.src = url = URL.createObjectURL(file); f.ears?.resume?.(); openBox(); post({ file }); start(); tell(true); on.change();
  }
  pick.addEventListener("change", () => { const got = [...pick.files]; pick.value = ""; if (got.length) add(got); });
  function add(files) { const from = f.mine ? f.list.length : 0; if (!f.mine) f.list = []; f.list.push(...files); if (!f.mine || f.failed) show(from); else on.change(); }
  function toggle() { if (!f.on) return; if (f.mine) { if (el.paused) start(); else el.pause(); } else { on.send({ t: "ask", run: !f.run, seek: null }); } }
  function seek(s) { if (f.mine) el.currentTime = Math.max(0, Math.min(f.long || 0, s)); else if (f.on) on.send({ t: "ask", run: f.run, seek: s }); }
  function stop() { if (!f.on) return; if (f.mine) on.send({ t: "film", on: false }); clear(); f.list = []; f.at = -1; f.note = ""; on.change(); }
  /** A message about a film from a friend. */
  function heard(id, m) {
    if (m.t === "fsig") return signal(id, m);
    if (m.t === "ask") { if (!f.mine) return; if (m.seek !== null) seek(m.seek); if (m.run && el.paused) start(); else if (!m.run && !el.paused) el.pause(); return; }
    if (!m.on) { if (f.by === id) { clear(); on.say("The film has ended"); on.change(); } return; }
    if (f.by !== id) { if (f.mine) f.list = []; clear(); f.by = id; on.say("Now showing: " + m.name); }      // the film added last is the one on the screen
    const fresh = f.name !== m.name || f.run !== m.run; Object.assign(f, { name: m.name, long: m.long, pos: m.at, run: m.run }); heardAt = performance.now(); if (fresh) on.change();
  }
  function left(id) { if (f.by === id) { clear(); on.say("The film has ended"); on.change(); } else { part(id); for (const p of peers.values()) tune(p); } }
  setInterval(() => { if (f.mine) { tell(false); if (boxOn) return step(); if (!el.paused && !stream) takeTracks(); if (stream) for (const id of on.friends()) meet(id); } }, 1000);
  return Object.assign(f, { choose: () => pick.click(), add, show, toggle, seek, stop, heard, left, meet, wake: () => { if (f.held) start(); }, types: TYPES,
    /** Where in the film it is now (s). */ now: () => (f.mine ? el.currentTime : f.run ? Math.min(f.long || 1e9, f.pos + (performance.now() - heardAt) / 1000) : f.pos), paused: () => (f.mine ? el.paused : !f.run),
    loud(v) { v = Math.max(0, Math.min(1, v)); if (Math.abs(el.volume - v) > 0.004) el.volume = v; el.muted = v < 0.004; }, /** How much has been sent to each friend (for tests). */ count: () => new Promise((ok) => { if (!boxOn) return ok(null); now_ = ok; post({ count: true }); }), links: () => [...peers.values()].map((p) => p.pc.connectionState) });
}
