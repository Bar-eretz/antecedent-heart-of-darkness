import type { AudioSettings } from '../types';

export class CoreAudioEngine {
  protected ctx: AudioContext | null = null;
  protected masterGain: GainNode | null = null;
  protected compressor: DynamicsCompressorNode | null = null;
  protected ambienceBus: GainNode | null = null;
  protected foleyBus: GainNode | null = null;
  protected droneBus: GainNode | null = null;
  protected reverbNode: ConvolverNode | null = null;
  protected noiseBuffer: AudioBuffer | null = null;
  protected settings: AudioSettings;
  private unlocked = false;

  constructor(initialSettings: AudioSettings) {
    this.settings = { ...initialSettings };
  }

  isUnlocked(): boolean {
    return this.unlocked;
  }

  async unlock(): Promise<void> {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -16;
      this.compressor.ratio.value = 4;

      this.masterGain = this.ctx.createGain();
      this.ambienceBus = this.ctx.createGain();
      this.foleyBus = this.ctx.createGain();
      this.droneBus = this.ctx.createGain();

      this.ambienceBus.connect(this.compressor);
      this.foleyBus.connect(this.compressor);
      this.droneBus.connect(this.compressor);
      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.noiseBuffer = this.createPinkNoiseBuffer(4.0);
      this.reverbNode = this.createSimpleReverb(2.1);
      this.applySettings();
      this.onGraphReady();
    }

    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    this.unlocked = true;
  }

  protected onGraphReady(): void {
    // Subclasses wire continuous synth beds here
  }

  updateSettings(next: AudioSettings): void {
    this.settings = { ...next };
    this.applySettings();
  }

  protected applySettings(): void {
    if (!this.ctx || !this.masterGain || !this.foleyBus || !this.droneBus || !this.ambienceBus) return;
    const now = this.ctx.currentTime;
    const targetMaster = this.settings.muted ? 0 : this.settings.masterVolume;
    this.masterGain.gain.setTargetAtTime(targetMaster, now, 0.08);
    const quietMul = this.settings.quietReadingMode ? 0.14 : 1.0;
    this.ambienceBus.gain.setTargetAtTime(0.85, now, 0.15);
    this.foleyBus.gain.setTargetAtTime(0.95 * quietMul, now, 0.15);
    this.droneBus.gain.setTargetAtTime(0.6 * quietMul, now, 0.15);
  }

  protected createPinkNoiseBuffer(seconds: number): AudioBuffer {
    const ctx = this.ctx!;
    const length = Math.floor(ctx.sampleRate * seconds);
    const buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0;
    for (let i = 0; i < length; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      b3 = 0.86650 * b3 + white * 0.3104856;
      b4 = 0.55000 * b4 + white * 0.5329522;
      b5 = -0.7616 * b5 - white * 0.0168980;
      data[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + white * 0.5362) * 0.08;
      b6 = white * 0.115926;
    }
    return buffer;
  }

  protected createSimpleReverb(durationSec: number): ConvolverNode {
    const ctx = this.ctx!;
    const len = Math.floor(ctx.sampleRate * durationSec);
    const impulse = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const data = impulse.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        const decay = Math.pow(1 - i / len, 2.6);
        data[i] = (Math.random() * 2 - 1) * decay;
      }
    }
    const convolver = ctx.createConvolver();
    convolver.buffer = impulse;
    return convolver;
  }

  playPaperTurn(): void {
    if (!this.ctx || !this.foleyBus || !this.noiseBuffer || this.settings.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1900, now);
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.foleyBus);
    src.start(now, Math.random() * 2.0, 0.11);
  }
}
