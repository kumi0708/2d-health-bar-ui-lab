#!/usr/bin/env python3
"""Render README screenshots / GIFs with headless Chrome + tools/capture.html.

Usage:
  node tools/serve.mjs 8765 &         # serve the repo
  python3 tools/make-media.py          # writes docs/images/*

Needs Google Chrome and Pillow.
"""
import base64
import html
import io
import json
import os
import re
import subprocess
import sys
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "docs" / "images"
OUT.mkdir(parents=True, exist_ok=True)
CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
BASE = f"http://localhost:{os.environ.get('HB_PORT', '8765')}/tools/capture.html?"


def capture(query):
    cmd = [CHROME, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--mute-audio",
           "--virtual-time-budget=60000", "--run-all-compositor-stages-before-draw",
           "--dump-dom", BASE + query]
    dom = subprocess.run(cmd, capture_output=True, text=True, timeout=300).stdout
    m = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
    if not m or not m.group(1).strip():
        sys.exit(f"capture failed: {query}\n{dom[:500]}")
    urls = json.loads(html.unescape(m.group(1)))
    return [Image.open(io.BytesIO(base64.b64decode(u.split(",", 1)[1]))).convert("RGB") for u in urls]


def palette_for(frames, colors):
    """Build one palette from several frames so late colors (red at low HP) are not lost."""
    picks = [frames[int(i * (len(frames) - 1) / 5)] for i in range(6)]
    w, h = picks[0].size
    sheet = Image.new("RGB", (w, h * len(picks)))
    for i, f in enumerate(picks):
        sheet.paste(f, (0, i * h))
    return sheet.quantize(colors=colors, method=Image.Quantize.MEDIANCUT)


def png(name, query):
    img = capture(query)[0]
    img.save(OUT / name, optimize=True)
    print("wrote", name, img.size)


def gif(name, query, fps=15, colors=160, hold_last=1.0):
    frames = capture(query)
    pal = palette_for(frames, colors)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    durs = [int(1000 / fps)] * len(q)
    durs[-1] += int(hold_last * 1000)
    q[0].save(OUT / name, save_all=True, append_images=q[1:], duration=durs, loop=0, optimize=True, disposal=1)
    print("wrote", name, frames[0].size, len(frames), "frames", (OUT / name).stat().st_size // 1024, "KB")


def strip_gif(name, levels, script, to, fps=15, lang="ja", hp=100, scale=0.5):
    """Stack HUD crops of several levels playing the same script → side-by-side comparison."""
    runs = [capture(f"level={lv}&lang={lang}&hp={hp}&script={script}&from=0&to={to}&fps={fps}"
                    f"&target=hud&scale={scale}&label=1") for lv in levels]
    w, h = runs[0][0].size
    frames = []
    for i in range(len(runs[0])):
        canvas = Image.new("RGB", (w, h * len(runs)), (11, 7, 18))
        for k, r in enumerate(runs):
            canvas.paste(r[i], (0, k * h))
        frames.append(canvas)
    pal = palette_for(frames, 192)
    q = [f.quantize(palette=pal, dither=Image.Dither.NONE) for f in frames]
    durs = [int(1000 / fps)] * len(q)
    durs[-1] += 800
    q[0].save(OUT / name, save_all=True, append_images=q[1:], duration=durs, loop=0, optimize=True, disposal=1)
    print("wrote", name, frames[0].size, len(frames), "frames", (OUT / name).stat().st_size // 1024, "KB")


if __name__ == "__main__":
    only = set(sys.argv[1:])
    jobs = {
        # hero shots
        "hero.png": lambda: png("hero.png", "level=9&hp=100&script=attack@0,attack@1.2&at=1.75"),
        "low-hp.png": lambda: png("low-hp.png", "level=8&hp=40&script=hit:30@0&at=1.6"),
        "trail.png": lambda: png("trail.png", "level=4&hp=100&script=hit:30@0&at=0.12&target=hud"),
        "heal.png": lambda: png("heal.png", "level=6&hp=10&script=heal:60@0&at=0.3&target=hud"),
        "flash.png": lambda: png("flash.png", "level=5&hp=100&script=hit:30@0&at=0.04&target=hud"),
        "layers.png": lambda: png("layers.png", "level=9&hp=70&script=hit:30@0,heal:20@0.1&at=0.2&layers=1"),
        "graph-hit.png": lambda: png("graph-hit.png", "level=8&hp=100&script=hit:30@0.3,hit:30@1.3,hit:30@2.3,heal:60@3.3&at=4.2&target=graph"),
        "defeated.png": lambda: png("defeated.png", "level=9&hp=10&script=hit:30@0&at=1.5&scale=0.5"),
        # animations
        "demo.gif": lambda: gif("demo.gif", "level=9&hp=100&script=attack@0.2,attack@1.6,attack@3.0,heal:60@4.8&from=0&to=6.4&fps=15&scale=0.5"),
        "compare.gif": lambda: strip_gif("compare.gif", [2, 3, 4, 5], "hit:30@0.3", 1.6, fps=20),
        "compare-heal.gif": lambda: strip_gif("compare-heal.gif", [5, 6], "heal:60@0.3", 1.4, fps=20, hp=10),
        "compare-low.gif": lambda: strip_gif("compare-low.gif", [7, 8, 9], "hit:30@0.2,hit:30@1.2", 3.0, fps=15, hp=100),
        "graph.gif": lambda: gif("graph.gif", "level=8&hp=100&script=hit:30@0.3,hit:30@1.3,hit:30@2.3,heal:60@3.3&from=0.2&to=4.6&fps=12&target=graph&scale=0.6", fps=12),
    }
    for k, fn in jobs.items():
        if not only or k in only:
            fn()
