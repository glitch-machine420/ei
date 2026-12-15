#!/usr/bin/env python3
"""Masked pixel-diff for ei UI baselines (D0 R2, owner ruling D-040).

Exactly two mask kinds are allowed:
  (a) system bars (status bar + navigation bar), from device insets;
  (b) the build-stamp element bounding box, from the DOM.
Everything outside the masks must be EXACTLY zero difference. No tolerance.

Usage:
  pixel-diff.py BASELINE CANDIDATE MASKS.json [--cap 0.12] [--report OUT.json]
  pixel-diff.py --self-test BASELINE MASKS.json

MASKS.json: {"width":W,"height":H,"orientation":"portrait",
             "masks":[{"label":"status-bar","x":0,"y":0,"w":1080,"h":121}, ...]}
Exit codes: 0 = zero diff outside masks; 1 = non-zero diff; 2 = dimension
mismatch; 3 = mask area over cap.
"""
import argparse
import json
import sys

from PIL import Image


def load_masks(path):
    with open(path) as f:
        spec = json.load(f)
    return spec


def mask_area_px(spec):
    return sum(int(m["w"]) * int(m["h"]) for m in spec["masks"])


def diff_count(a, b, spec):
    """Count pixels differing outside masks; return (count, bbox or None)."""
    if a.size != b.size:
        return None
    w, h = a.size
    ap = a.convert("RGB").load()
    bp = b.convert("RGB").load()
    masked = [[False] * w for _ in range(h)]
    for m in spec["masks"]:
        x0, y0 = int(m["x"]), int(m["y"])
        x1, y1 = x0 + int(m["w"]), y0 + int(m["h"])
        for y in range(max(0, y0), min(h, y1)):
            row = masked[y]
            for x in range(max(0, x0), min(w, x1)):
                row[x] = True
    count = 0
    minx, miny, maxx, maxy = w, h, -1, -1
    for y in range(h):
        row = masked[y]
        for x in range(w):
            if row[x]:
                continue
            if ap[x, y] != bp[x, y]:
                count += 1
                if x < minx:
                    minx = x
                if x > maxx:
                    maxx = x
                if y < miny:
                    miny = y
                if y > maxy:
                    maxy = y
    bbox = None if count == 0 else {"x": minx, "y": miny, "w": maxx - minx + 1, "h": maxy - miny + 1}
    return count, bbox


def first_unmasked_pixel(spec, w, h, prefer_center=False):
    masked = [[False] * w for _ in range(h)]
    for m in spec["masks"]:
        x0, y0 = int(m["x"]), int(m["y"])
        for y in range(max(0, y0), min(h, y0 + int(m["h"]))):
            for x in range(max(0, x0), min(w, x0 + int(m["w"]))):
                masked[y][x] = True
    if prefer_center:
        cx, cy = w // 2, h // 2
        for r in range(0, max(w, h)):
            for y in range(max(0, cy - r), min(h, cy + r + 1)):
                for x in range(max(0, cx - r), min(w, cx + r + 1)):
                    if not masked[y][x]:
                        return x, y
        return None
    for y in range(h):
        for x in range(w):
            if not masked[y][x]:
                return x, y
    return None


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("baseline", nargs="?")
    ap.add_argument("candidate", nargs="?")
    ap.add_argument("masks", nargs="?")
    ap.add_argument("--cap", type=float, default=0.12, help="max combined mask fraction")
    ap.add_argument("--report", default=None)
    ap.add_argument("--self-test", action="store_true")
    args = ap.parse_args()

    if args.self_test:
        if args.masks is None and args.candidate and args.candidate.endswith(".json"):
            args.masks = args.candidate
            args.candidate = None
        if not args.baseline or not args.masks:
            ap.error("--self-test requires BASELINE and MASKS.json")
        spec = load_masks(args.masks)
        base = Image.open(args.baseline)
        w, h = base.size
        area = mask_area_px(spec)
        frac = area / (w * h)
        print(json.dumps({"selftest": "start", "size": [w, h], "mask_fraction": round(frac, 4)}))
        if frac > args.cap:
            print(json.dumps({"result": "FAIL-MASK-CAP", "mask_fraction": frac}))
            return 3
        results = {}
        # (1) 1-px colour change outside masks -> must be non-zero.
        img1 = base.copy().convert("RGB")
        pt = first_unmasked_pixel(spec, w, h)
        x, y = pt
        old = img1.getpixel((x, y))
        img1.putpixel((x, y), tuple(min(255, c + 37) for c in old))
        c1, _ = diff_count(base.convert("RGB"), img1, spec)
        results["one_pixel_outside"] = c1
        # (2) 1-px shift of a 24x24 element outside masks -> must be non-zero.
        # Pick a content-bearing region (many distinct colours), else shifting
        # a solid area would be a no-op.
        img2 = base.copy().convert("RGB")
        masked = [[False] * w for _ in range(h)]
        for m in spec["masks"]:
            for yy in range(max(0, int(m["y"])), min(h, int(m["y"]) + int(m["h"]))):
                for xx in range(max(0, int(m["x"])), min(w, int(m["x"]) + int(m["w"]))):
                    masked[yy][xx] = True
        cx = cy = None
        for cand_y in range(h // 4, h - 40, 6):
            for cand_x in range(w // 4, w - 40, 6):
                if masked[cand_y][cand_x] or masked[cand_y + 24][cand_x + 24]:
                    continue
                region = img2.crop((cand_x, cand_y, cand_x + 24, cand_y + 24))
                if len(set(region.getdata())) > 12:
                    cx, cy = cand_x, cand_y
                    break
            if cx is not None:
                break
        if cx is None:
            print(json.dumps({"result": "FAIL-NO-CONTENT-REGION"}))
            return 1
        region = img2.crop((cx, cy, cx + 24, cy + 24))
        img2.paste(region, (cx + 1, cy))
        c2, _ = diff_count(base.convert("RGB"), img2, spec)
        results["one_px_shift_outside"] = c2
        # (3) control: 1-px change INSIDE a mask -> must be zero.
        img3 = base.copy().convert("RGB")
        m0 = spec["masks"][0]
        img3.putpixel((int(m0["x"]) + 2, int(m0["y"]) + 2), (255, 0, 255))
        c3, _ = diff_count(base.convert("RGB"), img3, spec)
        results["one_pixel_inside_mask_control"] = c3
        ok = (c1 or 0) > 0 and (c2 or 0) > 0 and c3 == 0
        print(json.dumps({"selftest": results, "result": "PASS" if ok else "FAIL"}))
        return 0 if ok else 1

    if not (args.baseline and args.candidate and args.masks):
        ap.error("BASELINE CANDIDATE MASKS.json are required (or --self-test)")
    spec = load_masks(args.masks)
    base = Image.open(args.baseline)
    cand = Image.open(args.candidate)
    report = {
        "baseline": args.baseline,
        "candidate": args.candidate,
        "baseline_size": list(base.size),
        "candidate_size": list(cand.size),
        "masks": spec["masks"],
    }
    if base.size != cand.size:
        report["result"] = "FAIL-DIMENSIONS"
        print(json.dumps(report, indent=1))
        if args.report:
            json.dump(report, open(args.report, "w"), indent=1)
        return 2
    w, h = base.size
    if (spec.get("width"), spec.get("height")) not in (None, (w, h)):
        report["result"] = "FAIL-MASK-SIZE-MISMATCH"
        print(json.dumps(report, indent=1))
        return 2
    frac = mask_area_px(spec) / (w * h)
    report["mask_fraction"] = round(frac, 4)
    report["mask_cap"] = args.cap
    if frac > args.cap:
        report["result"] = "FAIL-MASK-CAP"
        print(json.dumps(report, indent=1))
        if args.report:
            json.dump(report, open(args.report, "w"), indent=1)
        return 3
    count, bbox = diff_count(base, cand, spec)
    report["differing_pixels_outside_masks"] = count
    report["diff_bbox"] = bbox
    report["result"] = "ZERO" if count == 0 else "NONZERO"
    print(json.dumps(report, indent=1))
    if args.report:
        json.dump(report, open(args.report, "w"), indent=1)
    return 0 if count == 0 else 1


if __name__ == "__main__":
    sys.exit(main())
