# seu-lino-lote-2 R5 · "O site adiou o presente" · character and set bible · v1
Written by the Fable subagent on 2026-12-02 for /Users/valmirjunior/dev/vision/scratch/seu-lino-lote-2/msgs/fable-pack.md (sha256 01a8735f5620478f534ce84faccbba00523d7d711f3f86322348c4f2a8820b4e). Tags: FACT (seen in this run), HYPOTHESIS, OPINION. No Flow, TTS, web or other network call was made; nothing here is voiced, generated or rendered yet.
Base: the R4 bible, /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote/r4/bible.md (sha256 in shots.md section 6), read in this run. This file holds only what changes for R5; every section of the R4 bible that is not named here applies unchanged. The r3 bible that R4 names was not opened (outside the read scope of the brief).

## 1. What stays (R4 bible)
- The approved look: ref/look-test-1.png in this folder is a byte copy of the R4 file (sha256 bbaf860f9c421978816c92990b82bc056eaca394ff28076f6e9a0f96e3c2d60f).
- The OP's fixed rules: no physical contact between characters in any scene; no child in any frame; all characters are adults.
- The designs of Seu Lino and João, the set, the light and the palette: the Character, Set and Look blocks of section 3.
- Wardrobe. FACT (the three stills of ref/, viewed in this run): João wears the plain mustard-yellow T-shirt and dark blue jeans; Seu Lino wears the cream shirt, the mustard bow tie, the dark navy cardigan and brown trousers.
- Staging map: the armchair at the left-centre, João on the low stool at the right, a visible gap. Nobody stands up or changes seat.
- Voices: the Flow saved voices only (Voz João, base Achird; Voz Seu Lino, base Charon), with lip sync made by Flow. No narrator, no TTS voice and no src/tts.tsv.
- Caption colours: João #F2C14E, Seu Lino #9DB4D6 (timeline-r4-v2.json, key `colors`).

## 2. What changes for R5
1. Cast: Seu Lino and João only, as R4. The Colega is in no frame and has no line. The person who gets the gift is an adult, is never named and is in no frame.
2. One speaker per clip. Each of the five clips has one speaking character; the other one, when he is in the frame, listens with his mouth closed. FACT (/Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote/r4/FLOW-TAKES-R4-2026-11-29.md): the four R4 takes with two speakers (s3 twice, s4 twice) all showed stacked bands or a third pair of hands, and the four picks with one speaker (s1, s2, s5, s6) were continuous. HYPOTHESIS: two speakers in one clip push the model toward a split picture.
3. Props.
   - New: João's phone, a plain black slab. In every shot that shows it, he holds it in his own hand with its back toward the camera and its screen toward himself. It never leaves his hands or his lap, and he never turns it toward Seu Lino. No frame needs anything on its screen.
   - Gone: the contract sheets of R4. No paper is in João's hands.
   - Seu Lino's newspaper stays folded on his own lap in every shot.
   - No gift, no wrapped box, no Christmas tree and no Christmas decoration in any frame: the gift has not arrived, and a decoration in one clip and not in the next would break the continuity. No calendar, no screen, no parcel, no envelope and no receipt.
4. Set: as R4, with the same accepted range in the back wall (a lamp, a plant, a window with garden light).
5. Framing, new in R5 (finding 5 of /Users/valmirjunior/dev/vision/scratch/seu-lino-lote/RPT-5.md: a law card covered the top of Seu Lino's glasses and the send-ask card sat on João's hair). FACT (the three stills of ref/, 720x1280, viewed in this run): the top of Seu Lino's head is at about y 280 in the two-shot and at about y 285 in the close-up, and the top of João's hair is at about y 140 in the camera still. On the 1080x1920 frame those are y 420, 428 and 210, all inside or above the card box (y 268 to 490). So every R5 prompt asks for more headroom than the stills show: no head, hair or raised hand in the upper third of the picture. Seu Lino's single shot (s3) is a medium shot from the waist up, not a close-up.
6. João's look and the light (the same finding: João's apparent age changed between shots and one shot was warmer). Every prompt carries one CONTINUITY paragraph that fixes the daylight and João's face, curls and T-shirt to the reference image.
7. Acting (the OP 2026-11-28, verbatim, still the direction of the series: "quero focar no seu lino, videos no google pro e com a boca seguindo o que estao falando, quanto mais natural, melhor. quero entusiasmo e atencao dos personagems com os ganchos").
   - João: indignant and restless at the hook, with the phone shaken beside his own chest; fast and upset when he tells the rest; relieved while Seu Lino counts the options; upbeat to the camera at the end.
   - Seu Lino: at the hook he lifts his head in one quick move, sits upright, eyebrows up, and tilts forward; he listens with a slow nod and ends s2 with one finger up, ready to answer; then he is firm and lively ("Anunciou, tem que cumprir!"), with one finger that comes down in two beats; then bright and clear, counting one, two and three on his own fingers.
   - Listener, in every shot with two people: eyes on the speaker's face, eyebrows up, a small tilt forward, mouth closed. Nobody reads the newspaper or the phone while the other speaks.
8. Gestures stay in the speaker's own space: the phone beside João's own chest, fingers counted at chest height, an open palm in front of the speaker's own body.

## 3. Fixed blocks of R5 (every Flow prompt repeats these word for word)
FACT: the Character, Set and Look blocks below were typed from /Users/valmirjunior/dev/alvesaguiar-midia/reels/2026-12-lino-lote/r4/bible.md section 3; shots.md section 6 holds the byte-equality checks against that file and against each prompt.

### Character block (byte-equal to R4)
```
CHARACTERS (three adults; keep Seu Lino and João exactly as in the first reference image): SEU LINO is a kind man of about 75 with stylised animated-film proportions: a large round head, bald on top with short white hair at the sides, bushy white eyebrows, big perfectly round glasses with thick dark navy rims, a large soft rounded nose, a thick white walrus moustache that covers his upper lip, small warm dark-brown eyes, fair peach skin with fine wrinkles. He wears a cream shirt, a mustard-yellow bow tie, a dark navy knitted V-neck cardigan and brown trousers. JOÃO is an adult man of about 25 with the same stylised proportions and an adult build: warm dark-brown skin, short black tightly curled hair that is shorter at the sides, thick expressive dark eyebrows, large brown eyes, and a plain mustard-yellow crew-neck work T-shirt with no print. THE COLEGA is an adult woman of about 30, João's co-worker, with the same stylised proportions and an adult build: copper-red wavy shoulder-length hair tied back in a low ponytail with a few loose strands, fair skin with light freckles, green eyes, arched auburn eyebrows, faint smile lines, the same plain mustard-yellow crew-neck work T-shirt with no print, and dark grey trousers. All three are original animated characters with cartoon proportions, not real people.
```
- The block still describes the Colega. Kept byte-equal on purpose, as R4 did: each R5 SHOT paragraph says that she is not in the clip. The s3 SHOT paragraph also says that João is not in it.

### Set block (byte-equal to R4)
```
SET: the small cosy living room of the first reference image, in soft daylight from a window at the right. Seu Lino sits in a worn beige-grey upholstered armchair with a cream crochet lace throw over its back, at the left-centre of the room. Behind him is a muted warm grey wall with three dark wooden picture frames that hold faded pictures with no readable detail, and at the left a small wooden side table with a lace doily and one small picture frame. At the right edge hangs a sheer cream curtain with bright daylight behind it and slow floating dust in the light. At the right of the room stand a low wooden stool, where João sits, and half a step behind it a plain wooden chair, where the Colega sits. A clear gap of empty space separates the armchair, the stool and the chair. Palette: warm greys, dark navy, mustard yellow, cream and brown.
```

### Look block (byte-equal to R4)
```
LOOK: a frame from a high-end 3D computer-animated feature film, physically based rendering, cinematic lighting with a warm key light from the window at the right, a soft cool fill and a thin warm rim light. Skin with subsurface scattering, fine pores and soft wrinkles; individual hair strands in the moustache, eyebrows and curls; visible wool yarn and light fuzz on the cardigan; cotton weave on the T-shirt; newspaper with soft paper fibre and slight translucency against the light. Shallow depth of field, soft round bokeh, vertical 9:16 frame. Stylised animated characters, not photorealistic humans, not live action, not flat 2D drawing.
```

### Rules block (R5: the R4 block with one sentence removed and two added)
```
RULES: only the characters that the SHOT paragraph names appear, and every one of them is an adult; no child, baby or teenager appears anywhere in the image. No physical contact between characters at any moment: a clear gap of empty space stays between any two of them, each one keeps both hands in their own space, and no object goes from one person to another. No on-screen text, no subtitles, no captions, no letters and no numbers anywhere in the image, no logo, no brand mark, no badge, no watermark. The newspaper shows only blurred grey blocks with no readable words. The phone is a plain black slab with no logo, and its screen is never readable. João's phone keeps its plain black back toward the camera and its screen toward João himself, so the screen is never seen. No gift, no wrapped box, no Christmas tree and no Christmas decoration appears anywhere in the image. No shoe or sneaker in anyone's hands. Speech: only the speaker that the SPEECH paragraph names for each quoted line says it, in Brazilian Portuguese, word for word, once, with accurate lip sync; a character who is not speaking keeps the mouth closed; no other speech, no narrator, no voice-over and no music; only very quiet room ambience. No cut inside the clip.
```
Changes against the R4 Rules block:
- Removed (R5 has no paper sheets): "The paper sheets that João holds are plain white, with at most faint blurred grey lines and no readable words."
- Added after the phone sentence (the phone is the new prop): "João's phone keeps its plain black back toward the camera and its screen toward João himself, so the screen is never seen."
- Added after it (the spoken lines say "presente" and "Natal", and the model may draw them): "No gift, no wrapped box, no Christmas tree and no Christmas decoration appears anywhere in the image."
- Every other sentence is byte-equal to the R4 block.

## 4. Paragraphs that every R5 prompt adds (not in the R4 pack; byte-equal in every prompt that carries them)
### FRAME paragraph (the brief; First inserted it in the R4 takes), before the SHOT paragraph of all five prompts
```
FRAME: one single continuous image that fills the whole vertical frame from top to bottom, one camera, one scene. No split screen, no stacked panels, no horizontal bands, no letterbox bars, no picture-in-picture, no collage.
```
### HANDS AND PEOPLE paragraph, in all five prompts: the brief's hands sentence, then one sentence of this pack
```
HANDS AND PEOPLE: Hands never cross the space in front of another character; gestures stay close to the speaker's own body. Nobody else is in the picture or at its edges: no third person, no extra hands, arms or heads in the foreground, and no object between the camera and the characters.
```
### CONTINUITY paragraph, in the four prompts with João (s1, s2, s4, s5)
```
CONTINUITY: one shot of a film that is cut together with other shots; match the reference image exactly: the same soft daylight, not warmer and not darker; João with the same adult face of about 25, the same short curls and the same plain yellow T-shirt in every clip; Seu Lino with the same glasses, moustache, bow tie and cardigan.
```
### CONTINUITY paragraph of s3 (Seu Lino alone)
```
CONTINUITY: one shot of a film that is cut together with other shots; match the reference image exactly: the same soft daylight, not warmer and not darker; Seu Lino with the same glasses, moustache, bow tie and cardigan.
```
- The headroom sentence ("Composition: generous headroom. ...") is part of each SHOT paragraph and differs by shot. HYPOTHESIS: the R4 composition sentence named "the top quarter" and "the bottom fifth" as separate zones, and that wording may have fed the stacked bands; the R5 sentence asks for headroom and names no zone edge except "the upper third".
