# Seu Lino in code, version 2 (reels/kit/lino-v2)

Version 2 is version 1 with new hands and new eyes. The character changes are in `model.js`, `shaders.js` and `character.js`. The render route, package name, README and `MANIFEST.sha256` also reflect the new version. Reels R9 and R10 keep `/kit/lino-v1/`.

Seu Lino, his armchair and his room, made only of code: no picture file and no take. The page of this folder is a test shot of 6.5 s. The frame at time t depends only on t.

## Files

| file | what it holds |
|---|---|
| `index.html`, `main.js` | the page: renderer, camera, light samples, motion blur; it sets `window.DUR`, `window.READY` and `window.setT(t)` |
| `timeline.js` | the test shot: `DUR` and `poseAt(t, t0)`, which returns pose numbers |
| `character.js` | `createCharacter(add, G, opt)`, which returns `{ root, apply }`; `POSE` (every pose number, with its meaning); `FACES` (sets of face muscles); `jawMove`; it also builds the glasses |
| `model.js` | the shapes: head, hair, clothes, sleeves, hands, chair, lace, curtain |
| `shaders.js` | skin, wool, cloth, hair, eyes, nails, and the final picture |
| `light.js`, `room.js`, `sdf.js` | the light of the shot, the room, the shape helpers |
| `tools/render.js` | the render tool |

## Render

`NODE_PATH=<dir with playwright> node tools/render.js <page folder> <new folder> (--times 0,2.5 | --all | --range a:b | --order)`

- The tool takes `vendor/` and `assets/` from the parent of this folder. `--shared <dir>` names another place.
- `--all` writes each frame as jpg and `clip.mp4` at 24 fps; it needs `/opt/homebrew/bin/ffmpeg`. `--range a:b` writes frames a to b-1 and no clip. `--order` renders four moments of the shot forward, in reverse, and in a third order on a fresh page, and compares the pictures.
- A run stops after 900 s, or after `--limit <seconds>`. Each run needs a new or empty folder.
- `--query` goes to the page: `q=draft` (drawn at half size into a picture of the full size, with fewer samples and coarser head, hair and hands), `n=<samples>` (44 without it, 16 with `q=draft`), `exp=<number>` (exposure, 0.60 without it), `zoom=<x>,<y>,<half width>` (a close view, in units), `face=<name of FACES>` (one fixed face), `faces=1` (second k shows face k), `pose=<JSON of pose numbers>` (one fixed pose).
- Quote the whole query in the shell. Inside a value, percent-encode `+`, `%`, `&` and `#`; percent-encode all of the JSON of `pose`. For example, `--query 'q=draft&pose=%7B%22smile%22%3A1e%2B0%7D'` fixes the smile at 1.

## Use in a Reel

1. Copy `index.html`, `main.js` and `timeline.js` to the folder of the Reel.
2. In the copies of `main.js` and `timeline.js`, change each import from `./<file>.js` to `/kit/lino-v2/<file>.js`. Keep the import of `./timeline.js` as it is.
3. Write the movement in the copy of `timeline.js`. `poseAt` returns only numbers that `POSE` names. A name that it leaves out keeps its value in `POSE`.
4. Render the folder of the Reel with `tools/render.js`.

## Rules of the code

- `apply(pose, lens, full)`: with `full` true it also builds the shape of the hands. With `full` false the hands keep the finger shape of the last full call and only move with the wrist. `main.js` makes one full call at the start of each frame.
- The lines of the hand stand in two places: `handLines()`, `VEINS` and `PALM` in `model.js`, and `crease()`, `veinM()` and `palmM()` in `shaders.js`. The page draws only the lines of `shaders.js`; the others serve a CPU preview that is not in this folder. Change both together.
- The form of a finger stands in `model.js`: `LOOK` and `LOOKT` (width, height and flatness along the bones), `CORNER` (radius of a bent joint), `table()` and `meet`. The thumb takes a wider way between two hand poses (`lerpPose`).
- `handMesh` in `model.js` gives each point of the hand the attribute `aO`: how closed the space over it is. `shaders.js` makes the skin darker and redder there, the line of contact between fingers.
- `edgeK()`, the age spots and the uneven tone of the hand stand only in `shaders.js`.
- The pose `point` folds the end joints more than in version 1 (48 degrees, before 34). A shot that was made for version 1 shows a slightly different fist.
- `kit_check.py` without an option checks its tool copies and the desk versions (`v1`, `v2` and later), not this folder. For this folder run `python3 -I reels/kit/tools/kit_check.py --version lino-v2`; it needs the `MANIFEST.sha256` that `--write-manifest lino-v2` writes.
- After the first published Reel that uses this folder, a change goes to a new folder `lino-v3`, a copy with the path `/kit/lino-v2/` changed in its `tools/render.js`.
