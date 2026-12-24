"""r11_data.py <tag> [<new timeline.json>]: the pure timeline of the overlays of lino-r11 (port of lino-r10 r10_data.py, template ReelLote-v2-final: mark 1, card 2).
Words and cuts come from cues/<tag>.json, texts from script-v5.md; a text that differs from the script stops the run. Nothing here names a second."""
import hashlib, json, math, sys
from pathlib import Path
sys.dont_write_bytecode = True
sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import RR, D, FPS, LINES, ORDER, SCRIPT, script_rows, section, cues

M = Path('/Users/valmirjunior/dev/alvesaguiar-midia/reels')
V = Path('/Users/valmirjunior/dev/vision/scratch')
BRAND = M / '2026-12-lino-lote-3/marca-v2'
SOURCE = V / 'lino-r5/build-r5h/2026-12-lino-hibrido/remotion-50'
FONTS = V / 'lino-r5/build-r5h/2026-12-lino-hibrido/r5/work/static/fonts'
PINS = {BRAND / 'ReelLote-v2-final.tsx': '76eca6f17b492f19f0369612ac4dcee008e00029d8566ad5df0744cc06d7529e',
        BRAND / 'marca-v2.json': 'f984b9a3daa57607e19e9e5f909d761383e356bc88728d311d8f0aacb03a969b'}
WHITE, YELLOW = '#F2F4F7', '#F2C14E'
COLORS = {'J': YELLOW, 'N': WHITE}                      # R8: the young man takes the colour of João, Seu Lino that of the narrator
SPEAKER = {k: 'J' if k[0] == 'r' else 'N' for k in LINES}
END_LABEL, END_HEAD = 'DIREITO DO CONSUMIDOR', ['Pagou duas vezes?', 'Em regra, volta', 'em dobro.']
ICON_X, ICON_Y = 886, 940
BAND_TOP, BAND_BOTTOM, BAND_GAP = 1450, 1590, 8


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def fr(s):
    return round(s * FPS)


def build(tag):
    from PIL import ImageFont
    for p, d in PINS.items():
        if sha(p) != d:
            raise ValueError(f'pin mismatch {p}')
    q, sec, rows = cues(tag), section(), script_rows()
    if f'"{END_LABEL}"' not in sec or '"' + '" / "'.join(END_HEAD) + '"' not in sec:
        raise ValueError('end card text differs from script-v5.md')
    width_of = lambda t, s: float(ImageFont.truetype(str(FONTS / 'Poppins-Bold.ttf'), s).getlength(t))
    S = q['shots']
    end0 = S['END']['start']
    segments = [dict(name=n, kind='endcard' if n == 'END' else ('objects' if n == 'D' else 'lino'), startFrame=S[n]['start'], durFrames=S[n]['frames'],
                     people=n != 'END' and n != 'D', **({} if n == 'END' else dict(src=f'r11/work/static/{n}.mp4', sourceInFrame=0, sourceOutFrame=S[n]['frames'], rate=1.)))
                for n in ORDER]
    caps = []
    for n in ORDER:
        for w, a, b, line in S[n]['words']:
            s, e = S[n]['start'] / FPS + a, S[n]['start'] / FPS + b
            caps.append(dict(w=w, spk=SPEAKER[line], line=line, shot=n, s=round(s, 4), e=round(e, 4), **{'from': fr(s), 'to': fr(e) + 6}))
    for line in LINES:
        if ' '.join(c['w'] for c in caps if c['line'] == line) != rows[line]:
            raise ValueError(f'cues line {line} differs from script-v5.md')
    if [c['line'] for c in caps] != sorted((c['line'] for c in caps), key=LINES.index):
        raise ValueError('line order in cues')
    for i, c in enumerate(caps):
        c['to'] = min(c['to'], caps[i + 1]['from'] if i + 1 < len(caps) else end0, S[c['shot']]['start'] + S[c['shot']]['frames'])      # no word of a shot stays over the cut (repair of STARK, 2026-12-24)
        if c['from'] >= c['to']:
            raise ValueError(f'empty caption {c}')
        size = 104
        while width_of(c['w'], size) + 22 > 680:
            size -= 4
        c.update(size=size, baseline=1553)

    # a word stays at least 3 frames: a shorter one takes frames from a longer neighbour of its shot (repair of STARK, 2026-12-24)
    dur = lambda c: c['to'] - c['from']
    for i, c in enumerate(caps):
        p = caps[i - 1] if i and caps[i - 1]['shot'] == c['shot'] else None
        n = caps[i + 1] if i + 1 < len(caps) and caps[i + 1]['shot'] == c['shot'] else None
        while dur(c) < 3:
            if p and p['to'] < c['from']: c['from'] -= 1
            elif n and n['from'] > c['to']: c['to'] += 1
            elif p and dur(p) > 3: p['to'] -= 1; c['from'] -= 1
            elif n and dur(n) > 3: n['from'] += 1; c['to'] += 1
            else: break

    def word(line, text, nth=0):
        hits = [c for c in caps if c['line'] == line and c['w'] == text]
        if len(hits) <= nth:
            raise ValueError(f'word {text!r} of line {line} not found')
        return hits[nth]['from']

    scene_end = lambda n: S[n]['start'] + S[n]['frames']

    def quoted(texts, joined):
        for t in ([' '.join(texts[:joined])] if joined else []) + texts[joined:]:
            if f'"{t}"' not in sec:
                raise ValueError(f'card text not in script-v5.md: {t}')

    def card(cid, items, top, a, b, width=None, one_size=0, no_enter=False, joined=0):
        texts = [r[0] for r in items]
        quoted(texts, joined)
        sizes = [r[2] for r in items]
        if width is None:
            width = 2 * math.ceil((max(width_of(t, s) for t, s in zip(texts, sizes)) + 96) / 2)
        while True:
            wide = [i for i, (t, s) in enumerate(zip(texts, sizes)) if width_of(t, s) > width - 56]
            if not wide:
                break
            for i in range(one_size) if one_size else wide:
                sizes[i] -= 2
                if sizes[i] < 16:
                    raise ValueError(f'text below floor: {texts}')
        if a < 0 or b <= a or b > end0:
            raise ValueError(f'card {cid} time {a} to {b}')
        placed, y = [], top + 18
        for (t, colour, _), s in zip(items, sizes):
            placed.append([t, colour, s, y])
            y += round(s * 1.4)
        return dict(id=cid, **{'from': a, 'to': b}, noEnter=no_enter, big='', small='', bigSize=sizes[0], smallSize=sizes[-1], smallY=0,
                    width=width, x=540 - width // 2, top=top, height=y - top + 18, lines=placed)

    # the hook card: place and size of the approved clip (night-1224/a/card/card.py: 760 x 210 at 160, 268; 62 and 92 px, centred 56 and 142 px below the top)
    quoted(['Conta paga.', 'Luz cortada.'], 0)
    hook = dict(id='hook', **{'from': 0, 'to': word('r2', 'Aí')}, noEnter=True, big='', small='', bigSize=62, smallSize=92, smallY=0, width=760, x=160, top=268, height=210,
                lines=[['Conta paga.', WHITE, 62, round(268 + 56 - .7 * 62)], ['Luz cortada.', YELLOW, 92, round(268 + 142 - .7 * 92)]])
    # the sign of L1: its own line pitch, so that the box and its shadow end above the caption band
    quoted(['EM REGRA,', 'VOLTA EM DOBRO'], 2); quoted(['CDC, art. 42, parágrafo único', 'salvo engano justificável'], 0)
    lines = [['EM REGRA,', YELLOW, 58, 1186], ['VOLTA EM DOBRO', YELLOW, 58, 1250], ['CDC, art. 42, parágrafo único', WHITE, 38, 1322], ['salvo engano justificável', WHITE, 38, 1370]]      # 38 px or more, so that a phone shows them
    if any(width_of(t, s) > 692 - 56 for t, _, s, _ in lines):
        raise ValueError('sign text too wide')
    sign = dict(id='regra', **{'from': word('l1', 'regra,'), 'to': scene_end('L1')}, noEnter=False, big='', small='', bigSize=58, smallSize=38, smallY=0, width=692, x=194, top=1180, height=250, lines=lines)
    # the sign of L2 (v5, after finding F1): it stands from the first word of the line, so that the limit "no processo" is read with the sentence that it limits. Its own line pitch: the box and its shadow end at y 406, above the crown of Seu Lino. Its left side stays 20 px off the corner mark (x 60 to 140); mark and box together have 60 px of air on both sides
    quoted(['STJ, Tema 929 (2026)', 'no processo, a empresa prova a boa-fé'], 0)
    lines = [['STJ, Tema 929 (2026)', WHITE, 50, 272], ['no processo, a empresa prova a boa-fé', WHITE, 38, 330]]      # 38 px, as the small lines of the sign of L1
    if any(width_of(t, s) > 860 - 56 for t, _, s, _ in lines):
        raise ValueError('sign text too wide')
    stj = dict(id='stj', **{'from': word('l2', 'Quem'), 'to': scene_end('L2')}, noEnter=False, big='', small='', bigSize=50, smallSize=38, smallY=0, width=860, x=160, top=268, height=126, lines=lines)
    junte, guarde = word('l3', 'junte'), word('l3', 'guarde')
    cards = [hook, sign,
             stj,
             card('passo1', [('1. Reclame por escrito', WHITE, 54)], 268, word('l3', 'reclame'), junte),
             card('passo2', [('2. Junte os comprovantes', WHITE, 54)], 268, junte, guarde),
             card('passo3', [('3. Guarde a resposta', WHITE, 54)], 268, guarde, scene_end('D')),
             card('manda', [('Manda pra quem', WHITE, 74), ('já pagou duas vezes', YELLOW, 74)], 1190, word('l5', 'Manda'), end0, width=692, one_size=2)]
    return dict(id='r11', reel='r11', tag=tag, fps=FPS, width=1080, height=1920, durationInFrames=q['total'], durationS=q['total'] / FPS, segments=segments, captions=caps, cards=cards,
                end=dict(startFrame=end0, durFrames=q['total'] - end0, fadeFrames=5, label=END_LABEL, headline=END_HEAD), bubbles=[], cross=None,
                badge={'from': 0, 'to': end0}, colors=COLORS,
                source={**{str(p): d for p, d in PINS.items()}, str(SCRIPT): sha(SCRIPT), str(RR / 'cues' / f'{tag}.json'): sha(RR / 'cues' / f'{tag}.json')})


if __name__ == '__main__':
    tl = build(sys.argv[1])
    if len(sys.argv) > 2:
        with open(sys.argv[2], 'x', encoding='utf-8') as f:
            json.dump(tl, f, ensure_ascii=False, indent=1)
    print(len(tl['captions']), 'captions;', [(c['id'], c['from'], c['to'], c['top'], c['height']) for c in tl['cards']])
