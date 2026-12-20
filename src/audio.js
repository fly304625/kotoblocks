// Tiny synthesised sound effects (Web Audio). No external sound files.
export class Audio {
  constructor() { this.ctx = null; this.muted = false; }
  ensure() {
    if (!this.ctx) { try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.muted ? null : this.ctx;
  }
  tone(freq, dur, type = 'sine', vol = 0.15, slide = 0) {
    const c = this.ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = freq;
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), c.currentTime + dur);
    g.gain.setValueAtTime(vol, c.currentTime);
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
    o.connect(g).connect(c.destination);
    o.start(); o.stop(c.currentTime + dur);
  }
  noise(dur, vol = 0.12, freq = 1200) {
    const c = this.ensure(); if (!c) return;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length);
    const s = c.createBufferSource(); s.buffer = buf;
    const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = freq;
    const g = c.createGain(); g.gain.value = vol;
    s.connect(f).connect(g).connect(c.destination); s.start();
  }
  place() { this.tone(520, 0.08, 'triangle', 0.12, 200); }
  dig() { this.noise(0.08, 0.15, 600); }
  breakBlock() { this.noise(0.18, 0.2, 900); this.tone(300, 0.1, 'triangle', 0.06, -120); }
  hit() { this.tone(180, 0.12, 'square', 0.08, -80); }
  ouch() { this.tone(420, 0.2, 'sawtooth', 0.07, -200); }
  poof() { this.tone(700, 0.25, 'sine', 0.12, 600); this.noise(0.2, 0.08, 3000); }
  star() { [660, 880, 1100].forEach((f, i) => setTimeout(() => this.tone(f, 0.12, 'triangle', 0.1), i * 70)); }
  honk(big) { const f = big ? 220 : 340; this.tone(f, 0.18, 'square', 0.06); setTimeout(() => this.tone(f * 1.26, 0.22, 'square', 0.06), 200); }
  bark() { this.tone(330, 0.09, 'square', 0.08, -150); setTimeout(() => this.tone(300, 0.1, 'square', 0.07, -140), 140); this.noise(0.08, 0.05, 900); }
  crunch() { for (let i = 0; i < 4; i++) setTimeout(() => this.noise(0.05, 0.07, 2500), i * 140); }
  sticker() { [880, 1175, 1568].forEach((f, i) => setTimeout(() => this.tone(f, 0.14, 'sine', 0.09, 200), i * 90)); }
  coin() { this.tone(1320, 0.07, 'square', 0.06); setTimeout(() => this.tone(1760, 0.14, 'square', 0.06), 70); }
  jingle() { [[784, 0], [1047, 140], [1319, 280], [1175, 420], [1047, 560], [880, 700], [1047, 840], [1568, 1000]].forEach(([f, t]) => setTimeout(() => this.tone(f, 0.16, 'triangle', 0.09), t)); }
  bell() { for (let i = 0; i < 6; i++) setTimeout(() => this.tone(i % 2 ? 1250 : 1400, 0.09, 'triangle', 0.08), i * 95); }
  boing() { this.tone(220, 0.25, 'sine', 0.12, 500); }
  chirp() { [1800, 2400, 2000].forEach((f, i) => setTimeout(() => this.tone(f, 0.07, 'sine', 0.07, 500), i * 90)); }
  hiss() { this.noise(0.15, 0.06, 4000); }
  meow(i = 0) {
    const c = this.ensure(); if (!c) return;
    const base = [520, 440, 640][i % 3];
    const o = c.createOscillator(), g = c.createGain(), f = c.createBiquadFilter();
    o.type = 'sawtooth'; f.type = 'bandpass'; f.Q.value = 4;
    const t = c.currentTime;
    o.frequency.setValueAtTime(base * 0.8, t);
    o.frequency.linearRampToValueAtTime(base * 1.25, t + 0.15);
    o.frequency.linearRampToValueAtTime(base * 0.7, t + 0.45);
    f.frequency.setValueAtTime(900, t);
    f.frequency.linearRampToValueAtTime(1800, t + 0.15);
    f.frequency.linearRampToValueAtTime(700, t + 0.45);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(0.18, t + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.5);
    o.connect(f).connect(g).connect(c.destination);
    o.start(t); o.stop(t + 0.5);
  }
  purr() {
    const c = this.ensure(); if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
    o.type = 'sawtooth'; o.frequency.value = 55;
    lfo.frequency.value = 24; lg.gain.value = 0.05;
    lfo.connect(lg).connect(g.gain);
    const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 300;
    const t = c.currentTime;
    g.gain.setValueAtTime(0.06, t);
    g.gain.linearRampToValueAtTime(0.0, t + 1.4);
    o.connect(f).connect(g).connect(c.destination);
    o.start(t); lfo.start(t); o.stop(t + 1.4); lfo.stop(t + 1.4);
  }
}
