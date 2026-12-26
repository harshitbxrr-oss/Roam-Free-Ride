// The cars built for this game in Blender. Each is its own design with its own name, emblem and number plate; the
// models they were shaped from are credited in models/CREDITS.txt. A car's file is fetched only when that car is picked.
import * as THREE from "three";

const car = (id, name, note, max, acc, turn, price, plate) => ({ id, model: id, name, note, max, acc, turn, price, plate });
// plate: where this car's number plate sits in the picture sheet its model carries (column, row), or null when the picture is one whole plate
const MID = [0, 1], GT = [1, 0], REAR = [0, 2], MUSCLE = [1, 5], R = [0, 5];
export const CRAFTED = [
  car("maelstrom", "Maelstrom", "Track V12 · spine fin", 91, 23, 1.75, 6800, MID),
  car("leviathan", "Leviathan", "Sixteen cylinders, two tones", 93, 21, 1.4, 7600, REAR),
  car("behemoth", "Behemoth", "Record-speed hypercar", 95, 22, 1.4, 9000, MID),
  car("seabreeze", "Seabreeze", "1950s seaside cruiser", 68, 14, 1.35, 900, GT),
  car("hammerhead", "Hammerhead", "1960s big-block fastback", 77, 18, 1.45, 1600, GT),
  car("thunderjack", "Thunderjack", "1970s muscle, loud & yellow", 76, 19, 1.35, 1400, MUSCLE),
  car("blackout", "Blackout", "1980s turbo menace", 78, 20, 1.45, 1900, MUSCLE),
  car("ronin", "Ronin", "Street coupe in carbon", 82, 20, 1.75, 2600, GT),
  car("kitsune", "Kitsune", "Widebody show car", 81, 20, 1.8, 2900, GT),
  car("raiden", "Raiden", "Time-attack racer", 84, 21, 1.9, 3400, GT),
  car("shinobi", "Shinobi", "Quiet satin aero coupe", 83, 20, 1.75, 3000, GT),
  car("wyvern", "Wyvern", "Long-nosed wedge", 87, 21, 1.6, 4600, null),
  car("nimbus", "Nimbus", "Silent electric glider", 82, 22, 1.55, 3600, null),
  car("fenrir", "Fenrir", "Huge downforce", 94, 23, 1.85, 8600, MID),
  car("tesseract", "Tesseract", "Electric, glowing seams", 90, 24, 1.7, 7200, MID),
  car("levanter", "Levanter", "Hand-built V12", 90, 22, 1.7, 7000, MID),
  car("hydra", "Hydra", "Endurance racer", 92, 22, 1.8, 7400, MID),
  car("quasar", "Quasar", "Electric track monster", 93, 25, 1.85, 8800, MID),
  car("nemesis", "Nemesis", "Rival racer", 88, 22, 1.8, 5400, null),
  car("minotaur", "Minotaur", "Raging V12 wedge", 89, 22, 1.6, 6200, MID),
  // twenty supercars, each with a body, steering wheel, emblem and instruments of its own
  car("vajra", "Vajra", "Record hunter with a visor screen", 94, 24, 1.85, 9200, MID),
  car("agni", "Agni", "Silver V12 wedge", 90, 23, 1.7, 7800, MID),
  car("garuda", "Garuda", "Sixteen cylinders, two tones", 95, 23, 1.45, 9600, REAR),
  car("toofan", "Toofan", "Wide-body street racer, tall ducktail", 93, 25, 2, 9000, GT),
  car("bijli", "Bijli", "Electric time-attack car, four-post wing", 95, 27, 1.75, 9800, MID),
  car("rudra", "Rudra", "1960s split-shoulder coupe, side pipes", 87, 22, 1.85, 6000, GT),
  car("airavat", "Airavat", "Dark weave over a red lower body", 94, 21, 1.4, 8800, REAR),
  car("shesha", "Shesha", "Orange beast with black jaws", 91, 24, 1.85, 8200, MID),
  car("trishul", "Trishul", "Olive wide-body, roof blade", 89, 23, 1.95, 7600, GT),
  car("tarkash", "Tarkash", "Amber wind-god, black bonnet", 90, 22, 1.7, 7200, MID),
  car("zephyrion", "Zephyrion", "Hydrogen racer, hollow flanks", 88, 22, 1.65, 6800, MID),
  car("obsidia", "Obsidia", "Graphite wedge, glowing gills", 91, 24, 1.8, 8400, MID),
  car("novastrike", "Novastrike", "Track V12 in black and gold", 95, 25, 1.95, 9900, MID),
  car("ghostwing", "Ghostwing", "Pearl coupe, double-bubble roof", 88, 22, 1.8, 6600, GT),
  car("skyrazor", "Skyrazor", "Electric-blue car of the future", 89, 22, 1.75, 6900, MID),
  car("nightfall", "Nightfall", "1980s square turbo coupe", 92, 23, 1.7, 8600, MUSCLE),
  car("ravager", "Ravager", "Black wide-body, race wing", 87, 23, 2, 6400, GT),
  car("halcyon", "Halcyon", "1950s grand coupe, chrome grille", 90, 20, 1.5, 7000, GT),
  car("stormglass", "Stormglass", "White and coral shell on black", 93, 26, 1.75, 9000, MID),
  car("ironclad", "Ironclad", "1970s muscle, black bonnet", 95, 23, 1.55, 9400, MUSCLE),
];
/* Two of the ten named cars have bodies built here too, so that no two cars share one. They stand in the list of cars in game.js. */
const NAMED = [car("mamba", "Mamba", "", 88, 22, 1.65, 0, MID), car("phoenix", "Phoenix", "", 85, 20, 1.55, 0, GT)];
const byId = new Map([...CRAFTED, ...NAMED].map((c, i) => [c.id, { ...c, number: 1127 + i * 389 }]));
export const isCrafted = (id) => byId.has(id);
export const craftedFile = (id) => (byId.has(id) ? `cars-crafted/${id}.glb` : undefined);

/** This car's own name and number on its plate, in place of the text printed in the model's picture. */
export function craftedPlate(old, id) {
  const c = byId.get(id), img = old.image;
  if (!img?.width) return old;
  const cv = document.createElement("canvas"); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext("2d"); g.drawImage(img, 0, 0);
  const [col, row] = c.plate || [0, 0], w = c.plate ? img.width / 2 : img.width, h = c.plate ? img.height / 8 : img.height, x = col * w, y = row * h;
  if (c.plate) { const px = g.getImageData(x + w * 0.05, y + h * 0.5, 1, 1).data; g.fillStyle = `rgb(${px[0]},${px[1]},${px[2]})`; g.fillRect(x + w * 0.035, y + h * 0.13, w * 0.93, h * 0.74); }
  else { g.fillStyle = "#f2f2ee"; g.fillRect(0, 0, w, h); g.strokeStyle = "#222"; g.lineWidth = h * 0.04; g.strokeRect(h * 0.04, h * 0.04, w - h * 0.08, h * 0.92); }
  const text = `${c.name.toUpperCase()} ${c.number}`;
  let fs = h * 0.62; const font = () => { g.font = `700 ${fs}px "Arial Narrow", Arial, sans-serif`; }; font();
  while (g.measureText(text).width > w * 0.86) { fs -= 1; font(); }
  g.fillStyle = "#111"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, x + w / 2, y + h * 0.54);
  const t = new THREE.CanvasTexture(cv);
  for (const k of ["flipY", "colorSpace", "wrapS", "wrapT", "channel"]) t[k] = old[k];
  t.anisotropy = 16;
  return t;
}
