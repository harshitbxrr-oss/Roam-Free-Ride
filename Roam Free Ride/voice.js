// Talking in a private drive: each pair of devices has one direct, encrypted sound connection (WebRTC, Opus). Nothing is recorded or kept.
// The connection is set up through the private drive's own messages, once per pair; the microphone goes on and off without setting it up again.
const HOLD = 600, LOUD = 0.012;
const KEEPS_MIC = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);      // Safari there asks again each time the microphone is opened: it is silenced instead of closed
const SERVERS = { iceServers: [{ urls: "stun:stun.l.google.com:19302" }] };

/** What a friend's device may send to set the sound up: sound only, and of a sensible size. */
export function cleanSignal(m) {
  const to = Number.isInteger(m.to) && m.to >= 0 && m.to < 1000 ? m.to : -1; if (to < 0) return null;
  if (m.d) {
    const { type, sdp } = m.d;
    if (!["offer", "answer"].includes(type) || typeof sdp !== "string" || sdp.length > 12000 || /^m=(?!audio)/m.test(sdp)) return null;
    return { t: "sig", to, d: { type, sdp } };
  }
  if (!Array.isArray(m.c) || m.c.length > 40) return null;
  const c = m.c.filter((x) => x && typeof x.candidate === "string" && x.candidate.length < 500).map((x) => ({ candidate: x.candidate, sdpMid: x.sdpMid == null ? null : String(x.sdpMid).slice(0, 16), sdpMLineIndex: Number.isInteger(x.sdpMLineIndex) ? x.sdpMLineIndex : null }));
  return { t: "sig", to, c };
}

/** on: { send(to, message), me() -> own number, change() } */
export function createVoice(on) {
  const v = { mic: false, speaker: true, asking: false, talking: false, held: false, why: "" };       // talking: someone else is speaking now
  const peers = new Map();
  let stream = null, track = null, ears = null, level = null, own = 0, seen = "", timer = 0, wanted = 0;

  function make(id) {
    const p = { id, pc: new RTCPeerConnection(window.peerjs?.util?.defaultConfig || SERVERS), sender: null, audio: null, out: [], late: [], flush: 0, heard: 0, jobs: Promise.resolve(), again: 0 };
    peers.set(id, p);
    p.pc.onicecandidate = (e) => {                                        // sent a few at a time, not one message each
      if (!e.candidate?.candidate) return;
      p.out.push({ candidate: e.candidate.candidate, sdpMid: e.candidate.sdpMid, sdpMLineIndex: e.candidate.sdpMLineIndex });
      p.flush ||= setTimeout(() => { p.flush = 0; if (peers.get(id) === p) on.send(id, { t: "sig", to: id, c: p.out.splice(0, 40) }); }, 120);
    };
    p.pc.ontrack = (e) => {
      if (e.track.kind !== "audio" || p.audio) return;
      const a = p.audio = new Audio(); a.autoplay = true; a.muted = !v.speaker; a.srcObject = new MediaStream([e.track]); hear(p);
    };
    p.pc.onconnectionstatechange = () => {
      if (peers.get(id) !== p) return;
      if (p.pc.connectionState === "connected") slim(p);
      if (p.pc.connectionState === "failed" && on.me() < id && p.again++ < 5) setTimeout(() => { if (peers.get(id) === p) { p.pc.restartIce(); offer(p); } }, 1500);
    };
    timer ||= setInterval(listen, 200);
    return p;
  }
  const hear = (p) => p.audio?.play().then(() => held(false), (e) => { if (e?.name === "NotAllowedError") held(true); });                    // held back by the browser until the first touch or key: see wake()
  const held = (yes) => { if (v.held !== yes) { v.held = yes; on.change(true); } };
  /** Speech needs little: 32 kbit/s for each friend. */
  function slim(p) { try { const s = p.sender.getParameters(); if (s.encodings?.[0]) { s.encodings[0].maxBitrate = 32000; p.sender.setParameters(s).catch(() => {}); } } catch {} }
  const job = (p, f) => (p.jobs = p.jobs.then(() => (peers.get(p.id) === p ? f() : null)).catch((e) => console.warn("Voice:", e)));
  const describe = (p) => on.send(p.id, { t: "sig", to: p.id, d: { type: p.pc.localDescription.type, sdp: p.pc.localDescription.sdp } });
  const offer = (p) => job(p, async () => { await p.pc.setLocalDescription(await p.pc.createOffer()); describe(p); });

  /** A friend is there: the one with the lower number calls. */
  function meet(id) {
    if (peers.has(id) || on.me() >= id || !window.RTCPeerConnection) return;
    const p = make(id); p.sender = p.pc.addTransceiver("audio", { direction: "sendrecv" }).sender;
    if (track) p.sender.replaceTrack(track).catch(() => {});
    offer(p);
  }
  function signal(id, m) {
    if (!window.RTCPeerConnection || id === on.me()) return;
    let p = peers.get(id);
    if (!p) { if (m.d?.type !== "offer" || on.me() < id) return; p = make(id); }
    if (m.c) return job(p, async () => { if (p.pc.remoteDescription) for (const c of m.c) await p.pc.addIceCandidate(c).catch(() => {}); else p.late.push(...m.c); });
    job(p, async () => {
      if ((m.d.type === "offer") === (on.me() < id)) return;               // only the caller offers, only the other answers
      await p.pc.setRemoteDescription(m.d);
      for (const c of p.late.splice(0)) await p.pc.addIceCandidate(c).catch(() => {});
      if (m.d.type !== "offer") return;
      const t = p.pc.getTransceivers()[0]; t.direction = "sendrecv"; p.sender = t.sender;
      if (track) await p.sender.replaceTrack(track);
      await p.pc.setLocalDescription(await p.pc.createAnswer()); describe(p);
    });
  }
  function left(id) {
    const p = peers.get(id); if (!p) return;
    peers.delete(id); clearTimeout(p.flush); p.pc.close(); if (p.audio) { p.audio.pause(); p.audio.srcObject = null; }
    if (!peers.size) { clearInterval(timer); timer = 0; v.talking = false; seen = ""; }
  }
  const give = (t) => { track = t; for (const p of peers.values()) p.sender?.replaceTrack(t).catch(() => {}); };
  function micOff(close = !KEEPS_MIC) {
    wanted++; give(null); v.mic = false; own = 0;
    if (stream && !close) for (const t of stream.getTracks()) t.enabled = false;
    if (stream && close) { for (const t of stream.getTracks()) { t.onended = null; t.stop(); } stream = null; level?.disconnect(); level = null; ears?.suspend(); }
  }
  async function setMic(yes) {
    v.why = "";
    if (!yes) { micOff(); return on.change(); }
    if (v.asking || v.mic) return;
    if (!navigator.mediaDevices?.getUserMedia) { v.why = "This browser can't use a microphone here."; return on.change(); }
    const mine = ++wanted; v.asking = true; on.change();
    try {
      if (!stream) {
        const s = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 } });
        if (mine !== wanted) { for (const t of s.getTracks()) t.stop(); return; }
        stream = s; s.getAudioTracks()[0].onended = () => { micOff(true); v.why = "The microphone was disconnected."; on.change(); };
        try { ears ||= new AudioContext(); ears.resume(); level = ears.createAnalyser(); level.fftSize = 512; ears.createMediaStreamSource(s).connect(level); } catch {}
      }
      const t = stream.getAudioTracks()[0]; t.enabled = true; give(t); v.mic = true;
    } catch (e) {
      if (mine !== wanted) return;
      v.why = e?.name === "NotAllowedError" ? "The microphone is blocked. Allow it for this site in the browser, then try again." : e?.name === "NotFoundError" ? "No microphone was found on this device." : "The microphone couldn't be opened. Another app may be using it.";
    } finally { v.asking = false; on.change(); }
  }
  function setSpeaker(yes) { v.speaker = yes; for (const p of peers.values()) if (p.audio) { p.audio.muted = !yes; if (yes) hear(p); } on.change(); }
  /** Who is speaking, five times a second; the browser already measures it for its own use. */
  const wave = new Uint8Array(512);
  function listen() {
    const t = performance.now(); let some = false;
    for (const p of peers.values()) {
      const r = p.pc.getReceivers()[0], s = r?.getSynchronizationSources?.()[0];
      if (s && s.timestamp !== p.stamp && (s.audioLevel ?? 0) > LOUD) p.heard = t;                       // the last level stays there after the sound has stopped: only a new one counts
      p.stamp = s?.timestamp;
      if (t - p.heard < HOLD && p.heard) some = true;
    }
    if (v.mic && level) { level.getByteTimeDomainData(wave); let top = 0; for (const x of wave) top = Math.max(top, Math.abs(x - 128)); if (top > 5) own = t; }
    v.talking = some && v.speaker;
    const now = [...peers.keys(), "me"].filter(speaking).join(); if (now !== seen) { seen = now; on.change(true); }
  }
  const speaking = (id) => { const at = id === "me" ? own : peers.get(id)?.heard; return !!at && performance.now() - at < HOLD; };
  /** The first touch or key lets the browser play sound. */
  function wake() { for (const p of peers.values()) if (p.audio?.paused) hear(p); if (v.mic && ears?.state === "suspended") ears.resume(); }
  function stop() { for (const id of [...peers.keys()]) left(id); micOff(true); v.why = ""; v.held = false; }
  addEventListener("pagehide", stop);
  return Object.assign(v, { meet, signal, left, stop, setMic, setSpeaker, speaking, wake, state: (id) => peers.get(id)?.pc.connectionState || "" });
}
