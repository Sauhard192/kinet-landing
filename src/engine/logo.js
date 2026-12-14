// The project logo: one image laid over the whole composition. It sits on
// top of every card, ignores the composition's zoom, position and intro /
// outro, and is shared by every template.
//
// { src, name, size, opacity, margin, anchor, x, y }
//   size    – longer side, % of the frame's shorter side
//   opacity – 0–100
//   anchor  – one of ANCHORS: pinned to that corner / edge / centre, `margin`
//             (% of the shorter side) in from the frame edge, so it stays put
//             when the logo is resized or the frame ratio changes. null when
//             placed freely, at centre (x, y) in % of the frame.

export const ANCHORS = [
  "top-left", "top", "top-right",
  "left", "center", "right",
  "bottom-left", "bottom", "bottom-right",
];
export const LOGO_LIMITS = { size: [4, 40], opacity: [0, 100], margin: [0, 20] };

const clamp = (v, [lo, hi]) => Math.max(lo, Math.min(hi, v));
const num = (v, fallback) => (Number.isFinite(v) ? v : fallback);

export const newLogo = (src, name = "Logo") => ({
  src,
  name,
  size: 14,
  opacity: 100,
  margin: 4,
  anchor: "top-right",
  x: 85,
  y: 12,
});

// Bring a saved logo into the current shape. Older projects stored only the
// image; it was drawn top-right, which is where the new default puts it.
export function normalizeLogo(value) {
  if (typeof value === "string" && value) return newLogo(value);
  if (!value || typeof value !== "object" || typeof value.src !== "string" || !value.src) return null;
  return {
    src: value.src,
    name: typeof value.name === "string" && value.name ? value.name : "Logo",
    size: clamp(num(value.size, 14), LOGO_LIMITS.size),
    opacity: clamp(num(value.opacity, 100), LOGO_LIMITS.opacity),
    margin: clamp(num(value.margin, 4), LOGO_LIMITS.margin),
    anchor: ANCHORS.includes(value.anchor) ? value.anchor : null,
    x: clamp(num(value.x, 85), [0, 100]),
    y: clamp(num(value.y, 12), [0, 100]),
  };
}

// The logo's box in a (width × height) frame, for an image of the given
// aspect (width / height): { x, y, w, h }, top-left corner and size.
export function logoBox(logo, width, height, aspect = 1) {
  const min = Math.min(width, height),
    long = (min * logo.size) / 100,
    w = aspect >= 1 ? long : long * aspect,
    h = aspect >= 1 ? long / aspect : long;
  if (logo.anchor) {
    const cell = ANCHORS.indexOf(logo.anchor),
      m = (min * logo.margin) / 100;
    return {
      x: [m, (width - w) / 2, width - w - m][cell % 3],
      y: [m, (height - h) / 2, height - h - m][Math.floor(cell / 3)],
      w,
      h,
    };
  }
  return { x: (width * logo.x) / 100 - w / 2, y: (height * logo.y) / 100 - h / 2, w, h };
}

// The free placement (centre in %) that matches a box, e.g. to unpin an
// anchored logo before it is dragged or nudged.
export const freePlacement = (box, width, height) => ({
  anchor: null,
  x: clamp(((box.x + box.w / 2) / width) * 100, [0, 100]),
  y: clamp(((box.y + box.h / 2) / height) * 100, [0, 100]),
});
