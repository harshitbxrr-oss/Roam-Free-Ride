/** Cuts the black round a picture of leaves away (see BLACK in scenery.js). */
export function cutBlack(img) {
  const w = img.width, h = img.height, g = new OffscreenCanvas(w, h).getContext("2d", { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const all = g.getImageData(0, 0, w, h), d = all.data, sum = [0, 0, 0]; let n = 0;
  for (let i = 0; i < d.length; i += 4) { const m = Math.max(d[i], d[i + 1], d[i + 2]); if (m > 40) { sum[0] += d[i]; sum[1] += d[i + 1]; sum[2] += d[i + 2]; n++; } }
  const leaf = sum.map((v) => v / Math.max(n, 1));                       // behind the clear parts: the leaves' own colour, so no dark rim shows from afar
  for (let i = 0; i < d.length; i += 4) {
    const a = Math.min(1, Math.max(0, (Math.max(d[i], d[i + 1], d[i + 2]) - 10) / 18)); if (a === 1) continue;
    for (let k = 0; k < 3; k++) d[i + k] = d[i + k] * a + leaf[k] * (1 - a); d[i + 3] = Math.round(a * 255);
  }
  return createImageBitmap(all, { premultiplyAlpha: "none", colorSpaceConversion: "none" });
}
