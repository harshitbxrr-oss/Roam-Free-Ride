// Opens the packed trees, rocks and plants beside the game, so that nothing stops for them (see shapes.js).
import { openPack, packShapes } from "./shapes.js";
self.onmessage = async ({ data: { id, b, skip, cells } }) => {
  try { const [p, send] = packShapes(await openPack(new Uint8Array(b), skip, cells)); self.postMessage({ id, p }, send); }
  catch (e) { self.postMessage({ id, error: String(e?.stack || e) }); }
};
