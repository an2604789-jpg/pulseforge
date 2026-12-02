// WebAudio procedural forge synthesizer and adaptive industrial sequencer.
const SCALE = [110, 123.47, 130.81, 146.83, 164.81, 174.61, 196, 220];
const BASS = [0, 0, 2, 0, 4, 3, 2, 1];
const ARP = [4, 7, 5, 7, 3, 6, 4, 7];

export class AudioEngine {
  constructor() {
    this.ctx = null; this.master = null; this.muted = false; this.musicOn = false; this.intensity = 0;
    this._tickId = null; this._step = 0; this._cursor = 0; this._cd = Object.create(null); this._nb = null;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return true; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    const ctx = new AC(), master = ctx.createGain(), lim = ctx.createDynamicsCompressor();
    master.gain.value = this.muted ? 0 : 0.48;
    lim.threshold.value = -16; lim.knee.value = 10; lim.ratio.value = 5;
    master.connect(lim); lim.connect(ctx.destination);
    this.ctx = ctx; this.master = master;
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(this.muted ? 0 : 0.48, this.ctx.currentTime, 0.015);
    return this.muted;
  }

  suspend() { if (this.ctx?.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx?.state === 'suspended') this.ctx.resume(); }

  _ok(tag, gap) {
    if (!this.ctx || this.muted) return false;
    const now = this.ctx.currentTime;
    if (now - (this._cd[tag] ?? -1) < gap) return false;
    this._cd[tag] = now;
    return true;
  }

  _noiseBuf() {
    if (!this._nb) {
      const len = Math.floor(this.ctx.sampleRate * 0.8), buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this._nb = buf;
    }
    return this._nb;
  }

  _v(wave, f0, f1, dur, vol, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay, o = this.ctx.createOscillator(), g = this.ctx.createGain();
    o.type = wave; o.frequency.setValueAtTime(Math.max(20, f0), t);
    if (f1 !== null) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(this.master); o.start(t); o.stop(t + dur + 0.02);
  }

  _n(filter, freq, q, dur, vol, delay = 0) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + delay, s = this.ctx.createBufferSource(), f = this.ctx.createBiquadFilter(), g = this.ctx.createGain();
    s.buffer = this._noiseBuf(); s.loop = true; f.type = filter; f.frequency.setValueAtTime(freq, t); f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f); f.connect(g); g.connect(this.master); s.start(t); s.stop(t + dur + 0.02);
  }

  shoot() { if (this._ok('sh', 0.045)) this._v('square', 920 + Math.random() * 140, 240, 0.065, 0.06); }
  enemyShoot() { if (this._ok('es', 0.055)) this._v('sawtooth', 340, 135, 0.11, 0.048); }
  hit() { if (this._ok('ht', 0.025)) this._n('highpass', 2600, 1.2, 0.055, 0.09); }
  dash() { this._n('bandpass', 1800, 2.2, 0.14, 0.13); }
  graze() { if (this._ok('gz', 0.04)) this._v('sine', 1620, 2240, 0.05, 0.045); }
  uiClick() { this._v('sine', 760, null, 0.055, 0.11); }

  explosion(big = false) {
    const d = big ? 0.52 : 0.22;
    this._n('lowpass', big ? 680 : 1200, 1, d, big ? 0.44 : 0.24);
    this._v('sine', big ? 130 : 190, 32, d, big ? 0.46 : 0.28);
  }
  playerHit() { this._v('sawtooth', 220, 58, 0.24, 0.30); this._n('bandpass', 720, 1.5, 0.18, 0.20); }
  bomb() { this._n('lowpass', 520, 1, 0.72, 0.50); this._v('sine', 105, 28, 0.68, 0.54); this._v('triangle', 440, 110, 0.42, 0.18, 0.03); }
  skillArc() { [1320, 1760, 2240].forEach((hz, i) => this._v('sawtooth', hz, hz * 0.45, 0.11, 0.11, i * 0.045)); this._n('highpass', 3200, 2.5, 0.24, 0.18); }
  skillNova() { this._v('sine', 150, 36, 0.55, 0.45); this._v('triangle', 520, 180, 0.32, 0.22); this._n('lowpass', 860, 1, 0.48, 0.34); }
  skillBeam() { this._v('sawtooth', 660, 240, 0.44, 0.22); this._v('square', 330, 165, 0.44, 0.14); this._n('bandpass', 1450, 1.6, 0.42, 0.22); }
  barrelBlast() { this.explosion(true); this._n('bandpass', 1950, 1.4, 0.32, 0.20, 0.06); }
  ventErupt() { if (this._ok('vt', 0.12)) { this._n('bandpass', 1250, 1.2, 0.38, 0.18); this._v('triangle', 140, 85, 0.28, 0.14); } }
  bossSlam() { this._v('sine', 115, 30, 0.46, 0.46); this._v('triangle', 587, 294, 0.24, 0.16); this._n('lowpass', 720, 1, 0.40, 0.30); }
  gateShift() { this._n('bandpass', 920, 1.5, 0.26, 0.24); this._v('sine', 165, 48, 0.28, 0.34, 0.14); this._v('triangle', 640, 420, 0.16, 0.14, 0.24); }
  pickup() { this._v('sine', 680, null, 0.08, 0.15); this._v('sine', 1020, null, 0.11, 0.15, 0.055); }
  powerUp() { [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => this._v('triangle', f, null, 0.12, 0.16, i * 0.052)); }
  waveClear() { [392, 523.25, 659.25, 880].forEach((f, i) => this._v('triangle', f, null, 0.16, 0.18, i * 0.068)); }
  gameOver() { [330, 261.63, 196, 130.81].forEach((f, i) => this._v('triangle', f, null, 0.30, 0.20, i * 0.15)); }
  bossAlarm() { for (let i = 0; i < 3; i++) { this._v('sawtooth', 208, null, 0.17, 0.20, i * 0.23); this._v('sawtooth', 156, null, 0.17, 0.20, i * 0.23 + 0.11); } }

  startMusic() {
    if (!this.ensure() || this.musicOn) return;
    this.musicOn = true; this._step = 0; this._cursor = this.ctx.currentTime + 0.05;
    this._tickId = setInterval(() => this._schedule(), 40);
  }
  stopMusic() { this.musicOn = false; if (this._tickId) clearInterval(this._tickId); this._tickId = null; }

  _schedule() {
    if (!this.musicOn || !this.ctx) return;
    const stepLen = 60 / (114 + Math.round(this.intensity * 26)) / 2;
    while (this._cursor < this.ctx.currentTime + 0.14) {
      const s = this._step, off = this._cursor - this.ctx.currentTime;
      if (!this.muted) {
        const hz = SCALE[BASS[Math.floor(s / 8) % BASS.length]];
        if (s % 2 === 0) { this._v('sawtooth', hz, null, 0.15, 0.11, off); this._v('sine', hz * 0.5, null, 0.17, 0.14, off); }
        else this._n('highpass', 6800, 1, 0.038, 0.042, off);
        if (this.intensity > 0.24 && s % 2 === 0) this._v('triangle', SCALE[ARP[s % ARP.length]] * 2, null, 0.085, 0.048, off);
        if (this.intensity > 0.58 && s % 16 === 8) this._v('triangle', 680, 340, 0.14, 0.055, off);
      }
      this._cursor += stepLen; this._step = (this._step + 1) % 64;
    }
  }
}
