#!/usr/bin/env python3
"""Write tests/fixtures/ayah-rects.json: the geometry of a few pages read straight from the ayahinfo database, with
labelled points on those pages and the ayah a tap there must resolve to.

    python3 tools/quran-panel/make-fixture.py --db <dir>/ayahinfo_1024.db --out tests/fixtures/ayah-rects.json

The file is deliberately not derived from quran/ayah-boxes.json. It reads the source rows again and normalises them
here (x pair swapped when stored reversed, zero-area rows dropped, scaled to the 1024-wide print and rounded), so the
test that compares the shipped map against this file compares the map with the source, not with itself.

Each point carries the answer the owner's rule requires: a point inside exactly one ayah's rectangles opens that ayah,
a point inside more than one opens nothing. The points are found from the source rectangles alone, so the fixture says
what must happen without asking the app what happens.
"""
import argparse, json, os, sqlite3

PAGE_W, PAGE_H = 1024, 1656


def rows_of(c, table, page, has_w):
    out = []
    cols = "sura_number, ayah_number, min_x, max_x, min_y, max_y" + (", img_width" if has_w else "")
    for r in c.execute('select %s from "%s" where page_number = ? order by line_number, position' % (cols, table), (page,)):
        s, a, x0, x1, y0, y1 = r[:6]
        w = r[6] if has_w else PAGE_W
        if x1 < x0: x0, x1 = x1, x0
        if y1 < y0: y0, y1 = y1, y0
        scale = PAGE_W / (w or PAGE_W)
        b = [max(0, min(PAGE_W, round(x0 * scale))), max(0, min(PAGE_H, round(y0 * scale))),
             max(0, min(PAGE_W, round(x1 * scale))), max(0, min(PAGE_H, round(y1 * scale)))]
        if b[2] - b[0] < 1 or b[3] - b[1] < 1: continue
        out.append((s, a, b))
    return out


def hits(flat, x, y):
    """the distinct ayat whose own rectangles contain the point, from the source geometry"""
    out = []
    for (s, a, b) in flat:
        if b[0] <= x <= b[2] and b[1] <= y <= b[3] and (s, a) not in out: out.append((s, a))
    return out


def single_point(flat, s, a):
    """a point inside that ayah and no other, searched inside its own rectangles, widest first"""
    rects = sorted([b for (s2, a2, b) in flat if (s2, a2) == (s, a)], key=lambda b: -(b[2] - b[0]) * (b[3] - b[1]))
    for b in rects:
        for y in range(b[1] + 2, b[3] - 1, 3):
            for x in range(b[0] + 2, b[2] - 1, 3):
                if hits(flat, x, y) == [(s, a)]: return (x, y)
    return None


def build_page(c, table, page, has_w):
    flat = rows_of(c, table, page, has_w)
    ayat = {}
    for (s, a, b) in flat: ayat.setdefault((s, a), []).append(b)
    probes = []
    for (s, a) in sorted(ayat):
        p = single_point(flat, s, a)
        if p: probes.append({"x": p[0], "y": p[1], "expect": [s, a], "why": "inside %d:%d only" % (s, a)})
    # an ayah that runs over more than one line of the print: one point in each of its bands, same answer
    multi = None
    for (s, a) in sorted(ayat):
        bands = {b[1] // 20 for b in ayat[(s, a)]}
        if len(bands) > 1 and (multi is None or len(bands) > multi[0]): multi = (len(bands), s, a)
    if multi:
        _, s, a = multi
        bands = []
        for b in sorted(ayat[(s, a)], key=lambda b: b[1]):
            if b[1] // 20 in [x[0] for x in bands]: continue
            for y in range(b[1] + 2, b[3] - 1, 3):
                found = None
                for x in range(b[0] + 2, b[2] - 1, 3):
                    if hits(flat, x, y) == [(s, a)]: found = (x, y); break
                if found: bands.append((b[1] // 20, found)); break
        for i, (_, (x, y)) in enumerate(bands):
            probes.append({"x": x, "y": y, "expect": [s, a],
                           "why": "part %d of a multi-line ayah, %d:%d" % (i + 1, s, a)})
    # a point inside two ayat at once: the rule says nothing opens
    best = None
    for i in range(len(flat)):
        s1, a1, b1 = flat[i]
        for j in range(i + 1, len(flat)):
            s2, a2, b2 = flat[j]
            if (s1, a1) == (s2, a2): continue
            ix = min(b1[2], b2[2]) - max(b1[0], b2[0]); iy = min(b1[3], b2[3]) - max(b1[1], b2[1])
            if ix > 0 and iy > 0 and (best is None or ix * iy > best[0]):
                best = (ix * iy, (max(b1[0], b2[0]) + min(b1[2], b2[2])) // 2,
                        (max(b1[1], b2[1]) + min(b1[3], b2[3])) // 2, (s1, a1), (s2, a2))
    if best:
        _, x, y, one, two = best
        probes.append({"x": x, "y": y, "expect": None,
                       "why": "inside %d:%d and %d:%d at once, so nothing opens" % (one[0], one[1], two[0], two[1])})
    # bare paper between two lines, inside the block of text rather than in the margin
    top = min(b[1] for (_, _, b) in flat); bot = max(b[3] for (_, _, b) in flat)
    for y in range(top + 10, bot - 10, 3):
        done = False
        for x in range(60, PAGE_W - 60, 5):
            if not hits(flat, x, y):
                probes.append({"x": x, "y": y, "expect": None, "why": "bare paper: no rectangle covers it"})
                done = True; break
        if done: break
    out, seen = [], set()
    for q in probes:
        if (q["x"], q["y"]) in seen: continue
        seen.add((q["x"], q["y"])); out.append(q)
    return {"p": page, "ayat": [[s, a, sorted(ayat[(s, a)])] for (s, a) in sorted(ayat)], "probes": out}


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", required=True)
    ap.add_argument("--out", required=True)
    ap.add_argument("--pages", default="1,2,233,454,604")
    a = ap.parse_args()
    c = sqlite3.connect(a.db)
    names = {r[0] for r in c.execute("select name from sqlite_master where type='table'")}
    table = next(t for t in ("glyphs", "word_bounds", "ayahinfo", "ayah_info", "words") if t in names)
    has_w = "img_width" in {r[1] for r in c.execute('PRAGMA table_info("%s")' % table)}
    pages = [build_page(c, table, int(p), has_w) for p in a.pages.split(",") if p.strip()]
    doc = {"v": 1, "w": PAGE_W, "h": PAGE_H,
           "src": "read from the source database's %s table by tools/quran-panel/make-fixture.py; normalised here, "
                  "independently of quran/ayah-boxes.json" % table,
           "pages": pages}
    os.makedirs(os.path.dirname(os.path.abspath(a.out)), exist_ok=True)
    with open(a.out, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, indent=1)
        f.write("\n")
    print("%s: %d pages, %d ayat, %d probes" % (a.out, len(pages), sum(len(p["ayat"]) for p in pages),
                                                sum(len(p["probes"]) for p in pages)))
    for p in pages:
        print("  p%d: %d ayat, %d probes" % (p["p"], len(p["ayat"]), len(p["probes"])))


if __name__ == "__main__":
    main()
