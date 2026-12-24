# Roam Free Ride

An endless, calm driving game in the browser (Three.js) with two ways to ride: **Free Ride** (no goals, just drive) and **Journey** (a gentle, pressure-free travel mode). Drive a supercar through ten landscapes — pine forest, lakeside, a hill village, a coast road, a desert canyon, a snowy pass, autumn woods, highland moor, savanna and an island causeway — in changing weather, from dusk into night. No finish line: just drive.

## Play

You need [Node.js](https://nodejs.org). In this folder:

```
node serve.js
```

Then open **http://127.0.0.1:8765** in Chrome, Edge or Firefox, press **Play Roam Free Ride**. When the game has loaded, you are on the road at once, in a free ride. The Settings button (top right) opens the menu: Journey, Private drive, Road race, Time trial, another car and all the settings.

To play on a phone or tablet on the same Wi-Fi, start it with `node serve.js --lan` and open the address it prints. Touch screens get pedals and a steering wheel, two arrows, a slider or tilt steering (Settings → Touch, with short, normal or long travel); game controllers work too.

The page needs the internet once to load the Three.js engine from a CDN.

## Controls

| Key | Action |
|---|---|
| W / ↑ | Accelerate |
| S / ↓ | Brake, then reverse |
| A D / ← → | Steer |
| Space | Handbrake |
| C, 1–7 | Change camera (chase, far, bonnet, bumper, driver's seat, cinematic, free orbit) |
| Drag, Q / E / B | Look around, look left / right / back |
| T, then X / Z | Manual gears, shift up / down |
| L · , . / · G | Headlights: low, high, off · indicators and hazards · horn |
| U · I · V | Open or shut the doors · bonnet · boot, when stopped (touch: DOOR) |
| Y | Wipers: automatic in rain / on / off |
| O | Photo mode (Enter saves a picture) |
| H · N · M · P | Hide the dashboard · music · sound · camera effects |
| R | Back on the road |
| K | Repair a wrecked or dented car, right where you are (touch: FIX; controller: d-pad left) |
| J | Journey mode: open the Atlas (touch: ATLAS; controller: d-pad right) |
| Esc | Menu: car, colour, landscape, weather, time of day, resolution and more |

## Features

- Ten landscapes with their own land, light, water, trees, flowers and wildlife (foxes), blending into one another — drive them all in turn or pick one
- Six weathers (clear, cloudy, rain, thunderstorm, snowfall, fog), random or per landscape, with wet roads, less grip, spray, settling snow, wind and lightning
- Rocky mountain ranges with forests climbing their slopes, waterfalls falling into rivers, village fountains
- **Free Ride** — every car and colour, no goals; **Journey** — find viewpoints and rare skies (rainbows, northern lights, shooting stars), answer postcard requests, read letters from a fictional cartographer, earn Miles, ranks and a daily route, and unlock cars and colours. No timers, no penalties
- A six-lane road, three lanes each way, with iron barriers on both sides: scraping one dents the car but never wrecks it. Every landscape has tunnels, and oncoming cars are spaced well apart
- Crashes in both modes: trees, rocks, houses and lamps are solid. A hard hit wrecks the car, a head-on with oncoming traffic wrecks both, a bump into slower traffic only dents. Traffic never drives into you or each other. **K** repairs and carries on in the same place
- Ten cars — **Viper, Venom, Cobra, Python, Mamba, Apex, Valkyrie, Phoenix, Orion, Titan** — each with its own emblem (drawn in code) and number plate. In Journey the Viper is free and the rest are earned with Miles. Two more, a McLaren 620R and a Shelby Daytona Coupe, are free from the start
- Twenty more cars built for this game in Blender — **Maelstrom, Leviathan, Behemoth, Seabreeze, Hammerhead, Thunderjack, Blackout, Ronin, Kitsune, Raiden, Shinobi, Wyvern, Nimbus, Fenrir, Tesseract, Levanter, Hydra, Quasar, Nemesis, Minotaur** — each its own design with its own emblem and plate; a car's file is fetched only when you pick it (`crafted.js`)
- Supercars with working wheels, steering wheel, mirrors, 7-speed gearbox, head, tail, brake and reverse lights, indicators and horn; live dials with an odometer for each car, a centre screen with a map of the road ahead (where the car has one), and doors, bonnet, boot and wipers that move where the model has them as separate parts
- **Garage** — every car in daylight, turn and zoom it, open its doors, bonnet and boot, paint it in any of the colours and give it a glossy, metallic or carbon-fibre finish; "Factory" always brings back the original
- **Driver's gloves** (black, tan or red) hold and turn the wheel in the driver's seat (`gloves.js`), and a **crash camera** circles the wreck until you repair it; both in Settings → View
- The Garage lists each car's top speed, sprint, **power and weight** (`carfacts.js`)
- **Time trial**, alone or with one rival beside you, **road race** against the other cars, and **private drive** — share a link, join while the game is still loading, talk to each other and drive or race on the same road (`race.js`, `net.js`, `voice.js`)
- **Route map** with the height of the road, tunnels and ten scenic places to start from, a saved drive, and photo mode with lens and focus
- Golden and blue hour, light shafts, height fog, soft shadows, wet reflections, moving water and glowing lamps (`effects.js`), scaled to the picture quality you choose
- Nothing stands on the road: animals and scenery stay behind the barriers. On every map 100 animals roam behind the barriers where the driver can see them: the whitetail deer and foxes, or your own animals if you add them in `models/my-animals`
- Settings for frame limit, handling, controller vibration and music
- Loading pictures of every car and landscape, captured in the game itself: 3840×2160 on large screens, 1920×1080 on phones (`slides/`, `slides/hd/`)
- Dusk, late dusk and night; five resolution settings; low graphics memory mode for laptops and phones

## What is and isn't in this repository

Only the files the normal version needs are here. Not included:

- **The full-detail models** (about 2.4 GB) and 4K textures — too big for GitHub. The "Full detail" setting only appears when they are present.
- **The Ferrari 458 model** — its original page is gone and its licence could not be confirmed, so it is not used or published.

The McLaren 620R and Shelby Daytona Coupe models are licensed **CC BY-NC 4.0**: they may be shared with credit, but not used commercially. Remove `models/my-cars/shared.json` and the two car folders before any commercial use.

You can add your own cars: see `Roam Free Ride/models/my-cars/README.txt`.

## Updating the website

Edit the files in `Roam Free Ride` and push to `main`. Vercel then runs `build.js`, which puts a shortened, scrambled copy of the code in `dist/` and publishes that; the readable code stays here. Never edit `dist/`. If a build fails, the website keeps the last working version.

Files ending in `-first` are lighter copies of the heaviest ones: the game opens with them and fetches the full ones right after. The scenery is loaded from small packed files in `Roam Free Ride/models/packed`, made from the originals in `models/lite`, `models/polyhaven`, `models/Textures` and `models/sky`. After changing one of those originals, run `node tools/pack.js`, open the address it needs (http://127.0.0.1:8774/) until it says done, and commit the packed files too.

To play on your own computer nothing changes: `node serve.js`. To try the website's copy of the code first: `npm ci --ignore-scripts`, then `node build.js --code`.

## Copyright

The game's own code, design, text, emblems and loading pictures are © 2026 harshitbxrr-oss, all rights reserved: see `LICENSE`. The 3D models and libraries by other people keep their own licences.

## Credits

3D models: Poly Haven (CC0), "Realistic Cars" and "Premium Vehicles" by vinish.dev (CC BY 4.0), the "Free Concept Car 004" by Unity Fan (public domain, via the Khronos glTF Sample Assets), the Khronos glTF sample fox (CC0 / CC BY 4.0), "Mclaren 620R" and "Shelby Cobra Daytona Coupe" by Chaser-fan (CC BY-NC 4.0). The twenty cars built for this game are adapted from the vinish.dev models and the concept car. Full list and licences in `Roam Free Ride/models/CREDITS.txt`. The car emblems are original artwork drawn in code (`badges.js`).
