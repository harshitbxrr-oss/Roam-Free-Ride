// Your own songs: chosen from the files on this device and played while you drive. They are kept in this browser on this device
// and are never sent anywhere, not even to friends in a private drive.
const NAME = "rfr-music", STORE = "songs";
const box = () => new Promise((ok, no) => {
  const r = indexedDB.open(NAME, 1);
  r.onupgradeneeded = () => r.result.createObjectStore(STORE, { keyPath: "id" });
  r.onsuccess = () => ok(r.result); r.onerror = r.onblocked = () => no(r.error);
});
const ask = async (mode, what) => { const db = await box(); try { return await new Promise((ok, no) => { const t = db.transaction(STORE, mode), q = what(t.objectStore(STORE)); t.oncomplete = () => ok(q.result); t.onerror = t.onabort = () => no(t.error || q.error); }); } finally { db.close(); } };
const SONG = /\.(mp3|m4a|aac|wav|ogg|oga|opus|flac|weba|webm|mp4)$/i;

/** `api`: settings, save(), changed() (something to show again), say(text) (a line over the road), audio() (the game's sound, once it has started). */
export function createSongs(api) {
  const { settings } = api, el = new Audio(), pick = Object.assign(document.createElement("input"), { type: "file", multiple: true, accept: "audio/*,.mp3,.m4a,.aac,.wav,.ogg,.opus,.flac" });
  let list = [], at = null, url = "", gain = null, note = "", ready = false, wanted = false, turn = 0;
  el.preload = "auto"; pick.hidden = true; document.body.append(pick);
  const find = (id) => list.find((s) => s.id === id), now = () => find(at);
  const good = () => list.filter((s) => !s.bad);

  /** Through the game's own sound where there is one: there the volume also works on iPhones. */
  function plug() {
    const ctx = api.audio(); if (gain || !ctx || ctx.state !== "running") return;
    try { gain = ctx.createGain(); gain.gain.value = 0; ctx.createMediaElementSource(el).connect(gain).connect(ctx.destination); el.volume = 1; } catch { gain = null; }
  }
  /** How loud: called with every picture. */
  function level(v) { if (gain) gain.gain.setTargetAtTime(v, gain.context.currentTime, 0.15); else if (Math.abs(el.volume - v) > 0.005) el.volume = Math.max(0, Math.min(1, v)); }

  async function play(id = at ?? good()[0]?.id) {
    const s = find(id); if (!s) return;
    wanted = true; plug();
    const mine = ++turn;
    if (at !== id || !url) { if (url) URL.revokeObjectURL(url); at = id; url = URL.createObjectURL(s.file); el.src = url; }
    settings.song = id; settings.songOn = true; api.save(); api.changed();
    try { await el.play(); note = ""; if (mine === turn) tell(s); } catch (e) { if (mine === turn && e.name === "NotAllowedError") waitForTouch(); }      // (a file that can't be played comes in as an error below)
    api.changed();
  }
  function pause(keep) { wanted = false; turn++; el.pause(); if (!keep) { settings.songOn = false; api.save(); } api.changed(); }
  /** Browsers start sound only after a tap or a key. */
  function waitForTouch() { const go = () => { removeEventListener("pointerdown", go, true); removeEventListener("keydown", go, true); if (wanted && el.paused) play(); }; addEventListener("pointerdown", go, true); addEventListener("keydown", go, true); }
  function step(dir, byItself) {
    const L = good(); if (!L.length) return pause();
    if (byItself && settings.songRepeat === "one" && now() && !now().bad) { el.currentTime = 0; return play(at); }
    let i = L.findIndex((s) => s.id === at);
    if (settings.songMix && L.length > 1) { let k; do k = Math.floor(Math.random() * L.length); while (k === i); i = k; }
    else { if (i < 0) i = dir > 0 ? list.slice(0, list.indexOf(now())).filter((s) => !s.bad).length - 1 : 0; i = (i + dir + L.length) % L.length; }
    if (L[i].id === at) el.currentTime = 0;
    return play(L[i].id);
  }
  function tell(s) {
    api.say("♪ " + s.name);
    if (!navigator.mediaSession) return;                       // the song's name and buttons on the lock screen and the keyboard
    try { navigator.mediaSession.metadata = new MediaMetadata({ title: s.name, artist: "Roam Free Ride" }); for (const [k, f] of [["play", () => play()], ["pause", () => pause()], ["nexttrack", () => step(1)], ["previoustrack", () => step(-1)]]) navigator.mediaSession.setActionHandler(k, f); } catch {}
  }
  el.addEventListener("ended", () => step(1, true));
  el.addEventListener("error", () => {
    const s = now(); if (!s || !el.getAttribute("src")) return;
    s.bad = true; note = `“${s.name}” can't be played in this browser. MP3 files always work.`;
    if (good().length && wanted) step(1); else pause();
  });

  async function add(files) {
    const some = [...files].filter((f) => f.type.startsWith("audio/") || SONG.test(f.name)); let unsaved = 0, fresh = null;
    note = some.length < files.length ? "Only music files can be added." : "";
    for (const f of some) {
      const same = list.find((s) => s.file.size === f.size && s.name === f.name.replace(/\.[^.]+$/, "")); if (same) { fresh ??= same.id; continue; }
      const s = { id: Date.now() * 1000 + Math.floor(Math.random() * 1000), name: f.name.replace(/\.[^.]+$/, ""), file: f };
      try { await ask("readwrite", (o) => o.put(s)); } catch { unsaved++; }
      list.push(s); fresh ??= s.id;
    }
    list.sort((a, b) => a.id - b.id);
    if (unsaved) note = "There is no room to keep " + (unsaved === 1 ? "one song" : unsaved + " songs") + ": it plays until you close the game.";
    api.changed();
    if (fresh != null && !wanted) play(fresh);
  }
  pick.addEventListener("change", () => { const f = [...pick.files]; pick.value = ""; if (f.length) add(f); });

  async function remove(id) {
    const s = find(id); if (!s) return;
    const on = at === id && wanted, i = list.indexOf(s);
    list = list.filter((x) => x !== s);
    if (at === id) { turn++; el.pause(); el.removeAttribute("src"); el.load(); if (url) URL.revokeObjectURL(url); url = ""; at = null; }
    try { await ask("readwrite", (o) => o.delete(id)); } catch {}
    const next = list[i] || list[0]; if (on && next) play(next.id); else if (on) pause(); else api.changed();
  }

  return {
    /** Finds the songs kept from last time, and goes on playing if one was playing then. */
    async load() { if (ready) return; ready = true; try { list = (await ask("readonly", (o) => o.getAll())).concat(list); } catch {} at ??= find(settings.song)?.id ?? null; api.changed(); if (settings.songOn && at != null && !wanted) play(at); },
    add, remove, play, pause, level, next: () => step(1), before: () => (el.currentTime > 4 ? ((el.currentTime = 0), play()) : step(-1)),
    toggle: () => (wanted ? pause() : play()), choose: () => pick.click(), press: (id) => (id === at && wanted ? pause() : play(id)),
    get list() { return list; }, get at() { return at; }, get on() { return wanted; }, get name() { return now()?.name || ""; }, get note() { return note; }, get element() { return el; }, get loud() { return gain ? gain.gain.value : el.volume; },
  };
}
