/* Makes the copy of the game that goes on the website, in dist/.
   Vercel runs this by itself on every push, so only ever edit the files in "Roam Free Ride".

   - all the game's code goes into one file, shortened, with its names and texts scrambled
   - the style sheets are shortened
   - everything else (models, pictures, sounds, credits) goes over exactly as it is

   node build.js          the whole site
   node build.js --debug  keeps the #debug test hooks, which the website's copy leaves out
   node build.js --code   only the code and style sheets (quick, for testing) */
const fs = require("fs"), path = require("path");
const vm = require("vm"), acorn = require("acorn"), estraverse = require("estraverse"), eslintScope = require("eslint-scope");       // the last three come with the scrambler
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

/** The scrambler hides property names as well (a.position becomes a[x(0x12)]), and looking those up again and again slowed the loading and
    every frame. This puts the names back and leaves every other text hidden. */
function plainNames(text) {
  const tree = acorn.parse(text, { ecmaVersion: 2022, sourceType: "module", ranges: true }), scopes = eslintScope.analyze(tree, { ecmaVersion: 2022, sourceType: "module" });
  const names = new Map(), owner = scopes.scopes[1];                                      // which variable each written name means
  for (const scope of scopes.scopes) for (const ref of scope.references) names.set(ref.identifier, ref.resolved);
  // the list of texts, the function that shuffles it, and the one that reads it
  const list = tree.body.find((n) => n.type === "FunctionDeclaration" && /^function [\w$]+\(\)\{const [\w$]+=\['/.test(text.slice(...n.range)));
  const turn = tree.body.find((n) => n.type === "ExpressionStatement" && n.expression.type === "CallExpression" && n.expression.arguments[0]?.name === list?.id.name);
  const read = tree.body.find((n) => n.type === "FunctionDeclaration" && n !== list && text.slice(...n.range).includes("=" + list.id.name + "()"));
  if (!list || !turn || !read) throw new Error("build.js: the scrambled code looks different from what plainNames() expects");
  const get = vm.runInNewContext([list, read, turn].map((n) => text.slice(...n.range)).join(";") + ";" + read.id.name), root = owner.set.get(read.id.name);
  const isReader = (id, deep = 0) => { const v = names.get(id); if (!v || deep > 40) return false; if (v === root) return true; const d = v.defs[0]; return d?.type === "Variable" && d.parent.kind === "const" && d.node.init?.type === "Identifier" && isReader(d.node.init, deep + 1); };
  const cuts = [];
  estraverse.traverse(tree, { fallback: "iteration", enter(n) {
    const key = n.type === "MemberExpression" ? n.property : /^(MethodDefinition|PropertyDefinition|Property)$/.test(n.type) ? n.key : null;
    if (!key || !n.computed || key.type !== "CallExpression" || key.arguments.length !== 1 || key.arguments[0].type !== "Literal" || !isReader(key.callee)) return;
    const name = get(key.arguments[0].value); if (!/^[A-Za-z_$][\w$]*$/.test(name)) return;
    const from = text.lastIndexOf("[", key.range[0]), to = text.indexOf("]", key.range[1]) + 1;
    const between = text.slice(from, to), call = text.slice(...key.range); if (between !== "[" + call + "]" && between !== "[(" + call + ")]") return;
    cuts.push([from, to, n.type !== "MemberExpression" ? (/[\w$]/.test(text[from - 1]) ? " " + name : name) : n.optional ? name : /^\d+$/.test(text.slice(...n.object.range)) ? null : "." + name]);
  } });
  cuts.sort((a, b) => a[0] - b[0]); let out = "", at = 0;
  for (const [from, to, name] of cuts) if (name) { out += text.slice(at, from) + name + (/[\w$]/.test(text[to]) ? " " : ""); at = to; }
  out += text.slice(at); acorn.parse(out, { ecmaVersion: 2022, sourceType: "module" });      // stops the build if anything came out broken
  return out;
}

(async () => {
const bundle = async (file) => (await esbuild.build({
  entryPoints: [path.join(SRC, file)], bundle: true, minify: true, format: "esm", target: "es2022", charset: "utf8",
  external: ["three", "three/*"], legalComments: "none", write: false, logLevel: "error", plugins: [noHooks],
})).outputFiles[0].text;

const code = await bundle("game.js");
const scramble = (text) => plainNames(scrambler.obfuscate(text, {
  target: "browser-no-eval", compact: true, simplify: false, seed: 2026, identifierNamesGenerator: "mangled-shuffled",
  stringArray: true, stringArrayThreshold: 1, stringArrayEncoding: ["base64"], stringArrayRotate: true, stringArrayShuffle: true,
  stringArrayWrappersCount: 1, stringArrayCallsTransform: false,
  controlFlowFlattening: false, deadCodeInjection: false, selfDefending: false, debugProtection: false, sourceMap: false,
}).getObfuscatedCode());
const scrambled = scramble(code);
fs.writeFileSync(path.join(OUT, "game.js"), NOTE + scrambled);
for (const f of ["carworker.js", "treeworker.js"]) fs.writeFileSync(path.join(OUT, f), NOTE + scramble(await bundle(f)));      // these run beside the game, so they are files of their own (see carload.js and scenery.js)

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
