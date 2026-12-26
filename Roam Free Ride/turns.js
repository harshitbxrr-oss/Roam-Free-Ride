// On a modest device the drive has the machine almost to itself: what is still being got ready beside it (trees, sharper pictures, animals, the
// other cars, the Garage's pictures) is unpacked one thing at a time, the most wanted first, instead of all at once. Nothing is left out.
let calm = () => false, clock = 0;
/* Two lines: one for unpacking files, one for the graphics chip's programs. These take the longest, so they never keep the unpacking waiting. */
const lines = { unpack: { most: 1, busy: 0, wait: [] }, programs: { most: 1, busy: 0, wait: [] } };
/** when(): is somebody driving on a device that can't do much at once? Then turns are taken; otherwise everything starts straight away. */
export const takeTurns = (when) => { calm = when; };
function next() {
  let left = 0;
  for (const l of Object.values(lines)) {
    while (l.wait.length && (l.busy < l.most || !calm())) { let k = 0; for (let i = 1; i < l.wait.length; i++) if (l.wait[i].rank < l.wait[k].rank) k = i; l.busy++; l.wait.splice(k, 1)[0].go(); }
    left += l.wait.length;
  }
  if (!left && clock) { clearInterval(clock); clock = 0; }
}
/** Runs work when its turn comes. rank: the lower, the sooner. Only for work that needs nobody else's turn while it lasts, and never for waiting on the network. */
export async function inTurn(rank, work, line = "unpack") {
  if (!calm()) return work();
  const l = lines[line];
  await new Promise((go) => { l.wait.push({ rank, go }); clock ||= setInterval(next, 120); next(); });
  try { return await work(); } finally { l.busy--; setTimeout(next, 0); }
}
