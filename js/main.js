// main.js — DOM wiring for the interactive page.

import { App } from './app.js';
import { STRINGS } from './i18n.js';
import { FEATURE_KEYS, featuresForLevel } from './healthbar.js';
import * as audio from './audio.js';
import { W, H } from './scene.js';

const params = new URLSearchParams(location.search);
let lang = params.get('lang') || localStorage.getItem('hb-lang') || (navigator.language.startsWith('ja') ? 'ja' : 'en');
if (!STRINGS[lang]) lang = 'ja';
const S = () => STRINGS[lang];

const $ = (s) => document.querySelector(s);
const stage = $('#stage');
const graph = $('#graph');

function fitCanvas(c, lw, lh) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cssW = c.clientWidth || lw;
  c.width = Math.round(cssW * dpr);
  c.height = Math.round((cssW * lh / lw) * dpr);
  c.getContext('2d').setTransform(c.width / lw, 0, 0, c.height / lh, 0, 0);
}

const app = new App({ stage, graph, onSound: audio.play, strings: S });
window.healthBarLab = app; // handy for poking at it from devtools

let timeScale = 1;
let paused = false;
let customMode = false;

// ---------- build controls ----------
function buildLevels() {
  const box = $('#levels');
  box.innerHTML = '';
  S().levels.forEach((lv, i) => {
    const b = document.createElement('button');
    b.className = 'lv';
    b.dataset.level = i + 1;
    b.innerHTML = `<span class="n">${i + 1}</span><span class="t">${lv.name}</span>`;
    b.onclick = () => setLevel(i + 1);
    box.appendChild(b);
  });
}

function buildFeatures() {
  const box = $('#features');
  box.innerHTML = '';
  for (const k of FEATURE_KEYS) {
    const id = `f-${k}`;
    const label = document.createElement('label');
    label.className = 'feat';
    label.innerHTML = `<input type="checkbox" id="${id}"><span>${S().featureNames[k]}</span>`;
    label.querySelector('input').onchange = () => {
      const f = { textOnly: false };
      for (const kk of FEATURE_KEYS) f[kk] = $(`#f-${kk}`).checked;
      customMode = true;
      app.setLevel(app.level === 1 ? 2 : app.level, f);
      syncUI();
    };
    box.appendChild(label);
  }
}

function setLevel(n) {
  customMode = false;
  app.setLevel(n);
  syncUI();
}

function syncUI() {
  const s = S();
  document.documentElement.lang = lang;
  document.querySelectorAll('[data-i18n]').forEach((el) => { el.innerHTML = s[el.dataset.i18n]; });
  document.querySelectorAll('.lv').forEach((b) => b.classList.toggle('active', !customMode && +b.dataset.level === app.level));
  const lv = s.levels[app.level - 1];
  $('#lv-title').textContent = customMode ? `${s.custom}` : `Lv.${app.level} ${lv.name}`;
  $('#lv-desc').textContent = customMode ? '' : lv.desc;
  $('#lv-code').textContent = customMode ? '' : lv.code;
  $('#lv-code').hidden = customMode;
  for (const k of FEATURE_KEYS) $(`#f-${k}`).checked = !!app.features[k];
  $('#btn-slow').classList.toggle('on', timeScale < 1);
  $('#btn-pause').classList.toggle('on', paused);
  $('#btn-layers').classList.toggle('on', app.layersView);
  $('#btn-sound').classList.toggle('on', audio.enabled);
  $('#lang-ja').classList.toggle('on', lang === 'ja');
  $('#lang-en').classList.toggle('on', lang === 'en');
}

function setLang(l) {
  lang = l;
  localStorage.setItem('hb-lang', l);
  buildLevels();
  buildFeatures();
  syncUI();
}

const act = (fn) => () => { audio.unlock(); fn(); syncUI(); };
$('#btn-attack').onclick = act(() => app.attack());
$('#btn-heal').onclick = act(() => app.heal());
$('#btn-demo').onclick = act(() => app.playDemo());
$('#btn-reset').onclick = act(() => app.reset());
$('#btn-slow').onclick = act(() => { timeScale = timeScale < 1 ? 1 : 0.25; });
$('#btn-pause').onclick = act(() => { paused = !paused; });
$('#btn-step').onclick = act(() => { paused = true; app.step(1 / 60); });
$('#btn-layers').onclick = act(() => { app.layersView = !app.layersView; });
$('#btn-sound').onclick = act(() => audio.setEnabled(!audio.enabled));
$('#lang-ja').onclick = () => setLang('ja');
$('#lang-en').onclick = () => setLang('en');
$('#dmg').onchange = (e) => { app.damageAmount = +e.target.value; };
$('#healamt').onchange = (e) => { app.healAmount = +e.target.value; };
stage.addEventListener('pointerdown', act(() => app.attack()));

window.addEventListener('keydown', (e) => {
  if (e.target.tagName === 'SELECT' || e.metaKey || e.ctrlKey) return;
  audio.unlock();
  const k = e.key.toLowerCase();
  if (k === ' ' || k === 'a') { app.attack(); e.preventDefault(); }
  else if (k === 'h') app.heal();
  else if (k === 'd') app.playDemo();
  else if (k === 'r') app.reset();
  else if (k === 's') timeScale = timeScale < 1 ? 1 : 0.25;
  else if (k === 'p') paused = !paused;
  else if (k === '.') { paused = true; app.step(1 / 60); }
  else if (k === 'l') app.layersView = !app.layersView;
  else if (/^[1-9]$/.test(k)) { setLevel(+k); return; }
  else return;
  syncUI();
});

// ---------- readout ----------
const fmt = (v) => (v > 1e6 ? '∞' : v.toFixed(3));
function updateReadout() {
  const b = app.bar;
  const rows = [
    ['hp', `${b.hp} / ${b.cfg.maxHp}`],
    ['target', fmt(b.target)],
    ['fill', fmt(b.fill)],
    ['trail', fmt(b.trail)],
    ['heal_to', fmt(b.healTo)],
    ['since_hit', fmt(b.sinceHit)],
    ['since_heal', fmt(b.sinceHeal)],
    ['low_time', b.lowTime < 0 ? '-1' : fmt(b.lowTime)],
    ['pulse', fmt(b.pulse)],
    ['shake', `${(b.shakeX * 760).toFixed(1)}, ${(b.shakeY * 760).toFixed(1)} px`],
  ];
  $('#readout').innerHTML = rows.map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join('');
}

// ---------- loop ----------
function resize() { fitCanvas(stage, W, H); fitCanvas(graph, 1280, 300); }
window.addEventListener('resize', resize);

let last = performance.now();
let readoutTimer = 0;
function frame(now) {
  const dt = Math.min((now - last) / 1000, 1 / 20);
  last = now;
  if (!paused) {
    // fixed sub-steps keep the timings identical at any refresh rate
    let rem = dt * timeScale;
    while (rem > 1e-6) {
      const h = Math.min(rem, 1 / 120);
      app.step(h);
      rem -= h;
    }
  }
  app.render();
  readoutTimer += dt;
  if (readoutTimer > 0.05) { updateReadout(); readoutTimer = 0; }
  requestAnimationFrame(frame);
}

const startLevel = +params.get('level');
buildLevels();
buildFeatures();
app.setLevel(startLevel >= 1 && startLevel <= 9 ? startLevel : 9);
syncUI();
resize();
document.fonts?.ready.then(() => resize());
requestAnimationFrame(frame);
if (params.has('demo')) app.playDemo();
