// Stack & Scatter templates as 2D layouts: stacks that build and peel,
// decks that fan out, trails, bursts and tosses. Every pose is a pure
// function of the loop phase. Layout runs in canvas-style frame units (see
// multiscene.js `stage`): origin top-left, y down, short side = 10 units.
import { stage, centered, fit, setting, choice, lerp, span, clamp01, inOutCubic } from "./multiscene.js";
import { beat } from "./carousel2d.js";

const u = 0.1; // 1% of the frame's short side
const ease = inOutCubic;
const deg = Math.PI / 180;
const scaled = (r, k) => centered(r.x + r.w / 2, r.y + r.h / 2, r.w * k, r.h * k);
const easeOut = (t) => 1 - Math.pow(1 - t, 3);
// Overshoots a little past 1 before settling: a springy landing.
const overshoot = (t, k = 1.4) => 1 + (k + 1) * Math.pow(t - 1, 3) + k * Math.pow(t - 1, 2);
// Fast start, slow middle, fast end.
const surge = (t) => (t < 0.5 ? (1 - Math.pow(1 - 2 * t, 3)) / 2 : 0.5 + Math.pow(2 * t - 1, 3) / 2);
// Progress of item `index` of `count` through t, each starting a little after
// the last; `overlap` 0 runs them back to back, 1 runs them all at once.
function staggered(t, index, count, overlap = 0) {
  if (count <= 1) return clamp01(t);
  const o = clamp01(overlap),
    len = 1 / (count - (count - 1) * o),
    start = index * len * (1 - o);
  return span(t, start, start + len);
}
function seeded(seed) {
  let s = seed >>> 0;
  return () => {
    s |= 0;
    s = (s + 1831565813) | 0;
    let r = Math.imul(s ^ (s >>> 15), 1 | s);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

// ── Stack Slide ──────────────────────────────────────────────────────────
// Each beat a new card rises from below the frame and lands on the stack
// with a slight settle; the cards underneath step back, shrinking and
// darkening, and the oldest fades out at the back.
export function stackSlide(e) {
  const st = stage(e, 6);
  const { H, content } = st;
  const inset = u * setting(e, "inset", 4),
    depth = setting(e, "depthScale", 95) / 100;
  const box = { x: content.x + inset, y: content.y + inset, w: content.w - 2 * inset, h: content.h - 2 * inset };
  const card = fit(box, e.ratio);
  const n = Math.max(3, e.n),
    { index, local } = beat(e.phase, n),
    f = ease(span(local, 0, 0.55));
  for (let k = 2; k >= 1; k--) {
    const slot = (index - k + n * 2) % n,
      d = lerp(k - 1, k, f),
      r = scaled(card, Math.pow(depth, d));
    r.y -= u * 1.2 * d;
    st.draw(slot, r, { shade: 1 - d * 0.22, alpha: d > 1 ? 1 - (d - 1) : 1 });
  }
  const y = lerp(H + card.h * 0.1, card.y, overshoot(f, 0.6));
  st.draw(index % n, { ...card, y }, { rot: (1 - f) * 2 * deg });
}

// ── Cascade Drop ─────────────────────────────────────────────────────────
// Cards fall in one after another, each landing with a little bounce at its
// own slight angle to build a loose pile; at the end of the loop the whole
// pile drops out through the bottom of the frame.
const tilts = [-3.5, 2.5, -1.5, 3, -2.5, 1.5];
export function cascadeDrop(e) {
  const st = stage(e, 6);
  const { H, content } = st;
  const turn = setting(e, "dropRotation", 100) / 100,
    card = fit(scaled(content, setting(e, "cardSize", 78) / 100), e.ratio);
  const n = Math.max(2, e.n),
    sweep = span(e.phase, 0.82, 1),
    exit = sweep > 0 ? Math.pow(2, 10 * sweep - 10) * (H + card.h) : 0;
  for (let k = 0; k < n; k++) {
    const m = staggered(span(e.phase, 0, 0.62), k, n, 0.35);
    if (m <= 0) continue;
    const land = overshoot(m, 1.2),
      angle = tilts[k % tilts.length] * turn * deg,
      nudge = u * 1.4 * k * 0.4 * (k % 2 === 0 ? -1 : 1);
    const y = lerp(-(card.h + u * 5), card.y, land) + exit;
    st.draw(k, { ...card, x: card.x + nudge, y }, { rot: lerp(angle * 2.5, angle, Math.min(1, land)) });
  }
}

// ── Cascade Deck ─────────────────────────────────────────────────────────
// Cards slide out of a centred stack into a diagonal deck, the deck flips to
// the opposite diagonal one way and then the other, and the cards restack.
export function cascadeDeck(e) {
  const st = stage(e, 6);
  const { content, cx, cy } = st;
  const size = setting(e, "cardSize", 80) / 100,
    overlap = Math.min(0.85, Math.max(0, setting(e, "overlap", 70) / 100)),
    together = choice(e, "deckMotion", 0) === 1 ? 1 : 0.5;
  const n = Math.max(3, e.n),
    side = (Math.min(content.w, content.h) * size) / (1 + (n - 1) * (1 - overlap)),
    step = side * (1 - overlap),
    card = fit({ x: 0, y: 0, w: side, h: side }, e.ratio);
  for (let k = n - 1; k >= 0; k--) {
    const off = (k - (n - 1) / 2) * step,
      back = n - 1 - k;
    const out = ease(staggered(span(e.phase, 0, 0.15), k, n, together)),
      home = ease(staggered(span(e.phase, 0.74, 1), k, n, together)),
      open = out * (1 - home);
    const flipY = lerp(1, -1, ease(staggered(span(e.phase, 0.22, 0.4), k, n, together))),
      flipX = lerp(1, -1, ease(staggered(span(e.phase, 0.47, 0.65), back, n, together)));
    st.draw(k, centered(cx + off * flipX * open, cy + off * flipY * open, card.w, card.h));
  }
}

// ── Image Trail ──────────────────────────────────────────────────────────
// Cards pop up one after another along a sweeping arc across the top of the
// frame, then shrink away in the same order. A second, mirrored trail runs
// along the bottom half a loop later.
const arc = [
  [0.84, 0.44],
  [0.74, 0.3],
  [0.6, 0.19],
  [0.44, 0.14],
  [0.3, 0.17],
  [0.14, 0.25],
  [-0.04, 0.35],
];
function along(points, t) {
  const last = points.length - 1,
    p = clamp01(t) * last,
    k = Math.min(Math.floor(p), last - 1),
    f = p - k;
  const at = (j) => points[Math.max(0, Math.min(last, j))];
  const [a, b, c, d] = [at(k - 1), at(k), at(k + 1), at(k + 2)];
  const spline = (p0, p1, p2, p3) =>
    0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f);
  return [spline(a[0], b[0], c[0], d[0]), spline(a[1], b[1], c[1], d[1])];
}
export function imageTrail(e) {
  const st = stage(e, 6);
  const { W, H } = st;
  const length = Math.max(2, Math.round(setting(e, "trailLength", 18))),
    w = u * setting(e, "cardSize", 19),
    h = w / e.ratio,
    from = setting(e, "popFrom", 50) / 100;
  const appear = 0.24,
    pop = 0.08,
    leave = 0.29,
    leaveSpread = 0.21,
    melt = 0.06;
  const items = [];
  for (let pass = 0; pass < 2; pass++) {
    const t = (e.phase - pass * 0.5 + 1) % 1;
    for (let k = 0; k < length; k++) {
      const p = k / (length - 1),
        start = p * appear,
        end = leave + p * leaveSpread;
      if (t < start || t >= end + melt) continue;
      const grow = from + (1 - from) * ease(span(t, start, start + pop)),
        shrink = 1 - easeOut(span(t, end, end + melt));
      const [x, y] = along(arc, p);
      items.push({ i: pass * length + k, age: t - start, k: grow * shrink, x: pass ? 1 - x : x, y: pass ? 1 - y : y });
    }
  }
  items.sort((a, b) => b.age - a.age);
  for (const it of items) st.draw(it.i, centered(it.x * W, it.y * H, w * it.k, h * it.k));
}

// ── Poster Burst ─────────────────────────────────────────────────────────
// Each image bursts out of the centre and grows until it covers the frame,
// on top of the one before. Flow: one by one with a hold, a staggered
// overlapping stream, or volleys of several at a time.
export function posterBurst(e) {
  const st = stage(e, 0);
  const { W, H } = st;
  const n = Math.max(1, e.n),
    flow = choice(e, "burstFlow", 0);
  const h = Math.max(H, W / e.ratio),
    w = h * e.ratio;
  const show = (i, k) => {
    if (k > 0) st.draw(i, centered(W / 2, H / 2, w * k, h * k));
  };
  if (flow === 1) {
    const each = 1 / n,
      lap = setting(e, "overlap", 60) / 100,
      grow = Math.min(each * (1 + 3 * lap), 1 - each);
    Array.from({ length: n }, (_, i) => ({ i, age: (e.phase + 1 - i * each) % 1 }))
      .sort((a, b) => b.age - a.age)
      .forEach(({ i, age }) => show(i, easeOut(span(age, 0, grow))));
    return;
  }
  if (flow === 2) {
    const group = Math.min(n, Math.max(1, Math.round(setting(e, "groupSize", 3)))),
      slot = 1 / Math.ceil(n / group),
      gap = slot * 0.16,
      grow = slot * 0.26;
    Array.from({ length: n }, (_, i) => ({ i, age: (e.phase - (Math.floor(i / group) * slot + (i % group) * gap) + 1) % 1 }))
      .sort((a, b) => b.age - a.age)
      .forEach(({ i, age }) => show(i, surge(span(age, 0, grow))));
    return;
  }
  const hold = setting(e, "hold", 30) / 100,
    { index, local } = beat(e.phase, n);
  show((index + n - 1) % n, 1);
  show(index, surge(span(local, 0, Math.max(0.2, 1 - hold))));
}

// ── Card Toss ────────────────────────────────────────────────────────────
// Cards are thrown up from below the frame on arcs, hang near the top while
// slowly turning, then fall back out of view. Each card has its own size,
// lane, height and spin.
export function cardToss(e) {
  const st = stage(e, 6);
  const { W, H, content } = st;
  const w = u * setting(e, "cardSize", 26),
    h = w / e.ratio,
    vary = setting(e, "sizeVar", 20) / 100,
    height = setting(e, "throwHeight", 75) / 100,
    spread = setting(e, "spread", 70) / 100,
    spin = setting(e, "tossSpin", 12) * deg;
  const n = Math.max(2, e.n),
    air = choice(e, "tossFlow", 1) === 0 ? 1 / n : Math.min(0.5, 2.6 / n),
    peak = content.y + content.h * (1 - height) + h / 2;
  for (let k = 0; k < n; k++) {
    const t = (((e.phase - k / n) % 1) + 1) % 1 / air;
    if (t >= 1) continue;
    const rand = seeded(k * 7349 + 13);
    const size = 1 + (rand() - 0.5) * 2 * vary,
      lane = W / 2 + (rand() - 0.5) * spread * (W - w * size),
      reach = 0.82 + rand() * 0.18,
      drift = (rand() - 0.5) * w * 1.2,
      turn = rand() < 0.5 ? -1 : 1,
      lean = (rand() - 0.5) * spin;
    const below = H + (Math.hypot(w, h) * size) / 2,
      rise = (below - peak) * reach,
      y = below - 4 * rise * t * (1 - t),
      x = lane + drift * (t - 0.5) * 2;
    st.draw(k, centered(x, y, w * size, h * size), { rot: lean + turn * spin * (t - 0.5) });
  }
}

// ── Position Dance ───────────────────────────────────────────────────────
// Six cards trade places between three collage layouts, each card changing
// size as it moves, holding at every layout. The loop returns to the first
// layout seamlessly.
const layouts = [
  // [x, y, scale] per card for each of the three layouts, in frame fractions.
  [[0.3, 0.36, 1.3], [0.64, 0.27, 0.8], [0.8, 0.58, 1.0], [0.52, 0.72, 1.1], [0.17, 0.74, 0.7], [0.86, 0.2, 0.6]],
  [[0.74, 0.7, 0.8], [0.3, 0.63, 1.3], [0.56, 0.3, 1.1], [0.2, 0.24, 0.7], [0.84, 0.36, 1.0], [0.47, 0.86, 0.6]],
  [[0.2, 0.76, 0.7], [0.8, 0.74, 1.1], [0.26, 0.3, 0.8], [0.7, 0.3, 1.3], [0.49, 0.56, 0.9], [0.1, 0.5, 0.6]],
];
export function positionDance(e) {
  const st = stage(e, 6);
  const { W, H } = st;
  const w = u * setting(e, "cardSize", 28),
    h = w / e.ratio,
    spacing = 1 + setting(e, "danceSpacing", 0) / 100;
  const steps = layouts.length,
    at = e.phase * steps,
    from = Math.min(steps - 1, Math.floor(at)),
    to = (from + 1) % steps,
    m = ease(span(at - from, 0.3, 1));
  for (let k = 0; k < layouts[0].length; k++) {
    const [x0, y0, s0] = layouts[from][k],
      [x1, y1, s1] = layouts[to][k];
    const x = 0.5 + (lerp(x0, x1, m) - 0.5) * spacing,
      y = 0.5 + (lerp(y0, y1, m) - 0.5) * spacing,
      s = lerp(s0, s1, m);
    st.draw(k, centered(x * W, y * H, w * s, h * s));
  }
}
