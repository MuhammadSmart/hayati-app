# Measure the painted label contrast in the sunnah toggle shots.
# For each button: background = the most common colour inside the button, text = the pixel furthest from it.
# usage: python3 tools/review/measure-sunan.py OUTDIR
import json
import sys
import glob
import os
from collections import Counter

from PIL import Image


def lum(rgb):
    out = []
    for v in rgb[:3]:
        v /= 255.0
        out.append(v / 12.92 if v <= 0.03928 else ((v + 0.055) / 1.055) ** 2.4)
    return 0.2126 * out[0] + 0.7152 * out[1] + 0.0722 * out[2]


def ratio(a, b):
    la, lb = lum(a), lum(b)
    hi, lo = max(la, lb), min(la, lb)
    return (hi + 0.05) / (lo + 0.05)


out = sys.argv[1]
rows = []
for jf in sorted(glob.glob(os.path.join(out, '*.json'))):
    meta = json.load(open(jf))
    img = Image.open(jf[:-5] + '.png').convert('RGB')
    dpr = meta['dpr']
    cx, cy = meta['clip']['x'], meta['clip']['y']
    worst = None
    for b in meta['btns']:
        x0 = int((b['x'] - cx + 3) * dpr)
        y0 = int((b['y'] - cy + 3) * dpr)
        x1 = int((b['x'] - cx + b['w'] - 3) * dpr)
        y1 = int((b['y'] - cy + b['h'] - 3) * dpr)
        crop = img.crop((x0, y0, max(x0 + 1, x1), max(y0 + 1, y1)))
        px = list(crop.getdata())
        bg = Counter(px).most_common(1)[0][0]
        text = max(px, key=lambda p: abs(lum(p) - lum(bg)))
        r = ratio(text, bg)
        if worst is None or r < worst[1]:
            worst = (b['label'], r, bg, text, b['on'])
    rows.append((os.path.basename(jf)[:-5], worst))

for name, (label, r, bg, text, on) in rows:
    print(f'{name:34s} worst "{label}" {"logged" if on else "unlogged":9s} bg={bg} text={text} contrast={r:.2f}:1')
