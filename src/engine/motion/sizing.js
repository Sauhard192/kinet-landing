import { mod } from "./math.js";

// Reserve the tallest active image in Auto mode so mixed image proportions fit.
// Density is a render concern: none of these helpers changes media or slot count.
export function gapFor(e, width, height = width / e.ratio) {
  return (
    Math.max(0.08, Math.min(width, height) * 0.04) +
    (Math.min(width, height) * Math.max(0, e.s.gap)) / 100
  );
}
export function footprint(e, width, scale = 1) {
  const w = width * scale,
    h = w / e.ratio,
    gap = gapFor(e, w, h);
  return {
    w,
    h,
    gap,
    dx: w + gap,
    dy: h + gap,
    diameter: Math.hypot(w, h) + gap,
  };
}
export function gridCapacity(e, width, { overscan = 0, area = 0.88 } = {}) {
  const f = footprint(e, width);
  let cols = Math.max(1, Math.floor((e.fw * area + f.gap) / f.dx)) + overscan;
  let rows = Math.max(1, Math.floor((e.fh * area + f.gap) / f.dy)) + overscan;
  // Bounded work even at minimum card size in a tall frame.
  cols = Math.min(16, cols);
  rows = Math.min(Math.floor(256 / cols), rows);
  return { ...f, cols, rows, count: cols * rows };
}
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
export function gridPage(e, count) {
  const cycles = count >= e.n ? 1 : e.n / gcd(e.n, count),
    cursor = e.phase * cycles;
  return { phase: mod(cursor), offset: Math.floor(cursor) * count };
}
export function ringRadius(
  e,
  count,
  width,
  base,
  { tangent = false, vertical = false } = {},
) {
  if (count < 2) return base;
  const f = footprint(e, width);
  const extent = tangent ? (vertical ? f.dy : f.dx) : f.diameter;
  const halfAngle = Math.PI / Math.max(3, count);
  return Math.max(
    base,
    extent / (2 * (tangent ? Math.tan(halfAngle) : Math.sin(halfAngle))),
  );
}
export const gapTemplates = new Set([
  "Sphere Wall",
  "Globe Gallery",
  "Sphere Cascade",
  "Cylinder Roll",
  "Curved Parallax",
  "Cards Spiral",
  "Cover Ring",
  "Cover Ring Vertical",
  "Triple Scene",
  "Fan Shuffle",
  "Sweep Ring",
  "Grid Zoom Strip",
  "Spread Rows",
  "Spread Columns",
  "Orbit Showcase",
  "Orbit Bloom",
  "Orbit Carousel",
  "Photo Orbit",
  "Focus Orbit",
  "Vortex Spin",
  "Wheel Spin",
  "Wheel Spin Bottom",
  "Card Totem",
  "Film Strip",
  "Wheel Carousel",
  "Cover Flow",
  "Cover Flow Vertical",
  "Carousel Flow",
  "Diagonal Carousel",
  "Focus Slider",
  "Mosaic Marquee",
  "Grid Reveal",
  "Spotlight Zoom",
  "Flip Grid",
  "Pop Grid",
  "Ticker Loop",
  "Ticker Tilt",
  "Column Drift",
  "Feed Scroll",
  "Center Stage",
  "Focus Shift",
  "Split Reveal",
  "Position Dance",
]);
