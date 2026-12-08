# Scene bank · INSERTS · v1
Written 2026-12-07 by the orchestrator of requests/2026-12-07-lino-scenes.md (Vision vault). An insert is a realistic desk-kit object (kit v2 parts, read only, pinned by reels/kit/v2/MANIFEST.sha256 sha256 f7668823744784663424b840f692fde4ebe0076200287ad7572f039a9ab0047a). The insert carries the legible text; Flow scenes never do. Each insert page lives here, outside reels/kit/, with a KIT.pin file.

## Rules
- One labrig page per insert: inserts/<id>-<slug>/mesa.html (a 3D-only kit v2 page: `window.setT(t)`, `window.DUR`, `window.READY`, 1080x1920 at 24 fps, the frame at t depends only on t) and KIT.pin (`v2 <sha256 of kit/v2/MANIFEST.sha256>`).
- Render and checks (NODE_PATH=/Users/valmirjunior/dev/vjmecha/node_modules; run on the Mac, Chromium does not start in the Codex sandbox): kit/tools/kit_render.js, kit/v2/tools/kit_zones2.js (breaks 0), kit/tools/kit_order.js (equal true), kit/tools/kit_iconscan.js (0 pixels). Encode the frames with ffmpeg (h264, crf 14, yuv420p, 24 fps).
- Text on an object: Portuguese, no brand, no English word; every legal word or amount is reviewed by Sol for law and OAB before a Reel uses it.
- Safe zones on the frame: text at y 260 to 1700; x below 886 for y 940 to 1846; every text 34 px or more. Keep the object's text below y 560 when a Remotion card sits at y 268 to 530.

| id | object (kit part) | text on the object | page | used in |
|---|---|---|---|---|
| i01 | tablet, three rows (variant B; reels/2026-12-lino-hibrido/labrig/tablet3.js, a copy of kit/v2/parts/tablet.js) | "30/11: 1ª parcela", "20/12: o resto", "Contracheque" | reels/2026-12-lino-hibrido/labrig/mesa.html (10 s) | lino-13 variant B and the remount (cards A, B, C) |
| i02 | notepad and pen (kit/v2/parts/notepad.js) | "13º: 2.000", "− 1.000", "= 1.000" (U+2212; no "R$" so the three lines keep one size; the cards carry "R$") | inserts/i02-notepad-sum/mesa.html (16 s; page time = Reel time less 28.000 s in the remount: cut A 0 to 3.5 s, cut B 10.0 to 16.0 s) | lino-13 remount (n6, n8) |

## Ideas for later inserts (not built)
| id | object (kit part) | possible text | for |
|---|---|---|---|
| i03 | phone (kit/v2/parts/phone.js) | a date on a calendar screen | deadlines |
| i04 | slip (kit/v2/parts/slip.js) | a payslip line without amounts | salary topics |
| i05 | envelope (kit/v2/parts/envelope.js) | a notice title | letters, notices |
| i06 | laptop (kit/v2/parts/laptop.js) | a shop order screen | online purchases |
