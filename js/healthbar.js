// healthbar.js — engine-agnostic health bar logic (no DOM, no canvas).
//
// The bar is described by three lengths in 0..1 of the bar width:
//   fill   — the current HP (drawn on top)
//   trail  — pale "ghost" left behind after damage, catches up later
//   healTo — white "heal chunk" that jumps ahead of the fill on heal
// Everything is advanced by advance(dt) once per frame.

export const DEFAULTS = Object.freeze({
  maxHp: 100,

  // Lv3 smooth drain
  smoothDrain: true,
  drainTime: 0.5,      // s
  drainExp: 1.4,       // ease-out exponent: 1 - (1-u)^exp

  // Lv4 damage trail
  trail: true,
  trailHold: 0.2,      // s the trail waits before moving
  trailTime: 0.25,     // s the trail takes to catch up (smoothstep)

  // Lv5 shake + flash
  shake: true,
  shakeTime: 0.3,      // s
  shakeAmount: 28 / 1160, // fraction of bar width (28px on a 1160px bar)
  shakeHzX: 12,
  shakeHzY: 9,
  flash: true,
  flashTime: 0.07,     // s (~4 frames at 60fps)

  // Lv6 heal trail
  healTrail: true,
  healDelay: 0.15,     // s the fill waits before growing
  healTime: 0.5,       // s the fill takes to grow into the chunk

  // Lv7 color by health
  colorByHealth: true,

  // Lv8 low HP warning
  lowWarning: true,
  lowHpAt: 0.25,       // fraction of bar
  pulseHz: 2.5,        // beats per second
  pulseFadeIn: 0.15,   // s

  // Lv9 "last sliver" — the bar lies a little at low HP
  sliver: true,
  sliverHp: 40,        // HP below which the bar is compressed
  sliverWidth: 0.1,    // ...into this fraction of the bar
});

export const COLORS = Object.freeze({
  frame: [22, 14, 26],
  empty: [58, 28, 40],
  red: [228, 52, 60],
  green: [84, 196, 84],
  yellow: [242, 184, 52],
  trail: [255, 236, 186],
  heal: [250, 250, 246],
  framePulse: [255, 64, 72],
  fillPulse: [255, 150, 150],
  white: [255, 255, 255],
});

// Cumulative feature levels (Lv1 = text only ... Lv9 = everything).
export const FEATURE_KEYS = [
  'smoothDrain', 'trail', 'shake', 'flash', 'healTrail',
  'colorByHealth', 'lowWarning', 'sliver',
];

export function featuresForLevel(level) {
  const on = (lv) => level >= lv;
  return {
    textOnly: level <= 1,
    smoothDrain: on(3),
    trail: on(4),
    shake: on(5),
    flash: on(5),
    healTrail: on(6),
    colorByHealth: on(7),
    lowWarning: on(8),
    sliver: on(9),
  };
}

// ---------- math helpers ----------
export const clamp01 = (x) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (x) => {
  const u = clamp01(x);
  return u * u * (3 - 2 * u);
};
export const mixRGB = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];

const FAR = 1e9; // "long ago" — no effect on the first frame

export class HealthBar {
  constructor(config = {}) {
    this.cfg = { ...DEFAULTS, ...config };
    this.reset();
  }

  configure(partial) {
    Object.assign(this.cfg, partial);
    // re-sync so toggling a feature never leaves a stale visual behind
    const t = this.target;
    if (!this.cfg.trail) this.trail = this.fill;
    if (!this.cfg.healTrail) this.healTo = Math.max(this.fill, t);
  }

  reset(hp = this.cfg.maxHp) {
    this.hp = hp;
    const f = this.barFraction(hp);
    this.fill = f;
    this.trail = f;
    this.trailFrom = f;
    this.from = f;
    this.healTo = f;
    this.sinceHit = FAR;
    this.sinceHeal = FAR;
    this.lowTime = -1;
    this.pulse = 0;
    this.beat = false;
    this.shakeX = 0;
    this.shakeY = 0;
  }

  /** Map HP to a bar fraction. With the sliver trick, low HP is squeezed into a thin sliver. */
  barFraction(hp) {
    const { maxHp, sliver, sliverHp, sliverWidth } = this.cfg;
    if (!sliver || sliverWidth <= 0) return clamp01(hp / maxHp);
    if (hp < sliverHp) return clamp01((hp / sliverHp) * sliverWidth);
    return clamp01(sliverWidth + ((hp - sliverHp) / (maxHp - sliverHp)) * (1 - sliverWidth));
  }

  get target() {
    return this.barFraction(this.hp);
  }

  get dead() {
    return this.hp <= 0;
  }

  damage(amount) {
    this.hp = Math.max(this.hp - amount, 0);
    // chain hits: the trail keeps its current (higher) position
    this.trailFrom = this.cfg.trail ? this.trail : this.fill;
    this.from = this.fill;
    // a hit during a heal cuts the white chunk back
    this.healTo = Math.min(this.healTo, this.target);
    this.sinceHit = 0;
  }

  heal(amount) {
    this.hp = Math.min(this.hp + amount, this.cfg.maxHp);
    this.from = this.fill;
    this.healTo = this.target;
    this.sinceHeal = 0;
  }

  advance(dt) {
    const c = this.cfg;
    this.sinceHit += dt;
    this.sinceHeal += dt;
    const target = this.target;

    // ---- fill ----
    if (c.healTrail && this.sinceHeal < this.sinceHit && target >= this.from) {
      // heal: wait healDelay, then grow into the chunk with smoothstep
      this.fill = lerp(this.from, target, smoothstep((this.sinceHeal - c.healDelay) / c.healTime));
    } else if (c.smoothDrain && !c.trail && target < this.fill) {
      // smooth drain (only when the trail is off — a slow drain would hide the trail)
      const u = Math.min(this.sinceHit / c.drainTime, 1);
      this.fill = lerp(this.from, target, 1 - Math.pow(1 - u, c.drainExp));
    } else {
      this.fill = target;
    }

    // ---- trail ----
    if (c.trail) {
      const u = smoothstep((this.sinceHit - c.trailHold) / c.trailTime);
      this.trail = Math.max(lerp(this.trailFrom, this.fill, u), this.fill);
    } else {
      this.trail = this.fill;
    }

    // ---- heal chunk ----
    if (!c.healTrail) this.healTo = this.fill;
    this.healTo = Math.max(this.healTo, this.fill);

    // ---- shake ----
    if (c.shake && this.sinceHit < c.shakeTime) {
      const t = this.sinceHit;
      const d = Math.pow(1 - t / c.shakeTime, 1.5);
      this.shakeX = c.shakeAmount * d * Math.cos(t * Math.PI * 2 * c.shakeHzX);
      this.shakeY = (c.shakeAmount / 3) * d * Math.sin(t * Math.PI * 2 * c.shakeHzY);
    } else {
      this.shakeX = 0;
      this.shakeY = 0;
    }

    // ---- low HP warning ----
    this.beat = false;
    if (c.lowWarning && this.fill < c.lowHpAt && this.hp > 0) {
      const prev = this.lowTime;
      this.lowTime = prev < 0 ? 0 : prev + dt;
      const lt = this.lowTime;
      this.pulse = smoothstep(lt / c.pulseFadeIn) * (0.5 - 0.5 * Math.cos(lt * Math.PI * 2 * c.pulseHz));
      // a "beat" fires on the frame we pass a pulse peak (phase .5, 1.5, 2.5 ...)
      const peak = (x) => Math.floor(x * c.pulseHz - 0.5 + 1e-6);
      if (prev >= 0 && peak(lt) > peak(prev)) this.beat = true;
    } else {
      this.lowTime = -1;
      this.pulse = 0;
    }
  }

  get flashing() {
    return this.cfg.flash && this.sinceHit < this.cfg.flashTime;
  }

  /** Base fill color from the current bar fraction (green → yellow → red). */
  healthColor(f = this.fill) {
    if (!this.cfg.colorByHealth) return COLORS.red;
    const p = f * 100;
    if (p > 50) return COLORS.green;
    if (p > 44) return mixRGB(COLORS.green, COLORS.yellow, smoothstep((50 - p) / 6));
    if (p > 25) return COLORS.yellow;
    if (p > 19) return mixRGB(COLORS.yellow, COLORS.red, smoothstep((25 - p) / 6));
    return COLORS.red;
  }

  /** Final fill color: flash → white, otherwise health color tinted by the pulse. */
  fillColor() {
    if (this.flashing) return COLORS.white;
    return mixRGB(this.healthColor(), COLORS.fillPulse, 0.35 * this.pulse);
  }

  frameColor() {
    return mixRGB(COLORS.frame, COLORS.framePulse, this.pulse);
  }

  snapshot() {
    return {
      hp: this.hp, fill: this.fill, trail: this.trail, healTo: this.healTo,
      target: this.target, sinceHit: this.sinceHit, sinceHeal: this.sinceHeal,
      lowTime: this.lowTime, pulse: this.pulse, shakeX: this.shakeX, shakeY: this.shakeY,
    };
  }
}
