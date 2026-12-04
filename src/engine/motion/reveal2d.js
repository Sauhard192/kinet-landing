// Reveal & Wipe templates as 2D layouts: each image is revealed over the
// previous one through a moving mask (a slanted edge, sliding strips, split
// panels or a tile mosaic). Masks are card clip regions. Every pose is a pure
// function of the loop phase. Layout runs in canvas-style frame units (see
// multiscene.js `stage`): origin top-left, y down, short side = 10 units.
import { stage, setting, choice, span, clamp01, inOutCubic } from "./multiscene.js";
import { beat } from "./carousel2d.js";

const u = 0.1; // 1% of the frame's short side
const ease = inOutCubic;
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
function staggered(t, index, count, overlap = 0) {
  if (count <= 1) return clamp01(t);
  const o = clamp01(overlap),
    len = 1 / (count - (count - 1) * o),
    start = index * len * (1 - o);
  return span(t, start, start + len);
}
// Keep the part of a convex polygon where side(p) >= 0 (side is linear).
function cut(poly, side) {
  const out = [];
  for (let k = 0; k < poly.length; k++) {
    const a = poly[k],
      b = poly[(k + 1) % poly.length],
      sa = side(a),
      sb = side(b);
    if (sa >= 0) out.push(a);
    if (sa >= 0 !== sb >= 0) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}
// The visible part of `inner` (a frame rect) inside `outer`, as clip fractions.
function within(inner, outer) {
  const x0 = Math.max(inner.x, outer.x),
    y0 = Math.max(inner.y, outer.y),
    x1 = Math.min(inner.x + inner.w, outer.x + outer.w),
    y1 = Math.min(inner.y + inner.h, outer.y + outer.h);
  return {
    clipX: (x0 - inner.x) / inner.w,
    clipY: (y0 - inner.y) / inner.h,
    clipW: Math.max(0, (x1 - x0) / inner.w),
    clipH: Math.max(0, (y1 - y0) / inner.h),
  };
}

// ── Diagonal Wipe ────────────────────────────────────────────────────────
// Each image holds, then the next one sweeps in behind a straight edge at
// Edge angle, with an optional bright glow riding the edge.
export function diagonalWipe(e) {
  const st = stage(e, 6);
  const { W, H, content: box } = st;
  const angle = (setting(e, "edgeAngle", -20) * Math.PI) / 180,
    glow = setting(e, "edgeGlow", 60) / 100;
  const n = Math.max(1, e.n),
    { index, local } = beat(e.phase, n),
    wipe = 0.35;
  st.draw(index, box);
  if (local <= 1 - wipe) return;
  const f = ease(span(local, 1 - wipe, 1)),
    reach = W + H,
    edge = reach / 2 - f * reach;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  // Distance along the wipe direction (the edge's normal) from the frame centre.
  const along = (x, y) => (x - W / 2) * c + (y - H / 2) * s;
  const square = [
    [0, 0],
    [1, 0],
    [1, 1],
    [0, 1],
  ];
  const region = cut(square, ([px, py]) => along(box.x + px * box.w, box.y + py * box.h) - edge);
  if (region.length >= 3) st.draw((index + 1) % n, box, { clipPoly: region });
  if (glow > 0) {
    const strength = 0.5 * glow * Math.sin(Math.PI * f),
      width = u * 1.2,
      tall = reach * 2;
    // The glow strip, in the rotated frame, centred on the edge.
    const mid = edge + width / 2,
      gx = W / 2 + mid * c,
      gy = H / 2 + mid * s;
    const rect = { x: gx - width / 2, y: gy - tall / 2, w: width, h: tall };
    // Clip the strip to the content box, in the strip's own (rotated) frame.
    const local = (px, py) => {
      const dx = px - gx,
        dy = py - gy;
      return [(dx * c + dy * s) / width + 0.5, (-dx * s + dy * c) / tall + 0.5];
    };
    let area = square;
    const corners = [
      local(box.x, box.y),
      local(box.x + box.w, box.y),
      local(box.x + box.w, box.y + box.h),
      local(box.x, box.y + box.h),
    ];
    for (let k = 0; k < 4; k++) {
      const [ax, ay] = corners[k],
        [bx, by] = corners[(k + 1) % 4];
      // Inside = left of edge a→b for the box's winding in local coordinates.
      const cross = (p) => (bx - ax) * (p[1] - ay) - (by - ay) * (p[0] - ax);
      const sign = Math.sign(cross(local(box.x + box.w / 2, box.y + box.h / 2))) || 1;
      area = cut(area, (p) => sign * cross(p));
      if (area.length < 3) break;
    }
    if (area.length >= 3 && strength > 0.003)
      st.draw(0, rect, { rot: angle, alpha: strength, fill: "#ffffff", clipPoly: area });
  }
}

// ── Stripe Reveal ────────────────────────────────────────────────────────
// The new image slides in as alternating strips (up and down, or left and
// right on portrait frames) that lock together over the previous image.
export function stripeReveal(e) {
  const st = stage(e, 6);
  const box = st.content,
    strips = Math.max(1, Math.round(setting(e, "strips", 7))),
    columns = !(st.H > st.W * 1.05);
  const n = Math.max(1, e.n),
    { index, local } = beat(e.phase, n);
  st.draw((index + n - 1) % n, box);
  const t = span(local, 0, 0.5),
    pad = 0.002;
  for (let k = 0; k < strips; k++) {
    const m = ease(staggered(t, k, strips, 0.65));
    if (m <= 0) continue;
    const dir = k % 2 === 0 ? -1 : 1;
    const r = columns ? { ...box, y: box.y + dir * (1 - m) * box.h } : { ...box, x: box.x + dir * (1 - m) * box.w };
    const vis = within(r, box);
    const a0 = Math.max(0, k / strips - pad),
      a1 = Math.min(1, (k + 1) / strips + pad);
    const clip = columns
      ? { clipX: a0, clipW: a1 - a0, clipY: vis.clipY, clipH: vis.clipH }
      : { clipY: a0, clipH: a1 - a0, clipX: vis.clipX, clipW: vis.clipW };
    if (clip.clipW > 0 && clip.clipH > 0) st.draw(index, r, clip);
  }
}

// ── Split Reveal ─────────────────────────────────────────────────────────
// Two panels (side by side, or stacked on portrait frames) each slide the
// next image in from opposite edges over the current one, slightly offset in
// time. Uses images in pairs.
export function splitReveal(e) {
  const st = stage(e, 6);
  const box = st.content,
    portrait = st.H > st.W * 1.05,
    split = setting(e, "splitRatio", 50) / 100,
    gap = u * setting(e, "gap", 2);
  const panels = portrait
    ? [
        { x: box.x, y: box.y, w: box.w, h: box.h * split - gap / 2 },
        { x: box.x, y: box.y + box.h * split + gap / 2, w: box.w, h: box.h * (1 - split) - gap / 2 },
      ]
    : [
        { x: box.x, y: box.y, w: box.w * split - gap / 2, h: box.h },
        { x: box.x + box.w * split + gap / 2, y: box.y, w: box.w * (1 - split) - gap / 2, h: box.h },
      ];
  const { index, local } = beat(e.phase, 2),
    current = index,
    other = (index + 1) % 2;
  for (let b = 0; b < 2; b++) {
    const p = panels[b];
    if (p.w <= 0 || p.h <= 0) continue;
    st.draw(other * 2 + b, p);
    const m = ease(span(local, b * 0.08, 0.5 + b * 0.08));
    const off = (1 - m) * (portrait ? p.h : p.w) * (b === 0 ? -1 : 1);
    const r = portrait ? { ...p, y: p.y + off } : { ...p, x: p.x + off };
    const vis = within(r, p);
    if (vis.clipW > 0 && vis.clipH > 0) st.draw(current * 2 + b, r, vis);
  }
}

// ── Mosaic Wipe ──────────────────────────────────────────────────────────
// The new image appears over the previous one through a grid of tiles that
// grow from their centres in a chosen order (normal, diagonal, radial,
// spiral, random), or through venetian-blind slats opening from one side,
// the far side, the centre or alternately.
function tileOrder(rows, cols, pattern) {
  const order = new Array(rows * cols).fill(0);
  if (pattern === 1) for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) order[r * cols + c] = r + c;
  else if (pattern === 2) {
    const mr = (rows - 1) / 2,
      mc = (cols - 1) / 2;
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) order[r * cols + c] = Math.hypot(c - mc, r - mr);
  } else if (pattern === 3) {
    let top = 0,
      bottom = rows - 1,
      left = 0,
      right = cols - 1,
      k = 0;
    while (top <= bottom && left <= right) {
      for (let c = left; c <= right; c++) order[top * cols + c] = k++;
      top++;
      for (let r = top; r <= bottom; r++) order[r * cols + right] = k++;
      right--;
      if (top <= bottom) {
        for (let c = right; c >= left; c--) order[bottom * cols + c] = k++;
        bottom--;
      }
      if (left <= right) {
        for (let r = bottom; r >= top; r--) order[r * cols + left] = k++;
        left++;
      }
    }
  } else if (pattern === 4) {
    const rand = seeded(rows * 1000 + cols),
      ids = [...Array(rows * cols).keys()];
    for (let k = ids.length - 1; k > 0; k--) {
      const j = Math.floor(rand() * (k + 1));
      [ids[k], ids[j]] = [ids[j], ids[k]];
    }
    ids.forEach((id, k) => (order[id] = k));
  } else for (let k = 0; k < rows * cols; k++) order[k] = k;
  return order;
}
export function mosaicWipe(e) {
  const st = stage(e, 6);
  const box = st.content;
  const n = Math.max(1, e.n),
    { index, local } = beat(e.phase, n),
    t = span(local, 0, 0.6);
  st.draw((index + n - 1) % n, box);
  const lag = clamp01(setting(e, "stagger", 60) / 100),
    vary = clamp01(setting(e, "speedVariation", 0) / 100),
    len = Math.max(0.05, 1 - lag);
  if (choice(e, "wipeStyle", 0) === 1) {
    const slats = Math.max(2, Math.round(setting(e, "slats", 8))),
      vertical = choice(e, "axis", 0) === 1,
      from = choice(e, "openFrom", 0),
      rand = seeded(slats + (vertical ? 7 : 3));
    for (let k = 0; k < slats; k++) {
      const start = (k / Math.max(1, slats - 1)) * lag,
        jitter = (rand() * 2 - 1) * vary * 0.7,
        m = ease(span(t, start, start + Math.max(0.03, len * (1 + jitter))));
      if (m <= 0) continue;
      const a = k / slats,
        size = (1 / slats) * m;
      const side = from === 3 ? (k % 2 === 0 ? 0 : 1) : from;
      const at = side === 1 ? a + 1 / slats - size : side === 2 ? a + (1 / slats - size) / 2 : a;
      const pad = 0.002;
      st.draw(index, box, vertical ? { clipX: at, clipW: size + pad } : { clipY: at, clipH: size + pad });
    }
    return;
  }
  const rows = Math.max(1, Math.round(setting(e, "rows", 4))),
    cols = Math.max(1, Math.round(setting(e, "columns", 4)));
  const order = tileOrder(rows, cols, choice(e, "pattern", 0)),
    last = Math.max(1, ...order),
    rand = seeded(rows * 500 + cols * 7 + 1);
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const start = (order[r * cols + c] / last) * lag,
        jitter = (rand() * 2 - 1) * vary * 0.7,
        m = ease(span(t, start, start + Math.max(0.03, len * (1 + jitter))));
      if (m <= 0) continue;
      const w = (1 / cols) * m,
        h = (1 / rows) * m,
        pad = 0.002;
      st.draw(index, box, {
        clipX: c / cols + (1 / cols - w) / 2,
        clipY: r / rows + (1 / rows - h) / 2,
        clipW: w + pad,
        clipH: h + pad,
      });
    }
}
