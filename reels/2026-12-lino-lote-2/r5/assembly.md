# seu-lino-lote-2 R5 · "O site adiou o presente" · assembly plan · v1 (for the build, after the Flow clips exist)
Written by the Fable subagent on 2026-12-02 for /Users/valmirjunior/dev/vision/scratch/seu-lino-lote-2/msgs/fable-pack.md (sha256 01a8735f5620478f534ce84faccbba00523d7d711f3f86322348c4f2a8820b4e). It follows script.md and shots.md of this folder. Model: /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote/r4/assembly.md, and the two files that say what the composition draws, both read in this run: /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote/remotion/src/ReelLote.tsx (191 lines) and remotion/src/timeline-r4-v2.json. Frame 1080x1920, 24 fps. Every time below is a planned value: after the clips exist, each time tied to a word moves to that word's Whisper start, as R4 did. Tags: FACT (seen in this run), HYPOTHESIS, OPINION.

## 1. Safe zones (style-bank.md pattern 6)
- Z1: text stays at y 260 to 1700.
- Z2: for y 940 to 1846, everything stays at x below 886 (the icon column).
- Z3, new in R5 (finding 5 of /Users/valmirjunior/dev/vision/scratch/seu-lino-lote/RPT-5.md): no top overlay sits on a head. Gate G9 of section 8 measures it on the clips.

## 2. Picture track
| segment | source | kind | in s | out s | frames | Reel start s | Reel end s |
|---|---|---|---|---|---|---|---|
| s1 | new Flow clip s1 | talk | 0.750 | 5.583 | 116 | 0.000 | 4.833 |
| s2 | new Flow clip s2 | talk | 0.750 | 5.583 | 116 | 4.833 | 9.667 |
| s3 | new Flow clip s3 | talk | 0.750 | 6.458 | 137 | 9.667 | 15.375 |
| s4 | new Flow clip s4 | talk | 0.750 | 6.833 | 146 | 15.375 | 21.458 |
| s5 | new Flow clip s5 | talk | 0.750 | 6.417 | 136 | 21.458 | 27.125 |
| end | rendered end card | card | 0.000 | 3.208 | 77 | 27.125 | 30.333 |
- Sum of s1 to s5: 651 frames, 27.125 s. With the end card: 728 frames, 30.333 s.
- Each clip: scale to 1080x1920 (lanczos), 24 fps, its own sound kept, as R4 (timeline-r4-v2.json: `src` "r4/work/static/sK.mp4"). Every copy stays under /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote-2/r5/.
- The in point is the first word's start less 0.15 s, on a frame; the out point is the last word's end plus 0.25 to 0.40 s, on a frame. s5 ends 0.50 s after its last word (section 4.2, the send-ask rule). No cut inside a line.
- The Reel starts 0.15 s before the first word of c1j, so the hook "O site adiou meu presente" is heard inside the first 2 s.
- No reused segment, no crop planned. FACT (timeline-r4-v2.json): R4 cropped s3 and s4 to remove bands; a crop enlarges the heads and takes headroom away, so in R5 a clip with bands is first a new take for the OP to decide, and a crop is the second choice.
- Build note. FACT (ReelLote.tsx line 5): the composition loads media with `require.context('../../', true, /^\.\/r[1-9]\d*\/work\/static\/.*\.(mp4|ttf|woff2)$/)`, so it finds only files under `<parent of remotion>/rN/work/static/`. The R5 files live in 2026-12-lino-lote-2/, and the brief forbids any change in 2026-12-lino-lote/. HYPOTHESIS: the build needs a copy of the Remotion project at /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote-2/remotion/ (new files), with the fonts in r5/work/static/fonts/. Root.tsx and the prep tools were not read in this run.

## 3. Voices and sound
- The voices are the sound of the clips (Flow saved voices). No TTS file, no narrator, no atempo.
| line | speaker | segment | planned Reel start s | planned Reel end s |
|---|---|---|---|---|
| c1j | João | s1 | 0.15 | 4.48 |
| c2j | João | s2 | 4.98 | 9.32 |
| c3l | Seu Lino | s3 | 9.82 | 15.02 |
| c4l | Seu Lino | s4 | 15.53 | 21.13 |
| c5j | João | s5 | 21.61 | 26.61 |
- Chain, as the R4 plan: per-clip RMS match, a very low room tone under the whole Reel, a short pop on each overlay entry (bubble, cross, card A, card B, cards C1, C2 and C3, send-ask card, end card: 9 pops), `loudnorm=I=-14:TP=-1.5:LRA=11`, AAC 160k. A fade of about 10 ms at each cut. No music (the OP's choice at H3; it changes no file of this pack).

## 4. Overlays
Components of ReelLote.tsx, used as they are: `Bubble` (with the cross), `Card`, `Captions`, `Badge`, `EndCard`, `CoverLote`. Colours (ReelLote.tsx): NAVY #1F3F6E, YEL #F2C14E, INK #10203a, WHITE #F2F4F7; cross #B4532A (Tijolo 3, the OP's choice); font Poppins Bold. No new kind of overlay. The builder measures each text width. A card wider than 1000 px gets a smaller large line in steps of 4 px; a small line wider than 960 px gets a smaller size in steps of 2 px, down to 28 px. HYPOTHESIS: the small lines of cards A, B and C3 need that step (52, 48 and 51 characters at 34 px; the 55 characters of R4's card A fitted 996 px).

### 4.1 Bubble and cross (s1 and s2)
- Text: label "PRAZO DO ANÚNCIO" (30 px, #6b7690) and "Antes do Natal" (50 px, NAVY) on the white rounded box (x from 50, y 268 to 418, shadow to y 428). The box takes the width of the wider line plus 68 px (FACT, ReelLote.tsx: both lines start at x 84).
- Time: from 0.10 s after the first word of c1j (planned 0.25 s), over the cut to s2, to the word "Eu" of c2j (planned 7.32 s).
- The cross (white X on a #B4532A disc, radius 50) lands on the word "depois" of c1j (planned 3.48 s) and leaves with the bubble. It needs at least 1.0 s on screen (planned 3.83 s).
- Cross centre (E-540). FACT (ReelLote.tsx): the disc is drawn at `cross.cx`, `cross.cy`. Rule for R5: cx = 50 + bubble width + 34, cy = 318. The disc then starts at x = box right edge - 16, which is 18 px to the right of the last letter of the wider line (the text ends 34 px before the box edge). HYPOTHESIS (0.63 em per character, from the R4 widths): the box is about 509 px wide (x 50 to 559), cx is about 593 and the disc covers x 543 to 643, y 268 to 368. Check for the build: the disc box [cx - 50, 268, cx + 50, 368] does not meet the measured box of either text line.
- Meaning: the bubble shows the premise of the story (the term of the ad); the cross shows the story's fact (the site dropped it). It is not a legal claim (script.md section 3, row 5). Plain text, no strike-through, no amount.

### 4.2 Law cards and the send-ask card
The standard card of ReelLote.tsx: NAVY rounded box, y 268 to 478 (shadow to y 490), large line in YEL at 76 px (y 290), small line in white at 34 px (y 408), centred on x 540.
| card | large line | small line | starts on | ends |
|---|---|---|---|---|
| A | TEM QUE CUMPRIR | o prazo do anúncio integra o contrato · CDC, art. 30 | the word "Anunciou," of c3l (planned 9.82 s) | the start of B |
| B | A ESCOLHA É SUA | se a loja recusa cumprir a oferta · CDC, art. 35 | the word "escolha" of c3l (planned 13.82 s) | the start of C1, over the cut to s4 |
| C1 | EXIGIR A ENTREGA | nos termos do anúncio · CDC, art. 35, I | the word "Exigir" of c4l (planned 15.53 s) | the start of C2 |
| C2 | PRODUTO EQUIVALENTE | se você aceitar · CDC, art. 35, II | the word "um" of c4l (planned 17.13 s) | the start of C3 |
| C3 | CANCELAR A COMPRA | valor pago de volta, atualizado · CDC, art. 35, III | the word "cancelar" of c4l (planned 18.73 s) | end of s4 (21.458 s) |
| send-ask | Mande para quem | comprou presente pela internet (46 px, at y 398) | the word "avise" of c5j (planned 23.94 s) | end of s5 (27.125 s) |
- One article per beat: art. 30 for the rule (A); art. 35 for the choice (B) and its three items (C1, C2, C3). The citations are the ones tied in script.md section 3, rows 1, 2 and 3.
- Planned times on screen: A 4.00 s, B 1.71 s, C1 1.60 s, C2 1.60 s, C3 2.73 s, send-ask 3.18 s. Each law card needs at least 1.5 s: if the real word times give B less, C1 starts one word later; if they give C1 or C2 less, C2 starts on "produto" or C3 on "com".
- Send-ask rule of R5 (E-538: the r3 rule, 2.0 s after the last word, was read in two ways and made a long tail). The card is on screen for at least 2.0 s in all, and the shot ends 0.50 s after the last word of c5j. If the real times give less than 2.0 s, the card starts earlier (on "E", then on "prazo."); the tail never grows.
- No card shows an amount in reais or a digit that is spoken.
- Zones for all six: Z1 PASS (y 268 to 490). Z2 does not apply (all above y 940). Z3: gate G9.
- Fallback for Z3, in the code already. FACT (ReelLote.tsx, `Card`, the branch `c.lines`): a card may carry `x`, `top`, `height` and its own lines with size and y. timeline-r4-v2.json does not use it. If a head top lies between y 444 and y 500 under a card, the builder may draw that card slim: top 264, height 168, large line 60 px at y 280, small line 30 px at y 372, shadow to y 444. HYPOTHESIS: the prep tool can write that form; it was not read in this run.

### 4.3 Word captions
- As R4 (`Captions`): one word at a time, Poppins Bold 104 px, INK outline, centred on x 540, baseline y 1553; start 0.03 s before the word; end at the next word or 0.08 s after it, at least 0.20 s.
- Colours: João #F2C14E, Seu Lino #9DB4D6 (the keys J and L of `colors`).
- Text: the five lines of script.md, byte for byte, punctuation kept on its word (68 words). Whisper spellings are set to the script's. A word that Whisper does not find, or an extra word, is a finding of the clip gate, not a caption fix.
- Width rule: the word with its outline stays inside x 200 to 880; a wider word gets a smaller size for that word only. HYPOTHESIS: "equivalente,", "Anunciou,", "presente," and "reclamei," are the words to measure.
- Zones: Z1 PASS (R4: y 1459 to 1601). Z2 PASS by the width rule.

### 4.4 AA badge
- As R4: 100x100 at x 60 to 160, y 1556 to 1656, opacity 60%, from 0.000 to 27.125 s; off on the end card.

### 4.5 End card (27.125 to 30.333 s, 77 frames, fade 5 frames)
The `EndCard` of ReelLote.tsx, with the label and the headline from the timeline:
| y | text | style |
|---|---|---|
| 330 | ALVES AGUIAR ADVOCACIA (with the AA mark) | 30 px, white |
| 600 | CÓDIGO DE DEFESA DO CONSUMIDOR | label, 26 px, YEL |
| 660, 784, 908 | Mande para quem / comprou presente / pela internet. | serif, three lines, the last in YEL |
| 1120 | Personagens e situação fictícios, criados para fins educativos. Conteúdo informativo. Não substitui a análise de um caso concreto. | 30 px, #C3CCDA, wrapped to 740 px (the constant DISC) |
| 1370 | Valmir Aguiar | serif italic, 52 px |
| 1440 | OAB/CE 33.267 | 26 px |
| 1510 | alvesaguiar.adv.br | 26 px |
- Headline size. FACT (timeline-r4-v2.json): R4 used `headlineSize` 92, and "Mande para quem" measured x 110 to 839. HYPOTHESIS: "comprou presente" is a little wider; the builder measures the three lines, and if one passes x 860 the three drop in steps of 4 px. The third line crosses y 940, so Z2 binds it (x below 886).
- The name and the OAB number appear only here.

## 5. Zone table (planned boxes; the build measures the rendered ones, skill reel-mesa step 8, E-501)
| element | box (x; y) | Z1 | Z2 |
|---|---|---|---|
| bubble and cross | from 50 to about 643; 268 to 428 | PASS | n/a |
| law cards A, B, C1, C2, C3 | inside 40 to 1040; 268 to 490 | PASS | n/a |
| send-ask card | inside 40 to 1040; 268 to 490 | PASS | n/a |
| word captions | 200 to 880; 1459 to 1601 | PASS | PASS |
| AA badge | 60 to 160; 1556 to 1656 | PASS | PASS |
| end card text | 110 to 860; 318 to 1550 | PASS | PASS |

## 6. timeline.json for R5 (the keys of timeline-r4-v2.json)
- `version` "lote-v1", `reel` "r5", `id` "r5-v1", `fps` 24, `width` 1080, `height` 1920, `durationInFrames` 728 in the plan.
- `segments`: s1 to s5 as section 2, `kind` "talk", `reused` false, `src` "r5/work/static/sK.mp4".
- `bubble` and `bubbles` (one entry): label, text, width, box, from 6, to 176. `cross`: word "depois", color "#B4532A", box, cx, cy, from 84, to 176.
- `cards`: A (236 to 332), B (332 to 373), C1 (373 to 411), C2 (411 to 449), C3 (449 to 515), send-ask (575 to 651), each with `big`, `small`, `bigSize`, `smallSize`, `smallY`, `width`, `box`, `tie` and `startWord`. FACT (ReelLote.tsx): the overlays are placed by Reel frames, so card B crosses the cut from s3 to s4 and the bubble the cut from s1 to s2 with no new code.
- `captions`: 68 entries; `colors`: J and L. `end`: startFrame 651, durFrames 77, fadeFrames 5, label "CÓDIGO DE DEFESA DO CONSUMIDOR", headline ["Mande para quem", "comprou presente", "pela internet."], headlineSize, boxes. `badge`: 0 to 651. `popsFrames`: [6, 84, 236, 332, 373, 411, 449, 575, 651] in the plan. `safeZones` as R4. `cover`: section 7. `source`: the sha256 of script.md, shots.md, assembly.md and src/talk-words.json.
- ReelLote.tsx needs no change: every string of R5 comes from the timeline, and DISC is the same.

## 7. Cover (skill step 10; a separate still, not frame 0)
- Idea: "O site adiou o presente?" (5 words), on the `CoverLote` plate: "O site adiou" in white and "o presente?" in YEL, 108 px, plate at y 1290.
- Frame: s1, the frame where João holds the phone beside his own chest with his free hand open and Seu Lino sits upright with his eyebrows up; no caption word and no bubble. Both faces inside x 35 to 1045 and y 285 to 1635 (the overlap of the 3:4 and 4:5 crops), and above the plate.
- Second choice if s1 has no such frame: s4, Seu Lino with three fingers up and João's relieved smile.

## 8. Clip gate and lip-sync check (before any clip is cut in)
Run on each of the five clips, on a one-frame-per-second sheet plus a mouth crop at 12 frames per second over the speech window. A clip that fails is the OP's to make again (24 credits); it is not patched.
| gate | passes when |
|---|---|
| G1 contact | no frame shows one character touching another, or an object going from one to the other; a gap stays between them; the phone stays with João |
| G2 people | only Seu Lino and João (s3: only Seu Lino); both adults; no child; no Colega; no other person, and no extra hand, arm or head at an edge or in the foreground |
| G3 text | no readable word, letter, number, logo or subtitle in any frame: the phone (its screen is never seen), the newspaper, the walls, and nothing drawn by Flow from the spoken line; no gift, wrapped box or Christmas decoration |
| G4 words | Whisper with word times gives the script words of the clip, in order, once, with no other speech and no music; "adiou", "Anunciou," and "equivalente," are checked by ear |
| G5 lip sync | on the mouth crop, the speaker's mouth moves through his line and is closed after the last word; the other character's mouth stays closed for the whole clip; the voice is the speaker's saved voice; the sound is the clip's own track at offset 0 |
| G6 window | the first word starts at 0.30 s or later and the last word ends at 7.60 s or earlier, so no syllable is cut by the clip edge |
| G7 energy and attention | the speaker shows the emotion of the prompt; the listener looks at the speaker with raised eyebrows and a tilt forward (the OP 2026-11-28: "quero entusiasmo e atencao dos personagems com os ganchos"); in s1, Seu Lino sits upright with his eyebrows up before the hook ends (1.82 s); in s4, João's face changes on each option |
| G8 continuity | wardrobe, armchair and seat sides agree across the five clips; João looks the same age in s1, s2, s4 and s5; the light is not warmer or darker in one clip than in the others (finding 5 of RPT-5.md) |
| G9 frame and headroom | every frame of the used window is one continuous picture: no bands, no split, no bars; and under each top overlay, inside its x span, no head, hair or hand is above y 500 of 1920 (y 333 of the 720x1280 clip). Between y 444 and y 500: the slim card of section 4.2. Above y 444: the OP decides between a new take and the overlap |
- The G6 limits and the 12 frames per second of the mouth crop are the R4 plan's numbers (OPINION), not measurements.
- The two blind scorers (skill step 9) also judge the lip sync and the energy against the OP's words.

## 9. Order of work for the build
1. H1: the OP answers on the angle and the script. H2: the OP makes the five clips in Flow from flow/s1.txt to flow/s5.txt (120 credits; 68 were left) and names them.
2. Clip gate (section 8) on each clip; Whisper word times into src/talk-words.json.
3. In and out points from the word times; the timeline; the Remotion build (section 2, build note).
4. Checks of skill step 8: `ffprobe` (one h264 1080x1920 stream and one AAC stream), zones on every frame, the disc box against the bubble text boxes (section 4.1), caption sync (68 of 68) and order equal to script.md, the segment sum, a one-frame-per-second sheet.
5. Cover (section 7), two blind scorers, then H3.
