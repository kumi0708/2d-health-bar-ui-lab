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
//   caption=text       stamp a caption on each frame (use | to give one caption per frame)
//   overlay=cover      draw the note cover title on top
//   nobadge=1          hide the level badge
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
app.hideBadge = p.get('nobadge') === '1' || p.get('overlay') === 'cover';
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

const crops = { stage: [0, 0, 1280, 720], hud: [0, 0, 1280, 180], graph: [0, 0, 1280, 300], cover: [0, 25, 1280, 670] };
const captions = (p.get('caption') || '').split('|');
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
  const cap = captions[Math.min(frames.length, captions.length - 1)];
  if (cap) {
    // フレームごとのキャプション（左下）
    octx.save();
    octx.scale(scale, scale);
    // 全体画面は縮小して並べるので文字を大きめにする
    const fs = target === 'stage' ? 50 : 30;
    octx.font = `${fs}px ${FONT}`;
    const w = octx.measureText(cap).width + 28;
    const bh = fs + 16;
    const y = ch - bh - 14;
    octx.fillStyle = 'rgba(10,6,18,0.85)';
    rr(octx, 16, y, w, bh, 10);
    octx.fill();
    octx.strokeStyle = 'rgba(217,162,74,0.9)';
    octx.lineWidth = 2;
    octx.stroke();
    octx.fillStyle = '#ffe7a8';
    octx.fillText(cap, 30, y + fs + 2);
    octx.restore();
  }
  if (p.get('overlay') === 'cover') drawCover(octx, out.width, out.height);
  frames.push(out.toDataURL('image/png'));
}
document.getElementById('out').textContent = JSON.stringify(frames);
document.title = 'done';

// note の扉絵用タイトル
function drawCover(ctx, w, h) {
  ctx.save();
  const k = w / 1280;
  ctx.scale(k, k);
  // アーチの暗がりに文字を置く。読みやすいように楕円状に暗くする
  const g = ctx.createRadialGradient(640, 330, 40, 640, 330, 520);
  g.addColorStop(0, 'rgba(8,3,12,0.78)');
  g.addColorStop(0.5, 'rgba(8,3,12,0.4)');
  g.addColorStop(1, 'rgba(8,3,12,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1280, 670);
  ctx.textAlign = 'center';
  // タグ
  ctx.font = `24px ${FONT}`;
  const tag = '2D GAME UI  ×  Canvas 2D  ×  JavaScript';
  const tw = ctx.measureText(tag).width + 40;
  ctx.fillStyle = 'rgba(217,162,74,0.18)';
  rr(ctx, 640 - tw / 2, 226, tw, 40, 20);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,215,140,0.8)';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe7a8';
  ctx.fillText(tag, 640, 254);
  // タイトル
  ctx.font = `86px ${FONT}`;
  ctx.lineJoin = 'round';
  ctx.shadowColor = 'rgba(255,40,70,0.85)';
  ctx.shadowBlur = 30;
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#1a0610';
  ctx.strokeText('HPバーを9段階で育てる', 640, 362);
  ctx.shadowBlur = 0;
  const tg = ctx.createLinearGradient(0, 294, 0, 364);
  tg.addColorStop(0, '#ffffff');
  tg.addColorStop(1, '#ffd2d6');
  ctx.fillStyle = tg;
  ctx.fillText('HPバーを9段階で育てる', 640, 362);
  // サブタイトル
  ctx.font = `34px ${FONT}`;
  ctx.lineWidth = 8;
  ctx.strokeStyle = '#1a0610';
  const sub = 'ダメージトレイル・回復トレイル・低HP警告';
  ctx.strokeText(sub, 640, 428);
  ctx.fillStyle = '#ffd98a';
  ctx.fillText(sub, 640, 428);
  ctx.restore();
}
