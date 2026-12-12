#!/usr/bin/env python3
"""note 記事用の扉絵と図解画像を作る（tools/capture.html を使う）。

使い方:
  node tools/serve.mjs 8765 &
  python3 tools/make-note-images.py          # note/images/* に書き出す
"""
import sys
from pathlib import Path

from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent))
from importlib import import_module

media = import_module("make-media")
capture = media.capture

OUT = Path(__file__).resolve().parent.parent / "note" / "images"
OUT.mkdir(parents=True, exist_ok=True)
BG = (11, 7, 18)


def q(**kw):
    """URL クエリを組み立てる（値の | や : はそのまま渡す）。"""
    return "&".join(f"{k}={v}" for k, v in kw.items())


def stack(images, cols=1, gap=8):
    """画像をグリッド状に並べる。"""
    w, h = images[0].size
    rows = (len(images) + cols - 1) // cols
    canvas = Image.new("RGB", (cols * w + (cols + 1) * gap, rows * h + (rows + 1) * gap), BG)
    for i, im in enumerate(images):
        r, c = divmod(i, cols)
        canvas.paste(im, (gap + c * (w + gap), gap + r * (h + gap)))
    return canvas


def save(name, img):
    img.save(OUT / name, optimize=True)
    print("wrote", name, img.size)


def cover():
    img = capture(q(level=9, hp=100, script="attack@0", at=0.47, target="cover", overlay="cover"))[0]
    save("cover.png", img)


def before_after():
    a = capture(q(level=1, hp=100, script="hit:30@0", at=0.2, scale=0.5, nobadge=1, caption="Lv1 テキストのみ"))[0]
    b = capture(q(level=9, hp=100, script="attack@0,attack@1.2", at=1.7, scale=0.5, nobadge=1, caption="Lv9 全部入り"))[0]
    save("before-after.png", stack([a, b], cols=2))


def levels_all():
    strips = [capture(q(level=lv, hp=100, script="hit:30@0", at=0.12, target="hud", scale=0.5, label=1))[0]
              for lv in range(1, 10)]
    save("levels-all.png", stack(strips, gap=6))


def steps(name, level, hp, script, times, caps):
    frames = capture(q(level=level, hp=hp, script=script, at=",".join(map(str, times)), target="hud",
                       scale=0.5, caption="|".join(caps)))
    save(name, stack(frames, gap=6))


def slime_attack():
    caps = ["① 溜め（つぶれる）", "② 飛びかかり（伸びる）", "③ 命中！", "④ 戻り（ぷるぷる）"]
    frames = capture(q(level=9, hp=100, script="attack@0", at="0.15,0.33,0.42,0.62", scale=0.5,
                       nobadge=1, caption="|".join(caps)))
    save("slime-attack.png", stack(frames, cols=2))


def pulse_pair():
    frames = capture(q(level=8, hp=20, at="0.41,0.61", scale=0.5, nobadge=1,
                       caption="pulse = 0（谷）|pulse = 1（山）"))
    save("pulse-pair.png", stack(frames, cols=2))


def colors():
    strips = [capture(q(level=7, hp=hp, at=0.3, target="hud", scale=0.5, caption=f"HP {hp} → {label}"))[0]
              for hp, label in [(80, "緑"), (47, "緑→黄ブレンド中"), (35, "黄"), (22, "黄→赤ブレンド中"), (10, "赤")]]
    save("colors.png", stack(strips, gap=6))


def sliver_pair():
    a = capture(q(level=8, hp=40, at=0.5, target="hud", scale=0.5, caption="Lv8：HP40 = バー40%"))[0]
    b = capture(q(level=9, hp=40, at=0.5, target="hud", scale=0.5, caption="Lv9：HP40 = バー10%（警告ON）"))[0]
    save("sliver-pair.png", stack([a, b], gap=6))


def shards():
    img = capture(q(level=5, hp=100, script="hit:50@0", at=0.16, target="hud"))[0]
    save("shards.png", img)


if __name__ == "__main__":
    jobs = {
        "cover": cover,
        "before-after": before_after,
        "levels-all": levels_all,
        "trail-steps": lambda: steps("trail-steps.png", 4, 100, "hit:30@0", [0.02, 0.15, 0.3, 0.38, 0.5],
                                     ["0.00秒 フィルは即スナップ", "0.15秒 残像はまだ待機", "0.30秒 追従開始",
                                      "0.38秒 追いかけ中", "0.50秒 追いついた"]),
        "heal-steps": lambda: steps("heal-steps.png", 6, 10, "heal:60@0", [0.02, 0.12, 0.3, 0.45, 0.68],
                                    ["0.00秒 白チャンクが先に伸びる", "0.12秒 フィルは待機", "0.30秒 伸び始め",
                                     "0.45秒 半分くらい", "0.68秒 満タン"]),
        "shake-steps": lambda: steps("shake-steps.png", 5, 100, "hit:30@0", [0.02, 0.05, 0.1, 0.18, 0.32],
                                     ["0.02秒 白フラッシュ", "0.05秒 大きく揺れる", "0.10秒 減衰中",
                                      "0.18秒 小さく揺れる", "0.32秒 静止"]),
        "slime-attack": slime_attack,
        "pulse-pair": pulse_pair,
        "colors": colors,
        "sliver-pair": sliver_pair,
        "shards": shards,
    }
    only = set(sys.argv[1:])
    for k, fn in jobs.items():
        if not only or k in only:
            fn()
