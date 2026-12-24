// Every landscape has a tunnel of its own: its walls, its painted vault, its stone, its water and its lights.
// The pictures (models/tunnels) are drawn by tools/tunnel-art.js; a tunnel's own is fetched when its hill comes up on the horizon.
import * as THREE from "three";

/* vault: from the wall up to the crown · line, up: the light along the water and the small lamps · fat: how thick the ribs are · every: a rib at every so many bays */
const LOOKS = {
  "Pine Forest": { vault: ["#4d7a4a", "#20502f", "#0d2a1c"], stone: "#8a6a48", glow: "#ffcf8a", line: [2.6, 2.9, 0.9], up: [5, 3.6, 1.6], water: ["#1b6a55", "160,235,190", "#9affc8"], fat: 0.7, falls: 1 },
  Lakeside: { vault: ["#2f6f8f", "#1d4478", "#101f4d"], stone: "#ffffff", glow: "#ffd9a6", line: [0.7, 3.2, 3.4], up: [5, 3.4, 1.7], water: ["#0f6f7c", "150,235,235", "#8ff4ff"], fat: 1, falls: 1 },
  "Hill Village": { vault: ["#f6e3c0", "#f0cf9a", "#e2a56a"], stone: "#ffdcb4", glow: "#ffd9a6", line: [3.6, 2.4, 1.0], up: [5.4, 3.2, 1.3], water: ["#2b7f8c", "190,240,240", "#b0f4ff"], fat: 1.3, falls: 1 },
  "Coast Road": { vault: ["#cfeaf5", "#7cc2e6", "#2f86c4"], stone: "#f7fbff", glow: "#e8f4ff", line: [0.6, 2.4, 4.2], up: [3.6, 4.0, 4.6], water: ["#1477a8", "200,244,255", "#8fd8ff"], fat: 0.8, falls: 1 },
  "Desert Canyon": { vault: ["#ffcf7a", "#ee8a4a", "#8c3350"], stone: "#ffc489", glow: "#ffb870", line: [4.2, 2.0, 0.6], up: [6, 3.0, 0.9], water: ["#1f8f86", "190,250,225", "#a0ffe0"], fat: 1.7, falls: 0 },
  "Snowy Pass": { vault: ["#8fc7e6", "#2b5f9a", "#0b1f48"], stone: "#cfe8ff", glow: "#bfe4ff", line: [1.4, 2.8, 4.8], up: [2.6, 4.0, 5.4], water: ["#5fb4d8", "240,252,255", "#c4f0ff"], fat: 1.1, falls: 1 },
  "Autumn Woods": { vault: ["#f3b765", "#c4622d", "#5e2222"], stone: "#d99a6a", glow: "#ffc98a", line: [4.4, 1.7, 0.4], up: [6, 3.0, 1.0], water: ["#2f6a5e", "230,220,160", "#ffe2a0"], fat: 1, falls: 1 },
  "Highland Moor": { vault: ["#8d7fae", "#4a4580", "#1c1c44"], stone: "#a9adb8", glow: "#d8d4ff", line: [2.6, 1.5, 4.4], up: [4.2, 3.4, 4.8], water: ["#3d5f86", "205,215,245", "#c0ccff"], fat: 1.5, falls: 1 },
  Savanna: { vault: ["#ffd873", "#f59a3a", "#b8442e"], stone: "#d69a5c", glow: "#ffc070", line: [4.6, 2.8, 0.5], up: [6, 3.4, 1.0], water: ["#3a8a6c", "225,245,190", "#d4ffb0"], fat: 1.4, falls: 0 },
  "Island Causeway": { vault: ["#3fd0d0", "#1487b8", "#0a3f7e"], stone: "#fff0d8", glow: "#bff4ff", line: [0.5, 4.2, 3.4], up: [2.2, 4.8, 4.6], water: ["#12a0a8", "210,255,245", "#8affea"], fat: 0.7, falls: 1 },
};

/** The surfaces of one landscape's tunnel, made the first time it is wanted. */
const made = new Map();
export function tunnelLook(name, { rng, stone, sheltered, small, from }) {
  const N = LOOKS[name] ? name : "Lakeside"; if (made.has(N)) return made.get(N);
  const L = LOOKS[N], r = rng(77);
  const t = new THREE.Texture(); t.flipY = false; t.wrapS = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8;
  const wall = new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, color: L.vault[1], emissive: "#ffe9cf", emissiveIntensity: 0.34, roughness: N === "Snowy Pass" ? 0.22 : 0.42, envMapIntensity: 0.3, side: THREE.DoubleSide });
  const rib = stone.clone(); Object.assign(rib, { side: THREE.DoubleSide, envMapIntensity: 0.45, emissiveMap: stone.map, emissiveIntensity: 0.3 }); rib.emissive.set(L.glow); rib.color.set(L.stone).multiplyScalar(1.5);
  const f = document.createElement("canvas"); f.width = 128; f.height = 256; const y = f.getContext("2d"); y.fillStyle = L.water[0]; y.fillRect(0, 0, 128, 256);
  for (let k = 0; k < 90; k++) { const a = r() * 128, b = r() * 256, l = 20 + r() * 70; y.strokeStyle = r() < 0.6 ? `rgba(${L.water[1]},.4)` : "rgba(4,50,70,.45)"; y.lineWidth = 1 + r() * 3; const e = 8 * r(), h = 8 * r(); for (const d of [-256, 0, 256]) { y.beginPath(); y.moveTo(a, b + d); y.bezierCurveTo(a + e, b + d + l / 3, a - h, b + d + l * 0.66, a, b + d + l); y.stroke(); } }
  const s = new THREE.CanvasTexture(f); s.wrapS = s.wrapT = THREE.RepeatWrapping; s.colorSpace = THREE.SRGBColorSpace; s.anisotropy = 8;
  const water = new THREE.MeshStandardMaterial({ map: s, emissiveMap: s, emissive: L.water[2], emissiveIntensity: 0.55, roughness: 0.1, envMapIntensity: 0.8, side: THREE.DoubleSide });
  sheltered(wall, rib, water);
  const look = { name: N, wall, rib, water, line: new THREE.MeshBasicMaterial({ color: new THREE.Color(...L.line), side: THREE.DoubleSide }), up: new THREE.MeshBasicMaterial({ color: new THREE.Color(...L.up) }), fat: L.fat, falls: !!L.falls };
  made.set(N, look);
  const bring = (tries) => fetch(from + "tunnels/" + N.toLowerCase().replace(/ /g, "-") + ".webp").then((a) => { if (!a.ok) throw new Error(a.status); return a.blob(); })
    .then((b) => createImageBitmap(b, { imageOrientation: "flipY", premultiplyAlpha: "none", colorSpaceConversion: "none", ...(small ? { resizeWidth: 512, resizeHeight: 512, resizeQuality: "high" } : {}) }))
    .then((im) => { t.image = im; t.needsUpdate = true; wall.color.set("#ffffff"); }).catch(() => { if (tries) setTimeout(bring, 5000, tries - 1); });
  bring(5); return look;
}
/** The water runs. */
export function flowTunnels(t) { for (const l of made.values()) l.water.map.offset.y = (t * 0.0005) % 1; }
/** A lit-up name for a tunnel, for the map and the list of what comes next. */
export const TUNNEL_NAMES = { "Pine Forest": "Forest Tunnel", Lakeside: "Star Tunnel", "Hill Village": "Garland Tunnel", "Coast Road": "Sea Tunnel", "Desert Canyon": "Caravan Tunnel", "Snowy Pass": "Aurora Tunnel", "Autumn Woods": "Maple Tunnel", "Highland Moor": "Moonlight Tunnel", Savanna: "Sunset Tunnel", "Island Causeway": "Reef Tunnel" };
