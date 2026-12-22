/* The sound of a car blowing up (sounds/blast.wav, made for this game from scratch: no recording by anyone else). */
let ready = null;
/** Fetches it ahead of time, so nothing is waited for at the moment of the crash. */
export function prepareBoom(ctx) {
  fetch("sounds/blast.wav").then((r) => { if (!r.ok) throw new Error(r.status); return r.arrayBuffer(); }).then((b) => ctx.decodeAudioData(b)).then((b) => { ready = b; }).catch((e) => console.warn("Blast sound:", e));
}
/** Plays it on `ctx` into `out`. vol: 0..1. far: metres away (later, quieter and duller). */
export function boom(ctx, out, vol = 1, far = 0) {
  if (!ready) return;
  const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), near = 1 / (1 + far / 45);
  s.buffer = ready; s.playbackRate.value = 0.96 + Math.random() * 0.08;                        // no two quite the same
  f.type = "lowpass"; f.Q.value = 0.5; f.frequency.value = 500 + 19000 * near * near; g.gain.value = vol * near;
  s.connect(f).connect(g).connect(out); s.start(ctx.currentTime + Math.min(0.9, far / 340));
}
