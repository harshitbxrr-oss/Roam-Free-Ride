// The menus: a panel down the left with the road still in view on the right. The same screens open when the game has loaded
// and while driving. Every row works with a mouse, a finger, the arrow keys and a game controller.
import { badgeURL } from "./badges.js";

const $ = (id) => document.getElementById(id);
const ICON_PATHS = {
  play: '<path d="M7 4.5v15l12-7.5z"/>',
  car: '<path d="M4 16v-4l2-5.5h12l2 5.500V16zM4 12h16M6 16v2.500M18 16v2.5"/><path d="M7 14h.01M17 14h.01"/>',
  film: '<rect x="3" y="5" width="18" height="14" rx="1.500"/><path d="M7.500 5v14M16.500 5v14M3 9.500h4.500M3 14.500h4.500M16.500 9.500H21M16.500 14.500H21"/>',
  pin: '<path d="M12 21s-7-6.5-7-11.500a7 7 0 0 1 14 0C19 14.5 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
  route: '<circle cx="6" cy="19" r="2"/><circle cx="18" cy="5" r="2"/><path d="M8 19h7a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h7"/>',
  watch: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.500v4l2.5 2M9.5 2.500h5M12 2.500V6"/>',
  camera: '<path d="M3.5 8h4L9 5.500h6L16.5 8h4v11h-17z"/><circle cx="12" cy="13" r="3.5"/>',
  sliders: '<path d="M6 4v6M6 14v6M12 4v10M12 18v2M18 4v3M18 11v9"/><path d="M3.5 12h5M9.5 16h5M15.5 9h5"/>',
  keyboard: '<rect x="3" y="6" width="18" height="12" rx="1.5"/><path d="M7 10h.01M11 10h.01M15 10h.01M7 14h10"/>',
  restart: '<path d="M4.5 12a7.5 7.5 0 1 0 2.400-5.500L4.5 8.700M4.5 4v4.700h4.700"/>',
  road: '<path d="M8 4 4.5 20M16 4l3.5 16M12 5v2.500M12 10.500v3M12 16.500V20"/>',
  back: '<path d="m14.5 6-6 6 6 6"/>',
  book: '<path d="M4 5.500c3-1.200 5.5-1 8 .8 2.5-1.8 5-2 8-.8V19c-3-1.200-5.5-1-8 .8-2.5-1.8-5-2-8-.8zM12 6.300v13.5"/>',
  save: '<path d="M7 3.500h10V21l-5-4-5 4z"/>',
  flag: '<path d="M6 21V4M6 4.500c4-2 7 2 12 0v8.500c-5 2-8-2-12 0"/>',
  people: '<circle cx="9" cy="8.500" r="3.300"/><path d="M2.500 19.500c.6-4 3-6 6.500-6s5.900 2 6.500 6M15.500 5.500a3.300 3.300 0 0 1 0 6M18 14c2 .8 3.200 2.700 3.500 5.500"/>',
  frame: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><circle cx="12" cy="12" r="3"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  mic: '<path d="M12 3.5a2.800 2.800 0 0 1 2.800 2.800v5a2.800 2.800 0 0 1-5.600 0v-5A2.800 2.800 0 0 1 12 3.500z"/><path d="M6.500 11a5.500 5.500 0 0 0 11 0M12 16.500v4M9 20.500h6"/>',
  voices: '<path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500z"/><path d="M15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11"/>',
  water: '<path d="M3 8c2-1.600 4-1.600 6 0s4 1.600 6 0 4-1.600 6 0M3 13c2-1.600 4-1.600 6 0s4 1.600 6 0 4-1.600 6 0M3 18c2-1.600 4-1.600 6 0s4 1.600 6 0 4-1.600 6 0"/>',
  note: '<path d="M9 17.500V5.500l10-2v12"/><circle cx="6.500" cy="17.500" r="2.500"/><circle cx="16.500" cy="15.500" r="2.500"/>',
  add: '<path d="M12 5v14M5 12h14"/>',
  pause: '<path d="M8 5v14M16 5v14"/>',
  next: '<path d="m6 5 10 7-10 7zM18.500 5v14"/>',
  prev: '<path d="m18 5-10 7 10 7zM5.500 5v14"/>',
  door: '<path d="M5 20V9l5-5h9v16zM5 11h14M14.5 14.500h2"/>',
};
export const icon = (n) => `<svg class="m-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICON_PATHS[n] || ""}</svg>`;
const PAINT_NAMES = { "": "Factory paint", "#a3161c": "Signal red", "#1e3f8a": "Deep blue", "#e9e6df": "Pearl", "#15171b": "Midnight", "#2c5a3c": "Forest green", "#c99a2e": "Old gold", "#8d9399": "Steel" };
const onOff = [[false, "Off"], [true, "On"]];

/** What each setting is called, what it can be, and one sentence saying what it does. */
const TABS = [
  ["video", "Video", [
    { key: "quality", label: "Graphics", options: [["verylow", "Very low"], ["low", "Low"], ["medium", "Medium"], ["high", "High"], ["ultra", "Ultra"]], help: "Higher settings draw a sharper picture. Choose a lower one if the drive isn't smooth." },
    { key: "autoRes", label: "Adaptive resolution", options: onOff, help: "Draws a slightly smaller picture for a moment when the device can't keep up." },
    { key: "fpsLimit", label: "Frame limit", options: [[0, "No limit"], [60, "60 FPS"], [30, "30 FPS"]], help: "30 FPS keeps laptops and phones cooler and saves the battery." },
    { key: "motionBlur", label: "Motion blur", options: onOff, help: "The edges of the picture streak at speed." },
    { key: "showFps", label: "Show FPS", options: onOff, help: "Shows how many pictures are drawn each second." },
    { key: "fullscreen", label: "Full screen", options: onOff, help: "Goes full screen by itself at the first tap or click.", show: (a) => a.canFullScreen },
    { key: "reflections", label: "Wet road reflections", options: onOff, help: "Puddles mirror the trees, the sky and the cars. Needs High or Ultra graphics; turn it off for more speed." },
    { key: "grade", label: "Colour grading", options: [["natural", "Natural"], ["cinema", "Cinematic"], ["vivid", "Vivid"], ["warm", "Warm"], ["cool", "Cool"], ["film", "Old film"]], help: "The colours of the picture. Every landscape adds a touch of its own." },
    { key: "effects", label: "Camera effects", options: onOff, help: "Glow, colour, darker corners and sharpening, as a film camera would show it." },
    { key: "air", label: "Light & air", options: onOff, help: "Sunbeams, low mist and soft shade where things meet. Needs Medium graphics or higher, and Camera effects." },
    { key: "fullDetail", label: "Full detail", options: onOff, help: "Every model and texture at its largest: 2.4 GB, for a powerful graphics card. Reloads the game.", show: (a) => a.canFullDetail() },
    { key: "lowMem", label: "Low graphics memory", options: onOff, help: "Smaller textures, for laptops with built-in graphics. Reloads the game.", show: (a) => !a.fullDetail },
  ]],
  ["driving", "Driving", [
    { key: "handling", label: "Handling", options: [["tour", "Tour"], ["sport", "Sport"]], help: "Tour helps you hold your line. Sport lets the back of the car step out under power." },
    { key: "manual", label: "Transmission", options: [[false, "Automatic"], [true, "Manual"]], help: "Manual: X shifts up and Z shifts down." },
    { key: "traffic", label: "Road traffic", options: [["off", "Empty road"], ["light", "Light"], ["normal", "Normal"]], help: "How many other cars share the road with you." },
    { key: "vibration", label: "Controller vibration", options: onOff, help: "A game controller shakes on rough ground, in a slide and in a crash." },
    { key: "mode", label: "Ride", options: [["free", "Free Ride"], ["journey", "Journey"]], help: "Free Ride has no goals. Journey adds the lost atlas: places to find, Miles to earn and cars to unlock." },
  ]],
  ["view", "View", [
    { key: "cam", label: "Camera", options: [["chase", "Chase"], ["far", "Far chase"], ["hood", "Bonnet"], ["bumper", "Bumper"], ["cockpit", "Driver's seat"], ["cinema", "Cinematic"], ["orbit", "Free orbit"], ["drone", "Drone shot"], ["top", "Top view"]], help: "C changes the camera while you drive." },
    { key: "crashCam", label: "Crash camera", options: onOff, help: "After a crash the camera circles the wreck until you repair it or choose another camera." },
    { key: "gloves", label: "Driver's gloves", options: [["black", "Black"], ["tan", "Tan"], ["red", "Red"], ["off", "Off"]], help: "Your hands on the steering wheel, seen from the driver's seat." },
    { key: "time", label: "Lighting", options: [["auto", "Automatic"], ["day", "Daylight"], ["golden", "Golden hour"], ["sunset", "Red sunset"], ["dusk", "Dusk"], ["blue", "Blue hour"], ["late", "Late dusk"], ["night", "Night"]], help: "The time of day. Automatic: day, golden hour, sunset, blue hour and night follow one another by themselves." },
    { key: "weather", label: "Weather", options: [["random", "Changing"], ["auto", "Local climate"], ["clear", "Clear"], ["cloudy", "Cloudy"], ["rain", "Rain"], ["storm", "Storm"], ["snow", "Snow"], ["fog", "Fog"], ["monsoon", "All monsoons (India)"], ["mango", "Mango showers"], ["norwester", "Nor'wester (Kalbaisakhi)"], ["arabian", "Southwest monsoon, Arabian Sea"], ["bengal", "Southwest monsoon, Bay of Bengal"], ["pause", "Break in the monsoon"], ["retreat", "Retreating monsoon"], ["northeast", "Northeast monsoon"]], help: "The monsoons come on the India map. Changing brings all kinds in turn. Local climate keeps to what is usual in each landscape. It never rains or snows in the desert." },
    { key: "instruments", label: "Instruments", options: [["full", "Full"], ["simple", "Speed only"], ["off", "Hidden"]], help: "What is shown over the road while you drive." },
    { key: "units", label: "Speed & distance", options: [["kmh", "km/h"], ["mph", "mph"]], help: "Used for the speed, the distance and the top speeds in the Garage." },
    { key: "minimap", label: "Map", options: onOff, help: "The round map of the road ahead." },
    { key: "mirror", label: "Rear-view mirror", options: onOff, help: "Shown at the top in the inside views." },
    { key: "cabin", label: "Cabin light", options: [["auto", "Automatic"], ["on", "On"], ["off", "Off"]], help: "Automatic: on in the dark while you sit inside or a door is open." },
  ]],
  ["audio", "Audio", [
    { key: "sound", label: "Sound", options: onOff, help: "The game's own sound on or off. M does the same while you drive." },
    { key: "carVol", label: "Engine & road", slider: true, help: "Engine, tyres, wind and rain." },
    { key: "musicVol", label: "Music", slider: true, help: "Slow chords, made live. N turns them off while you drive." },
    { key: "track", label: "Track", options: [["evening", "Evening"], ["open", "Open sky"], ["night", "Night road"]], help: "The mood of the music. It changes with the next chord." },
  ]],
  ["music", "Music", [
    { key: "musicVol", label: "Volume", slider: true, help: "How loud your songs are. The engine has its own volume under Audio." },
    { key: "songMix", label: "Shuffle", options: onOff, help: "Plays your songs in any order." },
    { key: "songRepeat", label: "Repeat", options: [["all", "All songs"], ["one", "This song"]], help: "What plays when a song ends." },
  ]],
  ["touch", "Touch", [
    { key: "touchSteer", label: "Steering", options: [["wheel", "Wheel"], ["buttons", "Buttons"], ["slider", "Slider"], ["tilt", "Tilt"]], help: "Turn a wheel, hold two arrows, slide your thumb, or tilt the phone itself." },
    { key: "touchTravel", label: "Steering travel", options: [["short", "Short"], ["normal", "Normal"], ["long", "Long"]], help: "How far you turn or slide for full lock. Short is quicker, long is finer.", show: (a) => a.settings.touchSteer !== "buttons" && a.settings.touchSteer !== "tilt" },
    { key: "tiltSens", label: "Tilt sensitivity", slider: true, min: 10, help: "How strongly the car answers when you tilt the phone. Lower is calmer, higher is quicker.", show: (a) => a.settings.touchSteer === "tilt" },
    { key: "wheelSide", label: "Pedal side", options: [["right", "Right"], ["left", "Left"]], help: "Which side the pedals are on. The steering takes the other side." },
    { key: "touchSize", label: "Control size", options: [["small", "Small"], ["normal", "Normal"], ["large", "Large"]], help: "The size of the pedals and the steering wheel on phones and tablets." },
    { key: "touchSee", label: "Visibility", slider: true, min: 30, help: "How clearly the on-screen controls show over the road." },
  ]],
];

const KEYS = {
  keys: [["W ↑", "Accelerate"], ["S ↓", "Brake, then reverse"], ["A D", "Steer"], ["Space", "Handbrake"], ["C", "Next camera"], ["1–9", "Choose a camera"], ["Drag", "Look around"],
    ["Q E B", "Look left, right, back"], ["O", "Photo mode"], ["T", "Automatic or manual gears"], ["X Z", "Shift up, shift down"], ["L", "Headlights: low, high, off"], [", .", "Indicate left, right"], ["/", "Hazard lights"],
    ["U I V", "Doors, bonnet, boot (when stopped)"], ["Y", "Wipers"], ["G", "Horn"], ["R", "Back on the road"], ["K", "Repair the car"], ["J", "Open the Atlas (Journey)"], ["M", "Game sound on or off"], ["8 9", "Private drive: microphone, friends' voices"], ["N", "Music on or off"], ["[ ]", "Your songs: the one before, the next one"],
    ["H", "Hide everything but the road"], ["P", "Camera effects"], ["F", "Turn an added car round"], ["Esc", "Pause"]],
  pad: [["RT", "Accelerate"], ["LT", "Brake, then reverse"], ["Left stick", "Steer"], ["Right stick", "Look around"], ["A ×", "Handbrake"], ["Y △", "Next camera"], ["X □", "Headlights: low, high, off"], ["B ○", "Back on the road"],
    ["LB RB", "Indicate left, right"], ["D-pad ↑ ↓", "Shift up, shift down"], ["D-pad ←", "Repair the car"], ["D-pad →", "Open the Atlas (Journey)"], ["Right stick press", "Horn"], ["Back", "Hide everything but the road"], ["Start", "Pause"]],
  touch: [["GAS", "Accelerate (hold)"], ["BRAKE", "Brake, then reverse (hold)"], ["Steering", "A wheel, two arrows, a slider or tilting: choose in Settings, Touch"], ["HAND BRAKE", "Slide into corners"], ["☰", "Pause"], ["CAM", "Next camera"],
    ["LIGHT", "Headlights: low, high, off"], ["ROAD", "Back on the road"], ["FIX", "Repair the car (shows when needed)"], ["DOOR", "Open or shut the doors"], ["PHOTO", "Photo mode"], ["Drag", "Drag on the picture to look around"]],
};

const LENGTHS = [[3000, "3 km"], [5000, "5 km"], [10000, "10 km"]];

export function createMenu(api) {
  const box = $("menu"), body = $("menuBody"), title = $("menuTitle"), tabsEl = $("menuTabs"), help = $("menuHelp"), hints = $("menuKeys"), panel = box.querySelector(".m-panel");
  const { state, settings, CARS, COLORS } = api;
  let joinCode = api.events.cleanCode(new URLSearchParams(location.search).get("join"));
  let stack = [], tab = "video", settle = 0, trialLen = 5000, defs = [];
  const now = () => stack[stack.length - 1];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  /* ---------- rows ---------- */
  const LESS = () => (now() === "settings" ? "−" : "‹"), MORE = () => (now() === "settings" ? "+" : "›");
  const backRow = () => goRow({ act: "back", icon: "back", label: "Back" });
  const goRow = (r) => `<button type="button" class="m-row${r.primary ? " m-primary" : ""}${r.locked ? " locked" : ""}" data-nav data-act="${r.act}"${r.arg != null ? ` data-arg="${esc(r.arg)}"` : ""}${r.help ? ` data-help="${esc(r.help)}"` : ""}>${r.icon ? icon(r.icon) : r.num ? `<span class="m-num">${r.num}</span>` : ""}<span class="m-label">${esc(r.label)}</span>${r.value ? `<span class="m-value">${esc(r.value)}</span>` : ""}${r.more ? '<span class="m-more" aria-hidden="true">›</span>' : ""}</button>`;
  const read = (d) => (d.get ? d.get() : api.get(d.key)), write = (d, v) => (d.set ? d.set(v) : api.set(d.key, v));
  function settingRow(d, i) {
    const v = read(d), id = `set-${d.key}`;
    if (d.slider) {
      const pct = Math.round(v * 100);
      return `<div class="m-row m-slide" data-def="${i}" data-help="${esc(d.help)}"><label class="m-label" for="${id}">${d.label}</label><input id="${id}" type="range" data-nav min="${d.min || 0}" max="100" value="${pct}" style="--v:${((pct - (d.min || 0)) / (100 - (d.min || 0))) * 100}%"><output class="m-value">${pct}%</output></div>`;
    }
    if (d.options === onOff) return `<button type="button" class="m-row" role="switch" aria-checked="${!!v}" data-nav data-def="${i}" data-help="${esc(d.help)}"><span class="m-label">${d.label}</span><span class="m-switch" aria-hidden="true"></span></button>`;
    const at = Math.max(0, d.options.findIndex((o) => o[0] === v));
    return `<div class="m-row m-step" tabindex="0" role="spinbutton" aria-label="${d.label}" aria-valuenow="${at}" aria-valuemin="0" aria-valuemax="${d.options.length - 1}" aria-valuetext="${d.options[at][1]}" data-nav data-def="${i}" data-help="${esc(d.help)}"><span class="m-label">${d.label}</span><button type="button" tabindex="-1" class="m-pm" data-dir="-1" aria-label="${d.label}: previous">${LESS()}</button><span class="m-value">${d.options[at][1]}</span><button type="button" tabindex="-1" class="m-pm" data-dir="1" aria-label="${d.label}: next">${MORE()}</button></div>`;
  }
  function change(d, dir) {
    if (d.slider) return;
    const v = read(d), n = d.options.length, at = d.options.findIndex((o) => o[0] === v);
    write(d, d.options[(((at + dir) % n) + n) % n][0]);
    refresh();
  }

  /* ---------- screens ---------- */
  const SCREENS = {
    /** Opened with the Settings button during the drive: what would you like to do? */
    start: () => ({
      title: "Menu", keys: [["↑ ↓", "Move"], ["Enter", "Select"], ["Esc", "Drive"]],
      html: [
        { act: "ride", arg: "free", icon: "play", label: "Free ride", primary: true, help: "Every car and colour, no goals. Just you, the road and the sky." },
        { act: "ride", arg: "journey", icon: "book", label: "Journey", help: "Find viewpoints and rare skies, answer postcards, earn Miles and unlock cars." },
        { act: "go", arg: "garage", icon: "car", label: "Change car" },
        { act: "go", arg: "friends", icon: "people", label: "Private drive", help: "Share a link and drive the same road together." },
        api.lastDrive() && { act: "lastDrive", icon: "pin", label: "Saved drive", value: api.lastDrive().text, help: "Goes on from where you last stopped." },
        { act: "go", arg: "views", icon: "water", label: "Lake view", help: "Straight to a lake with its wooden platform." },
        { act: "go", arg: "route", icon: "route", label: "Route map" },
        { act: "go", arg: "race", icon: "flag", label: "Road race" },
        { act: "go", arg: "trial", icon: "watch", label: "Time trial" },
        { act: "music", icon: "note", label: "Music", value: api.songs.on ? api.songs.name : "", help: "Play your own songs while you drive." },
        { act: "photo", icon: "camera", label: "Photo mode" },
        { act: "go", arg: "settings", icon: "sliders", label: "Settings" },
        { act: "go", arg: "controls", icon: "keyboard", label: "Controls" },
        settings.mode === "journey" && { act: "atlas", icon: "book", label: "The Atlas" },
        api.savedPlace() && { act: "gotoSaved", icon: "save", label: "Saved place", value: api.savedPlace().text },
        api.events.race.on() && { act: "endRace", icon: "flag", label: "Leave the race" },
        api.trialOn() && { act: "stopTrial", icon: "watch", label: "Stop the time trial" },
        { act: "restart", icon: "restart", label: "Restart" },
      ].filter(Boolean).map(goRow).join(""),
      first: `[data-act="ride"][data-arg="${settings.mode === "journey" ? "journey" : "free"}"]`,
    }),
    main: () => ({
      title: "Pause", keys: [["↑ ↓", "Move"], ["Enter", "Select"], ["Esc", "Resume"]],
      html: [
        { act: "resume", icon: "play", label: "Resume", primary: true },
        { act: "go", arg: "garage", icon: "car", label: "Change car" },
        settings.mode === "journey" && { act: "atlas", icon: "book", label: "The Atlas" },
        { act: "go", arg: "friends", icon: "people", label: "Private drive", value: api.events.party.net.status === "on" ? `${api.events.friends.size + 1} on the road` : "" },
        api.savedPlace() && { act: "gotoSaved", icon: "pin", label: "Saved drive", value: api.savedPlace().text },
        { act: "go", arg: "views", icon: "water", label: "Lake view", help: "Straight to a lake with its wooden platform." },
        { act: "go", arg: "route", icon: "route", label: "Route map" },
        { act: "go", arg: "race", icon: "flag", label: "Road race" },
        { act: "go", arg: "trial", icon: "watch", label: "Time trial" },
        { act: "music", icon: "note", label: "Music", value: api.songs.on ? api.songs.name : "", help: "Play your own songs while you drive." },
        { act: "photo", icon: "camera", label: "Photo mode" },
        { act: "go", arg: "settings", icon: "sliders", label: "Settings" },
        { act: "go", arg: "controls", icon: "keyboard", label: "Controls" },
        api.events.race.on() && { act: "endRace", icon: "flag", label: "Leave the race" },
        api.trialOn() && { act: "stopTrial", icon: "watch", label: "Stop the time trial" },
        { act: "onRoad", icon: "road", label: "Back on the road" },
        { act: "restart", icon: "restart", label: "Restart" },
      ].filter(Boolean).map(goRow).join(""),
    }),
    garage() {
      return {
        title: "Garage", slant: true, keys: [["↑ ↓", "Car"], ["← →", "Paint"], ["Q E", "Finish"], ["Drag", "Turn"], ["Scroll", "Closer"], ["Esc", "Done"]],
        html: `<div class="g-card">${card()}</div>
          <div class="g-list">${CARS.map((k, i) => {
            const locked = api.isCarLocked(k.model), on = i === api.chosen();
            return `<button type="button" class="m-row g-row${on ? " on" : ""}${locked ? " locked" : ""}" data-nav data-act="car" data-arg="${i}" aria-pressed="${on}">${k.user ? icon("car") : `<img class="g-badge" src="${badgeURL(k.name)}" alt="">`}<span class="m-label">${esc(k.name)}</span><span class="m-value">${locked ? "Unlock in the Atlas" : on ? "✓" : ""}</span></button>`;
          }).join("")}</div><div class="g-foot">${goRow({ act: "go", arg: "customise", icon: "sliders", label: "Customise", more: true })}</div>`,
        first: `.g-row[data-arg="${api.chosen()}"]`,
      };
    },
    customise() {
      const c = CARS[api.chosen()] || CARS[0], on = (k) => api.partOpen(k);
      defs = [
        { label: "Paint", options: COLORS.filter((h) => !api.isColorLocked(h)).map((h) => [h || "", PAINT_NAMES[h || ""] || h]), get: () => state.color || "", set: (v) => api.setColor(v || null), help: "Factory paint is the car exactly as its maker left it." },
        { label: "Finish", options: api.FINISHES, get: () => state.finish, set: api.setFinish, help: "How the paint catches the light." },
        ...[["door", "Doors"], ["bonnet", "Bonnet"], ["boot", "Boot"]].filter(([k]) => on(k) != null).map(([k, n]) => ({ label: n, options: [[false, "Shut"], [true, "Open"]], get: () => on(k), set: () => api.part(k), help: "Look inside while the car stands here." })),
      ];
      return {
        title: "Customise", slant: true, keys: [["↑ ↓", "Move"], ["← →", "Change"], ["Drag", "Turn"], ["Scroll", "Closer"], ["Esc", "Back"]],
        html: `<h3 class="g-name m-sub">${c.user ? "" : `<img src="${badgeURL(c.name)}" alt="">`}${esc(c.name)}</h3>` + defs.map(settingRow).join(""),
      };
    },
    route() {
      const R = api.route(), M = api.maps(), one = /^\d+$/.test(settings.route), W = 600, H = 120, pts = R.heights, lo = Math.min(...pts), hi = Math.max(...pts), Y = (y) => H - 40 - ((y - lo) / (hi - lo)) * (H - 58);
      const line = pts.map((y, i) => `${((i / (pts.length - 1)) * W).toFixed(1)},${Y(y).toFixed(1)}`).join(" ");
      const here = Math.min(1, R.at), hx = here * W, hy = Y(pts[Math.round(here * (pts.length - 1))]), saved = api.savedPlace();
      return {
        title: "The route", slant: true, keys: [["↑ ↓", "Move"], ["Enter", "Start there"], ["Esc", "Back"]],
        html: `<p class="g-kind">Ten landscapes / ${R.length}</p>
          <svg class="r-graph" viewBox="0 0 ${W} ${H}" role="img" aria-label="How the road rises and falls along the route"><defs><linearGradient id="rFill" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f6a62a" stop-opacity=".72"/><stop offset="1" stop-color="#b8701a" stop-opacity=".5"/></linearGradient></defs><path class="r-line" d="M0 ${H - 80}H${W}M0 ${H - 56}H${W}"/><polygon points="0,${H - 22} ${line} ${W},${H - 22}"/><polyline points="${line}"/>${R.tunnels.map((f) => `<path class="r-tunnel" d="M${((f - 0.0052) * W).toFixed(1)} ${H - 27}h6.2"/>`).join("")}${R.places.map((p) => `<circle class="r-dot" cx="${(p.f * W).toFixed(1)}" cy="${Y(pts[Math.round(p.f * (pts.length - 1))]).toFixed(1)}" r="3.4"/>`).join("")}${[0, 1, 2, 3, 4, 5].map((k) => `<text x="${(k / 5) * W}" y="${H - 4}" text-anchor="${k === 0 ? "start" : k === 5 ? "end" : "middle"}">${R.mark(k / 5)}</text>`).join("")}${api.running() && !one ? `<circle class="r-you" cx="${hx.toFixed(1)}" cy="${hy.toFixed(1)}" r="7"/>` : ""}</svg>` +
          [saved && { act: "gotoSaved", icon: "pin", label: "Saved drive", value: saved.text, help: saved.place }, { act: "go", arg: "scenic", icon: "frame", label: "Scenic starts", more: true, help: "Ten places worth stopping for." }, { act: "go", arg: "india", icon: "route", label: "Journey through India", more: true, value: M.on === "india" ? "Here" : "", help: "Hill roads, water crossings and twelve places from Ladakh to the southern coast." }, { act: "land", arg: M.valley, icon: "route", label: "Valley of Flowers", value: M.on === "valley" ? "Here" : "", help: "A straight road between a mountain and a river valley full of flowers." }, api.running() && { act: "savePlace", icon: "save", label: "Save this place", help: "Keeps one place to come back to, with the distance you have driven." }].filter(Boolean).map(goRow).join("") +
          `<button type="button" class="m-row" role="switch" aria-checked="${one}" data-nav data-act="oneLand" data-help="On: the landscape you choose goes on for ever. Off: the road runs through all ten in turn."><span class="m-label">Stay in one landscape</span><span class="m-switch" aria-hidden="true"></span></button>` +
          R.places.map((p, i) => goRow({ act: "land", arg: i, num: String(i + 1).padStart(2, "0"), label: p.name, value: one ? (settings.route === String(i) ? "Here" : "") : p.text, help: "Starts a new drive there." })).join(""),
        help: "Choose a landscape to start a new drive there.",
      };
    },
    india() {
      const M = api.maps();
      return { title: "Journey through India", slant: true, keys: [["↑ ↓", "Move"], ["Enter", "Start there"], ["Esc", "Back"]],
        html: `<p class="g-kind">Twelve places / ${M.length}</p>` + M.india.map((p, k) => goRow({ act: "land", arg: p.i, num: String(k + 1).padStart(2, "0"), label: p.name, value: M.here === p.i ? "Here" : "", help: p.tag.toLowerCase().replace(/(^|\s)\S/g, (c) => c.toUpperCase()) })).join(""), help: "Choose where to begin. The road runs on into the next place." };
    },
    views() {
      return { title: "Lake view", slant: true, keys: [["↑ ↓", "Move"], ["Enter", "Go there"], ["Esc", "Back"]],
        html: api.views().map((p, i) => goRow({ act: "viewStart", arg: i, num: String(i + 1).padStart(2, "0"), label: p.name, value: p.land })).join(""), help: "Your car stands before the wooden platform: drive out over the lake, park and look, and come back." };
    },
    scenic() {
      return { title: "Scenic starts", slant: true, keys: [["↑ ↓", "Move"], ["Enter", "Start there"], ["Esc", "Back"]],
        html: `<p class="g-kind">Ten landscapes / ${api.route().length}</p>` + api.scenic().map((p, i) => goRow({ act: "scenicStart", arg: i, num: String(i + 1).padStart(2, "0"), label: p.name, value: p.text, help: p.land })).join(""), help: "Choose a place to start a new drive there." };
    },
    events() {
      const on = api.events.party.net.status === "on";
      return {
        title: "Race & friends", slant: true, keys: [["↑ ↓", "Move"], ["Enter", "Select"], ["Esc", "Back"]],
        html: [
          { act: "go", arg: "trial", icon: "watch", label: "Time trial", more: true, help: "You against your own best time, on an empty road." },
          { act: "go", arg: "race", icon: "flag", label: "Road race", more: true, help: "A standing start against up to nine rivals, first over the line." },
          { act: "go", arg: "friends", icon: "people", label: "Private drive", value: on ? api.events.party.net.code : "", more: !on, help: "Drive and race with up to three friends online, each on their own device." },
        ].map(goRow).join(""),
      };
    },
    race() {
      const best = api.events.raceBest(settings.raceLen, settings.raceLevel), lands = api.events.everyPlace();
      defs = [
        { key: "raceLen", label: "Distance", options: LENGTHS, help: "Five kilometres takes about two minutes." },
        { key: "raceLand", label: "Start in", options: lands, help: "The landscape where the grid is. The road runs on into the next ones." },
        { key: "raceRivals", label: "Rivals", options: [[1, "1"], [3, "3"], [5, "5"], [7, "7"], [9, "9"]], help: "They start ahead of you. Fewer rivals suit older phones and laptops." },
        { key: "raceLevel", label: "Difficulty", options: [["easy", "Relaxed"], ["normal", "Quick"], ["hard", "Flat out"]], help: "How hard they push in the corners and on the straights." },
      ];
      return {
        title: "Road race", slant: true, keys: [["↑ ↓", "Move"], ["← →", "Change"], ["Enter", "Select"], ["Esc", "Back"]],
        html: `<p class="g-kind">${esc(lands[settings.raceLand]?.[1] || "")} / ${LENGTHS.find((l) => l[0] === settings.raceLen)?.[1] || ""}</p><h3 class="m-sub">${["", "", "Two", "", "Four", "", "Six", "", "Eight"][settings.raceRivals + 1] || settings.raceRivals + 1} cars to the line</h3>
          <p class="m-text">You start at the back. The oncoming lanes are empty, so use the whole road. Brake early for wet bends.</p>
          <table class="e-grid"><thead><tr><th scope="col">Pos</th><th scope="col">Driver</th><th scope="col">Car</th></tr></thead><tbody>${[...api.events.race.lineup(settings.raceRivals), { you: true, name: "You", car: CARS[api.chosen()]?.name, color: state.color }].map((r, i) => `<tr${r.you ? ' class="you"' : ""}><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.color ? `<i style="background:${r.color}"></i>` : ""}${esc(r.car || "")}</td></tr>`).join("")}</tbody></table>` +
          goRow({ act: "race", icon: "flag", label: "Start race", help: "Rain and snow slow the rivals too." }) + defs.map(settingRow).join("") +
          `<div class="m-row m-flat"><span class="m-label">Best result</span><span class="m-value">${best ? `${best.place} of ${best.of} · ${api.events.trialTime(best.time)} · ${esc(best.car)}` : "None yet"}</span></div>` + backRow(),
        first: '[data-act="race"]',
      };
    },
    results() {
      const r = api.events.race.now(), list = r ? api.events.race.order() : [], you = list.find((o) => o.you);
      return {
        title: "Results", slant: true, keys: [["↑ ↓", "Move"], ["Enter", "Select"], ["Esc", "Drive on"]],
        html: `<ol class="e-list">${list.map((o, i) => `<li${o.you ? ' class="you"' : ""}><b>${i + 1}</b><span class="m-label">${esc(o.name)}</span><span class="e-car">${esc(o.car || "")}</span><span class="m-value">${o.time !== undefined ? api.events.trialTime(o.time) : "+" + Math.max(1, Math.round(you.at - o.at)) + " m"}</span></li>`).join("")}</ol>` +
          (r?.friends ? (api.events.party.net.role === "host" ? goRow({ act: "together", icon: "flag", label: "Race again" }) : "") : goRow({ act: "race", icon: "flag", label: "Race again" })) +
          goRow({ act: "endRace", icon: "road", label: "Drive on" }) + goRow({ act: "go", arg: "garage", icon: "car", label: "Change car", value: CARS[api.chosen()]?.name }),
        first: ".m-row[data-act]",
      };
    },
    friends() {
      const E = api.events, n = E.party.net, name = `<div class="m-row m-field"><label class="m-label" for="pName">Your name</label><input id="pName" data-nav type="text" maxlength="14" autocomplete="nickname" spellcheck="false" placeholder="Driver" value="${esc(settings.driver)}" data-help="Shown above your car."></div>`;
      if (n.status === "wait") return { title: "Private drive", slant: true, keys: [["Esc", "Back"]], html: `<p class="m-text" role="status">${n.role === "host" ? "Opening your private drive…" : `Joining ${esc(n.code)}…`}</p>` + goRow({ act: "leaveParty", icon: "close", label: "Cancel" }) };
      if (n.status === "on") {
        const host = n.role === "host", km = (f) => (f.seen.length ? Math.abs(state.z - f.z) : null);
        const places = E.everyPlace();
        defs = [{ key: "partyLand", label: "Map", options: places, help: "Any map in the game, for a free ride or a race. Everyone goes there with you." }, { key: "raceLen", label: "Race distance", options: LENGTHS, help: "The race starts on the map chosen above." }];
        return {
          title: "Private drive", slant: true, keys: [["↑ ↓", "Move"], ["Enter", "Select"], ["Esc", "Back"]],
          html: `<p class="p-code"><small>Code</small><b>${esc(n.code)}</b><button type="button" class="p-copy" data-act="invite">${navigator.share && matchMedia("(pointer: coarse)").matches ? "Share link" : "Copy link"}</button></p>` +
            `<ol class="e-list"><li class="you"><span class="m-label">${esc(E.myName())}</span><span class="e-car">${esc(CARS[api.chosen()]?.name || "")}</span><span class="m-value">${host ? "Host" : "You"}</span></li>${[...E.friends.values()].map((f) => `<li><span class="m-label">${esc(f.name)}</span><span class="e-car">${esc(f.carName || "")}</span><span class="m-value">${f.ready ? (f.id === 0 ? "Host" : "") : "Loading"}</span></li>`).join("")}</ol>` +
            (E.friends.size ? "" : `<p class="m-text">${host ? "Send the link or the code to up to three friends. They appear on your road as they join." : "Waiting for the others…"}</p>`) +
            goRow({ act: "mic", icon: "mic", label: "Microphone", value: E.voice.asking ? "Asking…" : E.voice.mic ? "On" : "Off", help: E.voice.why || "Talk while you drive. Key 8 does the same on the road." }) + goRow({ act: "voices", icon: "voices", label: "Friends' voices", value: E.voice.speaker ? "On" : "Off", help: "Key 9 does the same on the road." }) +
            (host ? settingRow(defs[0]) + goRow({ act: "partyGo", icon: "road", label: "Free ride on this map", value: places[settings.partyLand]?.[1], help: "Everyone drives there with you." }) + goRow({ act: "talkies", icon: "film", label: "Movie Talkies", value: "Goa", help: "An open-air cinema: everyone parks before the big screen and sees your film together. Add the film there." }) : `<p class="m-text">The host chooses the map.</p>` + (settings.route === "india" ? goRow({ act: "talkies", icon: "film", label: "Movie Talkies", value: "Goa", help: "Drive to the open-air cinema on this map." }) : "")) +
            (host && E.friends.size ? settingRow(defs[1]) + goRow({ act: "together", icon: "flag", label: "Start a race together", help: "Everyone is moved to the grid at the same moment." }) : "") +
            [...E.friends.values()].map((f) => goRow({ act: "gotoFriend", arg: f.id, icon: "pin", label: `Drive to ${f.name}`, value: km(f) == null ? "" : E.distText(km(f)) })).join("") + name +
            goRow({ act: "leaveParty", icon: "close", label: host ? "End the private drive" : "Leave the private drive", help: host ? "Your friends go on alone." : "" }),
        };
      }
      return {
        title: "Private drive", slant: true, keys: [["↑ ↓", "Move"], ["Enter", "Select"], ["Esc", "Back"]],
        html: `<p class="m-text">Up to four of you on one road, with one sky and no other traffic, and you can talk as you drive. Your devices connect to each other directly, so only share a code with people you know: they could see your internet address.</p>` +
          (n.why ? `<p class="m-text p-why" role="alert">${esc(n.why)}</p>` : "") + name + goRow({ act: "host", icon: "people", label: "Host a private drive", help: "You get a code to send to your friends." }) +
          `<form class="m-row m-field" id="pJoin"><label class="m-label" for="pCode">Friend's code</label><input id="pCode" data-nav type="text" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="ABC234" value="${esc(joinCode)}"><button type="submit" class="p-copy">Join</button></form>` + backRow(),
        first: joinCode ? "#pCode" : '[data-act="host"]',
      };
    },
    trial() {
      const best = api.trialBest(trialLen);
      defs = [{ key: "trialRival", label: "Rival", options: [["off", "None"], ["easy", "Relaxed"], ["normal", "Quick"], ["hard", "Flat out"]], help: "One other car starts beside you and drives its own race to the line." }];
      return {
        title: "Time trial", slant: true, keys: [["↑ ↓", "Move"], ["← →", "Change"], ["Enter", "Select"], ["Esc", "Back"]],
        html: `<h3 class="m-sub">${settings.trialRival === "off" ? "You against the clock" : "You, a rival and the clock"}</h3><p class="m-text">A standing start on ${settings.trialRival === "off" ? "an empty road" : "a road for two"}. The clock shows how far ahead or behind your own best time you are.</p>
          <div class="m-row m-flat"><span class="m-label">Personal best</span><span class="m-value">${best ? `${best.text} · ${esc(best.car)}` : "None yet"}</span></div>` +
          goRow({ act: "trial", icon: "play", label: "Start time trial", help: "Rain and snow make the road slower." }) +
          `<div class="m-row m-step" tabindex="0" role="spinbutton" aria-label="Distance" aria-valuetext="${trialLen / 1000} km" data-nav data-trial><span class="m-label">Distance</span><button type="button" tabindex="-1" class="m-pm" data-dir="-1" aria-label="Shorter">‹</button><span class="m-value">${trialLen / 1000} km</span><button type="button" tabindex="-1" class="m-pm" data-dir="1" aria-label="Longer">›</button></div>` + defs.map(settingRow).join("") + backRow(),
        first: '[data-act="trial"]',
      };
    },
    settings() {
      const t = TABS.find((x) => x[0] === tab) || TABS[0];
      defs = t[2].filter((d) => !d.show || d.show(api));
      if (t[0] === "music") return { title: "Settings", tabs: true, keys: [["Q E", "Category"], ["Enter", "Play"], ["Del", "Take out"], ["Esc", "Back"]], html: tunes() + defs.map(settingRow).join(""), help: "Your songs stay on this device. In a private drive only you hear them." };
      return { title: "Settings", tabs: true, keys: [["Q E", "Category"], ["←", "Less"], ["→", "More"], ["Esc", "Back"]], html: defs.map(settingRow).join("") };
    },
    controls() {
      const m = document.documentElement.classList.contains("input-touch") ? "touch" : document.documentElement.classList.contains("input-pad") ? "pad" : "keys";
      return {
        title: "Controls", keys: [["↑ ↓", "Scroll"], ["Esc", "Back"]],
        html: `<div class="c-list" tabindex="0" data-nav>${KEYS[m].map(([k, what]) => `<p><span>${what}</span><span class="c-keys">${(m === "keys" ? k.split(" ") : [k]).map((x) => `<kbd>${esc(x)}</kbd>`).join("")}</span></p>`).join("")}
          <p class="c-note">${m === "keys" ? "A game controller works too: connect it and press any button, and this list changes to its buttons." : m === "pad" ? "Press any key to see the keyboard controls instead." : "Pedal side and control size are under Settings, Touch."}</p></div>`,
      };
    },
  };

  /** The Music tab: your own songs from this device. */
  function tunes() {
    const S = api.songs, L = S.list;
    return goRow({ act: "songAdd", icon: "add", label: "Add songs", primary: !L.length, help: "Choose music files from this device. You can choose many at once." }) +
      (S.note ? `<p class="m-text p-why" role="alert">${esc(S.note)}</p>` : "") +
      (L.length ? `<div class="m-row m-flat t-now"><span class="m-label" title="${esc(S.name)}">${esc(S.name || "Choose a song")}</span><button type="button" class="m-pm" data-act="songPrev" aria-label="The song before">${icon("prev")}</button><button type="button" class="m-pm" data-act="songToggle" aria-label="${S.on ? "Pause" : "Play"}">${icon(S.on ? "pause" : "play")}</button><button type="button" class="m-pm" data-act="songNext" aria-label="The next song">${icon("next")}</button></div>` : '<p class="m-text">Play your own music while you drive: free ride, race, time trial, Journey or a private drive.</p>') +
      L.map((s) => `<div class="m-row t-song${s.id === S.at ? " on" : ""}" role="button" tabindex="0" data-nav data-act="song" data-arg="${s.id}" data-help="${s.bad ? "This file can't be played in this browser." : "Enter plays or pauses it. Delete takes it out of the list; your file stays where it is."}">${icon(s.id === S.at && S.on ? "pause" : "play")}<span class="m-label">${esc(s.name)}</span><span class="m-value">${s.bad ? "Can't be played" : s.id === S.at && S.on ? "Playing" : ""}</span><button type="button" tabindex="-1" class="m-pm" data-act="songOut" data-arg="${s.id}" aria-label="Take ${esc(s.name)} out of the list">${icon("close")}</button></div>`).join("");
  }
  /** The chosen car's own part of the Garage. */
  function card() {
    const c = CARS[api.chosen()] || CARS[0], own = !!c.user, facts = api.carFacts(c), cur = state.color || "";
    return `<p class="g-kind">${own ? "Your own model" : "Roam Free Ride"} / ${String(api.chosen() + 1).padStart(2, "0")} of ${CARS.length}</p>
          <h3 class="g-name">${own ? "" : `<img src="${badgeURL(c.name)}" alt="">`}${esc(c.name)}</h3><p class="g-note">${esc(c.note)}</p>
          <p class="g-mini">${facts.top} · ${facts.power === "Not published" ? "power not published" : facts.power}${facts.weight === "Not published" ? "" : " · " + facts.weight}</p>
          <dl class="g-facts"><div><dt>Top speed</dt><dd>${facts.top}</dd></div><div><dt>${facts.sprintName}</dt><dd>${facts.sprint}</dd></div><div><dt>Power</dt><dd>${facts.power}</dd></div><div><dt>Weight</dt><dd>${facts.weight}</dd></div><div><dt>Grip in corners</dt><dd>${(facts.grip * 10).toFixed(1)} / 10</dd></div></dl>
          <p class="g-paint">${PAINT_NAMES[cur] || "Paint"}</p><div class="g-colors" role="radiogroup" aria-label="Paint">${COLORS.map((h) => `<button type="button" role="radio" tabindex="-1" class="swatch${h ? "" : " swatch-own"}${api.isColorLocked(h) ? " locked" : ""}" data-c="${h || ""}" style="${h ? `--c:${h}` : ""}" aria-label="${PAINT_NAMES[h || ""] || h}" aria-checked="${(h || "") === cur}"></button>`).join("")}</div>`;
  }
  /** Another car was chosen: only its card and the mark in the list change, so this takes no time. */
  function picked() {
    const box = body.querySelector(".g-card"); if (now() !== "garage" || !box || body.querySelectorAll(".g-row").length !== CARS.length) return refresh();
    box.innerHTML = card(); const at = String(api.chosen());
    for (const r of body.querySelectorAll(".g-row")) { const on = r.dataset.arg === at; if (on === r.classList.contains("on")) continue; r.classList.toggle("on", on); r.setAttribute("aria-pressed", on); if (!r.classList.contains("locked")) r.querySelector(".m-value").textContent = on ? "✓" : ""; }
    body.querySelector(".g-row.on")?.scrollIntoView({ block: "nearest" });      // the card may have grown by a line
    status();
  }

  /* ---------- drawing ---------- */
  function draw(focus) {
    const name = now(); if (!name) return;
    const s = SCREENS[name]();
    box.dataset.screen = name;
    box.classList.toggle("slant", !!s.slant);
    title.textContent = s.title;
    tabsEl.hidden = !s.tabs;
    if (s.tabs) tabsEl.innerHTML = TABS.map(([id, n]) => `<button type="button" role="tab" data-tab="${id}" tabindex="-1" aria-selected="${id === tab}">${n}</button>`).join("");
    const keep = body.scrollTop, listTop = body.querySelector(".g-list")?.scrollTop;
    body.innerHTML = s.html;
    hints.innerHTML = s.keys.map(([k, w]) => (k === "Esc" ? `<button type="button" tabindex="-1" data-esc><kbd>${k}</kbd>${w}</button>` : `<span aria-hidden="true"><kbd>${k}</kbd>${w}</span>`)).join("");
    help.dataset.base = s.help || "";
    $("menuBack").querySelector("b").textContent = stack.length > 1 || !api.running() ? "Back" : name === "start" ? "Drive" : "Resume";
    status();
    if (focus) { body.scrollTop = 0; const f = body.querySelector(s.first || "[data-nav]"); f?.focus({ preventScroll: true }); f?.scrollIntoView({ block: "nearest" }); }
    else { body.scrollTop = keep; const l = body.querySelector(".g-list"); if (l && listTop) l.scrollTop = listTop; }
    showHelp();
  }
  /** Draws the open screen again after something changed, keeping the chosen row. */
  function refresh() {
    if (box.hidden || !now()) return;
    const items = navs(), i = items.indexOf(document.activeElement), held = i >= 0 || box.contains(document.activeElement);
    draw(false);
    if (held) navs()[Math.max(0, i)]?.focus({ preventScroll: true });
    showHelp();
  }
  function status() { $("menuStatus").innerHTML = `<b>${esc(CARS[api.chosen()]?.name || "")}</b><span>${api.running() ? api.distance() : `${CARS.length} cars`}</span>`; }
  function showHelp(el = document.activeElement) { help.textContent = (body.contains(el) && el.closest("[data-help]")?.dataset.help) || help.dataset.base || ""; }
  const navs = () => [...body.querySelectorAll("[data-nav]")];

  /* ---------- opening and closing ---------- */
  function open(name = "main") {
    stack = [name]; box.hidden = false;
    document.body.classList.add("menu-open");
    draw(true); api.onScreen(name);
  }
  function go(name) { stack.push(name); draw(true); api.onScreen(name); }
  function close() { stack = []; box.hidden = true; document.body.classList.remove("menu-open"); api.onScreen(null); }
  /** One step back; from the first screen, back to the road (or the welcome screen). Says whether a menu is still open. */
  function back() {
    if (stack.length > 1) { const from = stack.pop(); draw(true); body.querySelector(`[data-arg="${from}"]`)?.focus({ preventScroll: true }); api.onScreen(now()); return true; }
    api.leave(); return false;
  }

  /* ---------- what the rows do ---------- */
  const ACTS = {
    resume: () => api.leave(), back: () => back(), ride: (m) => { api.set("mode", m); if (api.events.race.on()) api.events.endRace(); else if (api.trialOn()) api.stopTrial(); else api.leave(); }, lastDrive: () => api.lastDrive().go(), go: (a) => go(a), atlas: () => api.atlas(), photo: () => api.photo(), onRoad: () => api.onRoad(), restart: () => api.restart(), stopTrial: () => api.stopTrial(),
    savePlace: () => { api.savePlace(); refresh(); help.textContent = "Saved. Find it as Saved drive in the menu."; }, gotoSaved: () => api.gotoSaved(),
    oneLand: () => { api.setRoute(settings.route === "all" ? String(api.landHere()) : "all"); refresh(); }, land: (i) => api.startAt(Number(i)), scenicStart: (i) => api.startScenic(Number(i)), viewStart: (i) => api.startView(Number(i)), trial: () => api.startTrial(trialLen),
    race: () => api.events.startRace({ len: settings.raceLen, land: settings.raceLand }), endRace: () => api.events.endRace(), together: () => api.events.raceTogether(settings.raceLen, settings.partyLand), partyGo: () => api.events.togetherTo(settings.partyLand),
    talkies: () => api.events.toTalkies(), mic: () => api.events.voice.setMic(!api.events.voice.mic), voices: () => api.events.voice.setSpeaker(!api.events.voice.speaker), host: () => api.events.openParty(), leaveParty: () => { api.events.leaveParty(); joinCode = ""; draw(true); }, gotoFriend: (id) => api.events.gotoFriend(Number(id)),
    music: () => music(), songAdd: () => api.songs.choose(), song: (id) => api.songs.press(Number(id)), songOut: (id) => api.songs.remove(Number(id)), songToggle: () => api.songs.toggle(), songNext: () => api.songs.next(), songPrev: () => api.songs.before(),
    invite: async () => {
      const url = api.events.inviteLink(), coarse = matchMedia("(pointer: coarse)").matches;
      try { if (navigator.share && coarse) await navigator.share({ title: "Roam Free Ride", text: "Join my private drive", url }); else { await navigator.clipboard.writeText(url); help.textContent = "Link copied. Send it to your friends."; } } catch { help.textContent = "Send this link: " + url; }
    },
    car: (i) => {
      i = Number(i);
      if (api.isCarLocked(CARS[i].model)) return api.running() ? api.atlas("garage") : (help.textContent = "Unlock this car in Journey's Atlas.");
      if (i !== api.chosen()) { api.pickCar(i); if (!api.running()) picked(); }
    },
  };
  function paint(dir) {
    
    const free = COLORS.filter((h) => !api.isColorLocked(h)), at = free.findIndex((h) => (h || null) === (state.color || null));
    api.setColor(free[(at + dir + free.length) % free.length]); refresh();
  }
  function finish(dir) { const L = api.FINISHES, at = L.findIndex((f) => f[0] === state.finish); api.setFinish(L[(at + dir + L.length) % L.length][0]); refresh(); }
  /** Opens the Music tab, over whatever screen is open. */
  const music = () => { tab = "music"; if (now() === "settings") return draw(true); go("settings"); };
  const setTab = (id) => { tab = id; draw(true); };
  function stepTrial(dir) { const L = [3000, 5000, 10000]; trialLen = L[(L.indexOf(trialLen) + dir + 3) % 3]; refresh(); }
  function nudge(el, dir) {                                       // left / right on the chosen row
    if (now() === "garage") return paint(dir);
    if (el?.dataset.trial != null) return stepTrial(dir);
    if (el?.type === "range") { el.value = Number(el.value) + dir * 5; el.dispatchEvent(new Event("input", { bubbles: true })); return; }
    const d = defs[el?.dataset.def]; if (d && ["settings", "race", "trial", "friends", "customise"].includes(now())) change(d, dir);
  }
  body.addEventListener("click", (e) => {
    const pm = e.target.closest(".m-pm"), row = e.target.closest(".m-row"), sw = e.target.closest("[data-c]");
    if (sw) { const h = sw.dataset.c || null; if (api.isColorLocked(h)) return api.running() ? api.atlas("garage") : undefined; api.setColor(h); return refresh(); }
    const act = e.target.closest("button[data-act]"); if (act && act !== row) return ACTS[act.dataset.act](act.dataset.arg);
    if (!row || e.target.closest("input[type=text],form")) return;
    if (pm) { row.focus({ preventScroll: true }); return nudge(row, Number(pm.dataset.dir)); }
    if (row.dataset.act) { row.focus({ preventScroll: true }); return ACTS[row.dataset.act](row.dataset.arg); }
    if (row.dataset.def != null && !row.classList.contains("m-slide")) { row.focus({ preventScroll: true }); change(defs[row.dataset.def], 1); }
  });
  body.addEventListener("input", (e) => {
    const row = e.target.closest("[data-def]"); if (!row || e.target.type !== "range") return;
    const el = e.target, lo = Number(el.min);
    api.set(defs[row.dataset.def].key, el.value / 100);
    row.querySelector("output").textContent = el.value + "%"; el.style.setProperty("--v", ((el.value - lo) / (100 - lo)) * 100 + "%");
  });
  body.addEventListener("submit", (e) => { e.preventDefault(); joinCode = api.events.cleanCode($("pCode").value); if (joinCode.length !== 6) { help.textContent = "A code has six letters and numbers."; return; } api.events.openParty(joinCode); });
  body.addEventListener("input", (e) => { if (e.target.id === "pName") api.set("driver", api.events.cleanName(e.target.value)); if (e.target.id === "pCode") joinCode = e.target.value; });
  body.addEventListener("focusin", (e) => showHelp(e.target));
  body.addEventListener("pointerover", (e) => { if (e.pointerType === "mouse") showHelp(e.target); });
  tabsEl.addEventListener("click", (e) => { const b = e.target.closest("[data-tab]"); if (b) setTab(b.dataset.tab); });
  $("menuBack").addEventListener("click", back);
  hints.addEventListener("click", (e) => { if (e.target.closest("[data-esc]")) back(); });

  /** Keys while a menu is open (a game controller's buttons arrive here as keys too). */
  function key(e) {
    if (e.target?.type === "text" && !["Escape", "ArrowUp", "ArrowDown"].includes(e.code)) { e.stopImmediatePropagation(); return; }      // typing
    const c = e.code, items = navs(), i = items.indexOf(document.activeElement);
    const move = (d) => {
      if (now() === "controls") { body.scrollBy({ top: d * 120, behavior: "smooth" }); return; }
      const f = items[Math.max(0, Math.min(items.length - 1, (i < 0 ? (d > 0 ? -1 : 1) : i) + d))]; f?.focus({ preventScroll: true }); f?.scrollIntoView({ block: "nearest" });
      clearTimeout(settle);                                       // in the Garage the car follows the row you stop on
      if (now() === "garage" && f && !api.isCarLocked(CARS[f.dataset.arg]?.model)) settle = setTimeout(() => { if (now() === "garage" && document.activeElement === f) ACTS.car(f.dataset.arg); }, 350);
    };
    if (c === "Escape" || c === "Backspace") back();
    else if (c === "ArrowDown" || c === "KeyS") move(1);
    else if (c === "ArrowUp" || c === "KeyW") move(-1);
    else if (c === "ArrowLeft" || c === "KeyA") nudge(items[i], -1);
    else if (c === "ArrowRight" || c === "KeyD") nudge(items[i], 1);
    else if ((c === "KeyQ" || c === "KeyE") && now() === "garage") finish(c === "KeyE" ? 1 : -1);
    else if ((c === "KeyQ" || c === "KeyE") && now() === "settings") { const at = TABS.findIndex((t) => t[0] === tab); setTab(TABS[(at + (c === "KeyE" ? 1 : TABS.length - 1)) % TABS.length][0]); }
    else if (c === "Delete" && document.activeElement?.dataset.act === "song") ACTS.songOut(document.activeElement.dataset.arg);
    else if (c === "Enter" || c === "Space") {
      const el = document.activeElement;
      if (el?.matches?.(".m-step")) nudge(el, 1); else if (box.contains(el) && el.click) el.click();
    } else return;
    e.preventDefault(); e.stopImmediatePropagation();
  }
  addEventListener("keydown", (e) => { if (!box.hidden && (e.target?.type === "text" || (!e.ctrlKey && !e.metaKey && !e.altKey))) key(e); }, true);

  return { open, go, close, back, refresh, music, tunes: () => { if (!box.hidden && (["start", "main"].includes(now()) || (now() === "settings" && tab === "music"))) refresh(); }, picked, status, screen: () => (box.hidden ? null : now()), isOpen: () => !box.hidden, showroom: () => !box.hidden && ["garage", "customise"].includes(now()), press: (code) => key({ code, preventDefault() {}, stopImmediatePropagation() {} }), panelShare: () => panel.offsetWidth / box.offsetWidth };
}
