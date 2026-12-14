// Carousel & Flow templates as 2D layouts. Curved bands and cover-flow tilts
// are drawn as thin slices of each card, each placed with its own scale, so
// the card bends or foreshortens without a 3D renderer. Every pose is a pure
// function of the loop phase. Layout runs in canvas-style frame units (see
// multiscene.js `stage`): origin top-left, y down, short side = 10 units.
import { mod } from "./math.js";
import {
  stage,
  centered,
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
const ease = inOutCubic;
// Loop phase split into n equal beats.
export const beat = (phase, n) => {
  const v = clamp01(phase) * n;
  const index = Math.min(n - 1, Math.floor(v));
  return { index, local: v - index };
};
// Distance travelled along a belt of n cards with pitch `pitch`:
// continuous, or one card per beat with an eased move then a rest.
const travel = (phase, n, pitch, stepped) => {
  if (!stepped) return phase * n * pitch;
  const { index, local } = beat(phase, n);
  return (index + ease(span(local, 0, 0.55))) * pitch;
};
// Draw part [a0, a1] (fractions of the card along `axis`) of card i so that
// it covers screen span [s0, s1] on that axis, `cross` wide on the other axis
// and centred on `mid`. The card is drawn whole and clipped, so rounded
// corners and image fit stay consistent across slices.
export function slice(st, i, axis, w, h, a0, a1, s0, s1, mid, cross, opts = {}) {
  // Overlap neighbours slightly so anti-aliased clip edges don't show seams.
  const pad = 0.3 * (a1 - a0);
  const c0 = Math.max(0, a0 - pad),
    c1 = Math.min(1, a1 + pad);
  // bent: { border, map(a, v) → [x, y] } — the card's true outline. Each slice
  // is clipped to its piece of it (drawn tall enough to fill it), so edges
  // follow the curve instead of stepping once per slice.
  const { bent, ...rest } = opts;
  let outline = null,
    quad = null;
  if (bent) {
    outline = borderBand(bent.border, c0 - 1e-3, c1 + 1e-3).map(([a, v]) => bent.map(a, v));
    if (outline.length > 2 && outline.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) {
      const reach = Math.max(...outline.map((p) => Math.abs(p[axis === "x" ? 1 : 0] - mid)));
      cross = Math.max(cross, 2 * reach);
    } else outline = null;
    // The slice's true corners: neighbouring slices share them exactly, so
    // the image runs on unbroken instead of jogging at every slice.
    const points = [[a0, -0.5], [a0, 0.5], [a1, 0.5], [a1, -0.5]].map(([a, v]) => bent.map(a, v));
    if (points.every(([x, y]) => Number.isFinite(x) && Number.isFinite(y))) quad = { a0, a1, axis, points };
  }
  if (quad) (rest.quad = quad), (rest.group = bent);
  if (axis === "x") {
    const sx = (s1 - s0) / ((a1 - a0) * w),
      sy = cross / h;
    const cx = (s0 + s1) / 2 - sx * ((a0 + a1) / 2 - 0.5) * w;
    st.draw(i, centered(cx, mid, w, h), { ...rest, outline, matrix: [sx, 0, 0, sy], clipX: c0, clipW: c1 - c0 });
  } else {
    const sy = (s1 - s0) / ((a1 - a0) * h),
      sx = cross / w;
    const cy = (s0 + s1) / 2 - sy * ((a0 + a1) / 2 - 0.5) * h;
    st.draw(i, centered(mid, cy, w, h), { ...rest, outline, matrix: [sx, 0, 0, sy], clipY: c0, clipH: c1 - c0 });
  }
}

// ── Film Strip / Card Totem ──────────────────────────────────────────────
// A belt of cards glides through the centre. Curve > 0 wraps the belt around
// a drum (cards squeeze and darken towards the edges); curve < 0 bows it the
// other way (cards stretch and speed up towards the edges).
function ribbon(e, vertical) {
  const st = stage(e, 6);
  const { W, H } = st;
  const size = u * setting(e, "cardSize", vertical ? 34 : 32);
  // Along = size on the belt's axis, across = the other side.
  const across = size,
    along = vertical ? size / e.ratio : size * e.ratio;
  const gap = u * setting(e, "gap", 2.5);
  const curve = setting(e, "curve", 70) / 100,
    p = Math.abs(curve),
    sign = Math.sign(curve);
  const n = Math.max(3, e.n),
    pitch = along + gap,
    belt = n * pitch;
  const shift = travel(e.phase, n, pitch, choice(e, "flowMotion", 0) === 1);
  const span0 = vertical ? H : W,
    centre = span0 / 2,
    crossMid = (vertical ? W : H) / 2;
  const reach = span0 / 2 + pitch,
    arc = Math.max(0.06, p * (Math.PI / 2.2)),
    R = reach / arc,
    norm = 1 - Math.cos(arc);
  const place = (v) => {
    if (sign > 0) return Math.sin(Math.max(-Math.PI / 2, Math.min(Math.PI / 2, v / R))) * R;
    if (sign < 0) {
      const k = v / reach;
      return v * (1 + 0.45 * p * k * k);
    }
    return v;
  };
  const bend = (v) => Math.min(1.5, (1 - Math.cos(Math.min(Math.abs(v) / R, Math.PI / 2))) / norm);
  const w = vertical ? across : along,
    h = vertical ? along : across;
  const axis = vertical ? "y" : "x";
  const slices = 24;
  for (let i = 0; i < n; i++) {
    const base = mod(i * pitch - shift, belt) - belt / 2;
    for (let wrap = -1; wrap <= 1; wrap++) {
      const at = base + wrap * belt;
      if (Math.abs(place(at)) > span0 / 2 + along * 1.5) continue;
      // Cards darken as they wrap away (shade, so overlapping slices stay seamless).
      const shade = sign > 0 ? Math.max(0.25, 1 - 0.45 * p * bend(at)) : 1;
      if (p < 0.03) {
        const c = centre + place(at);
        st.draw(i, vertical ? centered(crossMid, c, w, h) : centered(c, crossMid, w, h), { shade });
        continue;
      }
      let prev = centre + place(at - along / 2);
      const start = at - along / 2;
      const bent = {
        border: cardBorder(along, across, e.s.radius ?? 0),
        map: (a, v) => {
          const pos = start + a * along,
            z = bend(pos),
            p0 = centre + place(sign > 0 ? Math.max(-R * Math.PI / 2, Math.min(R * Math.PI / 2, pos)) : pos),
            q = crossMid + v * across * (sign > 0 ? 1 - 0.55 * p * z : 1 + 0.4 * p * z);
          return vertical ? [q, p0] : [p0, q];
        },
      };
      for (let k = 0; k < slices; k++) {
        const end = at - along / 2 + ((k + 1) * along) / slices;
        if (sign > 0 && Math.abs(end / R) >= Math.PI / 2) break;
        const s0 = prev,
          s1 = centre + place(end);
        prev = s1;
        if (s1 <= s0) continue;
        const z = bend(at - along / 2 + ((k + 0.5) * along) / slices);
        const thick = across * (sign > 0 ? 1 - 0.55 * p * z : 1 + 0.4 * p * z);
        slice(st, i, axis, w, h, k / slices, (k + 1) / slices, s0, s1, crossMid, thick, { shade, bent });
      }
    }
  }
}
export const filmStrip = (e) => ribbon(e, false);
export const cardTotem = (e) => ribbon(e, true);

// ── Wheel Carousel ───────────────────────────────────────────────────────
// Big cards on a giant wheel whose hub sits below the frame. Each beat the
// wheel winds back (anticipation), swings one card forward past its slot
// (overshoot), settles, then rests (hold).
export function wheelCarousel(e) {
  const st = stage(e, 6);
  const { W, H } = st;
  const dir = choice(e, "orbitDirection", 0) === 1 ? -1 : 1;
  const radius = u * setting(e, "wheelSize", 105),
    h = u * setting(e, "cardSize", 70),
    w = h * e.ratio;
  const back = setting(e, "anticipation", 20) / 100,
    over = setting(e, "overshoot", 10) / 100,
    move = 1 - setting(e, "hold", 33) / 100;
  const n = Math.max(4, e.n),
    spokes = n * 2,
    step = (2 * Math.PI) / spokes;
  const { index, local } = beat(e.phase, n);
  const k = clamp01(local / Math.max(move, 0.01));
  const kick =
    k < 0.2
      ? -back * ease(k / 0.2)
      : k < 0.6
        ? lerp(-back, 1 + over, ease(span(k, 0.2, 0.6)))
        : lerp(1 + over, 1, ease(span(k, 0.6, 1)));
  const turn = index + kick;
  const hubX = W / 2,
    hubY = H / 2 + radius;
  const cards = Array.from({ length: spokes }, (_, i) => ({ i, a: dir * (turn - i) * step }))
    .filter(({ a }) => Math.cos(a) > -0.05)
    .sort((a, b) => Math.cos(a.a) - Math.cos(b.a));
  for (const { i, a } of cards)
    st.draw(i % n, centered(hubX + Math.sin(a) * radius, hubY - Math.cos(a) * radius, w, h), { rot: a });
}

// ── Cover Flow / Cover Flow Vertical ─────────────────────────────────────
// The centre card faces the camera; neighbours swing back by Side tilt around
// a hinge so they foreshorten in perspective. Cards stop at the centre or
// flow continuously. Flow angle tilts the horizontal track.
function coverFlow(e, vertical) {
  const st = stage(e, 6);
  const { content } = st;
  const h = u * setting(e, "cardSize", 46),
    w = h * e.ratio;
  const gap = u * setting(e, "gap", 4);
  const tilt = (setting(e, "sideTilt", 40) * Math.PI) / 180;
  const dir = choice(e, "flowDirection", 0) === 1 ? -1 : 1;
  const n = Math.max(3, e.n),
    along = vertical ? h : w,
    across = vertical ? w : h,
    pitch = along + gap,
    belt = n * pitch;
  const shift = dir * travel(e.phase, n, pitch, choice(e, "flowMotion", 1) === 1);
  const cx = content.x + content.w / 2,
    cy = content.y + content.h / 2;
  // Camera distance and the radius of the arc the cards turn along, chosen so
  // a card one pitch away is turned by exactly Side tilt.
  const cam = along * 1.9,
    turnMax = Math.max(0.0015, tilt),
    denom = Math.max(1e-4, Math.sin(turnMax) * cam - pitch * (1 - Math.cos(turnMax))),
    arcR = (pitch * cam) / denom;
  const at = (θ, off) => ({
    a: arcR * Math.sin(θ) + off * Math.cos(θ),
    z: arcR * (1 - Math.cos(θ)) + off * Math.sin(θ),
  });
  const angle = vertical ? 0 : (setting(e, "flowAngle", 0) * Math.PI) / 180,
    ax = Math.cos(angle),
    ay = Math.sin(angle);
  const cards = [];
  for (let i = 0; i < n; i++) {
    const raw = i * pitch - shift,
      b = raw - belt * Math.round(raw / belt),
      d = b / pitch;
    if (Math.abs(d) <= 1.5) cards.push({ i, b, d });
  }
  cards.sort((a, b) => Math.abs(b.b) - Math.abs(a.b));
  const slices = 20;
  for (const { i, d } of cards) {
    const θ = d * turnMax,
      c = at(θ, 0),
      k = cam / (cam + c.z),
      offset = c.a * k;
    const px = vertical ? cx : cx + offset * ax,
      py = vertical ? cy + offset : cy + offset * ay;
    const shade = 1 - 0.16 * Math.min(1, Math.abs(d)),
      alpha = clamp01((1.5 - Math.abs(d)) / 0.3);
    if (alpha <= 0.003) continue;
    const edge = (f) => {
      const q = at(θ, f * along),
        kk = cam / (cam + q.z);
      return { s: (vertical ? py : px) + (q.a * kk - offset), k: kk };
    };
    const centreLine = vertical ? px : py;
    const bent = {
      border: cardBorder(along, across, e.s.radius ?? 0),
      map: (a, v) => {
        const q = edge(a - 0.5),
          c = centreLine + v * across * q.k;
        return vertical ? [c, q.s] : [q.s, c];
      },
    };
    let prev = edge(-0.5);
    for (let s = 0; s < slices; s++) {
      const next = edge(-0.5 + (s + 1) / slices);
      const s0 = prev.s,
        s1 = next.s,
        cross = across * ((prev.k + next.k) / 2);
      prev = next;
      if (s1 <= s0) continue;
      slice(st, i, vertical ? "y" : "x", w, h, s / slices, (s + 1) / slices, s0, s1, centreLine, cross, { alpha, shade, bent });
    }
  }
}
export const coverFlowH = (e) => coverFlow(e, false);
export const coverFlowV = (e) => coverFlow(e, true);

// ── Carousel Flow ────────────────────────────────────────────────────────
// A belt of large cards steps one card per beat; the centred card grows to
// full size and full opacity while its neighbours shrink to Side card scale.
export function carouselFlow(e) {
  const st = stage(e, 6);
  const { W, H, content } = st;
  const side = setting(e, "sideScale", 82) / 100,
    gap = u * setting(e, "gap", 5);
  const n = Math.max(3, e.n);
  const { index, local } = beat(e.phase, n);
  const pos = index + ease(span(local, 0, 0.45));
  const horizontal = choice(e, "axis", 0) === 0;
  const main = horizontal ? content.w : content.h,
    cross = horizontal ? content.h : content.w;
  let w, h;
  if (e.p.cardRatio === "Frame") {
    w = horizontal ? main * 0.62 : cross;
    h = horizontal ? cross : main * 0.62;
  } else {
    const r = e.ratio;
    let c = cross,
      m = horizontal ? c * r : c / r;
    if (m > main) {
      m = main * 0.82;
      c = horizontal ? m / r : m * r;
    }
    w = horizontal ? m : c;
    h = horizontal ? c : m;
  }
  const pitch = (horizontal ? w : h) + gap,
    belt = pitch * n;
  const cards = Array.from({ length: n }, (_, i) => {
    const off = mod((i - pos) * pitch + belt / 2, belt) - belt / 2;
    return { i, off, dist: Math.abs(off) };
  }).sort((a, b) => b.dist - a.dist);
  for (const { i, off, dist } of cards) {
    const focus = Math.max(0, 1 - dist / pitch),
      k = side + (1 - side) * focus;
    st.draw(i, centered(horizontal ? W / 2 + off : W / 2, horizontal ? H / 2 : H / 2 + off, w * k, h * k), {
      alpha: 0.55 + 0.45 * focus,
    });
  }
}

// ── Diagonal Carousel ────────────────────────────────────────────────────
// Overlapping cards slide along a diagonal like a fanned deck, the card
// nearest the centre on top. Stepped movement moves one card per beat, and
// Stagger lets the far cards lag behind the near ones.
export function diagonalCarousel(e) {
  const st = stage(e, 6);
  const { W, H, content } = st;
  const d = choice(e, "diagDirection", 0); // 0 ↘, 1 ↙, 2 ↗, 3 ↖
  const sx = d === 1 || d === 3 ? -1 : 1,
    sy = d === 2 || d === 3 ? -1 : 1;
  const h = Math.min(content.w, content.h) * (setting(e, "cardSize", 40) / 100),
    w = h * e.ratio;
  const step = Math.max(0.01, Math.min(w, h) * (1 - setting(e, "overlap", 55) / 100));
  const n = Math.max(3, e.n);
  const stepped = choice(e, "wheelMotion", 0) === 1,
    move = 0.6;
  const { index, local } = beat(e.phase, n);
  const pos = stepped ? index + ease(span(local, 0, move)) : e.phase * n;
  const reach = Math.min(W / 2 + w, H / 2 + h),
    extra = Math.ceil(reach / step) + 1,
    near = Math.round(pos);
  const lag = stepped ? setting(e, "stagger", 40) / 100 : 0,
    k = local / move,
    room = (1 - move) / move;
  const posOf = (slot) => {
    if (lag <= 0) return pos;
    const x = (slot - index) * step,
      far = clamp01((x + reach) / (2 * reach));
    return index + ease(clamp01(k - Math.min(far * lag, room)));
  };
  const cards = [];
  for (let s = near - extra; s <= near + extra; s++) {
    const x = (s - posOf(s)) * step,
      px = W / 2 + sx * x,
      py = H / 2 + sy * x;
    if (Math.abs(px - W / 2) > W / 2 + w || Math.abs(py - H / 2) > H / 2 + h) continue;
    cards.push({ i: mod(s, n), px, py, dist: Math.abs(x) });
  }
  // Nearest the centre on top, crossfading over half a step as two cards
  // trade places instead of flipping in one frame.
  drawLayered(cards, (c) => -c.dist, step / 2, (c, weight) =>
    st.draw(c.i, centered(c.px, c.py, w, h), { alpha: weight }),
  );
}

// ── Focus Slider ─────────────────────────────────────────────────────────
// Cards step sideways one per beat; the centred card pops up to Center scale
// while the others sit off-axis in a zigzag that flips each step (or stays
// fixed), easing into line as they reach the centre.
export function focusSlider(e) {
  const st = stage(e, 6);
  const { W, H, content } = st;
  const big = setting(e, "centerScale", 200) / 100,
    gap = u * setting(e, "gap", 6),
    glide = setting(e, "glide", 80) / 100;
  const n = Math.max(4, e.n);
  const { index, local } = beat(e.phase, n);
  const pos = index + ease(span(local, 0, glide));
  const flip = choice(e, "weave", 0) === 1 ? 1 : -Math.cos(Math.PI * pos);
  const horizontal = choice(e, "axis", 0) === 0;
  const base = (Math.min(content.w, content.h) / big) * (setting(e, "cardSize", 82) / 100);
  const other = horizontal ? base / e.ratio : base * e.ratio;
  const zig = other * (setting(e, "zigzag", 55) / 100);
  const pitch = (base * (big + 1)) / 2 + gap,
    belt = pitch * n;
  const mainC = horizontal ? W / 2 : H / 2,
    crossC = horizontal ? H / 2 : W / 2;
  const cards = Array.from({ length: n }, (_, i) => {
    const off = mod((i - pos) * pitch + belt / 2, belt) - belt / 2;
    return { i, off, dist: Math.abs(off) };
  }).sort((a, b) => b.dist - a.dist);
  for (const { i, off } of cards) {
    const d = off / pitch,
      focus = Math.max(0, 1 - Math.abs(d)),
      k = 1 + (big - 1) * focus;
    const along = base * k,
      wide = other * k;
    const side = Math.max(-1, Math.min(1, d));
    const crossAt = crossC - side * zig * (1 - focus) * flip,
      mainAt = mainC + off;
    st.draw(
      i,
      horizontal ? centered(mainAt, crossAt, along, wide) : centered(crossAt, mainAt, wide, along),
    );
  }
}

// ── Mosaic Marquee ───────────────────────────────────────────────────────
// A masonry belt: big cards alternate with stacked pairs of half-height
// cards (or single top/bottom halves) and the whole band scrolls one
// belt-length per loop.
const layouts = [
  ["big", "pair", "big", "top", "pair", "bot", "big", "pair", "big", "bot"],
  ["pair", "big", "top", "big", "pair", "bot", "big", "top", "pair", "big"],
  ["big", "top", "pair", "big", "bot", "pair", "top", "big", "pair", "big"],
];
export function mosaicMarquee(e) {
  const st = stage(e, 6);
  const { content } = st;
  const n = Math.max(2, e.n),
    gap = u * setting(e, "gap", 3);
  const bigH = Math.min(content.h, u * setting(e, "bandHeight", 55)),
    smallH = Math.max(0.01, (bigH - gap) / 2),
    bigW = bigH * e.ratio,
    smallW = smallH * e.ratio,
    top = content.y + (content.h - bigH) / 2,
    bottom = top + bigH - smallH;
  const pattern = layouts[Math.max(0, Math.min(2, choice(e, "mosaicLayout", 0)))];
  const cols = [];
  let used = 0,
    x = 0;
  for (let k = 0; used < n; k++) {
    let kind = pattern[k % pattern.length];
    if (kind === "pair" && n - used < 2) kind = "top";
    const cells = kind === "pair" ? [used, used + 1] : [used];
    const width = kind === "big" ? bigW : smallW;
    cols.push({ kind, x, w: width, cells });
    used += cells.length;
    x += width + gap;
  }
  const belt = x,
    right = choice(e, "flowDirection", 0) === 1,
    shift = e.phase * belt,
    repeats = Math.ceil(content.w / belt) + 2;
  for (let r = -1; r <= repeats; r++)
    for (const c of cols) {
      const base = content.x + c.x + r * belt,
        at = right ? base + shift : base - shift;
      if (at > content.x + content.w + bigW || at + c.w < content.x - bigW) continue;
      if (c.kind === "big") st.draw(c.cells[0], { x: at, y: top, w: bigW, h: bigH });
      if (c.kind === "top" || c.kind === "pair") st.draw(c.cells[0], { x: at, y: top, w: smallW, h: smallH });
      if (c.kind === "bot") st.draw(c.cells[0], { x: at, y: bottom, w: smallW, h: smallH });
      if (c.kind === "pair") st.draw(c.cells[1], { x: at, y: bottom, w: smallW, h: smallH });
    }
}
