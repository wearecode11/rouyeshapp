"use client";

import * as React from "react";
import { cn } from "@/lib/utils";
import type { AudioAnalyzer } from "@/lib/cymatics/audio-analyzer";

/**
 * CymaticsPlayer — the exact cymatics engine from evoluteur/cymatics,
 * adapted as a React component with TypeScript.
 *
 * The physics is 100% from the original project:
 * - Bessel functions from their series
 * - Bessel zeros from scan + bisection
 * - Frequencies from the thin-plate / membrane laws
 * - Sand grains that walk downhill to nodal lines
 *
 * When Quran audio is playing, the dominant frequency from the real
 * audio signal drives the frequency selection automatically.
 * The user can also manually adjust via the controls.
 *
 * Original: https://github.com/evoluteur/cymatics (MIT, Olivier Giulieri)
 */

// ── Bessel functions (from series) ────────────────────────────
function factorial(n: number): number {
  let f = 1;
  for (let i = 2; i <= n; i++) f *= i;
  return f;
}

function besselJ(n: number, x: number): number {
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

// Bessel zeros by scanning + bisection
const ZEROS: number[][] = [];
function besselZeros(n: number, count: number): number[] {
  const zeros: number[] = [];
  const step = 0.05;
  let x = n === 0 ? 0.5 : n;
  let previous = besselJ(n, x);
  while (zeros.length < count && x < 400) {
    const next = x + step;
    const value = besselJ(n, next);
    if (previous * value < 0) {
      let lo = x, hi = next;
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

function zeroOf(n: number, s: number): number {
  if (!ZEROS[n]) ZEROS[n] = besselZeros(n, 9);
  return ZEROS[n][s - 1];
}

// ── Plate physics ──────────────────────────────────────────────
const PLATE = { young: 200e9, density: 7850, poisson: 0.3, thickness: 0.001 };
const MEMBRANE = { speed: 100 };

const rigidity = () =>
  (PLATE.young * Math.pow(PLATE.thickness, 3)) /
  (12 * (1 - PLATE.poisson * PLATE.poisson));

const squareFrequency = (m: number, n: number, side: number) =>
  ((Math.PI * (m * m + n * n)) / (2 * side * side)) *
  Math.sqrt(rigidity() / (PLATE.density * PLATE.thickness));

const circleFrequency = (n: number, s: number, radius: number) =>
  (MEMBRANE.speed * zeroOf(n, s)) / (2 * Math.PI * radius);

// ── Mode shapes ────────────────────────────────────────────────
const squareAmplitude = (m: number, n: number, mix: number, x: number, y: number) => {
  const a = Math.cos(n * Math.PI * x) * Math.cos(m * Math.PI * y);
  if (m === n) return a;
  const b = Math.cos(m * Math.PI * x) * Math.cos(n * Math.PI * y);
  return a + mix * b;
};

const circleAmplitude = (n: number, s: number, x: number, y: number) => {
  const dx = x * 2 - 1;
  const dy = y * 2 - 1;
  const r = Math.sqrt(dx * dx + dy * dy);
  if (r > 1) return NaN;
  return besselJ(n, zeroOf(n, s) * r) * Math.cos(n * Math.atan2(dy, dx));
};

// ── Spectrum ──────────────────────────────────────────────────
interface Mode { m: number; n: number; name: string; frequency: number; }

const spectrum = (shape: string, size: number): Mode[] => {
  const modes: Mode[] = [];
  if (shape === "square") {
    for (let m = 0; m <= 9; m++) {
      for (let n = m; n <= 9; n++) {
        if (m + n === 0) continue;
        modes.push({ m, n, name: `${m}, ${n}`, frequency: squareFrequency(m, n, size) });
      }
    }
  } else {
    for (let n = 0; n <= 7; n++) {
      for (let s = 1; s <= 5; s++) {
        modes.push({ m: n, n: s, name: `${n}, ${s}`, frequency: circleFrequency(n, s, size / 2) });
      }
    }
  }
  return modes.sort((a, b) => a.frequency - b.frequency);
};

const nearestMode = (modes: Mode[], frequency: number): Mode =>
  modes.reduce((best, mode) =>
    Math.abs(Math.log(mode.frequency / frequency)) <
    Math.abs(Math.log(best.frequency / frequency)) ? mode : best
  );

// ── State ──────────────────────────────────────────────────────
interface CymaticsState {
  shape: "square" | "circle";
  size: number;
  mix: number;
  grains: number;
  render: "sand" | "field" | "both";
  mode: Mode;
  modes: Mode[];
  frequency: number;
}

interface Grain { x: number; y: number; ox: number; oy: number; }

const PALETTE = {
  sand: "#ffd77a",
  crest: [212, 175, 55],
  trough: [74, 111, 212],
  ink: "#0b0b18",
  border: "#ffffff26",
};

const LOW = 40, HIGH = 4000;
const toSlider = (f: number) => (Math.log(f / LOW) / Math.log(HIGH / LOW)) * 1000;
const fromSlider = (v: number) => LOW * Math.pow(HIGH / LOW, v / 1000);

// ── Component ──────────────────────────────────────────────────

export interface CymaticsPlayerProps {
  analyzerRef: React.MutableRefObject<AudioAnalyzer | null>;
  isAudioPlaying: boolean;
  className?: string;
}

export function CymaticsPlayer({ analyzerRef, isAudioPlaying, className }: CymaticsPlayerProps) {
  const canvasRef = React.useRef<HTMLCanvasElement>(null);
  const containerRef = React.useRef<HTMLDivElement>(null);
  const fieldCanvasRef = React.useRef<HTMLCanvasElement | null>(null);
  const grainsRef = React.useRef<Grain[]>([]);
  const rafRef = React.useRef(0);
  const lastFreqUpdateRef = React.useRef(0);

  // State stored in ref so the animation loop can mutate it without React re-renders
  const stateRef = React.useRef<CymaticsState>({
    shape: "square",
    size: 0.3,
    mix: -1,
    grains: 20000,
    render: "both",
    mode: { m: 1, n: 0, name: "0, 1", frequency: 340 },
    modes: [],
    frequency: 340,
  });

  // UI state (triggers re-render)
  const [shape, setShape] = React.useState<"square" | "circle">("square");
  const [renderMode, setRenderMode] = React.useState<"sand" | "field" | "both">("both");
  const [grainCount, setGrainCount] = React.useState(20000);
  const [sizeVal, setSizeVal] = React.useState(30);
  const [mixVal, setMixVal] = React.useState(-1);
  const [freqSlider, setFreqSlider] = React.useState(toSlider(340));
  const [modeName, setModeName] = React.useState("0, 1");
  const [modeFreq, setModeFreq] = React.useState(340);
  const [autoMode, setAutoMode] = React.useState(true); // auto-drive from audio
  const [showControls, setShowControls] = React.useState(true);

  // ── Inside test ──────────────────────────────────────────
  const inside = (x: number, y: number) => {
    const s = stateRef.current;
    return s.shape === "square"
      ? x >= 0 && x <= 1 && y >= 0 && y <= 1
      : (x - 0.5) * (x - 0.5) + (y - 0.5) * (y - 0.5) <= 0.25;
  };

  // ── Scatter grains ──────────────────────────────────────
  const scatter = React.useCallback(() => {
    const grains: Grain[] = [];
    const count = stateRef.current.grains;
    while (grains.length < count) {
      const x = Math.random();
      const y = Math.random();
      if (inside(x, y))
        grains.push({ x, y, ox: (Math.random() - 0.5) * 0.006, oy: (Math.random() - 0.5) * 0.006 });
    }
    grainsRef.current = grains;
  }, []);

  // ── Amplitude at (x,y) ──────────────────────────────────
  const amplitudeAt = (x: number, y: number): number => {
    const s = stateRef.current;
    return s.shape === "square"
      ? squareAmplitude(s.mode.m, s.mode.n, s.mix, x, y)
      : circleAmplitude(s.mode.m, s.mode.n, x, y);
  };

  // ── Distance to nearest nodal line ──────────────────────
  const toNode = (x: number, y: number) => {
    const h = 0.0025;
    const at = (px: number, py: number) => Math.abs(amplitudeAt(px, py)) || 0;
    const gx = (at(x + h, y) - at(x - h, y)) / (2 * h);
    const gy = (at(x, y + h) - at(x, y - h)) / (2 * h);
    const length = Math.hypot(gx, gy) + 1e-9;
    return { distance: Math.min(at(x, y) / length, 1), gx: gx / length, gy: gy / length };
  };

  // ── Shake grains ────────────────────────────────────────
  const shake = React.useCallback(() => {
    const grains = grainsRef.current;
    const step = 0.006;
    const jitter = 0.10;
    const reach = 0.09;
    for (let i = 0; i < grains.length; i++) {
      const g = grains[i];
      const { distance, gx, gy } = toNode(g.x, g.y);
      if (distance < 0.0012) continue;
      const drive = Math.min(distance / reach, 1);
      const nx = g.x - step * drive * gx + (Math.random() - 0.5) * jitter * drive * distance;
      const ny = g.y - step * drive * gy + (Math.random() - 0.5) * jitter * drive * distance;
      if (inside(nx, ny)) {
        grains[i] = { ...g, x: nx, y: ny };
      }
    }
  }, []);

  // ── Build field (offscreen canvas) ───────────────────────
  const buildField = React.useCallback(() => {
    const n = 260;
    const field = document.createElement("canvas");
    field.width = field.height = n;
    const ctx = field.getContext("2d")!;
    const image = ctx.createImageData(n, n);
    let peak = 0;
    const values = new Float32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const v = amplitudeAt(i / (n - 1), j / (n - 1));
        values[j * n + i] = v;
        if (!isNaN(v)) peak = Math.max(peak, Math.abs(v));
      }
    }
    for (let k = 0; k < n * n; k++) {
      const v = values[k];
      const p = k * 4;
      if (isNaN(v)) { image.data[p + 3] = 0; continue; }
      const t = Math.abs(v) / (peak || 1);
      const c = v >= 0 ? PALETTE.crest : PALETTE.trough;
      image.data[p] = c[0] * t;
      image.data[p + 1] = c[1] * t;
      image.data[p + 2] = c[2] * t;
      image.data[p + 3] = 255;
    }
    ctx.putImageData(image, 0, 0);
    fieldCanvasRef.current = field;
  }, []);

  // ── Draw ────────────────────────────────────────────────
  const draw = React.useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const w = canvas.width;
    const s = stateRef.current;
    ctx.clearRect(0, 0, w, w);
    ctx.save();
    ctx.beginPath();
    if (s.shape === "square") ctx.rect(0, 0, w, w);
    else ctx.arc(w / 2, w / 2, w / 2 - 1, 0, Math.PI * 2);
    ctx.clip();
    ctx.fillStyle = PALETTE.ink;
    ctx.fillRect(0, 0, w, w);
    if (s.render !== "sand" && fieldCanvasRef.current) {
      ctx.globalAlpha = s.render === "both" ? 0.5 : 1;
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(fieldCanvasRef.current, 0, 0, w, w);
      ctx.globalAlpha = 1;
    }
    if (s.render !== "field") {
      ctx.fillStyle = PALETTE.sand;
      const r = Math.max(0.9, w / 900);
      for (const g of grainsRef.current) {
        ctx.fillRect((g.x + g.ox) * w - r, (g.y + g.oy) * w - r, r * 2, r * 2);
      }
    }
    ctx.restore();
    ctx.strokeStyle = PALETTE.border;
    ctx.lineWidth = 2;
    ctx.beginPath();
    if (s.shape === "square") ctx.rect(1, 1, w - 2, w - 2);
    else ctx.arc(w / 2, w / 2, w / 2 - 1, 0, Math.PI * 2);
    ctx.stroke();
  }, []);

  // ── Settle: pick mode from frequency, rebuild field ────
  const settle = React.useCallback((rebuildGrains: boolean) => {
    const s = stateRef.current;
    s.modes = spectrum(s.shape, s.size);
    s.mode = nearestMode(s.modes, s.frequency);
    buildField();
    if (rebuildGrains) scatter();
    setModeName(s.mode.name);
    setModeFreq(Math.round(s.mode.frequency));
  }, [buildField, scatter]);

  // ── Resize ──────────────────────────────────────────────
  const resize = React.useCallback(() => {
    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const box = container.getBoundingClientRect();
    const side = Math.round(Math.min(box.width, box.height) * (window.devicePixelRatio || 1));
    canvas.width = canvas.height = Math.max(side, 200);
    draw();
  }, [draw]);

  // ── Init ────────────────────────────────────────────────
  React.useEffect(() => {
    settle(false);
    scatter();
    resize();
    const ro = new ResizeObserver(resize);
    if (containerRef.current) ro.observe(containerRef.current);
    window.addEventListener("resize", resize);
    return () => { ro.disconnect(); window.removeEventListener("resize", resize); };
  }, [settle, scatter, resize]);

  // ── Animation loop ──────────────────────────────────────
  React.useEffect(() => {
    const loop = (now: number) => {
      rafRef.current = requestAnimationFrame(loop);

      // Always call analyze() to refresh audio features (even if not auto-driving)
      const analyzer = analyzerRef.current;
      if (analyzer && analyzer.isReady()) {
        analyzer.analyze();
      }

      // When audio is playing and auto-mode is on, drive frequency from real audio
      if (isAudioPlaying && autoMode) {
        if (analyzer && analyzer.isReady()) {
          // Update frequency at most every 200ms (avoid jitter)
          if (now - lastFreqUpdateRef.current > 200) {
            const features = analyzer.getLastFeatures();
            if (features && features.isActive && features.dominantPeaks.length > 0) {
              const domFreq = features.dominantPeaks[0].freqHz;
              // Clamp to meaningful range
              const clamped = Math.max(LOW, Math.min(HIGH, domFreq));
              const oldMode = stateRef.current.mode;
              stateRef.current.frequency = clamped;
              stateRef.current.modes = spectrum(stateRef.current.shape, stateRef.current.size);
              stateRef.current.mode = nearestMode(stateRef.current.modes, clamped);

              if (oldMode.name !== stateRef.current.mode.name) {
                buildField();
                setModeName(stateRef.current.mode.name);
                setModeFreq(Math.round(stateRef.current.mode.frequency));
              }
              setFreqSlider(toSlider(clamped));
            }
            lastFreqUpdateRef.current = now;
          }
        }
      }

      // Shake grains (always — the plate vibrates)
      if (stateRef.current.render !== "field") {
        shake();
      }
      draw();
    };
    rafRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafRef.current);
  }, [isAudioPlaying, autoMode, shake, draw, buildField]);

  // ── Handlers ────────────────────────────────────────────
  const onFrequency = (v: number) => {
    const f = fromSlider(v);
    stateRef.current.frequency = f;
    setFreqSlider(v);
    settle(false);
  };

  const onShape = (s: "square" | "circle") => {
    stateRef.current.shape = s;
    setShape(s);
    settle(true);
  };

  const onSize = (v: number) => {
    stateRef.current.size = v / 100;
    setSizeVal(v);
    settle(false);
  };

  const onMix = (v: number) => {
    stateRef.current.mix = v;
    setMixVal(v);
    buildField();
    draw();
  };

  const onGrains = (v: number) => {
    stateRef.current.grains = v;
    setGrainCount(v);
    scatter();
  };

  const onRender = (r: "sand" | "field" | "both") => {
    stateRef.current.render = r;
    setRenderMode(r);
    draw();
  };

  const onStep = (dir: number) => {
    const s = stateRef.current;
    const i = s.modes.indexOf(s.mode);
    const next = s.modes[Math.min(Math.max(i + dir, 0), s.modes.length - 1)];
    s.frequency = next.frequency;
    setFreqSlider(toSlider(next.frequency));
    settle(false);
  };

  return (
    <div className={cn("relative flex flex-col bg-[#0b0b18]", className)}>
      {/* Canvas area */}
      <div ref={containerRef} className="flex-1 min-h-0 flex items-center justify-center relative">
        <canvas ref={canvasRef} className="block max-w-full max-h-full" style={{ aspectRatio: "1" }} />

        {/* Toggle controls button */}
        <button
          onClick={() => setShowControls(v => !v)}
          className="absolute top-2 left-2 rounded-lg bg-white/10 backdrop-blur px-2 py-1 text-[10px] text-white/70 hover:bg-white/20 transition-colors z-10"
        >
          {showControls ? "پنهان کردن تنظیمات" : "نمایش تنظیمات"}
        </button>

        {/* Auto-mode indicator */}
        {isAudioPlaying && autoMode && (
          <div className="absolute top-2 right-2 rounded-full bg-amber-500/20 backdrop-blur border border-amber-400/30 px-2 py-1 text-[10px] text-amber-200 z-10 flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-amber-400 animate-pulse" />
            تشدید از صوت
          </div>
        )}
      </div>

      {/* Controls panel */}
      {showControls && (
        <div className="shrink-0 border-t border-white/10 p-3 space-y-2 bg-[#0b0b18]/90 backdrop-blur">
          {/* Mode info */}
          <div className="flex items-center justify-between">
            <span className="text-xs text-amber-300">
              {shape === "square" ? "صفحه" : "پوسته"} {modeName}
            </span>
            <span className="text-[10px] text-white/50">{modeFreq} Hz</span>
          </div>

          {/* Frequency slider */}
          <div>
            <div className="flex items-center justify-between text-[10px] text-white/50 mb-0.5">
              <span>فرکانس</span>
              <span>{Math.round(fromSlider(freqSlider))} Hz</span>
            </div>
            <input
              type="range" min={0} max={1000} step={1} value={freqSlider}
              onChange={e => onFrequency(+e.target.value)}
              className="w-full h-1 accent-amber-500 cursor-pointer"
            />
          </div>

          {/* Mode step buttons */}
          <div className="flex items-center gap-2">
            <button onClick={() => onStep(-1)}
              className="flex-1 rounded bg-white/5 border border-white/10 py-1 text-xs text-white/70 hover:bg-white/10 transition-colors">→ قبلی</button>
            <span className="text-[10px] text-white/50">مد</span>
            <button onClick={() => onStep(1)}
              className="flex-1 rounded bg-white/5 border border-white/10 py-1 text-xs text-white/70 hover:bg-white/10 transition-colors">بعدی ←</button>
          </div>

          {/* Row: shape + render + auto */}
          <div className="grid grid-cols-3 gap-2">
            <select value={shape} onChange={e => onShape(e.target.value as any)}
              className="bg-white/5 border border-white/10 rounded px-1.5 py-1 text-[10px] text-white/80">
              <option value="square" className="bg-[#0b0b18]">صفحه مربعی</option>
              <option value="circle" className="bg-[#0b0b18]">پوسته دایره‌ای</option>
            </select>
            <select value={renderMode} onChange={e => onRender(e.target.value as any)}
              className="bg-white/5 border border-white/10 rounded px-1.5 py-1 text-[10px] text-white/80">
              <option value="sand" className="bg-[#0b0b18]">شن</option>
              <option value="field" className="bg-[#0b0b18]">موج</option>
              <option value="both" className="bg-[#0b0b18]">هر دو</option>
            </select>
            <button
              onClick={() => setAutoMode(v => !v)}
              className={cn(
                "rounded border px-1.5 py-1 text-[10px] transition-colors",
                autoMode
                  ? "bg-amber-500/20 border-amber-400/30 text-amber-200"
                  : "bg-white/5 border-white/10 text-white/70"
              )}
            >
              {autoMode ? "خودکار: روشن" : "خودکار: خاموش"}
            </button>
          </div>

          {/* Size + Grains + Mix */}
          <div className="grid grid-cols-3 gap-2">
            <div>
              <div className="text-[9px] text-white/40 mb-0.5">اندازه: {sizeVal}cm</div>
              <input type="range" min={10} max={60} step={1} value={sizeVal}
                onChange={e => onSize(+e.target.value)}
                className="w-full h-1 accent-amber-500 cursor-pointer" />
            </div>
            <div>
              <div className="text-[9px] text-white/40 mb-0.5">دانه‌ها: {grainCount.toLocaleString()}</div>
              <input type="range" min={2000} max={40000} step={1000} value={grainCount}
                onChange={e => onGrains(+e.target.value)}
                className="w-full h-1 accent-amber-500 cursor-pointer" />
            </div>
            {shape === "square" ? (
              <div>
                <div className="text-[9px] text-white/40 mb-0.5">ترکیب: {mixVal.toFixed(2)}</div>
                <input type="range" min={-1} max={1} step={0.02} value={mixVal}
                  onChange={e => onMix(+e.target.value)}
                  className="w-full h-1 accent-amber-500 cursor-pointer" />
              </div>
            ) : (
              <button onClick={scatter}
                className="rounded bg-white/5 border border-white/10 py-2 text-[10px] text-white/70 hover:bg-white/10 transition-colors">
                پراکندگی
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
