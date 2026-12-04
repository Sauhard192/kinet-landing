// Spotlight & Focus templates as 2D layouts. Every pose is a pure function of
// the loop phase. Layout runs in canvas-style frame units (see multiscene.js
// `stage`): origin top-left, y down, short side = 10 units.
import { mod } from "./math.js";
import { stage, centered, setting, choice, lerp, span, inOutCubic } from "./multiscene.js";
import { beat } from "./carousel2d.js";

const u = 0.1; // 1% of the frame's short side
const ease = inOutCubic;
const scaled = (r, k) => centered(r.x + r.w / 2, r.y + r.h / 2, r.w * k, r.h * k);
const shifted = (r, dx) => ({ ...r, x: r.x + dx });
const mix = (a, b, t) => ({ x: lerp(a.x, b.x, t), y: lerp(a.y, b.y, t), w: lerp(a.w, b.w, t), h: lerp(a.h, b.h, t) });

// ── Center Stage ─────────────────────────────────────────────────────────
// One image at a time slides in from the right while fading and growing to
// full size, holds, then slides out to the left, optionally leaving a short
// ghost trail behind it.
export function centerStage(e) {
  const st = stage(e, 6);
  const travel = (setting(e, "travel", 60) / 100) * st.W,
    ghosts = choice(e, "ghosts", 1) === 1,
    card = scaled(st.content, setting(e, "cardSize", 86) / 100);
  const n = Math.max(2, e.n),
    { index, local } = beat(e.phase, n),
    image = mod(index, e.n),
    arrive = 0.3,
    leave = 0.75;
  if (local < leave) {
    const f = ease(span(local, 0, arrive));
    st.draw(image, shifted(scaled(card, lerp(0.9, 1, f)), travel * (1 - f)), { alpha: f });
    return;
  }
  const f = ease(span(local, leave, 1)),
    left = 1 - f;
  if (ghosts)
    for (let k = 3; k >= 1; k--) {
      const g = ease(span(local - k * 0.025, leave, 1));
      st.draw(image, shifted(scaled(card, lerp(1, 0.92, g)), -travel * g), { alpha: left * 0.12 * (4 - k) });
    }
  st.draw(image, shifted(scaled(card, lerp(1, 0.92, f)), -travel * f), { alpha: left });
}

// ── Focus Shift ──────────────────────────────────────────────────────────
// A large spotlight beside a rail of thumbnails (below it on portrait
// frames). Each beat the next thumbnail grows into the spotlight while the
// previous spotlight image shrinks to the end of the rail and the rest of
// the rail moves up one place.
export function focusShift(e) {
  const st = stage(e, 6);
  const box = st.content,
    portrait = st.H > st.W * 1.05,
    rail = setting(e, "railSize", 26) / 100,
    gap = u * setting(e, "gap", 2.5);
  const n = Math.max(3, e.n),
    thumbs = n - 1;
  let main, slots;
  if (portrait) {
    const size = box.h * rail,
      w = (box.w - gap * (thumbs - 1)) / thumbs;
    main = { x: box.x, y: box.y, w: box.w, h: box.h - size - gap };
    slots = Array.from({ length: thumbs }, (_, k) => ({ x: box.x + k * (w + gap), y: box.y + box.h - size, w, h: size }));
  } else {
    const size = box.w * rail,
      h = (box.h - gap * (thumbs - 1)) / thumbs;
    main = { x: box.x, y: box.y, w: box.w - size - gap, h: box.h };
    slots = Array.from({ length: thumbs }, (_, k) => ({ x: box.x + box.w - size, y: box.y + k * (h + gap), w: size, h }));
  }
  const { index, local } = beat(e.phase, n);
  const t = ease(span(local, 0, 0.4));
  const now = index,
    before = (index + n - 1) % n;
  const railNow = Array.from({ length: thumbs }, (_, k) => (now + k + 1) % n),
    railBefore = Array.from({ length: thumbs }, (_, k) => (before + k + 1) % n);
  const rectOf = (s) => {
    if (s === now) return mix(slots[railBefore.indexOf(s)] ?? slots[0], main, t);
    if (s === before) return mix(main, slots[thumbs - 1], t);
    return mix(slots[railBefore.indexOf(s)], slots[railNow.indexOf(s)], t);
  };
  for (const s of [...railNow.filter((s) => s !== before && s !== now), before, now]) st.draw(mod(s, e.n), rectOf(s));
}

// ── Deck Peel ────────────────────────────────────────────────────────────
// A centred deck whose cards peek out above one another. Each beat the front
// card drops out of the frame with a slight turn while the deck steps
// forward and the dropped image rejoins at the back.
export function deckPeel(e) {
  const st = stage(e, 6);
  const { W, H } = st;
  const w = u * setting(e, "cardSize", 48),
    h = w / e.ratio,
    peek = u * setting(e, "peek", 4);
  const card = centered(W / 2, H / 2, w, h);
  const n = Math.max(4, e.n),
    { index, local } = beat(e.phase, n),
    t = ease(span(local, 0, 0.45));
  const layers = [{ slot: index, depth: 4 - t }];
  for (let k = 3; k >= 1; k--) layers.push({ slot: (index + k) % n, depth: k - t });
  for (const { slot, depth } of layers)
    st.draw(mod(slot, e.n), { ...card, y: card.y - peek * depth }, { matrix: [1 - depth * 0.03, 0, 0, 1] });
  const drop = t * (H - card.y + u * 12);
  st.draw(mod(index, e.n), { ...card, y: card.y + drop }, { rot: ((5 * Math.PI) / 180) * t });
}

// ── Zoom Parallax ────────────────────────────────────────────────────────
// Ken Burns: each image slowly zooms and pans inside the frame, then the
// next one fades in on top, starting more zoomed in and panning at a
// slower rate for a parallax feel.
export function zoomParallax(e) {
  const st = stage(e, 6);
  const box = st.content,
    zoom = setting(e, "kenZoom", 12) / 100,
    pan = choice(e, "panDir", 0);
  const n = Math.max(1, e.n),
    { index, local } = beat(e.phase, n),
    fade = 0.18;
  const dir = (m) => (pan === 1 ? -1 : pan === 2 ? 1 : m % 2 === 0 ? -1 : 1);
  const show = (m, x, alpha, incoming) => {
    const k = incoming ? lerp(1 + zoom * 1.5, 1, x) : lerp(1, 1 + zoom, x),
      p = dir(m) * lerp(-0.5, 0.5, x) * (incoming ? 0.3 : 1);
    const w = box.w * k,
      h = box.h * k;
    const r = { x: box.x - ((w - box.w) / 2) * (1 + p), y: box.y - (h - box.h) / 2, w, h };
    const clipX = (box.x - r.x) / w,
      clipY = (box.y - r.y) / h;
    st.draw(m, r, { alpha, clipX, clipW: box.w / w, clipY, clipH: box.h / h });
  };
  show(index, local, 1, false);
  if (local > 1 - fade) show((index + 1) % n, 0, ease(span(local, 1 - fade, 1)), true);
}
