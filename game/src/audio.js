// Cinder Clash — every sound is synthesised live with WebAudio: no audio
// files, no network. Short percussive bursts for hits, filtered sweeps for
// specials, and a quiet two-bar bass loop under the fight.

export class SoundEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.muted = false;
    this._musicTimer = null;
    this._bar = 0;
  }

  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = 0.5;
      this.master.connect(this.ctx.destination);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.16;
      this.musicGain.connect(this.master);
    } catch (err) { this.ctx = null; }
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.value = m ? 0 : 0.5;
  }

  _now() { return this.ctx ? this.ctx.currentTime : 0; }

  // A short burst of filtered noise — the body of punches, kicks and blocks.
  _noise(t, dur, freq, q, gain, type = 'bandpass') {
    const ctx = this.ctx;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i += 1) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const filter = ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter); filter.connect(g); g.connect(this.master);
    src.start(t); src.stop(t + dur);
  }

  // A pitched blip with a falling (or rising) frequency — whooshes and UI.
  _tone(t, dur, from, to, gain, type = 'sine') {
    const ctx = this.ctx;
    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(from, t);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g); g.connect(this.master);
    osc.start(t); osc.stop(t + dur);
  }

  _play(fn) {
    if (!this.ctx || this.muted) return;
    if (this.ctx.state === 'suspended') this.ctx.resume();
    fn(this._now());
  }

  punch() { this._play((t) => { this._noise(t, 0.09, 900, 1.2, 0.5); this._tone(t, 0.07, 180, 70, 0.35, 'triangle'); }); }
  kick() { this._play((t) => { this._noise(t, 0.12, 500, 1.0, 0.6); this._tone(t, 0.1, 140, 55, 0.45, 'triangle'); }); }
  block() { this._play((t) => { this._noise(t, 0.06, 2600, 4, 0.3, 'highpass'); this._tone(t, 0.05, 700, 500, 0.18, 'square'); }); }
  whiff() { this._play((t) => { this._noise(t, 0.1, 1400, 0.8, 0.16); }); }
  jump() { this._play((t) => { this._tone(t, 0.12, 260, 520, 0.14, 'sine'); }); }
  dash() { this._play((t) => { this._noise(t, 0.14, 2000, 0.7, 0.2, 'highpass'); }); }
  special() { this._play((t) => { this._tone(t, 0.35, 300, 1400, 0.3, 'sawtooth'); this._noise(t, 0.3, 3200, 0.6, 0.25, 'highpass'); }); }
  ko() {
    this._play((t) => {
      this._noise(t, 0.5, 220, 0.8, 0.8, 'lowpass');
      this._tone(t, 0.5, 120, 30, 0.7, 'sine');
      this._tone(t + 0.08, 0.3, 90, 40, 0.4, 'triangle');
    });
  }
  roundStart() { this._play((t) => { this._tone(t, 0.12, 440, 440, 0.3, 'square'); this._tone(t + 0.14, 0.22, 660, 660, 0.3, 'square'); }); }
  select() { this._play((t) => { this._tone(t, 0.07, 520, 780, 0.22, 'square'); }); }
  confirm() { this._play((t) => { this._tone(t, 0.08, 523, 523, 0.25, 'square'); this._tone(t + 0.09, 0.14, 784, 784, 0.25, 'square'); }); }
  counter() { this._play((t) => { this._tone(t, 0.16, 880, 1760, 0.3, 'square'); }); }

  // A low-key two-bar loop: root notes with a soft pulse. Kept quiet so the
  // fight sounds sit on top of it.
  startMusic() {
    if (!this.ctx || this._musicTimer) return;
    const roots = [55, 55, 65.41, 49]; // A1 A1 C2 G1, one bar each half-step
    const stepDur = 0.42;
    let step = 0;
    this._musicTimer = window.setInterval(() => {
      if (!this.ctx || this.muted) return;
      const t = this._now();
      const root = roots[Math.floor(step / 2) % roots.length];
      const osc = this.ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = root * (step % 2 === 0 ? 1 : 1.5);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.03);
      g.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 0.9);
      osc.connect(g); g.connect(this.musicGain);
      osc.start(t); osc.stop(t + stepDur);
      step += 1;
    }, stepDur * 1000);
  }

  stopMusic() {
    if (this._musicTimer) { window.clearInterval(this._musicTimer); this._musicTimer = null; }
  }
}
