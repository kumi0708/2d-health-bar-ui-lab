// Deterministic capture: steps the simulation at a fixed 60fps and dumps PNG data URLs into #out.
//
// Query params:
//   level=9            feature level
//   lang=ja|en
//   hp=100             starting HP
//   script=attack@0.2,heal@3    actions at sim times (attack = slime attack, hit = instant damage)
//   at=0.5,0.6         capture times (seconds)   OR   from=0&to=4&fps=15
//   target=stage|graph|hud
//   scale=0.5
//   layers=1           exploded layer view
//   label=1            stamp "Lv.N name" on hud crops
import { App } from '../js/app.js';
import { STRINGS } from '../js/i18n.js';
import { seed, FONT, rr } from '../js/util.js';

const p = new URLSearchParams(location.search);
const lang = p.get('lang') || 'ja';
const level = +(p.get('level') || 9);
const scale = +(p.get('scale') || 1);
const target = p.get('target') || 'stage';
const S = () => STRINGS[lang];

await document.fonts.load(`20px "DotGothic16"`).catch(() => {});

seed(1234);
const stage = document.createElement('canvas');
stage.width = 1280; stage.height = 720;
const graph = document.createElement('canvas');
graph.width = 1280; graph.height = 300;
const app = new App({ stage, graph, strings: S });
app.setLevel(level);
if (p.has('dmg')) app.damageAmount = +p.get('dmg');
if (p.has('healamt')) app.healAmount = +p.get('healamt');
app.reset(+(p.get('hp') || 100));
app.events = [];
app.layersView = p.get('layers') === '1';
// warm up ambient animation without touching the bar
app.time = +(p.get('t0') || 2);

const t0 = app.time;
for (const item of (p.get('script') || '').split(',').filter(Boolean)) {
  const [name, at] = item.split('@');
  const [fn, arg] = name.split(':');
  app.queue.push({ at: t0 + +at, fn: () => (arg ? app[fn](+arg) : app[fn]()) });
}

let times;
if (p.has('at')) times = p.get('at').split(',').map(Number);
else {
  const from = +(p.get('from') || 0), to = +(p.get('to') || 3), fps = +(p.get('fps') || 15);
  times = [];
  for (let t = from; t <= to + 1e-9; t += 1 / fps) times.push(t);
}

const crops = { stage: [0, 0, 1280, 720], hud: [0, 0, 1280, 180], graph: [0, 0, 1280, 300] };
const [cx, cy, cw, ch] = crops[target];
const out = document.createElement('canvas');
out.width = Math.round(cw * scale);
out.height = Math.round(ch * scale);
const octx = out.getContext('2d');

const frames = [];
const DT = 1 / 60;
let simT = 0;
for (const t of times) {
  while (simT < t - 1e-9) { app.step(DT); simT += DT; }
  app.render();
  octx.clearRect(0, 0, out.width, out.height);
  octx.drawImage(target === 'graph' ? graph : stage, cx, cy, cw, ch, 0, 0, out.width, out.height);
  if (p.get('label') === '1') {
    octx.save();
    octx.scale(scale, scale);
    const txt = `Lv.${level} ${S().levels[level - 1].name}`;
    octx.font = `26px ${FONT}`;
    const w = octx.measureText(txt).width + 24;
    octx.fillStyle = 'rgba(10,6,18,0.85)';
    rr(octx, 1270 - w, 132, w, 40, 8);
    octx.fill();
    octx.fillStyle = '#ffe7a8';
    octx.fillText(txt, 1282 - w, 161);
    octx.restore();
  }
  frames.push(out.toDataURL('image/png'));
}
document.getElementById('out').textContent = JSON.stringify(frames);
document.title = 'done';
