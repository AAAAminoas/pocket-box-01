// Synthesized tactile audio for rubber-dome Q-bounce buttons,
// crisp mechanical joystick detents, and cartridge slot mechanics.

class SoundEngine {
  constructor() {
    this.ctx = null;
    this.out = null;
    this.enabled = true;
  }

  ensureContext() {
    if (!this.enabled) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();

      // Master gain + soft limiter so desktop audio is loud, punchy, and distortion-free
      const master = this.ctx.createGain();
      const isDesktop = window.innerWidth > 768;
      master.gain.value = isDesktop ? 2.2 : 1.4;

      const comp = this.ctx.createDynamicsCompressor();
      comp.threshold.value = -6;
      comp.knee.value = 12;
      comp.ratio.value = 6;
      comp.attack.value = 0.003;
      comp.release.value = 0.12;

      master.connect(comp);
      comp.connect(this.ctx.destination);
      this.out = master;
    }
    if (this.ctx.state === "suspended") {
      this.ctx.resume();
    }
    return this.ctx;
  }

  toggle() {
    this.enabled = !this.enabled;
    return this.enabled;
  }

  // Soft, elastic, slightly hollow silicone/ABS "thock-pop" for left 4 circular buttons
  playRubberButtonPress(pitchOffset = 0) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Warm body thump
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(215 + pitchOffset * 18, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.065);

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.22, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.075);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.08);

    // Subtle dome pop harmonic
    const pop = ctx.createOscillator();
    const popGain = ctx.createGain();
    pop.type = "sine";
    pop.frequency.setValueAtTime(460 + pitchOffset * 25, now);
    pop.frequency.exponentialRampToValueAtTime(260, now + 0.03);
    popGain.gain.setValueAtTime(0.09, now);
    popGain.gain.exponentialRampToValueAtTime(0.001, now + 0.035);
    pop.connect(popGain);
    popGain.connect(this.out);
    pop.start(now);
    pop.stop(now + 0.04);
  }

  playRubberButtonRelease() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = "sine";
    osc.frequency.setValueAtTime(160, now);
    osc.frequency.exponentialRampToValueAtTime(280, now + 0.04);
    gain.gain.setValueAtTime(0.06, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.045);

    osc.connect(gain);
    gain.connect(this.out);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  // Ultra-crisp, tactile microswitch click for right mechanical joystick detents
  playMechanicalDetent(isCenterReturn = false) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // 1. Short filtered noise burst (microswitch leaf snap)
    const bufferSize = Math.floor(ctx.sampleRate * 0.016);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const env = Math.pow(1 - i / bufferSize, 3.2);
      data[i] = (Math.random() * 2 - 1) * env;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const bp = ctx.createBiquadFilter();
    bp.type = "bandpass";
    bp.frequency.setValueAtTime(isCenterReturn ? 2600 : 3800, now);
    bp.Q.setValueAtTime(3.2, now);

    const nGain = ctx.createGain();
    nGain.gain.setValueAtTime(isCenterReturn ? 0.22 : 0.34, now);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.016);

    noise.connect(bp);
    bp.connect(nGain);
    nGain.connect(this.out);
    noise.start(now);

    // 2. High crisp metallic ping (switch actuator click)
    const clickOsc = ctx.createOscillator();
    const clickGain = ctx.createGain();
    clickOsc.type = "square";
    clickOsc.frequency.setValueAtTime(isCenterReturn ? 1350 : 2100, now);
    clickOsc.frequency.exponentialRampToValueAtTime(620, now + 0.012);

    clickGain.gain.setValueAtTime(isCenterReturn ? 0.06 : 0.09, now);
    clickGain.gain.exponentialRampToValueAtTime(0.001, now + 0.014);

    clickOsc.connect(clickGain);
    clickGain.connect(this.out);
    clickOsc.start(now);
    clickOsc.stop(now + 0.016);
  }

  // Plastic cartridge sliding out/in of cabinet
  playCartridgeSlide(pullOut = true) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const dur = 0.14;
    const bufferSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i++) {
      const t = i / bufferSize;
      const env = Math.sin(t * Math.PI);
      data[i] = (Math.random() * 2 - 1) * env * 0.45;
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.setValueAtTime(pullOut ? 900 : 1400, now);
    filter.frequency.linearRampToValueAtTime(pullOut ? 1500 : 800, now + dur);
    filter.Q.setValueAtTime(1.8, now);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.14, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.out);
    src.start(now);
  }

  // Firm cartridge latch + retro boot chime
  playCartridgeInsert() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    // Mechanical latch clunk
    const thud = ctx.createOscillator();
    const thudGain = ctx.createGain();
    thud.type = "triangle";
    thud.frequency.setValueAtTime(150, now);
    thud.frequency.exponentialRampToValueAtTime(55, now + 0.09);
    thudGain.gain.setValueAtTime(0.32, now);
    thudGain.gain.exponentialRampToValueAtTime(0.001, now + 0.1);
    thud.connect(thudGain);
    thudGain.connect(this.out);
    thud.start(now);
    thud.stop(now + 0.11);

    // Classic handheld two-note crystal chime ("ba-ding!")
    const notes = [
      { freq: 523.25, t: 0.18, dur: 0.11 }, // C5
      { freq: 1046.5, t: 0.28, dur: 0.34 }, // C6
    ];
    for (const n of notes) {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = "square";
      osc.frequency.setValueAtTime(n.freq, now + n.t);
      g.gain.setValueAtTime(0.001, now + n.t);
      g.gain.linearRampToValueAtTime(0.065, now + n.t + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, now + n.t + n.dur);
      osc.connect(g);
      g.connect(this.out);
      osc.start(now + n.t);
      osc.stop(now + n.t + n.dur + 0.02);
    }
  }

  playCartridgeEject() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime;

    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(120, now);
    osc.frequency.exponentialRampToValueAtTime(340, now + 0.08);
    g.gain.setValueAtTime(0.18, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  }
}

export const sound = new SoundEngine();
