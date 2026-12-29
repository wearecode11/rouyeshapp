/**
 * ModalExtractor — maps real-time audio features to a virtual Chladni mode bank.
 *
 * CRITICAL: Audio frequency is NOT directly assigned to a physical plate mode.
 * Real plate resonant frequencies depend on material, geometry, and boundary
 * conditions. Instead, we define a NORMALIZED VIRTUAL MODE SPACE and use
 * audio features (centroid, spread, peaks, energy, flux) to weight modes.
 *
 * Mapping strategy:
 * - Spectral centroid (brightness) → selects which mode-complexity region is active
 * - Spectral spread (variance) → controls how many modes are simultaneously active
 * - Dominant spectral peaks → fine-tune mode weights via Gaussian matching
 * - RMS energy → scales overall displacement amplitude
 * - Spectral flux → adds transient excitation (onset emphasis)
 *
 * Stability: exponential smoothing + hysteresis + attack/release envelopes
 * so mode transitions are smooth and professional, not jittery.
 */

import type { AudioFeatures } from "./audio-analyzer";

export interface ChladniMode {
  /** Mode indices (n, m) for cos(n*π*x) * cos(m*π*y) */
  n: number;
  m: number;
  /** Normalized "complexity" 0..1 — higher = more nodal lines */
  characteristic: number;
  /** Symmetry weight — modes with n===m are more symmetric */
  symmetric: boolean;
  /** Current activation weight 0..1 (smoothed) */
  weight: number;
  /** Target weight (raw, before smoothing) */
  targetWeight: number;
}

export interface ModalState {
  /** All modes with their current weights */
  modes: ChladniMode[];
  /** Overall displacement amplitude 0..1 (from RMS energy) */
  amplitude: number;
  /** Field complexity 0..1 (from spectral centroid) */
  complexity: number;
  /** Field diversity 0..1 (from spectral spread) */
  diversity: number;
  /** Transient excitation 0..1 (from spectral flux) — adds "shimmer" */
  excitation: number;
  /** Phase modulation 0..2π (slowly drifting for life) */
  phase: number;
  /** Damping factor 0..1 (higher = more viscous look) */
  damping: number;
}

export class ModalExtractor {
  private modes: ChladniMode[];
  private prevAmplitude: number = 0;
  private prevComplexity: number = 0;
  private prevDiversity: number = 0;
  private prevExcitation: number = 0;
  private phaseAccum: number = 0;

  /** Smoothing factor (0..1) — higher = more sluggish. ~0.92 = smooth but responsive. */
  private smoothing: number = 0.88;
  /** Attack speed (0..1) — how fast weights rise. Higher = snappier. */
  private attack: number = 0.35;
  /** Release speed (0..1) — how fast weights fall. Lower = longer tail. */
  private release: number = 0.06;
  /** Hysteresis threshold — modes below this won't "win" unless they exceed by a margin */
  private hysteresis: number = 0.04;

  constructor() {
    // Circular membrane mode bank — matching Bessel modes in particle-simulator.ts
    // Each mode: (angular n, radial m) with Bessel zero k
    // n = number of diametric nodal lines, m = number of radial rings
    const modeDefs: Array<[number, number]> = [
      [0, 1], // (0,1) — fundamental, single circle, no lines
      [1, 1], // (1,1) — one diametric line
      [2, 1], // (2,1) — two diametric lines (cross)
      [0, 2], // (0,2) — two concentric rings
      [3, 1], // (3,1) — three diametric lines
      [1, 2], // (1,2) — one line + two rings
      [4, 1], // (4,1) — four diametric lines
      [2, 2], // (2,2) — two lines + two rings
      [0, 3], // (0,3) — three concentric rings
      [3, 2], // (3,2) — three lines + two rings
      [1, 3], // (1,3) — one line + three rings
      [5, 1], // (5,1) — five diametric lines
    ];
    const maxIdx = 6;
    this.modes = modeDefs.map(([n, m]) => ({
      n,
      m,
      characteristic: (n + m) / (2 * maxIdx),
      symmetric: n === m,
      weight: 0,
      targetWeight: 0,
    }));
  }

  /**
   * Update mode weights from the latest audio features.
   * Returns the full modal state for the renderer.
   */
  update(features: AudioFeatures, dt: number): ModalState {
    const {
      rms,
      centroidNorm,
      spectralSpread,
      totalEnergy,
      spectralFlux,
      dominantPeaks,
      isActive,
    } = features;

    // ── Compute raw target weights for each mode ──────────────
    // Strategy: each mode has a "characteristic" position in a 0..1 space.
    // The audio's spectral centroid selects the active region.
    // Spectral spread widens/narrows the active region (Gaussian width).
    // Dominant peaks add secondary activation.

    const center = centroidNorm; // 0..1, where in the mode space we are
    // Width of the Gaussian — wider spread = more modes active simultaneously
    const width = 0.12 + spectralSpread * 0.35; // 0.12..0.47

    for (const mode of this.modes) {
      // Distance from mode's characteristic to the current centroid position
      const dist = mode.characteristic - center;
      // Primary activation: Gaussian centered at centroid
      let w = Math.exp(-(dist * dist) / (2 * width * width));

      // Secondary activation from dominant peaks
      // Each peak's normalized frequency can excite a mode if it's near the mode's characteristic
      let peakContribution = 0;
      for (const peak of dominantPeaks) {
        // Peaks at higher normalized freq excite higher-complexity modes
        const peakDist = mode.characteristic - peak.freqNorm;
        const peakGauss = Math.exp(-(peakDist * peakDist) / (2 * 0.08 * 0.08));
        peakContribution += peakGauss * peak.magnitude;
      }
      peakContribution = Math.min(1, peakContribution / Math.max(1, dominantPeaks.length));

      // Combine: primary Gaussian + 30% peak contribution
      w = w * 0.7 + peakContribution * 0.3;

      // Symmetric modes get a slight boost when audio is more "tonal" (low spread)
      if (mode.symmetric && spectralSpread < 0.15) {
        w *= 1.15;
      }

      mode.targetWeight = Math.max(0, Math.min(1, w));
    }

    // ── Hysteresis: prevent rapid mode flipping ───────────────
    // A mode only decreases if it drops below (currentWeight - hysteresis)
    for (const mode of this.modes) {
      if (mode.targetWeight < mode.weight - this.hysteresis) {
        // OK to decrease
      } else if (mode.targetWeight > mode.weight) {
        // OK to increase
      } else {
        // Hold current weight (hysteresis band)
        mode.targetWeight = mode.weight;
      }
    }

    // ── Normalize weights so they sum to ~1 (soft normalization) ──
    // This keeps the overall field amplitude stable regardless of how many modes are active.
    const sum = this.modes.reduce((s, m) => s + m.targetWeight, 0);
    if (sum > 0.001) {
      const normFactor = 1 / sum;
      for (const mode of this.modes) {
        mode.targetWeight *= normFactor * Math.min(4, this.modes.length * 0.6);
      }
    }

    // ── Apply attack/release smoothing ────────────────────────
    for (const mode of this.modes) {
      const diff = mode.targetWeight - mode.weight;
      let rate: number;
      if (diff > 0) {
        // Rising — use attack
        rate = this.attack;
      } else {
        // Falling — use release (slower, for smooth decay)
        rate = this.release;
      }
      // Frame-rate independent smoothing
      const alpha = 1 - Math.pow(1 - rate, dt * 60);
      mode.weight += diff * alpha;
      mode.weight = Math.max(0, mode.weight);
    }

    // ── Amplitude (from RMS energy) ──────────────────────────
    // Use a perceptual curve so quiet audio still shows subtle motion
    // but loud audio is clearly more active.
    const energyAmplitude = Math.pow(Math.min(1, rms * 4), 0.7);
    // If audio is not active, decay amplitude to near-zero
    const targetAmp = isActive ? energyAmplitude : 0;
    const ampAlpha = 1 - Math.pow(1 - (targetAmp > this.prevAmplitude ? this.attack : this.release), dt * 60);
    const amplitude = this.prevAmplitude + (targetAmp - this.prevAmplitude) * ampAlpha;
    this.prevAmplitude = amplitude;

    // ── Complexity (from centroid) ───────────────────────────
    const targetComplexity = isActive ? centroidNorm : this.prevComplexity * 0.95;
    const cAlpha = 1 - Math.pow(1 - this.smoothing, dt * 60);
    const complexity = this.prevComplexity + (targetComplexity - this.prevComplexity) * cAlpha;
    this.prevComplexity = complexity;

    // ── Diversity (from spectral spread) ─────────────────────
    const targetDiversity = isActive ? spectralSpread : this.prevDiversity * 0.95;
    const diversity = this.prevDiversity + (targetDiversity - this.prevDiversity) * cAlpha;
    this.prevDiversity = diversity;

    // ── Excitation (from spectral flux) ──────────────────────
    // Flux is already a delta, so we just smooth it with a fast attack / medium release
    const targetExcite = isActive ? Math.min(1, spectralFlux * 3) : 0;
    const eAlpha = 1 - Math.pow(1 - (targetExcite > this.prevExcitation ? 0.5 : 0.08), dt * 60);
    const excitation = this.prevExcitation + (targetExcite - this.prevExcitation) * eAlpha;
    this.prevExcitation = excitation;

    // ── Phase (slow drift for life) ──────────────────────────
    // Drift speed influenced by energy — more energy = faster phase evolution
    this.phaseAccum += dt * (0.3 + amplitude * 0.8);
    const phase = this.phaseAccum % (Math.PI * 2);

    // ── Damping (slightly higher when complex, lower when simple) ──
    const damping = 0.5 + complexity * 0.3 + diversity * 0.2;

    return {
      modes: this.modes.map((m) => ({ ...m })),
      amplitude,
      complexity,
      diversity,
      excitation,
      phase,
      damping,
    };
  }

  /** Get the current mode bank (for diagnostics) */
  getModes(): ChladniMode[] {
    return this.modes;
  }

  /** Reset all state (e.g., when changing reciter) */
  reset(): void {
    for (const mode of this.modes) {
      mode.weight = 0;
      mode.targetWeight = 0;
    }
    this.prevAmplitude = 0;
    this.prevComplexity = 0;
    this.prevDiversity = 0;
    this.prevExcitation = 0;
    this.phaseAccum = 0;
  }
}
