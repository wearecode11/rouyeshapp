/**
 * FieldRenderer — WebGL2 renderer for a physically-based circular membrane
 * resonance field.
 *
 * The shader evaluates the actual wave equation:
 *   u(r,θ,t) = Σ A_i × J_n(k_i·r) × cos(n_i·θ) × cos(ω_i·t + φ_i)
 *
 * The visible pattern EMERGES from interference of the excited modes.
 * No predefined patterns. No pattern selection. The geometry is a
 * direct mathematical consequence of the physical simulation.
 *
 * Visual layers (all derived from the same field):
 * 1. Surface displacement: |u(r,θ,t)| — shows instantaneous wave structure
 * 2. Time-averaged energy: <u²> — shows stable nodal/antinodal structure
 * 3. Fine grain texture: modulated by field — powder-like density
 * 4. Dark plate background with subtle radial gradient
 */

import type { ModalExcitation, EIGEN_MODES } from "./resonance-engine";

export type QualityLevel = "high" | "medium" | "low";

const MAX_MODES = 16;

const VERTEX_SHADER = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const FIELD_SHADER = `#version 300 es
precision highp float;

in vec2 v_uv;
out vec4 fragColor;

// ── Mode data ───────────────────────────────────────────────
uniform int u_modeCount;
uniform vec4 u_modes[${MAX_MODES}]; // (n, k, amplitude, omega)
uniform vec4 u_modes2[${MAX_MODES}]; // (phase, 0, 0, 0)
uniform float u_time;
uniform float u_energy;
uniform vec2 u_resolution;
uniform float u_quality;

// ── Bessel function approximations ─────────────────────────
float besselJ0(float x) {
  x = abs(x);
  if (x < 8.0) {
    float y = x * x;
    float ans1 = 57568490.0 + y * (-13362590.0 + y * (651619.6
      + y * (-11214.42 + y * (77.39233 + y * (-0.1849052)))));
    float ans2 = 57568490.0 + y * (1029533.0 + y * (9494.681
      + y * (59.27265 + y * (0.2678533 + y * 0.0000001))));
    return ans1 / ans2;
  } else {
    float z = 8.0 / x;
    float y = z * z;
    float xx = x - 0.78539816;
    float ans1 = 1.0 + y * (-0.0010986 + y * (0.00002735
      + y * (-0.000002073 + y * 0.000000209)));
    float ans2 = -0.015625 + y * (0.00014305
      + y * (-0.000006911 + y * (0.000007621 - y * 0.000000935)));
    return sqrt(0.63661977 / x) * (cos(xx) * ans1 - z * sin(xx) * ans2);
  }
}

float besselJ1(float x) {
  float ax = abs(x);
  float sign = x < 0.0 ? -1.0 : 1.0;
  if (ax < 8.0) {
    float y = x * x;
    float ans1 = x * (72362614.0 + y * (-7895059.0 + y * (2423968.0
      + y * (-29726.0 + y * (157.04 + y * (-0.03016))))));
    float ans2 = 144725228.0 + y * (2300535.0 + y * (18583.0
      + y * (99.447 + y * (0.37699 + y * 0.0000001))));
    return sign * ans1 / ans2;
  } else {
    float z = 8.0 / ax;
    float y = z * z;
    float xx = ax - 2.3561944;
    float ans1 = 1.0 + y * (0.001831 + y * (-0.00003516
      + y * (0.000002457 + y * (-0.000000240))));
    float ans2 = 0.046875 + y * (-0.0002002
      + y * (0.000008449 + y * (-0.000000882 + y * 0.0000001058)));
    return sign * sqrt(0.63661977 / ax) * (cos(xx) * ans1 - z * sin(xx) * ans2);
  }
}

float besselJn(int n, float x) {
  if (n <= 0) return besselJ0(x);
  if (n == 1) return besselJ1(x);
  float jPrev = besselJ0(x);
  float jCurr = besselJ1(x);
  float jNext = 0.0;
  for (int i = 1; i < 20; i++) {
    if (i >= n) break;
    jNext = (2.0 * float(i) / max(x, 0.001)) * jCurr - jPrev;
    jPrev = jCurr;
    jCurr = jNext;
  }
  return jCurr;
}

// Hash for grain texture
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

void main() {
  vec2 uv = v_uv;
  float aspect = u_resolution.x / u_resolution.y;

  // Center coordinates and apply aspect ratio
  vec2 centered = (uv - 0.5);
  centered.x *= aspect;

  // Polar coordinates on the circular plate
  float r = length(centered) * 2.0; // normalize to [0, ~1] for plate
  float theta = atan(centered.y, centered.x);

  // Outside the plate — dark background
  float plateRadius = 0.95;
  if (r > plateRadius) {
    // Subtle dark background with vignette
    vec3 bgColor = vec3(0.015, 0.018, 0.022);
    float vignette = 1.0 - smoothstep(plateRadius, plateRadius + 0.3, r);
    bgColor *= vignette;
    fragColor = vec4(bgColor, 1.0);
    return;
  }

  // Normalize r to [0, 1] for Bessel evaluation
  float rn = r / plateRadius;

  // ── Evaluate the wave field u(r,θ,t) ───────────────────
  // u = Σ A_i × J_n(k_i × r) × cos(n_i × θ) × cos(ω_i × t + φ_i)
  float field = 0.0;
  float fieldSquared = 0.0; // for time-averaged energy estimate

  for (int i = 0; i < ${MAX_MODES}; i++) {
    if (i >= u_modeCount) break;
    vec4 mode = u_modes[i];
    float n = mode.x;
    float k = mode.y;
    float amp = mode.z;
    float omega = mode.w;
    float phase = u_modes2[i].x;

    // Bessel function evaluated at k × r
    float kr = k * rn;
    float Jn = besselJn(int(n), kr);

    // Angular part
    float angular = cos(n * theta);

    // Temporal part — each mode oscillates at its eigenfrequency
    float temporal = cos(omega * u_time + phase);

    // Mode contribution
    float contribution = amp * Jn * angular * temporal;
    field += contribution;
    fieldSquared += amp * amp * Jn * Jn * angular * angular * 0.5; // <cos²> = 0.5
  }

  // ── Compute visual quantities from the field ───────────
  float absField = abs(field);
  float energy = sqrt(fieldSquared);

  // Surface displacement: bright at antinodes (high |u|), dark at nodes (|u|≈0)
  float displacement = absField * u_energy;

  // Time-averaged nodal structure (stable pattern)
  // This is where the geometry lives — between nodes and antinodes
  float nodalStructure = energy * u_energy;

  // ── Grain texture (fine powder) ────────────────────────
  // Sand density: high at nodes (low displacement), low at antinodes
  // This is the PHYSICAL mechanism of cymatics — powder collects where
  // the surface is still (nodes) and is shaken off where it vibrates.
  float grainScale = mix(60.0, 150.0, u_quality);
  float grain = noise2d(centered * grainScale + u_time * 0.1);

  // Sand accumulates where displacement is low (nodes)
  // and is absent where displacement is high (antinodes)
  float sandDensity = (1.0 - smoothstep(0.0, 0.15, displacement * 2.0)) * u_energy;
  sandDensity *= smoothstep(0.35, 0.55, grain); // grain-like distribution
  // Only show sand when there's enough energy to form a pattern
  sandDensity *= smoothstep(0.02, 0.08, u_energy);

  // ── Color composition ──────────────────────────────────
  // Plate background: dark, subtle
  vec3 plateDark = vec3(0.025, 0.028, 0.032);
  vec3 plateLight = vec3(0.045, 0.048, 0.055);
  vec3 color = mix(plateLight, plateDark, smoothstep(0.0, 1.0, rn));

  // Subtle warm glow at antinodes (displacement)
  vec3 antinodeGlow = vec3(0.20, 0.14, 0.06);
  color += antinodeGlow * displacement * 0.6;

  // Nodal structure (subtle, warm)
  vec3 nodeColor = vec3(0.15, 0.10, 0.04);
  color += nodeColor * nodalStructure * 0.3;

  // Sand/powder layer (bright, warm gold)
  vec3 sandColor = vec3(0.75, 0.62, 0.35);
  vec3 sandBright = vec3(0.92, 0.80, 0.52);
  vec3 sand = mix(sandColor, sandBright, grain);
  color += sand * sandDensity * 0.8;

  // ── Edge effects ────────────────────────────────────────
  // Soft fade at plate edge
  float edgeFade = 1.0 - smoothstep(plateRadius * 0.9, plateRadius, r);
  color *= 0.5 + 0.5 * edgeFade;

  // ── Silence handling ──────────────────────────────────
  // When energy is near zero, fade to dark plate
  float silence = 1.0 - smoothstep(0.0, 0.02, u_energy);
  color = mix(color, plateDark, silence * 0.9);

  // ── Tone mapping ───────────────────────────────────────
  color = color / (1.0 + color * 0.3);

  fragColor = vec4(color, 1.0);
}
`;

export class FieldRenderer {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;
  private program: WebGLProgram;
  private vao: WebGLVertexArrayObject;
  private uniforms: Record<string, WebGLUniformLocation | null> = {};
  private quality: QualityLevel = "high";
  private disposed = false;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const gl = canvas.getContext("webgl2", {
      antialias: false,
      alpha: false,
      premultipliedAlpha: false,
      preserveDrawingBuffer: true,
      powerPreference: "high-performance",
    });
    if (!gl) throw new Error("WebGL2 not supported");
    this.gl = gl;

    // Compile shader
    const vs = this.compile(gl.VERTEX_SHADER, VERTEX_SHADER);
    const fs = this.compile(gl.FRAGMENT_SHADER, FIELD_SHADER);
    this.program = gl.createProgram()!;
    gl.attachShader(this.program, vs);
    gl.attachShader(this.program, fs);
    gl.linkProgram(this.program);
    if (!gl.getProgramParameter(this.program, gl.LINK_STATUS)) {
      throw new Error("Program link failed: " + gl.getProgramInfoLog(this.program));
    }

    // Setup full-screen quad
    this.vao = gl.createVertexArray()!;
    gl.bindVertexArray(this.vao);
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const posLoc = gl.getAttribLocation(this.program, "a_position");
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);

    // Cache uniform locations
    const names = ["u_modeCount", "u_modes", "u_modes2", "u_time", "u_energy", "u_resolution", "u_quality"];
    for (const n of names) {
      this.uniforms[n] = gl.getUniformLocation(this.program, n);
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.015, 0.018, 0.022, 1.0);
  }

  private compile(type: number, source: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("Shader compile failed: " + info);
    }
    return shader;
  }

  resize(): void {
    if (this.disposed) return;
    const dprCap = this.quality === "high" ? 2 : this.quality === "medium" ? 1.5 : 1;
    const dpr = Math.min(window.devicePixelRatio || 1, dprCap);
    const w = Math.floor(this.canvas.clientWidth * dpr);
    const h = Math.floor(this.canvas.clientHeight * dpr);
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
   * Render one frame of the resonance field.
   * The shader evaluates the Bessel eigenmode field at every pixel.
   * The visible pattern emerges from interference of excited modes.
   */
  render(excitation: ModalExcitation, eigenModes: any[]): void {
    if (this.disposed) return;
    const gl = this.gl;

    gl.useProgram(this.program);
    gl.bindVertexArray(this.vao);

    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // Upload mode data
    const modeData = new Float32Array(MAX_MODES * 4);
    const modeData2 = new Float32Array(MAX_MODES * 4);
    let count = 0;
    for (let i = 0; i < eigenModes.length && i < MAX_MODES; i++) {
      const mode = eigenModes[i];
      const amp = excitation.amplitudes[i] || 0;
      modeData[i * 4] = mode.n;
      modeData[i * 4 + 1] = mode.k;
      modeData[i * 4 + 2] = amp;
      modeData[i * 4 + 3] = mode.omega;
      modeData2[i * 4] = excitation.phases[i] || 0;
      count++;
    }

    gl.uniform1i(this.uniforms["u_modeCount"], count);
    gl.uniform4fv(this.uniforms["u_modes"], modeData);
    gl.uniform4fv(this.uniforms["u_modes2"], modeData2);
    gl.uniform1f(this.uniforms["u_time"], excitation.time);
    gl.uniform1f(this.uniforms["u_energy"], excitation.totalEnergy);
    gl.uniform2f(this.uniforms["u_resolution"], this.canvas.width, this.canvas.height);
    gl.uniform1f(this.uniforms["u_quality"], this.quality === "high" ? 1.0 : this.quality === "medium" ? 0.6 : 0.3);

    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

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
    try {
      this.gl.deleteProgram(this.program);
      this.gl.deleteVertexArray(this.vao);
    } catch {}
  }
}
