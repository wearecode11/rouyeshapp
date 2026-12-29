/**
 * CymaticsRenderer — WebGL2 GPU-accelerated 2D Chladni/Cymatics renderer.
 *
 * Renders a 2D top-down view of a vibrating plate with sand particles.
 * Sand accumulates at nodal lines (where displacement ≈ 0) and is
 * displaced from antinodes (where displacement is maximal).
 *
 * This is a REAL audio-driven Chladni simulation — the field is computed
 * from the modal state (which comes from real FFT analysis).
 *
 * Visual style inspired by cymaticsview.com:
 * - 2D top-down view (not 3D)
 * - Dark plate background
 * - Bright sand-like grain particles
 * - Particles form patterns at nodal lines
 * - Particles scattered from antinodes
 * - Minimal, sacred, scientific aesthetic
 */

import type { ModalState } from "./modal-extractor";

export type QualityLevel = "high" | "medium" | "low";

const MAX_MODES = 14;

const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FRAGMENT_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

// ── Audio-driven uniforms ────────────────────────────────────
uniform float u_amplitude;       // 0..1 overall displacement
uniform float u_complexity;      // 0..1 spectral centroid norm
uniform float u_diversity;       // 0..1 spectral spread
uniform float u_excitation;      // 0..1 transient flux
uniform float u_phase;           // 0..2π drifting phase
uniform float u_damping;         // 0..1 viscous damping
uniform float u_time;            // seconds (for subtle life)
uniform vec2  u_resolution;      // canvas px
uniform int   u_modeCount;       // active mode count
uniform vec4  u_modes[${MAX_MODES}]; // (n, m, weight, unused) per mode
uniform float u_quality;         // 0..1 rendering quality

// ── Palette (sacred, minimal, premium) ─────────────────────
// Dark plate with warm golden sand
const vec3 PLATE_DARK    = vec3(0.020, 0.025, 0.030);
const vec3 PLATE_LIGHT   = vec3(0.050, 0.055, 0.065);
const vec3 SAND_BRIGHT   = vec3(0.95, 0.85, 0.60);   // warm gold sand
const vec3 SAND_DIM       = vec3(0.55, 0.45, 0.30);   // darker sand
const vec3 GLOW_COLOR     = vec3(0.40, 0.30, 0.15);   // subtle warm glow

// ── Hash & noise (for sand grain texture) ───────────────────
// High-quality hash for stable grain positions
vec3 hash33(vec3 p) {
  p = vec3(dot(p, vec3(127.1, 311.7, 74.7)),
          dot(p, vec3(269.5, 183.3, 246.1)),
          dot(p, vec3(113.5, 271.9, 124.6)));
  return fract(sin(p) * 43758.5453123);
}

float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float noise2d(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

// ── Chladni field ────────────────────────────────────────────
// F(x,y) = Σ w_i * cos(n_i*π*x) * cos(m_i*π*y)
// Returns signed displacement (-1..1 typically)
float chladniField(vec2 uv) {
  float field = 0.0;
  for (int i = 0; i < ${MAX_MODES}; i++) {
    if (i >= u_modeCount) break;
    vec4 mode = u_modes[i];
    float n = mode.x;
    float m = mode.y;
    float w = mode.z;
    // Map uv (0..1) to centered coords (-1..1)
    vec2 p = (uv - 0.5) * 2.0;
    float term = cos(n * 3.14159265 * p.x) * cos(m * 3.14159265 * p.y);
    field += w * term;
  }
  return field;
}

void main() {
  vec2 uv = v_uv;
  // Aspect-correct so the field isn't stretched
  float aspect = u_resolution.x / u_resolution.y;
  vec2 fieldUv = uv;
  fieldUv.x = (uv.x - 0.5) * aspect + 0.5;

  // ── Sample the field ────────────────────────────────────
  float field = chladniField(fieldUv);
  float absField = abs(field);

  // ── Nodal density: where sand accumulates ───────────────
  // In a real Chladni plate, sand gathers where |field| ≈ 0 (nodal lines).
  // The width of the nodal band depends on amplitude:
  // - High amplitude → sharp, thin nodal lines
  // - Low amplitude → wider, softer nodal regions
  float nodalWidth = mix(0.15, 0.02, u_amplitude);

  // "nodeness" = 1 when |field| is near 0, drops off with distance
  float nodeness = 1.0 - smoothstep(0.0, nodalWidth, absField);

  // Only show sand when there's actual audio energy
  float energyGate = smoothstep(0.01, 0.08, u_amplitude);
  nodeness *= energyGate;

  // ── Sand grain texture ───────────────────────────────────
  // Multiple octaves of noise create a grain-like pattern.
  // The grain scale controls how fine the sand looks.
  float grainScale = mix(120.0, 280.0, u_quality);

  // Use 3D hash with time-based Z offset for subtle grain movement
  // (sand shifts slightly as the field evolves — NOT random animation)
  vec3 grainCoord = vec3(fieldUv * grainScale, u_time * 0.3 + u_phase * 3.0);

  // 3 octaves of value noise for rich grain texture
  float grain1 = noise2d(fieldUv * grainScale + u_phase * 2.0);
  float grain2 = noise2d(fieldUv * grainScale * 2.0 + 17.0 + u_phase);
  float grain3 = noise2d(fieldUv * grainScale * 4.0 + 31.0);
  float grain = mix(grain1, grain2, 0.4);
  grain = mix(grain, grain3, 0.2);

  // ── Sand particle distribution ──────────────────────────
  // Sand particles are brightest where nodeness is high (at nodal lines)
  // and where grain noise is above a threshold (creates particle look).
  //
  // The key insight: sand density = nodeness * grain_threshold
  // This means particles only "appear" near nodal lines, and their
  // distribution within that band is controlled by the grain noise.

  // Threshold creates discrete particle look (higher = fewer, sharper particles)
  float particleThreshold = mix(0.55, 0.40, u_quality);
  float sandParticle = step(particleThreshold, grain);

  // Smooth the particle edges slightly for a more organic look
  float sandSmooth = smoothstep(particleThreshold - 0.08, particleThreshold + 0.02, grain);

  // Final sand density: nodal band × particle distribution
  float sandDensity = nodeness * sandSmooth;

  // Vary sand brightness — some particles are brighter (closer to exact node)
  float sandBrightness = mix(0.6, 1.0, sandSmooth);
  vec3 sandColor = mix(SAND_DIM, SAND_BRIGHT, sandBrightness);

  // ── Plate background ─────────────────────────────────────
  // Subtle radial gradient for depth (darker at edges)
  vec2 toCenter = uv - 0.5;
  float radial = 1.0 - length(toCenter) * 0.8;
  vec3 plateColor = mix(PLATE_DARK, PLATE_LIGHT, clamp(radial, 0.0, 1.0));

  // Very subtle plate texture (so it doesn't look flat)
  float plateNoise = noise2d(uv * 8.0 + u_time * 0.01) * 0.015;
  plateColor += plateNoise;

  // ── Subtle field glow (at antinodes) ─────────────────────
  // A very faint warm glow where the plate is vibrating most.
  // This helps the eye perceive the "energy" of the field.
  float antinodeGlow = smoothstep(0.3, 0.9, absField * u_amplitude);
  antinodeGlow *= energyGate * 0.15;
  plateColor += GLOW_COLOR * antinodeGlow;

  // ── Excitation shimmer ──────────────────────────────────
  // When spectral flux is high (onsets), add a subtle shimmer
  float shimmer = u_excitation * energyGate * 0.1 * grain;
  plateColor += SAND_DIM * shimmer;

  // ── Composite: plate + sand ──────────────────────────────
  vec3 color = plateColor;
  // Add sand particles on top (additive for luminous look)
  color += sandColor * sandDensity;

  // ── Vignette ────────────────────────────────────────────
  float vignette = 1.0 - smoothstep(0.4, 0.9, length(toCenter) * 1.2);
  color *= vignette;

  // ── Silence fade ────────────────────────────────────────
  // When amplitude is near zero (pause/silence), fade everything to dark plate.
  // This ensures the visualization truly "stops" when audio stops.
  float silence = 1.0 - smoothstep(0.0, 0.03, u_amplitude);
  color = mix(color, PLATE_DARK, silence * 0.92);

  // ── Final tone mapping ─────────────────────────────────
  color = color / (1.0 + color * 0.3);
  color = pow(color, vec3(0.92));

  fragColor = vec4(color, 1.0);
}
`;

export class CymaticsRenderer {
  private gl: WebGL2RenderingContext | null = null;
  private program: WebGLProgram | null = null;
  private vao: WebGLVertexArrayObject | null = null;
  private uniforms: { [key: string]: WebGLUniformLocation | null } = {};
  private canvas: HTMLCanvasElement;
  private quality: QualityLevel = "high";
  private dpr: number = 1;
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.init();
  }

  private init(): void {
    const gl = this.canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    if (!gl) {
      throw new Error("WebGL2 not supported. Cymatics requires WebGL2.");
    }
    this.gl = gl;

    // Compile shaders
    const vs = this.compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
    const program = gl.createProgram();
    if (!program) throw new Error("Failed to create WebGL program");
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      const info = gl.getProgramInfoLog(program);
      throw new Error("WebGL program link failed: " + info);
    }
    this.program = program;
    gl.useProgram(program);

    // Full-screen quad
    const vao = gl.createVertexArray();
    if (!vao) throw new Error("Failed to create VAO");
    this.vao = vao;
    gl.bindVertexArray(vao);

    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(
      gl.ARRAY_BUFFER,
      new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]),
      gl.STATIC_DRAW
    );

    const posLoc = gl.getAttribLocation(program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Cache uniform locations
    const uniformNames = [
      "u_amplitude", "u_complexity", "u_diversity", "u_excitation",
      "u_phase", "u_damping", "u_time", "u_resolution", "u_modeCount",
      "u_modes", "u_quality",
    ];
    for (const name of uniformNames) {
      this.uniforms[name] = gl.getUniformLocation(program, name);
    }

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.020, 0.025, 0.030, 1.0);
  }

  private compile(type: number, source: string): WebGLShader {
    const gl = this.gl!;
    const shader = gl.createShader(type);
    if (!shader) throw new Error("Failed to create shader");
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("Shader compile failed: " + info);
    }
    return shader;
  }

  /** Resize the canvas backing store to match its CSS size (with DPR cap). */
  resize(): void {
    if (!this.gl || this.disposed) return;
    const dprCap = this.quality === "high" ? 2 : this.quality === "medium" ? 1.5 : 1;
    this.dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const w = Math.floor(this.canvas.clientWidth * this.dpr);
    const h = Math.floor(this.canvas.clientHeight * this.dpr);
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
      this.gl.viewport(0, 0, w, h);
    }
  }

  setQuality(q: QualityLevel): void {
    this.quality = q;
    this.resize();
  }

  getQuality(): QualityLevel {
    return this.quality;
  }

  /**
   * Render one frame of the Chladni field.
   * All heavy math is in the shader; we only upload small uniforms.
   */
  render(state: ModalState, time: number): void {
    const gl = this.gl;
    if (!gl || this.disposed || !this.program) return;

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    // Upload audio-driven uniforms
    gl.uniform1f(this.uniforms["u_amplitude"], state.amplitude);
    gl.uniform1f(this.uniforms["u_complexity"], state.complexity);
    gl.uniform1f(this.uniforms["u_diversity"], state.diversity);
    gl.uniform1f(this.uniforms["u_excitation"], state.excitation);
    gl.uniform1f(this.uniforms["u_phase"], state.phase);
    gl.uniform1f(this.uniforms["u_damping"], state.damping);
    gl.uniform1f(this.uniforms["u_time"], time);
    gl.uniform2f(this.uniforms["u_resolution"], this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uniforms["u_quality"], this.quality === "high" ? 1.0 : this.quality === "medium" ? 0.6 : 0.3);

    // Upload mode data as vec4 array: (n, m, weight, 0)
    const modeData = new Float32Array(MAX_MODES * 4);
    let count = 0;
    for (let i = 0; i < state.modes.length && i < MAX_MODES; i++) {
      const m = state.modes[i];
      modeData[i * 4] = m.n;
      modeData[i * 4 + 1] = m.m;
      modeData[i * 4 + 2] = m.weight;
      modeData[i * 4 + 3] = 0;
      count++;
    }
    gl.uniform4fv(this.uniforms["u_modes"], modeData);
    gl.uniform1i(this.uniforms["u_modeCount"], count);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  /** Quick capability check — returns null if WebGL2 is available. */
  static checkSupport(): string | null {
    try {
      const test = document.createElement("canvas");
      const gl = test.getContext("webgl2");
      if (!gl) return "WebGL2 is not supported in this browser.";
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    if (!gl) return;
    try {
      if (this.program) gl.deleteProgram(this.program);
      if (this.vao) gl.deleteVertexArray(this.vao);
    } catch {}
    this.gl = null;
    this.program = null;
    this.vao = null;
  }
}
