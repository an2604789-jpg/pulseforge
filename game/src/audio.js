// WebAudio procedural forge synthesizer and adaptive industrial sequencer.
// Zero external audio files; every shot, skill, hazard, and beat is synthesized live.

const SCALE_MINOR = [110, 123.47, 130.81, 146.83, 164.81, 174.61, 196, 220];
const BASS_GROOVE = [0, 0, 2, 0, 4, 3, 2, 1];
const ARP_CYCLE = [4, 7, 5, 7, 3, 6, 4, 7];

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicOn = false;
    this.intensity = 0;
    this._tickId = null;
    this._step = 0;
    this._cursor = 0;
    this._cooldowns = Object.create(null);
    this._noiseBuf = null;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const Ctor = window.AudioContext || window.webkitAudioContext;
    if (!Ctor) return false;
    const ctx = new Ctor();
    const master = ctx.createGain();
    master.gain.value = this.muted ? 0 : 0.48;
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -16;
    limiter.knee.value = 10;
    limiter.ratio.value = 5;
    master.connect(limiter);
    limiter.connect(ctx.destination);
    this.ctx = ctx;
    this.master = master;
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master && this.ctx) {
      this.master.gain.setTargetAtTime(this.muted ? 0 : 0.48, this.ctx.currentTime, 0.015);
    }
    return this.muted;
  }

  suspend() {
    if (this.ctx && this.ctx.state === 'running') this.ctx.suspend();
  }

  resume() {
    if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume();
  }

  _canPlay(tag, minGapSec) {
    if (!this.ctx || this.muted) return false;
    const now = this.ctx.currentTime;
    const prev = this._cooldowns[tag] ?? -1;
    if (now - prev < minGapSec) return false;
    this._cooldowns[tag] = now;
    return true;
  }

  _noiseSource() {
    if (!this._noiseBuf) {
      const len = Math.floor(this.ctx.sampleRate * 0.8);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const ch = buf.getChannelData(0);
      for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
      this._noiseBuf = buf;
    }
    return this._noiseBuf;
  }

  _voice({ wave = 'sine', f0 = 440, f1 = null, dur = 0.12, vol = 0.16, delay = 0, attack = 0.004 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(Math.max(20, f0), t0);
    if (f1 !== null) osc.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t0 + dur);
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(vol, t0 + attack);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(env);
    env.connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.02);
  }

  _filteredNoise({ filter = 'lowpass', freq = 1000, q = 1, dur = 0.2, vol = 0.2, delay = 0 }) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime + delay;
    const src = this.ctx.createBufferSource();
    src.buffer = this._noiseSource();
    src.loop = true;
    const bq = this.ctx.createBiquadFilter();
    bq.type = filter;
    bq.frequency.setValueAtTime(freq, t0);
    bq.Q.value = q;
    const env = this.ctx.createGain();
    env.gain.setValueAtTime(vol, t0);
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bq);
    bq.connect(env);
    env.connect(this.master);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
  }

  shoot() {
    if (!this._canPlay('shoot', 0.045)) return;
    const f = 920 + Math.random() * 140;
    this._voice({ wave: 'square', f0: f, f1: 240, dur: 0.065, vol: 0.06 });
  }

  enemyShoot() {
    if (!this._canPlay('eshoot', 0.055)) return;
    this._voice({ wave: 'sawtooth', f0: 340, f1: 135, dur: 0.11, vol: 0.048 });
  }

  hit() {
    if (!this._canPlay('hit', 0.025)) return;
    this._filteredNoise({ filter: 'highpass', freq: 2600, q: 1.2, dur: 0.055, vol: 0.09 });
  }

  explosion(big = false) {
    if (!this.ctx || this.muted) return;
    const dur = big ? 0.52 : 0.22;
    this._filteredNoise({ filter: 'lowpass', freq: big ? 680 : 1200, dur, vol: big ? 0.44 : 0.24 });
    this._voice({ wave: 'sine', f0: big ? 130 : 190, f1: 32, dur, vol: big ? 0.46 : 0.28 });
  }

  playerHit() {
    if (!this.ctx || this.muted) return;
    this._voice({ wave: 'sawtooth', f0: 220, f1: 58, dur: 0.24, vol: 0.30 });
    this._filteredNoise({ filter: 'bandpass', freq: 720, q: 1.5, dur: 0.18, vol: 0.20 });
  }

  dash() {
    if (!this.ctx || this.muted) return;
    this._filteredNoise({ filter: 'bandpass', freq: 1800, q: 2.2, dur: 0.14, vol: 0.13 });
  }

  bomb() {
    if (!this.ctx || this.muted) return;
    this._filteredNoise({ filter: 'lowpass', freq: 520, dur: 0.72, vol: 0.50 });
    this._voice({ wave: 'sine', f0: 105, f1: 28, dur: 0.68, vol: 0.54 });
    this._voice({ wave: 'triangle', f0: 440, f1: 110, dur: 0.42, vol: 0.18, delay: 0.03 });
  }

  skillArc() {
    if (!this.ctx || this.muted) return;
    [1320, 1760, 2240].forEach((hz, idx) => {
      this._voice({ wave: 'sawtooth', f0: hz, f1: hz * 0.45, dur: 0.11, vol: 0.11, delay: idx * 0.045 });
    });
    this._filteredNoise({ filter: 'highpass', freq: 3200, q: 2.5, dur: 0.24, vol: 0.18 });
  }

  skillNova() {
    if (!this.ctx || this.muted) return;
    this._voice({ wave: 'sine', f0: 150, f1: 36, dur: 0.55, vol: 0.45 });
    this._voice({ wave: 'triangle', f0: 520, f1: 180, dur: 0.32, vol: 0.22 });
    this._filteredNoise({ filter: 'lowpass', freq: 860, dur: 0.48, vol: 0.34 });
  }

  skillBeam() {
    if (!this.ctx || this.muted) return;
    this._voice({ wave: 'sawtooth', f0: 660, f1: 240, dur: 0.44, vol: 0.22 });
    this._voice({ wave: 'square', f0: 330, f1: 165, dur: 0.44, vol: 0.14 });
    this._filteredNoise({ filter: 'bandpass', freq: 1450, q: 1.6, dur: 0.42, vol: 0.22 });
  }

  barrelBlast() {
    if (!this.ctx || this.muted) return;
    this.explosion(true);
    this._filteredNoise({ filter: 'bandpass', freq: 1950, q: 1.4, dur: 0.32, vol: 0.20, delay: 0.06 });
  }

  ventErupt() {
    if (!this._canPlay('vent', 0.12)) return;
    this._filteredNoise({ filter: 'bandpass', freq: 1250, q: 1.2, dur: 0.38, vol: 0.18 });
    this._voice({ wave: 'triangle', f0: 140, f1: 85, dur: 0.28, vol: 0.14 });
  }

  bossSlam() {
    if (!this.ctx || this.muted) return;
    this._voice({ wave: 'sine', f0: 115, f1: 30, dur: 0.46, vol: 0.46 });
    this._voice({ wave: 'triangle', f0: 587, f1: 294, dur: 0.24, vol: 0.16 });
    this._filteredNoise({ filter: 'lowpass', freq: 720, dur: 0.40, vol: 0.30 });
  }

  gateShift() {
    if (!this.ctx || this.muted) return;
    this._filteredNoise({ filter: 'bandpass', freq: 920, q: 1.5, dur: 0.26, vol: 0.24 });
    this._voice({ wave: 'sine', f0: 165, f1: 48, dur: 0.28, vol: 0.34, delay: 0.14 });
    this._voice({ wave: 'triangle', f0: 640, f1: 420, dur: 0.16, vol: 0.14, delay: 0.24 });
  }

  pickup() {
    if (!this.ctx || this.muted) return;
    this._voice({ wave: 'sine', f0: 680, dur: 0.08, vol: 0.15 });
    this._voice({ wave: 'sine', f0: 1020, dur: 0.11, vol: 0.15, delay: 0.055 });
  }

  powerUp() {
    if (!this.ctx || this.muted) return;
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      this._voice({ wave: 'triangle', f0: f, dur: 0.12, vol: 0.16, delay: idx * 0.052 });
    });
  }

  graze() {
    if (!this._canPlay('graze', 0.04)) return;
    this._voice({ wave: 'sine', f0: 1620, f1: 2240, dur: 0.05, vol: 0.045 });
  }

  waveClear() {
    if (!this.ctx || this.muted) return;
    [392, 523.25, 659.25, 880].forEach((f, idx) => {
      this._voice({ wave: 'triangle', f0: f, dur: 0.16, vol: 0.18, delay: idx * 0.068 });
    });
  }

  bossAlarm() {
    if (!this.ctx || this.muted) return;
    for (let i = 0; i < 3; i++) {
      this._voice({ wave: 'sawtooth', f0: 208, dur: 0.17, vol: 0.20, delay: i * 0.23 });
      this._voice({ wave: 'sawtooth', f0: 156, dur: 0.17, vol: 0.20, delay: i * 0.23 + 0.11 });
    }
  }

  gameOver() {
    if (!this.ctx || this.muted) return;
    [330, 261.63, 196, 130.81].forEach((f, idx) => {
      this._voice({ wave: 'triangle', f0: f, dur: 0.30, vol: 0.20, delay: idx * 0.15 });
    });
  }

  uiClick() {
    if (!this.ctx || this.muted) return;
    this._voice({ wave: 'sine', f0: 760, dur: 0.055, vol: 0.11 });
  }

  startMusic() {
    if (!this.ensure() || this.musicOn) return;
    this.musicOn = true;
    this._step = 0;
    this._cursor = this.ctx.currentTime + 0.05;
    this._tickId = setInterval(() => this._scheduleLoop(), 40);
  }

  stopMusic() {
    this.musicOn = false;
    if (this._tickId) clearInterval(this._tickId);
    this._tickId = null;
  }

  _scheduleLoop() {
    if (!this.musicOn || !this.ctx) return;
    const bpm = 114 + Math.round(this.intensity * 26);
    const stepLen = 60 / bpm / 2;
    while (this._cursor < this.ctx.currentTime + 0.14) {
      this._emitBeat(this._step, this._cursor - this.ctx.currentTime);
      this._cursor += stepLen;
      this._step = (this._step + 1) % 64;
    }
  }

  _emitBeat(step, offset) {
    if (this.muted) return;
    const bar = Math.floor(step / 8) % BASS_GROOVE.length;
    const beat = step % 8;
    const rootHz = SCALE_MINOR[BASS_GROOVE[bar]];
    if (beat % 2 === 0) {
      this._voice({ wave: 'sawtooth', f0: rootHz, dur: 0.15, vol: 0.11, delay: offset });
      this._voice({ wave: 'sine', f0: rootHz * 0.5, dur: 0.17, vol: 0.14, delay: offset });
    } else {
      this._filteredNoise({ filter: 'highpass', freq: 6800, q: 1, dur: 0.038, vol: 0.042, delay: offset });
    }
    if (this.intensity > 0.24 && step % 2 === 0) {
      const leadHz = SCALE_MINOR[ARP_CYCLE[step % ARP_CYCLE.length]] * 2;
      this._voice({ wave: 'triangle', f0: leadHz, dur: 0.085, vol: 0.048, delay: offset });
    }
    if (this.intensity > 0.58 && step % 16 === 8) {
      this._voice({ wave: 'triangle', f0: 680, f1: 340, dur: 0.14, vol: 0.055, delay: offset });
    }
  }
}
