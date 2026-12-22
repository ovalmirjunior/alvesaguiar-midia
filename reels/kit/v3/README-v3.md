# Desk kit v3

The approved bar scene (table stand, glass of water with ice, paper bill, pen, wooden table, path tracer) cut into modules.
A new Reel changes texts, marks, positions, camera and timing. The look stays.

## Modules
| File | What it holds |
|---|---|
| `kit.js` | entry for a page: scene, parts, marks, light, time and print helpers; the shader text and `compose` stay internal |
| `core/engine.js` | `createScene`, renderer, sample loop, denoise, bloom, post, `boxes(t)`, `look(target, dist, pitch, yaw)` |
| `core/glsl.js` | shared shader text: random numbers, hits, lights, environment, path loop, DEN, POST, BLUR, WOOD, FINE |
| `core/compose.js` | builds the fragment shader from the parts of the scene; an absent part adds nothing |
| `core/timing.js` | `sat`, `ss`, `lerp`, `rng`, `D2R` |
| `core/print.js` | canvas helpers: fibres, speck, spaced text, size fitting, thermal unevenness |
| `parts/table.js` | `table()` |
| `parts/stand.js` | `stand({ name, lines, accent, pos, paper, ink, frame })` |
| `parts/glass.js` | `glass({ pos, ice, condensation })`; leave it out of `parts` for no glass |
| `parts/sheet.js` | `sheet({ name, rows, size, lines, align, x0, x1, fontSize, lead, stretch, pose, marks, inkColor, highlightColor, textColor, seed })` |
| `parts/pen.js` | `pen({ pose: t => [tip, direction] })`; the direction is a unit vector from the tip to the back end |
| `parts/marks.js` | `ellipse`, `strike`, `highlight`, each `({ on, k: t => 0..1 })`, each with `tip(k)` |
| `light/bar.js` | `bar({ pool: [x, z] })`: the approved background picture and the two lights |
| `demo/` | the approved 6 s scene |
| `demo2/` | 4 s scene: law sheet, highlight, second sheet, strike |
| `tools/render3.js` | render tool |

## How a Reel starts
1. Copy `demo2/` (or `demo/`) to the Reel folder. `index.html` keeps the fonts and the import map (`three`, `kit3/`).
2. In `main.js`, build the scene. Every animated value is your function of `t` (seeded random only, no clock, no state between frames).

```js
const scene = await createScene({ light: bar(), parts: [table(), sheet({...}), pen({ pose })],
  camera: t => ({ P, f, r, u, focus, ap }), samples: 36, denoise: t => 1, exposure: 1.5 });
scene.run({ dur: 4, hero: [{ t: 3.6, names: ['bill.total'] }] });
```
- `createScene` returns `{ setT, boxes, run, shader, samples }`. `run` sets `window.DUR`, `HERO`, `setT`, `boxes`, then `READY`.
- Units are cm. The table is the plane y = 0; +z goes to the camera side.
- Camera: `look(target, dist, pitch, yaw)` takes a `V(x, y, z)`, cm, degrees and degrees, and gives `{ P, f, r, u }`. Add `focus` (distance of the sharp plane) and `ap` (radius of the lens), both in cm; without them the scene stops with an error.
- Sheet layout: `size` is `[width, length]`; `lines` holds the `y` of each dashed line in cm; `x0` and `x1` are the left and the right edge of the text in cm, inside the paper (`x0` is .66 and `x1` leaves the same margin, unless given); `align` is `'left'` or `'center'`, and `'center'` moves only rows without a right-hand value; `stretch` makes the letters taller (1.2 unless given).
- Sheet rows: `{ name, l, r, size, wl, wr, y }`. `l` is the left text and `r` the right-hand value, with the weights `wl` and `wr` (400 unless given). `y` is the baseline in cm from the top; `size` is a factor of `fontSize` (px at 170 px/cm), 1 unless given. `lead` names the row that sets the common size. A row that is too wide shrinks until it fits, with .56 cm between `l` and `r`; a row that does not fit at 8 px, or at its own size when that is smaller, stops the scene with an error. So does a `lead` that names no row, and a row whose `y` is missing or outside the paper.
- Stand lines: `{ name, text, size, y, weight, family, spacing }`; `y` is the baseline. `size` and `y` are required, and a `y` outside the card stops the scene with an error; `weight` is 700, `family` is HG and `spacing` is 0 unless given. `accent` is `{ y, w, h, color }`, with `y` at its top edge, or null for no line; without `accent`, the card gets the amber line of the demo. `size`, `y`, `spacing`, `w` and `h` are px at 160 px/cm on the card of 9 x 12.3 cm (1440 x 1968 px). `pos` is `[x, z]` in cm.
- Sheet pose: `t => ({ x, y, z, a, c: [curlFar, curlNear, flutter, phase], on })`; `a` is the turn in radians. A missing number stops the scene with an error. With `on: false` the sheet is not drawn and has no boxes.
- Mark `on`: `'row'`, `'row.r'` (right-hand value) or `{ row, text }`, where `text` is a piece of the left text. A mark belongs to one sheet: make a new mark for each sheet, or the scene stops with an error. After `createScene`, `sheet.box(on)` gives the box in sheet cm, `sheet.point(pose, x, y)` and `sheet.at(t, x, y)` give the world point. For the pen: `bill.point(pose, ...mark.tip(k))`.
- `denoise(t)`: 1 keeps the most detail (near the paper), 0 smooths more (far view, as in the demo opening).
- Names for `boxes` and `HERO`: `<stand name>.<line name>`, `<sheet name>.<row name>`; without a name, a line or a row uses its number from 0. `0` and `'0'` are the same name. Two equal names, also across two parts, stop the scene with an error, and so does a row named `x.r` beside a row `x` with a right-hand value.
- `?q=draft` uses 9 samples; `?n=` sets a count of 1 or more; `?e=` sets the exposure.

## Render
```
NODE_PATH=<dir with playwright> node tools/render3.js <page> <new folder> (--times 0,3.2 | --all | --range a:b | --order | --boxes) --shared <folder with vendor/ and assets/>
```
`--shared` defaults to the parent folder of `v3`. A run stops after 900 s; a whole Reel needs more: pass `--limit <seconds>`; the limit includes the encoding. `--query q=draft` goes to the page. `--range a:b` writes frames a to b-1 as jpg with absolute numbers and no clip. At the end the tool prints one JSON line: `ok: true` with exit code 0, or `ok: false` with another exit code. A scene that stops with an error ends the run at once. `--boxes` prints the boxes of the names in `HERO`, at the hero times. Each run needs a new or empty folder; to resume, render the missing range to another folder, gather the jpg files and run `ffmpeg -framerate 24 -i %05d.jpg -c:v libx264 -crf 16 -pix_fmt yuv420p clip.mp4`.

## Limits
- One table, stand, glass and pen; at most two sheets.
- Paper: from 4 x 3 cm to A4 (21 x 29.7 cm). Each curl goes from 0 to 0.18 of the paper length, at most 2.5 cm; the flutter goes from 0 to 0.3 cm. Outside this, the scene stops with an error.
- A camera at rest looks down at a sheet with a pitch of 65 degrees or more. At a lower pitch, small gaps can open in a strong curl; a fast camera move hides them, as in the demo. No tool checks this: look at the stills. Paper larger than the approved bill keeps the corner lift of the bill.
- The stand (9 x 12.3 cm card) and the glass have a fixed size and do not turn. The stand faces +z.
- The table ends at z = -27 and z = 60, and at x = +-70. The background picture covers about 80 x 40 degrees towards -z.
- Rows do not wrap, and a long row can shrink below a legible size. Name each row in `HERO` and check `capPx` with `--boxes`.
- Fonts: the pages load HG in the weights 400 and 700, and NR in the weight 500. Sheet rows use HG. Another weight or family gives no error and other letter shapes.
- `boxes(t)` is the pinhole view: no occlusion, no refraction in the acrylic of the stand, no depth of field and no motion blur. The text must be in front of the camera.
- One ink colour and one highlight colour per sheet, both written `#RRGGBB`. The default ink is the approved pen ink.
- Two sheets that overlap need different heights (`pose().y`).
- The pen passes through other objects if the pose tells it to.
- `package.json` files only tell Node which files are modules.
