#!/usr/bin/env python3
"""Rebuild mushaf/pageNNN.png from the King Fahd Complex 1441 Hafs vector artwork.

Source: https://qurancomplex.gov.sa/files/downloads/1441-mushaf-hafs-ai.zip
        (604 Adobe Illustrator files, one per page, each a PDF 1.5 with a single
        382.677 x 547.086 pt artboard). See NOTICE.md section 2 for the terms.

What this script does, per page:

  1. rasterises the page with poppler's pdftoppm at 300 dpi (1595 x 2280 px);
  2. finds the printed text area inside the green ornamental frame: the frame's
     side bands are the columns that are green over the full height, its top and
     bottom bands the rows that are green over the full width, and the text area
     is the white rectangle they enclose;
  3. takes the whole printed area and fits it inside a 12 px border of empty page on
     a 1024 x 1656 canvas, one scale for every page (the area measures about
     1062 x 1710 px at 300 dpi, 2 px clear of the frame), so nothing is clipped and no
     ink sits on the edge of the canvas;
  4. resamples it to the app's existing page geometry, 1024 x 1656;
  5. quantises to the ink greys the previous pages used (seven reachable: six
     greys and black) and writes a palette PNG whose 256-entry table holds those
     nine colours, black-padded after them, with a transparent background, so the
     page keeps taking the colour of the paper behind it.

Pages 1 and 2 are printed as a decorative panel rather than a full-page frame;
for those the same window size is centred on the panel instead, so the physical
scale of the text is the same as on every other page.

Dependencies: poppler-utils (pdftoppm), Python 3 with Pillow and numpy.

Usage:
    python3 tools/mushaf/render-pages.py --ai DIR --out mushaf
    python3 tools/mushaf/render-pages.py --ai DIR --out mushaf --pages 1-4
    python3 tools/mushaf/render-pages.py --out mushaf --manifest mushaf/pages.sha256
    python3 tools/mushaf/render-pages.py --out mushaf --verify mushaf/pages.sha256
"""
import argparse, hashlib, json, os, subprocess, sys, tempfile

import numpy as np
from PIL import Image

ZIP_SHA256 = 'c2fa8d93a7c4f689b58eb32756e1ae56cd1b7ce4826f63e09723be8b092224fb'
DPI = 300
INSET = 2                        # px kept clear of the frame's antialiased edge at 300 dpi
MARGIN = 12                      # px of empty page kept round the printed area in the output
OUT_W, OUT_H = 1024, 1656        # the app's page-image geometry (js/app.js, css/app.css)
GREYS = [223, 191, 159, 127, 95, 63, 31, 0]   # the 8 ink levels of the previous pages
BAND_MIN = 1500                  # a frame band is green down this many of 2280 rows


def ink_mask(im):
    a = np.asarray(im.convert('RGB')).astype(np.int16)
    lum = 0.299 * a[..., 0] + 0.587 * a[..., 1] + 0.114 * a[..., 2]
    return (lum < 150) & (a.max(2) - a.min(2) < 45)


def green_mask(im):
    a = np.asarray(im.convert('RGB')).astype(np.int16)
    return (a.max(2) - a.min(2) > 25) & (a[..., 1] > a[..., 0] + 5) & (a[..., 1] > a[..., 2] + 5)


def _runs(idx):
    """split a sorted index array into contiguous runs"""
    runs, cur = [], [idx[0]] if len(idx) else []
    for v in idx[1:]:
        if v == cur[-1] + 1:
            cur.append(v)
        else:
            runs.append((cur[0], cur[-1])); cur = [v]
    if cur:
        runs.append((cur[0], cur[-1]))
    return runs


def crop_box(im, size=None):
    """the window to keep, whether the page is framed or a panel, the printed area, its size

    On a framed page the printed area is the white rectangle inside the green frame: the
    frame's side bands are the outermost runs of columns that are green over the full
    height, its top and bottom bands the outermost runs of rows green over most of the
    width. The window is the largest 1024:1656 window that fits inside that area once
    INSET px are kept clear of its antialiased inner edge, centred on the area.

    Pages 1 and 2 are printed as a decorative panel instead of a full-page frame; there
    the window is the same size, centred on the panel, so the text keeps the same
    physical scale as on every other page.
    """
    W, H = im.size
    g = green_mask(im)
    col, row = g.sum(0), g.sum(1)
    side = [r for r in _runs(np.nonzero(col > BAND_MIN)[0]) if r[0] < W // 2] , \
           [r for r in _runs(np.nonzero(col > BAND_MIN)[0]) if r[0] >= W // 2]
    left, right = side
    if left and right:
        x0 = int(left[0][1]) + 1 + INSET
        x1 = int(right[-1][0]) - 1 - INSET
        rows = [r for r in _runs(np.nonzero(row > W // 3)[0])]
        y0 = int(rows[0][1]) + 1 + INSET
        y1 = int(rows[-1][0]) - 1 - INSET
        kind, inner = 'frame', (x0, y0, x1, y1)
        size = (x1 - x0 + 1, y1 - y0 + 1)   # the whole printed area, nothing cropped off it
        cx, cy = (x0 + x1) / 2.0, (y0 + y1) / 2.0
    else:
        ys, xs = np.nonzero(g)
        kind = 'panel'
        inner = (int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max()))
        if size is None:
            size = (1062, 1710)          # measured on the framed pages: the frame's inner area, 2 px in
        cx, cy = (inner[0] + inner[2]) / 2.0, (inner[1] + inner[3]) / 2.0
    cw, ch = size
    bx = max(0, min(int(round(cx - cw / 2)), W - cw))
    by = max(0, min(int(round(cy - ch / 2)), H - ch))
    if kind == 'frame':          # never let the window leave the printed area
        bx = max(inner[0], min(bx, inner[2] - cw))
        by = max(inner[1], min(by, inner[3] - ch))
    return (bx, by, bx + cw, by + ch), kind, inner, size


def page_image(crop_rgb):
    """1024x1656 palette PNG: transparent background, the 8 ink greys of the old pages

    The printed area is fitted inside a MARGIN-px border of empty page rather than run to
    the edge, so no glyph, diacritic, verse marker or descender can sit on the edge of the
    image on any page, whatever the print does with its own margins. The empty border is
    transparent, so it costs nothing on screen: the app's paper shows through it.
    """
    scale = min((OUT_W - 2 * MARGIN) / crop_rgb.width, (OUT_H - 2 * MARGIN) / crop_rgb.height)
    w, h = int(round(crop_rgb.width * scale)), int(round(crop_rgb.height * scale))
    small = crop_rgb.convert('L').resize((w, h), Image.LANCZOS)
    canvas = Image.new('L', (OUT_W, OUT_H), 255)
    canvas.paste(small, ((OUT_W - w) // 2, (OUT_H - h) // 2))
    lum = np.asarray(canvas).astype(np.int16)
    level = np.clip(np.round((255 - lum) / 32.0), 0, 7).astype(np.uint8)   # 0 = no ink
    idx = np.where(level == 0, 0, np.where(level >= 7, 8, level)).astype(np.uint8)
    pal = [255, 255, 255]
    for v in GREYS:
        pal += [v, v, v]
    out = Image.fromarray(idx, mode='P')
    out.putpalette(pal + [0, 0, 0] * (256 - len(GREYS) - 1))
    return out


def render(ai_path, dpi=DPI):
    with tempfile.TemporaryDirectory() as d:
        base = os.path.join(d, 'page')
        subprocess.run(['pdftoppm', '-r', str(dpi), '-png', '-singlefile', ai_path, base], check=True)
        return Image.open(base + '.png')


def sha256(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def build(ai_dir, out_dir, pages, rendered=None):
    os.makedirs(out_dir, exist_ok=True)
    report = []
    size = None
    for p in pages:
        if rendered:
            im = Image.open(os.path.join(rendered, f'{p:03d}.png'))
        else:
            im = render(os.path.join(ai_dir, f'{p:03d}___Hafs39__DM.ai'))
        box, kind, inner, size = crop_box(im, size if p > 2 else None)
        crop = im.crop(box)
        green = int(green_mask(crop).sum())
        out = page_image(crop)
        dst = os.path.join(out_dir, f'page{p:03d}.png')
        out.save(dst, optimize=True, transparency=0)
        a = np.asarray(out)
        ink = a > 0
        ys, xs = np.nonzero(ink)
        size = (box[2] - box[0], box[3] - box[1])
        row = dict(page=p, kind=kind, crop=list(box), printed_area=list(inner), window=list(size), green_px=green,
                   ink_px=int(ink.sum()), ink_bbox=[int(xs.min()), int(ys.min()), int(xs.max()), int(ys.max())],
                   bytes=os.path.getsize(dst), sha256=sha256(dst))
        report.append(row)
        print(f'{p:3d} {kind:5s} crop {box} ink {row["ink_px"]:7d} bbox {row["ink_bbox"]} {row["bytes"]:7d} B', flush=True)
    return report


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--ai', help='directory holding the 604 extracted .ai files')
    ap.add_argument('--rendered', help='use these already rasterised 300 dpi pages instead of --ai')
    ap.add_argument('--out', default='mushaf', help='directory the pageNNN.png files are written to')
    ap.add_argument('--pages', default='1-604')
    ap.add_argument('--report', help='write the per-page build report as JSON here')
    ap.add_argument('--manifest', help='write a sha256 manifest of the pages to this path')
    ap.add_argument('--verify', help='check the pages in --out against this sha256 manifest')
    args = ap.parse_args()

    if args.verify:
        want = {}
        for line in open(args.verify):
            h, name = line.split()
            want[name] = h
        bad = []
        for name, h in sorted(want.items()):
            path = os.path.join(args.out, name)
            got = sha256(path) if os.path.exists(path) else None
            if got != h:
                bad.append((name, h, got))
        print(f'{len(want)} pages in the manifest, {len(bad)} do not match')
        for name, h, got in bad[:20]:
            print(f'  {name}: manifest {h} file {got}')
        return 1 if bad else 0

    if not args.ai and not args.rendered:
        ap.error('--ai or --rendered is required unless --verify is used')
    lo, hi = (int(x) for x in args.pages.split('-'))
    report = build(args.ai, args.out, range(lo, hi + 1), args.rendered)
    if args.report:
        json.dump(report, open(args.report, 'w'), indent=1)
    if args.manifest:
        with open(args.manifest, 'w') as f:
            for r in report:
                f.write(f'{r["sha256"]}  page{r["page"]:03d}.png\n')
        print('manifest', args.manifest, sha256(args.manifest))
    return 0


if __name__ == '__main__':
    sys.exit(main())
