# Roam Free Ride

An endless, calm driving game in the browser (Three.js). Drive a supercar through ten landscapes — pine forest, lakeside, a hill village, a coast road, a desert canyon, a snowy pass, autumn woods, highland moor, savanna and an island causeway — in changing weather, from dusk into night. No finish line: just drive.

## Play

You need [Node.js](https://nodejs.org). In this folder:

```
node serve.js
```

Then open **http://127.0.0.1:8765** in Chrome, Edge or Firefox and press **Play Roam Free Ride**.

To play on a phone or tablet on the same Wi-Fi, start it with `node serve.js --lan` and open the address it prints. Touch screens get an on-screen steering wheel and pedals; game controllers work too.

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
| L · , . / · G | Headlights · indicators and hazards · horn |
| O | Photo mode (Enter saves a picture) |
| H · N · M · P | Hide the dashboard · music · sound · camera effects |
| R | Back on the road |
| Esc | Menu: car, colour, landscape, weather, time of day, resolution and more |

## Features

- Ten landscapes with their own land, light, water, trees, flowers and wildlife (foxes), blending into one another — drive them all in turn or pick one
- Six weathers (clear, cloudy, rain, thunderstorm, snowfall, fog), random or per landscape, with wet roads, less grip, spray, settling snow, wind and lightning
- Rocky mountain ranges with forests climbing their slopes, waterfalls falling into rivers, village fountains
- Supercars with working wheels, steering wheel, mirrors, instrument display, 7-speed gearbox, lights, indicators and horn
- Dusk, late dusk and night; five resolution settings; low graphics memory mode for laptops and phones

## What is and isn't in this repository

Only the files the normal version needs are here. Not included:

- **The full-detail models** (about 2.4 GB) and 4K textures — too big for GitHub. The "Full-detail version" link only appears when they are present.
- **The Ferrari 458 model** — its licence could not be confirmed, so it is kept out. The game starts with the other cars when it is missing.

You can add your own cars: see `Roam Free Ride/models/my-cars/README.txt`.

## Credits

3D models: Poly Haven (CC0), "Realistic Cars" by vinish.dev (CC BY 4.0), the Khronos glTF sample fox (CC0 / CC BY 4.0). Full list and licences in `Roam Free Ride/models/CREDITS.txt`.
