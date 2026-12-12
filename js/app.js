// app.js — ties the HealthBar logic to the scene, effects and the timeline graph.

import { HealthBar, featuresForLevel, COLORS } from './healthbar.js';
import { drawBar, drawEmblem, drawHpText } from './barRenderer.js';
import {
  W, H, buildBackground, drawTorchLight, drawFlames, makeSlime, updateSlime, startAttack, drawSlime,
  Particles, makeDust, drawDust, drawVignette, desaturate, ATTACK_LEAD,
} from './scene.js';
import { rand, rrange, rgb, shade, rr, FONT } from './util.js';

export const BAR = { x: 182, y: 64, w: 760, h: 40 };
const EMBLEM = { x: 112, y: 84, r: 52 };

export class App {
  constructor({ stage, graph, onSound = () => {}, strings }) {
    this.stage = stage;
    this.graph = graph;
    this.sctx = stage.getContext('2d');
    this.gctx = graph ? graph.getContext('2d') : null;
    this.onSound = onSound;
    this.strings = strings;
    this.bar = new HealthBar();
    this.bg = buildBackground();
    this.dust = makeDust();
    this.slime = makeSlime();
    this.fx = new Particles();
    this.time = 0;
    this.history = [];
    this.events = [];
    this.queue = [];
    this.camShake = 0;
    this.screenFlash = 0;
    this.healGlow = 0;
    this.deathT = 0;
    this.layersView = false;
    this.damageAmount = 30;
    this.healAmount = 60;
    this.setLevel(9);
  }

  setLevel(level, custom) {
    this.level = level;
    const f = custom || featuresForLevel(level);
    this.features = f;
    const cfg = { ...f };
    delete cfg.textOnly;
    this.bar.configure(cfg);
    // the sliver mapping changes the target → snap visuals to it
    const t = this.bar.target;
    this.bar.fill = this.bar.trail = this.bar.healTo = this.bar.from = this.bar.trailFrom = t;
  }

  reset(hp) {
    this.bar.reset(hp ?? this.bar.cfg.maxHp);
    this.queue = [];
    this.fx.list = [];
    this.deathT = 0;
    this.slime = makeSlime();
    this.events.push({ t: this.time, type: 'reset' });
  }

  // ---------- actions ----------
  attack() {
    if (this.bar.dead) return;
    if (startAttack(this.slime)) this.onSound('whoosh');
  }

  /** Apply damage immediately (used on slime impact or by scripts). */
  hit(amount = this.damageAmount) {
    const bar = this.bar;
    if (bar.dead) return;
    const before = bar.fill;
    bar.damage(amount);
    const after = bar.target;
    this.events.push({ t: this.time, type: 'hit', amount });
    this.onSound('hit');
    const f = this.features;

    if (f.shake) this.camShake = 0.25;
    if (f.flash) this.screenFlash = 0.12;

    // impact sparks in the world
    for (let i = 0; i < 26; i++) {
      const a = rrange(0, Math.PI * 2);
      const v = rrange(250, 900);
      this.fx.add({
        layer: 'world', x: 640, y: 560, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, g: 900, drag: 0.06,
        size: rrange(4, 9), life: rrange(0.25, 0.55), shape: 'spark',
        color: rand() < 0.5 ? '#fff3c4' : '#ff8a3c', additive: true,
      });
    }
    this.fx.add({ layer: 'world', x: 640, y: 560, size: 220, life: 0.35, shape: 'ring', color: 'rgba(255,240,200,0.9)', additive: true });
    // slime goo droplets
    for (let i = 0; i < 12; i++) {
      this.fx.add({
        layer: 'world', x: 640 + rrange(-60, 60), y: 560 + rrange(-40, 20), vx: rrange(-500, 500), vy: rrange(-650, -150), g: 1600,
        size: rrange(6, 14), life: rrange(0.5, 0.9), color: rand() < 0.5 ? '#5fe39a' : '#2bbf7a',
      });
    }

    // bar shards break off the lost section (Lv5+ juice)
    if (f.shake && before > after) {
      const c = bar.healthColor(before);
      const n = Math.ceil(10 + (before - after) * 40);
      for (let i = 0; i < n; i++) {
        const fx = BAR.x + BAR.w * rrange(after, before);
        this.fx.add({
          layer: 'hud', x: fx, y: BAR.y + rrange(4, BAR.h - 4), vx: rrange(-80, 220), vy: rrange(-320, -60), g: 1400,
          size: rrange(6, 13), life: rrange(0.6, 1.0), shape: 'shard', spin: rrange(-12, 12), color: rgb(c),
        });
      }
    }
    // damage number at the fill edge
    this.fx.add({
      layer: 'hud', x: BAR.x + BAR.w * after + 20, y: BAR.y + 90, vy: -70, drag: 0.04, life: 1.0,
      shape: 'text', text: `-${amount}`, size: 40, color: '#ff5a64',
    });
  }

  heal(amount = this.healAmount) {
    const bar = this.bar;
    if (bar.dead) return;
    const before = bar.fill;
    bar.heal(amount);
    const after = bar.target;
    this.events.push({ t: this.time, type: 'heal', amount });
    this.onSound('heal');
    this.healGlow = 0.5;
    for (let i = 0; i < 26; i++) {
      this.fx.add({
        layer: 'hud', x: BAR.x + BAR.w * rrange(before, Math.max(after, before + 0.02)), y: BAR.y + rrange(0, BAR.h),
        vx: rrange(-20, 20), vy: rrange(-160, -50), drag: 0.03, size: rrange(8, 14), life: rrange(0.6, 1.1),
        shape: 'plus', color: rand() < 0.6 ? '#b8ffcf' : '#ffffff', additive: true,
      });
    }
    for (let i = 0; i < 40; i++) {
      this.fx.add({
        layer: 'world', x: rrange(80, W - 80), y: rrange(560, 720), vy: rrange(-260, -90), vx: rrange(-20, 20),
        size: rrange(3, 7), life: rrange(0.8, 1.6), color: rand() < 0.5 ? '#8dffb6' : '#e8fff0', additive: true,
      });
    }
    this.fx.add({
      layer: 'hud', x: BAR.x + BAR.w * after + 24, y: BAR.y + 90, vy: -60, drag: 0.04, life: 1.0,
      shape: 'text', text: `+${amount}`, size: 40, color: '#7dffa8',
    });
  }

  /** The article's fight: a slime hits for 30, three times, then a potion. */
  playDemo() {
    this.reset();
    const t0 = this.time + 0.4;
    [0, 1.4, 2.8].forEach((d) => this.queue.push({ at: t0 + d, fn: () => this.attack() }));
    this.queue.push({ at: t0 + 5.6, fn: () => this.heal(60) });
  }

  // ---------- simulation ----------
  step(dt) {
    this.time += dt;
    const bar = this.bar;

    for (const q of this.queue) if (!q.done && this.time >= q.at) { q.done = true; q.fn(); }
    this.queue = this.queue.filter((q) => !q.done);

    if (updateSlime(this.slime, dt, this.time, bar.dead)) this.hit();

    const prevLow = bar.lowTime >= 0;
    bar.advance(dt);
    if (bar.beat) {
      this.onSound('heartbeat');
      this.fx.add({ layer: 'hud', x: EMBLEM.x, y: EMBLEM.y, size: 60, life: 0.45, shape: 'ring', color: 'rgba(255,70,90,0.9)', additive: true });
    }
    if (!prevLow && bar.lowTime >= 0) this.events.push({ t: this.time, type: 'low' });

    // embers fly off the shrinking trail
    if (bar.cfg.trail && bar.trail - bar.fill > 0.004 && bar.sinceHit > bar.cfg.trailHold) {
      for (let i = 0; i < 2; i++) {
        this.fx.add({
          layer: 'hud', x: BAR.x + BAR.w * bar.trail, y: BAR.y + rrange(2, BAR.h - 2), vx: rrange(-30, 90), vy: rrange(-120, -30),
          drag: 0.05, size: rrange(2, 4), life: rrange(0.3, 0.6), color: rand() < 0.5 ? '#ffe6a8' : '#ffb466', additive: true,
        });
      }
    }

    this.fx.update(dt);
    this.camShake = Math.max(0, this.camShake - dt);
    this.screenFlash = Math.max(0, this.screenFlash - dt);
    this.healGlow = Math.max(0, this.healGlow - dt);
    this.deathT = bar.dead ? this.deathT + dt : 0;

    this.history.push({
      t: this.time, fill: bar.fill, trail: bar.trail, healTo: bar.healTo, target: bar.target, pulse: bar.pulse,
      color: bar.healthColor(), flash: bar.flashing,
    });
    const keep = this.time - 5;
    while (this.history.length && this.history[0].t < keep) this.history.shift();
    while (this.events.length && this.events[0].t < keep) this.events.shift();
  }

  // ---------- rendering ----------
  render() {
    this.renderStage();
    if (this.gctx) this.renderGraph();
  }

  renderStage() {
    const ctx = this.sctx;
    const bar = this.bar;
    const t = this.time;
    const f = this.features;
    ctx.save();

    // camera shake (world)
    let cx = 0, cy = 0;
    if (this.camShake > 0) {
      const k = this.camShake / 0.25;
      cx = Math.cos(t * 97) * 10 * k;
      cy = Math.sin(t * 71) * 7 * k;
    }
    ctx.save();
    ctx.translate(cx, cy);
    ctx.drawImage(this.bg, -20, -20, W + 40, H + 40);
    drawTorchLight(ctx, t);
    drawFlames(ctx, t);
    drawDust(ctx, this.dust, t);
    drawSlime(ctx, this.slime, t);
    this.fx.draw(ctx, 'world');
    ctx.restore();

    // low HP: drain colour from the world, add red edges (Lv8)
    const lowActive = bar.lowTime >= 0;
    if (lowActive) desaturate(ctx, 0.45 + 0.25 * bar.pulse);
    if (this.deathT > 0) desaturate(ctx, Math.min(1, this.deathT * 1.5));
    drawVignette(ctx, bar.pulse, lowActive);

    if (this.healGlow > 0) {
      ctx.fillStyle = `rgba(90,255,150,${0.16 * (this.healGlow / 0.5)})`;
      ctx.fillRect(0, 0, W, H);
    }
    if (this.screenFlash > 0) {
      ctx.fillStyle = `rgba(255,255,255,${0.22 * (this.screenFlash / 0.12)})`;
      ctx.fillRect(0, 0, W, H);
    }

    if (this.layersView) this.renderLayers(ctx);

    // ---------- HUD ----------
    ctx.save();
    ctx.translate(bar.shakeX * BAR.w, bar.shakeY * BAR.w);
    if (f.textOnly) {
      this.renderTextOnly(ctx);
    } else {
      // dark backing plate for legibility
      const plate = ctx.createLinearGradient(0, 0, 0, 170);
      plate.addColorStop(0, 'rgba(8,4,14,0.75)');
      plate.addColorStop(1, 'rgba(8,4,14,0)');
      ctx.fillStyle = plate;
      ctx.fillRect(0, 0, W, 170);
      drawBar(ctx, bar, { ...BAR, time: t });
      drawEmblem(ctx, bar, EMBLEM.x, EMBLEM.y, EMBLEM.r, t);
      drawHpText(ctx, bar, BAR.x + BAR.w + 80, BAR.y + 36, !f.sliver);
    }
    this.fx.draw(ctx, 'hud');
    ctx.restore();

    if (!this.hideBadge) this.renderBadge(ctx);
    if (this.deathT > 0) this.renderDeath(ctx);
    ctx.restore();
  }

  renderTextOnly(ctx) {
    const bar = this.bar;
    ctx.fillStyle = 'rgba(8,4,14,0.8)';
    rr(ctx, 40, 36, 300, 84, 10);
    ctx.fill();
    ctx.strokeStyle = '#d9a24a';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.font = `52px ${FONT}`;
    ctx.fillStyle = '#fff7e6';
    ctx.textBaseline = 'middle';
    ctx.fillText(`HP: ${Math.ceil(bar.hp)}`, 66, 80);
    ctx.textBaseline = 'alphabetic';
  }

  renderBadge(ctx) {
    const s = this.strings();
    const label = `Lv.${this.level}  ${s.levels[this.level - 1].name}`;
    ctx.font = `20px ${FONT}`;
    const w = ctx.measureText(label).width + 28;
    const x = 40, y = H - 56;
    ctx.fillStyle = 'rgba(10,6,18,0.78)';
    rr(ctx, x, y, w, 36, 18);
    ctx.fill();
    ctx.strokeStyle = 'rgba(217,162,74,0.8)';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#ffe7a8';
    ctx.fillText(label, x + 14, y + 25);
  }

  renderDeath(ctx) {
    const a = Math.min(1, this.deathT / 0.8);
    ctx.fillStyle = `rgba(10,0,6,${0.55 * a})`;
    ctx.fillRect(0, 0, W, H);
    const s = this.strings();
    ctx.save();
    ctx.globalAlpha = a;
    ctx.textAlign = 'center';
    ctx.font = `72px ${FONT}`;
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#1a0008';
    ctx.strokeText(s.defeated, W / 2, H / 2);
    ctx.fillStyle = '#ff4a5a';
    ctx.fillText(s.defeated, W / 2, H / 2);
    ctx.font = `24px ${FONT}`;
    ctx.fillStyle = '#f3d9e0';
    ctx.fillText(s.restartHint, W / 2, H / 2 + 50);
    ctx.restore();
  }

  /** Exploded view: each draw layer on its own slab, back to front. */
  renderLayers(ctx) {
    const s = this.strings();
    ctx.fillStyle = 'rgba(6,3,12,0.82)';
    ctx.fillRect(0, 150, W, H - 150);
    const names = s.layerNames;
    const keys = ['frame', 'trail', 'heal', 'fill'];
    const lw = 620, lh = 36;
    keys.forEach((k, i) => {
      const yy = 560 - i * 92;
      const xx = 250 + i * 34;
      ctx.save();
      ctx.translate(xx, yy);
      ctx.transform(1, 0, -0.55, 0.62, 0, 0);
      // slab glass
      ctx.fillStyle = 'rgba(255,255,255,0.04)';
      ctx.strokeStyle = 'rgba(255,231,168,0.35)';
      ctx.lineWidth = 2;
      rr(ctx, -24, -22, lw + 48, lh + 44, 10);
      ctx.fill();
      ctx.stroke();
      const only = { frame: false, trail: false, heal: false, fill: false, deco: false, [k]: true };
      drawBar(ctx, this.bar, { x: 0, y: 0, w: lw, h: lh, time: this.time, layers: only, ticks: false, isolated: true });
      ctx.restore();
      // label
      ctx.font = `20px ${FONT}`;
      ctx.fillStyle = '#ffe7a8';
      ctx.fillText(`${i + 1}. ${names[i]}`, xx + lw + 40, yy + 16);
      ctx.font = `15px ${FONT}`;
      ctx.fillStyle = '#b9a1c9';
      const v = [null, this.bar.trail, this.bar.healTo, this.bar.fill][i];
      const key = ['', 'trail', 'heal_to', 'fill'][i];
      if (v != null) ctx.fillText(`${key} = ${v.toFixed(3)}`, xx + lw + 40, yy + 40);
      else ctx.fillText('frame_color · empty', xx + lw + 40, yy + 40);
    });
    ctx.font = `18px ${FONT}`;
    ctx.fillStyle = '#ffe7a8';
    ctx.fillText(s.layersTitle, 60, 190);
  }

  renderGraph() {
    const ctx = this.gctx;
    const GW = 1280, GH = 300;
    const s = this.strings();
    const px0 = 70, px1 = 1240, py0 = 34, py1 = 214, pb0 = 236, pb1 = 280;
    const span = 4;
    const tEnd = this.time;
    const tx = (t) => px1 - ((tEnd - t) / span) * (px1 - px0);
    const vy = (v) => py1 - v * (py1 - py0);

    ctx.clearRect(0, 0, GW, GH);
    const bg = ctx.createLinearGradient(0, 0, 0, GH);
    bg.addColorStop(0, '#140d20');
    bg.addColorStop(1, '#0b0712');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, GW, GH);

    // grid
    ctx.font = `13px ${FONT}`;
    ctx.textBaseline = 'middle';
    for (const v of [0, 0.25, 0.5, 0.75, 1]) {
      ctx.strokeStyle = v === 0.25 && this.bar.cfg.lowWarning ? 'rgba(255,80,100,0.5)' : 'rgba(255,255,255,0.07)';
      ctx.setLineDash(v === 0.25 && this.bar.cfg.lowWarning ? [6, 6] : []);
      ctx.beginPath();
      ctx.moveTo(px0, vy(v));
      ctx.lineTo(px1, vy(v));
      ctx.stroke();
      ctx.fillStyle = '#7d6c8e';
      ctx.fillText(`${v * 100}%`, 22, vy(v));
    }
    ctx.setLineDash([]);
    if (this.bar.cfg.lowWarning) {
      ctx.fillStyle = 'rgba(255,110,125,0.8)';
      ctx.fillText('low_hp_at', px0 + 6, vy(0.25) - 10);
    }
    // seconds
    for (let k = Math.ceil(tEnd - span); k <= tEnd; k += 0.5) {
      const x = tx(k);
      ctx.strokeStyle = Number.isInteger(k) ? 'rgba(255,255,255,0.08)' : 'rgba(255,255,255,0.03)';
      ctx.beginPath();
      ctx.moveTo(x, py0);
      ctx.lineTo(x, pb1);
      ctx.stroke();
    }
    ctx.fillStyle = '#7d6c8e';
    ctx.fillText(`${s.graphNow} →`, px1 - 46, pb1 + 12 > GH ? GH - 8 : pb1 + 12);

    // events
    for (const e of this.events) {
      if (e.t < tEnd - span) continue;
      const x = tx(e.t);
      const col = e.type === 'hit' ? '#ff5a64' : e.type === 'heal' ? '#7dffa8' : e.type === 'low' ? '#ff9db0' : '#888';
      ctx.strokeStyle = col;
      ctx.globalAlpha = 0.7;
      ctx.beginPath();
      ctx.moveTo(x, py0);
      ctx.lineTo(x, pb1);
      ctx.stroke();
      ctx.globalAlpha = 1;
      ctx.fillStyle = col;
      const label = e.type === 'hit' ? `HIT -${e.amount}` : e.type === 'heal' ? `HEAL +${e.amount}` : e.type === 'low' ? 'LOW' : 'RESET';
      const ly = e.type === 'low' ? py0 + 34 : py0 + 12;
      const lw = ctx.measureText(label).width + 8;
      ctx.fillStyle = 'rgba(11,7,18,0.85)';
      ctx.fillRect(x + 2, ly - 9, lw, 18);
      ctx.fillStyle = col;
      ctx.fillText(label, x + 6, ly);
    }

    const pts = this.history.filter((h) => h.t >= tEnd - span);
    if (pts.length > 1) {
      // trail area
      ctx.beginPath();
      ctx.moveTo(tx(pts[0].t), vy(0));
      for (const p of pts) ctx.lineTo(tx(p.t), vy(p.trail));
      ctx.lineTo(tx(pts[pts.length - 1].t), vy(0));
      ctx.closePath();
      ctx.fillStyle = rgb(COLORS.trail, 0.18);
      ctx.fill();
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(tx(p.t), vy(p.trail)) : ctx.moveTo(tx(p.t), vy(p.trail))));
      ctx.strokeStyle = rgb(COLORS.trail, 0.95);
      ctx.lineWidth = 2;
      ctx.stroke();
      // heal_to
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(tx(p.t), vy(p.healTo)) : ctx.moveTo(tx(p.t), vy(p.healTo))));
      ctx.strokeStyle = 'rgba(255,255,255,0.85)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // target
      ctx.setLineDash([2, 4]);
      ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(tx(p.t), vy(p.target)) : ctx.moveTo(tx(p.t), vy(p.target))));
      ctx.strokeStyle = 'rgba(150,170,255,0.7)';
      ctx.stroke();
      ctx.setLineDash([]);
      // fill: coloured per segment
      ctx.lineWidth = 3.5;
      for (let i = 1; i < pts.length; i++) {
        const a = pts[i - 1], b = pts[i];
        ctx.strokeStyle = b.flash ? '#ffffff' : rgb(b.color);
        ctx.beginPath();
        ctx.moveTo(tx(a.t), vy(a.fill));
        ctx.lineTo(tx(b.t), vy(b.fill));
        ctx.stroke();
      }
      // pulse band
      ctx.fillStyle = 'rgba(255,255,255,0.03)';
      ctx.fillRect(px0, pb0, px1 - px0, pb1 - pb0);
      ctx.beginPath();
      ctx.moveTo(tx(pts[0].t), pb1);
      for (const p of pts) ctx.lineTo(tx(p.t), pb1 - p.pulse * (pb1 - pb0));
      ctx.lineTo(tx(pts[pts.length - 1].t), pb1);
      ctx.closePath();
      ctx.fillStyle = 'rgba(255,64,72,0.65)';
      ctx.fill();
    }
    ctx.fillStyle = '#7d6c8e';
    ctx.fillText('pulse', 22, (pb0 + pb1) / 2);

    // legend
    const items = [
      ['fill', rgb(this.bar.healthColor()), 'solid'],
      ['trail', rgb(COLORS.trail), 'solid'],
      ['heal_to', '#ffffff', 'dash'],
      ['target', 'rgba(150,170,255,0.9)', 'dot'],
      ['pulse', 'rgba(255,64,72,0.9)', 'solid'],
    ];
    let lx = px1 - 470;
    for (const [n, c, st] of items) {
      ctx.strokeStyle = c;
      ctx.lineWidth = 3;
      ctx.setLineDash(st === 'dash' ? [5, 4] : st === 'dot' ? [2, 4] : []);
      ctx.beginPath();
      ctx.moveTo(lx, 14);
      ctx.lineTo(lx + 22, 14);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = '#d9cbe6';
      ctx.fillText(n, lx + 28, 14);
      lx += 94;
    }
    ctx.fillStyle = '#ffe7a8';
    ctx.fillText(s.graphTitle, px0, 14);
    ctx.textBaseline = 'alphabetic';
  }
}

export { ATTACK_LEAD, shade };
