"""memory2.py look <out.jpg> <film frames, 0,118,...> | film <new R1.mp4> <new L1.mp4>: the shop as a memory. The OP, 2026-12-25T19:53:07.371Z: "deveria dar um blur em volta da imagem, para mostrar que era uma lembrança".
A filter on finished frames, under all graphics (cards, captions and mark come later, in the edit). Shot R1, film frames 0 to 171: the picture goes soft and a little hazy towards its edges; his face, the monitor and the form stay as they are. v2, the OP, 2026-12-25T20:20:18.618Z: "A névoa em volta do braço pode deixar no r12, acho que só um pouco mais suave a transição seria melhor": the way from sharp to soft is much longer, and it runs through many small steps, so no sharp outline shines through a soft one. Film frames 148 to 187: the softness closes over the shop while it dissolves into the room, and the room comes out of it sharp. The passage stands in the pause between the voices: r2 ends at frame 159.8, l1 begins at 176.8."""
import sys, cv2, numpy as np
from pathlib import Path
RR = Path('/Users/valmirjunior/dev/vision/scratch/lino-r12'); R1, L1 = RR / 'S/o/film-q05-n32', RR / 'L/o/v-v1-L1-n44'; W, H, CUT = 1080, 1920, 172
Y, X = np.mgrid[0:H, 0:W].astype(np.float32); st = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
def box(x0, y0, x1, y1, f): dx = np.maximum(np.maximum(x0 - X, X - x1), 0); dy = np.maximum(np.maximum(y0 - Y, Y - y1), 0); return 1 - st(0, f, np.hypot(dx, dy))
# middle and half sizes of the clear field for each part; keep: places that stay clear (box, feather, how much)
PART = {'A': ((560, 860, 425, 700), [((40, 712, 372, 950), 60, .95), ((90, 95, 440, 245), 60, .62)]), 'B': ((540, 960, 500, 640), [((120, 730, 960, 1216), 70, 1.)]), 'C': ((430, 900, 440, 740), [((25, 1090, 290, 1330), 70, .8)])}
D = {k: np.sqrt(((X - c[0]) / c[2]) ** 2 + ((Y - c[1]) / c[3]) ** 2) for k, (c, _) in PART.items()}; KEEP = {k: 1 - np.max([a * box(*b, f) for b, f, a in q], 0) for k, (_, q) in PART.items()}
SIG = (0, 1.2, 2.5, 4.5, 7.5, 12, 18, 26, 34); CREAM = np.array([225, 241, 250], np.float32) / 255      # blue, green, red
def soft(I, m):      # m 0 to 1: how soft, point by point; in linear light, so that lamps stay bright
    L = (I / 255) ** 2.2; P = [L]
    for s in SIG[1:]: k = 1 if s < 7 else 2 if s < 15 else 4; q = cv2.resize(L, (W // k, H // k), interpolation=cv2.INTER_AREA) if k > 1 else L; q = cv2.GaussianBlur(q, (0, 0), s / k, borderType=cv2.BORDER_REPLICATE); P.append(cv2.resize(q, (W, H), interpolation=cv2.INTER_CUBIC) if k > 1 else q)
    x = np.clip(m, 0, 1) * (len(SIG) - 1); o = np.zeros_like(L)
    for i, p in enumerate(P): o += p * np.clip(1 - np.abs(x - i), 0, 1)[..., None]
    return np.clip(o, 0, 1) ** (1 / 2.2)
def haze(p, h): h = h[..., None]; return p * (1 - h) + (1 - (1 - p) * (1 - CREAM * .82)) * h
FR = {d: {int(p.stem): p for p in d.rglob('*.jpg')} for d in (R1, L1)}; assert [sorted(v) for v in FR.values()] == [list(range(172)), list(range(138))]
rd = lambda d, i: cv2.imread(str(FR[d][i])).astype(np.float32)
def memory(i, close):      # frame i of the shop; close 0 to 1: the softness runs to the middle
    k = 'A' if i < 106 else 'B' if i < 133 else 'C'; e = st(.62 - 1.3 * close, 1.72 - 1.2 * close, D[k]) * (KEEP[k] * (1 - close) + close); return haze(soft(rd(R1, i), e), np.clip(.05 + .48 * e + .12 * close, 0, .8))
def frame(f):
    close = float(st(148, 171, f)); a = 1 - float(st(157, 180, f))      # a: how much of the shop is left
    if a >= 1: return memory(f, close)
    b = 1 - float(st(166, 187, f)); room = rd(L1, max(f - CUT, 0))
    if b <= 0: return room / 255
    m = np.full((H, W), b * .8, np.float32); room = haze(soft(room, m), m * .45); return room if a <= 0 else memory(min(f, CUT - 1), close) * a + room * (1 - a)
if __name__ == '__main__':
    if sys.argv[1] == 'look': cv2.imwrite(sys.argv[2], np.hstack([cv2.resize(np.round(np.clip(frame(int(x)), 0, 1) * 255).astype(np.uint8), (486, 864), interpolation=cv2.INTER_AREA) for x in sys.argv[3].split(',')]), [cv2.IMWRITE_JPEG_QUALITY, 93])
    else:      # film <new R1.mp4> <new L1.mp4>: the frames go straight into the coder, in the form of S/gen/clip2.sh
        import multiprocessing as mp, os, subprocess
        def one(f):
            if f >= CUT + 16: return cv2.imread(str(FR[L1][f - CUT])).tobytes()
            g = np.random.default_rng(f).normal(0, 1.3, (H, W, 1)).astype(np.float32) / 255 * (1 if f < CUT else 1 - (f - CUT) / 16)      # a fine grain, new in each frame: the haze shows no steps after the coding
            return np.round(np.clip(frame(f) + g, 0, 1) * 255).astype(np.uint8).tobytes()
        with mp.get_context('fork').Pool(4) as p:
            for out, r in ((sys.argv[2], range(CUT)), (sys.argv[3], range(CUT, CUT + 138))):
                if os.path.exists(out): sys.exit('exists: ' + out)
                c = subprocess.Popen(['/opt/homebrew/bin/ffmpeg', '-v', 'error', '-n', '-f', 'rawvideo', '-pix_fmt', 'bgr24', '-s', f'{W}x{H}', '-framerate', '24', '-i', '-', '-vf', 'scale=out_color_matrix=bt709:out_range=tv:flags=lanczos+accurate_rnd+full_chroma_int,format=yuv420p', '-c:v', 'libx264', '-crf', '16', '-preset', 'slow', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', '-movflags', '+faststart', '-an', out], stdin=subprocess.PIPE)
                for b in p.imap(one, r, chunksize=2): c.stdin.write(b)
                c.stdin.close(); print(out, 'exit', c.wait())
