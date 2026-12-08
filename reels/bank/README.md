# Scene bank · Seu Lino and João · README · v1
Written 2026-12-07 by the orchestrator of requests/2026-12-07-lino-scenes.md (Vision vault). The bank grows with each episode.

## Why (the OP, 2026-12-07, verbatim)
- 21:51 -03: "Acho que o ideal seria a gente criar algumas cenas para ficar usando no flow. Ficou estranho a parte estática e não dava pra saber se era o narrador ou seu Lino falando."
- Same message: "Acredito não precisem ficar aparecendo a cada 03 segundos, uns 6 a 9 segundos, fazendo expressões de acordo com o que está sendo falado, só para manter a atenção."
- Same message: "No iPad podemos mesclar com os equipamentos da mesa que já estão criados… podemos criar mais também, mas no estilo realista que está."
- 23:12 -03: "so deixar o jornal borrado" (Seu Lino's saved character holds a folded newspaper).

## Two kinds of material
1. Scenes (scenes/, INDEX.md): silent Flow clips of the characters. Flow draws the people only: no text, and every mouth stays closed, so under the narrator nobody seems to speak. The OP makes every clip by hand in Flow; no agent drives Flow.
2. Inserts (INSERTS.md): realistic desk-kit objects (tablet, notepad, phone, slip...) rendered from kit v2 parts. They carry the legible text. They live outside reels/kit/ (the kit stays pinned).

## Making a scene (the OP)
- Open the scene file, use its Flow settings, paste its PROMPT block as it is.
- Save the take as Flow gives it, never re-encoded: takes/<id>-t1.mp4 (a second take: <id>-t2.mp4; at most 2 takes per scene). Example: takes/s01-t1.mp4.
- Optional: one line per take in takes/LOG.md (id, take, model name if it is not Omni 1.2 Flash, anything odd you saw).

## Gate (the orchestrator, every take, before any use)
- The gate list is in each scene file (BG1 to BG8): mouth closed, no text, no contact, people, silence, one image, expression, a 5.0 s window.
- Evidence per take: a 1 fps sheet and a mouth crop sheet (6 fps) in the run's scratch folder of the Vision vault.
- A failed take is not patched by a new paid take without the OP. Repairs without a take: a crop or zoom, a later in point, a blur box over a readable newspaper.

## Using a scene in a Reel
- Under the narrator, one character scene lasts 5 to 9 s (the OP: "uns 6 a 9 segundos"); inserts sit between scenes.
- The clip sound is muted; the narration, the music bed and the effects carry the sound.
- A scene may be slowed to rate 0.75 at the lowest, never sped up.
- A scene may be reused in later Reels; INDEX.md "used in" lists each use.

## First use: the 13º Reel remount (lino-scenes, 2026-12-07)
- Scenes needed: s01, s02, s03, s04; s05 is a spare. 4 clips x 24 credits = 96 credits (5 clips: 120).
- Map (narrator lines of reels/2026-12-lino-hibrido/r2/script-50s.md): n2 over s01 (João worried, then listens); n4 and n5 over s02 (Seu Lino writes the sum); n6 over insert i02 (notepad, first line); n7 over s03 (João counts); n8 over insert i02 (notepad, last two lines); n9 over s04 (relief and nod). n1 and n3 keep the variant B tablet insert (i01) with cards B and C.
- When the takes are saved, the OP answers "cenas prontas" in the Claude Code session.
