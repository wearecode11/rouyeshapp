/**
 * Cymatics engine — adapted from evoluteur/cymatics (MIT, Olivier Giulieri).
 *
 * Computes the standing-wave field of a circular drumhead from the wave
 * equation alone: Bessel functions from their series, zeros from scan +
 * bisection, frequencies from the membrane law. No tables, no libraries.
 *
 * The field is then used to drive a real sand-grain simulation:
 * grains are shaken where the plate moves and stay where it does not,
 * so they walk downhill to the nodal lines. The Chladni figure emerges.
 *
 * Adapted to be driven by real audio frequency instead of a sine oscillator.
 */

// --- Bessel functions of the first kind --------------------------------
// J_n(x) = SUM (-1)^k / (k! (k+n)!) (x/2)^(2k+n)

function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

export function besselJ(n: number, x: number): number {
  const half = x / 2;
  let term = Math.pow(half, n) / factorial(n);
  let sum = 0;
  for (let k = 0; k < 90; k++) {
    sum += term;
    term *= -(half * half) / ((k + 1) * (k + 1 + n));
    if (Math.abs(term) < 1e-18 * (Math.abs(sum) + 1e-12)) break;
  }
  return sum;
}

// the positive zeros of J_n, found by scanning for sign changes
function besselZeros(n: number, count: number): number[] {
  const zeros: number[] = [];
  const step = 0.05;
  let x = n === 0 ? 0.5 : n;
  let previous = besselJ(n, x);
  while (zeros.length < count && x < 400) {
    const next = x + step;
    const value = besselJ(n, next);
    if (previous * value < 0) {
      let lo = x;
      let hi = next;
      for (let i = 0; i < 60; i++) {
        const mid = (lo + hi) / 2;
        if (besselJ(n, lo) * besselJ(n, mid) <= 0) hi = mid;
        else lo = mid;
      }
      zeros.push((lo + hi) / 2);
    }
    x = next;
    previous = value;
  }
  return zeros;
}

// zeros are reused on every frame, so they are computed once
const ZEROS: number[][] = [];
function zeroOf(n: number, s: number): number {
  if (!ZEROS[n]) ZEROS[n] = besselZeros(n, 9);
  return ZEROS[n][s - 1];
}

// --- the membrane --------------------------------------------------------

const MEMBRANE = {
  speed: 100, // m/s, wave speed of the stretched skin
};

// A drumhead has no stiffness, only tension: frequencies grow with the
// wavenumber itself, f = c * alpha / (2 pi a)
function circleFrequency(n: number, s: number, radius: number): number {
  return (MEMBRANE.speed * zeroOf(n, s)) / (2 * Math.PI * radius);
}

// --- mode shapes -------------------------------------------------------

// A circular membrane: n nodal diameters and s nodal circles.
export function circleAmplitude(n: number, s: number, x: number, y: number): number {
  const dx = x * 2 - 1;
  const dy = y * 2 - 1;
  const r = Math.sqrt(dx * dx + dy * dy);
  if (r > 1) return NaN; // outside the drum
  return besselJ(n, zeroOf(n, s) * r) * Math.cos(n * Math.atan2(dy, dx));
}

// --- the spectrum ------------------------------------------------------

export interface CymaticsMode {
  n: number;  // angular mode (nodal diameters)
  s: number;  // radial mode (nodal circles)
  name: string;
  frequency: number;
}

export function spectrum(size: number): CymaticsMode[] {
  const modes: CymaticsMode[] = [];
  for (let n = 0; n <= 7; n++) {
    for (let s = 1; s <= 5; s++) {
      modes.push({
        n,
        s,
        name: `${n}, ${s}`,
        frequency: circleFrequency(n, s, size / 2),
      });
    }
  }
  return modes.sort((a, b) => a.frequency - b.frequency);
}

export function nearestMode(modes: CymaticsMode[], frequency: number): CymaticsMode {
  return modes.reduce((best, mode) =>
    Math.abs(Math.log(mode.frequency / frequency)) <
    Math.abs(Math.log(best.frequency / frequency))
      ? mode
      : best
  );
}

// --- the simulation state -----------------------------------------------

export interface CymaticsState {
  size: number;  // diameter in metres
  modes: CymaticsMode[];
  mode: CymaticsMode;
  frequency: number;
  grains: number;
  render: "sand" | "field" | "both";
}

export function createState(size: number = 0.3, grains: number = 20000): CymaticsState {
  const modes = spectrum(size);
  const frequency = 340;
  const mode = nearestMode(modes, frequency);
  return { size, modes, mode, frequency, grains, render: "both" };
}

export function setFrequency(state: CymaticsState, frequency: number): CymaticsMode {
  state.frequency = frequency;
  state.mode = nearestMode(state.modes, frequency);
  return state.mode;
}

// the amplitude of the current mode at (x, y), both in [0, 1]
export function amplitudeAt(state: CymaticsState, x: number, y: number): number {
  return circleAmplitude(state.mode.n, state.mode.s, x, y);
}
