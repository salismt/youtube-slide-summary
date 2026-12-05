#!/usr/bin/env python3
"""Slide frame helpers for youtube-slide-summary. Needs Pillow.

  detect   SCAN_DIR [--region x,y,w,h] [--threshold 2.5] [--min 4]   -> JSON segments on stdout
  sheet    SCAN_DIR SEGMENTS.json OUT_PREFIX [--region ...]           -> labelled 2x3 contact sheets
  crop     FRAME.png... --out DIR [--region ...] [--names a,b,...]     -> slide_NN.jpg crops
  manifest SLIDES.json OUT.json [--width 560]                         -> image list for egob "images"

--region is the slide area as fractions of the frame (x,y,w,h), e.g. 0.227,0.015,0.765,0.766
for an event layout with a speaker inset on the left. Default: the whole frame.
"""
import argparse, glob, json, os, re, sys
from PIL import Image, ImageChops, ImageDraw, ImageStat


def box(img, region):
    if not region:
        return img
    x, y, w, h = (float(v) for v in region.split(","))
    W, H = img.size
    return img.crop((round(x * W), round(y * H), round((x + w) * W), round((y + h) * H)))


def scan_frames(d):
    fs = sorted(glob.glob(os.path.join(d, "t*.jpg")))
    return [(int(re.search(r"t(\d+)", os.path.basename(f)).group(1)), f) for f in fs]


def detect(a):
    frames = scan_frames(a.scan_dir)
    if not frames:
        sys.exit("no t*.jpg frames in " + a.scan_dir)
    sig = lambda f: box(Image.open(f), a.region).convert("L").resize((96, 54))
    changes, prev = [frames[0][0]], None
    for t, f in frames:
        s = sig(f)
        if prev is not None and ImageStat.Stat(ImageChops.difference(s, prev)).mean[0] > a.threshold:
            changes.append(t)
        prev = s
    step = frames[1][0] - frames[0][0] if len(frames) > 1 else 2
    end = frames[-1][0] + step
    segs = []
    for s, e in zip(changes, changes[1:] + [end]):
        if e - s >= a.min:  # shorter segments are transitions, animations or video clips
            # pick the last sampled frame before the next change: slide builds are complete by then.
            # At the end of the scan range there is no next change, and the last frames are often a fade-out.
            pick = e - step if e != end else max(s, e - 2 * step)
            segs.append({"start": s, "end": e, "pick": pick})
        else:
            print(f"dropped short segment {s}-{e}s", file=sys.stderr)
    json.dump(segs, sys.stdout, indent=1)
    print()


def sheet(a):
    segs = json.load(open(a.segments))
    frames = dict(scan_frames(a.scan_dir))
    W, H = 640, 360
    for g in range(0, len(segs), 6):
        sh = Image.new("RGB", (W * 2, H * 3), "white")
        d = ImageDraw.Draw(sh)
        for k, s in enumerate(segs[g:g + 6]):
            f = frames.get(s["pick"])
            if not f:
                continue
            x, y = (k % 2) * W, (k // 2) * H
            sh.paste(box(Image.open(f), a.region).convert("RGB").resize((W, H)), (x, y))
            label = f"#{g + k + 1}  {s['start'] // 60}:{s['start'] % 60:02d}  pick {s['pick']}s"
            d.rectangle((x, y, x + 190, y + 20), fill="red")
            d.text((x + 4, y + 4), label, fill="white")
        p = f"{a.out_prefix}{g // 6 + 1:02d}.png"
        sh.save(p)
        print(p)


def crop(a):
    os.makedirs(a.out, exist_ok=True)
    names = a.names.split(",") if a.names else [f"slide_{i + 1:02d}.jpg" for i in range(len(a.frames))]
    for f, n in zip(a.frames, names):
        box(Image.open(f), a.region).convert("RGB").save(os.path.join(a.out, n), quality=88)
        print(os.path.join(a.out, n))


def manifest(a):
    # SLIDES.json: [{"anchor": "frame at 0:33", "file": "/abs/slide_01.jpg"}, ...]
    items = json.load(open(a.slides))
    for it in items:
        w, h = Image.open(it["file"]).size
        it["w"], it["h"] = a.width, round(a.width * h / w)
    json.dump(items, open(a.out, "w"), indent=1)
    print(f"{len(items)} images -> {a.out}")


p = argparse.ArgumentParser()
sub = p.add_subparsers(dest="cmd", required=True)
d = sub.add_parser("detect"); d.add_argument("scan_dir"); d.add_argument("--region"); d.add_argument("--threshold", type=float, default=2.5); d.add_argument("--min", type=int, default=4); d.set_defaults(fn=detect)
s = sub.add_parser("sheet"); s.add_argument("scan_dir"); s.add_argument("segments"); s.add_argument("out_prefix"); s.add_argument("--region"); s.set_defaults(fn=sheet)
c = sub.add_parser("crop"); c.add_argument("frames", nargs="+"); c.add_argument("--out", required=True); c.add_argument("--region"); c.add_argument("--names"); c.set_defaults(fn=crop)
m = sub.add_parser("manifest"); m.add_argument("slides"); m.add_argument("out"); m.add_argument("--width", type=int, default=560); m.set_defaults(fn=manifest)
a = p.parse_args()
a.fn(a)
