/* Car emblems, drawn in code so they stay sharp at any size and need no image files.
   Five snakes, one per car, each with its own shape and colours:
   Venom — a dark pointed shield with two fangs and a drop; Viper — a red ring with a coiled snake;
   Cobra — a gold round badge with a hooded cobra; Mamba — a black diamond with a slim striking head;
   Python — a bronze hexagon with a heavy coil. */

const STYLE = {
  Venom:  { shape: "shield",  rim: "#7dff9a", rim2: "#1d6b33", field: "#0b0d0c", art: "#d9ffe3", word: "#7dff9a" },
  Viper:  { shape: "circle",  rim: "#ff3b30", rim2: "#7a0d08", field: "#121214", art: "#f2f2f2", word: "#ffffff" },
  Cobra:  { shape: "circle",  rim: "#f3c75a", rim2: "#8a6416", field: "#1a1408", art: "#f3c75a", word: "#f3c75a" },
  Mamba:  { shape: "diamond", rim: "#d8dde3", rim2: "#5a6068", field: "#050506", art: "#e8ecf0", word: "#e8ecf0" },
  Python: { shape: "hexagon", rim: "#d08a4a", rim2: "#6b3c14", field: "#17100a", art: "#e7a868", word: "#e7a868" },
  Titan:    { shape: "shield2", rim: "#9aa3ad", rim2: "#3b4148", field: "#121417", art: "#e3e8ee", word: "#e3e8ee" },
  Apex:     { shape: "triangle", rim: "#ff6a1a", rim2: "#7a2a05", field: "#0e0e10", art: "#ffd2b0", word: "#ffffff" },
  Valkyrie: { shape: "wing",     rim: "#bfe3ff", rim2: "#3d6f99", field: "#0a1018", art: "#e8f6ff", word: "#e8f6ff" },
  Phoenix:  { shape: "circle",   rim: "#ff4d2e", rim2: "#a8140a", field: "#1a0806", art: "#ffb02e", word: "#ffcf5a" },
  Maelstrom: { shape: "circle", rim: "#3fb3cf", rim2: "#0b3a4a", field: "#06161c", art: "#d7f4fb", word: "#d7f4fb" },
  Leviathan: { shape: "shield2", rim: "#8fa6c8", rim2: "#0a1c4d", field: "#070d20", art: "#dbe6f7", word: "#dbe6f7" },
  Behemoth: { shape: "hexagon", rim: "#00b8a0", rim2: "#054a41", field: "#070909", art: "#b9fff4", word: "#b9fff4" },
  Seabreeze: { shape: "circle", rim: "#f3ead2", rim2: "#4fa79e", field: "#0f3b39", art: "#f3ead2", word: "#f3ead2" },
  Hammerhead: { shape: "shield", rim: "#d9dde2", rim2: "#7a0f16", field: "#1b0507", art: "#f2f2f0", word: "#f2f2f0" },
  Thunderjack: { shape: "triangle", rim: "#f2b705", rim2: "#6d5200", field: "#0c0b07", art: "#ffd84a", word: "#ffd84a" },
  Blackout: { shape: "octagon", rim: "#5a5e64", rim2: "#131416", field: "#020202", art: "#d7dade", word: "#d7dade" },
  Ronin: { shape: "diamond", rim: "#c9ced4", rim2: "#d11a1a", field: "#0c0d0e", art: "#eef0f2", word: "#eef0f2" },
  Kitsune: { shape: "shield", rim: "#d7a63a", rim2: "#5a1fb0", field: "#12081f", art: "#f3d27a", word: "#f3d27a" },
  Raiden: { shape: "circle", rim: "#f1f2f3", rim2: "#d4101c", field: "#150406", art: "#ffffff", word: "#ffffff" },
  Shinobi: { shape: "hexagon", rim: "#b8925e", rim2: "#2f4a38", field: "#0b130e", art: "#e2c79a", word: "#e2c79a" },
  Wyvern: { shape: "wing", rim: "#e04450", rim2: "#5c070d", field: "#120305", art: "#ffd9dc", word: "#ffd9dc" },
  Nimbus: { shape: "circle", rim: "#dfe9f1", rim2: "#12405f", field: "#0a2233", art: "#ffffff", word: "#ffffff" },
  Fenrir: { shape: "shield2", rim: "#e9ebec", rim2: "#d81420", field: "#0d0d0f", art: "#f3f4f5", word: "#f3f4f5" },
  Tesseract: { shape: "diamond", rim: "#ff7a2a", rim2: "#6b2a06", field: "#0b0c0f", art: "#ffb27d", word: "#ffb27d" },
  Levanter: { shape: "wing", rim: "#c5ccd3", rim2: "#1557c0", field: "#081224", art: "#e6eef8", word: "#e6eef8" },
  Hydra: { shape: "shield", rim: "#e8ecef", rim2: "#0b3fd6", field: "#050c22", art: "#cfdcff", word: "#cfdcff" },
  Quasar: { shape: "octagon", rim: "#c8f01e", rim2: "#0e5a34", field: "#04140b", art: "#ecff9a", word: "#ecff9a" },
  Nemesis: { shape: "triangle", rim: "#d6e600", rim2: "#4c5200", field: "#0b0b08", art: "#f3ff7a", word: "#f3ff7a" },
  Minotaur: { shape: "shield2", rim: "#e8590c", rim2: "#5c2203", field: "#120703", art: "#ffc79f", word: "#ffc79f" },
  Vajra: { shape: "octagon", rim: "#d98a1e", rim2: "#5a3608", field: "#0d0d0f", art: "#ffd08a", word: "#ffd08a" },
  Agni: { shape: "triangle", rim: "#ff3a1e", rim2: "#7a0d04", field: "#140403", art: "#ffc08a", word: "#ffc08a" },
  Garuda: { shape: "wing", rim: "#d8c08a", rim2: "#5c0a10", field: "#160407", art: "#f3e3b8", word: "#f3e3b8" },
  Toofan: { shape: "circle", rim: "#f1f3f5", rim2: "#0a4fd0", field: "#04102a", art: "#dcebff", word: "#dcebff" },
  Bijli: { shape: "hexagon", rim: "#19c8ff", rim2: "#0b4a66", field: "#041018", art: "#d8f5ff", word: "#d8f5ff" },
  Rudra: { shape: "shield", rim: "#c98a3a", rim2: "#1f5a34", field: "#07140c", art: "#f0cf9a", word: "#f0cf9a" },
  Airavat: { shape: "shield2", rim: "#e9edf0", rim2: "#0b2f8a", field: "#06122e", art: "#ffffff", word: "#ffffff" },
  Shesha: { shape: "diamond", rim: "#7bff3c", rim2: "#1f5a10", field: "#040604", art: "#d5ffc2", word: "#d5ffc2" },
  Trishul: { shape: "shield", rim: "#f5c400", rim2: "#6d5600", field: "#0c0b06", art: "#ffe27a", word: "#ffe27a" },
  Tarkash: { shape: "diamond", rim: "#c8ccd4", rim2: "#4a1585", field: "#0f0520", art: "#eadcff", word: "#eadcff" },
  Zephyrion: { shape: "circle", rim: "#7fb4d6", rim2: "#24506c", field: "#07151f", art: "#e6f5ff", word: "#e6f5ff" },
  Obsidia: { shape: "triangle", rim: "#ff4a12", rim2: "#5a1804", field: "#0a0807", art: "#ffc8ae", word: "#ffc8ae" },
  Novastrike: { shape: "circle", rim: "#ff6a13", rim2: "#7a2c02", field: "#140702", art: "#ffe0c8", word: "#ffe0c8" },
  Ghostwing: { shape: "wing", rim: "#eef0f2", rim2: "#5a6068", field: "#111418", art: "#ffffff", word: "#ffffff" },
  Skyrazor: { shape: "octagon", rim: "#00c8bf", rim2: "#005552", field: "#031110", art: "#d0fffb", word: "#d0fffb" },
  Nightfall: { shape: "circle", rim: "#5b78c8", rim2: "#1b2748", field: "#05070d", art: "#cfdcff", word: "#cfdcff" },
  Ravager: { shape: "shield", rim: "#d8330a", rim2: "#5a1202", field: "#0f0503", art: "#ffd6c6", word: "#ffd6c6" },
  Halcyon: { shape: "circle", rim: "#d9c9a6", rim2: "#6a5430", field: "#1a130a", art: "#f7ecd2", word: "#f7ecd2" },
  Stormglass: { shape: "hexagon", rim: "#8fa79a", rim2: "#2c4a3d", field: "#07100c", art: "#e2f5ea", word: "#e2f5ea" },
  Ironclad: { shape: "shield2", rim: "#9aa1a8", rim2: "#c8101c", field: "#0e0f11", art: "#eceff1", word: "#eceff1" },
  Orion:    { shape: "octagon",  rim: "#e6e9ee", rim2: "#7d8590", field: "#0b0f1f", art: "#f4f7fb", word: "#f4f7fb" },
};

/* The emblems of the cars built for this game. Each is a list of pairs: how to draw ("" filled, "s7" a line 7 thick,
   "k" cut out in black) and the outline, in a box from -50 to 50. */
const ART = {
  Maelstrom: ["s9","M0 0C6 -9 18 -4 16 8C13 22 -10 24 -19 10C-30 -9 -12 -32 12 -30C32 -28 42 -10 38 6"],
  Leviathan: ["s9","M-44 18C-38 -14 -22 -14 -16 14C-12 -30 10 -30 14 10C16 -16 28 -26 40 -22","","M32 -32L50 -22L34 -12Z"],
  Behemoth: ["","M-40 -34C-36 -10 -28 -10 -20 -12L20 -12C28 -10 36 -10 40 -34C48 -8 36 6 24 6L16 32L-16 32L-24 6C-36 6 -48 -8 -40 -34Z"],
  Seabreeze: ["","M-15 -8A15 15 0 0 1 15 -8Z","s6","M-40 6C-30 -4 -22 -4 -12 6S6 16 14 6S32 -4 40 6M-34 24C-26 16 -18 16 -10 24S6 32 14 24S28 16 34 24"],
  Hammerhead: ["","M-46 -30C-20 -38 20 -38 46 -30L44 -16C28 -18 18 -14 14 -4L6 40L-6 40L-14 -4C-18 -14 -28 -18 -44 -16Z"],
  Thunderjack: ["","M8 -46L-24 6L-3 6L-10 42L26 -12L4 -12L20 -46Z"],
  Blackout: ["","M10 -36A36 36 0 1 0 10 34A28 28 0 1 1 10 -36Z","s4","M22 -34A40 40 0 0 1 22 34"],
  Ronin: ["s7","M-34 -36L30 28M34 -36L-30 28","s5","M-36 14L-14 34M36 14L14 34"],
  Kitsune: ["","M-40 -42L-16 -22L16 -22L40 -42L36 2L0 36L-36 2Z","k","M-22 -4L-8 4L-20 6ZM22 -4L8 4L20 6ZM-5 22L5 22L0 29Z"],
  Raiden: ["s5","M0 -40A38 38 0 1 0 1 -40","","M6 -30L-18 4L-3 4L-8 28L18 -8L3 -8L14 -30Z"],
  Shinobi: ["","M0 -46L9 -11L44 -2L9 7L0 42L-9 7L-44 -2L-9 -11Z","k","M-6 -2A6 6 0 1 0 6 -2A6 6 0 1 0 -6 -2Z"],
  Wyvern: ["","M-46 -22C-20 -36 -6 -20 0 -8C6 -20 20 -36 46 -22C34 -18 30 -8 30 2C22 -4 14 0 8 8L0 34L-8 8C-14 0 -22 -4 -30 2C-30 -8 -34 -18 -46 -22Z"],
  Nimbus: ["","M-28 18A15 15 0 0 1 -26 -12A21 21 0 0 1 14 -20A17 17 0 0 1 30 18Z","s4","M-22 27L20 27M-10 35L10 35"],
  Fenrir: ["","M-38 -44L-18 -26L0 -30L18 -26L38 -44L34 -6L14 12L8 34L-8 34L-14 12L-34 -6Z","k","M-22 -10L-8 -3L-18 0ZM22 -10L8 -3L18 0Z"],
  Tesseract: ["s4","M-30 -34L18 -34L18 14L-30 14ZM-10 -18L34 -18L34 30L-10 30ZM-30 -34L-10 -18M18 -34L34 -18M18 14L34 30M-30 14L-10 30"],
  Levanter: ["s6","M-42 -18L16 -18A11 11 0 1 0 6 -30M-34 -2L32 -2A12 12 0 1 1 22 12M-42 14L-2 14A9 9 0 1 1 -10 24"],
  Hydra: ["s7","M0 36L0 -26M-4 26C-30 22 -14 -6 -30 -14M4 26C30 22 14 -6 30 -14","","M-9 -24L0 -46L9 -24ZM-42 -10L-32 -34L-20 -12ZM42 -10L32 -34L20 -12Z"],
  Quasar: ["","M0 -44L6 -8L0 0L-6 -8ZM0 40L6 6L0 0L-6 6ZM-13 -2A13 13 0 1 0 13 -2A13 13 0 1 0 -13 -2Z","s4","M-44 10C-50 -4 34 -28 42 -14C50 0 -36 26 -44 10"],
  Nemesis: ["","M0 -30L34 28L0 14L-34 28Z","k","M0 -8L12 14L0 8L-12 14Z"],
  Minotaur: ["","M-46 -34C-44 -14 -30 -10 -18 -14L18 -14C30 -10 44 -14 46 -34C52 -8 38 2 24 2C22 18 14 34 0 36C-14 34 -22 18 -24 2C-38 2 -52 -8 -46 -34Z","k","M-13 0L-4 5L-12 7ZM13 0L4 5L12 7Z"],
  Vajra: ["","M0 -44L12 -14L34 -26L18 0L34 26L12 14L0 44L-12 14L-34 26L-18 0L-34 -26L-12 -14Z","k","M-6 0L0 -9L6 0L0 9Z"],
  Agni: ["","M0 -46C6 -26 30 -14 26 14C24 34 10 42 0 42C-14 42 -28 32 -26 12C-24 2 -16 -2 -14 -14C-6 -8 -4 -2 -4 4C6 -8 4 -28 0 -46Z","k","M2 36C-8 34 -12 24 -4 14C0 20 8 18 6 8C14 16 14 32 2 36Z"],
  Garuda: ["","M0 -34C6 -34 10 -28 8 -22L18 -16L8 -14C10 -6 26 -10 48 -24C44 4 26 14 12 14L8 38L0 30L-8 38L-12 14C-26 14 -44 4 -48 -24C-26 -10 -10 -6 -8 -14L-8 -24C-8 -30 -4 -34 0 -34Z","k","M1 -26L5 -24L1 -22Z"],
  Toofan: ["s8","M-42 -20C-10 -32 30 -30 34 -14C36 -2 18 0 12 -8","s8","M-46 2C-16 -8 40 -6 42 12C42 26 24 28 18 18","s8","M-30 22C-14 16 6 18 6 30C6 40 -8 42 -12 34"],
  Bijli: ["","M10 -46L-26 6L-4 6L-12 46L28 -10L4 -10Z"],
  Rudra: ["s8","M0 44L0 -20","","M0 -46L8 -24L-8 -24Z","s8","M-28 -40C-30 -14 -20 -8 0 -8C20 -8 30 -14 28 -40"],
  Airavat: ["","M-34 -26C-14 -38 20 -38 32 -22C44 -4 34 8 36 22L26 22C22 10 20 4 12 6C6 14 6 32 -6 40C-14 42 -16 34 -10 30C-2 22 -6 8 -16 4C-32 4 -46 -10 -34 -26Z","k","M6 -16A4 4 0 1 1 5.9 -16Z"],
  Shesha: ["s9","M-4 44C36 40 30 14 2 12C-30 10 -34 -16 -2 -18C10 -19 14 -26 8 -34","","M8 -48C18 -48 22 -36 14 -28L4 -28C-4 -36 0 -48 8 -48Z"],
  Trishul: ["s7","M0 46L0 -30","s7","M-26 -30C-28 0 -14 6 0 6C14 6 28 0 26 -30","","M0 -48L7 -28L-7 -28ZM-26 -46L-19 -28L-33 -28ZM26 -46L33 -28L19 -28Z"],
  Tarkash: ["s6","M-30 34L24 -24","","M38 -40L32 -10L8 -34Z","s5","M-36 24L-24 38","s5","M-28 16L-16 30"],
  Zephyrion: ["s7","M-40 -12C-10 -26 14 -22 14 -10C14 0 0 2 -4 -6","s7","M-44 6C-8 -4 38 0 38 16C38 28 22 28 20 18","s7","M-26 24C-10 20 0 24 0 32"],
  Obsidia: ["","M-44 34L-14 -22L-6 -14L0 -28L8 -14L14 -22L44 34Z","k","M0 -6L10 34L-8 34Z"],
  Novastrike: ["","M0 -48L8 -12L40 -28L16 0L48 10L14 14L22 44L0 20L-22 44L-14 14L-48 10L-16 0L-40 -28L-8 -12Z"],
  Ghostwing: ["","M0 -30C14 -30 18 -14 18 0C30 -6 40 -18 48 -30C48 0 34 18 18 22L18 38L9 30L0 38L-9 30L-18 38L-18 22C-34 18 -48 0 -48 -30C-40 -18 -30 -6 -18 0C-18 -14 -14 -30 0 -30Z","k","M-7 -10A4 5 0 1 1 -7.1 -10ZM7 -10A4 5 0 1 1 6.9 -10Z"],
  Skyrazor: ["","M-46 18L40 -34L14 4L46 4L-22 36L-4 12Z"],
  Nightfall: ["","M14 -42C-20 -40 -40 -12 -30 16C-22 38 6 46 28 32C4 32 -12 16 -10 -6C-9 -22 0 -36 14 -42Z","","M22 -14L26 -4L36 -2L28 5L30 16L22 10L13 15L16 5L9 -3L19 -4Z"],
  Ravager: ["s9","M-34 -36C-26 -8 -22 10 -30 38","s9","M-8 -42C0 -12 4 12 -4 44","s9","M18 -38C26 -10 30 8 22 38"],
  Halcyon: ["","M-44 -4C-20 -30 14 -28 26 -10L48 -14L32 2C24 22 -2 28 -20 16L-40 28L-32 8Z","k","M18 -10A3.5 3.5 0 1 1 17.9 -10Z"],
  Stormglass: ["","M-30 -10C-34 -30 -8 -42 4 -28C20 -38 38 -22 30 -6C42 0 34 14 22 12L-26 12C-42 12 -44 -8 -30 -10Z","","M6 16L-8 32L2 32L-6 48L16 28L6 28L14 16Z"],
  Ironclad: ["","M-30 -38L30 -38L30 6L0 42L-30 6Z","k","M-20 -26L20 -26L20 -14L-20 -14ZM-4 -8L4 -8L4 26L-4 26Z"],
};

function outline(g, shape, c, r) {
  g.beginPath();
  if (shape === "circle") g.arc(c, c, r, 0, Math.PI * 2);
  else if (shape === "diamond") { g.moveTo(c, c - r); g.lineTo(c + r * 0.92, c); g.lineTo(c, c + r); g.lineTo(c - r * 0.92, c); g.closePath(); }
  else if (shape === "hexagon") for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; g[i ? "lineTo" : "moveTo"](c + Math.cos(a) * r, c + Math.sin(a) * r); }
  else if (shape === "octagon") for (let i = 0; i < 8; i++) { const a = Math.PI / 8 + i * Math.PI / 4; g[i ? "lineTo" : "moveTo"](c + Math.cos(a) * r, c + Math.sin(a) * r); }
  else if (shape === "triangle") { g.moveTo(c, c - r); g.lineTo(c + r * 0.98, c + r * 0.78); g.lineTo(c - r * 0.98, c + r * 0.78); }
  else if (shape === "shield2") {                                              // broad, square-shouldered shield
    g.moveTo(c - r * 0.92, c - r * 0.8); g.lineTo(c + r * 0.92, c - r * 0.8); g.lineTo(c + r * 0.92, c + r * 0.2);
    g.lineTo(c, c + r); g.lineTo(c - r * 0.92, c + r * 0.2);
  }
  else if (shape === "wing") {                                                 // a badge that sweeps out into wing tips
    g.moveTo(c - r, c - r * 0.42); g.quadraticCurveTo(c - r * 0.5, c - r * 0.5, c - r * 0.36, c - r * 0.76);
    g.lineTo(c + r * 0.36, c - r * 0.76); g.quadraticCurveTo(c + r * 0.5, c - r * 0.5, c + r, c - r * 0.42);
    g.quadraticCurveTo(c + r * 0.62, c + r * 0.05, c + r * 0.5, c + r * 0.5); g.quadraticCurveTo(c + r * 0.3, c + r * 0.85, c, c + r * 0.86);
    g.quadraticCurveTo(c - r * 0.3, c + r * 0.85, c - r * 0.5, c + r * 0.5); g.quadraticCurveTo(c - r * 0.62, c + r * 0.05, c - r, c - r * 0.42);
  }
  else {                                                                       // pointed shield
    g.moveTo(c - r * 0.86, c - r * 0.82); g.lineTo(c + r * 0.86, c - r * 0.82);
    g.quadraticCurveTo(c + r * 0.9, c + r * 0.25, c, c + r);
    g.quadraticCurveTo(c - r * 0.9, c + r * 0.25, c - r * 0.86, c - r * 0.82);
  }
  g.closePath();
}

function art(g, name, c, s, col) {
  g.fillStyle = g.strokeStyle = col; g.lineCap = g.lineJoin = "round";
  if (ART[name]) {
    g.save(); g.translate(c, c - s * 0.04); g.scale(s / 100, s / 100);
    for (let i = 0; i < ART[name].length; i += 2) {
      const how = ART[name][i], path = new Path2D(ART[name][i + 1]);
      if (how[0] === "s") { g.lineWidth = +how.slice(1); g.strokeStyle = col; g.stroke(path); }
      else { g.fillStyle = how === "k" ? "rgba(0,0,0,0.85)" : col; g.fill(path); }
    }
    g.restore();
  } else if (name === "Venom") {                                                      // two fangs and a drop of venom
    for (const side of [-1, 1]) {
      g.beginPath(); g.moveTo(c + side * s * 0.36, c - s * 0.42);
      g.quadraticCurveTo(c + side * s * 0.34, c - s * 0.02, c + side * s * 0.12, c + s * 0.22);
      g.quadraticCurveTo(c + side * s * 0.2, c - s * 0.12, c + side * s * 0.12, c - s * 0.42); g.closePath(); g.fill();
    }
    g.beginPath(); g.moveTo(c, c - s * 0.12);
    g.bezierCurveTo(c + s * 0.17, c + s * 0.12, c + s * 0.12, c + s * 0.36, c, c + s * 0.36);
    g.bezierCurveTo(c - s * 0.12, c + s * 0.36, c - s * 0.17, c + s * 0.12, c, c - s * 0.12); g.fill();
  } else if (name === "Viper") {                                               // a snake in an S, head up and to the right
    g.lineWidth = s * 0.13;
    g.beginPath(); g.moveTo(c - s * 0.34, c + s * 0.4);
    g.bezierCurveTo(c + s * 0.45, c + s * 0.42, c + s * 0.4, c + s * 0.02, c, c);
    g.bezierCurveTo(c - s * 0.42, c - s * 0.02, c - s * 0.4, c - s * 0.4, c + s * 0.18, c - s * 0.38); g.stroke();
    g.beginPath(); g.ellipse(c + s * 0.27, c - s * 0.39, s * 0.15, s * 0.09, -0.15, 0, Math.PI * 2); g.fill();
    g.lineWidth = s * 0.03; g.beginPath(); g.moveTo(c + s * 0.4, c - s * 0.41); g.lineTo(c + s * 0.5, c - s * 0.44);
    g.moveTo(c + s * 0.5, c - s * 0.44); g.lineTo(c + s * 0.55, c - s * 0.4); g.moveTo(c + s * 0.5, c - s * 0.44); g.lineTo(c + s * 0.55, c - s * 0.49); g.stroke();
  } else if (name === "Cobra") {                                               // a hooded cobra rearing up, seen from the front
    g.beginPath(); g.moveTo(c - s * 0.06, c + s * 0.06);                       // its body, curving away below the hood
    g.lineWidth = s * 0.11;
    g.bezierCurveTo(c - s * 0.1, c + s * 0.3, c + s * 0.3, c + s * 0.3, c + s * 0.34, c + s * 0.44); g.stroke();
    g.beginPath();                                                             // the spread hood
    g.moveTo(c, c - s * 0.36);
    g.bezierCurveTo(c + s * 0.3, c - s * 0.36, c + s * 0.46, c - s * 0.08, c + s * 0.3, c + s * 0.1);
    g.quadraticCurveTo(c + s * 0.14, c + s * 0.2, c, c + s * 0.12);
    g.quadraticCurveTo(c - s * 0.14, c + s * 0.2, c - s * 0.3, c + s * 0.1);
    g.bezierCurveTo(c - s * 0.46, c - s * 0.08, c - s * 0.3, c - s * 0.36, c, c - s * 0.36); g.fill();
    g.beginPath(); g.ellipse(c, c - s * 0.4, s * 0.1, s * 0.12, 0, 0, Math.PI * 2); g.fill();   // the head on top
    g.fillStyle = "rgba(0,0,0,0.8)";
    for (const side of [-1, 1]) { g.beginPath(); g.ellipse(c + side * s * 0.045, c - s * 0.42, s * 0.022, s * 0.016, side * 0.5, 0, Math.PI * 2); g.fill(); }
    g.lineWidth = s * 0.035; g.strokeStyle = "rgba(0,0,0,0.7)";                // the spectacle marking on the hood
    for (const side of [-1, 1]) { g.beginPath(); g.arc(c + side * s * 0.1, c - s * 0.1, s * 0.07, 0, Math.PI * 2); g.stroke(); }
    g.strokeStyle = "#e0483b"; g.lineWidth = s * 0.022;                         // forked tongue
    g.beginPath(); g.moveTo(c, c - s * 0.3); g.lineTo(c, c - s * 0.22); g.lineTo(c - s * 0.03, c - s * 0.18); g.moveTo(c, c - s * 0.22); g.lineTo(c + s * 0.03, c - s * 0.18); g.stroke();
  } else if (name === "Mamba") {                                               // a long, slim body in an S, head striking forward
    g.lineWidth = s * 0.13;
    g.beginPath(); g.moveTo(c - s * 0.56, c + s * 0.34);
    g.bezierCurveTo(c - s * 0.1, c + s * 0.46, c - s * 0.1, c - s * 0.02, c - s * 0.32, c - s * 0.1);
    g.bezierCurveTo(c - s * 0.46, c - s * 0.16, c - s * 0.24, c - s * 0.36, c + s * 0.06, c - s * 0.22); g.stroke();
    g.beginPath();                                                             // long coffin-shaped head
    g.moveTo(c + s * 0.02, c - s * 0.3); g.lineTo(c + s * 0.36, c - s * 0.26); g.lineTo(c + s * 0.5, c - s * 0.18);
    g.lineTo(c + s * 0.36, c - s * 0.12); g.lineTo(c + s * 0.02, c - s * 0.14); g.closePath(); g.fill();
    g.fillStyle = "#050506"; g.beginPath(); g.arc(c + s * 0.3, c - s * 0.21, s * 0.03, 0, Math.PI * 2); g.fill();
  } else if (name === "Titan") {                                              // a heavy column under a broad lintel
    g.fillRect(c - s * 0.46, c - s * 0.46, s * 0.92, s * 0.16);
    g.fillRect(c - s * 0.15, c - s * 0.3, s * 0.3, s * 0.58);
    g.fillRect(c - s * 0.3, c + s * 0.24, s * 0.6, s * 0.1);
    g.fillStyle = "rgba(0,0,0,0.35)"; for (const x of [-0.07, 0.03]) g.fillRect(c + s * x, c - s * 0.28, s * 0.04, s * 0.5);
  } else if (name === "Apex") {                                               // two rising peaks, one inside the other
    g.lineWidth = s * 0.12;
    g.beginPath(); g.moveTo(c - s * 0.42, c + s * 0.2); g.lineTo(c, c - s * 0.38); g.lineTo(c + s * 0.42, c + s * 0.2); g.stroke();
    g.beginPath(); g.moveTo(c - s * 0.24, c + s * 0.3); g.lineTo(c, c - s * 0.02); g.lineTo(c + s * 0.24, c + s * 0.3); g.stroke();
  } else if (name === "Valkyrie") {                                           // a spread wing of five feathers
    for (let i = 0; i < 6; i++) {
      const a = -0.12 - i * 0.24, len = s * (1.0 - i * 0.1);
      g.save(); g.translate(c - s * 0.45, c + s * 0.22); g.rotate(a);
      g.beginPath(); g.ellipse(len / 2, 0, len / 2, s * 0.07, 0, 0, Math.PI * 2); g.fill(); g.restore();
    }
    g.beginPath(); g.arc(c - s * 0.45, c + s * 0.22, s * 0.12, 0, Math.PI * 2); g.fill();
  } else if (name === "Phoenix") {                                            // a bird rising with its wings up, flames below
    g.fillStyle = "#ff5a1f";                                                    // flames
    for (const [x, h] of [[-0.2, 0.3], [0, 0.42], [0.2, 0.3]]) {
      g.beginPath(); g.moveTo(c + s * (x - 0.1), c + s * 0.42);
      g.quadraticCurveTo(c + s * (x - 0.12), c + s * (0.42 - h * 0.6), c + s * x, c + s * (0.42 - h));
      g.quadraticCurveTo(c + s * (x + 0.12), c + s * (0.42 - h * 0.6), c + s * (x + 0.1), c + s * 0.42); g.fill();
    }
    g.fillStyle = col;
    for (const side of [-1, 1]) {                                               // wings
      g.beginPath(); g.moveTo(c, c);
      g.quadraticCurveTo(c + side * s * 0.25, c - s * 0.05, c + side * s * 0.48, c - s * 0.42);
      g.quadraticCurveTo(c + side * s * 0.36, c - s * 0.08, c + side * s * 0.1, c + s * 0.1); g.closePath(); g.fill();
    }
    g.beginPath(); g.ellipse(c, c + s * 0.02, s * 0.07, s * 0.17, 0, 0, Math.PI * 2); g.fill();     // body
    g.beginPath(); g.arc(c, c - s * 0.2, s * 0.07, 0, Math.PI * 2); g.fill();                        // head
  } else if (name === "Orion") {                                              // the constellation: shoulders, belt, feet
    const stars = [[-0.3, -0.42], [0.28, -0.36], [-0.12, -0.02], [0, 0.02], [0.12, 0.06], [-0.26, 0.4], [0.32, 0.38]];
    g.lineWidth = s * 0.025; g.globalAlpha = 0.55; g.beginPath();
    for (const [a, b] of [[0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6]]) { g.moveTo(c + stars[a][0] * s, c + stars[a][1] * s); g.lineTo(c + stars[b][0] * s, c + stars[b][1] * s); }
    g.stroke(); g.globalAlpha = 1;
    stars.forEach(([x, y], i) => {
      const r = s * (i >= 2 && i <= 4 ? 0.06 : 0.075);
      g.beginPath(); for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr = k % 2 ? r * 0.4 : r; g.lineTo(c + x * s + Math.cos(a) * rr, c + y * s + Math.sin(a) * rr); } g.fill();
    });
  } else {                                                                     // Python: a thick coil
    g.lineWidth = s * 0.15;
    g.beginPath();
    for (let a = 0; a <= Math.PI * 3.3; a += 0.05) { const r = s * (0.08 + a * 0.034); const x = c + Math.cos(a) * r, y = c + Math.sin(a) * r; a ? g.lineTo(x, y) : g.moveTo(x, y); }
    g.stroke();
    const a = Math.PI * 3.3, r = s * (0.08 + a * 0.034);
    g.beginPath(); g.ellipse(c + Math.cos(a) * r, c + Math.sin(a) * r, s * 0.12, s * 0.09, a + Math.PI / 2, 0, Math.PI * 2); g.fill();
  }
}

/** An emblem as a square canvas with a clear background. */
export function drawBadge(name, size = 512, read = false) {      // read: it is read back at once, so it is drawn in ordinary memory; asking the graphics chip for it would wait for everything the chip still has to do
  const st = STYLE[name] || STYLE.Viper;
  const cv = document.createElement("canvas"); cv.width = cv.height = size;
  const g = cv.getContext("2d", read ? { willReadFrequently: true } : undefined), c = size / 2, R = size * 0.47;
  // metal rim with a light edge, then the dark field
  outline(g, st.shape, c, R);
  const rim = g.createLinearGradient(0, 0, size, size); rim.addColorStop(0, st.rim); rim.addColorStop(0.5, st.rim2); rim.addColorStop(1, st.rim);
  g.fillStyle = rim; g.fill();
  outline(g, st.shape, c, R * 0.86);
  const field = g.createRadialGradient(c, c * 0.8, 0, c, c, R); field.addColorStop(0, "#2a2a2e"); field.addColorStop(1, st.field);
  g.fillStyle = field; g.fill();
  g.save(); outline(g, st.shape, c, R * 0.86); g.clip();
  g.translate(0, -size * 0.06);                                                // the snake sits above the name
  art(g, name, c, size * 0.36, st.art);
  g.restore();
  // the name across the lower part
  const word = name.toUpperCase();
  let fs = size * 0.13; g.font = `900 italic ${fs}px system-ui, sans-serif`;
  const maxW = size * ({ diamond: 0.5, triangle: 0.56, shield2: 0.6 }[st.shape] ?? 0.66);
  while (g.measureText(word).width > maxW && fs > 8) { fs -= 2; g.font = `900 italic ${fs}px system-ui, sans-serif`; }
  g.textAlign = "center"; g.textBaseline = "middle";
  const y = c + R * ({ shield: 0.5, diamond: 0.48, wing: 0.42, triangle: 0.56, shield2: 0.5 }[st.shape] ?? 0.6);
  g.lineWidth = fs * 0.22; g.strokeStyle = "rgba(0,0,0,0.85)"; g.strokeText(word, c, y);
  g.fillStyle = st.word; g.fillText(word, c, y);
  return cv;
}

/** A small picture of an emblem for menus. */
const urls = {};
export const badgeURL = (name) => (urls[name] ||= drawBadge(name, 96, true).toDataURL());
