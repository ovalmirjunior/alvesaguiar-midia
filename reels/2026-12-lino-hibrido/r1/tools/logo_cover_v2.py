#!/usr/bin/env python3
"""Cover the dark logo on the tablet back of a Flow clip by tracking it and inpainting it with the grey around it.
usage: logo_cover.py <in.mp4> <out_frames_dir> <track.csv> <x> <y> <w> <h> <t_ref>
<x> <y> <w> <h>: the logo box (source px) on the frame at <t_ref> s. Writes PNG frames and a track CSV
(frame, x, y, score, mask_px). The input file is only read."""
import csv, os, sys
import cv2
import numpy as np

src, out_dir, track_csv = sys.argv[1], sys.argv[2], sys.argv[3]
bx, by, bw, bh = (int(v) for v in sys.argv[4:8])
t_ref = float(sys.argv[8])
os.makedirs(out_dir, exist_ok=True)
cap = cv2.VideoCapture(src)
frames = []
while True:
    ok, f = cap.read()
    if not ok:
        break
    frames.append(f)
cap.release()
fps = 24.0
ref_i = int(round(t_ref * fps))
PAD = 6
gray = [cv2.cvtColor(f, cv2.COLOR_BGR2GRAY) for f in frames]
tpl = gray[ref_i][by - PAD:by + bh + PAD, bx - PAD:bx + bw + PAD].copy()
th, tw = tpl.shape
SEARCH = 90


def track(order):
    pos = {ref_i: (bx - PAD, by - PAD, 1.0)}
    px, py = bx - PAD, by - PAD
    cur_tpl = tpl
    for i in order:
        g = gray[i]
        x0, y0 = max(0, px - SEARCH), max(0, py - SEARCH)
        x1, y1 = min(g.shape[1], px + tw + SEARCH), min(g.shape[0], py + th + SEARCH)
        win = g[y0:y1, x0:x1]
        res = cv2.matchTemplate(win, cur_tpl, cv2.TM_CCOEFF_NORMED)
        _, score, _, loc = cv2.minMaxLoc(res)
        px, py = x0 + loc[0], y0 + loc[1]
        pos[i] = (px, py, float(score))
        # fixed template: an updated one drifted onto plain grey in the first demo run
    return pos


pos = {}
pos.update(track(range(ref_i + 1, len(frames))))
pos.update(track(range(ref_i - 1, -1, -1)))
pos[ref_i] = (bx - PAD, by - PAD, 1.0)
rows = []
for i, f in enumerate(frames):
    px, py, score = pos[i]
    roi = f[py:py + th, px:px + tw]
    g = cv2.cvtColor(roi, cv2.COLOR_BGR2GRAY).astype(np.float32)
    border = np.concatenate([g[:3, :].ravel(), g[-3:, :].ravel(), g[:, :3].ravel(), g[:, -3:].ravel()])
    bg = float(np.median(border))
    mask = (g < bg - 12).astype(np.uint8) * 255
    mask[:3, :] = 0
    mask[-3:, :] = 0
    mask[:, :3] = 0
    mask[:, -3:] = 0
    mask = cv2.dilate(mask, np.ones((5, 5), np.uint8), iterations=1)
    full = np.zeros(f.shape[:2], np.uint8)
    full[py:py + th, px:px + tw] = mask
    outf = cv2.inpaint(f, full, 6, cv2.INPAINT_TELEA)
    # soften the patch edge so the grey gradient stays smooth
    blur = cv2.GaussianBlur(outf, (7, 7), 0)
    soft = cv2.GaussianBlur(full, (9, 9), 0).astype(np.float32)[..., None] / 255.0
    outf = (outf * (1 - soft) + blur * soft).astype(np.uint8)
    cv2.imwrite(os.path.join(out_dir, f"f{i:04d}.png"), outf)
    rows.append([i, px, py, round(score, 4), int((mask > 0).sum())])
with open(track_csv, "w", newline="") as fh:
    w = csv.writer(fh)
    w.writerow(["frame", "x", "y", "score", "mask_px"])
    w.writerows(rows)
print("frames", len(frames), "min_score", min(r[3] for r in rows), "max_mask_px", max(r[4] for r in rows))
