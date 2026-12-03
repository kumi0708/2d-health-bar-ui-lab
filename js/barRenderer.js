// barRenderer.js — draws the "rich" health bar from a HealthBar's state.
// Draw order (back → front): frame / empty well → trail → heal chunk → fill → glass & ornaments.

import { COLORS, lerp } from './healthbar.js';
import { rgb, shade, rr, heartPath, FONT } from './util.js';

const ALL_LAYERS = { frame: true, trail: true, heal: true, fill: true, deco: true };

/**
 * @param ctx  CanvasRenderingContext2D
 * @param bar  HealthBar
 * @param o    { x, y, w, h, time, layers?, ticks? }
 */
export function drawBar(ctx, bar, o) {
  const L = { ...ALL_LAYERS, ...(o.layers || {}) };
  const { x, y, w, h, time } = o;
  const r = h / 2;
  const pulse = bar.pulse;
  const frameCol = bar.frameColor();

  // ---------- 1. frame + empty well ----------
  if (L.frame) {
    const pad = 9;
    // drop shadow + low-HP glow
    ctx.save();
    ctx.shadowColor = pulse > 0 ? rgb(COLORS.framePulse, 0.85 * pulse) : 'rgba(0,0,0,0.55)';
    ctx.shadowBlur = pulse > 0 ? 18 + 34 * pulse : 22;
    ctx.shadowOffsetY = pulse > 0 ? 0 : 8;
    rr(ctx, x - pad - 4, y - pad - 4, w + (pad + 4) * 2, h + (pad + 4) * 2, r + pad + 4);
    ctx.fillStyle = '#120a14';
    ctx.fill();
    ctx.restore();

    // bronze outer rim
    const rim = ctx.createLinearGradient(0, y - pad - 4, 0, y + h + pad + 4);
    rim.addColorStop(0, '#ffe7a8');
    rim.addColorStop(0.18, '#d9a24a');
    rim.addColorStop(0.5, '#7a4b1c');
    rim.addColorStop(0.82, '#c98f3c');
    rim.addColorStop(1, '#4a2a10');
    rr(ctx, x - pad - 4, y - pad - 4, w + (pad + 4) * 2, h + (pad + 4) * 2, r + pad + 4);
    ctx.fillStyle = rim;
    ctx.fill();

    // frame band, tinted by frameColor (pulses red at low HP)
    const band = ctx.createLinearGradient(0, y - pad, 0, y + h + pad);
    band.addColorStop(0, rgb(shade(frameCol, 0.25)));
    band.addColorStop(0.5, rgb(frameCol));
    band.addColorStop(1, rgb(shade(frameCol, -0.4)));
    rr(ctx, x - pad, y - pad, w + pad * 2, h + pad * 2, r + pad);
    ctx.fillStyle = band;
    ctx.fill();

    // empty well
    const well = ctx.createLinearGradient(0, y, 0, y + h);
    well.addColorStop(0, rgb(shade(COLORS.empty, -0.45)));
    well.addColorStop(0.35, rgb(COLORS.empty));
    well.addColorStop(1, rgb(shade(COLORS.empty, -0.25)));
    rr(ctx, x, y, w, h, r);
    ctx.fillStyle = well;
    ctx.fill();

    // subtle hatch in the well
    ctx.save();
    rr(ctx, x, y, w, h, r);
    ctx.clip();
    ctx.strokeStyle = 'rgba(0,0,0,0.18)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let i = -h; i < w + h; i += 10) {
      ctx.moveTo(x + i, y + h);
      ctx.lineTo(x + i + h, y);
    }
    ctx.stroke();
    ctx.restore();
  }

  ctx.save();
  rr(ctx, x, y, w, h, r);
  ctx.clip();

  const fillW = w * bar.fill;
  const trailW = w * bar.trail;
  const healW = w * bar.healTo;

  // ---------- 2. trail ----------
  if (L.trail && (o.isolated || trailW > fillW + 0.5)) {
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, rgb(shade(COLORS.trail, 0.5)));
    g.addColorStop(0.5, rgb(COLORS.trail));
    g.addColorStop(1, rgb(shade(COLORS.trail, -0.18)));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, trailW, h);
    // warm edge glow on the trail's right end
    const eg = ctx.createLinearGradient(x + trailW - 18, 0, x + trailW, 0);
    eg.addColorStop(0, 'rgba(255,190,110,0)');
    eg.addColorStop(1, 'rgba(255,170,90,0.75)');
    ctx.fillStyle = eg;
    ctx.fillRect(x + trailW - 18, y, 18, h);
  }

  // ---------- 3. heal chunk ----------
  if (L.heal && (o.isolated || healW > fillW + 0.5)) {
    ctx.fillStyle = rgb(COLORS.heal);
    ctx.fillRect(x, y, healW, h);
    // shimmering stripes moving right
    ctx.save();
    ctx.beginPath();
    ctx.rect(x + fillW, y, healW - fillW, h);
    ctx.clip();
    ctx.fillStyle = 'rgba(140,255,190,0.35)';
    const off = (time * 120) % 24;
    for (let i = -h - 24; i < w + h; i += 24) {
      ctx.beginPath();
      ctx.moveTo(x + i + off, y + h);
      ctx.lineTo(x + i + off + 10, y + h);
      ctx.lineTo(x + i + off + 10 + h, y);
      ctx.lineTo(x + i + off + h, y);
      ctx.fill();
    }
    ctx.restore();
  }

  // ---------- 4. fill ----------
  if (L.fill && fillW > 0.5) {
    const c = bar.fillColor();
    const g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, rgb(shade(c, 0.45)));
    g.addColorStop(0.42, rgb(c));
    g.addColorStop(0.58, rgb(shade(c, -0.08)));
    g.addColorStop(1, rgb(shade(c, -0.45)));
    ctx.fillStyle = g;
    ctx.fillRect(x, y, fillW, h);

    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, fillW, h);
    ctx.clip();
    // scrolling diagonal energy stripes
    ctx.fillStyle = 'rgba(255,255,255,0.09)';
    const off = (time * 22) % 28;
    for (let i = -h - 28; i < w + h; i += 28) {
      ctx.beginPath();
      ctx.moveTo(x + i + off, y + h);
      ctx.lineTo(x + i + off + 12, y + h);
      ctx.lineTo(x + i + off + 12 + h, y);
      ctx.lineTo(x + i + off + h, y);
      ctx.fill();
    }
    // periodic light sweep
    const period = 3.2;
    const ph = (time % period) / period;
    if (ph < 0.35) {
      const sx = x - 120 + (w + 240) * (ph / 0.35);
      const sg = ctx.createLinearGradient(sx - 60, 0, sx + 60, 0);
      sg.addColorStop(0, 'rgba(255,255,255,0)');
      sg.addColorStop(0.5, 'rgba(255,255,255,0.45)');
      sg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = sg;
      ctx.beginPath();
      ctx.moveTo(sx - 40, y + h);
      ctx.lineTo(sx + 10, y + h);
      ctx.lineTo(sx + 40, y);
      ctx.lineTo(sx - 10, y);
      ctx.fill();
    }
    ctx.restore();

    // bright leading edge
    ctx.fillStyle = rgb(shade(c, 0.7), 0.9);
    ctx.fillRect(x + fillW - 3, y + 2, 3, h - 4);
  }

  // inner shadow at the top of the well
  if (L.frame || L.deco) {
    const isg = ctx.createLinearGradient(0, y, 0, y + 10);
    isg.addColorStop(0, 'rgba(0,0,0,0.55)');
    isg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = isg;
    ctx.fillRect(x, y, w, 10);
  }
  ctx.restore();

  if (!L.deco) return;

  // ---------- 5. glass, ticks, ornaments ----------
  // glass highlight
  ctx.save();
  rr(ctx, x + 6, y + 3, w - 12, h * 0.36, h * 0.18);
  const gl = ctx.createLinearGradient(0, y + 3, 0, y + 3 + h * 0.36);
  gl.addColorStop(0, 'rgba(255,255,255,0.42)');
  gl.addColorStop(1, 'rgba(255,255,255,0.03)');
  ctx.fillStyle = gl;
  ctx.fill();
  ctx.restore();

  // segment ticks every 10%
  if (o.ticks !== false) {
    ctx.save();
    rr(ctx, x, y, w, h, r);
    ctx.clip();
    for (let i = 1; i < 10; i++) {
      const tx = Math.round(x + (w * i) / 10);
      ctx.fillStyle = i % 5 === 0 ? 'rgba(0,0,0,0.38)' : 'rgba(0,0,0,0.2)';
      ctx.fillRect(tx - 1, y + (i % 5 === 0 ? 0 : h * 0.55), 2, i % 5 === 0 ? h : h * 0.45);
    }
    ctx.restore();
  }

  // low_hp_at marker
  if (bar.cfg.lowWarning) {
    const mx = x + w * bar.cfg.lowHpAt;
    ctx.fillStyle = pulse > 0 ? rgb(COLORS.framePulse, 0.6 + 0.4 * pulse) : 'rgba(255,90,100,0.75)';
    ctx.beginPath();
    ctx.moveTo(mx, y + h + 3);
    ctx.lineTo(mx - 6, y + h + 12);
    ctx.lineTo(mx + 6, y + h + 12);
    ctx.closePath();
    ctx.fill();
  }

  // sliver marker: where the compressed region ends
  if (bar.cfg.sliver && bar.cfg.sliverWidth > 0) {
    const sx = x + w * bar.cfg.sliverWidth;
    ctx.strokeStyle = 'rgba(255,230,160,0.55)';
    ctx.setLineDash([3, 3]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(sx, y - 6);
    ctx.lineTo(sx, y + h + 6);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // rivets
  const rivet = (cx, cy) => {
    const rg = ctx.createRadialGradient(cx - 1.5, cy - 1.5, 0.5, cx, cy, 5);
    rg.addColorStop(0, '#fff6d0');
    rg.addColorStop(0.5, '#c8913e');
    rg.addColorStop(1, '#3a2008');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(cx, cy, 4.5, 0, Math.PI * 2);
    ctx.fill();
  };
  for (const fx of [0.25, 0.5, 0.75]) {
    rivet(x + w * fx, y - 9);
    rivet(x + w * fx, y + h + 9);
  }

  // right end cap: little wing ornament
  const ex = x + w + 12;
  const ey = y + h / 2;
  const wing = ctx.createLinearGradient(ex, ey - 30, ex, ey + 30);
  wing.addColorStop(0, '#ffe7a8');
  wing.addColorStop(0.5, '#b77d30');
  wing.addColorStop(1, '#4a2a10');
  ctx.fillStyle = wing;
  ctx.beginPath();
  ctx.moveTo(ex - 4, ey - h / 2 - 6);
  ctx.quadraticCurveTo(ex + 34, ey - 30, ex + 44, ey - 4);
  ctx.quadraticCurveTo(ex + 24, ey - 10, ex + 18, ey);
  ctx.quadraticCurveTo(ex + 24, ey + 10, ex + 44, ey + 4);
  ctx.quadraticCurveTo(ex + 34, ey + 30, ex - 4, ey + h / 2 + 6);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,20,6,0.8)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // gem
  const gem = ctx.createRadialGradient(ex + 10, ey - 3, 1, ex + 12, ey, 9);
  const gc = bar.fillColor();
  gem.addColorStop(0, '#ffffff');
  gem.addColorStop(0.3, rgb(shade(gc, 0.3)));
  gem.addColorStop(1, rgb(shade(gc, -0.55)));
  ctx.fillStyle = gem;
  ctx.beginPath();
  ctx.moveTo(ex + 12, ey - 9);
  ctx.lineTo(ex + 20, ey);
  ctx.lineTo(ex + 12, ey + 9);
  ctx.lineTo(ex + 4, ey);
  ctx.closePath();
  ctx.fill();
}

/** Round heart emblem on the left end of the bar. Beats with the low-HP pulse. */
export function drawEmblem(ctx, bar, cx, cy, R, time) {
  const pulse = bar.pulse;
  // ring
  ctx.save();
  ctx.shadowColor = pulse > 0 ? rgb(COLORS.framePulse, 0.9 * pulse) : 'rgba(0,0,0,0.6)';
  ctx.shadowBlur = 20 + 30 * pulse;
  const ring = ctx.createLinearGradient(cx, cy - R, cx, cy + R);
  ring.addColorStop(0, '#ffe7a8');
  ring.addColorStop(0.3, '#d9a24a');
  ring.addColorStop(0.65, '#6e4217');
  ring.addColorStop(1, '#c98f3c');
  ctx.fillStyle = ring;
  ctx.beginPath();
  ctx.arc(cx, cy, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // inner disc
  const fc = bar.frameColor();
  const disc = ctx.createRadialGradient(cx, cy - R * 0.3, R * 0.1, cx, cy, R * 0.85);
  disc.addColorStop(0, rgb(shade(fc, 0.35)));
  disc.addColorStop(1, rgb(shade(fc, -0.5)));
  ctx.fillStyle = disc;
  ctx.beginPath();
  ctx.arc(cx, cy, R * 0.8, 0, Math.PI * 2);
  ctx.fill();

  // rotating rune dots
  ctx.fillStyle = 'rgba(255,220,150,0.5)';
  for (let i = 0; i < 12; i++) {
    const a = time * 0.4 + (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * R * 0.9, cy + Math.sin(a) * R * 0.9, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }

  // heart
  const dead = bar.dead;
  const idle = 1 + 0.03 * Math.sin(time * 3);
  const s = R * 1.05 * (dead ? 1 : idle + 0.22 * pulse);
  const hc = dead ? [90, 80, 96] : bar.flashing ? COLORS.white : bar.healthColor();
  ctx.save();
  ctx.shadowColor = dead ? 'transparent' : rgb(hc, 0.8);
  ctx.shadowBlur = 14 + 20 * pulse;
  const hg = ctx.createRadialGradient(cx - s * 0.18, cy - s * 0.2, 1, cx, cy, s * 0.6);
  hg.addColorStop(0, rgb(shade(hc, 0.75)));
  hg.addColorStop(0.45, rgb(hc));
  hg.addColorStop(1, rgb(shade(hc, -0.5)));
  ctx.fillStyle = hg;
  heartPath(ctx, cx, cy + 2, s);
  ctx.fill();
  ctx.restore();
  ctx.strokeStyle = 'rgba(20,6,10,0.7)';
  ctx.lineWidth = 2;
  heartPath(ctx, cx, cy + 2, s);
  ctx.stroke();
  // shine
  ctx.fillStyle = 'rgba(255,255,255,0.7)';
  ctx.beginPath();
  ctx.ellipse(cx - s * 0.24, cy - s * 0.12, s * 0.08, s * 0.05, -0.6, 0, Math.PI * 2);
  ctx.fill();
  if (dead) {
    ctx.strokeStyle = '#1a1020';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(cx, cy - s * 0.2);
    ctx.lineTo(cx - 6, cy);
    ctx.lineTo(cx + 5, cy + 8);
    ctx.lineTo(cx - 2, cy + s * 0.3);
    ctx.stroke();
  }
}

/** HP number readout, pops on hit and turns red with the pulse. */
export function drawHpText(ctx, bar, x, y, showNumbers) {
  const pop = 1 + 0.35 * Math.max(0, 1 - bar.sinceHit / 0.18) + 0.25 * Math.max(0, 1 - bar.sinceHeal / 0.18);
  ctx.save();
  ctx.translate(x, y);
  ctx.textBaseline = 'alphabetic';
  ctx.font = `18px ${FONT}`;
  ctx.fillStyle = '#e8c98a';
  ctx.fillText('HP', 2, -40);
  ctx.scale(pop, pop);
  ctx.font = `44px ${FONT}`;
  const txt = showNumbers ? String(Math.ceil(bar.hp)) : '???';
  const col = bar.pulse > 0 ? rgb([255, lerp(240, 90, bar.pulse), lerp(240, 100, bar.pulse)]) : '#fff7e6';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(20,8,16,0.9)';
  ctx.strokeText(txt, 0, 4);
  ctx.fillStyle = col;
  ctx.fillText(txt, 0, 4);
  const tw = ctx.measureText(txt).width;
  ctx.font = `20px ${FONT}`;
  ctx.fillStyle = '#b9a1c9';
  ctx.fillText(showNumbers ? `/ ${bar.cfg.maxHp}` : '', tw + 8, 4);
  ctx.restore();
}
