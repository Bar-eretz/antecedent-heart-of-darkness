import { CoreAudioEngine } from '@antecedent/core';

export type AudioRegion = 'thames' | 'coast' | 'outer' | 'pool' | 'central';

export class HodSoundscape extends CoreAudioEngine {
  private waterGain: GainNode | null = null;
  private waterFilter: BiquadFilterNode | null = null;
  private droneGain: GainNode | null = null;
  private droneOsc1: OscillatorNode | null = null;
  private droneOsc2: OscillatorNode | null = null;
  private drumTimer: number | null = null;
  private paddleTimer: number | null = null;
  private region: AudioRegion = 'thames';
  private darkness = 0.08;
  private throttle = 0.45;
  private active = true;

  protected onGraphReady(): void {
    if (!this.ctx || !this.ambienceBus || !this.droneBus || !this.noiseBuffer) return;

    // Continuous water / breeze noise bed
    const noiseSrc = this.ctx.createBufferSource();
    noiseSrc.buffer = this.noiseBuffer;
    noiseSrc.loop = true;

    this.waterFilter = this.ctx.createBiquadFilter();
    this.waterFilter.type = 'bandpass';
    this.waterFilter.frequency.value = 260;
    this.waterFilter.Q.value = 0.85;

    this.waterGain = this.ctx.createGain();
    this.waterGain.gain.value = 0.35;

    noiseSrc.connect(this.waterFilter);
    this.waterFilter.connect(this.waterGain);
    this.waterGain.connect(this.ambienceBus);
    noiseSrc.start();

    // Subtle open-fifth harmonic dread drone (rises with uDarkness)
    this.droneOsc1 = this.ctx.createOscillator();
    this.droneOsc1.type = 'triangle';
    this.droneOsc1.frequency.value = 65.41; // C2
    this.droneOsc2 = this.ctx.createOscillator();
    this.droneOsc2.type = 'sine';
    this.droneOsc2.frequency.value = 98.0; // G2

    const droneLp = this.ctx.createBiquadFilter();
    droneLp.type = 'lowpass';
    droneLp.frequency.value = 210;

    this.droneGain = this.ctx.createGain();
    this.droneGain.gain.value = 0.015;

    this.droneOsc1.connect(droneLp);
    this.droneOsc2.connect(droneLp);
    droneLp.connect(this.droneGain);
    this.droneGain.connect(this.droneBus);
    this.droneOsc1.start();
    this.droneOsc2.start();

    this.startSchedulers();
    this.applyRegionProfile();
  }

  setSceneProfile(region: AudioRegion, darkness: number, throttle = 0.45): void {
    this.region = region;
    this.darkness = darkness;
    this.throttle = throttle;
    this.applyRegionProfile();
  }

  private applyRegionProfile(): void {
    if (!this.ctx || !this.waterFilter || !this.waterGain || !this.droneGain) return;
    const now = this.ctx.currentTime;

    const filterMap: Record<AudioRegion, number> = {
      thames: 250,
      coast: 170,
      outer: 420,
      pool: 210,
      central: 190,
    };
    const waterVolMap: Record<AudioRegion, number> = {
      thames: 0.34,
      coast: 0.48,
      outer: 0.24,
      pool: 0.44,
      central: 0.28,
    };

    this.waterFilter.frequency.setTargetAtTime(filterMap[this.region], now, 0.8);
    this.waterGain.gain.setTargetAtTime(waterVolMap[this.region], now, 0.8);
    this.droneGain.gain.setTargetAtTime(0.012 + this.darkness * 0.085, now, 1.0);
  }

  private startSchedulers(): void {
    if (this.paddleTimer !== null) window.clearInterval(this.paddleTimer);
    if (this.drumTimer !== null) window.clearInterval(this.drumTimer);

    this.paddleTimer = window.setInterval(() => {
      if (!this.active || !this.ctx || this.settings.muted) return;
      if (this.region === 'coast' || this.region === 'pool') {
        this.triggerPaddleBeat();
      }
    }, 620);

    this.drumTimer = window.setInterval(() => {
      if (!this.active || !this.ctx || this.settings.muted) return;
      if ((this.region === 'pool' || this.region === 'central') && Math.random() < 0.55) {
        this.triggerDistantDrum();
      }
    }, 950);
  }

  private triggerPaddleBeat(): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(240 + this.throttle * 180, now);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.06 * (0.6 + this.throttle * 0.5), now + 0.06);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.foleyBus);
    src.start(now, Math.random() * 2, 0.36);
  }

  private triggerDistantDrum(): void {
    if (!this.ctx || !this.foleyBus || !this.reverbNode) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(112, now);
    osc.frequency.exponentialRampToValueAtTime(62, now + 0.22);

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 340;

    const g = this.ctx.createGain();
    const vol = 0.045 * (0.4 + this.darkness);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(vol, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.32);

    osc.connect(lp);
    lp.connect(g);
    g.connect(this.reverbNode);
    this.reverbNode.connect(this.foleyBus);
    osc.start(now);
    osc.stop(now + 0.35);
  }

  playSteamWhistle(): void {
    if (!this.ctx || !this.foleyBus || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const freqs = [293.66, 349.23]; // Detuned minor third
    const out = this.ctx.createGain();
    out.gain.setValueAtTime(0.001, now);
    out.gain.linearRampToValueAtTime(0.16, now + 0.08);
    out.gain.setValueAtTime(0.14, now + 1.15);
    out.gain.exponentialRampToValueAtTime(0.001, now + 1.85);

    freqs.forEach((f) => {
      const osc = this.ctx!.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, now);
      osc.frequency.linearRampToValueAtTime(f * 0.94, now + 1.8);
      const lp = this.ctx!.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 980;
      osc.connect(lp);
      lp.connect(out);
      osc.start(now);
      osc.stop(now + 1.9);
    });

    out.connect(this.foleyBus);
    if (this.reverbNode) {
      out.connect(this.reverbNode);
    }
  }

  playLeadLineSplash(): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(950, now);
    bp.frequency.exponentialRampToValueAtTime(280, now + 0.25);
    bp.Q.value = 2.5;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.18, now + 0.02);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.35);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.foleyBus);
    src.start(now, 0.2, 0.4);
  }

  playShoalScrape(): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 180;
    bp.Q.value = 1.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.22, now + 0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.45);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.foleyBus);
    src.start(now, 0.5, 0.5);
  }

  playCapstanClank(): void {
    if (!this.ctx || !this.foleyBus || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, now);
    osc.frequency.exponentialRampToValueAtTime(92, now + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.14, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.16);
    osc.connect(g);
    g.connect(this.foleyBus);
    osc.start(now);
    osc.stop(now + 0.18);
  }

  dispose(): void {
    this.active = false;
    if (this.paddleTimer !== null) window.clearInterval(this.paddleTimer);
    if (this.drumTimer !== null) window.clearInterval(this.drumTimer);
    this.ctx?.close().catch(() => {});
  }
}
