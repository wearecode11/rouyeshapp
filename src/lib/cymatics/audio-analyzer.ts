/**
 * AudioAnalyzer — Web Audio API real-time audio feature extraction.
 *
 * Pipeline: HTMLAudioElement → MediaElementAudioSourceNode → AnalyserNode → Features
 *
 * Extracted features (all from real FFT data):
 * - RMS / audio energy (from time-domain)
 * - Peak amplitude
 * - Low / Mid / High frequency energy
 * - Spectral centroid (brightness)
 * - Spectral spread (variance around centroid)
 * - Spectral rolloff (85% energy cutoff)
 * - Spectral flux (frame-to-frame change)
 * - Dominant spectral peaks (top-N)
 *
 * NO fake data. NO random animation. Everything comes from getFloatFrequencyData()
 * and getFloatTimeDomainData().
 */

export interface AudioFeatures {
  /** Root-mean-square of time-domain signal (0..1) — overall loudness */
  rms: number;
  /** Peak absolute amplitude (0..1) */
  peak: number;
  /** Low-band energy 0..1 (≈ 20–250 Hz) */
  lowEnergy: number;
  /** Mid-band energy 0..1 (≈ 250–2000 Hz) */
  midEnergy: number;
  /** High-band energy 0..1 (≈ 2000–8000 Hz) */
  highEnergy: number;
  /** Total spectral energy 0..1 (normalized sum of magnitudes) */
  totalEnergy: number;
  /** Spectral centroid in Hz — perceptual "brightness" */
  spectralCentroid: number;
  /** Spectral centroid normalized 0..1 (relative to Nyquist) */
  centroidNorm: number;
  /** Spectral spread (standard deviation around centroid), normalized 0..1 */
  spectralSpread: number;
  /** Spectral rolloff in Hz — 85% of energy is below this */
  spectralRolloff: number;
  /** Spectral rolloff normalized 0..1 */
  rolloffNorm: number;
  /** Spectral flux — how much the spectrum changed since last frame (0..1) */
  spectralFlux: number;
  /** Top-N dominant spectral peaks: [{freqHz, magnitude, binIndex}] */
  dominantPeaks: SpectralPeak[];
  /** Whether audio is currently playing and producing sound */
  isActive: boolean;
  /** Timestamp of this analysis frame */
  timestamp: number;
}

export interface SpectralPeak {
  /** Frequency in Hz */
  freqHz: number;
  /** Normalized frequency 0..1 (relative to Nyquist) */
  freqNorm: number;
  /** Magnitude 0..1 (linear, converted from dB) */
  magnitude: number;
  /** FFT bin index */
  binIndex: number;
}

export class AudioAnalyzer {
  private audioCtx: AudioContext | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private analyser: AnalyserNode | null = null;
  private gainNode: GainNode | null = null;
  private freqData: Float32Array = new Float32Array(0);
  private timeData: Float32Array = new Float32Array(0);
  private prevMagnitudes: Float32Array = new Float32Array(0);
  private fftSize: number = 2048;
  private smoothing: number = 0.8;
  private connected = false;
  /** Minimum RMS to consider audio "active" (avoids noise floor driving the viz) */
  private readonly silenceThreshold = 0.005;
  /** Sample rate cache */
  private sampleRate: number = 44100;
  /** Whether the audio element is currently paused (set externally) */
  private paused: boolean = false;

  /** Frequency band edges in Hz */
  private static readonly LOW_MAX_HZ = 250;
  private static readonly MID_MAX_HZ = 2000;
  private static readonly HIGH_MAX_HZ = 8000;

  /**
   * Initialize the audio graph from an HTMLAudioElement.
   * Must be called after a user gesture (browser autoplay policy).
   * Idempotent — calling again on the same element is a no-op.
   */
  async init(audioEl: HTMLAudioElement): Promise<void> {
    if (this.connected && this.sourceNode) {
      // Already connected to this element (or a previous one). We can't re-create
      // a MediaElementAudioSourceNode for the same element, so just ensure context is running.
      await this.ensureRunning();
      return;
    }

    const Ctx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
    if (!Ctx) {
      throw new Error("Web Audio API not supported in this browser");
    }
    if (!this.audioCtx) {
      this.audioCtx = new Ctx();
    }
    await this.ensureRunning();

    this.sampleRate = this.audioCtx.sampleRate;
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = this.fftSize;
    this.analyser.smoothingTimeConstant = this.smoothing;
    // Lower minDecibels so quiet recitation isn't clipped to -Infinity
    this.analyser.minDecibels = -100;
    this.analyser.maxDecibels = -10;

    this.gainNode = this.audioCtx.createGain();
    this.gainNode.gain.value = 1.0;

    try {
      this.sourceNode = this.audioCtx.createMediaElementSource(audioEl);
      // audio → analyser → gain → destination (speakers)
      this.sourceNode.connect(this.analyser);
      this.analyser.connect(this.gainNode);
      this.gainNode.connect(this.audioCtx.destination);
      this.connected = true;
    } catch (e) {
      // MediaElementAudioSourceNode can only be created once per element.
      // If element was already connected (e.g., HMR), we re-use silently.
      if ((e as Error).name === "InvalidStateError") {
        this.connected = true;
        return;
      }
      throw e;
    }

    const bins = this.analyser.frequencyBinCount;
    this.freqData = new Float32Array(bins);
    this.timeData = new Float32Array(bins);
    this.prevMagnitudes = new Float32Array(bins);
  }

  private async ensureRunning(): Promise<void> {
    if (this.audioCtx && this.audioCtx.state === "suspended") {
      try {
        await this.audioCtx.resume();
      } catch {
        // ignore — will retry on next gesture
      }
    }
  }

  /** Resume context (call on user play gesture) */
  async resume(): Promise<void> {
    await this.ensureRunning();
  }

  /** Set the paused state — when paused, features report isActive=false so the viz decays */
  setPaused(paused: boolean): void {
    this.paused = paused;
  }

  /** Set FFT size — must be power of 2. Larger = better freq resolution, more CPU. */
  setFftSize(size: number): void {
    if (![256, 512, 1024, 2048, 4096, 8192].includes(size)) {
      console.warn(`[Cymatics] Invalid FFT size: ${size}`);
      return;
    }
    this.fftSize = size;
    if (this.analyser) {
      this.analyser.fftSize = size;
      const bins = this.analyser.frequencyBinCount;
      this.freqData = new Float32Array(bins);
      this.timeData = new Float32Array(bins);
      this.prevMagnitudes = new Float32Array(bins);
    }
  }

  getFftSize(): number {
    return this.fftSize;
  }

  getSampleRate(): number {
    return this.sampleRate;
  }

  /**
   * Read one frame of audio features from the AnalyserNode.
   * Returns null if the audio graph isn't ready.
   */
  analyze(): AudioFeatures | null {
    if (!this.analyser || !this.audioCtx) return null;

    this.analyser.getFloatFrequencyData(this.freqData);
    this.analyser.getFloatTimeDomainData(this.timeData);

    const bins = this.freqData.length;
    const nyquist = this.sampleRate / 2;
    const binHz = nyquist / bins;

    // ── Time-domain features ──────────────────────────────────
    let sumSq = 0;
    let peak = 0;
    for (let i = 0; i < this.timeData.length; i++) {
      const v = this.timeData[i];
      sumSq += v * v;
      const a = Math.abs(v);
      if (a > peak) peak = a;
    }
    const rms = Math.sqrt(sumSq / this.timeData.length);

    // ── Convert dB → linear magnitude ──────────────────────────
    // freqData is in dBFS (-100..maxDecibels). Convert to 0..1 linear.
    const magnitudes = new Float32Array(bins);
    for (let i = 0; i < bins; i++) {
      const db = this.freqData[i];
      // db is -Infinity for silent bins; clamp to minDecibels
      const clamped = Math.max(this.analyser.minDecibels, db);
      // normalize to 0..1 where minDecibels→0, maxDecibels→1
      const norm = (clamped - this.analyser.minDecibels) / (this.analyser.maxDecibels - this.analyser.minDecibels);
      magnitudes[i] = Math.max(0, norm);
    }

    // ── Band energies ──────────────────────────────────────────
    const lowBinEnd = Math.min(bins, Math.floor(AudioAnalyzer.LOW_MAX_HZ / binHz));
    const midBinEnd = Math.min(bins, Math.floor(AudioAnalyzer.MID_MAX_HZ / binHz));
    const highBinEnd = Math.min(bins, Math.floor(AudioAnalyzer.HIGH_MAX_HZ / binHz));

    let lowSum = 0, midSum = 0, highSum = 0, totalSum = 0;
    for (let i = 0; i < bins; i++) {
      const m = magnitudes[i];
      totalSum += m;
      if (i < lowBinEnd) lowSum += m;
      else if (i < midBinEnd) midSum += m;
      else if (i < highBinEnd) highSum += m;
    }
    // Normalize by bin count in each band for fair comparison
    const lowEnergy = lowBinEnd > 0 ? lowSum / lowBinEnd : 0;
    const midEnergy = (midBinEnd - lowBinEnd) > 0 ? midSum / (midBinEnd - lowBinEnd) : 0;
    const highEnergy = (highBinEnd - midBinEnd) > 0 ? highSum / (highBinEnd - midBinEnd) : 0;
    const totalEnergy = bins > 0 ? totalSum / bins : 0;

    // ── Spectral centroid (brightness) ─────────────────────────
    let weightedSum = 0;
    let magSum = 0;
    for (let i = 0; i < bins; i++) {
      const freq = i * binHz;
      weightedSum += freq * magnitudes[i];
      magSum += magnitudes[i];
    }
    const centroidHz = magSum > 0 ? weightedSum / magSum : 0;
    const centroidNorm = magSum > 0 ? centroidHz / nyquist : 0;

    // ── Spectral spread (variance around centroid) ─────────────
    let varianceSum = 0;
    if (magSum > 0) {
      for (let i = 0; i < bins; i++) {
        const freq = i * binHz;
        const diff = freq - centroidHz;
        varianceSum += magnitudes[i] * diff * diff;
      }
    }
    const spreadHz = magSum > 0 ? Math.sqrt(varianceSum / magSum) : 0;
    const spectralSpread = magSum > 0 ? Math.min(1, spreadHz / nyquist) : 0;

    // ── Spectral rolloff (85% energy) ──────────────────────────
    const rolloffThreshold = 0.85 * totalSum;
    let cumulative = 0;
    let rolloffBin = bins - 1;
    for (let i = 0; i < bins; i++) {
      cumulative += magnitudes[i];
      if (cumulative >= rolloffThreshold) {
        rolloffBin = i;
        break;
      }
    }
    const rolloffHz = rolloffBin * binHz;
    const rolloffNorm = rolloffHz / nyquist;

    // ── Spectral flux (change since last frame) ────────────────
    let fluxSum = 0;
    for (let i = 0; i < bins; i++) {
      const diff = magnitudes[i] - this.prevMagnitudes[i];
      // Only count positive changes (onset detection)
      if (diff > 0) fluxSum += diff;
    }
    const spectralFlux = bins > 0 ? Math.min(1, fluxSum / bins * 4) : 0;
    // Save for next frame
    this.prevMagnitudes.set(magnitudes);

    // ── Dominant peaks (simple peak-picking) ────────────────────
    const dominantPeaks: SpectralPeak[] = [];
    const peakThreshold = 0.08; // relative magnitude threshold
    const minPeakDist = 3; // bins — minimum distance between peaks
    const maxPeaks = 6;

    // Skip very low bins (sub-audible noise) and very high bins (noise floor)
    const startBin = Math.max(2, Math.floor(60 / binHz)); // ~60 Hz
    const endBin = Math.min(bins - 2, Math.floor(8000 / binHz));

    for (let i = startBin; i < endBin; i++) {
      const m = magnitudes[i];
      if (m < peakThreshold) continue;
      // Local max check
      if (m >= magnitudes[i - 1] && m >= magnitudes[i + 1]) {
        // Make sure not too close to existing peak
        let tooClose = false;
        for (const p of dominantPeaks) {
          if (Math.abs(p.binIndex - i) < minPeakDist) {
            if (m > p.magnitude) {
              p.freqHz = i * binHz;
              p.freqNorm = i / bins;
              p.magnitude = m;
              p.binIndex = i;
            }
            tooClose = true;
            break;
          }
        }
        if (!tooClose) {
          dominantPeaks.push({
            freqHz: i * binHz,
            freqNorm: i / bins,
            magnitude: m,
            binIndex: i,
          });
        }
      }
    }
    // Sort by magnitude descending
    dominantPeaks.sort((a, b) => b.magnitude - a.magnitude);
    dominantPeaks.length = Math.min(maxPeaks, dominantPeaks.length);

    const isActive = rms > this.silenceThreshold && !this.paused;

    const features: AudioFeatures = {
      rms,
      peak,
      lowEnergy,
      midEnergy,
      highEnergy,
      totalEnergy,
      spectralCentroid: centroidHz,
      centroidNorm,
      spectralSpread,
      spectralRolloff: rolloffHz,
      rolloffNorm,
      spectralFlux,
      dominantPeaks,
      isActive,
      timestamp: performance.now(),
    };
    this.lastFeatures = features;
    return features;
  }

  /** Cleanup all Web Audio resources. Call on component unmount. */
  dispose(): void {
    try {
      this.sourceNode?.disconnect();
      this.analyser?.disconnect();
      this.gainNode?.disconnect();
    } catch {}
    // NOTE: We intentionally do NOT close the AudioContext here because
    // creating a new one per mount is expensive and browser-limited.
    // The context is shared/reused. Only disconnect the graph nodes.
    this.sourceNode = null;
    this.analyser = null;
    this.gainNode = null;
    this.connected = false;
    this.freqData = new Float32Array(0);
    this.timeData = new Float32Array(0);
    this.prevMagnitudes = new Float32Array(0);
  }

  isReady(): boolean {
    return this.connected && this.analyser !== null && this.audioCtx !== null;
  }

  /**
   * Get the latest frequency data array (for spectrum visualization).
   * Returns null if the analyzer isn't ready.
   * The returned array is the live Float32Array — read it immediately.
   */
  getFrequencyData(): Float32Array | null {
    if (!this.analyser) return null;
    // Refresh the data (so callers always get current frame)
    this.analyser.getFloatFrequencyData(this.freqData);
    return this.freqData;
  }

  /** Cache of the last computed features (for external UI components) */
  private lastFeatures: AudioFeatures | null = null;

  /** Set internally by analyze(); readable by external components */
  getLastFeatures(): AudioFeatures | null {
    return this.lastFeatures;
  }
}
