// Orbit templates as 2D projections: rings, wheels and vortices whose depth is
// faked with scale, fade, foreshortening and draw order. Every pose is a pure
// function of the loop phase. Layout runs in canvas-style frame units (see
// multiscene.js `stage`): origin top-left, y down, short side = 10 units.
import { TAU } from "./math.js";
import {
  stage,
  centered,
  fit,
  setting,
  choice,
  lerp,
  span,
  clamp01,
  inOutCubic,
  cardBorder,
  borderBand,
  drawLayered,
} from "./multiscene.js";

const u = 0.1; // 1% of the frame's short side
const smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
const scaleAbout = (r, k) => centered(r.x + r.w / 2, r.y + r.h / 2, r.w * k, r.h * k);
// Canvas-space rotate(θ) followed by scale(sx, sy), as a 2×2 matrix.
const rotScale = (θ, sx = 1, sy = 1) => [
  Math.cos(θ) * sx,
  Math.sin(θ) * sx,
  -Math.sin(θ) * sy,
  Math.cos(θ) * sy,
];
const mul = (m, n) => [
  m[0] * n[0] + m[2] * n[1],
  m[1] * n[0] + m[3] * n[1],
  m[0] * n[2] + m[2] * n[3],
  m[1] * n[2] + m[3] * n[3],
];
const clockwise = (e) => (choice(e, "orbitDirection", 0) === 1 ? -1 : 1);
// "Fast–slow–fast": the ring rushes then lingers once per loop.
const pulsed = (e, t) =>
  choice(e, "orbitMotion", 0) === 1
    ? t + (setting(e, "pulse", 60) / 100 / TAU) * Math.sin(TAU * t)
    : t;

// ── Orbit Showcase ───────────────────────────────────────────────────────
// Flat cards ride an elliptical ring: large and bright in front, small and
// faded behind. Spread pulls the ring in towards a single stack.
export function orbitShowcase(e) {
  const st = stage(e, 6);
  const dir = clockwise(e),
    spread = setting(e, "spread", 100) / 100;
  const rx = (st.content.w / 2) * (setting(e, "ringSize", 64) / 100) * spread,
    ry = (st.content.h / 2) * (setting(e, "ringHeight", 26) / 100) * spread;
  const tilt = (setting(e, "tilt", 0) * Math.PI) / 180,
    tc = Math.cos(tilt),
    ts = Math.sin(tilt);
  const size = u * setting(e, "cardSize", 22),
    persp = setting(e, "perspective", 55) / 100,
    back = 1 - setting(e, "fade", 45) / 100;
  const t = pulsed(e, e.phase);
  const backScale = lerp(1, 0.45, persp),
    frontScale = lerp(1, 1.35, persp);
  const count = Math.max(4, e.n);
  const cards = Array.from({ length: count }, (_, i) => {
    const a = TAU * (dir * t + i / count),
      c = Math.cos(a),
      depth = (c + 1) / 2;
    const scale = lerp(backScale, frontScale, depth);
    const widen = lerp(1 - 0.18 * persp, 1 + 0.18 * persp, depth);
    const ox = Math.sin(a) * rx * widen,
      oy = c * ry;
    return {
      i,
      x: st.W / 2 + ox * tc - oy * ts,
      y: st.H / 2 + ox * ts + oy * tc,
      scale,
      depth,
      alpha: clamp01(lerp(back, 1, depth)),
    };
  }).sort((a, b) => a.depth - b.depth);
  for (const c of cards) {
    const w = size * c.scale;
    st.draw(c.i, centered(c.x, c.y, w, w / e.ratio), { alpha: c.alpha });
  }
}

// ── Orbit Bloom ──────────────────────────────────────────────────────────
// Cards stand like wheel spokes around a tilted hub: edge-on at front and
// back, face-on at the sides. Lean tips their tops in towards the centre
// like petals.
export function orbitBloom(e) {
  const st = stage(e, 6);
  const dir = clockwise(e);
  const rx = (st.content.w / 2) * (setting(e, "ringSize", 50) / 100),
    ry = (st.content.h / 2) * (setting(e, "ringHeight", 25) / 100);
  const tilt = (setting(e, "tilt", -29) * Math.PI) / 180,
    tc = Math.cos(tilt),
    ts = Math.sin(tilt);
  const size = u * setting(e, "cardSize", 24),
    persp = setting(e, "perspective", 55) / 100,
    back = 1 - setting(e, "fade", 45) / 100;
  const lean = ((setting(e, "lean", 0) / 100) * Math.PI) / 2,
    ls = Math.sin(lean),
    lc = Math.cos(lean);
  // Ring flattening doubles as the hub's viewing angle.
  const flat = rx > 0 ? Math.min(ry / rx, 0.92) : 0.92,
    rise = Math.sqrt(1 - flat * flat);
  const t = pulsed(e, e.phase);
  const backScale = lerp(1, 0.45, persp),
    frontScale = lerp(1, 1.35, persp);
  const count = Math.max(4, e.n);
  const cards = Array.from({ length: count }, (_, i) => {
    const a = TAU * (dir * t + i / count),
      s = Math.sin(a),
      c = Math.cos(a),
      depth = (c + 1) / 2;
    const widen = lerp(1 - 0.18 * persp, 1 + 0.18 * persp, depth);
    const ox = s * rx * widen,
      oy = c * ry;
    // Card axes: across the spoke (foreshortened by its angle) and up the card.
    const face = [s * lc, -ls * rise + c * lc * flat, s * ls, lc * rise + c * ls * flat];
    return {
      i,
      a,
      face,
      x: st.W / 2 + ox * tc - oy * ts,
      y: st.H / 2 + ox * ts + oy * tc,
      scale: lerp(backScale, frontScale, depth),
      depth,
      alpha: clamp01(lerp(back, 1, depth)),
      matrix: mul(rotScale(tilt), face),
    };
  }).sort((a, b) => a.depth - b.depth);
  const curve = setting(e, "bloomCurve", 0) / 100;
  if (Math.abs(curve) <= 0.03) {
    for (const c of cards) {
      const w = size * c.scale;
      st.draw(c.i, centered(c.x, c.y, w, w / e.ratio), { alpha: c.alpha, matrix: c.matrix });
    }
    return;
  }
  // Curve: each card bends across its width along an arc of up to ~82°,
  // bowing away from the hub (out, > 0) or towards it (in, < 0). The card is
  // drawn as vertical slices, each an affine piece of the arc. Cards keep
  // their back-to-front order and each card's slices are depth-sorted within
  // it, so a faded card's slices stay together and fade as one (see render).
  const bend = Math.abs(curve) * (Math.PI / 2.2),
    sign = Math.sign(curve),
    slices = 16;
  const pieces = [];
  for (const [order, c] of cards.entries()) {
    const w = size * c.scale,
      h = w / e.ratio,
      R = w / bend;
    const [ux, uy, vx, vy] = c.face;
    const cos = Math.cos(c.a),
      sin = Math.sin(c.a);
    // Bulge direction: outward from the hub on the (flattened) ring.
    const gx = -cos,
      gy = sin * flat;
    const along = (f) => -w / 2 + R * Math.sin(f * bend),
      bulge = (f) => sign * R * (1 - Math.cos(f * bend));
    const at = (f) => [along(f) * ux + bulge(f) * gx, along(f) * uy + bulge(f) * gy];
    const depthOf = (f) => rx * cos * rise + along(f) * cos * lc + bulge(f) * sin;
    for (let k = 0; k < slices; k++) {
      const f0 = k / slices,
        f1 = (k + 1) / slices;
      const [x0, y0] = at(f0),
        [x1, y1] = at(f1);
      const lx0 = f0 * w - w / 2,
        span = (f1 - f0) * w;
      const col = [(x1 - x0) / span, (y1 - y0) / span];
      // Offset of the card centre so local x = lx0 lands on the slice start.
      const ox = x0 - col[0] * lx0,
        oy = y0 - col[1] * lx0;
      pieces.push({
        order,
        z: depthOf((f0 + f1) / 2),
        i: c.i,
        rect: centered(c.x + ox * tc - oy * ts, c.y + ox * ts + oy * tc, w, h),
        matrix: mul(rotScale(tilt), [col[0], col[1], vx, vy]),
        alpha: c.alpha,
        clipX: Math.max(0, f0 - 0.004),
        clipW: Math.min(1, f1 + 0.004) - Math.max(0, f0 - 0.004),
      });
    }
  }
  // Cards go back to front by the mean depth of their own slices, which
  // counts the lean and the bend. The ring angle alone ignored both, so with
  // Lean on a card jumped in front of its neighbour before it had really
  // passed it, and the overlap flashed. Slices stay together per card so a
  // faded card still fades as one.
  const mean = new Map();
  for (const p of pieces) mean.set(p.order, (mean.get(p.order) || 0) + p.z);
  pieces.sort((a, b) => mean.get(a.order) - mean.get(b.order) || a.order - b.order || a.z - b.z);
  for (const p of pieces)
    st.draw(p.i, p.rect, { alpha: p.alpha, matrix: p.matrix, clipX: p.clipX, clipW: p.clipW, group: `bloom-${p.order}` });
}

// ── Orbit Carousel ───────────────────────────────────────────────────────
// A few large cards swing around a flat carousel: the front card sits in
// focus, side cards shrink and fade as they pass behind.
export function orbitCarousel(e) {
  const st = stage(e, 6);
  const spread = setting(e, "spread", 70) / 100,
    fade = setting(e, "depthFade", 60) / 100;
  const base = scaleAbout(st.content, 0.52);
  const card = e.p.cardRatio === "Frame" ? base : fit(base, e.ratio);
  const reach = (st.portrait ? st.content.h : st.content.w) * 0.5 * spread;
  const count = Math.max(3, e.n);
  const cards = Array.from({ length: count }, (_, i) => {
    const a = TAU * (e.phase + i / count);
    return { i, offset: Math.sin(a) * reach, depth: Math.cos(a) };
  }).sort((a, b) => a.depth - b.depth);
  for (const c of cards) {
    const near = (c.depth + 1) / 2;
    const r = scaleAbout(card, 1 - fade * 0.55 * (1 - near));
    if (st.portrait) r.y += c.offset;
    else r.x += c.offset;
    st.draw(c.i, r, { alpha: 1 - fade * (1 - near) });
  }
}

// ── Photo Orbit ──────────────────────────────────────────────────────────
// A loose cluster of cards slowly circles the centre; each card keeps its
// own size and distance so the ring feels hand-placed.
const PHOTO_SIZES = [1, 0.86, 0.96, 0.8, 1.03, 0.9, 0.97, 0.84];
const PHOTO_REACH = [0, 5, -4, 7, -6, 4, -7, 5];
export function photoOrbit(e) {
  const st = stage(e, 6);
  const dir = clockwise(e);
  const rx = (st.content.w / 2) * (setting(e, "ringSize", 56) / 100),
    ry = (st.content.h / 2) * (setting(e, "ringHeight", 56) / 100);
  const size = u * setting(e, "cardSize", 26);
  const count = Math.max(3, e.n),
    motion = choice(e, "orbitMotion", 0);
  let t = e.phase;
  if (motion === 1) t = pulsed(e, t);
  else if (motion === 2) {
    // One card's worth per beat, easing between stops.
    const x = t * count,
      k = Math.min(count - 1, Math.floor(x));
    t = (k + inOutCubic(span(x - k, 0, 0.55))) / count;
  }
  for (let i = 0; i < count; i++) {
    const a = TAU * (dir * t + i / count),
      reach = 1 + PHOTO_REACH[i % PHOTO_REACH.length] / 100;
    const w = size * PHOTO_SIZES[i % PHOTO_SIZES.length];
    st.draw(
      i,
      centered(st.W / 2 + Math.sin(a) * rx * reach, st.H / 2 - Math.cos(a) * ry * reach, w, w / e.ratio),
    );
  }
}

// ── Focus Orbit ──────────────────────────────────────────────────────────
// A moodboard ring turns once, the camera zooms onto the top card, the ring
// ticks through a few spin stops while zoomed, and the camera pulls back.
export function focusOrbit(e) {
  const st = stage(e, 6);
  const { W, H } = st;
  const dir = clockwise(e);
  const ring = (Math.min(st.content.w, st.content.h) / 2) * (setting(e, "ringSize", 72) / 100);
  const size = u * setting(e, "cardSize", 18),
    zoom = setting(e, "focusZoom", 2.4);
  const pulse = choice(e, "orbitMotion", 0) === 1,
    strength = setting(e, "pulse", 60) / 100;
  const ease = inOutCubic;
  const turn = (p) => {
    const x = clamp01(p);
    if (!pulse) return ease(x);
    const fast = clamp01(x + (strength / TAU) * Math.sin(TAU * x));
    return lerp(fast, ease(x), smoothstep((x - 0.6) / 0.4));
  };
  const stops = Math.max(2, choice(e, "spinStops", 5));
  const tick = (p) => {
    const k = Math.min(stops - 1, Math.floor(p * stops)),
      local = p * stops - k;
    return (k + ease(clamp01(local / 0.45))) / stops;
  };
  const t = e.phase;
  const spin = t < 0.28 ? turn(t / 0.28) : t < 0.36 ? 1 : t < 0.88 ? 1 + tick((t - 0.36) / 0.52) : 2;
  const focus = t < 0.28 ? 0 : t < 0.36 ? ease((t - 0.28) / 0.08) : t < 0.88 ? 1 : ease(1 - (t - 0.88) / 0.12);
  const scale = 1 + (zoom - 1) * focus;
  const lookX = W / 2,
    lookY = lerp(H / 2, H / 2 - ring, focus);
  const yawMax = (setting(e, "rotateY", 0) * Math.PI) / 180;
  const yaw = choice(e, "rotateYScope", 0) === 1 ? yawMax * focus : yawMax;
  const yc = Math.cos(yaw),
    ys = Math.sin(yaw);
  const eye = ring * (5 - 2.8 * (setting(e, "perspective", 55) / 100));
  const project = (x, y) => {
    const depth = -x * ys,
      p = eye / (eye - depth);
    return { sx: W / 2 + x * yc * p, sy: H / 2 + y * p, p, z: depth };
  };
  const camera = (x, y) => [W / 2 + (x - lookX) * scale, H / 2 + (y - lookY) * scale];
  const count = Math.max(8, e.n),
    spotlight = choice(e, "zoomStyle", 0) === 1,
    follow = choice(e, "cardFacing", 0) === 1;
  const cards = Array.from({ length: count }, (_, i) => {
    const a = TAU * (dir * spin + i / count),
      x = Math.sin(a) * ring,
      y = -Math.cos(a) * ring;
    let ang = ((a % TAU) + TAU) % TAU;
    if (ang > Math.PI) ang -= TAU;
    return { i, x, y, at: project(x, y), ang };
  });
  // Turned rings stack by depth; a flat ring has none, so higher cards sit
  // on top, which keeps the card the camera zooms to in front. (Stacking by
  // ring angle put a seam at the bottom card, which flipped under its
  // neighbour the moment the ring started turning.) Spotlight lifts the top
  // card above everything while it is in focus.
  const flatRing = Math.abs(ys) < 0.001;
  let top = null;
  if (spotlight && focus > 0.01) top = cards.reduce((a, b) => (b.y < a.y ? b : a));
  const front = (c) => (c === top ? Infinity : flatRing ? -c.y : c.at.z);
  const step = TAU / count,
    w = size,
    h = size / e.ratio;
  drawLayered(cards, front, size / 2, (c, weight) => {
    const lit = Math.max(0, 1 - Math.abs(c.ang) / step);
    const alpha = (spotlight ? 1 - focus * (1 - lit) : 1) * weight;
    if (alpha <= 0.003) return;
    if (!follow || flatRing) {
      const [x, y] = camera(c.at.sx, c.at.sy);
      st.draw(c.i, centered(x, y, w * c.at.p * scale, h * c.at.p * scale), { alpha });
      return;
    }
    // Follow rotation: the card turns with the ring's yaw (affine approximation
    // of the perspective quad from its two vertical edges).
    const left = project(c.x - w / 2, c.y),
      right = project(c.x + w / 2, c.y);
    const [lx, ly] = camera(left.sx, left.sy),
      [rx, ry] = camera(right.sx, right.sy);
    const tall = ((left.p + right.p) / 2) * scale;
    st.draw(c.i, centered((lx + rx) / 2, (ly + ry) / 2, w, h), {
      alpha,
      matrix: [(rx - lx) / w, (ry - ly) / w, 0, tall],
    });
  });
}

// ── Vortex Spin ──────────────────────────────────────────────────────────
// Concentric rings of cards spin (alternately, by default) at receding
// depths; rear rings are smaller and darker. Curved cards bend along the
// ring's arc.
export function vortexSpin(e) {
  const st = stage(e, 6);
  const { W, H } = st;
  const rings = Math.max(2, Math.min(4, choice(e, "rings", 3)));
  const radius = u * setting(e, "ringSize", 34),
    w = u * setting(e, "cardSize", 15),
    h = w / e.ratio;
  const depth = setting(e, "vortexDepth", 50) / 100,
    fade = setting(e, "fade", 35) / 100;
  const mode = choice(e, "orbitDirection", 2);
  const curved = choice(e, "cardStyle", 0) === 0;
  const count = Math.max(4, e.n),
    stride = Math.max(1, Math.round(count / rings));
  const view = Math.min(W, H) * 1.2,
    gap = view * depth * 0.7;
  const arc = w / radius;
  const strips = curved ? Math.min(16, Math.max(6, Math.round(w / 0.25))) : 1;
  for (let ring = rings - 1; ring >= 0; ring--) {
    const k = view / (view + ring * gap);
    const sign = mode === 0 ? 1 : mode === 1 || ring % 2 ? -1 : 1;
    const base = TAU * e.phase * sign + (ring * Math.PI) / count;
    const light = rings > 1 ? 1 - fade * (ring / (rings - 1)) : 1;
    for (let c = 0; c < count; c++) {
      const a = base + (TAU * c) / count,
        image = (c + ring * stride) % count;
      if (!curved) {
        st.draw(image, centered(W / 2 + Math.cos(a) * radius * k, H / 2 + Math.sin(a) * radius * k, w * k, h * k), {
          alpha: light,
          rot: a + Math.PI / 2,
        });
        continue;
      }
      // Bend: draw the card as vertical slices, each tangent to the arc, all
      // clipped to the card's true outline (an arc band with rounded corners).
      const border = cardBorder(w, h, e.s.radius ?? 0),
        bentAt = (f, v) => {
          const t = a + (f - 0.5) * arc,
            r = (radius - v * h) * k;
          return [W / 2 + Math.cos(t) * r, H / 2 + Math.sin(t) * r];
        };
      for (let s = 0; s < strips; s++) {
        const mid = (s + 0.5) / strips - 0.5,
          θ = a + mid * arc;
        const cx = W / 2 + Math.cos(θ) * radius * k,
          cy = H / 2 + Math.sin(θ) * radius * k;
        // Slice centre sits mid*w from the card centre along its local x axis.
        const rot = θ + Math.PI / 2,
          ox = Math.cos(rot) * mid * w * k,
          oy = Math.sin(rot) * mid * w * k;
        const pad = 0.15 / strips,
          c0 = Math.max(0, s / strips - pad),
          c1 = Math.min(1, (s + 1) / strips + pad);
        // Stretch the slice across the arc just enough to fill its piece of
        // the outline (the tangent slice falls short of the inner arc).
        const x0 = cx - ox,
          y0 = cy - oy,
          outline = borderBand(border, c0 - 1e-3, c1 + 1e-3).map(([f, v]) => bentAt(f, v)),
          reach = Math.max(...outline.map(([x, y]) => Math.abs((y - y0) * Math.cos(rot) - (x - x0) * Math.sin(rot))));
        st.draw(image, centered(x0, y0, w * k, h * k), {
          rot,
          shade: light,
          clipX: c0,
          clipW: c1 - c0,
          matrix: [1, 0, 0, Math.max(1, (2 * reach) / (h * k))],
          outline,
          group: `vortex-${ring}-${c}`,
        });
      }
    }
  }
}

// ── Wheel Spin / Wheel Spin Bottom ───────────────────────────────────────
// Cards ride the rim of a wheel, each pointing outward. The wheel turns
// continuously or ticks card by card (wind-up, overshoot, settle). Cards can
// follow the wheel, spin on their own, or flip in 3D.
function tickCurve(e, p) {
  const wind = setting(e, "anticipation", 20) / 100,
    over = setting(e, "overshoot", 10) / 100;
  if (p < 0.2) return -wind * inOutCubic(p / 0.2);
  if (p < 0.6) return lerp(-wind, 1 + over, inOutCubic(span(p, 0.2, 0.6)));
  return lerp(1 + over, 1, inOutCubic(span(p, 0.6, 1)));
}
function cardSpin(e, angle, index, count) {
  const style = choice(e, "spinStyle", 0),
    rate = Math.max(1, choice(e, "spinRate", 2)),
    turn = clockwise(e) * TAU * rate * e.phase;
  if (style === 1) return rotScale(angle + turn);
  if (style === 2) {
    const k = Math.cos(turn + (index / count) * TAU);
    return choice(e, "flipAxis", 0) === 1 ? rotScale(angle, 1, k) : rotScale(angle, k, 1);
  }
  return rotScale(angle);
}
export function wheelSpin(e) {
  const st = stage(e, 6);
  const dir = clockwise(e);
  const h = u * setting(e, "cardSize", 26),
    w = h * e.ratio;
  const turns = Math.max(1, choice(e, "rotations", 1));
  const cx = st.content.x + st.content.w / 2,
    cy = st.content.y + st.content.h / 2;
  const room = Math.min(st.content.w, st.content.h) / 2 - Math.hypot(w, h) / 2;
  const radius = Math.max(0, room) * (setting(e, "wheelSize", 92) / 100);
  const count = Math.max(4, e.n);
  let turn;
  if (choice(e, "wheelMotion", 0) === 1) {
    const beats = count * turns,
      x = e.phase * beats,
      k = Math.min(beats - 1, Math.floor(x));
    const move = Math.max(0.01, 1 - setting(e, "hold", 33) / 100);
    turn = dir * (k + tickCurve(e, clamp01((x - k) / move))) * (TAU / count);
  } else turn = dir * TAU * turns * e.phase;
  const wrap = (a) => (((a / TAU) % 1) + 1) % 1;
  const cards = Array.from({ length: count }, (_, i) => ({ i, a: (i / count) * TAU + turn })).sort(
    (p, q) => wrap(p.a) - wrap(q.a),
  );
  for (const { i, a } of cards)
    st.draw(i, centered(cx + Math.sin(a) * radius, cy - Math.cos(a) * radius, w, h), {
      matrix: cardSpin(e, a, i, count),
    });
}
export function wheelSpinBottom(e) {
  const st = stage(e, 6);
  const { W, H } = st;
  const dir = clockwise(e);
  const h = u * setting(e, "cardSize", 20),
    w = h * e.ratio;
  const turns = Math.max(1, choice(e, "rotations", 1));
  const radius = u * setting(e, "wheelSize", 50);
  const hubX = W / 2,
    hubY = H / 2 + radius;
  const images = Math.max(4, e.n),
    count = images * 2; // the wheel carries every image twice
  const slot = TAU / count,
    beats = count * turns;
  const stepped = choice(e, "wheelMotion", 0) === 1;
  const move = Math.max(0.01, 1 - setting(e, "hold", 33) / 100),
    stagger = setting(e, "stagger", 40) / 100;
  const x = e.phase * beats,
    k = Math.min(beats - 1, Math.floor(x)),
    local = (x - k) / move,
    slack = (1 - move) / move;
  const angleOf = (i) => {
    if (!stepped) return dir * TAU * turns * e.phase;
    // Cards near the top of the dome tick first; the rest follow.
    const place = ((((i * slot + dir * k * slot) / TAU) % 1) + 1) % 1;
    const lag = Math.min(((place + 0.5) % 1) * stagger, slack);
    return dir * (k + tickCurve(e, clamp01(local - lag))) * slot;
  };
  const reach = Math.hypot(w, h) / 2;
  const order = (a) => {
    let r = (a / TAU) % 1;
    if (r < 0) r += 1;
    return (r + 0.5) % 1;
  };
  const cards = Array.from({ length: count }, (_, i) => {
    const a = (i / count) * TAU + angleOf(i);
    return { i, a, x: hubX + Math.sin(a) * radius, y: hubY - Math.cos(a) * radius };
  })
    .filter((c) => c.x + reach > 0 && c.x - reach < W && c.y + reach > 0 && c.y - reach < H)
    .sort((p, q) => order(p.a) - order(q.a));
  for (const c of cards)
    st.draw(c.i % images, centered(c.x, c.y, w, h), { matrix: cardSpin(e, c.a, c.i, count) });
}
