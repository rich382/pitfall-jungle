// Procedural Web Audio engine. No external audio files.

export class AudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.muted = false;
    this.musicOn = true;
    this.musicTimer = null;
    this.musicStep = 0;
    this.nextNoteTime = 0;
    try { this.muted = localStorage.getItem("pitfall-jungle-muted") === "1"; } catch (e) {}
  }

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.8;
      this.master.connect(this.ctx.destination);
      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.9;
      this.sfxGain.connect(this.master);
      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.22;
      this.musicGain.connect(this.master);
    }
    if (this.ctx.state === "suspended") this.ctx.resume();
  }

  setMuted(m) {
    this.muted = m;
    if (this.master) this.master.gain.setTargetAtTime(m ? 0 : 0.8, this.ctx.currentTime, 0.02);
    try { localStorage.setItem("pitfall-jungle-muted", m ? "1" : "0"); } catch (e) {}
  }

  toggleMute() { this.setMuted(!this.muted); return this.muted; }

  tone(freq, dur, type = "sine", vol = 0.3, slideTo = null, delay = 0, dest = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g);
    g.connect(dest || this.sfxGain);
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  noise(dur, vol = 0.3, filterFreq = 1200, type = "lowpass", delay = 0, slideTo = null) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + delay;
    const len = Math.max(1, Math.floor(this.ctx.sampleRate * dur));
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = type;
    f.frequency.setValueAtTime(filterFreq, t);
    if (slideTo) f.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(this.sfxGain);
    src.start(t);
    src.stop(t + dur + 0.02);
  }

  jump() { this.tone(320, 0.18, "square", 0.12, 720); }
  land() { this.noise(0.08, 0.18, 500); }
  step() { this.noise(0.035, 0.08, 1800, "bandpass"); }
  vineGrab() { this.noise(0.25, 0.2, 600, "bandpass", 0, 2400); this.yodel(); }
  yodel() {
    // Tarzan-style yodel: alternating chest/falsetto leaps
    const seq = [[330, 0], [660, 0.13], [392, 0.28], [784, 0.42], [440, 0.58], [880, 0.72]];
    for (const [f, d] of seq) this.tone(f, 0.16, "triangle", 0.16, f * 1.03, d);
  }
  vineRelease() { this.noise(0.3, 0.16, 2000, "bandpass", 0, 400); }
  treasure(value) {
    const base = value >= 5000 ? 660 : 523;
    [0, 4, 7, 12, 16].forEach((semi, i) => this.tone(base * Math.pow(2, semi / 12), 0.22, "triangle", 0.22, null, i * 0.07));
    this.tone(base * 2, 0.5, "sine", 0.12, null, 0.36);
  }
  crocSnap() { this.noise(0.06, 0.35, 2500, "highpass"); this.tone(140, 0.09, "square", 0.15, 60); }
  splash() { this.noise(0.45, 0.35, 3000, "lowpass", 0, 300); this.tone(500, 0.3, "sine", 0.08, 180); }
  sink() { this.tone(220, 0.5, "sawtooth", 0.08, 60); this.noise(0.5, 0.2, 400, "lowpass"); }
  hurt() { this.tone(420, 0.35, "sawtooth", 0.18, 90); this.noise(0.2, 0.2, 900); }
  climb() { this.tone(180, 0.05, "triangle", 0.08, 150); }
  fallHole() { this.tone(600, 0.4, "sine", 0.14, 120); }
  start() { [523, 659, 784, 1046].forEach((f, i) => this.tone(f, 0.25, "triangle", 0.2, null, i * 0.1)); }
  gameOver() { [392, 370, 330, 262].forEach((f, i) => this.tone(f, 0.4, "triangle", 0.2, null, i * 0.28)); }
  victory() {
    const mel = [[523, 0], [659, 0.15], [784, 0.3], [1046, 0.45], [784, 0.7], [1046, 0.85], [1318, 1.05]];
    for (const [f, d] of mel) { this.tone(f, 0.35, "triangle", 0.22, null, d); this.tone(f / 2, 0.35, "sine", 0.12, null, d); }
  }

  // Light jungle percussion + marimba groove, scheduled ahead.
  startMusic() {
    if (!this.ctx || this.musicTimer) return;
    this.nextNoteTime = this.ctx.currentTime + 0.1;
    this.musicStep = 0;
    this.musicTimer = setInterval(() => this.scheduleMusic(), 60);
  }

  stopMusic() {
    if (this.musicTimer) clearInterval(this.musicTimer);
    this.musicTimer = null;
  }

  marimba(freq, t, vol) {
    const o = this.ctx.createOscillator();
    const o2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = "sine"; o.frequency.value = freq;
    o2.type = "sine"; o2.frequency.value = freq * 4;
    const g2 = this.ctx.createGain(); g2.gain.value = 0.15;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.35);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(this.musicGain);
    o.start(t); o2.start(t); o.stop(t + 0.4); o2.stop(t + 0.4);
  }

  drum(t, kind) {
    const g = this.ctx.createGain();
    g.connect(this.musicGain);
    if (kind === "low") {
      const o = this.ctx.createOscillator();
      o.type = "sine";
      o.frequency.setValueAtTime(150, t);
      o.frequency.exponentialRampToValueAtTime(55, t + 0.18);
      g.gain.setValueAtTime(0.9, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.connect(g); o.start(t); o.stop(t + 0.3);
    } else {
      const len = Math.floor(this.ctx.sampleRate * 0.06);
      const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const d = buf.getChannelData(0);
      for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
      const s = this.ctx.createBufferSource(); s.buffer = buf;
      const f = this.ctx.createBiquadFilter(); f.type = "bandpass"; f.frequency.value = kind === "shaker" ? 6000 : 1800;
      g.gain.setValueAtTime(kind === "shaker" ? 0.25 : 0.5, t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.06);
      s.connect(f); f.connect(g); s.start(t); s.stop(t + 0.08);
    }
  }

  scheduleMusic() {
    if (!this.ctx) return;
    const tempo = 104;
    const spb = 60 / tempo / 2; // eighth notes
    const scale = [220, 261.63, 293.66, 329.63, 392, 440, 523.25, 587.33];
    const melody = [0, -1, 2, 4, -1, 3, 2, -1, 5, -1, 4, 2, 3, -1, 1, -1, 0, 2, -1, 4, 5, -1, 7, 5, 4, -1, 3, 2, 1, -1, 2, -1];
    while (this.nextNoteTime < this.ctx.currentTime + 0.2) {
      const s = this.musicStep % 32;
      const t = this.nextNoteTime;
      if (this.musicOn) {
        if (s % 8 === 0 || s % 8 === 3) this.drum(t, "low");
        if (s % 4 === 2) this.drum(t, "conga");
        if (s % 2 === 1) this.drum(t, "shaker");
        const m = melody[s];
        if (m >= 0) this.marimba(scale[m], t, 0.5);
        if (s % 8 === 0) this.marimba(scale[s % 16 === 0 ? 0 : 3] / 2, t, 0.6);
      }
      this.nextNoteTime += spb;
      this.musicStep++;
    }
  }
}
