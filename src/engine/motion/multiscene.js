// Multi-scene templates: timeline-driven 2D compositions (deck → row → ring,
// hero → columns → rows, collage → reel, fan → wall, grid → strip, stack →
// spread rows). Every pose is a pure function of the loop phase.
//
// Each template is laid out in "frame units" with the origin at the frame's
// top-left and y pointing down (like a canvas), then converted to Kinet poses.
// The frame's short side is 10 units, so 1% of it (u) is 0.1.
import { mod, TAU } from "./math.js";

export const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
export const lerp = (a, b, t) => a + (b - a) * t;
// Progress of t through [a, b], clamped.
export const span = (t, a, b) => (b <= a ? (t >= b ? 1 : 0) : clamp01((t - a) / (b - a)));
export const inOutCubic = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const outQuint = (t) => 1 - Math.pow(1 - t, 5);
export function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1,
    bx = 3 * (x2 - x1) - cx,
    ax = 1 - cx - bx;
  const cy = 3 * y1,
    by = 3 * (y2 - y1) - cy,
    ay = 1 - cy - by;
  const sx = (s) => ((ax * s + bx) * s + cx) * s;
  const sy = (s) => ((ay * s + by) * s + cy) * s;
  const dx = (s) => (3 * ax * s + 2 * bx) * s + cx;
  return (t) => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let s = t;
    for (let k = 0; k < 8; k++) {
      const err = sx(s) - t;
      if (Math.abs(err) < 1e-6) return sy(s);
      const d = dx(s);
      if (Math.abs(d) < 1e-6) break;
      s -= err / d;
    }
    let lo = 0,
      hi = 1;
    s = t;
    while (hi - lo > 1e-6) {
      if (sx(s) < t) lo = s;
      else hi = s;
      s = (lo + hi) / 2;
    }
    return sy(s);
  };
}
// The punchy in-out curve these scenes are timed around.
const sharp = cubicBezier(0.88, 0.14, 0.12, 0.86);
const linearish = cubicBezier(0.167, 0.167, 0.833, 0.833);
const settle = cubicBezier(0.26, 1, 0.48, 1);
const launch = cubicBezier(0.64, 0, 0.78, 0);

export function stage(e, padding) {
  const W = e.fw,
    H = e.fh,
    u = 0.1,
    pad = u * padding;
  const content = { x: pad, y: pad, w: W - 2 * pad, h: H - 2 * pad };
  let order = 0;
  // r: top-left rect in frame units. Later draws sit on top.
  // matrix: a canvas-space affine applied around the card centre (after rot).
  // outline: optional polygon in frame units that also clips the card (a bent
  // card's true edge, shared by its slices); stored relative to the card centre.
  // quad: { a0, a1, axis, points } — a slice's four true corners in frame
  // units, (a0,−½) (a0,½) (a1,½) (a1,−½); the renderer maps the image onto
  // them instead of using matrix. Also stored relative to the card centre.
  // group: shared by every slice of one card, so transitions and fades treat
  // the slices as a single card.
  const draw = (i, r, { alpha = 1, rot = 0, matrix = null, shade = 1, clipX = 0, clipW = 1, clipY = 0, clipH = 1, clipPoly = null, fill = null, outline = null, quad = null, group = null } = {}) => {
    if (alpha <= 0.001 || r.w <= 0 || r.h <= 0) return;
    const ox = r.x + r.w / 2,
      oy = r.y + r.h / 2,
      cos = Math.cos(rot),
      sin = Math.sin(rot);
    const local = (points) => points.map(([x, y]) => [(x - ox) * cos + (y - oy) * sin, (y - oy) * cos - (x - ox) * sin]);
    if (outline) outline = local(outline);
    if (quad) quad = { ...quad, points: local(quad.points) };
    e.add(i, {
      outline,
      quad,
      group,
      matrix,
      shade,
      clipX,
      clipW,
      clipY,
      clipH,
      clipPoly,
      fill,
      x: r.x + r.w / 2 - W / 2,
      y: -(r.y + r.h / 2 - H / 2),
      z: order++ * 1e-3,
      width: r.w,
      height: r.h,
      surface: 1,
      opacity: alpha,
      rz: -rot,
    });
  };
  const visible = (r) => r.x < W && r.y < H && r.x + r.w > 0 && r.y + r.h > 0;
  return {
    W,
    H,
    u,
    content,
    cx: content.x + content.w / 2,
    cy: content.y + content.h / 2,
    portrait: H > W * 1.05,
    draw,
    visible,
  };
}
export const centered = (x, y, w, h) => ({ x: x - w / 2, y: y - h / 2, w, h });
// Draws cards back to front by `front` (larger = nearer). Painter's order
// flips in a single frame when two overlapping cards trade places, which
// flashes where they overlap. Within `blend` of a tie the card that just
// went behind is drawn again over its neighbour at partial strength, so
// the overlap crossfades: half and half at the tie, fully swapped `blend`
// later. `draw(card, weight)` scales the card's opacity by weight.
export function drawLayered(cards, front, blend, draw) {
  const list = cards.map((c) => [front(c), c]).sort((a, b) => a[0] - b[0]);
  for (let k = 0; k < list.length; k++) {
    draw(list[k][1], 1);
    // Every card just behind this one, not only the nearest: rings put two
    // cards at exactly the same depth either side of a third.
    for (let j = 0; j < k; j++) {
      const gap = list[k][0] - list[j][0];
      if (gap < blend) draw(list[j][1], 0.5 * (1 - gap / blend));
    }
  }
}
// A card's rounded border in card fractions: a runs 0..1 along the card,
// v −½..½ across it. Map the points to the screen to get a bent card's outline.
let border, borderKey;
export function cardBorder(along, across, radiusPct) {
  const key = `${along}|${across}|${radiusPct}`;
  if (key === borderKey) return border;
  const r = Math.min(along, across) * Math.min(0.5, Math.max(0, radiusPct) / 100),
    ra = r / along,
    rv = r / across,
    pts = [];
  const arc = (ca, cv, from) => {
    for (let k = 0; k <= 6; k++) {
      const t = from + (k / 6) * (Math.PI / 2);
      pts.push([ca + ra * Math.cos(t), cv + rv * Math.sin(t)]);
    }
  };
  const edge = (v, forward) => {
    for (let k = 1; k < 48; k++) {
      const f = forward ? k / 48 : 1 - k / 48;
      pts.push([ra + (1 - 2 * ra) * f, v]);
    }
  };
  arc(ra, -0.5 + rv, Math.PI);
  edge(-0.5, true);
  arc(1 - ra, -0.5 + rv, 1.5 * Math.PI);
  arc(1 - ra, 0.5 - rv, 0);
  edge(0.5, false);
  arc(ra, 0.5 - rv, 0.5 * Math.PI);
  borderKey = key;
  return (border = pts);
}
// The part of a border polygon with lo ≤ a ≤ hi (a slice's span of the card).
export function borderBand(points, lo, hi) {
  const cut = (pts, keep, at) => {
    const out = [];
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k],
        q = pts[(k + 1) % pts.length],
        inP = keep(p[0]),
        inQ = keep(q[0]);
      if (inP) out.push(p);
      if (inP !== inQ) {
        const t = (at - p[0]) / (q[0] - p[0]);
        out.push([at, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  };
  return cut(cut(points, (a) => a >= lo, lo), (a) => a <= hi, hi);
}
export function fit(box, ratio) {
  let w = box.w,
    h = box.h;
  if (w / h > ratio) w = h * ratio;
  else h = w / ratio;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}
export const setting = (e, key, fallback) =>
  Number.isFinite(e.s[key]) ? e.s[key] : fallback;
export const choice = (e, key, fallback) => Math.round(setting(e, key, fallback));

// ── Spread Rows / Spread Columns ─────────────────────────────────────────
// Lanes of cards burst out of a stack (one point, or each lane's edge),
// drift in opposite directions while the camera eases in, then collapse.
const LANE_CARDS = 12;
export function spreadLanes(e, columns = false) {
  const st = stage(e, 6);
  const { W, H, u, content } = st;
  const ease = inOutCubic;
  const edges = choice(e, "stackStyle", 0) === 1;
  const lanes = Math.max(1, choice(e, "lanes", 3)) | (edges ? 1 : 0);
  const d = LANE_CARDS;
  const laneGap = u * setting(e, "laneGap", 3),
    cardGap = u * setting(e, "cardGap", 3);
  const middle = (lanes - 1) / 2,
    stackScale = setting(e, "stackScale", 50) / 100;
  const camera = setting(e, "cameraZoom", 50) / 100,
    delay = setting(e, "laneDelay", 4) / 100;
  const t = e.phase;
  const length = columns ? H : W,
    across = columns ? content.w : content.h,
    acrossStart = columns ? content.x : content.y;
  const driftAmp = (columns ? content.h : content.w) * (setting(e, "drift", 16) / 100);
  const lanePitch = (across + laneGap) / lanes,
    thick = Math.max(0.01, lanePitch - laneGap);
  const ratio = e.ratio;
  const cw = columns ? thick : thick * ratio,
    ch = columns ? thick / ratio : thick;
  const pitch = (columns ? ch : cw) + cardGap;
  const zoom = 1 + camera * (1 - ease(span(t, 0, 0.42)) + ease(span(t, 0.9, 1)));
  const mid = length / 2,
    acrossMid = (columns ? W : H) / 2;
  const laneInfo = Array.from({ length: lanes }, (_, l) => {
    const lag = l * delay;
    const spread =
      ease(span(t, 0.08 + lag, 0.22 + lag)) - ease(span(t, 0.7 + lag, 0.84 + lag));
    const origin = edges ? (l === middle ? (d - 1) / 2 : l < middle ? 0 : d - 1) : (d - 1) / 2;
    const home = acrossStart + l * lanePitch + thick / 2;
    return {
      spread,
      origin,
      along: mid + (l % 2 ? -1 : 1) * driftAmp * Math.sin(TAU * t),
      anchor: edges ? mid + (origin - (d - 1) / 2) * (pitch / zoom) : mid,
      across: edges ? home : lerp(acrossMid, home, spread),
      far: Math.max(origin, d - 1 - origin) || 1,
    };
  });
  // Cards furthest from their lane's stack point draw first.
  const cards = laneInfo
    .flatMap((lane, l) =>
      Array.from({ length: d }, (_, i) => ({ l, i, dist: Math.abs(i - lane.origin) })),
    )
    .sort((a, b) => b.dist - a.dist);
  const stride = Math.max(1, Math.round(e.n / lanes));
  for (const { l, i, dist } of cards) {
    const lane = laneInfo[l];
    const spot = lane.along + (i - (d - 1) / 2) * pitch;
    const scale = lerp(lerp(1, stackScale, dist / lane.far), 1, lane.spread);
    const pos = lerp(lane.anchor, spot, lane.spread);
    const w = cw * scale,
      h = ch * scale;
    let x = columns ? lane.across : pos,
      y = columns ? pos : lane.across;
    // Camera zoom about the frame centre.
    x = W / 2 + (x - W / 2) * zoom;
    y = H / 2 + (y - H / 2) * zoom;
    const r = centered(x, y, w * zoom, h * zoom);
    if (st.visible(r)) st.draw(i + l * stride, r);
  }
}

// ── Grid Zoom Strip ──────────────────────────────────────────────────────
// A 3×3 grid zooms into one card, slides through every card as a strip,
// then zooms back out.
export function gridZoomStrip(e) {
  const st = stage(e, 6);
  const { W, H, u, content } = st;
  const ease = inOutCubic;
  const gap = u * setting(e, "gridGap", 2);
  const zoom = setting(e, "stripZoom", 2);
  const fromCentre = choice(e, "focusMode", 0) === 1;
  const stepped = choice(e, "stripMotion", 0) === 1;
  const crossfade = choice(e, "stripFade", 0) === 1;
  const vertical = choice(e, "stripDirection", 0) === 1;
  const t = e.phase,
    N = 9;
  const cellW = (content.w - gap * 2) / 3,
    cellH = (content.h - gap * 2) / 3;
  let cell, left, top;
  if (e.p.cardRatio === "Frame") {
    cell = { w: cellW, h: cellH };
    left = content.x;
    top = content.y;
  } else {
    const ratio = e.ratio,
      w = Math.min(cellW, cellH * ratio);
    cell = { w, h: w / ratio };
    left = content.x + (content.w - (3 * cell.w + gap * 2)) / 2;
    top = content.y + (content.h - (3 * cell.h + gap * 2)) / 2;
  }
  let bigW = cell.w * zoom,
    bigH = cell.h * zoom;
  const shrink = Math.min(content.w / bigW, content.h / bigH, 1);
  bigW *= shrink;
  bigH *= shrink;
  const pitch = (vertical ? bigH : bigW) + gap * zoom * shrink,
    loop = N * pitch;
  const start = fromCentre ? 4 : 0,
    steps = fromCentre ? N : N - 1;
  const travel = (p) => {
    if (!stepped) return ease(p) * steps;
    const x = p * steps,
      k = Math.min(Math.floor(x), steps - 1);
    return k + ease(span(x - k, 0.35, 1));
  };
  let zoomIn, cursor;
  if (t < 0.08) [zoomIn, cursor] = [0, start];
  else if (t < 0.24) [zoomIn, cursor] = [ease(span(t, 0.08, 0.24)), start];
  else if (t < 0.78) [zoomIn, cursor] = [1, start + travel(span(t, 0.24, 0.78))];
  else [zoomIn, cursor] = [1 - ease(span(t, 0.78, 1)), start + steps];
  const shift = cursor * pitch;
  const midZoom = zoomIn > 0.001 && zoomIn < 0.999;
  const focus = mod(Math.round(cursor), N);
  const inStrip = (r) =>
    vertical ? r.y + r.h >= 0 && r.y <= H : r.x + r.w >= 0 && r.x <= W;
  for (let i = 0; i < N; i++) {
    const grid = {
      x: left + (i % 3) * (cell.w + gap),
      y: top + Math.floor(i / 3) * (cell.h + gap),
      w: cell.w,
      h: cell.h,
    };
    let off = i * pitch - shift;
    if (fromCentre) off -= loop * Math.round(off / loop);
    const strip = vertical
      ? centered(W / 2, H / 2 + off, bigW, bigH)
      : centered(W / 2 + off, H / 2, bigW, bigH);
    const put = (r, alpha) => alpha > 0.004 && inStrip(r) && st.draw(i, r, { alpha });
    if (crossfade && midZoom && i !== focus) {
      put(grid, 1 - zoomIn);
      put(strip, zoomIn);
    } else
      put(
        {
          x: lerp(grid.x, strip.x, zoomIn),
          y: lerp(grid.y, strip.y, zoomIn),
          w: lerp(grid.w, strip.w, zoomIn),
          h: lerp(grid.h, strip.h, zoomIn),
        },
        1,
      );
  }
}

// ── Sweep Ring ───────────────────────────────────────────────────────────
// A full-frame card shrinks into a deck, the deck fans into a sweeping row
// that scrolls through every card, the row gathers into a turning ring, and
// the first card grows back to full frame.
export function sweepRing(e) {
  const st = stage(e, 6);
  const { u } = st;
  const ease = sharp;
  const base = fit(st.content, e.ratio);
  const rowScale = setting(e, "rowCard", 60) / 100,
    ringScale = setting(e, "ringCard", 30) / 100,
    deckStep = setting(e, "deckDepth", 5) / 100,
    radius = u * setting(e, "sweepRingSize", 36),
    pitch = base.w * rowScale + u * setting(e, "cardGap", 4);
  const card = (i, dx, dy, scale) =>
    st.draw(i, centered(st.cx + dx, st.cy + dy, base.w * scale, base.h * scale));
  const count = Math.max(2, e.n),
    scrolls = Math.max(1, count - 2);
  const rowLength = 100 + scrolls * 25 + 40,
    ringLength = 270;
  const beat = e.phase * (rowLength + ringLength);
  if (beat < rowLength) {
    const o = beat,
      scrollEnd = 100 + scrolls * 25;
    const scroll = ease(span(o, 100, scrollEnd)) * scrolls;
    const toRing = ease(span(o, scrollEnd + 3, scrollEnd + 40));
    const fan = ease(span(o, 60, 90));
    for (let i = count - 1; i >= 0; i--) {
      const deck = Math.max(ringScale, rowScale - Math.max(0, i - 2) * deckStep);
      const scale =
        o < 50
          ? lerp(1, deck, ease(span(o, 20, 50)))
          : o < 90
            ? lerp(deck, rowScale, fan)
            : lerp(rowScale, ringScale, toRing);
      card(i, (i - 1 - scroll) * pitch * fan * (1 - toRing), 0, scale);
    }
  } else {
    const o = beat - rowLength;
    const open = ease(span(o, 0, 30)) - ease(span(o, 210, 240));
    const turn = ease(span(o, 30, 210));
    const grow = ease(span(o, 240, 270));
    for (let i = count - 1; i >= 0; i--) {
      const a = TAU * turn - (i * TAU) / count;
      card(
        i,
        Math.cos(a) * radius * open,
        Math.sin(a) * radius * open,
        i === 0 ? lerp(ringScale, 1, grow) : ringScale,
      );
    }
  }
}

// ── Triple Scene ─────────────────────────────────────────────────────────
// Scene 1: three hero cards slide through the frame. Scene 2: alternate
// columns rush in from opposite edges and drift. Scene 3: a tilted row
// pops in, peels upward, and its centre card lands as the opening hero.
export function tripleScene(e) {
  const st = stage(e, 2);
  const { W, H, u, content } = st;
  const ease = sharp;
  const ratio = e.ratio;
  const gap = u * setting(e, "cardGap", 1.5);
  const cols = Math.max(2, choice(e, "columns", 3) - (st.portrait ? 1 : 0));
  const cardW = (content.w - gap * (cols - 1)) / cols,
    cardH = cardW / ratio;
  const heroW = (fit(content, ratio).w * setting(e, "heroSize", 58)) / 100,
    heroH = heroW / ratio;
  const pitch = cardH + gap;
  const colX = Array.from({ length: cols }, (_, c) => content.x + c * (cardW + gap) + cardW / 2);
  const heroGap = u * setting(e, "heroGap", 4),
    drift = u * setting(e, "columnDrift", 22),
    tilt = u * setting(e, "rowTilt", 17),
    rise = u * setting(e, "rowRise", 12);
  const perColumn = choice(e, "perColumn", 6);
  const colCount = (c) => Math.max(2, perColumn - (c % 2));
  const rect = (x, y, w) => centered(x, y, w, w / ratio);
  const put = (i, r) => st.visible(r) && st.draw(i, r);
  const HEROES = 3;
  const beat = e.phase * 350;
  // Scene 1: heroes.
  if (beat < 102) {
    const p = Math.min(HEROES, Math.max(0, (beat - 10) / 30));
    const k = Math.min(HEROES - 1, Math.floor(p)),
      slide = k + ease(p - k);
    const step = H / 2 + heroH / 2 + heroGap;
    for (let l = 0; l < HEROES; l++) put(l, rect(st.cx, st.cy + (slide - l) * step, heroW));
  }
  // Scene 2: columns.
  let used = HEROES;
  for (let c = 0; c < cols; c++) used += colCount(c);
  if (beat >= 89 && beat < 200) {
    const s = beat - 89;
    let image = HEROES;
    for (let c = 0; c < cols; c++) {
      const count = colCount(c),
        dir = c % 2 === 0 ? 1 : -1;
      const reach = H / 2 + cardH / 2 + ((count - 1) / 2) * pitch;
      const sway = -dir * drift * linearish(span(s, 21, 90));
      for (let k = 0; k < count; k++) {
        const local = s - (dir > 0 ? k : count - 1 - k);
        const move = outQuint(span(local, 0, 30)) + ease(span(local, 76, 106));
        const y = st.cy + sway + dir * reach * (1 - move) + (k - (count - 1) / 2) * pitch;
        put(image++, rect(colX[c], y, cardW));
      }
    }
  }
  // Scene 3: tilted row, then the centre card becomes the hero.
  if (beat >= 183) {
    const s = beat - 183,
      centre = Math.floor(cols / 2);
    for (const pass of [1, 0])
      for (let i = cols - 1; i >= 0; i--) {
        const hero = pass === 1 && i === centre;
        const local = s - ([0, 66][pass] + i * 6);
        if (local <= 0) continue;
        const pop = outQuint(span(local, 0, 25));
        if (pop <= 0) continue;
        const slot = pass === 0 || i < centre ? i : i - 1;
        const rowY = st.cy + rise * (1 - linearish(span(local, 0, 62))) + (i - (cols - 1) / 2) * tilt;
        let x = colX[i],
          y = rowY,
          w = cardW * pop;
        if (hero) {
          const land = ease(span(s, 133, 150));
          w = (cardW + (heroW - cardW) * land) * pop;
          x += (st.cx - x) * land;
          y += (st.cy - y) * land;
        } else {
          const leave = [55, 121][pass] + slot * 6;
          y += (-cardH / 2 - rowY) * ease(span(s, leave, leave + 20));
        }
        const image = hero ? 0 : 1 + ((used + pass * cols + slot) % Math.max(1, e.n - 1));
        put(image, rect(x, y, w));
      }
  }
}

// ── Collage Reel ─────────────────────────────────────────────────────────
// A staggered collage parts around one hero card, the reel flicks through
// every image (each leaving with a spin), then the collage reassembles.
const REEL_DIRECTIONS = [
  [0, -1],
  [0, 1],
  [-1, 0],
  [1, 0],
];
export function collageReel(e) {
  const st = stage(e, 2);
  const { W, H, u, content } = st;
  const ease = sharp;
  const ratio = e.ratio;
  const wallW = (content.w * setting(e, "collageZoom", 40)) / 100,
    wallH = wallW / ratio;
  const heroW = (fit(content, ratio).w * setting(e, "heroSize", 52)) / 100,
    heroH = heroW / ratio;
  const [dx, dy] = REEL_DIRECTIONS[Math.min(3, Math.max(0, choice(e, "reelDirection", 0)))];
  const stepX = (wallW * setting(e, "staggerX", 68)) / 100,
    stepY = (wallH * setting(e, "rowPitch", 61)) / 100,
    band = Math.max(wallW * 0.25, (wallW * setting(e, "cardSpacing", 186)) / 100);
  const spin = (setting(e, "reelSpin", 90) * Math.PI) / 180;
  const travel = (Math.abs(dx) * W + Math.abs(dy) * H) / 2 + Math.hypot(heroW, heroH) / 2;
  const count = Math.max(2, e.n);
  const total = 30 + 40 + count * 57 + 15 + 40;
  const s = e.phase * total;
  const part = ease(span(s, 30, 70)) - ease(span(s, total - 40, total));
  if (part < 1) {
    const spread = lerp(1, 3.2, part),
      w = wallW * lerp(1, 1.5, part);
    const rows = Math.min(16, Math.ceil((H / 2 + wallH) / Math.max(0.01, stepY)));
    const reach = Math.min(10, Math.ceil((W / 2 + wallW) / band));
    let k = 0;
    for (let row = -rows; row <= rows; row++) {
      const shift = Math.round((-row * stepX) / band);
      for (let col = shift - reach; col <= shift + reach; col++) {
        if (col === 0 && row === 0) continue;
        const r = centered(
          st.cx + (row * stepX + col * band) * spread,
          st.cy + row * stepY * spread,
          w,
          w / ratio,
        );
        const image = 1 + ((count + k++) % Math.max(1, e.n - 1));
        if (st.visible(r)) st.draw(image, r);
      }
    }
  }
  const w = lerp(wallW, heroW, part);
  for (let c = count; c >= 0; c--) {
    const at = 70 + c * 57;
    let off = 0;
    if (s < at) {
      if (c > 0) {
        const p = span(s, at - 25, at);
        if (p <= 0) continue;
        off = settle(p) - 1;
      }
    } else if (c < count) {
      const p = span(s, at + 10, at + 35);
      if (p >= 1) continue;
      off = launch(p);
    }
    st.draw(
      c === count ? 0 : c,
      centered(st.cx + dx * travel * off, st.cy + dy * travel * off, w, w / ratio),
      { rot: off * spin },
    );
  }
}

// ── Fan Shuffle ──────────────────────────────────────────────────────────
// A stacked deck fans open and closes, the camera pulls back onto a wall of
// cards that climbs row by row while alternate rows slide sideways, then
// pushes back in and the deck fans once more.
export function fanShuffle(e) {
  const st = stage(e, 6);
  const { W, H, u } = st;
  const ease = sharp;
  const ratio = e.ratio;
  const gap = u * setting(e, "cardGap", 2.5);
  const pullback = setting(e, "wallPullback", 80) / 100;
  const cols = Math.max(2, choice(e, "columns", 3) - (st.portrait ? 1 : 0));
  const pitchX = W / pullback / cols,
    cardW = Math.max(0.01, pitchX - gap),
    cardH = cardW / ratio,
    pitchY = cardH + gap;
  const angle = (setting(e, "fanAngle", -47) * Math.PI) / 180,
    fanLen = u * setting(e, "fanSpread", 7.8);
  const fanX = fanLen * Math.cos(angle),
    fanY = fanLen * Math.sin(angle);
  const deck = Math.max(2, choice(e, "deckCards", 6));
  const shiftAmt = pitchX * (setting(e, "rowShift", 77) / 100);
  const cx = W / 2,
    cy = H / 2;
  const beat = e.phase * 529;
  const fanDeck = (s, reverse) => {
    const open = ease(span(s, 19, 49)) - ease(span(s, 69, 99));
    for (let i = deck - 1; i >= 0; i--) {
      const k = ((reverse ? deck - 1 - i : i) - (deck - 1) / 2) * open;
      st.draw(i, centered(cx + k * fanX, cy + k * fanY, cardW, cardH));
    }
  };
  if (beat < 118) return fanDeck(beat, false);
  if (beat >= 429) return fanDeck(beat - 429, true);
  const s = beat - 118;
  const enter = span(s, 0, 30),
    exit = span(s, 280, 310);
  const alpha = enter - exit;
  const scale = 1 + (pullback - 1) * (ease(enter) - ease(exit));
  let climb = 0,
    slide = 0;
  for (let k = 0; k < 4; k++) {
    const a = 50 + k * 60,
      p = ease(span(s, a, a + 50));
    climb += p;
    slide += (k % 2 === 0 ? 1 : -1) * p;
  }
  const offset = slide * shiftAmt;
  const viewW = W / scale,
    viewH = H / scale;
  const rowReach = (viewH / 2 + cardH / 2) / pitchY;
  const colReach = (viewW / 2 + cardW / 2 + Math.abs(shiftAmt) + pitchX / 2) / pitchX;
  const perRow = Math.ceil(viewW / pitchX) + 2,
    pool = Math.max(1, e.n - 1);
  for (let row = Math.floor(climb - rowReach); row <= Math.ceil(climb + rowReach); row++) {
    const even = mod(row, 2) === 0;
    const rowX = (even ? 0 : 0.5) * pitchX + (even ? -offset : offset);
    const y = (row - climb) * pitchY;
    if (Math.abs(y) > viewH / 2 + cardH / 2) continue;
    for (let col = Math.floor(-colReach); col <= Math.ceil(colReach); col++) {
      const x = col * pitchX + rowX;
      if (Math.abs(x) > viewW / 2 + cardW / 2) continue;
      // The deck's top card anchors the wall at its first and last rows.
      const anchor = col === 0 && (row === 0 || row === 4);
      const image = anchor ? 0 : 1 + mod(row * perRow + col, pool);
      st.draw(image, centered(cx + x * scale, cy + y * scale, cardW * scale, cardH * scale), {
        alpha: anchor ? 1 : alpha,
      });
    }
  }
}
