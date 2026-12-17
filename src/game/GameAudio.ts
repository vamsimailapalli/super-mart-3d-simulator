/**
 * Web Audio procedural spatial & UI sound synthesizer for SUPER MART.
 * Supports independent Music, Environment/Crowd Ambience, and Sound Effects volume controls.
 */
class GameAudioEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private envGain: GainNode | null = null;
  private trolleyOsc: OscillatorNode | null = null;
  private trolleyGain: GainNode | null = null;
  private rainGain: GainNode | null = null;
  private rainFilter: BiquadFilterNode | null = null;
  private ambientStarted = false;
  private enabled = true;
  private sfxVolume = 0.75;
  private musicVolume = 0.35;
  private envVolume = 0.55;
  private lastFootstepTime = 0;

  private ensureContext(): AudioContext | null {
    if (!this.enabled) return null;
    if (typeof window === 'undefined') return null;

    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
      this.sfxGain = this.ctx.createGain();
      this.musicGain = this.ctx.createGain();
      this.envGain = this.ctx.createGain();

      this.sfxGain.gain.value = this.sfxVolume;
      this.musicGain.gain.value = this.musicVolume;
      this.envGain.gain.value = this.envVolume;

      this.sfxGain.connect(this.ctx.destination);
      this.musicGain.connect(this.ctx.destination);
      this.envGain.connect(this.ctx.destination);
    }

    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public unlock() {
    const ctx = this.ensureContext();
    if (ctx && !this.ambientStarted) {
      this.startStoreAmbience();
    }
  }

  public setSettings(
    enabled: boolean,
    sfxVolume: number,
    musicVolume: number,
    envVolume = this.envVolume
  ) {
    this.enabled = enabled;
    this.sfxVolume = sfxVolume;
    this.musicVolume = musicVolume;
    this.envVolume = envVolume;
    if (this.sfxGain) this.sfxGain.gain.value = enabled ? sfxVolume : 0;
    if (this.musicGain) this.musicGain.gain.value = enabled ? musicVolume : 0;
    if (this.envGain) this.envGain.gain.value = enabled ? envVolume : 0;
    if (!enabled && this.trolleyGain) {
      this.trolleyGain.gain.value = 0;
    }
  }

  private startStoreAmbience() {
    const ctx = this.ensureContext();
    if (!ctx || !this.musicGain || !this.envGain || this.ambientStarted) return;
    this.ambientStarted = true;

    // 1. Supermarket HVAC + Soft Crowd Murmur on Environment bus
    const bufferSize = ctx.sampleRate * 4;
    const noiseBuffer = ctx.createBuffer(1, bufferSize, ctx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let lastOut = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      output[i] = (lastOut + 0.024 * white) / 1.024;
      lastOut = output[i];
      // Gentle crowd chatter amplitude modulation
      const murmur = 0.72 + 0.28 * Math.sin(i / (ctx.sampleRate * 0.45));
      output[i] *= murmur;
    }

    const noise = ctx.createBufferSource();
    noise.buffer = noiseBuffer;
    noise.loop = true;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 0.7;

    const airGain = ctx.createGain();
    airGain.gain.value = 0.085;

    noise.connect(filter);
    filter.connect(airGain);
    airGain.connect(this.envGain);
    noise.start();

    // Distant ambient cashier beep every ~8-12 seconds on Environment bus
    setInterval(() => {
      if (!this.enabled || !this.ctx || !this.envGain || this.ctx.state !== 'running') return;
      const t = this.ctx.currentTime;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(2150, t);
      g.gain.setValueAtTime(0.014, t);
      g.gain.exponentialRampToValueAtTime(0.0005, t + 0.06);
      o.connect(g);
      g.connect(this.envGain);
      o.start(t);
      o.stop(t + 0.065);
    }, 9500);

    // 2. Soft pleasant supermarket background chord pad on Music bus
    const freqs = [220, 277.18, 329.63, 415.3];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = f;
      gain.gain.value = 0.012 / (idx + 1);
      osc.connect(gain);
      gain.connect(this.musicGain!);
      osc.start();
    });

    // 3. Trolley rolling wheel loop on SFX bus
    const wheelOsc = ctx.createOscillator();
    wheelOsc.type = 'triangle';
    wheelOsc.frequency.value = 55;
    const wheelFilter = ctx.createBiquadFilter();
    wheelFilter.type = 'bandpass';
    wheelFilter.frequency.value = 145;
    wheelFilter.Q.value = 1.6;

    const wheelGain = ctx.createGain();
    wheelGain.gain.value = 0;
    wheelOsc.connect(wheelFilter);
    wheelFilter.connect(wheelGain);
    wheelGain.connect(this.sfxGain!);
    wheelOsc.start();
    this.trolleyOsc = wheelOsc;
    this.trolleyGain = wheelGain;

    // 4. Exterior rainfall ambience node on Environment bus
    const rainBuf = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const rainData = rainBuf.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    for (let i = 0; i < rainData.length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.96 * b0 + white * 0.04;
      b1 = 0.72 * b1 + white * 0.28;
      rainData[i] = b1 * 0.65 + (white - b0) * 0.25;
    }
    const rainSrc = ctx.createBufferSource();
    rainSrc.buffer = rainBuf;
    rainSrc.loop = true;

    const rainFilter = ctx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 1800;

    const rainGain = ctx.createGain();
    rainGain.gain.value = 0;

    rainSrc.connect(rainFilter);
    rainFilter.connect(rainGain);
    rainGain.connect(this.envGain);
    rainSrc.start();
    this.rainFilter = rainFilter;
    this.rainGain = rainGain;
  }

  public updateTrolleyRoll(speed: number, isGrabbed: boolean) {
    if (!this.ctx || !this.trolleyGain || !this.trolleyOsc) return;
    if (!this.enabled || !isGrabbed || speed < 0.12) {
      this.trolleyGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.06);
      return;
    }
    const clamped = Math.min(speed / 5, 1);
    this.trolleyOsc.frequency.setTargetAtTime(42 + clamped * 48, this.ctx.currentTime, 0.05);
    this.trolleyGain.gain.setTargetAtTime(0.055 * clamped, this.ctx.currentTime, 0.05);
  }

  public updateFootstep(speed: number, running: boolean) {
    if (!this.enabled || speed < 0.4) return;
    const now = performance.now();
    const interval = running ? 310 : speed > 2.4 ? 410 : 510;
    if (now - this.lastFootstepTime < interval) return;
    this.lastFootstepTime = now;
    this.playFootstep(running);
  }

  public playFootstep(running = false) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(running ? 115 : 95, t);
    osc.frequency.exponentialRampToValueAtTime(38, t + 0.075);

    gain.gain.setValueAtTime(running ? 0.09 : 0.055, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);

    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playDoorSlide() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.38);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.42);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.45);
  }

  public playTrolleyGrab(grabbing: boolean) {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(grabbing ? 240 : 340, t);
    osc.frequency.exponentialRampToValueAtTime(grabbing ? 460 : 180, t + 0.12);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playPickup() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(780, t + 0.09);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.11);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.12);

    setTimeout(() => this.playBasketDrop(), 290);
  }

  public playBasketDrop() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(180, t);
    osc.frequency.exponentialRampToValueAtTime(75, t + 0.09);
    gain.gain.setValueAtTime(0.12, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.11);
  }

  public playBarcodeBeep() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(2420, t);
    gain.gain.setValueAtTime(0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.085);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  public playCheckoutSuccess() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const t = ctx.currentTime + idx * 0.09;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(gain);
      gain.connect(this.sfxGain!);
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }

  public playUIClick() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(440, t + 0.035);
    gain.gain.setValueAtTime(0.07, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.04);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.045);
  }

  public playCarDoorSound() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.12);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playCarEngineStart() {
    const ctx = this.ensureContext();
    if (!ctx || !this.sfxGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(55, t);
    osc.frequency.linearRampToValueAtTime(92, t + 0.25);
    osc.frequency.exponentialRampToValueAtTime(64, t + 0.75);

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.1, t + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.85);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(t);
    osc.stop(t + 0.88);
  }

  public updateRainAmbience(intensity: number, isOutdoors: boolean) {
    if (!this.ctx || !this.rainGain || !this.rainFilter) return;
    const t = this.ctx.currentTime;
    if (!this.enabled || intensity <= 0.01) {
      this.rainGain.gain.setTargetAtTime(0, t, 0.25);
      return;
    }
    const volScale = isOutdoors ? 0.24 : 0.065;
    this.rainGain.gain.setTargetAtTime(intensity * volScale, t, 0.25);
    this.rainFilter.frequency.setTargetAtTime(isOutdoors ? 3400 : 750, t, 0.3);
  }

  public playThunder() {
    const ctx = this.ensureContext();
    if (!ctx || !this.envGain) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(68, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 1.6);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 140;

    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.28, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 1.85);

    osc.connect(lp);
    lp.connect(gain);
    gain.connect(this.envGain);
    osc.start(t);
    osc.stop(t + 1.9);
  }
}

export const gameAudio = new GameAudioEngine();
