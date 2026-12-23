/* Makes the small copies of the scenery, ground pictures and sky that the game loads: "Roam Free Ride/models/packed/".
   Run it only after changing something in models/lite, models/polyhaven, models/Textures or models/sky:
     node tools/pack.js        then open http://127.0.0.1:8774/ in a browser and leave it until it says "done".
   The originals are only read, never changed. */
const http = require("http"), fs = require("fs"), path = require("path"), zlib = require("zlib");
const GAME = path.join(__dirname, "..", "Roam Free Ride"), OUT = path.join(GAME, "models", "packed");
const TYPES = { ".html": "text/html; charset=utf-8", ".js": "application/javascript; charset=utf-8" };
fs.mkdirSync(OUT, { recursive: true });
http.createServer((q, r) => {
  const p = decodeURIComponent(q.url.split("?")[0]);
  if (q.method === "PUT") {
    const name = path.basename(p); if (!/^[\w-]+\.(rfr|webp|json)$/.test(name)) { r.writeHead(400); return r.end(); }
    const parts = []; q.on("data", (d) => parts.push(d));
    q.on("end", () => {
      let b = Buffer.concat(parts); if (name.endsWith(".rfr")) b = zlib.gzipSync(b, { level: 9 });
      fs.writeFileSync(path.join(OUT, name), b); console.log(name, (b.length / 1024).toFixed(0) + " KB"); r.end(String(b.length));
    });
    return;
  }
  const f = p === "/" || p === "/pack.html" ? path.join(__dirname, "pack.html") : path.join(GAME, p);
  if (f !== path.join(__dirname, "pack.html") && !f.startsWith(GAME + path.sep)) { r.writeHead(403); return r.end(); }
  fs.stat(f, (e, s) => {
    if (e || !s.isFile()) { r.writeHead(404); return r.end(); }
    r.writeHead(200, { "Content-Type": TYPES[path.extname(f)] || "application/octet-stream", "Content-Length": s.size, "Cache-Control": "no-store" });
    fs.createReadStream(f).pipe(r);
  });
}).listen(8774, "127.0.0.1", () => console.log("open http://127.0.0.1:8774/"));
