/* =====================================================================
   Roam Journey — the calm, goal-giving way to ride (built on the Octalysis core drives).
   Free Ride never runs any of this: everything here is switched off unless the player chose Journey.

   No pressure by design: no timers, no scores to beat, no streaks to lose, nothing to fail.
   What it adds:
     1 Meaning       — the unfinished atlas of a cartographer, Elin Marr, and her letters
     2 Progress      — discoveries in every landscape, an explorer rank, Miles, lifetime kilometres
     3 Creativity    — postcard requests you answer with photo mode, rated with stamps
     4 Ownership     — a garage to unlock (cars, colours, underglow) and a postcard album
     5 Sharing       — download or share any postcard
     6 Gentle rarity — a scenic route of the day (no streak: miss it and nothing is lost)
     7 Curiosity     — viewpoints to find, rare skies (northern lights, rainbows, shooting stars)
     8 Loss          — deliberately left out
   ===================================================================== */

import { CRAFTED } from "./crafted.js";

const SAVE_KEY = "rfr-journey";
const RANKS = [[0, "Wanderer"], [600, "Traveller"], [1800, "Pathfinder"], [4500, "Navigator"], [10000, "Cartographer"], [22000, "Legend of the Roads"]];
const CAR_PRICE = { "rear-engine-sports-coupe": 0, "muscle-coupe": 600, "grand-tourer": 1200, "sport-sedan": 1800, "mid-engine-supercar": 2500,
  valkyrie: 3200, phoenix: 3800, titan: 4200, mamba: 5000, apex: 8000, ...Object.fromEntries(CRAFTED.map((c) => [c.model, c.price])) };
const FREE_COLOURS = new Set([null, "#a3161c", "#e9e6df"]);
const COLOUR_PRICE = 200;
const GLOWS = [["#36c6ff", "Ice blue"], ["#ff3fa4", "Neon pink"], ["#ffb020", "Amber"], ["#7cff6b", "Lime"]];
const GLOW_PRICE = 400;

const LETTERS = [
  ["The pines", "To whoever drives this road next — I started my atlas here, among the pines, because the forest is honest: it shows you the light only where it chooses. Somewhere in these woods water falls from the rock. I heard it every night and never found it. If you do, send me a postcard."],
  ["The lake", "The lake keeps a second sky. On still evenings I could not tell where the road ended and the water began. Mist comes off it some mornings; drive slowly then, and let it close behind you."],
  ["The village", "They light the lamps here before the sun is down, as if they do not trust the dusk. There is a fountain in the square that has never once been switched off. Sit by it at night if you can."],
  ["The coast", "I came to the sea to finish the western page and stayed a month. The barrier is old and the cliffs are older. When the storms come in, the whole coast hums. Don't hurry this road."],
  ["The canyon", "It never rains in the canyon. Some days clouds come over, the red walls go dark, and everyone looks up. Nothing falls. On clear nights there are more stars than black."],
  ["The pass", "My ink froze up here. I drew the peaks in pencil and the pencil was enough. If the sky turns green at night, stop the car and switch off the lights. You will understand."],
  ["The woods", "The woods are rust and gold, and they let go of it slowly. There is a fox that follows the road at dusk — I named her Ember. Say hello from me."],
  ["The moor", "The moor is wide enough to lose a thought in. Fog lies on it like a sheet over furniture. I learned here that not seeing far is its own kind of view."],
  ["The plains", "Here the light goes gold an hour before sunset and stays gold. The grass bows when the wind comes, all at once, like a crowd. Drive it in that hour."],
  ["The causeway", "The causeway is the last page. Water on both sides, nothing to hold on to but the road. After the rain the sea sometimes wears a rainbow like a ribbon. I hope you see it."],
  ["The atlas", "You found every viewpoint. That means the atlas is no longer mine — it is yours. Keep driving; the land changes every time you look at it, and that was always the point. Thank you for finishing what I started."],
];

// Postcard requests: what to photograph (photo mode, O), where, and in what sky. rain also accepts a thunderstorm.
const REQUESTS = [
  { id: "p0", land: 0, subject: "waterfall", title: "Pine falls", text: "the waterfall in the pines" },
  { id: "p21", land: 0, subject: "fox", title: "Forest fox", text: "a fox in the pine forest" },
  { id: "p1", land: 0, subject: "car", time: "night", title: "Forest by night", text: "your car in the forest at night" },
  { id: "p2", land: 1, subject: "waterfall", title: "Lakeside falls", text: "a waterfall by the lake" },
  { id: "p3", land: 1, subject: "car", weather: "fog", title: "Lake mist", text: "your car in the lake mist" },
  { id: "p4", land: 2, subject: "fountain", time: "night", title: "Fountain at night", text: "the village fountain at night" },
  { id: "p5", land: 2, subject: "car", title: "Through the village", text: "your car in the hill village" },
  { id: "p6", land: 3, subject: "car", weather: "storm", title: "Storm on the coast", text: "the coast road in a thunderstorm" },
  { id: "p7", land: 3, subject: "car", time: "dusk", title: "Coast at dusk", text: "the coast road at dusk" },
  { id: "p8", land: 4, subject: "car", time: "night", title: "Canyon stars", text: "the canyon under the stars" },
  { id: "p9", land: 4, subject: "car", weather: "cloudy", title: "Desert clouds", text: "clouds over the red canyon" },
  { id: "p10", land: 5, subject: "peak", title: "The ice peaks", text: "the ice-capped peaks" },
  { id: "p11", land: 5, subject: "car", weather: "snow", title: "Snow on the pass", text: "your car in the snowfall" },
  { id: "p12", land: 5, subject: "aurora", title: "Northern lights", text: "the northern lights" },
  { id: "p13", land: 6, subject: "fox", title: "Ember", text: "Ember, the fox of the autumn woods" },
  { id: "p14", land: 6, subject: "waterfall", title: "Autumn falls", text: "a waterfall in the autumn woods" },
  { id: "p15", land: 6, subject: "car", weather: "rain", title: "Autumn rain", text: "the woods in the rain" },
  { id: "p16", land: 7, subject: "car", weather: "fog", title: "Lost in the mist", text: "your car in the moorland fog" },
  { id: "p17", land: 8, subject: "car", time: "dusk", weather: "clear", title: "Golden hour", text: "the savanna in the golden hour" },
  { id: "p18", land: 8, subject: "fox", title: "Plains fox", text: "a fox on the plains" },
  { id: "p19", land: 9, subject: "rainbow", title: "Sea rainbow", text: "a rainbow over the sea" },
  { id: "p20", land: 9, subject: "car", time: "night", title: "Causeway at night", text: "the causeway at night" },
];

export function createJourney(api) {
  const { THREE, state, settings, BIOMES } = api;
  const N = BIOMES.length;
  const landName = (b) => BIOMES[b].name;
  // names a control the way the player sees it: a key on a keyboard, a button on a touch screen
  const TOUCH_NAMES = { O: "PHOTO", J: "ATLAS", Enter: "SNAP", B: "drag the view" };
  const btn = (k) => (document.documentElement.classList.contains("input-touch") && TOUCH_NAMES[k]) || k;

  /* ---------- saved progress ---------- */
  const fresh = () => ({ v: 1, miles: 0, earned: 0, totalKm: 0, km: {}, found: {}, letters: [], postcards: [], requests: [],
    cars: [], colours: [], glows: [], glow: null, land: {}, weathersSeen: [], daily: {}, stamps: 0, rank: 0 });
  const CARDS_KEY = SAVE_KEY + "-postcards";
  let save;
  try { save = Object.assign(fresh(), JSON.parse(localStorage.getItem(SAVE_KEY) || "{}")); } catch { save = fresh(); }
  try { const cards = JSON.parse(localStorage.getItem(CARDS_KEY) || "null"); if (cards) save.postcards = cards; } catch {}
  let dirty = false, lastSave = 0;
  // progress is small and saved every 10 s; the postcard pictures are big and saved only when one is added
  const persist = (now) => {
    if (!dirty || now - lastSave < 10000) return;
    const { postcards, ...rest } = save;
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(rest)); dirty = false; lastSave = now; } catch {}
  };
  const saveCards = () => {
    for (let k = 0; k < 6; k++) {
      try { localStorage.setItem(CARDS_KEY, JSON.stringify(save.postcards)); return; }
      catch { save.postcards.splice(0, 4); }                         // storage full: drop the oldest postcards and try again
    }
  };
  addEventListener("pagehide", () => persist(Infinity));
  document.addEventListener("visibilitychange", () => { if (document.hidden) persist(Infinity); });
  const touch = () => { dirty = true; };
  const landStat = (b) => (save.land[b] ||= { dist: 0, night: 0, slow: 0, coast: 0, gold: 0, causewayNight: 0, wx: {} });

  /* ---------- discoveries ---------- */
  const SPECIAL = [
    [["falls", "Falling water", "Somewhere in the pines, water falls from the rock", (c) => c.sees.waterfall], ["fox", "A fox in the forest", "Something small and red crosses the forest road", (c) => c.fox]],
    [["falls", "The lake's waterfall", "Water falls into the lake from the hills", (c) => c.sees.waterfall], ["mist", "Mist on the lake", "Drive the lake in fog", (c) => c.weather === "fog"]],
    [["fountain", "Fountain under the lamps", "Visit the village square at night", (c) => c.sees.fountain && c.night], ["slow", "Slow through the village", "Take the village slowly — 600 m under 40 km/h", (c, s) => s.slow >= 600]],
    [["storm", "Storm on the coast", "Drive the coast in a thunderstorm", (c) => c.weather === "storm"], ["cruise", "The long coast", "3 km of the coast road without leaving it", (c, s) => s.coast >= 3000]],
    [["stars", "Canyon stars", "The canyon at night under a clear sky", (c) => c.night && c.weather === "clear"], ["rain", "Clouds over the canyon", "It never rains here, but some days the clouds come over", (c) => c.weather === "cloudy"]],
    [["aurora", "Northern lights", "Clear nights on the pass hide something in the northern sky", (c) => c.aurora], ["snow", "Snowfall on the pass", "Drive the pass while it snows", (c) => c.weather === "snow"]],
    [["rain", "Autumn rain", "Drive the woods in the rain", (c) => c.weather === "rain" || c.weather === "storm"], ["fox", "Ember", "A fox follows this road at dusk", (c) => c.fox]],
    [["mist", "Lost in the mist", "Drive the moor in fog", (c) => c.weather === "fog"], ["storm", "Storm over the moor", "Drive the moor in a thunderstorm", (c) => c.weather === "storm"]],
    [["gold", "Golden hour", "1 km of savanna at dusk under a clear sky", (c, s) => s.gold >= 1000], ["fox", "Plains fox", "Foxes hunt in the long grass", (c) => c.fox]],
    [["rainbow", "Rainbow over the sea", "When rain clears in daylight, look back, away from the sun", (c) => c.rainbow], ["night", "Causeway by night", "1 km of the causeway at night", (c, s) => s.causewayNight >= 1000]],
  ];
  const skies = (b) => api.SKIES[b] || ["clear", "cloudy", "rain"];          // the weathers that can happen there
  const ENTRIES = [];
  for (let b = 0; b < N; b++) {
    const n = landName(b);
    ENTRIES.push({ id: `L${b}-arrive`, land: b, title: `Into ${n}`, hint: `Drive into ${n}`, miles: 100, test: (c, s) => s.dist > 60 });
    ENTRIES.push({ id: `L${b}-view`, land: b, title: `${n} viewpoint`, hint: "Stop beside the stone cairn with the golden light", miles: 300, manual: true });
    ENTRIES.push({ id: `L${b}-night`, land: b, title: `${n} by night`, hint: "Drive 600 m here at night", miles: 200, test: (c, s) => s.night >= 600 });
    ENTRIES.push({ id: `L${b}-skies`, land: b, title: `${n} in ${skies(b).length < 3 ? "two" : "three"} skies`, hint: `See this land in ${skies(b).length < 3 ? "two" : "three"} different weathers`, miles: 250, test: (c, s) => Object.keys(s.wx).filter((k) => s.wx[k] >= 20).length >= Math.min(3, skies(b).length) });
    for (const [k, title, hint, test] of SPECIAL[b] || []) ENTRIES.push({ id: `L${b}-${k}`, land: b, title, hint, miles: 300, test });
  }
  const ROAD = [
    ["km1", "First kilometre", "Drive 1 km", 100, (c) => save.totalKm >= 1],
    ["km25", "25 kilometres", "Drive 25 km in all", 300, (c) => save.totalKm >= 25],
    ["km100", "100 kilometres", "Drive 100 km in all", 600, (c) => save.totalKm >= 100],
    ["km500", "500 kilometres", "Drive 500 km in all", 1500, (c) => save.totalKm >= 500],
    ["skies", "Every sky", "See all six weathers", 500, (c) => save.weathersSeen.length >= 6],
    ["flow", "In the flow", "Fill the Flow gauge — drive smoothly on your side of the road", 300, (c) => flow >= 1],
    ["star", "Make a wish", "Catch a shooting star on a clear night", 300, (c) => c.star],
    ["cards", "Postcard collector", "Send 5 postcards", 400, (c) => save.postcards.length >= 5],
    ["views", "The whole map", "Find all ten viewpoints", 2000, (c) => ENTRIES.filter((e) => e.id.endsWith("-view") && save.found[e.id]).length >= N],
    ["fast", "Open road", "Touch 250 km/h on a straight", 200, (c) => c.kmh >= 250],
  ];
  for (const [k, title, hint, miles, test] of ROAD) ENTRIES.push({ id: `R-${k}`, land: -1, title, hint, miles, test });
  const byId = Object.fromEntries(ENTRIES.map((e) => [e.id, e]));

  /* ---------- the screen: HUD, toasts, letter, atlas ---------- */
  const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
  const stage = document.getElementById("stage");
  const hud = el("div", "jr-hud");
  hud.innerHTML = `<div class="jr-rank"><b id="jrRank"></b><span id="jrMiles"></span></div>
    <div class="jr-flow" title="Flow: drive smoothly on your side of the road. More flow, more Miles."><span id="jrFlowLabel">FLOW</span><i><em id="jrFlowFill"></em></i></div>
    <div class="jr-goal" id="jrGoal"></div>`;
  document.getElementById("hud").appendChild(hud);
  const toasts = el("div", "jr-toasts"); toasts.setAttribute("aria-live", "polite");
  document.getElementById("hud").appendChild(toasts);
  const letterBox = el("div", "jr-letter"); letterBox.hidden = true; letterBox.setAttribute("role", "dialog");
  stage.appendChild(letterBox);
  const atlas = el("div", "jr-atlas"); atlas.hidden = true; atlas.setAttribute("role", "dialog"); atlas.setAttribute("aria-label", "Atlas");
  stage.appendChild(atlas);

  let enabled = false;
  const toastQueue = [];
  let toastBusy = false;
  function toast(kind, title, sub) {
    toastQueue.push([kind, title, sub]);
    if (!toastBusy) nextToast();
  }
  function nextToast() {
    const t = toastQueue.shift();
    if (!t) { toastBusy = false; return; }
    toastBusy = true;
    const d = el("div", "jr-toast", `<small>${t[0]}</small><b>${t[1]}</b>${t[2] ? `<span>${t[2]}</span>` : ""}`);
    toasts.appendChild(d);
    chime();
    setTimeout(() => d.classList.add("out"), 3200);
    setTimeout(() => { d.remove(); nextToast(); }, 3700);
  }
  function chime() {
    const ctx = api.getAudio?.(); if (!ctx || settings.musicVol === 0) return;
    const t = ctx.currentTime;
    [659, 880, 1175].forEach((f, i) => {
      const o = ctx.createOscillator(), g = ctx.createGain(); o.type = "sine"; o.frequency.value = f;
      g.gain.setValueAtTime(0, t + i * 0.09); g.gain.linearRampToValueAtTime(0.06 * (settings.musicVol ?? 1), t + i * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.09 + 0.9);
      o.connect(g).connect(ctx.destination); o.start(t + i * 0.09); o.stop(t + i * 0.09 + 1);
    });
  }

  /* ---------- Miles, rank ---------- */
  const rankOf = (earned) => { let k = 0; RANKS.forEach(([m], i) => { if (earned >= m) k = i; }); return k; };
  function addMiles(n, quiet) {
    n = Math.round(n);
    if (n <= 0) return;
    save.miles += n; save.earned += n; touch();
    const r = rankOf(save.earned);
    if (r > save.rank) {
      save.rank = r; save.miles += 300; save.earned += 300;
      toast("New rank", RANKS[r][1], "+300 Miles · see the Atlas (" + btn("J") + ") for what you can unlock");
    }
    if (!quiet) refreshHud();
  }
  function discover(id) {
    if (save.found[id] || !byId[id]) return;
    save.found[id] = Date.now(); touch();
    const e = byId[id];
    toast(e.land >= 0 ? `Discovery · ${landName(e.land)}` : "The road", e.title, `+${e.miles} Miles`);
    addMiles(e.miles);
  }

  /* ---------- Flow: smooth driving on your own side fills it; it drains gently, never punishes ---------- */
  let flow = 0, mileFrac = 0, lastBrake = 0;
  const flowMult = () => (flow >= 0.66 ? 3 : flow >= 0.33 ? 2 : 1);

  /* ---------- viewpoints: one per landscape stretch, a stone cairn with a soft golden light ---------- */
  const viewpoints = new Map();          // stretch index -> { x, z, land, group }
  const decos = new Set();
  const stoneMat = new THREE.MeshStandardMaterial({ color: "#8a857c", roughness: 0.95, flatShading: true });
  const woodMat = new THREE.MeshStandardMaterial({ color: "#5a3e28", roughness: 0.9 });
  const beamMat = new THREE.MeshBasicMaterial({ color: "#ffcf7a", transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending, fog: false });
  const signTex = {};
  const cairnGeo = [0, 1, 2, 3, 4].map((s) => new THREE.DodecahedronGeometry(0.55 - s * 0.08, 0));
  const postGeo = new THREE.CylinderGeometry(0.06, 0.07, 2.2, 6), signGeo = new THREE.PlaneGeometry(1.3, 0.49);
  const beamGeo = new THREE.CylinderGeometry(0.35, 0.9, 26, 12, 1, true);
  const signMats = {};
  function signTexture(b) {
    if (signTex[b]) return signTex[b];
    const c = document.createElement("canvas"); c.width = 256; c.height = 96;
    const g = c.getContext("2d");
    g.fillStyle = "#3d2a1b"; g.fillRect(0, 0, 256, 96);
    g.strokeStyle = "#e8c48a"; g.lineWidth = 4; g.strokeRect(6, 6, 244, 84);
    g.fillStyle = "#f3dcae"; g.font = "bold 20px sans-serif"; g.textAlign = "center";
    g.fillText("VIEWPOINT", 128, 38); g.font = "bold 24px sans-serif"; g.fillText(landName(b).toUpperCase(), 128, 70);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    return (signTex[b] = t);
  }
  function decorateChunk(group, i, z0, z1, solid) {
    const L = api.BIOME_LEN, O = api.BIOME_OFFSET, route = api.getRoute();
    const k0 = Math.floor((-z0 + O) / L) - 1;
    for (let k = k0; k <= k0 + 2; k++) {
      const z = O - (k + 0.5) * L;
      if (!(z <= z0 && z > z1)) continue;
      const land = route[((k % route.length) + route.length) % route.length];
      const yaw = api.roadYaw(z), side = 1, off = api.ROAD_W / 2 + 4.5;
      const x = api.roadX(z) + side * off * Math.cos(yaw), zz = z - side * off * Math.sin(yaw);
      const y = api.ground(x, zz);
      const g = new THREE.Group();
      g.position.set(x, y, zz);
      for (let s = 0; s < 5; s++) {                                   // the cairn: stones stacked, smaller to the top
        const st = new THREE.Mesh(cairnGeo[s], stoneMat);
        st.scale.set(1.2, 0.55, 1); st.position.set((s % 2 ? 0.06 : -0.05), 0.25 + s * 0.42, (s % 3) * 0.03);
        st.rotation.y = s * 1.3; st.castShadow = st.receiveShadow = true; g.add(st);
      }
      const post = new THREE.Mesh(postGeo, woodMat);
      post.position.set(-1.3, 1.1, 0); post.castShadow = true; g.add(post);
      const sign = new THREE.Mesh(signGeo, signMats[land] ||= new THREE.MeshBasicMaterial({ map: signTexture(land), side: THREE.DoubleSide }));
      sign.position.set(-1.3, 1.9, 0); sign.rotation.y = yaw + Math.PI / 2; g.add(sign);
      const beam = new THREE.Mesh(beamGeo, beamMat);
      beam.position.y = 13; g.add(beam);                              // the soft golden light that marks it from afar
      g.traverse((o) => { o.userData.keep = true; });                  // shared shapes: the road must not free them
      g.visible = enabled;
      group.add(g);
      decos.add(g);
      solid.push({ x, z: zz, r: 1.0, journey: true });
      viewpoints.set(k, { x, z: zz, land, group: g });
      g.userData.forget = () => { decos.delete(g); if (viewpoints.get(k)?.group === g) viewpoints.delete(k); };
    }
  }

  /* ---------- rare skies (Journey only) ---------- */
  const scene = api.scene;
  // Northern lights: tall curtains of green and violet that ripple slowly
  const auroraMat = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 }, uAlpha: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform float uTime, uAlpha; varying vec2 vUv;
      void main(){
        float band = sin(vUv.x * 18.0 + uTime * 0.35) * 0.5 + 0.5;
        float rays = 0.55 + 0.45 * sin(vUv.x * 140.0 + sin(vUv.x * 9.0 + uTime) * 3.0);
        float h = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y));
        vec3 col = mix(vec3(0.15, 1.0, 0.55), vec3(0.55, 0.3, 1.0), smoothstep(0.35, 0.95, vUv.y));
        float a = h * (0.35 + 0.65 * band) * rays * (1.0 - smoothstep(0.85, 1.0, abs(vUv.x - 0.5) * 2.0)) * uAlpha;
        gl_FragColor = vec4(col * 1.6, a * 0.75);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const aurora = new THREE.Group();
  for (let k = 0; k < 3; k++) {
    const geo = new THREE.PlaneGeometry(2600, 380, 80, 1);
    const p = geo.attributes.position;
    for (let j = 0; j < p.count; j++) p.setZ(j, Math.sin(p.getX(j) * 0.004 + k * 2) * 160);
    const m = new THREE.Mesh(geo, auroraMat);
    m.position.set((k - 1) * 500, 230 + k * 35, -1300 - k * 140); m.rotation.y = (k - 1) * 0.2;
    aurora.add(m);
  }
  aurora.visible = false; aurora.renderOrder = -1;
  scene.add(aurora);
  // Rainbow: an arc opposite the sun after rain
  const bowMat = new THREE.ShaderMaterial({
    uniforms: { uAlpha: { value: 0 } },
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `uniform float uAlpha; varying vec2 vUv;
      vec3 hue(float h){ return clamp(abs(mod(h * 6.0 + vec3(0.0, 4.0, 2.0), 6.0) - 3.0) - 1.0, 0.0, 1.0); }
      void main(){
        float r = vUv.y;                                     // across the band (RingGeometry uv.y runs inner -> outer)
        vec3 col = hue(0.78 * (1.0 - r));
        float a = sin(r * 3.14159) * uAlpha * smoothstep(0.0, 0.12, vUv.x) * (1.0 - smoothstep(0.88, 1.0, vUv.x));
        gl_FragColor = vec4(col, a * 0.42);
      }`,
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, fog: false,
  });
  const BOW_R = 560, BOW_W = 50;
  const bowGeo = new THREE.RingGeometry(BOW_R, BOW_R + BOW_W, 96, 1, 0, Math.PI);
  { // rewrite uvs: x along the arc, y across the band
    const uv = bowGeo.attributes.uv, p = bowGeo.attributes.position;
    for (let j = 0; j < p.count; j++) { const a = Math.atan2(p.getY(j), p.getX(j)), r = Math.hypot(p.getX(j), p.getY(j)); uv.setXY(j, a / Math.PI, (r - BOW_R) / BOW_W); }
  }
  const rainbow = new THREE.Mesh(bowGeo, bowMat);
  rainbow.visible = false; rainbow.renderOrder = -1;
  scene.add(rainbow);
  // Shooting star: one bright streak at a time
  const starGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(new Float32Array(6), 3));
  const shoot = new THREE.Line(starGeo, new THREE.LineBasicMaterial({ color: "#fff6dc", transparent: true, opacity: 0, fog: false }));
  shoot.frustumCulled = false; shoot.visible = false;
  scene.add(shoot);
  const sky = { auroraOn: false, auroraRoll: 0, bowUntil: 0, wasRaining: 0, starAt: 20, star: null, auroraSeen: 0, bowSeen: 0, starSeen: false };

  /* ---------- underglow (garage) ---------- */
  let glowMesh = null;
  function glowTex() {
    const c = document.createElement("canvas"); c.width = 128; c.height = 256;
    const g = c.getContext("2d"), grd = g.createRadialGradient(64, 128, 10, 64, 128, 120);
    grd.addColorStop(0, "rgba(255,255,255,0.9)"); grd.addColorStop(0.6, "rgba(255,255,255,0.35)"); grd.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = grd; g.fillRect(0, 0, 128, 256);
    return new THREE.CanvasTexture(c);
  }
  function updateGlow() {
    const car = api.getCar();
    const want = enabled && save.glow && car;
    if (!want) { if (glowMesh) glowMesh.visible = false; return; }
    if (!glowMesh) {
      glowMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
        new THREE.MeshBasicMaterial({ map: glowTex(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }));
      glowMesh.renderOrder = 2;
      scene.add(glowMesh);
    }
    glowMesh.visible = true;
    glowMesh.material.color.set(save.glow).multiplyScalar(api.hour() === "dusk" ? 1.2 : 2.2);
    glowMesh.scale.set(car.userData.width + 1.6, 1, car.userData.length + 1.4);
    glowMesh.position.set(state.x, state.y + 0.06, state.z);
    glowMesh.rotation.y = state.yaw;
  }

  /* ---------- what the player can see ---------- */
  const v3 = new THREE.Vector3();
  function project(x, y, z, maxDist) {
    const cam = api.getCamera();
    v3.set(x, y, z);
    const d = v3.distanceTo(cam.position);
    if (d > maxDist) return null;
    v3.project(cam);
    if (v3.z > 1 || Math.abs(v3.x) > 0.95 || Math.abs(v3.y) > 0.95) return null;
    return { x: v3.x, y: v3.y, d };
  }
  function nearbyWonders() {
    const out = [];
    const ci = Math.floor(-state.z / api.CHUNK);
    for (let i = ci - 1; i <= ci + 3; i++) { const g = api.chunks.get(i); if (g?.userData.wonders) out.push(...g.userData.wonders); }
    return out;
  }
  function sees(type, maxDist = 170) {
    for (const w of nearbyWonders()) if (w.type === type) { const p = project(w.x, w.y, w.z, maxDist); if (p) return { ...p, r: w.r || 6 }; }
    return null;
  }
  function seesFox() {
    for (const f of api.foxes) {
      if (!f.ok || !f.m.visible) continue;
      const p = project(f.x, f.m.position.y + 0.4, f.z, 55);
      if (p) return { ...p, r: 0.6 };
    }
    return null;
  }

  /* ---------- the daily scenic route (no streak: miss a day and nothing is lost) ---------- */
  function today() { const d = new Date(); return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`; }
  function dailyRoute() {
    const key = today();
    let h = 0; for (const ch of key) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const land = h % N, kinds = skies(land), times = ["dusk", "late", "night"];
    return { key, land, weather: kinds[(h >>> 4) % kinds.length], time: times[(h >>> 8) % 3] };
  }
  const WNAME = { clear: "clear skies", cloudy: "cloud", rain: "rain", storm: "a thunderstorm", snow: "snowfall", fog: "fog" };
  const TNAME = { dusk: "dusk", late: "late dusk", night: "night" };

  /* ---------- postcard requests: always three open ---------- */
  function refillRequests() {
    const done = new Set(save.postcards.map((p) => p.req).filter(Boolean));
    const open = new Set(save.requests);
    const visited = new Set(Object.keys(save.land).map(Number).filter((b) => save.land[b].dist > 0));
    visited.add(0);
    const pool = REQUESTS.filter((r) => !done.has(r.id) && !open.has(r.id));
    pool.sort((a, b) => (visited.has(b.land) - visited.has(a.land)) || (a.land - b.land));
    while (save.requests.length < 3 && pool.length) save.requests.push(pool.shift().id);
    touch();
  }
  const reqById = Object.fromEntries(REQUESTS.map((r) => [r.id, r]));
  function reqText(r) {
    const when = [r.weather ? `in ${WNAME[r.weather]}` : "", r.time ? `at ${TNAME[r.time]}` : ""].filter(Boolean).join(" ");
    return `${r.text}${when && !r.text.includes(when) ? " " + when : ""} · ${landName(r.land)}`;
  }

  /* ---------- per-frame ---------- */
  let tick = 0, goalCycle = 0;
  const ctx = { sees: {}, fox: false, aurora: false, rainbow: false, star: false, weather: "clear", night: false, kmh: 0 };
  function update(dt, t) {
    if (!enabled || !state.running) return;
    const paused = state.paused || state.photo;
    // skies keep moving even while paused for a photo
    updateSkies(dt, t);
    updateGlow();
    if (paused) { persist(performance.now()); return; }
    const b = api.biomeIndex(state.z), s = landStat(b), sp = Math.abs(state.speed), step = sp * dt;
    const onRoad = Math.abs(api.across(state.x, state.z)) < api.ROAD_W / 2 + 0.8;
    // distance, per land and lifetime, and Miles from distance (more in the flow)
    s.dist += step; save.totalKm += step / 1000;
    const model = api.CARS[state.carIdx]?.model; if (model) save.km[model] = (save.km[model] || 0) + step / 1000;
    mileFrac += (step / 100) * flowMult();
    if (mileFrac >= 1) { addMiles(Math.floor(mileFrac), true); mileFrac -= Math.floor(mileFrac); }
    const night = api.hour() === "night";
    if (night) s.night += step;
    if (b === 2 && sp > 1 && sp < 11.1) s.slow += step;
    if (b === 3) s.coast = onRoad ? s.coast + step : 0;
    if (b === 8 && api.hour() === "dusk" && ctx.weather === "clear") s.gold += step;
    if (b === 9 && night) s.causewayNight += step;
    // weather lived through here (20 s counts)
    const kind = api.wx.kind;
    s.wx[kind] = (s.wx[kind] || 0) + dt;
    if (s.wx[kind] >= 20 && !save.weathersSeen.includes(kind)) save.weathersSeen.push(kind);
    // Flow: steady speed on your side of the road
    const lateral = api.across(state.x, state.z);
    if (state.braking && sp > 8) lastBrake = t;
    const smooth = !state.wrecked && sp > 11 && onRoad && lateral > 0.2 && lateral < api.ROAD_W / 2 && t - lastBrake > 1.2;
    flow = Math.max(0, Math.min(1, flow + (smooth ? dt / 45 : -dt / 14)));
    touch();

    tick += dt;
    if (tick >= 0.25) {
      tick = 0;
      ctx.weather = kind; ctx.night = night; ctx.kmh = sp * 3.6;
      ctx.sees.waterfall = !!sees("waterfall"); ctx.sees.fountain = !!sees("fountain", 120);
      ctx.fox = !!seesFox();
      for (const e of ENTRIES) if (!save.found[e.id] && !e.manual && (e.land === -1 || e.land === b) && e.test(ctx, s)) discover(e.id);
      checkViewpoint(t);
      checkDaily(dt * 0 + 0.25, b, s);
      refreshHud();
    }
    persist(performance.now());
  }

  let vpHold = 0;
  function checkViewpoint(t) {
    let near = null;
    for (const [, vp] of viewpoints) if (Math.hypot(vp.x - state.x, vp.z - state.z) < 16) near = vp;
    if (!near || Math.abs(state.speed) > 1.2) { vpHold = 0; return; }
    vpHold += 0.25;
    if (vpHold < 1.25) return;
    const id = `L${near.land}-view`;
    if (save.found[id]) return;
    discover(id);
    if (!save.letters.includes(near.land)) { save.letters.push(near.land); showLetter(near.land); }
    const all = ENTRIES.filter((e) => e.id.endsWith("-view") && save.found[e.id]).length;
    if (all >= N && !save.letters.includes(10)) { save.letters.push(10); setTimeout(() => showLetter(10), 600); }
    touch();
  }

  function checkDaily(dt, b, s) {
    const d = dailyRoute(), rec = (save.daily[d.key] ||= { dist: 0, done: false });
    if (rec.done) return;
    if (b === d.land && api.wx.kind === d.weather && api.hour() === d.time) rec.dist += Math.abs(state.speed) * dt;
    if (rec.dist >= 2000) {
      rec.done = true; save.stamps++;
      toast("Scenic route of the day", `${landName(d.land)} in ${WNAME[d.weather]}`, "+800 Miles · a gold stamp in your Atlas");
      addMiles(800);
    }
  }

  function updateSkies(dt, t) {
    const night = api.hour() === "night", b = api.biomeIndex(state.z), cam = api.getCamera();
    // aurora: clear-ish nights on the pass and the moor, rolled once a minute
    sky.auroraRoll -= dt;
    if (sky.auroraRoll <= 0) { sky.auroraRoll = 60; sky.auroraOn = night && (b === 5 || b === 7) && api.wx.cover < 0.7 && Math.random() < 0.5; }
    const aA = auroraMat.uniforms.uAlpha;
    aA.value += ((sky.auroraOn && night ? 1 : 0) - aA.value) * Math.min(1, dt * 0.4);
    aurora.visible = aA.value > 0.01;
    auroraMat.uniforms.uTime.value = t;
    if (aurora.visible) {
      aurora.position.set(cam.position.x, 0, cam.position.z);
      const p = [-900, -300, 300, 900].some((x) => project(cam.position.x + x, 300, cam.position.z - 1350, 5000));
      sky.auroraSeen = p && aA.value > 0.5 ? sky.auroraSeen + dt : 0;
    }
    ctx.aurora = sky.auroraSeen > 2;
    // rainbow: when rain clears in daylight, opposite the sun, for a minute
    if (api.wx.rain > 0.5) sky.wasRaining = t;
    if (!night && api.wx.rain < 0.15 && t - sky.wasRaining < 25 && sky.wasRaining > 0 && sky.bowUntil < t) { sky.bowUntil = t + 70; sky.wasRaining = 0; }
    const bA = bowMat.uniforms.uAlpha;
    bA.value += ((t < sky.bowUntil ? 1 : 0) - bA.value) * Math.min(1, dt * 0.5);
    rainbow.visible = bA.value > 0.01;
    if (rainbow.visible) {
      const anti = api.SUN_DIR.clone().setY(0).normalize().multiplyScalar(-1300);
      rainbow.position.set(cam.position.x + anti.x, cam.position.y - 260, cam.position.z + anti.z);
      rainbow.lookAt(cam.position.x, cam.position.y - 260, cam.position.z);
      const p = [[0, 1], [0.7, 0.7], [-0.7, 0.7]].some(([a, b]) => {           // its top, and halfway down each side
        v3.set(a * (BOW_R + 25), b * (BOW_R + 25), 0).applyMatrix4(rainbow.matrixWorld);
        return project(v3.x, v3.y, v3.z, 5000);
      });
      sky.bowSeen = p && bA.value > 0.5 ? sky.bowSeen + dt : 0;
    }
    ctx.rainbow = sky.bowSeen > 1.5;
    // shooting stars on clear nights (ctx.star stays true once you've caught one)
    if (night && api.wx.cover < 0.5) {
      sky.starAt -= dt;
      if (!sky.star && sky.starAt <= 0) {
        const fwd = new THREE.Vector3(); cam.getWorldDirection(fwd);        // somewhere ahead of you, give or take 50°
        const a = Math.atan2(fwd.x, fwd.z) + (Math.random() - 0.5) * 1.7, from = new THREE.Vector3(Math.sin(a) * 900, 380 + Math.random() * 220, Math.cos(a) * 900);
        const dir = new THREE.Vector3(Math.random() - 0.5, -0.35, Math.random() - 0.5).normalize();
        sky.star = { from, dir, age: 0 };
        sky.starAt = 18 + Math.random() * 25;
      }
    }
    if (sky.star) {
      const st = sky.star; st.age += dt;
      const head = st.from.clone().addScaledVector(st.dir, st.age * 900), tail = head.clone().addScaledVector(st.dir, -90);
      const p = starGeo.attributes.position;
      p.setXYZ(0, cam.position.x + head.x, head.y, cam.position.z + head.z); p.setXYZ(1, cam.position.x + tail.x, tail.y, cam.position.z + tail.z);
      p.needsUpdate = true;
      shoot.visible = true; shoot.material.opacity = Math.sin(Math.min(1, st.age / 0.9) * Math.PI);
      if (!sky.starSeen && project(cam.position.x + head.x, head.y, cam.position.z + head.z, 5000)) {
        sky.starSeen = true; ctx.star = true;
        if (save.found["R-star"]) { toast("A shooting star", "Make a wish", "+40 Miles"); addMiles(40); }
      }
      if (st.age > 0.9) { sky.star = null; sky.starSeen = false; shoot.visible = false; }
    }
  }

  /* ---------- HUD ---------- */
  function refreshHud() {
    if (!enabled) return;
    document.getElementById("jrRank").textContent = RANKS[save.rank][1].toUpperCase();
    document.getElementById("jrMiles").textContent = ` · ${save.miles.toLocaleString()} Miles`;
    document.getElementById("jrFlowFill").style.width = Math.round(flow * 100) + "%";
    document.getElementById("jrFlowLabel").textContent = `FLOW ×${flowMult()}`;
    hud.classList.toggle("in-flow", flow >= 0.66);
    // one gentle goal at a time, changing every few seconds
    const goals = [];
    const b = api.biomeIndex(state.z);
    const here = ENTRIES.filter((e) => e.land === b && !save.found[e.id]);
    if (here.length) goals.push(`${landName(b)}: ${here[0].hint}`);
    for (const id of save.requests) { const r = reqById[id]; if (r && r.land === b) goals.push(`Postcard: ${reqText(r)} (${btn("O")})`); }
    const d = dailyRoute(); if (!save.daily[d.key]?.done) goals.push(`Today: ${landName(d.land)} in ${WNAME[d.weather]} at ${TNAME[d.time]}`);
    goalCycle = (goalCycle + 1) % (goals.length * 24 || 1);
    document.getElementById("jrGoal").textContent = goals.length ? goals[Math.floor(goalCycle / 24) % goals.length] : "";
  }

  /* ---------- letters ---------- */
  function showLetter(i) {
    const [title, text] = LETTERS[i];
    const req = REQUESTS.find((r) => r.land === i);
    letterBox.innerHTML = `<div class="jr-paper"><small>A letter from Elin Marr · ${i < 10 ? landName(i) : "the last page"}</small>
      <h3>${title}</h3><p>${text}</p><p class="jr-sign">— E.</p>
      ${req && i < 10 ? `<p class="jr-ps">P.S. Could you send me a postcard of ${req.text}? Use photo mode (${btn("O")}), then ${btn("Enter")}.</p>` : ""}
      <button type="button" class="btn btn-primary">Back to the road</button></div>`;
    letterBox.hidden = false;
    api.pauseQuiet(true);
    const close = () => { letterBox.hidden = true; api.pauseQuiet(false); };
    letterBox.querySelector("button").addEventListener("click", close, { once: true });
    letterBox.querySelector("button").focus();
    if (req && !save.requests.includes(req.id) && !save.postcards.some((p) => p.req === req.id)) { save.requests.unshift(req.id); save.requests = save.requests.slice(0, 4); touch(); }
  }

  /* ---------- postcards: photo mode + Enter ---------- */
  function onPhoto(canvas) {
    if (!enabled) return false;
    const b = api.biomeIndex(state.z), kind = api.wx.kind, car = api.getCar(), cam = api.getCamera();
    const fov = (cam.fov * Math.PI) / 180;
    const subjectOf = (r) => {
      if (r.subject === "car") return project(state.x, state.y + 0.6, state.z, 80) && { ...project(state.x, state.y + 0.6, state.z, 80), r: car.userData.length / 2 };
      if (r.subject === "waterfall") return sees("waterfall", 260);
      if (r.subject === "fountain") return sees("fountain", 160);
      if (r.subject === "peak") return sees("peak", 1400);
      if (r.subject === "fox") return seesFox();
      if (r.subject === "aurora") return aurora.visible && auroraMat.uniforms.uAlpha.value > 0.4 ? { x: 0, y: 0.4, d: 1500, r: 600 } : null;
      if (r.subject === "rainbow") return rainbow.visible && bowMat.uniforms.uAlpha.value > 0.4 ? { x: 0, y: 0.3, d: 1600, r: 800 } : null;
      return null;
    };
    let best = null;
    for (const id of save.requests) {
      const r = reqById[id];
      if (!r || r.land !== b) continue;
      if (r.weather && !(kind === r.weather || (r.weather === "rain" && kind === "storm"))) continue;
      if (r.time && api.hour() !== r.time) continue;
      const sub = subjectOf(r);
      if (!sub) continue;
      // stamps: 1 for the shot, +1 if the subject is a good size, +1 for a third-line or the golden light
      const size = sub.r / (sub.d * Math.tan(fov / 2));
      let stars = 1;
      if (size > 0.06 && size < 0.9) stars++;
      if ((Math.abs(Math.abs(sub.x) - 0.33) < 0.15) || api.hour() === "dusk") stars++;
      if (!best || stars > best.stars) best = { r, stars };
    }
    // a small copy for the album
    const W = 480, H = Math.round(W * canvas.height / canvas.width), c = document.createElement("canvas");
    c.width = W; c.height = H; c.getContext("2d").drawImage(canvas, 0, 0, W, H);
    const img = c.toDataURL("image/jpeg", 0.82);
    const card = { id: Date.now(), img, land: b, title: best ? best.r.title : landName(b), stars: best ? best.stars : 0, req: best?.r.id || null, date: new Date().toLocaleDateString() };
    save.postcards.push(card);
    if (save.postcards.length > 36) save.postcards.shift();
    if (best) {
      save.requests = save.requests.filter((id) => id !== best.r.id);
      refillRequests();
      const m = 100 + best.stars * 100;
      toast("Postcard sent", best.r.title, `${"★".repeat(best.stars)}${"☆".repeat(3 - best.stars)} · +${m} Miles`);
      addMiles(m);
    } else {
      toast("Postcard saved", landName(b), "In your album (" + btn("J") + ") · +25 Miles");
      addMiles(25);
    }
    touch(); saveCards(); persist(Infinity);
    return true;
  }

  /* ---------- the Atlas (J) ---------- */
  let tab = "map";
  function open(which) {
    if (!enabled) return;
    if (which) tab = which;
    atlas.hidden = false;
    api.pauseQuiet(true);
    renderAtlas();
  }
  function close() { atlas.hidden = true; api.pauseQuiet(false); }
  const isOpen = () => !atlas.hidden || !letterBox.hidden;
  function renderAtlas() {
    const found = ENTRIES.filter((e) => save.found[e.id]).length;
    const r = save.rank, next = RANKS[r + 1];
    const pct = next ? Math.min(100, ((save.earned - RANKS[r][0]) / (next[0] - RANKS[r][0])) * 100) : 100;
    const tabs = [["map", "Atlas"], ["today", "Today"], ["letters", "Letters"], ["cards", "Postcards"], ["garage", "Garage"]];
    let body = "";
    if (tab === "map") {
      body = `<div class="jr-pages">` + [...Array(N).keys(), -1].map((b) => {
        const es = ENTRIES.filter((e) => e.land === b), got = es.filter((e) => save.found[e.id]).length;
        const name = b >= 0 ? landName(b) : "The road";
        return `<section class="jr-page${got === es.length ? " full" : ""}"><header><b>${name}</b><span>${got}/${es.length}</span></header>
          <i class="jr-bar"><em style="width:${(got / es.length) * 100}%"></em></i>
          <ul>${es.map((e) => save.found[e.id] ? `<li class="ok">✓ ${e.title}</li>` : `<li>◦ ${e.hint}</li>`).join("")}</ul></section>`;
      }).join("") + `</div>`;
    } else if (tab === "today") {
      const d = dailyRoute(), rec = save.daily[d.key] || { dist: 0, done: false };
      body = `<section class="jr-card"><small>Scenic route of the day</small><h3>${landName(d.land)} in ${WNAME[d.weather]} at ${TNAME[d.time]}</h3>
          <p>${rec.done ? "Done today — a gold stamp is in your Atlas. A new route comes tomorrow." : `Drive 2 km there in that sky. ${(rec.dist / 1000).toFixed(1)} / 2.0 km. There's no rush: tomorrow brings another.`}</p>
          <p class="jr-tip">Tip: in Settings you can set the landscape, weather and time of day yourself.</p>
          <i class="jr-bar"><em style="width:${Math.min(100, rec.dist / 20)}%"></em></i><p>Gold stamps so far: <b>${save.stamps}</b></p></section>
        <section class="jr-card"><small>Postcard requests</small><ul class="jr-reqs">${save.requests.map((id) => reqById[id]).filter(Boolean)
          .map((r) => `<li><b>${r.title}</b><span>${reqText(r)}</span></li>`).join("") || "<li>None right now — keep exploring.</li>"}</ul>
          <p class="jr-tip">Take them in photo mode (${btn("O")}), turn the view with the mouse or a finger, then press ${btn("Enter")}. Better framing earns more stamps.</p></section>`;
    } else if (tab === "letters") {
      body = `<div class="jr-letters">` + [...Array(11).keys()].map((i) => save.letters.includes(i)
        ? `<button type="button" class="jr-l" data-letter="${i}"><b>${LETTERS[i][0]}</b><span>${i < 10 ? landName(i) : "The last page"}</span></button>`
        : `<div class="jr-l sealed"><b>Sealed</b><span>${i < 10 ? `Find the ${landName(i)} viewpoint` : "Find every viewpoint"}</span></div>`).join("") + `</div>`;
    } else if (tab === "cards") {
      body = save.postcards.length ? `<div class="jr-album">` + save.postcards.slice().reverse().map((p) =>
        `<figure data-card="${p.id}"><img src="${p.img}" alt="${p.title}"><figcaption><b>${p.title}</b><span>${"★".repeat(p.stars)}${"☆".repeat(Math.max(0, 3 - p.stars))} · ${p.date}</span>
         <button type="button" class="jr-mini" data-dl="${p.id}">Save</button>${navigator.share ? `<button type="button" class="jr-mini" data-share="${p.id}">Share</button>` : ""}</figcaption></figure>`).join("") + `</div>`
        : `<p class="jr-empty">No postcards yet. Press O for photo mode while driving, frame a view, then press Enter.</p>`;
    } else if (tab === "garage") {
      const cars = api.CARS.map((c, i) => {
        const owned = !isCarLocked(c.model), price = CAR_PRICE[c.model] ?? 1500, km = (save.km[c.model] || 0).toFixed(1);
        return `<div class="jr-item${state.carIdx === i ? " on" : ""}"><b>${c.name}</b><span>${km} km driven</span>${owned
          ? `<button type="button" class="btn" data-car="${i}">${state.carIdx === i ? "Driving" : "Drive"}</button>`
          : `<button type="button" class="btn" data-buycar="${c.model}" ${save.miles < price ? "disabled" : ""}>Unlock · ${price.toLocaleString()}</button>`}</div>`;
      }).join("");
      const cols = api.CAR_COLORS.map((h) => {
        const owned = !isColorLocked(h);
        return `<button type="button" class="jr-sw${owned ? "" : " locked"}" style="background:${h || "linear-gradient(135deg,#ddd 50%,#555 50%)"}" data-col="${h || ""}"
          title="${owned ? "Paint" : `Unlock for ${COLOUR_PRICE} Miles`}" ${!owned && save.miles < COLOUR_PRICE ? "disabled" : ""}>${owned ? "" : "🔒"}</button>`;
      }).join("");
      const glows = [[null, "None"], ...GLOWS].map(([h, n]) => {
        const owned = !h || save.glows.includes(h);
        return `<button type="button" class="btn jr-glow${save.glow === h ? " on" : ""}" data-glow="${h || ""}" style="--g:${h || "#666"}" ${!owned && save.miles < GLOW_PRICE ? "disabled" : ""}>${n}${owned ? "" : ` · ${GLOW_PRICE}`}</button>`;
      }).join("");
      body = `<section class="jr-card"><small>Cars</small><div class="jr-items">${cars}</div></section>
        <section class="jr-card"><small>Paint · ${COLOUR_PRICE} Miles each</small><div class="jr-sws">${cols}</div></section>
        <section class="jr-card"><small>Underglow · ${GLOW_PRICE} Miles each</small><div class="jr-glows">${glows}</div></section>`;
    }
    atlas.innerHTML = `<div class="jr-panel">
      <header class="jr-head"><div><small>ROAM JOURNEY · ${RANKS[r][1].toUpperCase()}</small><h2>The Atlas</h2>
        <i class="jr-bar big"><em style="width:${pct}%"></em></i><span class="jr-sub">${next ? `${(next[0] - save.earned).toLocaleString()} Miles to ${next[1]}` : "Highest rank"} · ${found}/${ENTRIES.length} discoveries · ${save.totalKm.toFixed(1)} km</span></div>
        <div class="jr-wallet"><b>${save.miles.toLocaleString()}</b><span>Miles</span></div>
        <button type="button" class="btn btn-primary jr-close">Back to the road</button></header>
      <nav class="jr-tabs">${tabs.map(([k, n]) => `<button type="button" data-tab="${k}" aria-pressed="${tab === k}">${n}</button>`).join("")}</nav>
      <div class="jr-body">${body}</div></div>`;
  }
  atlas.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    if (b.classList.contains("jr-close")) return close();
    if (b.dataset.tab) { tab = b.dataset.tab; return renderAtlas(); }
    if (b.dataset.letter) { close(); return showLetter(Number(b.dataset.letter)); }
    if (b.dataset.car) { api.setCar(Number(b.dataset.car)); return setTimeout(renderAtlas, 50); }
    if (b.dataset.buycar) {
      const price = CAR_PRICE[b.dataset.buycar] ?? 1500;
      if (save.miles >= price) { save.miles -= price; save.cars.push(b.dataset.buycar); touch(); toast("Garage", "New car unlocked", api.CARS.find((c) => c.model === b.dataset.buycar)?.name); api.renderCarButtons(); }
      return renderAtlas();
    }
    if ("col" in b.dataset) {
      const h = b.dataset.col || null;
      if (isColorLocked(h)) { if (save.miles < COLOUR_PRICE) return; save.miles -= COLOUR_PRICE; save.colours.push(h); touch(); }
      api.setColor(h); return renderAtlas();
    }
    if ("glow" in b.dataset) {
      const h = b.dataset.glow || null;
      if (h && !save.glows.includes(h)) { if (save.miles < GLOW_PRICE) return; save.miles -= GLOW_PRICE; save.glows.push(h); }
      save.glow = h; touch(); return renderAtlas();
    }
    const card = save.postcards.find((p) => String(p.id) === (b.dataset.dl || b.dataset.share));
    if (card && b.dataset.dl) { const a = document.createElement("a"); a.href = card.img; a.download = `roam-postcard-${card.id}.jpg`; a.click(); }
    if (card && b.dataset.share) fetch(card.img).then((r) => r.blob()).then((blob) =>
      navigator.share({ files: [new File([blob], "roam-postcard.jpg", { type: "image/jpeg" })], title: card.title, text: `${card.title} — Roam Free Ride` })).catch(() => {});
  });
  addEventListener("keydown", (e) => {
    if (!enabled) return;
    if (!letterBox.hidden && (e.code === "Escape" || e.code === "Enter")) { e.stopImmediatePropagation(); letterBox.querySelector("button").click(); return; }
    if (!atlas.hidden && (e.code === "Escape" || e.code === "KeyJ")) { e.stopImmediatePropagation(); close(); return; }
    if (e.code === "KeyJ" && state.running && !state.paused && !state.photo) { e.stopImmediatePropagation(); open(); }
  }, true);

  /* ---------- locks (Journey only) ---------- */
  function isCarLocked(model) {
    if (!enabled || model.startsWith("own:")) return false;      // cars you added yourself are yours from the start
    return (CAR_PRICE[model] ?? 1500) > 0 && !save.cars.includes(model);
  }
  function isColorLocked(hex) { return enabled && !FREE_COLOURS.has(hex) && !save.colours.includes(hex); }
  const starterIndex = () => Math.max(0, api.CARS.findIndex((c) => !isCarLocked(c.model)));

  function setEnabled(on) {
    enabled = on;
    hud.hidden = !on;
    document.body.classList.toggle("journey", on);
    for (const g of decos) g.visible = on;
    if (!on) { aurora.visible = rainbow.visible = shoot.visible = false; if (glowMesh) glowMesh.visible = false; atlas.hidden = letterBox.hidden = true; }
    if (on) { refillRequests(); refreshHud(); }
  }
  hud.hidden = true;

  return {
    setEnabled, update, decorateChunk, onPhoto, open, isOpen, isCarLocked, isColorLocked, starterIndex,
    _test: { sky, aurora, rainbow, shoot, ctx, save, dailyRoute },   // for testing from the browser console (#debug)
    onCrash() { flow = 0; },
    forgetChunk(group) { for (const c of group.children) c.userData.forget?.(); },
    onRepair() {},
    get enabled() { return enabled; },
  };
}
