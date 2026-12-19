// Synthesized WebAudio for Ember Run: engine hum tied to throttle, wind tied
// to speed, ring chimes, star sparkles, storm rumble and crash/landing
// stingers. No audio files, everything is oscillators + filtered noise.

export class EmberAudio {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  ensure() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    const ctx = this.ctx = new AC();
    this.master = ctx.createGain();
    this.master.gain.value = this.muted ? 0 : 0.8;
    this.master.connect(ctx.destination);

    // Engine: two detuned saws through a lowpass, pitch follows throttle.
    this.engineOsc = ctx.createOscillator(); this.engineOsc.type = 'sawtooth';
    this.engineOsc2 = ctx.createOscillator(); this.engineOsc2.type = 'square';
    this.engineFilter = ctx.createBiquadFilter();
    this.engineFilter.type = 'lowpass'; this.engineFilter.frequency.value = 420;
    this.engineGain = ctx.createGain(); this.engineGain.gain.value = 0.0;
    this.engineOsc.connect(this.engineFilter);
    this.engineOsc2.connect(this.engineFilter);
    this.engineFilter.connect(this.engineGain).connect(this.master);
    this.engineOsc.start(); this.engineOsc2.start();

    // Wind: looping noise buffer through a bandpass, gain follows speed.
    const len = ctx.sampleRate * 2;
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    this.noiseBuffer = buffer;
    const wind = ctx.createBufferSource();
    wind.buffer = buffer; wind.loop = true;
    this.windFilter = ctx.createBiquadFilter();
    this.windFilter.type = 'bandpass'; this.windFilter.frequency.value = 700;
    this.windGain = ctx.createGain(); this.windGain.gain.value = 0.0;
    wind.connect(this.windFilter).connect(this.windGain).connect(this.master);
    wind.start();
  }

  update(f, flying) {
    if (!this.ctx) return;
    const t = this.ctx.currentTime;
    const on = flying && f.state === 'flying';
    const rpm = 52 + f.throttle * 95 + (f.boost ? 26 : 0);
    this.engineOsc.frequency.setTargetAtTime(rpm, t, 0.08);
    this.engineOsc2.frequency.setTargetAtTime(rpm * 1.5 + 3, t, 0.08);
    this.engineFilter.frequency.setTargetAtTime(320 + f.throttle * 900, t, 0.1);
    this.engineGain.gain.setTargetAtTime(on ? 0.045 + f.throttle * 0.05 : 0, t, 0.12);
    this.windFilter.frequency.setTargetAtTime(420 + f.speed * 7, t, 0.15);
    this.windGain.gain.setTargetAtTime(
      on ? Math.min(0.16, f.speed / 900 + (f.inStorm ? 0.09 : 0)) : 0, t, 0.15);
  }

  tone(freq, dur, type = 'sine', gain = 0.16, delay = 0, slideTo = null) {
    if (!this.ctx) return;
    const ctx = this.ctx, t0 = ctx.currentTime + delay;
    const osc = ctx.createOscillator(); osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, t0);
    g.gain.linearRampToValueAtTime(gain, t0 + 0.02);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0); osc.stop(t0 + dur + 0.05);
  }

  noiseBurst(dur, gain, freq) {
    if (!this.ctx) return;
    const ctx = this.ctx;
    const src = ctx.createBufferSource(); src.buffer = this.noiseBuffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = freq;
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + dur);
    src.connect(filter).connect(g).connect(this.master);
    src.start(); src.stop(ctx.currentTime + dur + 0.05);
  }

  ring(combo = 1) {
    const base = 660 * Math.pow(1.059, Math.min(combo, 8));
    this.tone(base, 0.35, 'sine', 0.18);
    this.tone(base * 1.5, 0.45, 'sine', 0.14, 0.07);
    this.tone(base * 2, 0.55, 'triangle', 0.10, 0.14);
  }

  star() { this.tone(1320, 0.3, 'triangle', 0.14); this.tone(1760, 0.4, 'sine', 0.1, 0.08); }
  thunder() { this.noiseBurst(0.9, 0.20, 220); }
  crash() { this.noiseBurst(1.1, 0.42, 500); this.tone(90, 0.9, 'sawtooth', 0.16, 0, 38); }
  landed(grade) {
    const notes = grade === 'S' ? [523, 659, 784, 1046] : [523, 659, 784];
    notes.forEach((n, i) => this.tone(n, 0.55, 'triangle', 0.16, i * 0.13));
  }
  click() { this.tone(880, 0.09, 'triangle', 0.08); }

  toggleMute() {
    this.muted = !this.muted;
    if (this.master) this.master.gain.value = this.muted ? 0 : 0.8;
    return this.muted;
  }
}
