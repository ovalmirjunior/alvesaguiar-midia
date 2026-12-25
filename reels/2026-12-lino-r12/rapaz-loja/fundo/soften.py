"""soften.py <A|B|C> <picture of the page, 1512 x 2688> <out.png> [R in px of the frame] [mask.png]: the shop out of focus, as a lens does it. The OP, 2026-12-25T19:05:33.462Z: "Desfocar a loja (Recommended)" · the words on the monitor stay sharp.
Layers from far to near, each a drawn shape in points of the first plate (756 px wide): the far place (its softness goes with the depth: walls full, ceiling and floor less towards the lens), then posts, sign, counter with monitor. A layer takes its colour only from its own points (weights), so nothing sharp bleeds into the soft place and no light rim stands around the monitor. In linear light, with a round opening."""
import sys, cv2, numpy as np
K, src, out = sys.argv[1:4]; R = float(sys.argv[4]) if len(sys.argv) > 4 else 12.0; SC = {'A': 1.07, 'B': 1.0, 'C': 1.25}[K]
I = cv2.imread(src).astype(np.float32) / 255; H, W = I.shape[:2]; k = W / 756; I = I ** 2.2; R1 = R / SC / (1080 / W)      # radius in points of this picture
def shape(*parts):      # polygons, ellipses (cx, cy, rx, ry), lines [(points), width]; soft edge of one point
    z = 4; m = np.zeros((H * z // 2, W * z // 2), np.uint8); f = k * z / 2
    for p in parts:
        if isinstance(p, tuple): cv2.ellipse(m, (round(p[0] * f), round(p[1] * f)), (round(p[2] * f), round(p[3] * f)), 0, 0, 360, 255, -1)
        elif not isinstance(p[1], list): cv2.polylines(m, [np.round(np.array(p[0]) * f).astype(np.int32)], False, 255, round(p[1] * f))
        else: cv2.fillPoly(m, [np.round(np.array(p) * f).astype(np.int32)], 255)
    return cv2.resize(m, (W, H), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
def disc(x, r):
    if r < .6: return x
    n = int(np.ceil(r)) + 1; y, u = np.mgrid[-n:n + 1, -n:n + 1]; q = np.clip(r + .5 - np.hypot(u, y), 0, 1).astype(np.float32); return cv2.filter2D(x, -1, q / q.sum(), borderType=cv2.BORDER_REPLICATE)
def own(m, r): w = m[..., None]; a = disc(I * w, r); b = disc(m, r)[..., None]; return a / np.maximum(b, 1e-4), b
def fat(m, px): return cv2.dilate(m, cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (2 * px + 1, 2 * px + 1)))
post = lambda l, r, t, b, base, br: ([[l, t], [r, t], [r - 1.5, b], [l - 1.5, b]], base, [[l - 3.5, br[0]], [r + 2.5, br[0]], [r + 2.5, br[1]], [l - 3.5, br[1]]])
P3 = ([[704.5, 725], [731, 725], [728.8, 860], [725.6, 1080], [699.6, 1080], [702.4, 860]], [[701, 731], [733.5, 731], [733.5, 771], [701, 771]], [[654.6, 1078], [658, 1069.5], [668, 1063], [683, 1058.6], [700, 1057.2], [712, 1057.2], [728, 1059.6], [745, 1065.5], [761, 1073], [761, 1111], [740, 1114.7], [722, 1115.6], [700, 1112.7], [680, 1106.7], [665, 1099.4], [656, 1091.4], [654.2, 1085]])      # the nearest queue post, the same in A and C
if K == 'A':
    mon = [[39, 508], [42, 504.3], [50, 503.3], [254, 500.3], [258, 502.5], [267.3, 655], [266, 659], [262, 660.7], [57, 677.7], [52, 677], [49.5, 672]]
    near = [mon, [[131, 665], [166, 662], [169, 697], [129.5, 698]], [[93, 702], [100, 697.3], [130, 694.5], [187, 688.3], [217, 701.5], [217, 707], [122, 713], [93, 706]], [[[115, 673], [114, 680], [110.5, 690], [107, 698]], 2.6], [[[214, 688], [223, 684.7], [240, 687], [262, 692.5], [284, 695]], 2.6],
            [[281, 684], [283, 677], [289, 672.6], [322, 671.3], [328, 673.8], [355, 697], [355, 709], [300, 709], [283, 698]],
            [[-5, 706.3], [92, 699], [190, 689.3], [280, 681], [380, 672], [440, 666.6], [535, 656.9], [545, 657.4], [620, 670.2], [695.4, 683.2], [695.6, 701.3], [672.6, 704.3], [669.5, 860], [666, 1022], [653, 1027], [653, 1057], [-5, 1252]]]
    L = [(.38, [[[77, 109], [80, 108], [305, 139], [307, 142], [306, 208], [303, 209.5], [79, 184], [77, 181]], [[[108.5, 0], [109.5, 110]], 1.6], [[[276, 0], [277, 134]], 1.6]]), (.2, [*P3, [[729, 740], [760, 747.5], [760, 772], [729, 762]]]), (0, near)]; Y0, low = 1160, 0.
if K == 'B':
    near = [[[77, 504], [78.5, 500], [82, 498.4], [673.4, 498.6], [677.2, 500], [678.4, 504], [678.7, 866], [677.2, 870.5], [673.4, 872], [82, 872.3], [78, 870.5], [77, 866]], [[337, 868], [420, 868], [420, 940], [336, 940]], [[[320, 870], [321, 880], [317.5, 893], [315, 906]], 4], [[[531, 900.8], [538, 902.5], [547, 909]], 4], [[-5, 904.6], [760, 904.6], [760, 1400], [-5, 1400]]]; L = [(0, near)]; Y0, low = 1400, 0.
if K == 'C':
    cnt = [[-5, 707], [253, 684.3], [262, 685.5], [382.2, 719.5], [382.2, 741], [361.3, 743.7], [361.3, 1106], [339, 1112.5], [339, 1152], [-5, 1252]]
    L = [(.43, [*post(368.8, 386.2, 655, 889, (388, 896, 29.5, 15), (657, 684)), [[386, 664], [504, 689], [504, 706.5], [386, 678.5]]]), (.31, [*post(506, 526.6, 683, 963, (514.5, 970, 46.5, 20.5), (688, 721)), [[527, 696.5], [702, 736], [702, 757.5], [527, 715.5]]]), (.14, [*P3, [[731, 741], [760, 748], [760, 771], [731, 762]]]), (.16, [cnt])]; Y0, low = 1160, .12
M = [(r, shape(*p)) for r, p in L]; allm = np.max([m for _, m in M], 0); far = 1 - fat(allm, 3); YH = 545 * k; y = np.arange(H, dtype=np.float32)
depth = np.where(y < YH, 1 - .35 * (YH - y) / YH, np.clip(1 - (y - YH) / (Y0 * k - YH), low, 1)); depth = cv2.GaussianBlur(depth[:, None].astype(np.float32), (1, 61), 12)[:, 0]
if K != 'C': depth = np.where(y < 760 * k, np.maximum(depth, 1 - np.clip((y - 700 * k) / (60 * k), 0, 1) * (1 - depth)), depth)      # what stands on the floor at the back (shelves, machines) is as far as the wall
else: depth = np.where(y < 760 * k, np.maximum(depth, 1 - np.clip((y - 660 * k) / (100 * k), 0, 1) * (1 - depth)), depth)
lv = np.linspace(0, 1, 7); pics = [own(far, max(R1 * q, .6))[0] if q else np.where(far[..., None] > .5, I, own(far, R1 * lv[1])[0]) for q in lv]; x = depth * 6; i = np.minimum(x.astype(int), 5); f = (x - i)[:, None, None]; P = np.stack(pics); rows = np.arange(H); C = P[i, rows] * (1 - f) + P[i + 1, rows] * f
hole = own(far, R1)[1][..., 0] < 2e-3; wide = own(far, 60)[0]; C = np.where(hole[..., None], wide, C)      # deep under the counter: never seen
for j, (r, m) in enumerate(M):
    nearer = np.max([q for _, q in M[j + 1:]], 0) if j + 1 < len(M) else np.zeros_like(m); col, _ = own(np.clip(m - fat(nearer, 2), 0, 1) if nearer.any() else m, max(R1 * r, 0)) if r else (I, 0); a = disc(m, R1 * r)[..., None]; C = col * a + C * (1 - a)
o = np.clip(C, 0, 1) ** (1 / 2.2) * 255; cv2.imwrite(out, np.round(o).astype(np.uint8)); print(K, 'R', R, 'px of the frame,', round(R1, 1), 'points; layers', [(r, round(float(m.mean()), 3)) for r, m in M])
if len(sys.argv) > 5: v = (I ** (1 / 2.2) * 255 * .55); v[..., 2] += 110 * allm; cv2.imwrite(sys.argv[5], np.clip(v, 0, 255).astype(np.uint8))
