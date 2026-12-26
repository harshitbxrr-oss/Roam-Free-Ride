// Opens the packed trees, rocks and plants beside the game, so that nothing stops for them (see shapes.js).
import { openPack, packShapes } from "./shapes.js";
import { cutBlack } from "./black.js";
self.onmessage = async ({ data: { id, b, skip, cells, black } }) => {
  try { if (black) { const p = await cutBlack(black); self.postMessage({ id, p }, [p]); return; } const [p, send] = packShapes(await openPack(new Uint8Array(b), skip, cells)); self.postMessage({ id, p }, send); }
  catch (e) { self.postMessage({ id, error: String(e?.stack || e) }); }
};
