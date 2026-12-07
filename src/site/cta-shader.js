// Pixel-art swimming pool for the landing page's closing section.
//
// Water: a real 2D wave simulation on the pool's pixel grid (CPU, a few thousand cells), so
// ripples spread, bounce off the pool walls and cross each other. Your cursor trails through it
// like a hand (a wake while moving, a gentle ripple at rest, a splash on click), and a light
// breeze drops the occasional small ripple on its own.
//
// Shading (WebGL): the wave heights bend the floor (refraction), focus light where waves
// converge (moving caustics) and catch the fixed sun as white glints. Pool tiles, lane lines,
// a shallow and a deep end, and tiled stone edges down the left and right sides. Rendered at low resolution,
// quantised to a small palette with ordered dithering, scaled up with hard edges.
//
// Renders only while on screen; a still pool for reduced motion; falls back to the CSS
// gradient when WebGL isn't available.

const PIXEL = 4; // CSS pixels per pool pixel
const DETAIL = 6 / PIXEL; // keeps ripple sizes the same when the pixel size changes

const FRAG = `
precision highp float;
uniform vec2 uRes;            // pool size in pixels
uniform float uTime;
uniform sampler2D uWave;      // wave height, 0.5 = flat
uniform vec2 uSun;            // moon position in uv

const float TAU = 6.2831853;

float caustic(vec2 uv, float t) {
  vec2 p = mod(uv * TAU, TAU) - 250.0;
  vec2 i = p;
  float c = 1.0, inten = 0.005;
  for (int n = 0; n < 4; n++) {
    float tt = t * (1.0 - (3.5 / float(n + 1)));
    i = p + vec2(cos(tt - i.x) + sin(tt + i.y), sin(tt - i.y) + cos(tt + i.x));
    c += 1.0 / length(vec2(p.x / (sin(i.x + tt) / inten), p.y / (cos(i.y + tt) / inten)));
  }
  c /= 4.0;
  c = 1.17 - pow(c, 1.4);
  return clamp(pow(abs(c), 8.0), 0.0, 1.0);
}

float bayer(vec2 p) {
  vec2 q = mod(p, 4.0);
  int i = int(q.x) + int(q.y) * 4;
  float m[16];
  m[0]=0.;m[1]=8.;m[2]=2.;m[3]=10.;m[4]=12.;m[5]=4.;m[6]=14.;m[7]=6.;
  m[8]=3.;m[9]=11.;m[10]=1.;m[11]=9.;m[12]=15.;m[13]=7.;m[14]=13.;m[15]=5.;
  for (int k = 0; k < 16; k++) if (k == i) return m[k] / 16.0 - 0.5;
  return 0.0;
}

// Night palette: every pixel snaps to the nearest of these colours (pixel art).
const int NPAL = 14;
vec3 pal(int i) {
  if (i == 0) return vec3(0.031, 0.067, 0.180);   // navy shadow
  if (i == 1) return vec3(0.055, 0.110, 0.290);   // deep blue
  if (i == 2) return vec3(0.110, 0.169, 0.447);   // night blue
  if (i == 3) return vec3(0.086, 0.275, 0.588);   // royal blue
  if (i == 4) return vec3(0.059, 0.396, 0.651);   // pool blue
  if (i == 5) return vec3(0.075, 0.537, 0.694);   // teal
  if (i == 6) return vec3(0.129, 0.706, 0.765);   // turquoise (lamp light)
  if (i == 7) return vec3(0.420, 0.882, 0.835);   // aqua caustic
  if (i == 8) return vec3(0.800, 1.000, 0.957);   // lamp core
  if (i == 9) return vec3(0.557, 0.737, 0.918);   // pale sky blue (moonlight)
  if (i == 10) return vec3(0.835, 0.922, 1.000);  // moon glint
  if (i == 11) return vec3(0.149, 0.247, 0.420);  // dusk slate blue
  if (i == 12) return vec3(0.996, 0.769, 0.471);  // warm amber
  return vec3(1.000, 0.918, 0.761);               // warm highlight
}
vec3 snap(vec3 c) {
  vec3 best = pal(0);
  float bd = 1e9;
  for (int i = 0; i < NPAL; i++) {
    vec3 q = pal(i);
    // weight green a little higher, roughly how eyes judge colour distance
    vec3 d = (c - q) * vec3(0.9, 1.15, 0.8);
    float dd = dot(d, d);
    if (dd < bd) { bd = dd; best = q; }
  }
  return best;
}

float wave(vec2 uv) { return texture2D(uWave, uv).r - 0.5; }

void main() {
  vec2 px = gl_FragCoord.xy;
  vec2 uv = px / uRes;
  float aspect = uRes.x / uRes.y;
  vec2 a = vec2(aspect, 1.0);
  vec2 e = 1.0 / uRes;
  float t = uTime * 0.2;

  // underwater lamps set into the side walls
  float edgeCols = 7.0;
  vec2 lampL = vec2((edgeCols + 0.5) / uRes.x, 0.5), lampR = vec2(1.0 - (edgeCols + 0.5) / uRes.x, 0.5);
  vec2 dl = (uv - lampL) * a, dr = (uv - lampR) * a;
  float lamp = exp(-dot(dl, dl) * 6.0) + exp(-dot(dr, dr) * 6.0);
  // warm patio lights past both top corners (mirrored, so the pool stays symmetric)
  vec2 dw = (vec2(0.5 + abs(uv.x - 0.5), uv.y) - vec2(0.8, 1.05)) * a;
  float warm = exp(-dot(dw, dw) * 5.0);

  // ---- tiled stone edge down the left and right sides, cool at night, catching the lamps
  float fromSide = min(px.x, uRes.x - px.x);
  if (fromSide < edgeCols) {
    float depth = floor(fromSide * 5.0 / edgeCols), along = floor(px.y * 0.7);    // depth 0 = outer edge, 4 = the lip
    float joint = step(mod(along + (depth > 2.0 ? 5.0 : 0.0), 10.0), 0.5);
    vec3 stone = mix(vec3(0.459, 0.471, 0.580), vec3(0.380, 0.392, 0.502), step(2.5, depth));
    stone = mix(stone, vec3(0.255, 0.263, 0.361), joint + step(4.0, depth) * 0.6);
    stone += vec3(0.10, 0.30, 0.32) * lamp * 0.7 + vec3(0.35, 0.22, 0.08) * warm * 0.6;
    float speck = step(0.93, fract(sin(dot(vec2(depth, along), vec2(12.9898, 78.233))) * 43758.5453));
    gl_FragColor = vec4(stone + speck * 0.05, 1.0);
    return;
  }

  // ---- waves: height, slope and curvature
  float h = wave(uv);
  float hl = wave(uv - vec2(e.x, 0.0)), hr = wave(uv + vec2(e.x, 0.0));
  float hd = wave(uv - vec2(0.0, e.y)), hu = wave(uv + vec2(0.0, e.y));
  vec2 slope = vec2(hr - hl, hu - hd);
  float curve = (hl + hr + hd + hu) - 4.0 * h;
  vec3 n = normalize(vec3(-slope * 6.0, 1.0));

  // ---- floor seen through the water (refracted by the waves plus a slow swell)
  // everything below is mirrored across the centre line so the pool is symmetric
  float side = sign(uv.x - 0.5), mx = abs(uv.x - 0.5);
  vec2 swell = vec2(sin(uv.y * 6.0 + t * 0.9) * side, cos(mx * 5.0 - t * 0.8)) * 0.0016;
  vec2 floorUv = uv + slope * 0.35 + swell;

  // base water: deep navy at the deep end (top), blue and teal at the shallow end
  vec3 deepC = vec3(0.050, 0.120, 0.360), midC = vec3(0.095, 0.235, 0.540), shallowC = vec3(0.060, 0.380, 0.620);
  vec3 col = mix(shallowC, midC, smoothstep(0.0, 0.55, uv.y));
  col = mix(col, deepC, smoothstep(0.5, 1.0, uv.y));

  // tiles and grout
  vec2 tiles = (floorUv - 0.5) * a * 6.5;
  vec2 g = abs(fract(tiles) - 0.5);
  col *= 1.0 - step(0.44, max(g.x, g.y)) * 0.28;

  // lane lines: dark navy stripes with the T at each end
  float laneW = 0.035, inLane = 0.0;
  for (int k = 0; k < 2; k++) {
    float ly = k == 0 ? 0.2 : 0.8;
    float band = step(abs(floorUv.y - ly), laneW * 0.5) * step(0.1, floorUv.x) * step(floorUv.x, 0.9);
    float tee = step(abs(floorUv.y - ly), laneW * 2.0) * (step(abs(floorUv.x - 0.1), 0.012) + step(abs(floorUv.x - 0.9), 0.012));
    inLane = max(inLane, max(band, tee));
  }
  col = mix(col, vec3(0.040, 0.090, 0.260), inLane * 0.85);

  // calmer and a touch darker behind the headline
  float centre = exp(-pow((uv.y - 0.52) * 3.2, 2.0) - pow((uv.x - 0.5) * 2.3, 2.0));
  col *= 1.0 - centre * 0.22;

  // turquoise lamp light, and caustics that are faint in the open and bright in the glow
  vec2 cUv = vec2(0.5 + abs(floorUv.x - 0.5), floorUv.y);
  float c = caustic(cUv * a * 0.55 + vec2(0.0, uTime * 0.008), t);
  col += vec3(0.05, 0.42, 0.42) * lamp * 0.85;
  col += vec3(0.30, 0.75, 0.68) * c * (0.22 + lamp * 1.1) * (1.0 - centre * 0.5);
  col += vec3(0.25, 0.55, 0.60) * max(-curve, 0.0) * 6.0 * (0.4 + lamp);

  // warm reflections drifting in from the top-right, broken up by the caustic shimmer
  col += vec3(0.85, 0.50, 0.12) * warm * c * 1.5;
  col += vec3(0.95, 0.65, 0.25) * warm * max(-curve, 0.0) * 5.0;

  // shadow from the side edges
  col *= 1.0 - 0.35 * smoothstep(edgeCols + 5.0, edgeCols, fromSide);

  // pale blue moonlight on the ripple crests
  vec3 L = normalize(vec3((uSun - uv) * a, 0.9));
  float spec = pow(max(dot(n, normalize(L + vec3(0.0, 0.0, 1.0))), 0.0), 90.0);
  col += vec3(0.62, 0.80, 0.98) * spec * smoothstep(0.006, 0.03, length(slope)) * 1.4;

  // the lamp fixtures themselves
  if (min(length(px - lampL * uRes), length(px - lampR * uRes)) < 2.3) col = vec3(0.85, 1.0, 0.96);

  // pixel art: light ordered dithering, then snap to the palette
  col += bayer(px) * 0.045;
  gl_FragColor = vec4(snap(col), 1.0);
}`;

const VERT = `attribute vec2 a; void main() { gl_Position = vec4(a, 0.0, 1.0); }`;

export function ctaShader(section, { reduced = false } = {}) {
  const canvas = document.createElement("canvas");
  canvas.className = "cta-gl";
  canvas.setAttribute("aria-hidden", "true");
  const gl = canvas.getContext("webgl", { antialias: false, alpha: false, powerPreference: "low-power" });
  if (!gl) return; // keep the CSS gradient
  const compile = (type, src) => {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  let prog;
  try {
    prog = gl.createProgram();
    gl.attachShader(prog, compile(gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, compile(gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
  } catch (e) { console.warn("CTA shader unavailable:", e); return; }
  gl.useProgram(prog);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const loc = gl.getAttribLocation(prog, "a");
  gl.enableVertexAttribArray(loc);
  gl.vertexAttribPointer(loc, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(prog, n);
  const uRes = U("uRes"), uTime = U("uTime"), uSun = U("uSun"), uWave = U("uWave");

  // wave heights live in a single-channel texture, re-uploaded each frame
  const tex = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  gl.uniform1i(uWave, 0);

  section.prepend(canvas);
  section.classList.add("has-gl");

  // ---------- wave simulation ----------
  let W = 0, H = 0, cur, prev, bytes;
  function resizeSim(w, h) {
    W = w; H = h;
    cur = new Float32Array(W * H); prev = new Float32Array(W * H); bytes = new Uint8Array(W * H);
  }
  // push the water down in a soft disc (a hand, a drop, a splash)
  function poke(ux, uy, radius, amount) {
    const cx = ux * W, cy = uy * H, r = Math.max(1, radius * DETAIL);
    for (let y = Math.max(1, Math.floor(cy - r)); y <= Math.min(H - 2, Math.ceil(cy + r)); y++) {
      for (let x = Math.max(1, Math.floor(cx - r)); x <= Math.min(W - 2, Math.ceil(cx + r)); x++) {
        const d = Math.hypot(x - cx, y - cy) / r;
        if (d < 1) cur[y * W + x] -= amount * (0.5 + 0.5 * Math.cos(d * Math.PI));
      }
    }
  }
  function stepSim() {
    // classic two-buffer wave equation; the walls (outer cells) stay still, so waves bounce
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1, i = y * W + 1; x < W - 1; x++, i++) {
        prev[i] = ((cur[i - 1] + cur[i + 1] + cur[i - W] + cur[i + W]) * 0.5 - prev[i]) * 0.97;
      }
    }
    const t = prev; prev = cur; cur = t;
  }
  function upload() {
    for (let i = 0; i < cur.length; i++) {
      const v = 128 + cur[i] * 70;
      bytes[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, W, H, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, bytes);
  }

  // ---------- the hand ----------
  const start = performance.now() - 12000;
  const now = () => (performance.now() - start) / 1000;
  let hand = null, prevHand = null, lastIdle = 0, nextBreeze = 1;
  const toUv = (e) => {
    const r = canvas.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: 1 - (e.clientY - r.top) / r.height };
  };
  section.addEventListener("pointermove", (e) => { hand = toUv(e); });
  section.addEventListener("pointerleave", () => { hand = null; prevHand = null; });
  section.addEventListener("pointerdown", (e) => { const p = toUv(e); poke(p.x, p.y, 2.6, 0.45); });

  function feed(t) {
    if (hand) {
      if (prevHand) {
        // a wake along the path the hand travelled this frame, stronger when moving faster
        const dx = (hand.x - prevHand.x) * W, dy = (hand.y - prevHand.y) * H, dist = Math.hypot(dx, dy);
        const steps = Math.min(10, Math.ceil(dist / (1.5 * DETAIL)));
        for (let s = 1; s <= steps; s++) {
          const k = s / steps;
          poke(prevHand.x + (hand.x - prevHand.x) * k, prevHand.y + (hand.y - prevHand.y) * k, 1.8, Math.min(0.12, 0.02 + dist / DETAIL * 0.008) / steps);
        }
        if (dist < 0.3 * DETAIL && t - lastIdle > 3) { poke(hand.x, hand.y, 2, 0.1); lastIdle = t; } // resting hand
      }
      prevHand = { ...hand };
    }
    // a light breeze: an occasional small ripple somewhere on the pool
    if (t > nextBreeze) {
      const bx = 0.08 + Math.random() * 0.42, by = 0.1 + Math.random() * 0.8;
      poke(bx, by, 1.5, 0.09); poke(1 - bx, by, 1.5, 0.09); // mirrored pair
      nextBreeze = t + 4 + Math.random() * 4;
    }
  }

  // ---------- render ----------
  const SUN = [0.5, 0.97]; // the moon, top centre
  function resize() {
    const r = canvas.getBoundingClientRect();
    const w = Math.max(16, Math.round(r.width / PIXEL)), h = Math.max(16, Math.round(r.height / PIXEL));
    if (w === canvas.width && h === canvas.height && cur) return;
    canvas.width = w; canvas.height = h;
    gl.viewport(0, 0, w, h);
    resizeSim(w, h);
    draw();
  }
  function draw() {
    upload();
    gl.uniform2f(uRes, canvas.width, canvas.height);
    gl.uniform1f(uTime, reduced ? 12 : now());
    gl.uniform2f(uSun, SUN[0], SUN[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  let visible = false, raf = 0, last = 0, acc = 0;
  const STEP = 1 / 60;
  function loop(ts) {
    raf = 0;
    if (!visible || document.hidden) { last = 0; return; }
    if (!reduced) {
      const t = now();
      acc += last ? Math.min(0.1, (ts - last) / 1000) : STEP;
      last = ts;
      feed(t);
      // one simulation step per frame keeps the waves slow and calm
      while (acc >= STEP) { stepSim(); acc -= STEP; }
    }
    draw();
    raf = requestAnimationFrame(loop);
  }
  const kick = () => { if (visible && !document.hidden && !raf) raf = requestAnimationFrame(loop); };
  new ResizeObserver(resize).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; kick(); }, { rootMargin: "100px" }).observe(section);
  document.addEventListener("visibilitychange", kick);
  resize();
}
