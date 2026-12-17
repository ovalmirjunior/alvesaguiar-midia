# lino-r8 · notepad proposal (moleskine style) · v1
Written 2026-12-16 by the orchestrator of the lino-r8 intent. The OP, 2026-12-15 13:32 -03: "colocar uma letra curisva, pauta e linhas.. como um carderninho de anotacoes moleskine ou algo do tipo. pode ficar para o proximo video."

## What is built (FACT)
- Bank insert reels/bank/inserts/i09-caderno-passos/: mesa.html (the lino-r7 i08d stage, shot and light) and caderno.js, a part derived from kit v2 parts/notepad.js (sha256 22bbf74e1909ddded393bd8c58e2697e4a7737f40257cdcf1fe2788c9ce95541) by scratch/lino-r8/tools/make_caderno.py in the Vision vault, plus one edit of the line width (at most 640 canvas px, so a line ends before the elastic band). KIT.pin: v2. Kit v1 and v2 are not changed.
- Look: a cream ruled page with grey rules, a black elastic band along the right edge, a black cover edge, navy ink in a cursive hand, the blue pen of the kit writing each line on its word.
- Lines (30 s option): "foto do carro", "guardar o ticket", "avisar o gerente". The 38 s option writes "aviso por escrito" as line 3; the 46 s option adds line 4 "B.O. se for furto".
- Two fonts, both macOS system fonts called by name at render time (no font file in the repo): A "Bradley Hand Bold" (default) and B "Snell Roundhand Bold".
- Preview: notepad/caderno-proposta.jpg (left: A at 3.0 s, the pen writing; middle: A at 5.0 s; right: B at 5.0 s). Render: kit tools/kit_render.js on the Mac (ANGLE Metal), errors [].

## Proposal for the OP (hold S)
1. Use the cursive notepad in R8 as the one insert (the three steps). Font A (more legible on a phone) or B (more cursive).
2. Later, a separate run may copy it into a new kit folder (kit/v3), as the HARD LIMITS of the R8 intent ask; that run needs a WRITES line for reels/kit/v3/. R8 does not make that folder.
- HYPOTHESIS: the macOS font licence allows a rendered video. If the OP prefers a font file with an open licence (SIL OFL), that needs a download, which is outside this run (no web read).
