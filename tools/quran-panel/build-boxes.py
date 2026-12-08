#!/usr/bin/env python3
"""Build quran/ayah-boxes.json from an ayahinfo database.

    python3 tools/quran-panel/build-boxes.py --db ayahinfo_1024.db --width 1024 --src "..." --out .

The source is one row per word (and per ayah rosette) with the pixel rectangle it occupies on the page image. Rows are
normalised on the way in: a row whose max_x is below its min_x has the pair swapped, and a zero-area row is dropped.
Nothing here measures or infers a position: the rectangles are the source's own, scaled by the page width when the
source was rendered at another width.
"""
import argparse, json, os, sqlite3

PAGE_W, PAGE_H = 1024, 1656
CANDIDATES = ("word_bounds", "ayahinfo", "ayah_info", "glyphs", "words")

def pick_table(c):
    names = {r[0] for r in c.execute("select name from sqlite_master where type='table'")}
    for t in CANDIDATES:
        if t in names: return t
    for t in sorted(names):
        cols = {r[1] for r in c.execute('PRAGMA table_info("%s")' % t)}
        if {"page_number", "sura_number", "ayah_number", "min_x", "max_x", "min_y", "max_y"} <= cols: return t
    raise SystemExit("no table with page/sura/ayah and a rectangle; saw: " + ", ".join(sorted(names)))

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--db", required=True)
    ap.add_argument("--out", default=".")
    ap.add_argument("--width", type=int, default=0, help="page width of the source rectangles; read from img_width when absent")
    ap.add_argument("--src", default="", help="provenance line recorded in the file")
    a = ap.parse_args()
    c = sqlite3.connect(a.db)
    t = pick_table(c)
    cols = {r[1] for r in c.execute('PRAGMA table_info("%s")' % t)}
    order = " order by page_number" + (", line_number" if "line_number" in cols else "") + \
            (", position" if "position" in cols else (", line_position" if "line_position" in cols else ""))
    rows = c.execute('select page_number, sura_number, ayah_number, min_x, max_x, min_y, max_y%s from "%s"%s'
                     % (", img_width" if "img_width" in cols else "", t, order)).fetchall()
    widths = {r[7] for r in rows} if "img_width" in cols else set()
    src_w = a.width or (widths.pop() if len(widths) == 1 else 0)
    if not src_w:
        raise SystemExit("source width unknown: pass --width (saw img_width values %s)" % (sorted(widths) or "none"))
    scale = PAGE_W / src_w
    pages, swapped, zero, kept = {}, 0, 0, 0
    for r in rows:
        pg, s, ay, x0, x1, y0, y1 = r[0], r[1], r[2], r[3], r[4], r[5], r[6]
        if x1 < x0: x0, x1 = x1, x0; swapped += 1
        if y1 < y0: y0, y1 = y1, y0
        box = [max(0, min(PAGE_W, round(x0 * scale))), max(0, min(PAGE_H, round(y0 * scale))),
               max(0, min(PAGE_W, round(x1 * scale))), max(0, min(PAGE_H, round(y1 * scale)))]
        if box[2] - box[0] < 1 or box[3] - box[1] < 1: zero += 1; continue
        pages.setdefault(pg, {}).setdefault((s, ay), []).append(box)
        kept += 1
    out = []
    for pg in range(1, 605):
        per = pages.get(pg, {})
        out.append({"p": pg, "ayat": [[s, ay, sorted(v)] for (s, ay), v in sorted(per.items())]})
    doc = {"v": 1, "w": PAGE_W, "h": PAGE_H, "srcW": src_w, "scale": round(scale, 6),
           "src": a.src or os.path.basename(a.db),
           "counts": {"boxes": kept, "pages": len(pages), "ayat": sum(len(p["ayat"]) for p in out),
                      "swapped": swapped, "dropped": zero},
           "pages": out}
    path = os.path.join(a.out, "quran", "ayah-boxes.json")
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        json.dump(doc, f, ensure_ascii=False, separators=(",", ":"))
    print("quran/ayah-boxes.json %.1f MB  boxes %d  ayat %d  pages %d  swapped %d  dropped %d  srcW %d  scale %.6f"
          % (os.path.getsize(path) / 1e6, kept, doc["counts"]["ayat"], len(pages), swapped, zero, src_w, scale))

if __name__ == "__main__":
    main()
