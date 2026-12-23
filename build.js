/* Makes the copy of the game that goes on the website, in dist/.
   Vercel runs this by itself on every push, so only ever edit the files in "Roam Free Ride".

   - all the game's code goes into one file, shortened, with its names and texts scrambled
   - the style sheets are shortened
   - everything else (models, pictures, sounds, credits) goes over exactly as it is

   node build.js          the whole site
   node build.js --debug  keeps the #debug test hooks, which the website's copy leaves out
   node build.js --code   only the code and style sheets (quick, for testing) */
const fs = require("fs"), path = require("path");
const esbuild = require("esbuild"), scrambler = require("javascript-obfuscator");
const SRC = path.join(__dirname, "Roam Free Ride"), OUT = path.join(__dirname, "dist");
const NOTE = "/*! Roam Free Ride (c) 2026 harshitbxrr-oss. All rights reserved. See LICENSE.txt */\n";
const CSS = ["styles.css", "ui.css"];

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(OUT, { recursive: true });

const HOOK = 'if (location.hash === "#debug")';
const noHooks = { name: "no-debug-hooks", setup(b) {
  b.onLoad({ filter: /[\\/]game\.js$/ }, (a) => {
    const text = fs.readFileSync(a.path, "utf8");
    if (text.split(HOOK).length !== 2) throw new Error("build.js: the #debug line in game.js has changed; update HOOK");
    return { contents: process.argv.includes("--debug") ? text : text.replace(HOOK, "if (false)"), loader: "js" };
  });
} };

(async () => {
const bundle = async (file) => (await esbuild.build({
  entryPoints: [path.join(SRC, file)], bundle: true, minify: true, format: "esm", target: "es2022", charset: "utf8",
  external: ["three", "three/*"], legalComments: "none", write: false, logLevel: "error", plugins: [noHooks],
})).outputFiles[0].text;

const code = await bundle("game.js");
const scramble = (text) => scrambler.obfuscate(text, {
  target: "browser-no-eval", compact: true, simplify: false, seed: 2026, identifierNamesGenerator: "mangled-shuffled",
  stringArray: true, stringArrayThreshold: 1, stringArrayEncoding: ["base64"], stringArrayRotate: true, stringArrayShuffle: true,
  stringArrayWrappersCount: 1, stringArrayCallsTransform: false,
  reservedStrings: ["^[A-Za-z_$][\\w$]*$"],        // property names stay plain: looking them up in the list would slow every frame
  controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, debugProtection: false, sourceMap: false,
}).getObfuscatedCode();
const scrambled = scramble(code);
fs.writeFileSync(path.join(OUT, "game.js"), NOTE + scrambled);
fs.writeFileSync(path.join(OUT, "carworker.js"), NOTE + scramble(await bundle("carworker.js")));      // runs beside the game, so it is a file of its own (see carload.js)

for (const f of CSS) {
  const css = esbuild.transformSync(fs.readFileSync(path.join(SRC, f), "utf8"), { loader: "css", minify: true, charset: "utf8", legalComments: "none" }).code;
  fs.writeFileSync(path.join(OUT, f), NOTE + css);
}

// which push the website is showing
fs.writeFileSync(path.join(OUT, "version.txt"), (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7) + "\n");

let files = 0;
if (!process.argv.includes("--code")) {
  const copy = (from, to) => {
    for (const e of fs.readdirSync(from, { withFileTypes: true })) {
      const a = path.join(from, e.name), b = path.join(to, e.name);
      if (from === SRC && (e.name.endsWith(".js") || CSS.includes(e.name))) continue;       // already done above
      if (e.isDirectory()) { fs.mkdirSync(b, { recursive: true }); copy(a, b); }
      else if (e.isFile()) { fs.copyFileSync(a, b); files++; }
    }
  };
  copy(SRC, OUT);
}
console.log(`dist: game.js ${Math.round(scrambled.length / 1024)} KB (plain and shortened: ${Math.round(code.length / 1024)} KB), ${files} other files copied`);
})().catch((e) => { console.error(e); process.exit(1); });
