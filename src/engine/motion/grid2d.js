// Grid templates as 2D layouts: tiles fill grid cells, marquee rows and
// columns scroll, and a feed column flicks upward. Every pose is a pure
// function of the loop phase. Layout runs in canvas-style frame units (see
// multiscene.js `stage`): origin top-left, y down, short side = 10 units.
import { mod } from "./math.js";
import { stage, centered, setting, choice, lerp, span, clamp01, inOutCubic, cardBorder } from "./multiscene.js";
import { beat, slice } from "./carousel2d.js";

const u = 0.1; // 1% of the frame's short side
const ease = inOutCubic;
const smoothstep = (t) => {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
};
// Overshooting ease used for tiles popping in.
const popIn = (t) => 1 + 3.2 * Math.pow(t - 1, 3) + 2.2 * Math.pow(t - 1, 2);
// Deterministic pseudo-random sequence for a seed.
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
const scaled = (r, k) => centered(r.x + r.w / 2, r.y + r.h / 2, r.w * k, r.h * k);
const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });
// Columns for n tiles: 1, 2, 3, then 2 up to four tiles and 3 beyond
// (portrait frames stack 2 and 3 tiles and use 2 columns beyond that).
const columnsFor = (n, portrait) => (n <= 1 ? 1 : n === 2 ? (portrait ? 1 : 2) : n === 3 ? (portrait ? 1 : 3) : n <= 4 || portrait ? 2 : 3);
function cells(box, n, gap, portrait = false) {
  const cols = columnsFor(n, portrait),
    rows = Math.ceil(n / cols);
  const w = (box.w - gap * (cols - 1)) / cols,
    h = (box.h - gap * (rows - 1)) / rows;
  return Array.from({ length: n }, (_, i) => ({ x: box.x + (i % cols) * (w + gap), y: box.y + Math.floor(i / cols) * (h + gap), w, h }));
}
// Progress of tile `index` of `count` through t, with neighbouring tiles
// overlapping by `overlap` (0 = one after another, 1 = all together).
function staggered(t, index, count, overlap = 0) {
  if (count <= 1) return clamp01(t);
  const o = clamp01(overlap),
    len = 1 / (count - (count - 1) * o),
    start = index * len * (1 - o);
  return span(t, start, start + len);
}

// ── Grid Reveal ──────────────────────────────────────────────────────────
// Tiles fade and grow into the grid one after another (by rows, columns or
// diagonals), hold, then leave in reverse order.
export function gridReveal(e) {
  const st = stage(e, 6);
  const n = Math.max(1, e.n),
    grid = cells(st.content, n, u * setting(e, "gap", 3)),
    cols = columnsFor(n, false);
  const row = (i) => Math.floor(i / cols),
    col = (i) => i % cols;
  const order = choice(e, "revealOrder", 0);
  const ids = Array.from({ length: n }, (_, i) => i);
  const seq =
    order === 1
      ? [...ids].sort((a, b) => col(a) - col(b) || row(a) - row(b))
      : order === 2
        ? [...ids].sort((a, b) => row(a) + col(a) - (row(b) + col(b)) || row(a) - row(b))
        : ids;
  const t = e.phase;
  for (let i = 0; i < n; i++) {
    const k = seq.indexOf(i);
    const b = t < 0.65 ? ease(staggered(span(t, 0, 0.35), k, n, 0.5)) : 1 - ease(staggered(span(t, 0.65, 1), n - 1 - k, n, 0.5));
    st.draw(i, scaled(grid[i], 0.7 + 0.3 * b), { alpha: b });
  }
}

// ── Spotlight Zoom ───────────────────────────────────────────────────────
// Each beat one tile grows from its cell to fill the frame while the rest
// dim, then shrinks back.
export function spotlightZoom(e) {
  const st = stage(e, 6);
  const n = Math.max(1, e.n),
    grid = cells(st.content, n, u * setting(e, "gap", 3)),
    dim = setting(e, "dimming", 45) / 100;
  const { index, local } = beat(e.phase, n);
  const x = local < 0.22 ? ease(span(local, 0, 0.22)) : local < 0.78 ? 1 : 1 - ease(span(local, 0.78, 1));
  for (let i = 0; i < n; i++) if (i !== index) st.draw(i, grid[i], { alpha: 1 - dim * x });
  st.draw(index, mix(grid[index], st.content, x));
}

// ── Flip Grid ────────────────────────────────────────────────────────────
// Half as many tiles as images; each tile flips to its second image and
// back, in a ripple across the grid.
export function flipGrid(e) {
  const st = stage(e, 6);
  const n = Math.max(1, e.n),
    tiles = Math.max(3, Math.round(n / 2)),
    grid = cells(st.content, tiles, u * setting(e, "gap", 3));
  const horizontal = choice(e, "flipAxis", 0) === 0,
    turn = 0.12;
  for (let k = 0; k < tiles; k++) {
    const m = mod(e.phase - k * 0.13 + 1, 1);
    let squash = 1,
      back;
    if (m < turn) {
      const w = ease(m / turn);
      squash = Math.abs(Math.cos(Math.PI * w));
      back = w >= 0.5;
    } else if (m < 0.5) back = true;
    else if (m < 0.5 + turn) {
      const w = ease((m - 0.5) / turn);
      squash = Math.abs(Math.cos(Math.PI * w));
      back = w < 0.5;
    } else back = false;
    const s = Math.max(squash, 0.001);
    st.draw(mod(back ? k + tiles : k, n), grid[k], { matrix: horizontal ? [s, 0, 0, 1] : [1, 0, 0, s] });
  }
}

// ── Pop Grid ─────────────────────────────────────────────────────────────
// Every tile pops in (with overshoot), stays for Visible share of the loop,
// then shrinks away, each on its own offset cycle.
export function popGrid(e) {
  const st = stage(e, 6);
  const n = Math.max(1, e.n),
    grid = cells(st.content, n, u * setting(e, "gap", 3), st.H > st.W * 1.05);
  const shown = setting(e, "visibleShare", 62) / 100,
    rise = (1 - shown) / 2,
    fall = 1 - rise;
  const rand = seeded(42),
    offsets = Array.from({ length: n }, () => rand());
  for (let i = 0; i < n; i++) {
    const h = (e.phase + offsets[i]) % 1;
    const b = h < rise ? span(h, 0, rise) : h < fall ? 1 : 1 - span(h, fall, 1);
    if (b <= 0) continue;
    const k = h < rise ? popIn(b) : b;
    st.draw(i, scaled(grid[i], Math.max(0.001, k)), { alpha: Math.min(1, b * 1.6) });
  }
}

// ── Ticker Loop ──────────────────────────────────────────────────────────
// Tilted marquee rows (or columns) scrolling, alternate rows opposed or all
// the same way. Movement can add zoom pulses, or a camera that hops between
// random waypoints, zooming in at each.
export function tickerLoop(e) {
  const st = stage(e, 6);
  const { W, H, content } = st;
  const vertical = choice(e, "axis", 0) === 1,
    angle = (setting(e, "tickerTilt", -6) * Math.PI) / 180,
    rowGap = u * setting(e, "rowGap", 4),
    opposed = choice(e, "tickerFlow", 0) === 0;
  const along = vertical ? H : W,
    across = vertical ? W : H,
    reach = along * 1.6,
    depth = across * 1.5;
  const mode = choice(e, "tickerMotion", 0),
    base = setting(e, "rowSize", 45) / 100;
  const pause = setting(e, "pause", 35) / 100;
  let pulseT = 0,
    progress = e.phase;
  if (mode === 1) {
    const pulses = Math.max(1, Math.round(setting(e, "pulseCount", 3)));
    const { index, local } = beat(e.phase, pulses);
    pulseT = local;
    const half = (1 - pause) / 2;
    let p;
    if (local < half) {
      const y = local / half;
      p = 0.5 * (1 - (1 - y) * (1 - y));
    } else if (local < 1 - half) p = 0.5;
    else {
      const y = (local - (1 - half)) / half;
      p = 0.5 + 0.5 * y * y;
    }
    progress = (index + p) / pulses;
  }
  const rowScale = base + (mode === 1 ? (setting(e, "pulseAmount", 25) / 100) * Math.sin(Math.PI * pulseT) ** 2 : 0);
  let camZoom = 1,
    lookX = W / 2,
    lookY = H / 2;
  if (mode === 2) {
    const stops = Math.max(2, Math.round(setting(e, "spinStops", 5))),
      amount = setting(e, "waypointZoom", 1.8),
      hold = pause / 2;
    const rand = seeded(8001511),
      mx = content.w * 0.18,
      my = content.h * 0.18;
    const points = Array.from({ length: stops }, () => ({
      x: content.x + mx + rand() * (content.w - 2 * mx),
      y: content.y + my + rand() * (content.h - 2 * my),
    }));
    const { index, local } = beat(e.phase, stops);
    const q = span(local, hold, 1 - hold),
      k = smoothstep(q),
      zoomed = 1 - Math.sin(Math.PI * q);
    const next = points[(index + 1) % stops];
    lookX = lerp(W / 2, lerp(points[index].x, next.x, k), zoomed);
    lookY = lerp(H / 2, lerp(points[index].y, next.y, k), zoomed);
    camZoom = 1 + (amount - 1) * zoomed;
    const creep = setting(e, "creepSpeed", 15) / 100;
    progress = (index + (1 - creep) * k + creep * local) / stops;
  }
  const cam = camZoom > 1.001;
  const row0 = across * base,
    pitch = across * rowScale,
    thick = Math.max(0.01, pitch - rowGap),
    rows = Math.max(2, Math.round(depth / row0)),
    first = -(rows * pitch) / 2 + rowGap / 2;
  const w = vertical ? thick : thick * e.ratio,
    h = vertical ? thick / e.ratio : thick,
    len = vertical ? h : w,
    space = u * 3,
    n = Math.max(4, e.n),
    belt = (len + space) * n,
    wraps = Math.ceil(reach / belt) + 2;
  const c = Math.cos(angle),
    s = Math.sin(angle);
  for (let r = 0; r < rows; r++) {
    const sign = opposed && r % 2 === 1 ? 1 : -1,
      cross = first + r * pitch,
      shift = progress * belt * sign + r * (len + space) * 1.5;
    for (let z = -wraps; z <= wraps; z++)
      for (let i = 0; i < n; i++) {
        const at = i * (len + space) + z * belt + shift - len / 2;
        if (at > reach / 2 + len || at + len < -reach / 2 - len) continue;
        const lx = (vertical ? cross : at) + w / 2,
          ly = (vertical ? at : cross) + h / 2;
        let x = W / 2 + lx * c - ly * s,
          y = H / 2 + lx * s + ly * c,
          k = 1;
        if (cam) {
          x = W / 2 + (x - lookX) * camZoom;
          y = H / 2 + (y - lookY) * camZoom;
          k = camZoom;
        }
        if (x < -w * k * 2 || x > W + w * k * 2 || y < -h * k * 2 || y > H + h * k * 2) continue;
        st.draw(i, centered(x, y, w * k, h * k), { rot: angle });
      }
  }
}

// ── Ticker Tilt ──────────────────────────────────────────────────────────
// Marquee rows laid on a plane tilted away from the camera: rows nearer the
// top recede and shrink in perspective. Rows run opposed, the same way, or
// start one after another (staggered).
export function tickerTilt(e) {
  const st = stage(e, 6);
  const { W, H } = st;
  const size = setting(e, "rowSize", 32) / 100,
    rowGap = u * setting(e, "rowGap", 4),
    flow = choice(e, "tickerFlow", 0),
    dir = choice(e, "flowDirection", 0) === 1 ? 1 : -1,
    delay = setting(e, "rowDelay", 8) / 100;
  const n = Math.max(4, e.n),
    pitch = Math.max(0.02, H * size),
    h = Math.max(0.01, pitch - rowGap),
    w = h * e.ratio,
    space = u * 3,
    belt = (w + space) * n;
  const tilt = (setting(e, "tilt", 30) * Math.PI) / 180,
    ts = Math.sin(tilt),
    tc = Math.cos(tilt),
    persp = setting(e, "perspective", 60) / 100;
  // The plane: `deep` units tall, `wide` wide, viewed from `cam` away.
  const deep = H * 2.4,
    cam = deep * (1.4 - 0.9 * persp),
    edge = cam / (cam + (deep / 2) * Math.abs(ts)),
    wide = (W / edge) * 1.06;
  const project = (py) => {
    const d = deep / 2 - py,
      k = cam / (cam + d * ts);
    return { k, y: H / 2 - d * tc * k, ok: cam + d * ts > cam * 1e-3 };
  };
  const rows = Math.ceil(deep / pitch) + 1,
    wraps = Math.ceil(wide / belt) + 2,
    strips = 6;
  for (let r = 0; r < rows; r++) {
    const sign = flow === 0 && r % 2 === 1 ? -dir : dir,
      top = r * pitch + rowGap / 2;
    let shift;
    if (flow === 2) {
      const start = Math.min(delay * r, 0.85),
        p = span(e.phase, start, 1);
      shift = sign * belt * (start > 0 ? ease(p) : p);
    } else shift = e.phase * belt * sign + r * (w + space) * 1.5;
    for (let z = -wraps; z <= wraps; z++)
      for (let i = 0; i < n; i++) {
        const px = i * (w + space) + z * belt + shift - w / 2;
        if (px > wide + w || px + w < -w) continue;
        // The card's true outline on the tilted plane, shared by its strips.
        const bent = {
          border: cardBorder(h, w, e.s.radius ?? 0),
          map: (a, v) => {
            const q = project(top + a * h);
            if (!q.ok) return [NaN, NaN];
            return [W / 2 + (px + w / 2 - wide / 2 + v * w) * q.k, q.y];
          },
        };
        for (let k = 0; k < strips; k++) {
          const y0 = top + (k * h) / strips,
            y1 = top + ((k + 1) * h) / strips;
          const a = project(y0),
            b = project(y1);
          if (!a.ok || !b.ok || b.y <= a.y || b.y < -0.2 || a.y > H + 0.2) continue;
          const mid = project((y0 + y1) / 2).k;
          const cx = W / 2 + (px + w / 2 - wide / 2) * mid;
          if (Math.abs(cx - W / 2) > W / 2 + w * mid) continue;
          slice(st, i, "y", w, h, k / strips, (k + 1) / strips, a.y, b.y, cx, w * mid, { bent });
        }
      }
  }
}

// ── Column Drift ─────────────────────────────────────────────────────────
// Three columns of cards drift vertically, the middle one against the outer
// two, clipped to the content area.
export function columnDrift(e) {
  const st = stage(e, 6);
  const box = st.content,
    gap = u * setting(e, "gap", 3),
    cols = 3;
  const per = Math.max(2, Math.round(e.n / cols)),
    w = (box.w - gap * (cols - 1)) / cols,
    h = w / e.ratio,
    loop = per * (h + gap);
  for (let c = 0; c < cols; c++) {
    const sign = c === 1 ? -1 : 1,
      x = box.x + c * (w + gap),
      shift = e.phase * loop * sign;
    for (let k = 0; k < per; k++) {
      const image = c * per + k,
        at = mod(k * (h + gap) + shift, loop);
      for (let y = box.y + at - loop * Math.ceil((at + box.h) / loop); y < box.y + box.h; y += loop) {
        if (y + h < box.y) continue;
        const clipY = Math.max(0, (box.y - y) / h),
          clipH = Math.min(1, (box.y + box.h - y) / h) - clipY;
        if (clipH <= 0) continue;
        st.draw(image, { x, y, w, h }, { clipY, clipH });
      }
    }
  }
}

// ── Feed Scroll ──────────────────────────────────────────────────────────
// A staggered column of cards scrolls up like a social feed: a flick per
// card with a rest between (or steady), the newest card fading or sliding
// in at the bottom.
const lanePattern = [2, 1, 0, 1],
  pitchPattern = [0.85, 1.15];
export function feedScroll(e) {
  const st = stage(e, 6);
  const { H, content } = st;
  const box = { x: content.x, y: 0, w: content.w, h: H };
  const w = box.w * (setting(e, "cardSize", 52) / 100),
    h = w / e.ratio,
    pitch = h * (setting(e, "feedSpacing", 70) / 100),
    lanes = (box.w - w) * (setting(e, "laneSpread", 100) / 100),
    fadeIn = Math.max(0.1, setting(e, "fadeIn", 50) / 100);
  const move = setting(e, "flickLength", 55) / 100,
    rest = Math.max(0.1, (1 - move) / 2),
    glide = Math.min(move, 1 - rest),
    tail = 1 - rest - glide;
  const flicks = choice(e, "feedMotion", 0) === 0,
    slide = flicks && choice(e, "feedEnter", 0) === 1;
  const n = Math.max(4, e.n);
  const ys = [];
  let total = 0;
  for (let i = 0; i < n; i++) {
    ys.push(total);
    total += pitch * pitchPattern[i % pitchPattern.length];
  }
  const step = e.phase * n,
    index = Math.floor(step),
    local = step - index;
  const from = index >= n ? total : ys[index],
    to = index + 1 >= n ? total : ys[index + 1];
  const lag = flicks ? setting(e, "stagger", 0) / 100 : 0,
    newest = Math.min(n - 1, Math.floor(box.h / pitch) + 1);
  for (let i = 0; i < n; i++) {
    const age = mod(i - index, n);
    let scroll;
    if (!flicks) scroll = e.phase * total;
    else if (slide && age === newest) scroll = from - pitch + (to - from + pitch) * ease(span(local, 0, rest + glide / 3));
    else {
      const far = clamp01((newest - Math.min(age, newest)) / newest),
        len = glide / (1 + far * lag * 4),
        wait = Math.min(far * lag * tail, 1 - rest - len);
      scroll = from + (to - from) * ease(clamp01((local - rest - wait) / len));
    }
    const y = box.y + mod(ys[i] - scroll, total) - h;
    if (y > box.y + box.h || y + h < box.y) continue;
    let alpha;
    if (flicks) alpha = age > newest ? 0 : age < newest || slide ? 1 : ease(span(local, rest * (1 - fadeIn), rest));
    else {
      const shown = (box.h - (y - box.y)) / h;
      alpha = clamp01((shown - (1 - fadeIn)) / fadeIn);
    }
    if (alpha <= 0) continue;
    const lane = (n % lanePattern.length === 1 && i === n - 1 ? 0 : lanePattern[i % lanePattern.length]) - 1;
    st.draw(i, { x: box.x + (box.w - w) / 2 + (lane * lanes) / 2, y, w, h }, { alpha });
  }
}
