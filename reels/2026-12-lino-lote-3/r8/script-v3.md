# lino-r8 · "A placa do estacionamento" · script v3 · hook H03, the 30 s option, the attendant off-screen
Written 2026-12-16 by the orchestrator of the lino-r8 intent (Vision vault, scratch/first/lino-r8/INTENT-v3.md), after the OP's hold F change of 2026-12-16 21:21:43 -0300 (verbatim in /Users/valmirjunior/dev/vision/scratch/lino-r8/holdF-change-1.md): "Tire o atendente da tela: ele fica só na voz do narrador, fora do quadro. Só personagens salvos (João e Seu Lino). Clipes de no máximo 10 s, com 3 poses. Abertura com João, o risco no carro e a placa. Falas do roteiro iguais."
This file changes only the pictures, the speaker label and the cover of script-v2.md (Sol round 3 APPROVED). Every spoken line, word count, card, plate, notepad word and the TTS text stay byte-equal to script-v2.md; sections 6 to 8 of script.md (legal ties, OAB self-check, not claimed) stay as they are.

## 1. Characters
- João, about 25 (saved character): the only person in the new clips J1 and J2 (flow/j1.txt, flow/j2.txt).
- The car park attendant: never on screen. The narrator voices his two lines (a1, a2) off-screen; João looks at a point just right of the camera when the attendant speaks.
- Seu Lino, about 75 (saved character): the bank take test-lino-4poses-t2.mp4 (pose 2 and pose 4).
- Nobody is a lawyer. All are fictional adults.

## 2. Lines and pictures (lines byte-equal to script-v2.md section 1)
| # | voice | line | words | picture (window) | on screen |
|---|---|---|---|---|---|
| h | narrator as João | Riscaram meu carro aqui dentro. Quem paga isso? | 8 | T1: J1 pose 1 (João points at the scratch; the sign panel behind him) | hook plate "Carro riscado no estacionamento:" (white) / "quem paga?" (yellow) from frame 0 to 3.0 s; sign words on the panel; word captions |
| a1 | narrator as the attendant (off-screen) | A placa avisa: a loja não se responsabiliza. | 8 | T2: J1 pose 2 (hands on hips, João looks up at the sign) | sign words on the panel "NÃO NOS RESPONSABILIZAMOS" / "POR DANOS OU FURTOS"; speaker label "ATENDENTE"; word captions |
| j1 | narrator as João (the turn) | Responde, sim. Essa placa não livra a loja. | 8 | T3: J1 pose 3 (João faces the off-screen attendant, hand on chest) | sign words on the panel; word captions |
| a2 | narrator as the attendant (off-screen) | Quem te disse isso? | 4 | T4: J2 pose 1 (João listens, then a small knowing smile) | speaker label "ATENDENTE"; word captions |
| j2 | narrator as João | Seu Lino. | 2 | T4 | word captions |
| n1 | narrator | Seu Lino explica: a loja responde pelo dano ou furto do carro do cliente no estacionamento dela. | 17 | T5: test-lino-4poses-t2 pose 2 | card A "A EMPRESA RESPONDE" / "Súmula 130 do STJ" from "responde"; word captions |
| n2 | narrator | Placa na parede não muda a lei. | 7 | T6: J2 pose 2 (arms crossed, one sure nod) | word captions |
| n3 | narrator | Aconteceu com você? Fotografe o carro, guarde o ticket e avise o gerente na hora. | 15 | I1: insert i09 ("foto do carro" at "Fotografe", "guardar o ticket" at "guarde", "avisar o gerente" at "avise") | word captions |
| cta | narrator | Comente PLACA e receba o guia de uma página. | 9 | T7: test-lino-4poses-t2 pose 4 | card C "Comente PLACA" / "e receba o guia" from "Comente" |
| end | none | none | 0 | end card (ReelLote-v2-final.tsx, card 2) | label "DIREITO DO CONSUMIDOR"; headline "Comente PLACA" / "e receba o guia" / "de uma página."; name, OAB number, disclaimer |
- Words: 78, as script-v2.md. "Quem te disse isso?" (a2) and "Seu Lino." (j2) byte-exact.
- Speaker label (new, ours): the word "ATENDENTE" in a small caption chip above the word captions while a1 and a2 are spoken, so the viewer knows that the off-screen voice is the attendant's. It is a story label, not a legal claim (script.md section 6 row 6), and it names no shop or person.
- Sign words: our overlay on the blank panel of J1 in every J1 window (T1 to T3) and on the cover; the J1 camera is still, so the overlay keeps the panel's four corners.

## 3. Planned timing (HYPOTHESIS until the clips and the Whisper word times; 24 fps; same windows as script-v2.md section 2)
| window | source (plan) | Reel s | under it |
|---|---|---|---|
| T1 | J1 pose 1 (source 0.0 to 3.0 s) | 0.0 to 3.0 | h; plate 0.0 to 3.0 |
| T2 | J1 pose 2 (source about 3.4 to 6.8 s) | 3.0 to 6.4 | a1; sign words; label |
| T3 | J1 pose 3 (source about 6.8 to 10.0 s) | 6.4 to 9.6 | j1 (the turn at about 6.5 s, before 10.0 s) |
| T4 | J2 pose 1 (source 0.0 to about 3.4 s) | 9.6 to 12.8 | a2 (label), j2 |
| T5 | test-lino-4poses-t2 pose 2 (source frames 96 to 168) | 12.8 to 15.8 | n1; card A |
| T6 | J2 pose 2 (source about 3.4 to 6.8 s) | 15.8 to 19.4 | n1 end, n2 |
| I1 | insert i09 | 19.4 to 25.0 | n3 |
| T7 | test-lino-4poses-t2 pose 4 (source frames 276 to 360) | 25.0 to 28.0 | cta; card C |
| END | end card | 28.0 to 31.0 | none |
- Every character window lasts 3.0 to 4.0 s; no window is used twice; no two takes in a row use the same pose (J1 pose 1, J1 pose 2, J1 pose 3, J2 pose 1, Seu Lino pose 2, J2 pose 2, the insert, Seu Lino pose 4). A pose of a 10 s clip lasts about 3.4 s, so a window longer than its pose may start a little before the pose settles or end as the next pose begins; the edit picks each window inside one pose where it can, and the gate sheet shows every used frame range. J2 pose 3 (the phone) is a spare and goes to the bank.
- Length rule (unchanged): target 30 s, inside 25.0 to 50.0 s and within 2.0 s of 30 s. If the TTS makes it longer, first the end card goes from 3.0 s to 2.5 s, then the gaps between scene lines shrink; if it still misses, the run holds for the OP.
- Under the narrator every mouth on screen is closed: J1 and J2 are silent and every used window passes the mouth gate.

## 4. Cover
- A dedicated render: one frame of J1 (pose 1 or pose 2, where João's face, the scratch and the sign words are clearest), with the word captions hidden and the H03 plate lines in the middle of the frame (the title block between y 760 and y 1160, so the 3:4 grid counter stays clear; all key content inside y 285 to 1635 and x 35 to 1045). The J1 prompt keeps João's head and the panel in the upper part and the scratch in the lower third, so the plate covers neither the face, the sign words nor the scratch. Seu Lino and the attendant are not on the cover.

## 5. New clips (the hold F list) and bank takes
- New, silent, 10 s, 3 poses each (flow/README-v2.txt): J1 (the opening: João, the scratch, the sign) and J2 (João answers). The OP makes each one.
- Reused from the bank: reels/bank/takes/test-lino-4poses-t2.mp4 (Seu Lino, pose 2 and pose 4; pre-gate scratch/lino-r8/gates/pregate-lino-t2.md).
- Withdrawn: flow/f1.txt, f2.txt, f3.txt and flow/README.txt (the attendant on screen, 15 s clips).
