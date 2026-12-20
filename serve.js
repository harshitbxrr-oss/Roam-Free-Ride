// Roam Free Ride local server: node serve.js  ->  http://127.0.0.1:8765   (node serve.js --lan: also phones and tablets on your Wi-Fi)
const http = require("http"), fs = require("fs"), path = require("path");
const root = path.join(__dirname, "Roam Free Ride");
const LAN = process.argv.includes("--lan");      // also serve phones and tablets on the same Wi-Fi (off by default)
const types = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml",
                ".glb": "model/gltf-binary", ".gltf": "model/gltf+json", ".bin": "application/octet-stream",
                ".png": "image/png", ".jpg": "image/jpeg", ".txt": "text/plain" };
http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split("?")[0]);
  if (p === "/models/my-cars/list.json") {        // the cars you dropped into models/my-cars
    const dir = path.join(root, "models", "my-cars");
    let names = [];
    try { names = fs.readdirSync(dir).filter((f) => /\.glb$/i.test(f)).sort(); } catch {}
    res.writeHead(200, { "Content-Type": "application/json", "Cache-Control": "no-store" });
    return res.end(JSON.stringify(names));
  }
  if (p.endsWith("/")) p += "index.html";
  const file = path.join(root, path.normalize(p));
  if (!file.startsWith(root)) { res.writeHead(403); return res.end(); }
  fs.stat(file, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404); return res.end("Not found"); }
    const isModel = p.startsWith("/models/") && !p.startsWith("/models/my-cars/");   // models are large and never change: let the browser keep them
    res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Content-Length": st.size,
                         "Cache-Control": isModel ? "max-age=86400" : "no-store" });
    fs.createReadStream(file).pipe(res);         // streamed, so files of hundreds of MB don't fill memory
  });
}).listen(8765, LAN ? "0.0.0.0" : "127.0.0.1", () => {
  console.log("Roam Free Ride running on http://127.0.0.1:8765");
  if (!LAN) return console.log("  (to play on a phone or tablet on the same Wi-Fi, start it with: node serve.js --lan)");
  for (const list of Object.values(require("os").networkInterfaces()))
    for (const a of list || []) if (a.family === "IPv4" && !a.internal) console.log("  on your phone or tablet (same Wi-Fi): http://" + a.address + ":8765");
});
