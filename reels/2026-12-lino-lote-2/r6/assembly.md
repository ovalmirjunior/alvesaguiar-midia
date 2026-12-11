# seu-lino-lote-2 R6 · "Pagou e continua negativado?" · assembly plan · v1 (for the build, after the Flow clips exist)
Written by the Fable subagent on 2026-12-02 for /Users/valmirjunior/dev/vision/scratch/seu-lino-lote-2/msgs/fable-pack.md (sha256 01a8735f5620478f534ce84faccbba00523d7d711f3f86322348c4f2a8820b4e). It follows script.md and shots.md of this folder. Model: /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote/r4/assembly.md, and the code that draws: /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote/remotion/src/ReelLote.tsx with the keys of remotion/src/timeline-r4-v2.json (all three read in this run). Frame 1080x1920, 24 fps. Every time below is a planned value: after the clips exist, each time tied to a word moves to that word's Whisper start, as R4 did (src/talk-words.json, then the timeline file). Tags: FACT (seen in this run), HYPOTHESIS, OPINION.

## 1. Safe zones (style-bank.md pattern 6)
- Z1: text stays at y 260 to 1700.
- Z2: for y 940 to 1846, everything stays at x below 886 (the icon column).

## 2. Picture track
| segment | source | kind | in s | out s | frames | Reel start s | Reel end s |
|---|---|---|---|---|---|---|---|
| s1 | new Flow clip s1 | talk | 0.750 | 5.500 | 114 | 0.000 | 4.750 |
| s2 | new Flow clip s2 | talk | 0.750 | 6.750 | 144 | 4.750 | 10.750 |
| s3 | new Flow clip s3 | talk | 0.750 | 6.333 | 134 | 10.750 | 16.333 |
| s4 | new Flow clip s4 | talk | 0.750 | 7.000 | 150 | 16.333 | 22.583 |
| s5 | new Flow clip s5 | talk | 0.750 | 5.167 | 106 | 22.583 | 27.000 |
| end | rendered end card | card | 0.000 | 3.208 | 77 | 27.000 | 30.208 |
- Sum of s1 to s5: 648 frames, 27.000 s. With the end card: 725 frames, 30.208 s.
- Each clip: scale to 1080x1920 (lanczos), 24 fps, its own sound kept. Every copy stays under /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote-2/r6/.
- The in point is the first word's start less 0.15 s, on a frame; the out point is the last word's end plus 0.20 to 0.40 s, on a frame. No cut inside a line.
- The tail rule of R6 (E-538; the R4 scorers found about 2 s without speech at the end, /Users/valmirjunior/dev/vision/scratch/seu-lino-lote/RPT-5.md finding 5): s5 ends 0.60 s after the last word of c7j (0.50 to 0.75 s, on a frame). The send-ask card does not hold s5 open: it enters early, on the word "Guarde", so that it is on screen at least 2.5 s in total (planned 3.27 s); if the real word times give less, it enters one word earlier ("dívida?"), and the tail stays 0.60 s. The end card then repeats the ask for 3.208 s. No rule of 2.0 s after the last word applies to R6.
- The Reel starts 0.15 s before the first word of c1j, so the hook "Paguei tudo e continuo negativado" is heard inside the first 2 s.
- No reused segment. A crop of a clip (FACT: timeline-r4-v2.json has a `crop` key on s3 and s4, the OP's choice at the R4 gate) is not planned: it is the OP's decision at the clip gate, per clip.

## 3. Voices and sound
- The voices are the sound of the clips (Flow saved voices). No TTS file, no narrator, no atempo.
| line | speaker | segment | planned Reel start s | planned Reel end s |
|---|---|---|---|---|
| c1j | João | s1 | 0.150 | 4.483 |
| c2l | Seu Lino | s2 | 4.900 | 10.500 |
| c3j | João | s3 | 10.900 | 11.567 |
| c4l | Seu Lino | s3 | 12.067 | 16.067 |
| c5j | João | s4 | 16.483 | 17.817 |
| c6l | Seu Lino | s4 | 18.317 | 22.317 |
| c7j | João | s5 | 22.733 | 26.400 |
- Chain, as the R4 plan: per-clip RMS match, a very low room tone under the whole Reel, a short pop on each overlay entry (card H, card A, card B, send-ask card, end card: 5 pops), `loudnorm=I=-14:TP=-1.5:LRA=11`, AAC 160k with the Mac ffmpeg. A fade of about 10 ms at each cut. No music (R4 had none; it is the OP's choice at H3 and changes no file of this pack).

## 4. Overlays
Components of ReelLote.tsx, reused as they are: `Card` in its `lines` form (keys `x`, `top`, `height`, `width`, `lines`), `Captions`, `Badge`, `EndCard`, `CoverLote`. Colours (ReelLote.tsx): NAVY #1F3F6E, YEL #F2C14E, INK #10203a, WHITE #F2F4F7; font Poppins Bold. Not used in R6: `Bubble` and its cross (so E-540 has no object here: no disc, no label under it). No new kind of overlay.

### 4.1 Where the cards sit: the lower box
- FACT (shots.md section 3, the head boxes of the three ref stills): the R4 card box at the top (y 268 to 490) covers the top of a head in each of the three stills; a box at y 1190 to 1412 is clear of both faces in the three. FACT (RPT-5.md finding 5): in the posted R4 a law card covered the top of Seu Lino's glasses and the send-ask card sat on João's hair.
- So every R6 card is a `lines` card in one lower box: `top` 1190, `height` 210 (NAVY box y 1190 to 1400, shadow to y 1412), `width` at most 820, `x` = 470 less half the width, so that the box stays inside x 60 to 880 (Z2: x below 886). FACT (ReelLote.tsx lines 85 to 96): a card with `lines` takes `x`, `top` and `height` from the timeline and centres each line on the card's own width. FACT (timeline-r1-v3.json, read in this run): the R1 v3 send-ask card already used this form (x 110, top 940, height 460, width 750).
- Lines of a card: the large line at y 1212 (top + 22), the small line at y 1330 (top + 140) for 34 px or less, at y 1320 for 46 px.
- The builder measures each text width, as the R4 build did. A card wider than 820 px gets a smaller large line in steps of 4 px; a small line that still does not fit gets a smaller size in steps of 2 px, down to 28 px.
- One card at a time; each card is on screen at least 1.5 s.
- OPINION, a point for the OP at HOLD H1: R1 to R4 had their cards at the top. R6 moves them under the faces, because the top box fails on the ref stills. If the OP wants the top box back, the same four cards take `top` 268 and x centred on 540, and gate G10 then needs heads below y 500 in every card window.

### 4.2 The four cards
| card | large line (YEL) | size px | small line (WHITE) | size px | starts on | ends | planned frames |
|---|---|---|---|---|---|---|---|
| H (hook) | AINDA NEGATIVADO | 68 | dívida paga por inteiro há duas semanas | 32 | 0.10 s after the first word of c1j (planned 0.25 s) | the start of card A | 6 to 194 |
| A (law) | DEVER DO CREDOR | 72 | tirar o registro · STJ, Súmula 548 | 34 | the word "dever" of c2l (planned 8.10 s) | the start of card B | 194 to 290 |
| B (law) | 5 DIAS ÚTEIS | 76 | do pagamento integral · STJ, Súmula 548 | 34 | the word "Cinco" of c4l (planned 12.07 s) | end of s3 (16.333 s) | 290 to 392 |
| send-ask | Mande para quem | 72 | quitou uma dívida | 46 | the word "Guarde" of c7j (planned 23.73 s) | end of s5 (27.000 s) | 570 to 648 |
- One súmula per beat; the citations are the ones tied in script.md section 3 (rows 1 and 2). Card H stays over the cut from s1 to s2, and card A over the cut from s2 to s3. s4 has no card.
- Card H is João's story in his own words (script.md section 3, row 8): no law on it.
- No card shows an amount in reais. Card B writes the term with the digit 5; the voice says "Cinco".
- Zones for all four: Z1 PASS (y 1190 to 1412). Z2 PASS (x 60 to 880).

### 4.3 Word captions
- As R4 (`Captions`): one word at a time, Poppins Bold 104 px, INK outline, centred on x 540, baseline y 1553; start 0.03 s before the word; end at the next word or 0.08 s after it, at least 0.20 s.
- Colours: João #F2C14E, Seu Lino #9DB4D6 (timeline `colors` J and L).
- Text: the seven lines of script.md, byte for byte, punctuation kept on its word (64 words). Whisper spellings are set to the script's ("5" to "Cinco" or "cinco", "2" to "Duas" or "duas", "para o" to "pro" only when the ear confirms "pro"). A word that Whisper does not find, or an extra word, is a finding of the clip gate, not a caption fix.
- Width rule of R4: the word with its outline stays inside x 200 to 880; a wider word gets a smaller size for that word only. HYPOTHESIS: "negativado,", "comprovante" and "pagamento" are the words to measure.
- The caption (FACT, timeline-r4-v2.json: caption boxes from y 1459 to y 1565) sits under the lower card box (to y 1412): 47 px apart. The build checks that no caption box meets a card box.
- Zones: Z1 PASS. Z2 PASS by the width rule.

### 4.4 AA badge
- As R4: 100x100 at x 60 to 160, y 1556 to 1656, opacity 60%, from 0.000 to 27.000 s; off on the end card.

### 4.5 End card (27.000 to 30.208 s, 77 frames, fade 5 frames)
The `EndCard` of ReelLote.tsx, with the label and the headline from the timeline:
| y | text | style |
|---|---|---|
| 330 | ALVES AGUIAR ADVOCACIA (with the AA mark) | 30 px, white |
| 600 | DIREITO DO CONSUMIDOR | label, 26 px, YEL |
| 660, 784, 908 | Mande para quem / quitou uma / dívida. | serif, 92 px, three lines, the last in YEL |
| 1120 | Personagens e situação fictícios, criados para fins educativos. Conteúdo informativo. Não substitui a análise de um caso concreto. | 30 px, #C3CCDA, wrapped to 740 px (the constant `DISC` of ReelLote.tsx) |
| 1370 | Valmir Aguiar | serif italic, 52 px |
| 1440 | OAB/CE 33.267 | 26 px |
| 1510 | alvesaguiar.adv.br | 26 px |
- FACT (timeline-r4-v2.json): "Mande para quem" at `headlineSize` 92 ends at x 839. The builder measures the three lines; if one passes x 860, the three drop in steps of 4 px. The third line crosses y 940, so Z2 binds it (x below 886).
- The name and the OAB number appear only here.

## 5. Zone table (planned boxes; the build measures the rendered ones, skill reel-mesa step 8, E-501)
| element | box (x; y) | Z1 | Z2 |
|---|---|---|---|
| cards H, A, B and send-ask | inside 60 to 880; 1190 to 1412 | PASS | PASS |
| word captions | 200 to 880; 1459 to 1601 | PASS | PASS |
| AA badge | 60 to 160; 1556 to 1656 | PASS | PASS |
| end card text | 110 to 860; 330 to about 1545 | PASS | PASS |

## 6. Timeline file for R6 (the keys of timeline-r4-v2.json)
- `reel` "r6"; `segments`: s1 to s5 as section 2, `kind` "talk" and `reused` false for all five.
- `bubbles`: an empty list, and no `cross`. FACT (ReelLote.tsx line 167): the composition maps `TL.bubbles ?? [TL.bubble]`, so an empty list draws no bubble.
- `cards`: H, A, B and send-ask, each with `id`, `x`, `top` 1190, `height` 210, `width`, `lines` (text, colour, size, y), `from`, `to` and its `tie` word. Cards H and A each cross one cut: the overlays are placed by Reel frames, not by segment.
- `captions`: 64 entries; `colors`: J and L. `end`: `startFrame` 648, `durFrames` 77, `fadeFrames` 5, `label` "DIREITO DO CONSUMIDOR", `headline` ["Mande para quem", "quitou uma", "dívida."], `headlineSize` 92. `badge`: 0 to 648. `popsFrames`: 5 entries (planned 6, 194, 290, 570, 648). `cover`: section 7. `safeZones` as R4.
- ReelLote.tsx: no change. HYPOTHESIS: the Root file needs one more composition entry for R6, with an id that the project does not use yet (E-536).

## 7. Cover (skill step 10; a separate still, not frame 0)
- Idea: "Pagou e continua negativado?" (4 words), on the `CoverLote` plate: "Pagou e continua" in white and "negativado?" in YEL, 108 px (smaller in steps of 4 px if the plate passes 1000 px), plate at y 1290.
- Frame: s1, the frame where João holds two fingers up with the phone in his other hand and Seu Lino sits bolt upright with his eyebrows up; no caption word and no card. Both faces inside x 35 to 1045 and y 285 to 1635 (the overlap of the 3:4 and 4:5 crops) and above the plate (y below 1290).
- Second choice if s1 has no frame with both faces in that box: s2, Seu Lino's surprised face.

## 8. Clip gate and lip-sync check (before any clip is cut in)
Run on each of the five clips, on a one-frame-per-second sheet plus a mouth crop at 12 frames per second over each speech window. A clip that fails is made again by the OP, who decides (credits are the OP's); it is not patched.
| gate | passes when |
|---|---|
| G1 contact | no frame shows one character touching another, or an object going from one to the other; a gap stays between them; no hand crosses the space in front of the other man; the phone stays with João |
| G2 people | only Seu Lino and João; both adults; no child; no Colega; no third person and no extra arm, hand or pair of hands from any edge |
| G3 text | no readable word, letter, number, logo or subtitle in any frame: the phone (back and screen), the newspaper, the walls, and nothing drawn by Flow from the spoken line |
| G4 words | Whisper with word times gives the script words of the clip, in order, each line once, with no other speech and no music; "credor" is heard as "credor" in s2 and s4, "quitei" in s1, "úteis" in s3 and s5 |
| G5 lip sync | on the mouth crop, the speaker's mouth moves through each of his lines and is closed in the gaps and after the last word; the other character's mouth stays closed; in s3 and s4 each line comes from the right mouth and in the right saved voice; the sound is the clip's own track at offset 0 |
| G6 window | the first word starts at 0.30 s or later and the last word ends at 7.60 s or earlier, so no syllable is cut by the clip edge |
| G7 energy and attention | the speaker shows the emotion of the prompt; the listener looks at the speaker with raised eyebrows and a tilt forward (the OP 2026-11-28: "quero entusiasmo e atencao dos personagems com os ganchos"); in s1, Seu Lino sits upright with his eyebrows up by the end of the hook; in s2, his surprise is seen on "Duas semanas?" before the rule |
| G8 continuity | João looks the same age and has the same face, hair and build in the four clips that show his face (s1, s3, s4, s5); the light has the same colour in the five clips, none warmer; wardrobe, armchair and seat sides agree: João in the yellow T-shirt at the right with the black phone, Seu Lino in the cardigan and bow tie in the armchair with the folded newspaper |
| G9 frame | every frame of the used window is one continuous image: no stacked band, no split, no bar, no panel at the top or at the bottom, no object in the foreground |
| G10 card box | in every frame of each card's window, no part of a head (hair, glasses, moustache and chin included) is inside the card box (x 60 to 880, y 1190 to 1412) |
- If G10 fails for a card and the top box (y 268 to 490) is clear of heads in that window, that card moves to the top box; the gate reports it. Otherwise the clip is the OP's to make again.
- The G6 limits and the 12 frames per second of the mouth crop are the R4 plan's numbers (OPINION), not measurements.
- The two blind scorers (skill step 9) also judge the lip sync and the energy against the OP's words.

## 9. Order of work for the build
1. H1: the OP answers on the script. H2: the OP makes the five clips in Flow from flow/s1.txt to flow/s5.txt (120 credits before any regenerate; 68 were left on 2026-11-29) and names them.
2. Clip gate (section 8) on each clip; Whisper word times into src/talk-words.json.
3. In and out points from the word times; the timeline file; the Remotion build.
4. Checks of skill step 8: `ffprobe` (one h264 1080x1920 stream and one AAC stream), zones on every frame, caption sync (64 of 64) and order equal to script.md, the segment sum, a one-frame-per-second sheet, and the card boxes against the faces (G10 on the rendered frames).
5. Cover (section 7), two blind scorers, then H3.
