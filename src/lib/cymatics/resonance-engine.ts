/**
 * ResonanceEngine — physically-based modal excitation for a circular membrane.
 *
 * This is NOT a Gaussian mapping or pattern selector.
 *
 * Pipeline:
 *   Real Audio FFT → Spectral Peaks → Lorentzian Resonance Response
 *   → Modal Amplitudes (each mode excited based on physical proximity
 *   to input frequencies) → Time-evolved Field
 *
 * Physical model:
 *   A circular membrane has eigenmodes with eigenfrequencies:
 *     f_nm = (alpha_nm / alpha_01) × f_fundamental
 *   where alpha_nm is the m-th zero of the Bessel function J_n.
 *
 *   When an external force at frequency f drives the membrane,
 *   each mode responds with amplitude:
 *     A_nm ∝ 1 / sqrt((f² - f_nm²)² + (γ·f·f_nm)²)
 *   This is the Lorentzian resonance response — modes near the driving
 *   frequency are excited strongly, modes far away are barely excited.
 *
 *   Multiple spectral peaks from the audio excite multiple modes
 *   simultaneously. The resulting field is the SUM of all excited modes
 *   with their temporal evolution:
 *     u(r,θ,t) = Σ A_nm × J_n(k_nm·r) × cos(n·θ) × cos(ω_nm·t + φ_nm)
 *
 *   The visible geometry EMERGES from interference of these modes.
 *   No pattern is pre-selected.
 */

import type { AudioFeatures } from "./audio-analyzer";

// ── Circular membrane eigenmodes ─────────────────────────────
// Each mode: (n, m) where n = angular index, m = radial index
// k = Bessel zero alpha_nm (the m-th zero of J_n)
// f = eigenfrequency, computed as (k / k_01) × f_fundamental

export interface EigenMode {
  n: number;       // angular mode number
  m: number;       // radial mode number
  k: number;       // Bessel zero (spatial eigenvalue)
  eigenfreq: number; // Hz — physical eigenfrequency of this mode
  omega: number;   // angular frequency (rad/s) = 2π × eigenfreq
}

// Bessel zeros (first few for J_0 through J_5)
const BESSEL_ZEROS: Array<{ n: number; m: number; alpha: number }> = [
  { n: 0, m: 1, alpha: 2.4048255577 },
  { n: 1, m: 1, alpha: 3.8317059702 },
  { n: 2, m: 1, alpha: 5.1356223018 },
  { n: 0, m: 2, alpha: 5.5200781103 },
  { n: 3, m: 1, alpha: 6.3801559861 },
  { n: 1, m: 2, alpha: 7.0155866698 },
  { n: 4, m: 1, alpha: 7.5883424470 },
  { n: 2, m: 2, alpha: 8.4172485826 },
  { n: 0, m: 3, alpha: 8.6537279129 },
  { n: 3, m: 2, alpha: 9.7610221296 },
  { n: 1, m: 3, alpha: 10.1734681350 },
  { n: 5, m: 1, alpha: 8.771485 },
  { n: 4, m: 2, alpha: 11.0646 },
  { n: 2, m: 3, alpha: 11.6198 },
  { n: 0, m: 4, alpha: 11.7915 },
  { n: 6, m: 1, alpha: 9.9361 },
];

// Fundamental frequency of the membrane (Hz)
// This determines the overall frequency scale of the eigenmodes.
// Set so that the lowest mode (0,1) is at ~80 Hz — in the range of
// human voice fundamental frequency.
const FUNDAMENTAL_FREQ = 80.0;
const K_01 = BESSEL_ZEROS[0].alpha; // 2.4048

export const EIGEN_MODES: EigenMode[] = BESSEL_ZEROS.map((b) => {
  const eigenfreq = (b.alpha / K_01) * FUNDAMENTAL_FREQ;
  return {
    n: b.n,
    m: b.m,
    k: b.alpha,
    eigenfreq,
    omega: 2 * Math.PI * eigenfreq,
  };
});

export const MAX_MODES = EIGEN_MODES.length;

// ── Modal state (output of the resonance engine) ──────────────

export interface ModalExcitation {
  /** Amplitude of each eigenmode (0..1), smoothed over time */
  amplitudes: Float32Array;
  /** Phases of each eigenmode (radians) */
  phases: Float32Array;
  /** Overall energy of the system (0..1) */
  totalEnergy: number;
  /** Whether audio is active (above silence threshold) */
  isActive: boolean;
  /** Current simulation time (seconds) */
  time: number;
}

export class ResonanceEngine {
  private amplitudes: Float32Array;
  private targetAmplitudes: Float32Array;
  private phases: Float32Array;
  private time: number = 0;
  private prevAmplitude: number = 0;
  private prevEnergy: number = 0;

  /** Damping coefficient for Lorentzian response (higher = broader resonance peaks) */
  private damping: number = 0.08;
  /** Amplitude smoothing — attack (fast rise) and release (slow decay) */
  private attack: number = 0.15;
  private release: number = 0.03;

  constructor() {
    this.amplitudes = new Float32Array(MAX_MODES);
    this.targetAmplitudes = new Float32Array(MAX_MODES);
    this.phases = new Float32Array(MAX_MODES);
    // Initialize phases with small random offsets for natural variation
    for (let i = 0; i < MAX_MODES; i++) {
      this.phases[i] = Math.random() * 0.5; // small phase variation
    }
  }

  /**
   * Compute modal excitation from real audio features.
   *
   * For each eigenmode, sum the Lorentzian response over all spectral peaks.
   * This gives a physically correct excitation: modes near the audio's
   * frequency content are excited, modes far away are not.
   */
  update(features: AudioFeatures | null, dt: number): ModalExcitation {
    // Advance simulation time
    this.time += dt;

    // Compute target amplitudes from audio spectrum
    if (features && features.isActive) {
      const peaks = features.dominantPeaks;
      const rms = features.rms;

      for (let i = 0; i < MAX_MODES; i++) {
        const mode = EIGEN_MODES[i];
        let excitation = 0;

        // Sum Lorentzian response over all spectral peaks
        // Each peak contributes: peak_magnitude × Lorentzian(peak_freq, eigenfreq)
        for (let j = 0; j < peaks.length; j++) {
          const peak = peaks[j];
          const f = peak.freqHz;
          const f0 = mode.eigenfreq;
          // Lorentzian resonance: R = 1 / sqrt((f²-f0²)² + (γ·f·f0)²)
          const df = f * f - f0 * f0;
          const dampingTerm = this.damping * f * f0;
          const lorentzian = 1.0 / Math.sqrt(df * df + dampingTerm * dampingTerm);
          // Normalize Lorentzian to 0..1 (peak value at f=f0 is 1/dampingTerm)
          const normalizedLorentzian = lorentzian * dampingTerm;
          excitation += peak.magnitude * normalizedLorentzian;
        }

        // Scale by overall RMS energy (louder audio = more excitation)
        excitation *= Math.min(1, rms * 8);

        // Also consider spectral centroid — higher centroid tends to excite
        // higher-order modes more (physical: high-frequency content couples
        // to modes with higher eigenfrequencies)
        const centroidFactor = features.centroidNorm;
        const modeFreqRatio = mode.eigenfreq / EIGEN_MODES[MAX_MODES - 1].eigenfreq;
        const centroidMatch = 1.0 - Math.abs(centroidFactor - modeFreqRatio);
        excitation *= 0.5 + 0.5 * Math.max(0, centroidMatch);

        this.targetAmplitudes[i] = Math.min(1, excitation);
      }
    } else {
      // Audio is silent — all modes decay to zero
      for (let i = 0; i < MAX_MODES; i++) {
        this.targetAmplitudes[i] = 0;
      }
    }

    // ── Smooth amplitudes with attack/release ──────────────
    for (let i = 0; i < MAX_MODES; i++) {
      const target = this.targetAmplitudes[i];
      const current = this.amplitudes[i];
      const diff = target - current;
      const rate = diff > 0 ? this.attack : this.release;
      const alpha = 1 - Math.pow(1 - rate, dt * 60);
      this.amplitudes[i] = current + diff * alpha;
    }

    // ── Compute total energy ───────────────────────────────
    let energy = 0;
    for (let i = 0; i < MAX_MODES; i++) {
      energy += this.amplitudes[i] * this.amplitudes[i];
    }
    energy = Math.sqrt(energy / MAX_MODES);
    energy = Math.min(1, energy * 3); // scale up for visibility

    // Smooth energy
    const energyAlpha = 1 - Math.pow(1 - (energy > this.prevEnergy ? 0.1 : 0.05), dt * 60);
    const smoothedEnergy = this.prevEnergy + (energy - this.prevEnergy) * energyAlpha;
    this.prevEnergy = smoothedEnergy;

    const isActive = features ? features.isActive : false;

    return {
      amplitudes: this.amplitudes,
      phases: this.phases,
      totalEnergy: smoothedEnergy,
      isActive,
      time: this.time,
    };
  }

  /** Reset all state (on surah/reciter change) */
  reset(): void {
    this.amplitudes.fill(0);
    this.targetAmplitudes.fill(0);
    this.time = 0;
    this.prevEnergy = 0;
  }

  getEigenModes(): EigenMode[] {
    return EIGEN_MODES;
  }
}
