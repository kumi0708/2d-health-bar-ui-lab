// Generates the README timing charts (SVG) by running js/healthbar.js at 60fps.
// Run: node tools/make-charts.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { HealthBar, featuresForLevel, smoothstep } from '../js/healthbar.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const OUT = path.join(ROOT, 'docs', 'images');
fs.mkdirSync(OUT, { recursive: true });
const DT = 1 / 60;

const C = {
  bg: '#140d20', grid: 'rgba(255,255,255,0.08)', axis: '#8d7ba0', text: '#eee3f7', muted: '#a996bd',
  fill: '#e4343c', drain: '#f2b834', trail: '#ffecba', heal: '#ffffff', green: '#54c454', blue: '#5fb4ff', violet: '#b48cff', pulse: '#ff4048',
};

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');

/**
 * Minimal SVG line chart.
 * series: [{ name, color, pts:[[x,y]], dash?, width?, area? }]
 */
function chart({ title, subtitle, xLabel, yLabel, xMax, yMin = 0, yMax = 1, xTicks, yTicks, yFmt = (v) => `${Math.round(v * 100)}%`, xFmt = (v) => `${v}s`, series, notes = [], bands = [], w = 860, h = 360 }) {
  const tw = (str) => [...str].reduce((a, ch) => a + (ch.charCodeAt(0) > 0x2e80 ? 12.5 : 7.4), 0);
  const subLines = [];
  if (subtitle) {
    let line = '';
    for (const ch of subtitle) {
      if (tw(line + ch) > w - 70) { subLines.push(line); line = ''; }
      line += ch;
    }
    subLines.push(line);
  }
  const m = { l: 64, r: 24, t: 84 + subLines.length * 18, b: 52 };
  const pw = w - m.l - m.r, ph = h - m.t - m.b;
  const X = (x) => m.l + (x / xMax) * pw;
  const Y = (y) => m.t + (1 - (y - yMin) / (yMax - yMin)) * ph;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">`;
  s += `<rect width="${w}" height="${h}" rx="14" fill="${C.bg}"/>`;
  s += `<text x="${m.l - 40}" y="30" fill="${C.text}" font-size="17" font-weight="700">${esc(title)}</text>`;
  subLines.forEach((ln, i) => { s += `<text x="${m.l - 40}" y="${52 + i * 18}" fill="${C.muted}" font-size="12.5">${esc(ln)}</text>`; });
  for (const b of bands) {
    s += `<rect x="${X(b.from)}" y="${m.t}" width="${X(b.to) - X(b.from)}" height="${ph}" fill="${b.color}" opacity="${b.opacity ?? 0.12}"/>`;
    s += `<text x="${(X(b.from) + X(b.to)) / 2}" y="${m.t + 14}" fill="${C.muted}" font-size="11" text-anchor="middle">${esc(b.label)}</text>`;
  }
  for (const v of yTicks) {
    s += `<line x1="${m.l}" x2="${m.l + pw}" y1="${Y(v)}" y2="${Y(v)}" stroke="${C.grid}"/>`;
    s += `<text x="${m.l - 8}" y="${Y(v) + 4}" fill="${C.axis}" font-size="11" text-anchor="end">${yFmt(v)}</text>`;
  }
  for (const v of xTicks) {
    s += `<line x1="${X(v)}" x2="${X(v)}" y1="${m.t}" y2="${m.t + ph}" stroke="${C.grid}"/>`;
    s += `<text x="${X(v)}" y="${m.t + ph + 18}" fill="${C.axis}" font-size="11" text-anchor="middle">${xFmt(v)}</text>`;
  }
  s += `<text x="${m.l + pw}" y="${h - 10}" fill="${C.muted}" font-size="11.5" text-anchor="end">${esc(xLabel)}</text>`;
  if (yLabel) s += `<text x="${m.l}" y="${m.t - 10}" fill="${C.muted}" font-size="11.5">${esc(yLabel)}</text>`;
  for (const se of series) {
    const d = se.pts.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)},${Y(y).toFixed(1)}`).join('');
    if (se.area) s += `<path d="${d}L${X(se.pts.at(-1)[0])},${Y(yMin)}L${X(se.pts[0][0])},${Y(yMin)}Z" fill="${se.color}" opacity="0.18"/>`;
    s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="${se.width ?? 2.5}" stroke-linejoin="round" ${se.dash ? `stroke-dasharray="${se.dash}"` : ''}/>`;
  }
  for (const n of notes) {
    s += `<circle cx="${X(n.x)}" cy="${Y(n.y)}" r="4" fill="${n.color || C.text}"/>`;
    s += `<text x="${X(n.x) + (n.dx ?? 8)}" y="${Y(n.y) + (n.dy ?? -8)}" fill="${C.text}" font-size="11.5" text-anchor="${n.anchor || 'start'}">${esc(n.text)}</text>`;
  }
  // legend (own row above the plot, right-aligned)
  let lx = w - m.r;
  const items = series.filter((se) => !se.noLegend).reverse();
  for (const se of items) {
    lx -= tw(se.name) + 40;
    s += `<line x1="${lx}" x2="${lx + 20}" y1="${m.t - 26}" y2="${m.t - 26}" stroke="${se.color}" stroke-width="3" ${se.dash ? `stroke-dasharray="${se.dash}"` : ''}/>`;
    s += `<text x="${lx + 25}" y="${m.t - 22}" fill="${C.text}" font-size="11.5">${esc(se.name)}</text>`;
  }
  return s + '</svg>';
}

function sim(level, { hp = 100, actions = [], T = 1, extra = {} }) {
  const f = featuresForLevel(level);
  delete f.textOnly;
  const b = new HealthBar({ ...f, ...extra });
  b.reset(hp);
  const rows = [];
  let t = 0;
  const todo = [...actions];
  rows.push({ t: 0, ...b.snapshot(), flashing: false });
  for (let i = 1; i <= Math.round(T / DT); i++) {
    while (todo.length && todo[0].at <= t + 1e-9) { const a = todo.shift(); b[a.fn](a.v); }
    b.advance(DT);
    t = i * DT;
    rows.push({ t, ...b.snapshot(), flashing: b.flashing, beat: b.beat });
  }
  return rows;
}
const pick = (rows, k) => rows.map((r) => [r.t, r[k]]);
const write = (name, svg) => { fs.writeFileSync(path.join(OUT, name), svg); console.log('wrote', name); };

const L = process.argv[2] === 'en' ? 'en' : 'ja';
const tr = (ja, en) => (L === 'ja' ? ja : en);
const suffix = L === 'ja' ? '' : '.en';

// 1. snap vs drain vs trail
{
  const hit = [{ at: 0.1, fn: 'damage', v: 30 }];
  const snap = sim(2, { actions: hit, T: 0.8 });
  const drain = sim(3, { actions: hit, T: 0.8 });
  const trail = sim(4, { actions: hit, T: 0.8 });
  write(`chart-trail${suffix}.svg`, chart({
    title: tr('ダメージ 30：スナップ / ドレイン / トレイル', 'Hit for 30: snap / drain / trail'),
    subtitle: tr('Lv2 は即スナップ。Lv3 は 1-(1-u)^1.4 で 0.5 秒。Lv4 はフィルが即スナップ、トレイルが 0.2 秒待って 0.25 秒で追従。', 'Lv2 snaps. Lv3 eases over 0.5 s with 1-(1-u)^1.4. Lv4 snaps the fill; the trail holds 0.2 s then catches up in 0.25 s.'),
    xLabel: tr('ヒットからの時間 →', 'time since hit →'), yLabel: 'bar', xMax: 0.8, yMin: 0.6, yMax: 1.02,
    xTicks: [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8], yTicks: [0.6, 0.7, 0.8, 0.9, 1],
    xFmt: (v) => `${+(v - 0.1).toFixed(1)}s`,
    bands: [{ from: 0.1, to: 0.3, color: C.trail, label: 'trail_hold 0.2s' }, { from: 0.3, to: 0.55, color: C.trail, opacity: 0.22, label: 'trail_time 0.25s' }],
    series: [
      { name: tr('Lv2 素のバー', 'Lv2 plain'), color: C.violet, pts: pick(snap, 'fill'), dash: '3 5', width: 2 },
      { name: tr('Lv3 ドレイン', 'Lv3 drain'), color: C.blue, pts: pick(drain, 'fill') },
      { name: tr('Lv4 トレイル', 'Lv4 trail'), color: C.trail, pts: pick(trail, 'trail'), width: 3 },
      { name: tr('Lv4 フィル', 'Lv4 fill'), color: C.fill, pts: pick(trail, 'fill'), width: 3 },
    ],
    notes: [{ x: 0.35, y: 0.7 + 0.3 * (1 - (1 - Math.pow(0.5, 1.4))), text: tr('0.25 秒でバー 81%', 'bar at 81% after 0.25 s'), color: C.blue }],
  }));
}

// 2. heal trail
{
  const rows = sim(6, { hp: 10, actions: [{ at: 0.1, fn: 'heal', v: 60 }], T: 0.9 });
  write(`chart-heal${suffix}.svg`, chart({
    title: tr('回復 60（HP10 → 70）：回復チャンクとフィル', 'Heal 60 (HP 10 → 70): heal chunk and fill'),
    subtitle: tr('白いチャンク heal_to は即座に 70% へ。フィルは 0.15 秒待ち、smoothstep で 0.5 秒かけて追いつく（計 0.65 秒）。', 'The white heal_to jumps to 70% at once. The fill waits 0.15 s, then grows with smoothstep over 0.5 s (0.65 s total).'),
    xLabel: tr('回復からの時間 →', 'time since heal →'), yLabel: 'bar', xMax: 0.9, xTicks: [0, 0.1, 0.25, 0.5, 0.75, 0.9], yTicks: [0, 0.25, 0.5, 0.75, 1],
    xFmt: (v) => `${+(v - 0.1).toFixed(2)}s`,
    bands: [{ from: 0.1, to: 0.25, color: C.green, label: 'heal_delay' }, { from: 0.25, to: 0.75, color: C.green, opacity: 0.2, label: 'heal_time 0.5s' }],
    series: [
      { name: 'heal_to', color: C.heal, pts: pick(rows, 'healTo'), dash: '6 4' },
      { name: 'fill', color: C.green, pts: pick(rows, 'fill'), width: 3, area: true },
    ],
  }));
}

// 3. shake + flash
{
  const rows = sim(5, { actions: [{ at: 0.05, fn: 'damage', v: 30 }], T: 0.4 });
  const px = 1160;
  write(`chart-shake${suffix}.svg`, chart({
    title: tr('シェイク & フラッシュ（1160px のバー）', 'Shake & flash (on a 1160 px bar)'),
    subtitle: tr('x = 28·d·cos(t·2π·12), y = 28/3·d·sin(t·2π·9), d = (1 - t/0.3)^1.5。白帯 = フラッシュ 0.07 秒。', 'x = 28·d·cos(t·2π·12), y = 28/3·d·sin(t·2π·9), d = (1 - t/0.3)^1.5. White band = 0.07 s flash.'),
    xLabel: tr('ヒットからの時間 →', 'time since hit →'), yLabel: 'px', xMax: 0.4, yMin: -30, yMax: 30,
    xTicks: [0.05, 0.12, 0.2, 0.3, 0.35], yTicks: [-28, -14, 0, 14, 28], yFmt: (v) => `${v}`,
    xFmt: (v) => `${+(v - 0.05).toFixed(2)}s`,
    bands: [{ from: 0.05, to: 0.12, color: '#ffffff', opacity: 0.25, label: 'flash' }],
    series: [
      { name: tr('包絡 ±28·d', 'envelope ±28·d'), color: C.muted, pts: rows.map((r) => [r.t, r.t < 0.05 ? 0 : r.sinceHit < 0.3 ? 28 * Math.pow(1 - r.sinceHit / 0.3, 1.5) : 0]), dash: '3 4', width: 1.5 },
      { name: 'shake x', color: C.drain, pts: rows.map((r) => [r.t, r.shakeX * px]) },
      { name: 'shake y', color: C.blue, pts: rows.map((r) => [r.t, r.shakeY * px]) },
    ],
  }));
}

// 4. low HP pulse
{
  const rows = sim(8, { hp: 10, T: 1.5 });
  const beats = rows.filter((r) => r.beat);
  write(`chart-pulse${suffix}.svg`, chart({
    title: tr('低HP警告の pulse（2.5Hz）', 'Low HP pulse (2.5 Hz)'),
    subtitle: tr('pulse = smoothstep(low_time/0.15) · (0.5 - 0.5·cos(low_time·2π·2.5))。最初のピーク 0.2 秒、以降 0.4 秒（24 フレーム）ごと。', 'pulse = smoothstep(low_time/0.15) · (0.5 - 0.5·cos(low_time·2π·2.5)). First peak at 0.2 s, then every 0.4 s (24 frames).'),
    xLabel: 'low_time →', yLabel: 'pulse', xMax: 1.5, xTicks: [0, 0.2, 0.6, 1.0, 1.4], yTicks: [0, 0.5, 1], yFmt: (v) => v.toFixed(1),
    bands: [{ from: 0, to: 0.15, color: C.pulse, opacity: 0.15, label: 'fade-in' }],
    series: [{ name: 'pulse', color: C.pulse, pts: pick(rows, 'pulse'), area: true, width: 3 }],
    notes: beats.map((b, i) => ({ x: b.t, y: b.pulse, text: i === 0 ? tr('♥ 心音 (beat)', '♥ heartbeat') : '♥', color: C.pulse })),
  }));
}

// 5. sliver mapping
{
  const lin = new HealthBar({ sliver: false });
  const sl = new HealthBar({ sliver: true });
  const hp = Array.from({ length: 101 }, (_, i) => i);
  write(`chart-sliver${suffix}.svg`, chart({
    title: tr('最後のひとかけら：HP → バーの長さ', 'Last sliver: HP → bar length'),
    subtitle: tr('HP 40 未満をバーの 10% に圧縮。100→100%, 70→55%, 40→10%, 10→2.5%。', 'HP below 40 is squeezed into 10% of the bar. 100→100%, 70→55%, 40→10%, 10→2.5%.'),
    xLabel: 'HP →', yLabel: 'bar', xMax: 100, xTicks: [0, 10, 25, 40, 55, 70, 85, 100], yTicks: [0, 0.1, 0.25, 0.55, 1], xFmt: (v) => `${v}`,
    bands: [{ from: 0, to: 40, color: C.pulse, opacity: 0.1, label: 'sliver_hp = 40' }],
    series: [
      { name: tr('線形 hp/max', 'linear hp/max'), color: C.blue, pts: hp.map((h) => [h, lin.barFraction(h)]), dash: '4 4', width: 2 },
      { name: 'sliver', color: C.trail, pts: hp.map((h) => [h, sl.barFraction(h)]), width: 3 },
    ],
    notes: [
      { x: 40, y: 0.1, text: '40 → 10%', color: C.trail, dy: -10 },
      { x: 70, y: 0.55, text: '70 → 55%', color: C.trail, dy: 18, dx: 8 },
      { x: 10, y: 0.025, text: '10 → 2.5%', color: C.trail, dy: -10 },
    ],
  }));
}

// 6. colour ramp (not a chart — a gradient strip with thresholds)
{
  const b = new HealthBar({ colorByHealth: true });
  const w = 860, h = 170, x0 = 40, x1 = w - 40, y = 70, bh = 46;
  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" font-family="ui-monospace, SFMono-Regular, Menlo, monospace">`;
  s += `<rect width="${w}" height="${h}" rx="14" fill="${C.bg}"/>`;
  s += `<text x="${x0}" y="30" fill="${C.text}" font-size="17" font-weight="700">${esc(tr('体力で色変化：緑 → 黄 → 赤', 'Color by health: green → yellow → red'))}</text>`;
  s += `<text x="${x0}" y="52" fill="${C.muted}" font-size="12.5">${esc(tr('ブレンドは 50→44% と 25→19% の 6% 幅だけ。緑→赤を直接混ぜると濁った茶色になる（下段）。', 'Blends only across 50→44% and 25→19%. Mixing green straight into red turns muddy brown (bottom strip).'))}</text>`;
  const N = 200;
  for (let i = 0; i < N; i++) {
    const p = i / N;
    const c = b.healthColor(p);
    s += `<rect x="${(x0 + p * (x1 - x0)).toFixed(2)}" y="${y}" width="${((x1 - x0) / N + 0.6).toFixed(2)}" height="${bh}" fill="rgb(${c.map((v) => Math.round(v)).join(',')})"/>`;
    const g = [84 + (228 - 84) * (1 - p), 196 + (52 - 196) * (1 - p), 84 + (60 - 84) * (1 - p)];
    s += `<rect x="${(x0 + p * (x1 - x0)).toFixed(2)}" y="${y + bh + 6}" width="${((x1 - x0) / N + 0.6).toFixed(2)}" height="14" fill="rgb(${g.map((v) => Math.round(v)).join(',')})"/>`;
  }
  for (const t of [0, 19, 25, 44, 50, 100]) {
    const xx = x0 + (t / 100) * (x1 - x0);
    s += `<line x1="${xx}" x2="${xx}" y1="${y - 6}" y2="${y + bh}" stroke="#fff" stroke-opacity="0.7" stroke-dasharray="2 3"/>`;
    s += `<text x="${xx}" y="${y - 10}" fill="${C.text}" font-size="11.5" text-anchor="middle">${t}%</text>`;
  }
  s += `<text x="${x1}" y="${h - 8}" fill="${C.muted}" font-size="11" text-anchor="end">${esc(tr('下段: NG 例（緑→赤 直接ブレンド）', 'bottom: what NOT to do (direct green→red lerp)'))}</text>`;
  write(`chart-color${suffix}.svg`, s + '</svg>');
}
