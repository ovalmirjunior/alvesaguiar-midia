# reel-13o-lino3d r3 prep (requests/2026-11-21-reel-13o-lino3d-remotion.md in the Vision vault; plan ../../assembly.md v2 sections 2 to 6).
# 1. Segments: s1 = clips/s1.mp4 (silent) under c1n; s2 to s6 = the talking clips of clips/talk/TALK.md, each from about 0.15 s before
#    its first word to about 0.15 s after its last word (speech windows of src/talk-words.json), cut on the source frame grid.
# 2. Every overlay and caption time is a word time of src/talk-words.json mapped to the Reel timeline.
# 3. Text sizes measured with PIL on the kit font (the same file the composition loads).
# 4. Scales the six clips to 1080x1920 (lanczos, 24 fps; talk clips keep their audio) into ../work/r3/static/ and copies the fonts there.
# usage: python3 -I tools/prep.py [--no-media]    writes src/timeline.json; refuses to overwrite a media file.
import json, os, re, shutil, subprocess, sys
from PIL import ImageFont

H = os.path.dirname(os.path.abspath(__file__)); RM = os.path.dirname(H); R = os.path.dirname(RM)
STATIC = os.path.join(R, 'work', 'r3', 'static'); FF = '/opt/homebrew/bin/ffmpeg'; FPS = 24
FD = '/Users/valmirjunior/dev/alvesaguiar-midia/reels/kit/assets/fonts/f1/'
POP = FD + 'Poppins-Bold.ttf'
FONTS = ['Poppins-Bold.ttf', 'newsreader-latin-500-normal.woff2', 'newsreader-latin-400-italic.woff2', 'hanken-grotesk-latin-400-normal.woff2']
TW = json.load(open(os.path.join(R, 'src', 'talk-words.json'), encoding='utf-8'))['clips']
SPK = {'narrator': 'N', 'joao': 'J', 'lino': 'L', 'colega': 'C'}
pad = 0.15; C1N_AT = 0.15

# ---- script.md v2 words (section 2 table), for the order and spelling check
rows = {}
for line in open(os.path.join(R, 'script.md'), encoding='utf-8'):
    m = re.match(r'\| (c\d[njlc]) \| [^|]+ \| ([^|]+) \|', line)
    if m: rows[m.group(1)] = m.group(2).strip()
assert len(rows) == 9, rows.keys()

# ---- segments on the frame grid
SEG = []
s1_len = round((C1N_AT + TW['s1']['speech'][1] + pad) * FPS)  # c1n at 0.15 s, last word end + 0.15 s
SEG.append(dict(name='s1', src='s1.mp4', clip='clips/s1.mp4', kind='silent', inFrame=round(0.80 * FPS), durFrames=s1_len))
for n in ('s2', 's3', 's4', 's5', 's6'):
    a, b = TW[n]['speech']; i0 = round((a - pad) * FPS); i1 = min(192, round((b + pad) * FPS))
    SEG.append(dict(name=n, src=f'{n}.mp4', clip=TW[n]['file'], kind='talk', inFrame=i0, durFrames=i1 - i0))
f = 0
for s in SEG:
    s['startFrame'] = f; f += s['durFrames']
    s.update(inS=round(s['inFrame'] / FPS, 6), outS=round((s['inFrame'] + s['durFrames']) / FPS, 6), startS=round(s['startFrame'] / FPS, 6), endS=round(f / FPS, 6))
END = dict(name='end', startFrame=f, durFrames=77, fadeFrames=5); f += END['durFrames']
NF = f; byname = {s['name']: s for s in SEG}

def reel(n, t):  # file time of a word in segment n -> Reel time (s)
    if n == 's1': return C1N_AT + t
    s = byname[n]; return s['startS'] + (t - s['inS'])
fr = lambda t: int(round(t * FPS))

# ---- words
WORDS = []
for n in ('s1', 's2', 's3', 's4', 's5', 's6'):
    for cid, who, ws in TW[n]['lines']:
        assert [w[0] for w in ws] == rows[cid].split(), (cid, [w[0] for w in ws], rows[cid])
        for k, (w, a, b) in enumerate(ws):
            WORDS.append(dict(w=w, clip=cid, seg=n, spk=SPK[who], k=k, fa=a, fb=b, a=round(reel(n, a), 4), b=round(reel(n, b), 4)))
assert [w['w'] for w in WORDS] == ' '.join(rows[c] for c in ('c1n', 'c2j', 'c3l', 'c4j', 'c5l', 'c6l', 'c7c', 'c8l', 'c9j')).split()
def word(cid, k, expect):
    w = [x for x in WORDS if x['clip'] == cid][k]; assert w['w'] == expect, (cid, k, w['w'], expect); return w

# ---- captions (assembly.md 4.4): start 0.03 s before the word; end at the next caption or 0.08 s after the word, at least 0.20 s;
#      never past the end of its segment. Size 104, lowered by 4 until the word plus outline fits 680 px; bottom edge y 1590.
CAPS = []
segend = lambda n: (byname[n]['startFrame'] + byname[n]['durFrames'])
for i, w in enumerate(WORDS):
    size = 104
    while ImageFont.truetype(POP, size).getlength(w['w']) + 22 > 680: size -= 4
    asc, desc = ImageFont.truetype(POP, size).getmetrics()
    f0 = fr(w['a'] - 0.03); e = max(w['b'] + 0.08, w['a'] + 0.20); f1 = fr(e)
    if i + 1 < len(WORDS): f1 = min(f1, fr(WORDS[i + 1]['a'] - 0.03))
    f1 = min(f1, segend(w['seg'])); assert f1 > f0, w
    CAPS.append(dict(w=w['w'], spk=w['spk'], clip=w['clip'], a=w['a'], b=w['b'], from_=f0, to=f1, size=size, baseline=1590 - desc))
for c in CAPS: c['from'] = c.pop('from_')

# ---- overlays
def tl(text, size): return ImageFont.truetype(POP, size).getlength(text)
def card(big, small, small_size=34, small_y=408):
    bs = 76
    while max(tl(big, bs), tl(small, small_size)) + 90 > 1000: bs -= 4
    w = max(tl(big, bs), tl(small, small_size)) + 90
    return dict(big=big, small=small, bigSize=bs, smallSize=small_size, smallY=small_y, width=round(w, 2), box=[round((1080 - w) / 2, 1), 268, round((1080 + w) / 2, 1), 490])
s4, s5, s6 = byname['s4'], byname['s5'], byname['s6']
OV = dict(
    bubble=dict(from_=fr(word('c1n', 0, 'Disseram')['a'] + 0.10), to=segend('s1'), width=round(max(tl('13º é só sobre o fixo.', 50), tl('NO TRABALHO', 30)) + 68, 2),
                tie='c1n "Disseram" + 0.10 s'),
    cross=dict(from_=fr(word('c1n', 2, 'João:')['a']), to=segend('s1'), color='#B4532A', tie='c1n "João:"'),
    cardA=dict(from_=fr(word('c3l', 2, 'Comissão')['a']), to=segend('s3'), **card('COMISSÃO É SALÁRIO', 'CLT, art. 457, § 1º'), tie='c3l "Comissão"'),
    cardB=dict(from_=fr(word('c5l', 0, 'Entra.')['a']), to=segend('s4'), **card('COMISSÃO ENTRA NO 13º', 'Decreto 10.854/2021, art. 77'), tie='c5l "Entra."'),
    blur=dict(from_=fr(word('c5l', 0, 'Entra.')['b']), to=segend('s4'), fadeFrames=fr(0.30), tie='end of c5l "Entra."'),
    phone=dict(from_=fr(word('c5l', 0, 'Entra.')['b']), to=segend('s4'),
               rows=[fr(word('c5l', 1, 'Soma')['a']), fr(word('c5l', 7, 'divide')['a']), fr(word('c6l', 0, 'Depois,')['a']), fr(word('c6l', 6, 'salário')['a'])],
               tie='phone after c5l "Entra."; rows on "Soma", "divide", "Depois,", "salário"'),
    cardC=dict(from_=fr(word('c8l', 2, 'Até')['a']), to=segend('s5'), **card('REVISÃO ATÉ 10/01', 'Decreto 10.854/2021, art. 77, parágrafo único'), tie='c8l "Até"'),
    save=dict(from_=fr(word('c9j', 5, 'confira')['a']), to=segend('s6'), **card('Mande para quem', 'ganha comissão', 46, 398), tie='c9j "confira"'),
    badge=dict(from_=0, to=END['startFrame']),
)
for o in OV.values(): o['from'] = o.pop('from_')
POPS = [OV[k]['from'] for k in ('bubble', 'cross', 'cardA', 'cardB', 'phone', 'cardC', 'save')] + [END['startFrame']]

# cover (skill reel-mesa step 10): the s3 talking clip at 5.50 s (Seu Lino and João both in view, João asks c4j), plate at the bottom
COVER = dict(src='s3.mp4', frame=round(5.50 * FPS), lines=[['Comissão', '#FFFFFF'], ['entra no 13º?', '#F2C14E']], size=112, plateY=1290,
             width=round(max(tl('Comissão', 112), tl('entra no 13º?', 112)) + 100, 2))
TL = dict(version='r3', fps=FPS, width=1080, height=1920, durationInFrames=NF, durationS=round(NF / FPS, 6), c1nAt=C1N_AT,
          segments=SEG, end=END, overlays=OV, popsFrames=POPS, captions=CAPS, cover=COVER,
          colors=dict(N='#FFFFFF', J='#F2C14E', L='#9DB4D6', C='#F08A5D'),
          source=dict(talkWords='src/talk-words.json', script='script.md', assembly='assembly.md'))
json.dump(TL, open(os.path.join(RM, 'src', 'timeline.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('frames', NF, 'dur', round(NF / FPS, 4), 'segments', [(s['name'], s['inFrame'], s['durFrames'], s['startFrame']) for s in SEG], 'end', END['startFrame'])

if '--no-media' in sys.argv: sys.exit(0)
os.makedirs(os.path.join(STATIC, 'fonts'), exist_ok=True)
for s in SEG:
    out = os.path.join(STATIC, s['src'])
    if os.path.exists(out): sys.exit(f'refuse: {out} exists')
    cmd = [FF, '-v', 'error', '-i', os.path.join(R, s['clip']), '-vf', 'scale=1080:1920:flags=lanczos,fps=24', '-c:v', 'libx264', '-crf', '12', '-preset', 'slow',
           '-pix_fmt', 'yuv420p', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-colorspace', 'bt709', '-movflags', '+faststart']
    cmd += (['-c:a', 'copy'] if s['kind'] == 'talk' else ['-an']) + [out]
    subprocess.run(cmd, check=True); print('scaled', out)
for fn in FONTS:
    out = os.path.join(STATIC, 'fonts', fn)
    if os.path.exists(out): sys.exit(f'refuse: {out} exists')
    shutil.copyfile(FD + fn, out)
print('static', STATIC)
