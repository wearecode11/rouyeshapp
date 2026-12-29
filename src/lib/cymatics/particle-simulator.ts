/**
 * ParticleCymatics — GPU-accelerated real-time particle-based Cymatics simulation.
 *
 * Pipeline:
 *   Real Audio → FFT → Audio Features → Circular Membrane Mode Weights
 *   → Bessel Wave Field → Particle Forces → 20k–100k Individual Grains
 *   → Particles Migrate & Settle at Nodal Lines → Real Cymatics Pattern
 *
 * This is NOT a shader visualization. It's a physical particle simulation:
 * - Each grain has independent position (x, y) and velocity (vx, vy)
 * - Grains are pushed toward nodal lines (where wave field ≈ 0) by gradient force
 * - Grains are shaken away from antinodes (where |field| is high) by vibration
 * - Grains accumulate at nodes over time → pattern forms gradually
 * - When audio pauses, excitation → 0, particles settle
 * - When audio frequency changes, mode weights shift, particles migrate
 *
 * Circular membrane modes use Bessel functions:
 *   F(r, θ) = Σ w_i * J_n(k_i * r) * cos(n * θ)
 * where k_i are Bessel zeros and r is normalized to [0, 1].
 */

import type { ModalState } from "./modal-extractor";

export type QualityLevel = "high" | "medium" | "low";

// Bessel zeros for circular membrane modes
// Each entry: { n: angular mode, m: radial mode, k: m-th zero of J_n }
const BESSEL_MODES: Array<{ n: number; k: number }> = [
  { n: 0, k: 2.4048255577 },  // (0,1) — fundamental, single circle
  { n: 1, k: 3.8317059702 },  // (1,1) — one diametric line
  { n: 2, k: 5.1356223018 },  // (2,1) — two diametric lines (cross)
  { n: 0, k: 5.5200781103 },  // (0,2) — two concentric rings
  { n: 3, k: 6.3801559861 },  // (3,1) — three diametric lines
  { n: 1, k: 7.0155866698 },  // (1,2)
  { n: 4, k: 7.5883424470 },  // (4,1) — four lines
  { n: 2, k: 8.4172485826 },  // (2,2)
  { n: 0, k: 8.6537279129 },  // (0,3) — three rings
  { n: 3, k: 9.7610221296 },  // (3,2)
  { n: 1, k: 10.1734681350 }, // (1,3)
  { n: 5, k: 8.771485 },      // (5,1) — five lines
];

const MAX_MODES = 12;

// ── Shaders ───────────────────────────────────────────────────

const UPDATE_FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform sampler2D u_particles;
uniform vec2 u_texSize;
uniform float u_dt;
uniform float u_amplitude;
uniform float u_excitation;
uniform int u_modeCount;
uniform vec4 u_modes[${MAX_MODES}]; // (n, k, weight, 0)
uniform float u_plateRadius;
uniform float u_time;

out vec4 fragColor;

// ── Bessel function approximations ──────────────────────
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

// Bessel J_n for n >= 2 using recurrence: J_{n+1} = (2n/x) * J_n - J_{n-1}
float besselJn(int n, float x) {
  if (n <= 0) return besselJ0(x);
  if (n == 1) return besselJ1(x);
  
  // Recurrence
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

// Hash for small jitter
float hash(vec2 p) {
  p = fract(p * vec2(443.897, 441.423));
  p += dot(p, p.yx + 19.19);
  return fract((p.x + p.y) * p.x);
}

void main() {
  vec4 particle = texelFetch(u_particles, ivec2(gl_FragCoord.xy), 0);
  vec2 pos = particle.xy;
  vec2 vel = particle.zw;

  // Convert to polar coordinates (relative to plate center)
  float r = length(pos);
  float theta = atan(pos.y, pos.x);

  // Boundary: keep particles inside circular plate
  if (r > u_plateRadius) {
    pos *= u_plateRadius / max(r, 0.001);
    r = u_plateRadius;
    // Reflect velocity off boundary
    vec2 normal = pos / max(r, 0.001);
    float vn = dot(vel, normal);
    if (vn > 0.0) {
      vel -= 2.0 * vn * normal;
      vel *= 0.3; // energy loss on collision
    }
  }

  // ── Compute wave field and its gradient ───────────────
  float field = 0.0;
  float dF_dr = 0.0;
  float dF_dtheta = 0.0;

  for (int i = 0; i < ${MAX_MODES}; i++) {
    if (i >= u_modeCount) break;
    vec4 mode = u_modes[i];
    float n = mode.x;
    float k = mode.y;
    float w = mode.z;

    float kr = k * r;
    float Jn = besselJn(int(n), kr);
    float cosNTheta = cos(n * theta);

    field += w * Jn * cosNTheta;

    // Derivative: d/dr[J_n(k*r)] = k * J_n'(k*r)
    // J_n'(x) = (J_{n-1}(x) - J_{n+1}(x)) / 2  OR  J_n'(x) = J_{n-1}(x) - (n/x)*J_n(x)
    float Jn_deriv;
    if (n < 0.5) {
      // n=0: J0' = -J1
      Jn_deriv = -besselJ1(kr);
    } else {
      // J_n'(x) = J_{n-1}(x) - (n/x) * J_n(x)
      int nInt = int(n + 0.5);
      float Jn_minus_1 = besselJn(nInt - 1, kr);
      Jn_deriv = Jn_minus_1 - (n / max(kr, 0.001)) * Jn;
    }

    dF_dr += w * k * Jn_deriv * cosNTheta;
    dF_dtheta += w * Jn * (-n * sin(n * theta));
  }

  // Convert polar gradient to Cartesian
  // ∂F/∂x = ∂F/∂r * cos(θ) - (∂F/∂θ / r) * sin(θ)
  // ∂F/∂y = ∂F/∂r * sin(θ) + (∂F/∂θ / r) * cos(θ)
  float invR = 1.0 / max(r, 0.001);
  vec2 grad = vec2(
    dF_dr * cos(theta) - dF_dtheta * invR * sin(theta),
    dF_dr * sin(theta) + dF_dtheta * invR * cos(theta)
  );

  // ── Particle forces ────────────────────────────────────
  // Force 1: Push toward nodal lines (where |field| ≈ 0)
  // The gradient of |field| points away from nodes (toward antinodes).
  // So force = -|field| * grad to push particles toward nodes.
  // Stronger when amplitude is high (plate vibrates more).
  vec2 nodalForce = -field * grad * u_amplitude * 3.0;

  // Force 2: Vibration jitter — particles on antinodes get shaken
  // This is the physical mechanism: vibrating plate bounces sand off antinodes.
  float vibration = abs(field) * u_amplitude * u_excitation;
  vec2 jitter = vec2(
    hash(pos * 100.0 + u_time) - 0.5,
    hash(pos * 100.0 + u_time + 17.0) - 0.5
  ) * vibration * 0.15;

  // Force 3: Slight inward drift (gravity-like, keeps particles on plate)
  vec2 inward = -pos * 0.02 * u_amplitude;

  vec2 totalForce = nodalForce + jitter + inward;

  // ── Update velocity ────────────────────────────────────
  // Damping (viscosity of sand on plate)
  float damping = 3.0 + 2.0 * (1.0 - u_amplitude); // more damping when quiet
  vel *= max(0.0, 1.0 - damping * u_dt);

  vel += totalForce * u_dt;

  // Speed limit
  float speed = length(vel);
  float maxSpeed = 0.3;
  if (speed > maxSpeed) {
    vel *= maxSpeed / speed;
  }

  // When amplitude is very low (silence), add extra damping to settle
  if (u_amplitude < 0.02) {
    vel *= 0.9;
  }

  // ── Update position ────────────────────────────────────
  pos += vel * u_dt;

  // Re-check boundary after position update
  r = length(pos);
  if (r > u_plateRadius) {
    pos *= u_plateRadius / r;
  }

  fragColor = vec4(pos, vel);
}
`;

const RENDER_VERTEX_SHADER = `#version 300 es
precision highp float;

uniform sampler2D u_particles;
uniform vec2 u_texSize;
uniform float u_pointSize;
uniform float u_amplitude;

void main() {
  int idx = gl_VertexID;
  int tx = idx % int(u_texSize.x);
  int ty = idx / int(u_texSize.x);
  vec2 uv = (vec2(float(tx), float(ty)) + 0.5) / u_texSize;

  vec4 particle = texture(u_particles, uv);
  vec2 pos = particle.xy;
  vec2 vel = particle.zw;

  gl_Position = vec4(pos, 0.0, 1.0);
  
  // Point size varies: settled particles (low speed) are slightly larger
  float speed = length(vel);
  gl_PointSize = u_pointSize * (1.0 + 0.3 * (1.0 - min(speed * 5.0, 1.0)));
}
`;

const RENDER_FRAGMENT_SHADER = `#version 300 es
precision highp float;

uniform float u_amplitude;
uniform vec3 u_sandColor;
uniform vec3 u_sandBright;

out vec4 fragColor;

void main() {
  vec2 coord = gl_PointCoord - vec2(0.5);
  float dist = length(coord);
  if (dist > 0.5) discard;

  // Soft circular particle with slight glow
  float alpha = 1.0 - smoothstep(0.2, 0.5, dist);
  
  // Color: brighter when settled (low velocity = near node)
  vec3 color = mix(u_sandBright, u_sandColor, smoothstep(0.0, 1.0, u_amplitude * 0.5));
  
  fragColor = vec4(color, alpha * 0.85);
}
`;

// ── Background plate shader ────────────────────────────────────

const PLATE_VERTEX = `#version 300 es
in vec2 a_position;
out vec2 v_uv;
void main() {
  v_uv = a_position * 0.5 + 0.5;
  gl_Position = vec4(a_position, 0.0, 1.0);
}
`;

const PLATE_FRAGMENT = `#version 300 es
precision highp float;
in vec2 v_uv;
out vec4 fragColor;
uniform float u_amplitude;
uniform float u_time;

void main() {
  vec2 uv = v_uv - 0.5;
  float r = length(uv);
  
  // Dark circular plate background
  vec3 plateDark = vec3(0.020, 0.025, 0.030);
  vec3 plateLight = vec3(0.045, 0.050, 0.060);
  
  // Radial gradient: brighter at center, darker at edges
  vec3 color = mix(plateLight, plateDark, smoothstep(0.0, 0.5, r));
  
  // Subtle warm glow when active
  float glow = u_amplitude * 0.05 * (1.0 - smoothstep(0.0, 0.5, r));
  color += vec3(0.15, 0.10, 0.05) * glow;
  
  // Vignette outside plate
  color *= smoothstep(0.55, 0.45, r);
  
  fragColor = vec4(color, 1.0);
}
`;

// ── ParticleCymatics class ────────────────────────────────────

export class ParticleCymatics {
  private gl: WebGL2RenderingContext;
  private canvas: HTMLCanvasElement;

  // Programs
  private updateProgram: WebGLProgram;
  private renderProgram: WebGLProgram;
  private plateProgram: WebGLProgram;

  // Particle textures (ping-pong)
  private textures: [WebGLTexture, WebGLTexture];
  private currentTexture: 0 | 1 = 0;
  private texWidth: number;
  private texHeight: number;
  private particleCount: number;

  // Framebuffer for update pass
  private fbo: WebGLFramebuffer;

  // VAOs
  private quadVAO: WebGLVertexArrayObject;
  private particleVAO: WebGLVertexArrayObject;

  // Uniform locations
  private updateUniforms: Record<string, WebGLUniformLocation | null> = {};
  private renderUniforms: Record<string, WebGLUniformLocation | null> = {};
  private plateUniforms: Record<string, WebGLUniformLocation | null> = {};

  private quality: QualityLevel = "high";
  private disposed = false;
  private initialized = false;
  private firstFrame = true;
  private _fboWarned = false;
  private _plateChecked = false;
  private _particleChecked = false;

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

    // Enable float texture rendering (required for particle simulation)
    gl.getExtension("EXT_color_buffer_float");

    // Compile programs
    this.updateProgram = this.createProgram(PLATE_VERTEX, UPDATE_FRAGMENT_SHADER);
    this.renderProgram = this.createProgram(RENDER_VERTEX_SHADER, RENDER_FRAGMENT_SHADER);
    this.plateProgram = this.createProgram(PLATE_VERTEX, PLATE_FRAGMENT);

    // Setup full-screen quad VAO (for update + plate passes)
    this.quadVAO = gl.createVertexArray()!;
    gl.bindVertexArray(this.quadVAO);
    const quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, -1, 1, 1, -1, 1, 1]), gl.STATIC_DRAW);
    const platePosLoc = gl.getAttribLocation(this.plateProgram, "a_position");
    const updatePosLoc = gl.getAttribLocation(this.updateProgram, "a_position");
    gl.enableVertexAttribArray(platePosLoc);
    gl.vertexAttribPointer(platePosLoc, 2, gl.FLOAT, false, 0, 0);
    if (updatePosLoc !== platePosLoc) {
      gl.enableVertexAttribArray(updatePosLoc);
      gl.vertexAttribPointer(updatePosLoc, 2, gl.FLOAT, false, 0, 0);
    }

    // Particle VAO (no attributes — uses gl_VertexID)
    this.particleVAO = gl.createVertexArray()!;

    // Framebuffer
    this.fbo = gl.createFramebuffer()!;

    // Cache uniform locations
    const updateNames = ["u_particles", "u_texSize", "u_dt", "u_amplitude", "u_excitation", "u_modeCount", "u_modes", "u_plateRadius", "u_time"];
    for (const n of updateNames) {
      this.updateUniforms[n] = gl.getUniformLocation(this.updateProgram, n);
    }
    const renderNames = ["u_particles", "u_texSize", "u_pointSize", "u_amplitude", "u_sandColor", "u_sandBright"];
    for (const n of renderNames) {
      this.renderUniforms[n] = gl.getUniformLocation(this.renderProgram, n);
    }
    const plateNames = ["u_amplitude", "u_time"];
    for (const n of plateNames) {
      this.plateUniforms[n] = gl.getUniformLocation(this.plateProgram, n);
    }

    this.setQuality("high");
  }

  private createProgram(vsSource: string, fsSource: string): WebGLProgram {
    const gl = this.gl;
    const vs = this.compile(gl.VERTEX_SHADER, vsSource);
    const fs = this.compile(gl.FRAGMENT_SHADER, fsSource);
    const program = gl.createProgram()!;
    gl.attachShader(program, vs);
    gl.attachShader(program, fs);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      throw new Error("Program link failed: " + gl.getProgramInfoLog(program));
    }
    return program;
  }

  private compile(type: number, source: string): WebGLShader {
    const gl = this.gl;
    const shader = gl.createShader(type)!;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const info = gl.getShaderInfoLog(shader);
      gl.deleteShader(shader);
      throw new Error("Shader compile error: " + info);
    }
    return shader;
  }

  /** Create particle textures with random initial positions inside the plate circle */
  private createParticles(count: number): void {
    const gl = this.gl;
    // Texture dimensions (square-ish)
    const side = Math.ceil(Math.sqrt(count));
    this.texWidth = side;
    this.texHeight = Math.ceil(count / side);
    this.particleCount = side * side; // actual particle count (may be slightly more than requested)

    const data = new Float32Array(this.texWidth * this.texHeight * 4);
    for (let i = 0; i < this.particleCount; i++) {
      // Random position within a circle of radius 0.9
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.9;
      data[i * 4] = Math.cos(angle) * r;     // x
      data[i * 4 + 1] = Math.sin(angle) * r; // y
      data[i * 4 + 2] = 0;                   // vx
      data[i * 4 + 3] = 0;                   // vy
    }

    this.textures = [gl.createTexture()!, gl.createTexture()!];
    for (const tex of this.textures) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, this.texWidth, this.texHeight, 0, gl.RGBA, gl.FLOAT, data);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    this.initialized = true;
  }

  setQuality(q: QualityLevel): void {
    this.quality = q;
    const counts: Record<QualityLevel, number> = { high: 50000, medium: 20000, low: 8000 };
    this.createParticles(counts[q]);
    this.resize();
  }

  getQuality(): QualityLevel {
    return this.quality;
  }

  getParticleCount(): number {
    return this.particleCount;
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
    }
  }

  /** Reset particles to random positions (called on surah/reciter change) */
  reset(): void {
    if (!this.initialized) return;
    const data = new Float32Array(this.texWidth * this.texHeight * 4);
    for (let i = 0; i < this.particleCount; i++) {
      const angle = Math.random() * Math.PI * 2;
      const r = Math.sqrt(Math.random()) * 0.9;
      data[i * 4] = Math.cos(angle) * r;
      data[i * 4 + 1] = Math.sin(angle) * r;
      data[i * 4 + 2] = 0;
      data[i * 4 + 3] = 0;
    }
    const gl = this.gl;
    for (const tex of this.textures) {
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, this.texWidth, this.texHeight, gl.RGBA, gl.FLOAT, data);
    }
    this.firstFrame = true;
  }

  /**
   * Update particle simulation + render one frame.
   * 
   * 1. Update pass: fragment shader reads current particle texture, computes forces, writes new positions
   * 2. Render pass: vertex shader reads positions, draws point sprites
   * 3. Plate background
   */
  render(state: ModalState, time: number): void {
    if (this.disposed || !this.initialized) return;
    const gl = this.gl;
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);
    gl.clearColor(0.020, 0.025, 0.030, 1.0);
    gl.clear(gl.COLOR_BUFFER_BIT);

    // ── 1. Update particles ──────────────────────────────
    const src = this.textures[this.currentTexture];
    const dst = this.textures[this.currentTexture === 0 ? 1 : 0];

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, dst, 0);
    gl.viewport(0, 0, this.texWidth, this.texHeight);

    gl.useProgram(this.updateProgram);
    gl.bindVertexArray(this.quadVAO);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, src);
    gl.uniform1i(this.updateUniforms["u_particles"], 0);
    gl.uniform2f(this.updateUniforms["u_texSize"], this.texWidth, this.texHeight);
    gl.uniform1f(this.updateUniforms["u_dt"], 0.016); // ~60fps
    gl.uniform1f(this.updateUniforms["u_amplitude"], state.amplitude);
    gl.uniform1f(this.updateUniforms["u_excitation"], state.excitation);
    gl.uniform1f(this.updateUniforms["u_plateRadius"], 0.95);
    gl.uniform1f(this.updateUniforms["u_time"], time);

    // Upload mode data
    const modeData = new Float32Array(MAX_MODES * 4);
    let count = 0;
    for (let i = 0; i < state.modes.length && i < MAX_MODES; i++) {
      const m = state.modes[i];
      const bm = BESSEL_MODES[i] ?? BESSEL_MODES[0];
      modeData[i * 4] = bm.n;
      modeData[i * 4 + 1] = bm.k;
      modeData[i * 4 + 2] = m.weight;
      modeData[i * 4 + 3] = 0;
      count++;
    }
    gl.uniform4fv(this.updateUniforms["u_modes"], modeData);
    gl.uniform1i(this.updateUniforms["u_modeCount"], count);

    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Check FBO completeness (debug)
    const fboStatus = gl.checkFramebufferStatus(gl.FRAMEBUFFER);
    if (fboStatus !== gl.FRAMEBUFFER_COMPLETE && !this._fboWarned) {
      console.warn("[Cymatics] FBO incomplete:", fboStatus === gl.FRAMEBUFFER_INCOMPLETE_ATTACHMENT ? "INCOMPLETE_ATTACHMENT" : "OTHER");
      this._fboWarned = true;
    }

    // Swap textures
    this.currentTexture = this.currentTexture === 0 ? 1 : 0;
    this.firstFrame = false;

    // ── 2. Render plate background ────────────────────────
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, this.canvas.width, this.canvas.height);

    gl.useProgram(this.plateProgram);
    gl.bindVertexArray(this.quadVAO);
    gl.uniform1f(this.plateUniforms["u_amplitude"], state.amplitude);
    gl.uniform1f(this.plateUniforms["u_time"], time);
    gl.drawArrays(gl.TRIANGLES, 0, 6);

    // Check plate render
    if (!this._plateChecked) {
      const px = new Uint8Array(4);
      gl.readPixels(Math.floor(this.canvas.width / 2), Math.floor(this.canvas.height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      console.log("[Cymatics] Plate pixel at center:", px[0], px[1], px[2]);
      this._plateChecked = true;
    }

    // ── 3. Render particles ───────────────────────────────
    const currentTex = this.textures[this.currentTexture];
    gl.useProgram(this.renderProgram);
    gl.bindVertexArray(this.particleVAO);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, currentTex);
    gl.uniform1i(this.renderUniforms["u_particles"], 0);
    gl.uniform2f(this.renderUniforms["u_texSize"], this.texWidth, this.texHeight);
    gl.uniform1f(this.renderUniforms["u_amplitude"], state.amplitude);
    
    const pointSize = this.quality === "high" ? 4.0 : this.quality === "medium" ? 5.0 : 6.0;
    gl.uniform1f(this.renderUniforms["u_pointSize"], pointSize);
    
    // Sand colors (warm gold)
    gl.uniform3f(this.renderUniforms["u_sandColor"], 0.65, 0.50, 0.25);
    gl.uniform3f(this.renderUniforms["u_sandBright"], 0.95, 0.82, 0.55);

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    gl.drawArrays(gl.POINTS, 0, this.particleCount);
    gl.disable(gl.BLEND);
    gl.flush();

    // Debug: check if particles rendered
    if (!this._particleChecked) {
      const px = new Uint8Array(4);
      gl.readPixels(Math.floor(this.canvas.width / 2), Math.floor(this.canvas.height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      console.log("[Cymatics] After particles, center pixel:", px[0], px[1], px[2], "count:", this.particleCount, "texSize:", this.texWidth, "x", this.texHeight);
      this._particleChecked = true;
    }
  }

  static checkSupport(): string | null {
    try {
      const test = document.createElement("canvas");
      const gl = test.getContext("webgl2");
      if (!gl) return "WebGL2 is not supported in this browser.";
      // Check for float texture support
      if (!gl.getExtension("EXT_color_buffer_float")) {
        return "Float textures not supported (required for particle simulation).";
      }
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    const gl = this.gl;
    try {
      gl.deleteProgram(this.updateProgram);
      gl.deleteProgram(this.renderProgram);
      gl.deleteProgram(this.plateProgram);
      gl.deleteVertexArray(this.quadVAO);
      gl.deleteVertexArray(this.particleVAO);
      gl.deleteFramebuffer(this.fbo);
      if (this.textures) {
        gl.deleteTexture(this.textures[0]);
        gl.deleteTexture(this.textures[1]);
      }
    } catch {}
  }
}
