// audio.js — tiny WebAudio synth (no audio files): hit, heal chime, heartbeat, whoosh.

let ac = null;
let master = null;
export let enabled = true;

export function setEnabled(v) { enabled = v; }

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ac = new AC();
    master = ac.createGain();
    master.gain.value = 0.5;
    master.connect(ac.destination);
  }
  if (ac.state === 'suspended') ac.resume();
}

function tone(freq, t0, dur, { type = 'sine', vol = 0.5, slideTo = null, attack = 0.005 } = {}) {
  const o = ac.createOscillator();
  const g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.exponentialRampToValueAtTime(vol, t0 + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g).connect(master);
  o.start(t0);
  o.stop(t0 + dur + 0.02);
}

function noise(t0, dur, { vol = 0.4, freq = 1200, q = 0.8 } = {}) {
  const len = Math.ceil(ac.sampleRate * dur);
  const buf = ac.createBuffer(1, len, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ac.createBufferSource();
  src.buffer = buf;
  const f = ac.createBiquadFilter();
  f.type = 'bandpass';
  f.frequency.value = freq;
  f.Q.value = q;
  const g = ac.createGain();
  g.gain.value = vol;
  src.connect(f).connect(g).connect(master);
  src.start(t0);
}

export function play(name) {
  if (!enabled || !ac) return;
  const t = ac.currentTime;
  switch (name) {
    case 'hit':
      tone(160, t, 0.22, { type: 'square', vol: 0.25, slideTo: 50 });
      noise(t, 0.18, { vol: 0.6, freq: 900 });
      tone(70, t, 0.3, { vol: 0.6, slideTo: 35 });
      break;
    case 'heal':
      [523, 659, 784, 1047].forEach((f, i) => tone(f, t + i * 0.07, 0.35, { type: 'triangle', vol: 0.18 }));
      break;
    case 'heartbeat':
      tone(62, t, 0.16, { vol: 0.9, slideTo: 40, attack: 0.01 });
      tone(52, t + 0.14, 0.14, { vol: 0.6, slideTo: 36, attack: 0.01 });
      break;
    case 'whoosh':
      noise(t, 0.25, { vol: 0.25, freq: 500, q: 0.5 });
      break;
    default:
  }
}
