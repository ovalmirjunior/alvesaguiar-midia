"""r12_data.py <tag> [<new timeline.json>]: the pure timeline of the overlays of lino-r12 (port of lino-r10 r10_data.py, template ReelLote-v2-final: mark 1, card 2).
Words and cuts come from cues/<tag>.json, texts from script-v4.md; a text that differs from the script stops the run. Nothing here names a second."""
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
END_LABEL, END_HEAD = 'DIREITO DO CONSUMIDOR', ['Nome sujo sem aviso?', 'Em regra, tem que', 'avisar antes.']
ICON_X, ICON_Y = 886, 940
BAND_TOP, BAND_BOTTOM, BAND_GAP = 1450, 1590, 8


def sha(p):
    return hashlib.sha256(Path(p).read_bytes()).hexdigest()


def fr(s):
    return round(s * FPS)


def build(tag, bad=False):
    from PIL import ImageFont
    for p, d in PINS.items():
        if sha(p) != d:
            raise ValueError(f'pin mismatch {p}')
    q, sec, rows = cues(tag), section(), script_rows()
    if bad:
        sec = sec.replace('"Nome sujo."', '"INVALID CONTROL"')
    if f'"{END_LABEL}"' not in sec or '"' + '" / "'.join(END_HEAD) + '"' not in sec:
        raise ValueError('end card text differs from script-v4.md')
    width_of = lambda t, s: float(ImageFont.truetype(str(FONTS / 'Poppins-Bold.ttf'), s).getlength(t))
    S = q['shots']
    end0 = S['END']['start']
    segments = [dict(name=n, kind='endcard' if n == 'END' else ('objects' if n == 'D' else 'lino'), startFrame=S[n]['start'], durFrames=S[n]['frames'],
                     people=n != 'END' and n != 'D', **({} if n == 'END' else dict(src=f'r12/work/static/{n}.mp4', sourceInFrame=0, sourceOutFrame=S[n]['frames'], rate=1.)))
                for n in ORDER]
    caps = []
    for n in ORDER:
        for w, a, b, line in S[n]['words']:
            s, e = S[n]['start'] / FPS + a, S[n]['start'] / FPS + b
            caps.append(dict(w=w, spk=SPEAKER[line], line=line, shot=n, s=round(s, 4), e=round(e, 4), **{'from': fr(s), 'to': fr(e) + 6}))
    for line in LINES:
        if ' '.join(c['w'] for c in caps if c['line'] == line) != rows[line]:
            raise ValueError(f'cues line {line} differs from script-v4.md')
    if [c['line'] for c in caps] != sorted((c['line'] for c in caps), key=LINES.index):
        raise ValueError('line order in cues')
    for i, c in enumerate(caps):
        c['to'] = min(c['to'], caps[i + 1]['from'] if i + 1 < len(caps) else end0, S[c['shot']]['start'] + S[c['shot']]['frames'])      # no word of a shot stays over the cut (repair of STARK, 2026-12-24)
        size = 104
        while width_of(c['w'], size) + 22 > 680:
            size -= 4
        c.update(size=size, baseline=1553)

    # Keep even zero-duration recognised words visible for three frames, inside their shot.
    for name in ORDER:
        group = [c for c in caps if c['shot'] == name]
        start, end = S[name]['start'], S[name]['start'] + S[name]['frames']
        if len(group) * 3 > end - start:
            raise ValueError(f'not enough frames for captions of {name}')
        at = start
        for c in group:
            c['from'] = max(c['from'], at)
            at = c['from'] + 3
        at = end
        for c in reversed(group):
            c['from'] = min(c['from'], at - 3)
            at = c['from']
        for i, c in enumerate(group):
            limit = group[i + 1]['from'] if i + 1 < len(group) else end
            c['to'] = min(limit, max(c['to'], c['from'] + 3))

    def word(line, text, nth=0):
        hits = [(S[n]['start'] / FPS + a) for n in ORDER for w, a, _, k in S[n]['words'] if k == line and w == text]
        if len(hits) <= nth:
            raise ValueError(f'word {text!r} of line {line} not found')
        return fr(hits[nth])

    scene_end = lambda n: S[n]['start'] + S[n]['frames']

    def quoted(texts, joined):
        for t in ([' '.join(texts[:joined])] if joined else []) + texts[joined:]:
            if f'"{t}"' not in sec:
                raise ValueError(f'card text not in script-v4.md: {t}')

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
                if sizes[i] < 36:
                    raise ValueError(f'text below floor: {texts}')
        if a < 0 or b <= a or b > end0:
            raise ValueError(f'card {cid} time {a} to {b}')
        placed, y = [], top + 18
        for (t, colour, _), s in zip(items, sizes):
            placed.append([t, colour, s, y])
            y += round(s * 1.4)
        return dict(id=cid, **{'from': a, 'to': b}, noEnter=no_enter, big='', small='', bigSize=sizes[0], smallSize=sizes[-1], smallY=0,
                    width=width, x=540 - width // 2, top=top, height=y - top + 18, lines=placed)

    # The hook keeps the approved R11 geometry; its yellow line takes the largest even size.
    quoted(['Nome sujo.', 'Ninguém avisou.'], 0)
    hook_size = max(s for s in range(36, 93, 2) if width_of('Ninguém avisou.', s) <= 760 - 56)
    hook = dict(id='hook', **{'from': 0, 'to': word('r2', 'Soube')}, noEnter=True, big='', small='', bigSize=62, smallSize=hook_size, smallY=0, width=760, x=160, top=268, height=210,
                lines=[['Nome sujo.', WHITE, 62, round(268 + 56 - .7 * 62)], ['Ninguém avisou.', YELLOW, hook_size, round(268 + 142 - .7 * hook_size)]])

    def fixed(cid, items, x, top, width, height, a, b, joined=0):
        texts = [t for t, _, _, _ in items]
        if cid == 'dano':
            quoted(texts[:2] + [' '.join(texts[2:])], 0)
        else:
            quoted(texts, joined)
        if any(width_of(t, size) > width - 32 or size < 36 or y < top or y + 1.2 * size > top + height for t, _, size, y in items):
            raise ValueError(f'card text leaves box: {cid}')
        if not 0 <= a < b <= end0 or top + height + 12 > 1442:
            raise ValueError(f'card time or bottom: {cid}')
        return dict(id=cid, **{'from': a, 'to': b}, noEnter=False, big='', small='', bigSize=items[0][2], smallSize=items[-1][2], smallY=0,
                    width=width, x=x, top=top, height=height, lines=items)

    rule_size = max(s for s in (36, 38) if width_of('o dever é do órgão que mantém o cadastro', s) <= 828 - 32)
    sign = fixed('regra', [['EM REGRA, AVISO ANTES', YELLOW, 58, 1186], ['E POR ESCRITO', YELLOW, 58, 1250],
                          ['STJ, Súmula 359 · CDC, art. 43, § 2º', WHITE, 38, 1322], ['o dever é do órgão que mantém o cadastro', WHITE, rule_size, 1370]],
                 56, 1180, 828, 250, word('l1', 'regra,'), scene_end('L1'), joined=2)
    envio = fixed('envio', [['VALE O ENVIO AO ENDEREÇO', YELLOW, 44, 274], ['INFORMADO PELO CREDOR', YELLOW, 44, 325],
                            ['STJ, Tema 59 · Súmula 404', WHITE, 38, 379], ['mesmo sem aviso de recebimento (AR)', WHITE, 38, 425]],
                  160, 268, 860, 212, word('l2', 'Se'), scene_end('L2'), joined=2)
    dano = fixed('dano', [['PODE CABER DANO MORAL', YELLOW, 54, 274], ['STJ, Tema 40', WHITE, 38, 338],
                          ['não cabe se já havia outra', WHITE, 38, 381], ['inscrição legítima (Súmula 385)', WHITE, 38, 425]],
                 160, 268, 860, 212, word('l4', 'pode', 1), scene_end('L3'))
    peca, guarde = word('l3', 'peça'), word('l3', 'guarde')
    manda_size = max(s for s in range(36, 75, 2) if max(width_of(t, s) for t in ('Manda pra quem já passou', 'essa vergonha na loja')) <= 828 - 56)
    manda = card('manda', [('Manda pra quem já passou', WHITE, manda_size), ('essa vergonha na loja', YELLOW, manda_size)], 1190, word('l5', 'Manda'), end0, width=828, one_size=2)
    manda['x'] = 56
    if ' '.join(t[0] for t in manda['lines']) + '.' != rows['l5']:
        raise ValueError('the card of l5 does not hold the whole line')
    caps = [c for c in caps if c['line'] != 'l5']      # the card holds this line, so no word captions stand over it (the OP, 2026-12-25T20:18:31.594Z)
    cards = [hook, sign, envio,
             card('passo1', [('1. Consulte seu nome', WHITE, 50)], 268, word('l3', 'consulte'), peca),
             card('passo2', [('2. Peça a prova ao cadastro', WHITE, 50)], 268, peca, guarde, width=772),
             card('passo3', [('3. Guarde a resposta', WHITE, 50)], 268, guarde, scene_end('D')),
             dano, manda]
    return dict(id='r12', reel='r12', tag=tag, fps=FPS, width=1080, height=1920, durationInFrames=q['total'], durationS=q['total'] / FPS, segments=segments, captions=caps, cards=cards,
                end=dict(startFrame=end0, durFrames=q['total'] - end0, fadeFrames=5, label=END_LABEL, headline=END_HEAD), bubbles=[], cross=None,
                badge={'from': 0, 'to': end0}, colors=COLORS,
                source={**{str(p): d for p, d in PINS.items()}, str(SCRIPT): sha(SCRIPT), str(RR / 'cues' / f'{tag}.json'): sha(RR / 'cues' / f'{tag}.json')})


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if a != '--bad']
    try:
        tl = build(args[0], bad='--bad' in sys.argv)
    except ValueError as e:
        print(f'FAIL data: {e}')
        sys.exit(1)
    if len(args) > 1:
        with open(args[1], 'x', encoding='utf-8') as f:
            json.dump(tl, f, ensure_ascii=False, indent=1)
    print(len(tl['captions']), 'captions;', [(c['id'], c['from'], c['to'], c['top'], c['height']) for c in tl['cards']])
