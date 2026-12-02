// PULSEFORGE audio: every sound is synthesized with WebAudio — no audio files.
// A small step sequencer drives the music; tempo and density rise with the wave.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.muted = false;
    this.musicOn = false;
    this.step = 0;
    this.nextStepTime = 0;
    this.timer = null;
    this.intensity = 0; // 0..1, set by the game (wave / danger)
    this.lastShoot = 0;
  }

  ensure() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') this.ctx.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    this.ctx = new AC();
    this.master = this.ctx.createGain();
    this.master.gain.value = 0.5;
    const comp = this.ctx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 6;
    this.master.connect(comp);
    comp.connect(this.ctx.destination);
    return true;
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.5;
    return this.muted;
  }

  tone({ freq = 440, freqEnd = null, type = 'square', dur = 0.1, vol = 0.2, when = 0, attack = 0.002 }) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqEnd), t + dur);
    gain.gain.setValueAtTime(0, t);
    gain.gain.linearRampToValueAtTime(vol, t + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  noiseBuffer() {
    // One shared 1s white-noise buffer; the gain envelope shapes each hit.
    if (!this._noise) {
      const len = this.ctx.sampleRate;
      this._noise = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this._noise.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    }
    return this._noise;
  }

  suspend() { if (this.ctx && this.ctx.state === 'running') this.ctx.suspend(); }
  resume() { if (this.ctx && this.ctx.state === 'suspended') this.ctx.resume(); }

  noise({ dur = 0.2, vol = 0.3, freq = 1200, q = 0.8, when = 0, type = 'lowpass' }) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime + when;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer();
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = type;
    filter.frequency.value = freq;
    filter.Q.value = q;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(vol, t);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  shoot() {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    if (now - this.lastShoot < 0.045) return; // cap the pew rate
    this.lastShoot = now;
    this.tone({ freq: 880 + Math.random() * 120, freqEnd: 220, type: 'square', dur: 0.07, vol: 0.07 });
  }

  enemyShoot() { this.tone({ freq: 320, freqEnd: 140, type: 'sawtooth', dur: 0.12, vol: 0.05 }); }
  hit() { this.noise({ dur: 0.06, vol: 0.10, freq: 2400, type: 'highpass' }); }

  explosion(big = false) {
    this.noise({ dur: big ? 0.55 : 0.22, vol: big ? 0.5 : 0.26, freq: big ? 700 : 1100 });
    this.tone({ freq: big ? 120 : 180, freqEnd: 34, type: 'sine', dur: big ? 0.5 : 0.22, vol: big ? 0.5 : 0.3 });
  }

  playerHit() {
    this.tone({ freq: 200, freqEnd: 60, type: 'sawtooth', dur: 0.25, vol: 0.32 });
    this.noise({ dur: 0.18, vol: 0.22, freq: 900 });
  }

  dash() { this.noise({ dur: 0.16, vol: 0.14, freq: 1600, q: 2, type: 'bandpass' }); }
  bomb() {
    this.noise({ dur: 0.8, vol: 0.55, freq: 500 });
    this.tone({ freq: 90, freqEnd: 28, type: 'sine', dur: 0.7, vol: 0.6 });
  }

  pickup() {
    this.tone({ freq: 660, type: 'sine', dur: 0.09, vol: 0.16 });
    this.tone({ freq: 990, type: 'sine', dur: 0.12, vol: 0.16, when: 0.06 });
  }

  powerUp() {
    [523, 659, 784, 1046].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.12, vol: 0.18, when: i * 0.055 }));
  }

  graze() { this.tone({ freq: 1560, freqEnd: 2100, type: 'sine', dur: 0.05, vol: 0.05 }); }

  waveClear() {
    [392, 523, 659, 784].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.16, vol: 0.2, when: i * 0.07 }));
  }

  bossAlarm() {
    for (let i = 0; i < 3; i++) {
      this.tone({ freq: 196, type: 'sawtooth', dur: 0.18, vol: 0.22, when: i * 0.24 });
      this.tone({ freq: 147, type: 'sawtooth', dur: 0.18, vol: 0.22, when: i * 0.24 + 0.12 });
    }
  }

  gameOver() {
    [330, 262, 196, 131].forEach((f, i) => this.tone({ freq: f, type: 'triangle', dur: 0.3, vol: 0.22, when: i * 0.16 }));
  }

  uiClick() { this.tone({ freq: 740, type: 'sine', dur: 0.06, vol: 0.12 }); }

  // ---- music sequencer -------------------------------------------------
  startMusic() {
    if (!this.ensure() || this.musicOn) return;
    this.musicOn = true;
    this.step = 0;
    this.nextStepTime = this.ctx.currentTime + 0.06;
    this.timer = setInterval(() => this.schedule(), 40);
  }

  stopMusic() {
    this.musicOn = false;
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
  }

  schedule() {
    if (!this.musicOn || !this.ctx) return;
    const bpm = 112 + Math.round(this.intensity * 26);
    const stepDur = 60 / bpm / 2; // eighth notes
    while (this.nextStepTime < this.ctx.currentTime + 0.14) {
      this.playStep(this.step, this.nextStepTime - this.ctx.currentTime);
      this.nextStepTime += stepDur;
      this.step = (this.step + 1) % 64;
    }
  }

  playStep(step, when) {
    if (this.muted) return;
    // A minor drive: bass on quarters, hats on offbeats, arp sparkle on top.
    const bassLine = [110, 110, 130.8, 110, 98, 98, 146.8, 164.8];
    const bar = Math.floor(step / 8) % 8;
    const inBar = step % 8;
    if (inBar % 2 === 0) {
      this.tone({ freq: bassLine[bar], type: 'sawtooth', dur: 0.16, vol: 0.13, when });
      this.tone({ freq: bassLine[bar] / 2, type: 'sine', dur: 0.18, vol: 0.16, when });
    }
    if (inBar % 2 === 1) this.noise({ dur: 0.04, vol: 0.045, freq: 7000, type: 'highpass', when });
    if (this.intensity > 0.25) {
      const arp = [440, 523.3, 659.3, 880, 659.3, 523.3, 587.3, 783.99];
      if (step % 2 === 0) this.tone({ freq: arp[step % 8], type: 'triangle', dur: 0.09, vol: 0.05, when });
    }
    if (this.intensity > 0.6 && step % 16 === 8) {
      this.tone({ freq: 220, freqEnd: 440, type: 'square', dur: 0.2, vol: 0.05, when });
    }
  }
}
