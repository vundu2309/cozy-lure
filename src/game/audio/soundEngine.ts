/**
 * Cozy Web Audio API procedural sound engine.
 * Separate buses: master -> ambient & sfx, with dB-based gain scaling.
 */
class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private sfxGain: GainNode | null = null;
  private ambientGain: GainNode | null = null;
  private ambientTimer: number | null = null;
  private muted = false;

  private dbToGain(db: number): number {
    return Math.pow(10, db / 20);
  }

  public unlock(): void {
    if (typeof window === 'undefined') return;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.sfxGain = this.ctx.createGain();
      this.ambientGain = this.ctx.createGain();

      this.masterGain.gain.value = this.muted ? 0 : this.dbToGain(-3);
      this.sfxGain.gain.value = this.dbToGain(-2);
      this.ambientGain.gain.value = this.dbToGain(-18);

      this.sfxGain.connect(this.masterGain);
      this.ambientGain.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);
      this.startCozyAmbientLoop();
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  public setMuted(mute: boolean): void {
    this.muted = mute;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(mute ? 0 : this.dbToGain(-3), this.ctx.currentTime, 0.04);
    }
  }

  public isMuted(): boolean {
    return this.muted;
  }

  private startCozyAmbientLoop(): void {
    if (this.ambientTimer !== null || typeof window === 'undefined') return;
    this.ambientTimer = window.setInterval(() => {
      if (this.muted || !this.ctx || !this.ambientGain || this.ctx.state !== 'running') return;
      // Gentle soft wind / cricket harmonic blip
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = 'sine';
      const now = this.ctx.currentTime;
      const baseFreq = 260 + Math.random() * 140;
      osc.frequency.setValueAtTime(baseFreq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.03, now + 0.35);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.1);
      osc.connect(gain);
      gain.connect(this.ambientGain);
      osc.start(now);
      osc.stop(now + 1.15);
    }, 2400);
  }

  public playTap(): void {
    this.playTone(520, 680, 0.055, 'triangle', 0.14);
  }

  public playCast(): void {
    this.playTone(340, 170, 0.16, 'sine', 0.18);
  }

  public playSplash(depthNorm = 0.5): void {
    if (!this.ctx || !this.sfxGain || this.muted) return;
    const bufferSize = Math.floor(this.ctx.sampleRate * 0.18);
    const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufferSize; i += 1) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (bufferSize * 0.35));
    }
    const noise = this.ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 850 - depthNorm * 320; // further splash sounds softer/lower

    const gain = this.ctx.createGain();
    gain.gain.value = 0.24 * (1 - depthNorm * 0.35);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.sfxGain);
    noise.start();
  }

  public playLurePull(): void {
    this.playTone(280, 360, 0.06, 'sine', 0.08);
  }

  public playBite(): void {
    this.playTone(440, 880, 0.14, 'square', 0.14);
  }

  public playCatch(): void {
    this.playTone(523, 659, 0.1, 'triangle', 0.18);
    setTimeout(() => this.playTone(659, 784, 0.14, 'triangle', 0.18), 90);
  }

  public playCoin(): void {
    this.playTone(880, 1180, 0.09, 'sine', 0.16);
  }

  private playTone(
    startFreq: number,
    endFreq: number,
    durationSec: number,
    type: OscillatorType,
    volume: number,
  ): void {
    if (!this.ctx || !this.sfxGain || this.muted || this.ctx.state !== 'running') return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(startFreq, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + durationSec);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);
    osc.connect(gain);
    gain.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + durationSec + 0.01);
  }
}

export const soundEngine = new SoundEngine();
