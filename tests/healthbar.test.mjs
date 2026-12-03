// Run: node --test tests/
// Reproduces the article's 60fps checklist against js/healthbar.js.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HealthBar, featuresForLevel, COLORS } from '../js/healthbar.js';

const DT = 1 / 60;
const near = (a, b, eps = 1e-3) => assert.ok(Math.abs(a - b) <= eps, `${a} ≉ ${b}`);
const run = (bar, frames) => { for (let i = 0; i < frames; i++) bar.advance(DT); };
const bar = (level, extra = {}) => {
  const f = featuresForLevel(level);
  delete f.textOnly;
  return new HealthBar({ ...f, ...extra });
};

test('all tricks off: 30 damage snaps to 70% on the first frame', () => {
  const b = bar(2);
  b.damage(30); run(b, 1);
  near(b.fill, 0.7); near(b.trail, 0.7);
  assert.equal(b.flashing, false); assert.equal(b.shakeX, 0);
});

test('drain only: ~81% at frame 15, 70% at frame 30', () => {
  const b = bar(3);
  b.damage(30);
  run(b, 15); near(b.fill, 0.7 + 0.3 * Math.pow(0.5, 1.4), 1e-6); assert.ok(b.fill < 0.82 && b.fill > 0.8);
  run(b, 15); near(b.fill, 0.7);
});

test('trail: fill snaps, trail holds 0.2s then reaches fill by 0.45s', () => {
  const b = bar(4);
  b.damage(30);
  run(b, 1); near(b.fill, 0.7); near(b.trail, 1);
  run(b, 10); near(b.trail, 1); // 11 frames ≈ 0.183s
  run(b, 16); near(b.trail, 0.7); // 27 frames = 0.45s
});

test('flash covers the first 4 frames, shake the first 0.3s', () => {
  const b = bar(5);
  b.damage(30);
  for (let i = 1; i <= 5; i++) { b.advance(DT); assert.equal(b.flashing, i <= 4, `frame ${i}`); }
  run(b, 12); assert.notEqual(b.shakeX + b.shakeY, 0); // frame 17 ≈ 0.283s
  run(b, 2); assert.equal(b.shakeX, 0);
});

test('heal 60 from 10 HP: chunk at 70% at once, fill at 70% at 0.65s', () => {
  const b = bar(6);
  b.reset(10);
  b.heal(60); run(b, 1);
  near(b.healTo, 0.7); near(b.fill, 0.1);
  run(b, 38); near(b.fill, 0.7); // 39 frames = 0.65s
});

test('a hit during a heal cuts the white chunk back', () => {
  const b = bar(6);
  b.reset(10); b.heal(60); run(b, 5);
  b.damage(30); run(b, 1);
  near(b.healTo, Math.max(0.4, b.fill));
});

test('colors: green at 70%, yellow at 40%, red at 10%', () => {
  const b = bar(7);
  assert.deepEqual(b.healthColor(0.7), COLORS.green);
  assert.deepEqual(b.healthColor(0.4), COLORS.yellow);
  assert.deepEqual(b.healthColor(0.1), COLORS.red);
});

test('warning: off at 70%/40%, at 10% peaks every 24 frames', () => {
  for (const hp of [70, 40]) { const b = bar(8); b.reset(hp); run(b, 30); assert.equal(b.pulse, 0); }
  const b = bar(8); b.reset(10);
  const beats = [];
  for (let i = 1; i <= 100; i++) { b.advance(DT); if (b.beat) beats.push(i); }
  assert.ok(beats.length >= 3);
  for (let i = 1; i < beats.length; i++) assert.equal(beats[i] - beats[i - 1], 24);
});

test('warning stops on death', () => {
  const b = bar(8); b.reset(10); run(b, 10);
  b.damage(99); run(b, 1);
  assert.equal(b.pulse, 0); assert.equal(b.lowTime, -1);
});

test('sliver: 100→100%, 70→55%, 40→10%, 10→2.5%; warning on after two hits', () => {
  const b = bar(9);
  near(b.barFraction(100), 1); near(b.barFraction(70), 0.55);
  near(b.barFraction(40), 0.1); near(b.barFraction(10), 0.025);
  b.damage(30); run(b, 60); b.damage(30); run(b, 60);
  near(b.fill, 0.1); assert.ok(b.lowTime >= 0);
});
