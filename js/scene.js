// scene.js — dungeon backdrop, torches, slime and particles (pure decoration around the bar).

import { rand, rrange, rgb, shade, rr, FONT } from './util.js';

export const W = 1280;
export const H = 720;
export const FLOOR_Y = 500;
export const TORCHES = [{ x: 250, y: 300 }, { x: 1030, y: 300 }];

// ---------------- static background (pre-rendered once) ----------------
export function buildBackground() {
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // wall base
  const wall = g.createLinearGradient(0, 0, 0, FLOOR_Y);
  wall.addColorStop(0, '#120d1f');
  wall.addColorStop(1, '#2a1f3d');
  g.fillStyle = wall;
  g.fillRect(0, 0, W, FLOOR_Y);

  // bricks
  const bh = 46;
  for (let row = 0; row * bh < FLOOR_Y; row++) {
    const y = row * bh;
    let x = row % 2 ? -50 : -5;
    while (x < W) {
      const bw = rrange(78, 118);
      const l = rrange(0.13, 0.22) + (y / FLOOR_Y) * 0.05;
      const hue = 255 + rrange(-12, 12);
      g.fillStyle = `hsl(${hue}, ${rrange(10, 18)}%, ${l * 100}%)`;
      rr(g, x + 3, y + 3, bw - 6, bh - 6, 5);
      g.fill();
      // top light / bottom shadow
      g.fillStyle = 'rgba(255,240,255,0.06)';
      g.fillRect(x + 6, y + 4, bw - 12, 3);
      g.fillStyle = 'rgba(0,0,0,0.28)';
      g.fillRect(x + 6, y + bh - 8, bw - 12, 4);
      // cracks / speckles
      for (let i = 0; i < 4; i++) {
        g.fillStyle = `rgba(0,0,0,${rrange(0.1, 0.25)})`;
        g.fillRect(x + rrange(8, bw - 10), y + rrange(8, bh - 10), rrange(2, 5), 2);
      }
      // moss
      if (rand() < 0.12) {
        g.fillStyle = `rgba(70,150,90,${rrange(0.12, 0.25)})`;
        g.beginPath();
        g.ellipse(x + bw * 0.5, y + bh - 8, bw * 0.35, 5, 0, 0, Math.PI * 2);
        g.fill();
      }
      x += bw;
    }
  }

  // archway in the middle
  const ax = W / 2, aw = 380, top = 150;
  g.save();
  g.beginPath();
  g.moveTo(ax - aw / 2, FLOOR_Y);
  g.lineTo(ax - aw / 2, top + aw / 2);
  g.arc(ax, top + aw / 2, aw / 2, Math.PI, 0);
  g.lineTo(ax + aw / 2, FLOOR_Y);
  g.closePath();
  const arch = g.createLinearGradient(0, top, 0, FLOOR_Y);
  arch.addColorStop(0, '#05030a');
  arch.addColorStop(0.7, '#0d0818');
  arch.addColorStop(1, '#231636');
  g.fillStyle = arch;
  g.fill();
  // arch stones
  g.lineWidth = 26;
  g.strokeStyle = '#3a2d4f';
  g.stroke();
  g.lineWidth = 2;
  g.strokeStyle = 'rgba(255,230,255,0.12)';
  g.stroke();
  g.restore();
  for (let i = 0; i <= 10; i++) {
    const a = Math.PI + (i / 10) * Math.PI;
    const r0 = aw / 2 - 13, r1 = aw / 2 + 13;
    g.strokeStyle = 'rgba(10,6,16,0.7)';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(ax + Math.cos(a) * r0, top + aw / 2 + Math.sin(a) * r0);
    g.lineTo(ax + Math.cos(a) * r1, top + aw / 2 + Math.sin(a) * r1);
    g.stroke();
  }

  // floor
  const fl = g.createLinearGradient(0, FLOOR_Y, 0, H);
  fl.addColorStop(0, '#2c2140');
  fl.addColorStop(1, '#0e0a16');
  g.fillStyle = fl;
  g.fillRect(0, FLOOR_Y, W, H - FLOOR_Y);
  // perspective flagstones
  const vx = W / 2, vy = 330;
  g.strokeStyle = 'rgba(0,0,0,0.45)';
  g.lineWidth = 2;
  for (let i = -14; i <= 14; i++) {
    const bx = vx + i * 150;
    const t = (FLOOR_Y - vy) / (H - vy);
    g.beginPath();
    g.moveTo(vx + (bx - vx) * t, FLOOR_Y);
    g.lineTo(bx, H);
    g.stroke();
  }
  let yy = FLOOR_Y, step = 14;
  while (yy < H) {
    g.beginPath();
    g.moveTo(0, yy);
    g.lineTo(W, yy);
    g.stroke();
    yy += step;
    step *= 1.35;
  }
  // floor edge
  g.fillStyle = 'rgba(0,0,0,0.5)';
  g.fillRect(0, FLOOR_Y, W, 6);
  g.fillStyle = 'rgba(255,230,255,0.08)';
  g.fillRect(0, FLOOR_Y - 2, W, 2);

  // torch brackets
  for (const t of TORCHES) {
    g.fillStyle = '#2a1a10';
    g.fillRect(t.x - 5, t.y, 10, 70);
    g.fillStyle = '#5a3a1c';
    rr(g, t.x - 16, t.y - 6, 32, 18, 4);
    g.fill();
    g.fillStyle = '#1a0f08';
    rr(g, t.x - 22, t.y + 60, 44, 10, 3);
    g.fill();
  }
  return c;
}

// ---------------- torches / lighting ----------------
export function drawTorchLight(ctx, time) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  TORCHES.forEach((t, i) => {
    const f = 0.85 + 0.1 * Math.sin(time * 9 + i * 2) + 0.05 * Math.sin(time * 23 + i);
    const g = ctx.createRadialGradient(t.x, t.y - 20, 10, t.x, t.y - 20, 360 * f);
    g.addColorStop(0, 'rgba(255,150,60,0.35)');
    g.addColorStop(0.4, 'rgba(255,90,30,0.12)');
    g.addColorStop(1, 'rgba(255,60,20,0)');
    ctx.fillStyle = g;
    ctx.fillRect(t.x - 400, t.y - 420, 800, 840);
  });
  ctx.restore();
}

export function drawFlames(ctx, time) {
  TORCHES.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const s = [1, 0.7, 0.42][k];
      const col = ['rgba(255,90,30,0.9)', 'rgba(255,170,50,0.95)', 'rgba(255,245,200,1)'][k];
      const wob = Math.sin(time * 12 + i * 3 + k) * 3 * s;
      const hgt = (42 + 6 * Math.sin(time * 15 + k + i)) * s;
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.moveTo(t.x - 13 * s, t.y - 4);
      ctx.quadraticCurveTo(t.x - 16 * s, t.y - hgt * 0.5, t.x + wob, t.y - 4 - hgt);
      ctx.quadraticCurveTo(t.x + 16 * s, t.y - hgt * 0.5, t.x + 13 * s, t.y - 4);
      ctx.closePath();
      ctx.fill();
    }
  });
}

// ---------------- slime ----------------
export function makeSlime() {
  return {
    homeX: 900, homeY: 610, x: 900, y: 610,
    scale: 1, sqx: 1, sqy: 1,
    state: 'idle', t: 0, hit: false, mood: 'idle', blink: 0,
  };
}

const ATTACK = { windup: 0.22, lunge: 0.16, recover: 0.45 };
export const ATTACK_LEAD = ATTACK.windup + ATTACK.lunge; // time from button to impact

/** Advance the slime; returns true on the frame the attack lands. */
export function updateSlime(s, dt, time, playerDead) {
  s.t += dt;
  let impact = false;
  const lungeTo = { x: 640, y: 700, scale: 2.5 };
  if (s.state === 'windup') {
    const u = Math.min(s.t / ATTACK.windup, 1);
    s.sqx = 1 + 0.28 * u;
    s.sqy = 1 - 0.3 * u;
    s.x = s.homeX + Math.sin(s.t * 80) * 2 * u;
    s.y = s.homeY;
    s.scale = 1;
    s.mood = 'angry';
    if (u >= 1) { s.state = 'lunge'; s.t = 0; }
  } else if (s.state === 'lunge') {
    const u = Math.min(s.t / ATTACK.lunge, 1);
    const e = u * u;
    s.x = s.homeX + (lungeTo.x - s.homeX) * e;
    s.y = s.homeY + (lungeTo.y - s.homeY) * e - Math.sin(u * Math.PI) * 120;
    s.scale = 1 + (lungeTo.scale - 1) * e;
    s.sqx = 0.82;
    s.sqy = 1.28;
    if (u >= 1) { s.state = 'recover'; s.t = 0; impact = true; }
  } else if (s.state === 'recover') {
    const u = Math.min(s.t / ATTACK.recover, 1);
    const e = 1 - Math.pow(1 - u, 3);
    s.x = lungeTo.x + (s.homeX - lungeTo.x) * e;
    s.y = lungeTo.y + (s.homeY - lungeTo.y) * e - Math.sin(u * Math.PI) * 60;
    s.scale = lungeTo.scale + (1 - lungeTo.scale) * e;
    const wob = Math.sin(u * 18) * (1 - u) * 0.25;
    s.sqx = 1.3 - 0.3 * e + wob;
    s.sqy = 0.75 + 0.25 * e - wob;
    if (u >= 1) { s.state = 'idle'; s.t = 0; s.mood = 'idle'; }
  } else {
    const k = playerDead ? 9 : 4;
    const a = playerDead ? 0.12 : 0.05;
    s.x = s.homeX;
    s.y = s.homeY - (playerDead ? Math.abs(Math.sin(time * 6)) * 30 : 0);
    s.scale = 1;
    s.sqx = 1 - a * Math.sin(time * k);
    s.sqy = 1 + a * Math.sin(time * k);
    s.mood = playerDead ? 'happy' : 'idle';
  }
  // blink every ~3.4s
  s.blink = (time % 3.4) < 0.12 ? 1 : 0;
  return impact;
}

export function startAttack(s) {
  if (s.state !== 'idle') return false;
  s.state = 'windup';
  s.t = 0;
  return true;
}

export function drawSlime(ctx, s, time) {
  const w = 150 * s.sqx * s.scale;
  const h = 115 * s.sqy * s.scale;
  const x = s.x, y = s.y;
  const groundY = Math.max(s.homeY, s.y);

  // shadow
  ctx.fillStyle = 'rgba(0,0,0,0.38)';
  ctx.beginPath();
  ctx.ellipse(x, groundY + 2, w * 0.55, 14 * s.scale, 0, 0, Math.PI * 2);
  ctx.fill();
  // green floor glow
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const gg = ctx.createRadialGradient(x, groundY, 5, x, groundY, w);
  gg.addColorStop(0, 'rgba(60,255,150,0.18)');
  gg.addColorStop(1, 'rgba(60,255,150,0)');
  ctx.fillStyle = gg;
  ctx.fillRect(x - w, groundY - w, w * 2, w * 2);
  ctx.restore();

  const body = () => {
    ctx.beginPath();
    ctx.moveTo(x - w / 2, y - h * 0.1);
    ctx.bezierCurveTo(x - w / 2, y - h * 0.78, x - w * 0.28, y - h, x, y - h);
    ctx.bezierCurveTo(x + w * 0.28, y - h, x + w / 2, y - h * 0.78, x + w / 2, y - h * 0.1);
    ctx.quadraticCurveTo(x + w / 2, y, x + w * 0.38, y);
    ctx.lineTo(x - w * 0.38, y);
    ctx.quadraticCurveTo(x - w / 2, y, x - w / 2, y - h * 0.1);
    ctx.closePath();
  };

  body();
  const g = ctx.createRadialGradient(x - w * 0.18, y - h * 0.68, w * 0.04, x, y - h * 0.4, w * 0.8);
  g.addColorStop(0, '#d6ffe4');
  g.addColorStop(0.22, '#6ff0a8');
  g.addColorStop(0.62, '#23b872');
  g.addColorStop(1, '#0c5d40');
  ctx.fillStyle = g;
  ctx.fill();
  ctx.lineWidth = 3.5 * s.scale;
  ctx.strokeStyle = '#06321f';
  ctx.stroke();

  // inner bubbles
  ctx.save();
  body();
  ctx.clip();
  for (let i = 0; i < 5; i++) {
    const bx = x + Math.sin(time * 0.8 + i * 1.7) * w * 0.3;
    const by = y - ((time * 0.15 + i * 0.21) % 1) * h * 0.9;
    ctx.fillStyle = 'rgba(220,255,235,0.22)';
    ctx.beginPath();
    ctx.arc(bx, by, (3 + i) * s.scale, 0, Math.PI * 2);
    ctx.fill();
  }
  // bottom rim light
  ctx.strokeStyle = 'rgba(170,255,210,0.45)';
  ctx.lineWidth = 6 * s.scale;
  ctx.beginPath();
  ctx.ellipse(x, y - h * 0.08, w * 0.42, h * 0.1, 0, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.restore();

  // gloss
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(x - w * 0.22, y - h * 0.72, w * 0.12, h * 0.07, -0.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(x - w * 0.08, y - h * 0.83, w * 0.025, 0, Math.PI * 2);
  ctx.fill();

  // face
  const ey = y - h * 0.45;
  const ex = w * 0.17;
  const eyeH = h * 0.12 * (s.blink ? 0.15 : 1);
  for (const sx of [-1, 1]) {
    ctx.fillStyle = '#0a1a12';
    ctx.beginPath();
    if (s.mood === 'happy') {
      ctx.lineWidth = 4 * s.scale;
      ctx.strokeStyle = '#0a1a12';
      ctx.arc(x + sx * ex, ey + h * 0.03, w * 0.05, Math.PI * 1.1, Math.PI * 1.9);
      ctx.stroke();
      continue;
    }
    ctx.ellipse(x + sx * ex, ey, w * 0.055, eyeH, 0, 0, Math.PI * 2);
    ctx.fill();
    if (!s.blink) {
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(x + sx * ex - w * 0.018, ey - eyeH * 0.4, w * 0.02, 0, Math.PI * 2);
      ctx.fill();
    }
    if (s.mood === 'angry') {
      ctx.strokeStyle = '#0a1a12';
      ctx.lineWidth = 4 * s.scale;
      ctx.beginPath();
      ctx.moveTo(x + sx * (ex + w * 0.08), ey - h * 0.2);
      ctx.lineTo(x + sx * (ex - w * 0.06), ey - h * 0.13);
      ctx.stroke();
    }
  }
  // mouth
  ctx.fillStyle = '#0a1a12';
  ctx.strokeStyle = '#0a1a12';
  ctx.lineWidth = 3 * s.scale;
  ctx.beginPath();
  if (s.mood === 'angry') {
    ctx.ellipse(x, y - h * 0.26, w * 0.07, h * 0.06, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.arc(x, y - h * 0.3, w * 0.05, 0.15 * Math.PI, 0.85 * Math.PI);
    ctx.stroke();
  }
  // blush
  ctx.fillStyle = 'rgba(255,120,150,0.35)';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(x + sx * w * 0.29, y - h * 0.32, w * 0.05, h * 0.03, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------- particles & floating text ----------------
export class Particles {
  constructor() { this.list = []; }
  add(p) {
    this.list.push({ vx: 0, vy: 0, g: 0, drag: 0, size: 3, life: 1, age: 0, shape: 'circle', spin: 0, rot: 0, ...p });
  }
  update(dt) {
    for (const p of this.list) {
      p.age += dt;
      p.vy += p.g * dt;
      const d = Math.pow(1 - p.drag, dt * 60);
      p.vx *= d;
      p.vy *= d;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
    }
    this.list = this.list.filter((p) => p.age < p.life);
  }
  draw(ctx, layer) {
    for (const p of this.list) {
      if (p.layer !== layer) continue;
      const k = 1 - p.age / p.life;
      ctx.save();
      ctx.globalAlpha = Math.min(1, k * 1.5) * (p.alpha ?? 1);
      if (p.additive) ctx.globalCompositeOperation = 'lighter';
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      if (p.shape === 'text') {
        const pop = 1 + 0.6 * Math.max(0, 1 - p.age / 0.12);
        ctx.scale(pop, pop);
        ctx.font = `${p.size}px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 7;
        ctx.strokeStyle = 'rgba(16,6,14,0.95)';
        ctx.strokeText(p.text, 0, 0);
        ctx.fillText(p.text, 0, 0);
      } else if (p.shape === 'shard') {
        ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.7);
        ctx.fillStyle = 'rgba(255,255,255,0.5)';
        ctx.fillRect(-p.size / 2, -p.size * 0.35, p.size, p.size * 0.18);
      } else if (p.shape === 'plus') {
        const s = p.size * (0.6 + 0.4 * k);
        ctx.fillRect(-s / 2, -s / 6, s, s / 3);
        ctx.fillRect(-s / 6, -s / 2, s / 3, s);
      } else if (p.shape === 'spark') {
        const len = Math.hypot(p.vx, p.vy) * 0.03 + p.size;
        ctx.rotate(Math.atan2(p.vy, p.vx) - p.rot);
        ctx.fillRect(-len / 2, -p.size / 4, len, p.size / 2);
      } else if (p.shape === 'ring') {
        ctx.strokeStyle = p.color;
        ctx.lineWidth = 6 * k;
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (1 - k) + 8, 0, Math.PI * 2);
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * (0.5 + 0.5 * k), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

export function makeDust(n = 42) {
  const d = [];
  for (let i = 0; i < n; i++) d.push({ x: rand() * W, y: rand() * H, s: rrange(0.6, 2.2), v: rrange(4, 14), ph: rand() * 6.28 });
  return d;
}

export function drawDust(ctx, dust, time) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const m of dust) {
    const y = (m.y - time * m.v + H * 10) % H;
    const x = m.x + Math.sin(time * 0.6 + m.ph) * 14;
    ctx.fillStyle = `rgba(255,210,170,${0.12 + 0.12 * Math.sin(time * 2 + m.ph)})`;
    ctx.beginPath();
    ctx.arc(x, y, m.s, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawVignette(ctx, lowPulse, lowActive) {
  // always-on dark vignette
  const v = ctx.createRadialGradient(W / 2, H / 2, H * 0.35, W / 2, H / 2, H * 0.95);
  v.addColorStop(0, 'rgba(0,0,0,0)');
  v.addColorStop(1, 'rgba(0,0,0,0.6)');
  ctx.fillStyle = v;
  ctx.fillRect(0, 0, W, H);
  if (!lowActive) return;
  // red low-HP edge glow, driven by the same pulse as the bar
  const a = 0.18 + 0.5 * lowPulse;
  const r = ctx.createRadialGradient(W / 2, H / 2, H * (0.42 - 0.06 * lowPulse), W / 2, H / 2, H * 0.92);
  r.addColorStop(0, 'rgba(255,20,40,0)');
  r.addColorStop(0.7, `rgba(200,10,30,${a * 0.5})`);
  r.addColorStop(1, `rgba(150,0,20,${a})`);
  ctx.fillStyle = r;
  ctx.fillRect(0, 0, W, H);
}

export function desaturate(ctx, amount) {
  if (amount <= 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'saturation';
  ctx.fillStyle = `rgba(128,128,128,${amount})`;
  ctx.fillRect(0, 0, W, H);
  ctx.restore();
}

export { rgb, shade };
