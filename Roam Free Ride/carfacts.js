// Power (hp) and weight (kg) shown in the Garage. For the real cars these are published figures; null means the maker has given none.
// Body-kit cars show the standard car's figures. For the game's own cars the weight is ours and the power follows from how they drive.
const REAL = {
  "Corvette C1": [275, 1397], "Corvette Sting Ray 427": [435, 1524], "Buick GSX": [360, 1616], "Buick Regal GNX": [276, 1608],
  "Bugatti Veyron 16.4": [987, 1888], "Pagani Zonda R": [750, 1070], "Veyron Super Sport": [1184, 1838], "Ajlani Drakuma": [1200, null],
  "GR Supra A91-CF": [382, 1542], "Kuhl Supra 90R-GTWR": [382, 1542], "Kuhl Racing GR Supra": [382, 1542], "GR Supra ADRO": [382, 1542],
  "Lotus Evija X": [2011, null], "Tushek Aeon E": [2500, 1600], "Tushek Aeon R": [null, null], "Koenigsegg Jesko Attack": [1280, 1420],
  "Lamborghini Aventador": [691, 1903], "Lamborghini Terzo Millennio": [null, null], "McLaren 620R": [611, 1386], "Pagani Huayra BC": [750, 1218],
  "Pininfarina H2 Speed": [653, 1420], "Shelby Daytona Coupe": [385, 1045],
};
const KG = {
  Viper: 1390, Venom: 1420, Cobra: 1640, Python: 1720, Mamba: 1440, Apex: 1340, Valkyrie: 1360, Phoenix: 1510, Orion: 1760, Titan: 1890,
  Maelstrom: 1190, Leviathan: 1950, Behemoth: 1870, Seabreeze: 1410, Hammerhead: 1540, Thunderjack: 1700, Blackout: 1610, Ronin: 1500, Kitsune: 1520, Raiden: 1290,
  Shinobi: 1490, Wyvern: 1460, Nimbus: 1680, Fenrir: 1230, Tesseract: 1810, Levanter: 1280, Hydra: 1120, Quasar: 1650, Nemesis: 1210, Minotaur: 1575,
  Vajra: 1180, Agni: 1520, Garuda: 1920, Toofan: 1390, Bijli: 1690, Rudra: 1440, Airavat: 1990, Shesha: 1260, Trishul: 1360, Tarkash: 1470, Zephyrion: 1430, Obsidia: 1330, Novastrike: 1050, Ghostwing: 1440, Skyrazor: 1410, Nightfall: 1690, Ravager: 1370, Halcyon: 1590, Stormglass: 1720, Ironclad: 1780,
};
/** What the Garage says about a car: { power, weight } as text. */
export function powerAndWeight(c, imperial) {
  const kg = KG[c.name], [hp, w] = c.user ? REAL[c.name] || [null, null] : kg ? [Math.round(kg * c.acc * c.max / 31900) * 10, kg] : [null, null], n = (v) => v.toLocaleString("en-US");
  return { power: hp ? n(hp) + " hp" : "Not published", weight: w ? (imperial ? n(Math.round(w * 2.20462)) + " lb" : n(w) + " kg") : "Not published" };
}
