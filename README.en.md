# ♥ Health Bar UI Lab — 2D Health Bar Playground

[日本語](README.md) | **English**

A playground for 2D game health bars that stacks up **9 levels** — from plain text to damage trail, heal trail, shake & flash, color by health, a low-HP warning and the "last sliver" trick — so you can compare them side by side.
No image assets: every pixel is drawn with Canvas 2D code.

### ▶ [Play in your browser (GitHub Pages)](https://kumi0708.github.io/2d-health-bar-ui-lab/?lang=en)

![Demo: a slime hits three times, then a potion heals](docs/images/demo.gif)

> Based on: [“9 health bar tricks for a 2D game” — SpriteCook blog](https://www.spritecook.ai/blog/health-bar-ui-damage-trail-low-hp-warning) (a Godot 4 write-up).
> This project re-implements its ideas and parameters as engine-agnostic JavaScript, then adds rich visuals and visualizations.
> (The in-canvas screenshots below show the Japanese UI; switch to English in the page header.)

---

## Contents

- [Features](#features)
- [Controls](#controls)
- [The 9 levels compared](#the-9-levels-compared)
- [How it works](#how-it-works)
  - [1. The state is just three lengths](#1-the-state-is-just-three-lengths)
  - [2. Draw layers](#2-draw-layers)
  - [3. Lv3 smooth drain / Lv4 damage trail](#3-lv3-smooth-drain--lv4-damage-trail)
  - [4. Lv5 shake & flash](#4-lv5-shake--flash)
  - [5. Lv6 heal trail](#5-lv6-heal-trail)
  - [6. Lv7 color by health](#6-lv7-color-by-health)
  - [7. Lv8 low HP warning](#7-lv8-low-hp-warning)
  - [8. Lv9 last sliver](#8-lv9-last-sliver)
  - [9. Seeing it all on the timeline graph](#9-seeing-it-all-on-the-timeline-graph)
  - [10. Making it look rich](#10-making-it-look-rich)
- [Pitfalls](#pitfalls)
- [Project layout](#project-layout)
- [Tests and regenerating images](#tests-and-regenerating-images)

---

## Features

| | |
|---|---|
| 🎚 **Levels 1–9** | The same fight, from "text only" to "everything on" |
| 🧩 **Per-feature toggles** | Try any combination with checkboxes |
| 🐢 **Slow ×0.25 / pause / frame step** | Follow a 0.07 s flash or a 0.2 s hold by eye |
| 🧱 **Exploded layer view** | Shows the bar as four stacked rectangles in 3D |
| 📈 **Timeline graph** | Live plot of `fill` / `trail` / `heal_to` / `target` / `pulse` for the last 4 s |
| 🔬 **Internal state panel** | Raw values like `since_hit` and `low_time` |
| 🔊 **Synth sound** | Hit, heal and heartbeat generated with WebAudio (no audio files) |
| 🌐 **日本語 / English** | One-click UI language switch |

![Full screen: low HP](docs/images/low-hp.png)

## Controls

| Key | Action |
|---|---|
| `Space` / click | Slime attack (damage 10/30/50/99 selectable in the panel) |
| `H` | Potion heal (20/60/100) |
| `D` | Play demo (the article's fight: 30 damage × 3, then heal 60) |
| `R` | Reset |
| `1`–`9` | Switch level |
| `S` | Slow ×0.25 |
| `P` / `.` | Pause / step one frame |
| `L` | Exploded layer view |

URL params: `?level=4` (start level), `?lang=en`, `?demo` (start the demo right away)

---

## The 9 levels compared

Levels are cumulative: Lv N includes everything up to Lv N-1.

| Lv | Name | Adds |
|---|---|---|
| 1 | Text only | `HP: 70` |
| 2 | Plain bar | `fill = hp / max_hp`, snaps immediately |
| 3 | Smooth drain | 0.5 s ease-out |
| 4 | Damage trail | Fill snaps; a pale ghost follows late |
| 5 | Shake & flash | 0.07 s white flash + 0.3 s decaying shake |
| 6 | Heal trail | A white chunk leads, the fill follows |
| 7 | Color by health | Green → yellow → red |
| 8 | Low HP warning | 2.5 Hz pulse below 25% (synced with screen, sound and icon) |
| 9 | Last sliver | HP under 40 squeezed into 10% of the bar; numbers hidden |

**Getting hit (Lv2 / Lv3 / Lv4 / Lv5)** — the same 30 damage, but very different "what just happened" readability.

![Lv2–5 compared](docs/images/compare.gif)

**Healing (Lv5 / Lv6)** — heal 60 from HP 10. Lv6 shows "how far it will go" up front with a white chunk.

![Lv5–6 compared](docs/images/compare-heal.gif)

**Low HP (Lv7 / Lv8 / Lv9)** — two hits of 30 from 100. In Lv7/Lv8, HP 40 is 40% of the bar (yellow), no warning. In Lv9 the same HP 40 is 10% of the bar: red, and the warning starts.

![Lv7–9 compared](docs/images/compare-low.gif)

---

## How it works

All the logic lives in the `HealthBar` class in [`js/healthbar.js`](js/healthbar.js), with no DOM or Canvas dependency (it is tested directly in Node). The renderer calls `bar.advance(dt)` once per frame and draws whatever values come out.

### 1. The state is just three lengths

The look of the bar is three values in 0..1 of the bar width.

| Variable | Meaning |
|---|---|
| `fill` | Current HP (drawn on top) |
| `trail` | Pale ghost left after damage; catches up to `fill` a bit later |
| `heal_to` | White chunk that jumps ahead on heal |

Helpers that drive them:

| Variable | Meaning |
|---|---|
| `hp`, `max_hp` | The real HP |
| `target` | `bar_fraction(hp)` — where the bar is heading |
| `from` | `fill` at the moment of the last event (hit/heal) |
| `trail_from` | `trail` at the moment of the hit (keeps the higher spot on chained hits) |
| `since_hit`, `since_heal` | Seconds since the last hit/heal. Start at "long ago" (1e9) so nothing plays on load |
| `low_time` | Seconds since entering low HP (-1 when inactive) |
| `pulse` | 0..1 pulse value, exposed so other systems can read it |

```js
damage(amount) {
  this.hp = Math.max(this.hp - amount, 0);
  this.trailFrom = this.cfg.trail ? this.trail : this.fill; // chained hits keep the higher ghost
  this.from = this.fill;
  this.healTo = Math.min(this.healTo, this.target);         // a hit during a heal cuts the chunk back
  this.sinceHit = 0;
}
heal(amount) {
  this.hp = Math.min(this.hp + amount, this.cfg.maxHp);
  this.from = this.fill;
  this.healTo = this.target;                                // the chunk jumps to the new HP at once
  this.sinceHeal = 0;
}
```

Events only reset a clock; all motion is computed in `advance(dt)` **as a function of elapsed time**. Timings stay correct at any frame rate, and tests are easy to write.

### 2. Draw layers

The bar is just four rectangles drawn back to front. Press `L` to see the exploded view.

![Exploded layer view](docs/images/layers.png)

1. **Frame / empty well** — `frame_color` (pulses red at low HP) and the empty part
2. **Trail** — `0 → trail` in cream `(255,236,186)`
3. **Heal chunk** — `0 → heal_to` in white `(250,250,246)` (with green stripes scrolling)
4. **Fill** — `0 → fill` in the health color

The fill on top hides the trail/chunk behind it, so only the difference shows. In Unity that's three stacked Images driving `fillAmount`; in Godot three `draw_rect` calls — the structure ports to any engine.

### 3. Lv3 smooth drain / Lv4 damage trail

![Timing of snap / drain / trail](docs/images/chart-trail.en.svg)

```js
// fill
if (healTrail && sinceHeal < sinceHit && target >= from) {
  fill = lerp(from, target, smoothstep((sinceHeal - healDelay) / healTime)); // healing
} else if (smoothDrain && !trail && target < fill) {
  const u = Math.min(sinceHit / 0.5, 1);
  fill = lerp(from, target, 1 - Math.pow(1 - u, 1.4));                    // Lv3: ease-out drain
} else {
  fill = target;                                                            // snap
}
// trail
trail = trailOn
  ? Math.max(lerp(trailFrom, fill, smoothstep((sinceHit - 0.2) / 0.25)), fill)
  : fill;
```

- **Drain**: `1 - (1-u)^1.4` is a gentle ease-out. At 0.25 s the bar is already at ~81% (over 60% of the drop).
- **Trail**: the fill snaps, and only the ghost **holds 0.2 s, then catches up in 0.25 s**. `max(..., fill)` keeps the ghost from dipping below the fill.
- **Important**: turn the drain off when the trail is on. A slowly draining fill would cover the ghost behind it.
- As a bonus, embers fly off the right end of the shrinking ghost.

![Right after a hit: fill snapped, ghost holding](docs/images/trail.png)

### 4. Lv5 shake & flash

![Shake x/y offsets and the flash window](docs/images/chart-shake.en.svg)

```js
if (sinceHit < 0.3) {
  const d = Math.pow(1 - sinceHit / 0.3, 1.5);              // decay
  shakeX = 28/1160 * d * Math.cos(t * 2π * 12);             // 12 Hz sideways
  shakeY = 28/1160/3 * d * Math.sin(t * 2π * 9);            // 9 Hz vertical, 1/3 the size
}
flashing = sinceHit < 0.07;                                 // fill is white for ~4 frames
```

- Shake size is stored **relative to the bar width** (28 px on a 1160 px bar), so it feels the same at any bar size.
- Different frequencies on x and y (12 Hz / 9 Hz) give a Lissajous-like jolt rather than a flat back-and-forth.
- During the flash the heart icon also goes white.

![During the flash (0.04 s after the hit)](docs/images/flash.png)

From Lv5 on, this demo also throws **shards** off the lost section of the bar and shakes the camera (background) slightly.

### 5. Lv6 heal trail

![Heal chunk and fill timing](docs/images/chart-heal.en.svg)

- On `heal()`, `heal_to` jumps to the new HP and shows as a white chunk.
- The fill **waits 0.15 s, then grows over 0.5 s with smoothstep** (0.65 s total).
- Each frame does `heal_to = max(heal_to, fill)`, so the chunk disappears naturally once the fill catches up.
- A hit during a heal does `heal_to = min(heal_to, target)` to cut the chunk back (never show a heal that isn't happening).

![Healing: the white chunk leads](docs/images/heal.png)

### 6. Lv7 color by health

![Color ramp](docs/images/chart-color.en.svg)

```js
const p = fill * 100;
if (p > 50) return GREEN;
if (p > 44) return mix(GREEN, YELLOW, smoothstep((50 - p) / 6));
if (p > 25) return YELLOW;
if (p > 19) return mix(YELLOW, RED, smoothstep((25 - p) / 6));
return RED;
```

- Color comes from **`fill` (the displayed length)**, not HP, so color and length always agree during drains and heals.
- Blends only across a 6% band at each edge; flat color elsewhere, so "we're in the yellow zone" reads clearly.
- Lerping green straight to red goes through a muddy brown, so always pass through yellow (bottom strip in the figure).

### 7. Lv8 low HP warning

![Pulse waveform](docs/images/chart-pulse.en.svg)

```js
if (lowWarning && fill < 0.25 && hp > 0) {
  lowTime = lowTime < 0 ? 0 : lowTime + dt;
  pulse = smoothstep(lowTime / 0.15) * (0.5 - 0.5 * Math.cos(lowTime * 2π * 2.5));
} else {
  lowTime = -1; pulse = 0;                 // always stop on death
}
```

- `0.5 - 0.5·cos` is a 0..1 wave starting at 0. At 2.5 Hz the first peak is at 0.2 s, then every 0.4 s (24 frames at 60 fps).
- A 0.15 s fade-in keeps the warning from slamming on at full strength.
- **Exposing `pulse` as a 0..1 value** is the key. In this demo that one value drives:
  - the frame color: `lerp(frame, (255,64,72), pulse)`
  - the fill color: `lerp(fill, (255,150,150), 0.35·pulse)`
  - the frame's red glow (`shadowBlur`) and the heart's scale
  - the red screen-edge vignette and the background desaturation (`globalCompositeOperation = 'saturation'`)
  - a `beat` flag on the frame that crosses a peak → heartbeat sound and a ripple from the heart
- With the heartbeat on the same beat as the visuals, danger reads even when you're not looking at the bar.

![Low HP: red edges, desaturation, glowing frame](docs/images/hero.png)

### 8. Lv9 last sliver

![HP → bar length mapping](docs/images/chart-sliver.en.svg)

```js
barFraction(hp) {
  if (hp < 40) return hp / 40 * 0.1;            // 0–40 HP → 0–10%
  return 0.1 + (hp - 40) / 60 * 0.9;            // 40–100 HP → 10–100%
}
```

- Squeezes the bottom of the HP range into a thin sliver of the bar, so "one more hit and I'm dead" lasts longer and feels more dramatic.
- The bar **lies a little**, so numbers next to it would look like a bug. Lv9 shows `???` instead of HP numbers.
- Because HP 40 = 10% of the bar, the low-HP warning starts at HP 40 in Lv9 (in Lv8, HP 40 = 40%, no warning).
- The edge of the compressed region (10%) is marked with a dotted line on the bar.

### 9. Seeing it all on the timeline graph

The graph under the demo records `fill` (drawn in its health color at that moment), `trail`, `heal_to`, `target` and `pulse` every frame. It's the clearest way to see what each level changes.

![Timeline graph (Lv8, 30×3 then heal 60)](docs/images/graph.gif)

![Timeline graph still](docs/images/graph-hit.png)

- White segments on the fill line: flash frames
- Dotted: `target` (where the bar is heading); dashed: `heal_to`
- Red hills at the bottom: `pulse` (starts once the fill drops below the dashed `low_hp_at` line)

### 10. Making it look rich

Everything is plain Canvas 2D (no image assets).

| Effect | How |
|---|---|
| Metal frame | Three layers of vertical `createLinearGradient` (bronze rim → `frame_color` band → empty well); rivets with `createRadialGradient` |
| Fill material | Light-to-dark gradient + glass highlight + scrolling diagonal stripes + a light sweep every 3.2 s (all clipped) |
| 10% ticks / `low_hp_at` marker | Red triangle at 25% that pulses at low HP |
| Heart emblem | Bezier heart in the health color, scaled by `pulse`, cracked on death |
| Dungeon backdrop | Bricks, arch and perspective floor are drawn **once into an offscreen canvas** at startup, then just `drawImage`d |
| Torch light | Radial gradients added with `globalCompositeOperation = 'lighter'`, flickering with summed sines |
| Slime | Bezier body + radial gradient + inner bubbles + highlights. Attack is a state machine: wind-up (squash) → lunge (stretch, scale up) → recover (damped wobble) |
| Particles | Sparks (stretched along velocity), impact ring, slime goo, bar shards (gravity + spin), trail embers, heal crosses, damage numbers (pop then fade) |
| Low HP | `saturation` compositing to drain color + red vignette; fully grayscale on death |
| Sound | WebAudio oscillators + a noise buffer. The heartbeat is a 62→40 Hz "lub" and a 52 Hz "dub" |
| Stable timing | Real frame dt is split into sub-steps ≤ 1/120 s for `advance()`, so timings match at 60 Hz or 144 Hz |
| Deterministic capture | Seeded RNG (mulberry32), so README images come out the same every time |

![Defeated screen](docs/images/defeated.png)

---

## Pitfalls

- **Trail on top of a drain** → the slow drain hides the ghost. Snap the fill when the trail is on.
- **Hit during a heal** → if you don't cut the white chunk back to the new HP, it looks like you're healing while losing HP.
- **Warning keeps pulsing after death** → include `hp > 0` so it doesn't pulse over the game-over screen.
- **Numbers on a sliver bar** → numbers and length disagree, which reads as a bug.
- **Blending green straight to red** → brown. Go through yellow.
- **Give every trick an "off" value** → like Lv2 here, being able to fall back to a plain bar makes comparison and debugging easy.

## Project layout

```
index.html            The page (runs as-is on GitHub Pages, no build step)
style.css
js/
  healthbar.js        ★ The logic (no DOM). HealthBar class, parameters, colors
  barRenderer.js      Bar / heart / HP number drawing
  scene.js            Backdrop, torches, slime, particles, vignette
  app.js              Connects logic and drawing: effect triggers, timeline graph, exploded view
  main.js             UI (buttons, keys, language switch, state readout) and the main loop
  audio.js            WebAudio synth
  i18n.js             Japanese / English strings
  util.js             Seeded RNG and drawing helpers
tests/
  healthbar.test.mjs  The article's checklist reproduced at 60 fps
tools/
  serve.mjs           Tiny static server for local preview
  capture.html/.js    Capture page that steps the sim at a fixed 60 fps and dumps frames
  make-media.py       Builds the README PNGs / GIFs with headless Chrome + Pillow
  make-charts.mjs     Runs healthbar.js to produce the README SVG charts
docs/images/          README images
```

## Tests and regenerating images

```bash
node --test tests/*.test.mjs
```

The article's 60 fps checklist, as tests. For example:

- All tricks off: 30 damage → 70% on the first frame
- Drain only: ~81% at frame 15, 70% at frame 30
- Trail: fill 70% / trail 100% at frame 1, trail 70% at 0.45 s
- Flash covers the first 4 frames, shake the first 0.3 s
- Heal 60 from HP 10: chunk 70% at once, fill 70% at 0.65 s
- Colors: green at 70%, yellow at 40%, red at 10%
- Warning: off at 70% and 40%, peaks every 24 frames at 10%, stops on death
- Sliver: 100→100%, 70→55%, 40→10%, 10→2.5%

Run locally / rebuild images:

```bash
node tools/serve.mjs 8765
```

```bash
node tools/make-charts.mjs && node tools/make-charts.mjs en
```

```bash
python3 tools/make-media.py
```

(`make-media.py` needs Google Chrome and Pillow, with the server above running on port 8765.)

## Write-up

A Japanese article summarizing the techniques: [note/article.md](note/article.md)

## Credits and license

- Techniques and parameters: [SpriteCook blog — 9 health bar tricks for a 2D game](https://www.spritecook.ai/blog/health-bar-ui-damage-trail-low-hp-warning)
- Fonts: [DotGothic16](https://fonts.google.com/specimen/DotGothic16), [M PLUS 1p](https://fonts.google.com/specimen/M+PLUS+1p) (Google Fonts)
- Code: [MIT License](LICENSE)
