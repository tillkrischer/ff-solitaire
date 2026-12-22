/** Small synthesised sound set: paper, wood and a kalimba-like pluck. */
const SCALE = [0, 2, 4, 7, 9];
const BASE_NOTE = 392;

export class Sound {
  enabled: boolean;
  private context: AudioContext | null = null;
  private out: AudioNode | null = null;
  private noise: AudioBuffer | null = null;

  constructor(enabled: boolean) {
    this.enabled = enabled;
  }

  /** Browsers only allow audio after a user gesture; call this from one. */
  unlock(): void {
    if (!this.enabled) return;
    if (!this.context) {
      try {
        this.context = new AudioContext({ latencyHint: "interactive" });
      } catch {
        this.enabled = false;
        return;
      }
      const context = this.context;
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -14;
      limiter.connect(context.destination);
      const master = context.createGain();
      master.gain.value = 0.6;
      master.connect(limiter);
      this.out = master;
      this.noise = context.createBuffer(1, context.sampleRate * 0.25, context.sampleRate);
      const samples = this.noise.getChannelData(0);
      for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    }
    if (this.context.state === "suspended") void this.context.resume();
  }

  lift(): void {
    this.paper(2600, 0.05, 0.1);
  }

  place(): void {
    this.paper(1300, 0.06, 0.26);
    this.thud(150, 0.24);
  }

  /** Cards pouring one after another; pitch creeps up. */
  follow(index: number): void {
    this.paper(1500 + index * 130, 0.045, 0.2);
    this.thud(165 + index * 9, 0.13);
  }

  refuse(): void {
    this.paper(700, 0.08, 0.12);
    this.thud(105, 0.12);
  }

  deal(): void {
    this.paper(1900 + Math.random() * 900, 0.035, 0.085);
  }

  sweep(): void {
    this.paper(900, 0.22, 0.16);
  }

  /** Foundation note, climbing a pentatonic scale with each card in the chain. */
  chime(chain: number, delay = 0): void {
    const step = Math.min(chain, 14);
    const semitones = SCALE[step % SCALE.length] + 12 * Math.floor(step / SCALE.length);
    this.pluck(BASE_NOTE * 2 ** (semitones / 12), 0.17, delay);
  }

  win(): void {
    [0, 2, 3, 5, 7, 8, 10].forEach((step, i) => this.chime(step, i * 0.085));
    [0, 3, 5, 7].forEach((step) => this.chime(step, 0.72));
  }

  private paper(frequency: number, length: number, volume: number): void {
    const { context, out, noise } = this;
    if (!this.enabled || !context || !out || !noise) return;
    const now = context.currentTime;
    const source = context.createBufferSource();
    source.buffer = noise;
    const filter = context.createBiquadFilter();
    filter.type = "bandpass";
    filter.Q.value = 0.9;
    filter.frequency.value = frequency * (0.92 + Math.random() * 0.16);
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(volume, now + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
    source.connect(filter).connect(gain).connect(out);
    source.start(now, Math.random() * 0.02, length + 0.02);
  }

  private thud(frequency: number, volume: number): void {
    const { context, out } = this;
    if (!this.enabled || !context || !out) return;
    const now = context.currentTime;
    const oscillator = context.createOscillator();
    oscillator.frequency.setValueAtTime(frequency * (0.95 + Math.random() * 0.1), now);
    oscillator.frequency.exponentialRampToValueAtTime(frequency * 0.5, now + 0.09);
    const gain = context.createGain();
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.1);
    oscillator.connect(gain).connect(out);
    oscillator.start(now);
    oscillator.stop(now + 0.11);
  }

  private pluck(frequency: number, volume: number, delay: number): void {
    const { context, out } = this;
    if (!this.enabled || !context || !out) return;
    const now = context.currentTime + delay;
    for (const [ratio, level, length] of [[1, 1, 0.75], [2.76, 0.2, 0.2], [5.4, 0.07, 0.08]]) {
      const oscillator = context.createOscillator();
      oscillator.frequency.value = frequency * ratio;
      const gain = context.createGain();
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(volume * level, now + 0.004);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + length);
      oscillator.connect(gain).connect(out);
      oscillator.start(now);
      oscillator.stop(now + length + 0.02);
    }
  }
}
