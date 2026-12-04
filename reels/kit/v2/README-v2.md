# Desk kit v2 "Travelling" (README-v2.md)

KIT/VERSION and KIT/README.md are not changed by this build and still describe v1. This file describes v2 only. v1 is untouched (its MANIFEST.sha256 is still 6acc3a224a78a90ee52d1211a08c32eef9b5a1fb9146713c11dba9eb293adfbb).

## What changed from v1
- Camera (core/stage.js): pose `{tx, tz, ty, R, tilt, yaw, fov}`; `stage.shot(tx, tz, R, tilt, {ty, yaw, fov})`; a v1 shot `{tx, tz, dist, tilt}` still works (R = dist x 18.3). `camKey(t, shot, {tr, cut, ease})` blends every field with one easing; a move lasts at most 2.0 s (v1: 0.8). `creep(t0, t1, {dR, dyaw, dtx, dtz})`: linear offset from t0 to t1, held after t1, faded to 0 over the next keyed move. `createStage({lens})` sets the default fov (20).
- Depth of field (real): a depth pre-pass writes the view depth, the post pass blurs with a circle of confusion `min(maxC, aper x max(0, |z - zf| - band) / z)` (aper 60, maxC 16, band 0.6). `stage.focusKey(t, [x, y, z], {tr, aper, band})` blends the focus point over tr seconds ending at t; without a focus key there is no blur. `?dof=0` turns it off. `window.DOFINFO = {mode, aper, maxC, band}`.
- Desk: `createStage({mat, pad: {color, specular}, wood: {repeat}, keyGain, keyAngle})`; wood is always visible. `stage.lights.key`, `stage.lights.addSpot({pos, target, color, intensity, angle, penumbra})`, `stage.lights.gobo(bars)`.
- New modules: core/plate.js (`createPlate`), parts/props.js (`makeProps`), parts/slip.js (`createSlip`, `sawShape`, `tick`, `bars`). `window.CAMSTATE()` returns `{tx, tz, ty, R, dist, tilt, yaw, fov, dolly, creep, crane (always false), focus: {x, y, z, zf, aper, band}, desk_ok}`.
- tools/kit_zones2.js: the v2 safe-zone checker.

## Rules
| v1 rule | v2 rule | check |
|---|---|---|
| no wood, mat edge or seam after 0 s | wood, pad edge and seam may show; no desk edge and no horizon | `desk_ok` on every frame (kit_zones2 break `desk_edge`) |
| every camera move at most 0.8 s | a keyed move at most 2.0 s; creeps of any length | the stage throws; break `dolly_len` for a run of dolly frames over 48 |
| no 3D text while the camera cranes | 3D text may be in frame during a keyed move; checked at every other frame; a display lights only after its dolly ends | kit_zones2; the page keeps the display rule; break `dolly_share` over 35% dolly frames before end_t |
| every object on the black mat | objects on wood or pad; one desk, no cut | the scene plan; a `cut` key only at t = 0 |
| pan, then crane; seen from above | one blended move; tilt 36 to 48 degrees | none |
Kept: text at y 260 to 1700; x below 886 for y 940 to 1846; 34 px; the frame at t depends only on t; at most two ramps; objects arrive by sliding.

## Start a Reel on v2
1. Copy demo/mesa.html; its import map names `/kit/v2/`; write `KIT.pin` as `v2 <sha256 of v2/MANIFEST.sha256>`.
2. Stack the lanes front to back on one desk with world homes (`home: {x, z}`); place props with `makeProps(stage)`.
3. Keys: `camKey(0, A, {cut: true})`, then one dolly per beat (`tr` up to 2.0); optional `creep`; one `focusKey` per beat, the point at the middle of the hero (everything within `band` of its depth stays sharp).
4. Display rule: `power` on only after the dolly that brings it into frame ends, off before the next dolly starts.
5. Check (NODE_PATH=/Users/valmirjunior/dev/vjmecha/node_modules): kit_render.js, kit_order.js, kit_iconscan.js, `node v2/tools/kit_zones2.js <labrig> <out.json>`, `python3 -I tools/kit_check.py --version v2`. The manifest is written with scratch/reels-fds/tools/kit_manifest2.py (kit_check.py LOADS names only v1).
- Tablet (parts/tablet.js, `createTablet(stage, {home, yaw, ramp, rows, stylus})`): a generic slate in iPad-9-style proportions (even bezels, a round home button without an icon, space grey aluminium, soft-reflection glass, no brand) with a dark checklist screen; `power`, `row` (typed in with a caret), `check`; no brand, no word in the kit. Badge option: `createOverlays(stage, {badge: {cx, cy, d, opacity}})` places the round mark by centre, diameter and opacity (default: the v1 spot, 100 px, .6).
Component pages: `v2/test/component.html?c=travel|props|slip|none|phone|laptop|notepad|tablet|price|envelope`.

## Later (not built)
Leader lines and drawn strokes over the scene (core/callout.js), bevels and paper maps on the props, contact shadows under every prop, a texture set t2, a lamp shadow, a copy of the v2 checker in KIT/tools/, KIT/VERSION and KIT/README.md. Plane-formula depth of field fallback (not needed: the depth pre-pass works).
The demo page (demo/mesa.html) is a test page; its laptop framing is rough and its kit_zones2 result is reported, not gating.
