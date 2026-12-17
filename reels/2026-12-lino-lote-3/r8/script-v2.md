# lino-r8 · "A placa do estacionamento" · script v2 · the OP's choice at hold S: hook H03, the 30 s option
Written 2026-12-16 by the orchestrator of the lino-r8 intent (Vision vault, scratch/first/lino-r8/INTENT-v3.md), after the OP's hold S answer "roteiro ok, gancho H03, 30 s" (2026-12-16 21:01:25 -0300). This file fixes the lines of script.md (v1, Sol round 2 APPROVED) for that choice. Sections 6 (legal ties), 7 (OAB self-check), 8 (not claimed) and 9 (Fable points) of script.md stay as they are; the 38 s and 46 s options are not used.

## 1. Lines (PT-BR, byte-exact; script.md section 3, 30 s option, hook H03)
| # | voice | line | words | picture (window plan, section 2) | on screen |
|---|---|---|---|---|---|
| h | narrator as João | Riscaram meu carro aqui dentro. Quem paga isso? | 8 | T1: F1 pose 1 | hook plate "Carro riscado no estacionamento:" (white) / "quem paga?" (yellow) from frame 0 to 3.0 s; word captions |
| a1 | narrator as the attendant | A placa avisa: a loja não se responsabiliza. | 8 | T2: F1 pose 2 | sign words on the blank panel "NÃO NOS RESPONSABILIZAMOS" / "POR DANOS OU FURTOS"; word captions |
| j1 | narrator as João (the turn) | Responde, sim. Essa placa não livra a loja. | 8 | T3: F2 pose 2 | word captions |
| a2 | narrator as the attendant | Quem te disse isso? | 4 | T4: F3 pose 3 | word captions |
| j2 | narrator as João | Seu Lino. | 2 | T4 | word captions |
| n1 | narrator | Seu Lino explica: a loja responde pelo dano ou furto do carro do cliente no estacionamento dela. | 17 | T5: test-lino-4poses-t2 pose 2 | card A "A EMPRESA RESPONDE" / "Súmula 130 do STJ" from "responde"; word captions |
| n2 | narrator | Placa na parede não muda a lei. | 7 | T6: F2 pose 3 | word captions |
| n3 | narrator | Aconteceu com você? Fotografe o carro, guarde o ticket e avise o gerente na hora. | 15 | I1: insert i09 ("foto do carro" at "Fotografe", "guardar o ticket" at "guarde", "avisar o gerente" at "avise") | word captions |
| cta | narrator | Comente PLACA e receba o guia de uma página. | 9 | T7: test-lino-4poses-t2 pose 4 | card C "Comente PLACA" / "e receba o guia" from "Comente" |
| end | none | none | 0 | end card (ReelLote-v2-final.tsx, card 2) | label "DIREITO DO CONSUMIDOR"; headline "Comente PLACA" / "e receba o guia" / "de uma página."; name, OAB number, disclaimer |
- Words: 78. No digit, amount, acronym or abbreviation is spoken. The script holds "Quem te disse isso?" (a2) and "Seu Lino." (j2), byte-exact (ACCEPT (A1)).
- The notepad insert i09 uses the default three lines and the default font (Bradley Hand Bold); the OP did not write "fonte B".

## 2. Planned timing (HYPOTHESIS until the TTS and the clips exist; 24 fps; script.md section 4, 30 s option)
| window | source (plan) | Reel s | under it |
|---|---|---|---|
| T1 | F1 pose 1 | 0.0 to 3.0 | h; plate 0.0 to 3.0 |
| T2 | F1 pose 2 | 3.0 to 6.4 | a1; sign words |
| T3 | F2 pose 2 | 6.4 to 9.6 | j1 (the turn "Responde, sim." at about 6.5 s, before 10.0 s) |
| T4 | F3 pose 3 | 9.6 to 12.8 | a2, j2 |
| T5 | test-lino-4poses-t2 pose 2 (source frames 96 to 168) | 12.8 to 15.8 | n1; card A |
| T6 | F2 pose 3 | 15.8 to 19.4 | n1 end, n2 |
| I1 | insert i09 | 19.4 to 25.0 | n3 |
| T7 | test-lino-4poses-t2 pose 4 (source frames 276 to 360) | 25.0 to 28.0 | cta; card C |
| END | end card | 28.0 to 31.0 | none |
- Target 30 s. The real length is inside 25.0 to 50.0 s and within 2.0 s of 30 s (28.0 to 32.0 s). If the TTS makes it longer, first the end card goes from 3.0 s to 2.5 s, then the gaps between scene lines shrink; if it still misses, the run holds for the OP. No spoken word is cut without the OP.
- The edit may split the one TTS file between words (silence only, never inside a word) to place each scene line on its window; the word times come from Whisper (r8/timing.json, after hold T).

## 3. Narrator TTS (one call; the OP runs it at hold T)
- Batch: /Users/valmirjunior/dev/vision/scratch/lino-r8/tts/batch.json; script: /Users/valmirjunior/dev/vision/scratch/lino-r8/tools/tts_batch.py (Sol round 2 APPROVED); model elevenlabs/eleven-v4, voice brian (the R5 to R7 narrator), language pt, cap US$ 1.00; out_dir /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote-3/r8/tts.
- Text: the accent tag, then lines h to cta of section 1 in order, joined by one space, with one change: the TTS text writes "placa" in lower case in line cta, so that the voice says the word and does not spell the capitals; the screen keeps "Comente PLACA" (card C, end card, caption).
- Text, byte-exact:
  [strong Brazilian Portuguese accent] Riscaram meu carro aqui dentro. Quem paga isso? A placa avisa: a loja não se responsabiliza. Responde, sim. Essa placa não livra a loja. Quem te disse isso? Seu Lino. Seu Lino explica: a loja responde pelo dano ou furto do carro do cliente no estacionamento dela. Placa na parede não muda a lei. Aconteceu com você? Fotografe o carro, guarde o ticket e avise o gerente na hora. Comente placa e receba o guia de uma página.

## 4. Caption and guide
- Caption: caption.md stays as it is; its line 1 is already the H03 question "Carro riscado no estacionamento: quem paga?". With the 30 s option the caption keeps "por escrito" in the steps (caption.md note).
- Guide: guide/guia-placa.md, .html and .pdf stay as Sol round 2 approved them; the final one-page check runs again at step 6.
