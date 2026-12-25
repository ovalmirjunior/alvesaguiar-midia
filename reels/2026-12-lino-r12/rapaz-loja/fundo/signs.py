"""signs.py: the words on the monitor, a drawing of our own for the glass of plate A and one for plate B (their glass has another form). Into S/plates/tex/. boxes.js: the box of each letter as a part of the glass from its upper left corner."""
import json, os
from PIL import Image, ImageDraw, ImageFont
O = '/Users/valmirjunior/dev/vision/scratch/lino-r12/S/plates/tex/'; os.makedirs(O, exist_ok=True); HN = '/System/Library/Fonts/HelveticaNeue.ttc'; font = lambda s: ImageFont.truetype(HN, s, index=9); RED, PAPER = (112, 8, 15), (234, 236, 238)
def screen(name, ratio, strip, wide, low):      # ratio: width by height of the glass; strip: the red strip, wide: the longer word, low: the foot of the lower word (parts of the glass)
    W = 2000; H = round(W / ratio); im = Image.new('RGB', (W * 2, H * 2), PAPER); d = ImageDraw.Draw(im); W2, H2 = W * 2, H * 2; top = round(H2 * strip); d.rectangle([0, 0, W2, top], fill=RED)
    cx, cy, R = W2 / 2, top / 2, top * 0.34; lw = round(R * 0.25); d.ellipse([cx - R, cy - R, cx + R, cy + R], outline=PAPER, width=lw); q = R * 0.36
    for a in (-1, 1):
        d.line([cx - q, cy - a * q, cx + q, cy + a * q], fill=PAPER, width=lw)
        for s in (-1, 1): d.ellipse([cx + s * q - lw / 2, cy + s * a * q - lw / 2, cx + s * q + lw / 2, cy + s * a * q + lw / 2], fill=PAPER)
    s = 100
    for _ in range(5): s = s * W2 * wide / font(int(s)).getlength('CRÉDITO')
    f = font(int(s)); cap = -f.getbbox('H', anchor='ls')[1]; y1 = H2 * low; B = {}
    for w, y in (('CRÉDITO', y1 - cap * 1.27), ('NEGADO', y1)):
        x = (W2 - f.getlength(w)) / 2; d.text((x, y), w, font=f, fill=RED, anchor='ls'); B[w] = []
        for i, c in enumerate(w): b = d.textbbox((x + f.getlength(w[:i]), y), c, font=f, anchor='ls'); B[w].append([c, b[0] / W2, b[1] / H2, b[2] / W2, b[3] / H2])
    im.resize((W, H), Image.LANCZOS).save(O + f'screen-{name}.png'); print(name, (W, H), 'cap', round(cap / H2, 4), 'top of the accent', round(B['CRÉDITO'][2][2], 3)); return {'cap': cap / H2, 'letters': B}
G = {'A': screen('A', 1.37, 0.205, 0.875, 0.915), 'B': screen('B', 1.717, 0.200, 0.735, 0.905)}
open(O + 'boxes.js', 'w').write('export const GLYPH = ' + json.dumps(G, ensure_ascii=False) + ';\n')
