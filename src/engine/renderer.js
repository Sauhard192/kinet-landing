import { shadowSpreadFilter, shadowStyle } from "./shadow.js";
import { cardAspect, centeredCrop, imageSize } from "./crop.js";
import { settingsAt } from "./model.js";
import { motionLayout } from "./motion/index.js";
import { gifFrame, isGifCanvas, isGifSource, loadGif } from "./gif.js";
import { logoBox } from "./logo.js";
const cache = new Map();
// With a `time`, an animated GIF gives the canvas showing its frame at that
// time (see gif.js); otherwise, and while it decodes, its still image.
function imageFor(src, time) {
  if (!src) return null;
  if (time !== undefined && isGifSource(src)) {
    const frame = gifFrame(src, time);
    if (frame) return frame;
  }
  if (!cache.has(src)) {
    const i = new Image();
    i.src = src;
    cache.set(src, i);
  }
  const i = cache.get(src);
  return i.complete && i.naturalWidth ? i : null;
}
// Photos (stills and GIF frames) as opposed to placeholder canvases.
const isPhoto = (img) => img instanceof HTMLImageElement || isGifCanvas(img);
// Pre-shrunk copies of each image, each half the size of the last.
// Canvas drawImage samples a big image drawn small with a plain bilinear
// filter, so thin bright details (lines, text, grain) skip pixels unevenly
// and shimmer as a card moves. Drawing from the copy nearest the on-screen
// size keeps every shrink under 2x, which the filter handles cleanly.
// A GIF's canvas bumps `version` on each new frame; its copies are then
// redrawn into the same canvases as they are needed.
const mipCache = new WeakMap();
function mipLevel(img, level) {
  if (level <= 0 || !isPhoto(img)) return img;
  let mips = mipCache.get(img);
  if (!mips) mipCache.set(img, (mips = { levels: [img], valid: 1, version: img.version }));
  if (mips.version !== img.version) {
    mips.version = img.version;
    mips.valid = 1;
  }
  for (let k = mips.valid; k <= level; k++) {
    const prev = mips.levels[k - 1],
      { width, height } = imageSize(prev);
    if (width < 16 || height < 16) return prev;
    let next = mips.levels[k];
    if (!next) {
      next = mips.levels[k] = document.createElement("canvas");
      next.width = Math.max(1, Math.round(width / 2));
      next.height = Math.max(1, Math.round(height / 2));
    }
    const g = next.getContext("2d");
    g.clearRect(0, 0, next.width, next.height);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    g.drawImage(prev, 0, 0, next.width, next.height);
    mips.valid = k + 1;
  }
  return mips.levels[level];
}
// Copy `crop` of `img` from the given pre-shrunk copy: [source, sx, sy, sw, sh].
function cropFrom(img, level, crop) {
  const source = mipLevel(img, level),
    full = imageSize(img),
    small = imageSize(source),
    kx = small.width / full.width,
    ky = small.height / full.height;
  return [source, crop.x * kx, crop.y * ky, crop.width * kx, crop.height * ky];
}
// Scratch layer for blending faded cards, reused by every card.
let layer;
// Lighter drawing for touch-device previews (render's `lite` option): faded
// cards skip the two-copy blend through `layer`.
let lite = false;
// Layer for a faded bent card's slices (see render), and one for tinting
// its shadow.
let sliceLayer, tintLayer;
// Draw the `crop` part of `img` into the (w × h) card at the origin. Between
// two pre-shrunk sizes, blend the larger and smaller copy by how far the
// on-screen size sits between them. Picking just one copy lets thin lines
// flash sharp then soft as a card moves or scales; the blend keeps them steady.
// `part` ([x, y, w, h] in card fractions) draws only that piece of the card.
function drawCard(ctx, img, crop, w, h, part = null) {
  const [fx, fy, fw, fh] = part || [0, 0, 1, 1],
    piece = { x: crop.x + fx * crop.width, y: crop.y + fy * crop.height, width: fw * crop.width, height: fh * crop.height },
    dest = [-w / 2 + fx * w, -h / 2 + fy * h, fw * w, fh * h];
  if (!isPhoto(img)) {
    ctx.drawImage(img, piece.x, piece.y, piece.width, piece.height, ...dest);
    return;
  }
  const m = ctx.getTransform(),
    onScreen = Math.sqrt(Math.abs(m.a * m.d - m.b * m.c)) * Math.min(w, h),
    perPixel = Math.min(crop.width, crop.height) / Math.max(1, onScreen),
    exact = Math.max(0, Math.log2(perPixel)),
    level = Math.floor(exact),
    mix = exact - level,
    near = cropFrom(img, level, piece),
    far = cropFrom(img, level + 1, piece);
  if (mix <= 0.01 || far[0] === near[0]) {
    ctx.drawImage(...near, ...dest);
    return;
  }
  const alpha = ctx.globalAlpha;
  if (alpha >= 0.999) {
    // Opaque card: the smaller copy simply goes on top at the blend amount.
    // It is enlarged, which a plain bilinear filter does cleanly; the "high"
    // setting would switch to a much slower bicubic filter for no visible gain.
    ctx.drawImage(...near, ...dest);
    ctx.globalAlpha = mix;
    ctx.imageSmoothingQuality = "medium";
    ctx.drawImage(...far, ...dest);
    ctx.imageSmoothingQuality = "high";
    ctx.globalAlpha = alpha;
    return;
  }
  // A faded strip of a card (bent cards draw as many strips) uses the nearer
  // copy alone. Blending through the layer below costs a clear, two draws and
  // a copy per strip, which made curved templates far too slow on phones.
  // Phone previews do the same for whole faded cards (see `lite`).
  if (part || lite) {
    ctx.drawImage(...(mix < 0.5 ? near : far), ...dest);
    return;
  }
  // Faded card: blend at full opacity on a layer in screen space, then copy
  // it pixel for pixel, so the card's opacity applies once, not twice.
  const xs = [], ys = [];
  const [dx, dy, dw, dh] = dest;
  for (const [u, v] of [[dx, dy], [dx + dw, dy], [dx + dw, dy + dh], [dx, dy + dh]]) {
    xs.push(m.a * u + m.c * v + m.e);
    ys.push(m.b * u + m.d * v + m.f);
  }
  const left = Math.max(0, Math.floor(Math.min(...xs)) - 2),
    top = Math.max(0, Math.floor(Math.min(...ys)) - 2),
    width = Math.min(ctx.canvas.width, Math.ceil(Math.max(...xs)) + 2) - left,
    height = Math.min(ctx.canvas.height, Math.ceil(Math.max(...ys)) + 2) - top;
  if (!(width > 0 && height > 0)) return;
  layer ??= document.createElement("canvas");
  if (layer.width < width || layer.height < height) {
    layer.width = Math.max(layer.width, width);
    layer.height = Math.max(layer.height, height);
  }
  const g = layer.getContext("2d");
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalAlpha = 1;
  g.clearRect(0, 0, width, height);
  g.setTransform(m.a, m.b, m.c, m.d, m.e - left, m.f - top);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = "high";
  g.drawImage(...near, ...dest);
  g.globalAlpha = mix;
  g.imageSmoothingQuality = "medium";
  g.drawImage(...far, ...dest);
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.drawImage(layer, 0, 0, width, height, left, top, width, height);
  ctx.restore();
}
// Affine map taking triangle `s` onto triangle `d`, as canvas transform args.
function triangleMap([s0, s1, s2], [d0, d1, d2]) {
  const ux = s1[0] - s0[0], uy = s1[1] - s0[1],
    vx = s2[0] - s0[0], vy = s2[1] - s0[1],
    det = ux * vy - vx * uy || 1e-9;
  const px = d1[0] - d0[0], py = d1[1] - d0[1],
    qx = d2[0] - d0[0], qy = d2[1] - d0[1];
  const a = (px * vy - qx * uy) / det,
    b = (py * vy - qy * uy) / det,
    c = (qx * ux - px * vx) / det,
    d = (qy * ux - py * vx) / det;
  return [a, b, c, d, d0[0] - a * s0[0] - c * s0[1], d0[1] - b * s0[0] - d * s0[1]];
}
const tracePath = (ctx, points) => {
  ctx.beginPath();
  points.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
  ctx.closePath();
};
// One slice of a bent card, drawn onto its four true corners as two affine
// triangles. Neighbouring slices share corners, so the image runs on unbroken
// across them. Context: translated to the card centre and rotated, pixels.
function drawSlice(ctx, c, img, w, h, k, shadow) {
  const { a0, a1, axis } = c.quad;
  const across = axis === "x" ? h : w,
    along = axis === "x" ? w : h;
  const toCard = ([a, v]) => (axis === "x" ? [(a - 0.5) * along, v * across] : [v * across, (a - 0.5) * along]);
  const src = [[a0, -0.5], [a0, 0.5], [a1, 0.5], [a1, -0.5]].map(toCard),
    dst = c.quad.points.map(([x, y]) => [x * k, y * k]);
  // Run each slice half a pixel into its neighbours so anti-aliased edges
  // overlap instead of letting the background show through as a seam.
  const reach = (p, q) => {
    const dx = p[0] - q[0], dy = p[1] - q[1], l = Math.hypot(dx, dy) || 1;
    return [p[0] + (dx / l) * 0.5, p[1] + (dy / l) * 0.5];
  };
  const grown = [reach(dst[0], dst[3]), reach(dst[1], dst[2]), reach(dst[2], dst[1]), reach(dst[3], dst[0])];
  // The image piece the slice needs, with a margin so filtering at its ends
  // samples real neighbouring pixels.
  const pad = 0.25 * (a1 - a0),
    lo = Math.max(0, a0 - pad),
    hi = Math.min(1, a1 + pad),
    part = axis === "x" ? [lo, 0, hi - lo, 1] : [0, lo, 1, hi - lo];
  const dims = imageSize(img),
    crop = centeredCrop(dims.width, dims.height, w / h);
  ctx.globalAlpha = c.opacity;
  if (shadow) {
    ctx.save();
    tracePath(ctx, dst);
    ctx.shadowColor = shadow.rgba;
    ctx.shadowBlur = shadow.blur;
    ctx.shadowOffsetX = shadow.x;
    ctx.shadowOffsetY = shadow.y;
    ctx.fillStyle = "#333";
    ctx.fill();
    ctx.restore();
  }
  if (c.outline) {
    tracePath(ctx, c.outline.map(([x, y]) => [x * k, y * k]));
    ctx.clip();
  }
  tracePath(ctx, grown);
  ctx.clip();
  // Each triangle is clipped to its side of the shared diagonal, nudged half a
  // pixel over it; both maps agree along the diagonal, so the overlap is clean.
  for (const [tri, side] of [[[0, 1, 2], 1], [[0, 2, 3], 3]]) {
    const p = dst[0], q = dst[2];
    const ex = q[0] - p[0], ey = q[1] - p[1], el = Math.hypot(ex, ey) || 1;
    const tx = ex / el, ty = ey / el;
    let nx = -ty, ny = tx;
    if ((dst[side][0] - p[0]) * nx + (dst[side][1] - p[1]) * ny < 0) (nx = -nx), (ny = -ny);
    const far = 1e5;
    ctx.save();
    tracePath(ctx, [
      [p[0] - tx * far - nx * 0.5, p[1] - ty * far - ny * 0.5],
      [q[0] + tx * far - nx * 0.5, q[1] + ty * far - ny * 0.5],
      [q[0] + tx * far + nx * far, q[1] + ty * far + ny * far],
      [p[0] - tx * far + nx * far, p[1] - ty * far + ny * far],
    ]);
    ctx.clip();
    ctx.transform(...triangleMap(tri.map((n) => src[n]), tri.map((n) => dst[n])));
    drawCard(ctx, img, crop, w, h, part);
    if (c.shade < 1) {
      ctx.fillStyle = `rgba(0,0,0,${1 - c.shade})`;
      const [fx, fy, fw, fh] = part;
      ctx.fillRect(-w / 2 + fx * w, -h / 2 + fy * h, fw * w, fh * h);
    }
    ctx.restore();
  }
}
function cover(ctx, img, x, y, w, h) {
  const scale = Math.max(w / img.width, h / img.height);
  ctx.drawImage(
    img,
    x + (w - img.width * scale) / 2,
    y + (h - img.height * scale) / 2,
    img.width * scale,
    img.height * scale,
  );
}
const placeholderSources = Array.from({ length: 9 }, (_, index) =>
  `${import.meta.env?.BASE_URL ?? "/"}assets/images/placeholders/placeholder-${String(index + 1).padStart(2, "0")}.webp`,
);

export function sampleCard(index, mono = false) {
  if (!mono) {
    const image = imageFor(placeholderSources[index % placeholderSources.length]);
    if (image) return image;
  }
  // Neutral cards remain available for template diagrams and while images load.
  const key = `sample-neutral-${index % 8}`;
  if (cache.has(key)) return cache.get(key);
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 480;
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = [
    "#77797e", "#92949a", "#818388", "#a2a4aa",
    "#898b90", "#b0b2b7", "#96989d", "#74767c",
  ][index % 8];
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  cache.set(key, canvas);
  return canvas;
}
// Editor hover: keep every card showing `slot` at full strength and fade the
// rest toward the background. Exports and previews never pass a slot.
export const FOCUS_DIM = 0.2;
export function focusCards(cards, slot) {
  if (!(slot >= 0)) return cards;
  for (const card of cards) if (card.i !== slot) card.opacity *= FOCUS_DIM;
  return cards;
}
export function cardTexture(project, i, mono, time) {
  return mono
    ? sampleCard(i, true)
    : imageFor(project.media[i % project.count]?.src, time) || sampleCard(i, false);
}
export function render(
  ctx,
  width,
  height,
  project,
  time,
  { mono = false, hitboxes = [], focusSlot = -1, lite: liteDraw = false } = {},
) {
  lite = liteDraw;
  const s = settingsAt(project, time);
  const shadow = shadowStyle(project, s, width, height);
  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = mono ? "#111115" : project.bg;
  if (project.bgMode === "Gradient") {
    // Canvas coordinates: 0° points right; 90° points down.
    const angle = (s.gradientAngle ?? Math.atan2(height,width)*180/Math.PI)*Math.PI/180;
    const dx = Math.cos(angle), dy = Math.sin(angle);
    const extent = (Math.abs(width*dx)+Math.abs(height*dy))/2;
    const g = ctx.createLinearGradient(
      width/2-dx*extent, height/2-dy*extent,
      width/2+dx*extent, height/2+dy*extent,
    );
    g.addColorStop(0, project.bg);
    g.addColorStop(1, project.bg2);
    ctx.fillStyle = g;
  }
  ctx.fillRect(0, 0, width, height);
  if (project.bgMode === "Image") {
    let bg = imageFor(project.bgImage, time);
    if (bg) cover(ctx, bg, 0, 0, width, height);
  }
  const unit = ((Math.min(width, height) / 10) * s.zoom) / 100;
  const cx = width * (0.5 + s.x / 100),
    cy = height * (0.5 + s.y / 100);
  const { cards } = motionLayout(project, time, {
    aspectFor: (i) => cardAspect(project, cardTexture(project, i, mono)),
  });
  focusCards(cards, focusSlot);
  cards.sort((a, b) => a.z - b.z);
  hitboxes.length = 0;
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  // A faded or shaded card drawn in pieces (a bent card's slices or strips,
  // marked by a shared `group`): the pieces go on a layer at full strength,
  // then the card is shaded and laid down once at its opacity. Faded or
  // shaded one by one, the pieces' overlapping edges show as stripes. Only
  // the card's own area (`box`, in canvas pixels) is shaded, copied and
  // cleared, which keeps the layer cheap and always clean between cards.
  // With shadows on, the whole card's shadow is cast once from its finished
  // outline; cast piece by piece, the pieces' seams show as lines.
  let fading = null;
  const startLayer = (c, shade, cardShadow = null) => {
    if (fading) return fading;
    sliceLayer ??= document.createElement("canvas");
    if (sliceLayer.width !== ctx.canvas.width || sliceLayer.height !== ctx.canvas.height) {
      sliceLayer.width = ctx.canvas.width;
      sliceLayer.height = ctx.canvas.height;
    }
    const g = sliceLayer.getContext("2d");
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.imageSmoothingEnabled = true;
    g.imageSmoothingQuality = "high";
    return (fading = { group: c.group, opacity: c.opacity, shade, shadow: cardShadow, g, box: [Infinity, Infinity, -Infinity, -Infinity] });
  };
  // Grow the layer's box by points (x, y) under transform m, plus a margin.
  const growBox = (m, points, margin) => {
    const box = fading.box;
    for (const [u, v] of points) {
      const px = m.a * u + m.c * v + m.e,
        py = m.b * u + m.d * v + m.f;
      box[0] = Math.min(box[0], px - margin);
      box[1] = Math.min(box[1], py - margin);
      box[2] = Math.max(box[2], px + margin);
      box[3] = Math.max(box[3], py + margin);
    }
  };
  const settle = () => {
    if (!fading) return;
    const { g, box, opacity, shade, shadow: cast } = fading;
    const x0 = Math.max(0, Math.floor(box[0])),
      y0 = Math.max(0, Math.floor(box[1])),
      bw = Math.min(sliceLayer.width, Math.ceil(box[2])) - x0,
      bh = Math.min(sliceLayer.height, Math.ceil(box[3])) - y0;
    if (bw > 0 && bh > 0) {
      g.save();
      g.setTransform(1, 0, 0, 1, 0, 0);
      if (shade < 0.999) {
        g.globalCompositeOperation = "source-atop";
        g.fillStyle = `rgba(0,0,0,${1 - shade})`;
        g.fillRect(x0, y0, bw, bh);
        g.globalCompositeOperation = "source-over";
      }
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = opacity;
      if (cast?.spread) {
        // Spread: tint the outline, then grow or shrink and blur it.
        tintLayer ??= document.createElement("canvas");
        if (tintLayer.width < bw || tintLayer.height < bh) {
          tintLayer.width = Math.max(tintLayer.width, bw);
          tintLayer.height = Math.max(tintLayer.height, bh);
        }
        const t = tintLayer.getContext("2d");
        t.clearRect(0, 0, bw, bh);
        t.drawImage(sliceLayer, x0, y0, bw, bh, 0, 0, bw, bh);
        t.globalCompositeOperation = "source-in";
        t.fillStyle = cast.rgba;
        t.fillRect(0, 0, bw, bh);
        t.globalCompositeOperation = "source-over";
        ctx.filter = `${shadowSpreadFilter(cast.spread)} blur(${cast.blur}px)`;
        ctx.drawImage(tintLayer, 0, 0, bw, bh, x0 + cast.x, y0 + cast.y, bw, bh);
        ctx.filter = "none";
      } else if (cast) {
        // The card's own shadow falls beneath it as it is drawn.
        ctx.shadowColor = cast.rgba;
        ctx.shadowBlur = cast.blur;
        ctx.shadowOffsetX = cast.x;
        ctx.shadowOffsetY = cast.y;
      }
      ctx.drawImage(sliceLayer, x0, y0, bw, bh, x0, y0, bw, bh);
      ctx.restore();
      g.clearRect(x0, y0, bw, bh);
      g.restore();
    }
    fading = null;
  };
  for (const c of cards) {
    if (fading && c.group !== fading.group) settle();
    if (c.opacity < 0.001 || c.scale < 0.001 || c.clipW <= 0 || c.clipH <= 0)
      continue;
    const img = cardTexture(project, c.i, mono, time);
    const w = c.width * c.scale * unit,
      h =
        (c.surface && c.height
          ? c.height
          : c.width / cardAspect(project, img)) *
        c.scale *
        unit;
    const x = cx + c.x * unit,
      y = cy - c.y * unit,
      angle = -c.rz;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (c.quad) {
      if (c.group && c.opacity < 0.999) {
        // Slices shade themselves; the layer only applies the opacity.
        const g = startLayer(c, 1).g;
        const W = ctx.canvas.width, H = ctx.canvas.height;
        growBox({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }, [[0, 0], [W, H]], 0);
        g.save();
        g.setTransform(ctx.getTransform());
        drawSlice(g, { ...c, opacity: 1 }, img, w, h, c.scale * unit, project.shadow && shadow);
        g.restore();
      } else drawSlice(ctx, c, img, w, h, c.scale * unit, project.shadow && shadow);
      ctx.restore();
      hitboxes.push(hitboxFor(c, x, y, w, h, angle));
      continue;
    }
    // Pieces of one faded or shaded card draw onto the shared layer instead.
    let dc = ctx;
    const layered = c.group != null && (c.opacity < 0.999 || c.shade < 0.999 || project.shadow);
    if (layered) {
      const m = ctx.getTransform();
      ctx.restore();
      dc = startLayer(c, c.shade, project.shadow ? shadow : null).g;
      dc.save();
      dc.setTransform(m);
    }
    // Vertical shear (isometric faces): local (u, v) draws at (u, v + shear * u).
    // A full card matrix (isometric planes) takes precedence over plain shear.
    const local = c.matrix || (c.shear ? [1, c.shear, 0, 1] : null);
    if (local) dc.transform(local[0], local[1], local[2], local[3], 0, 0);
    dc.globalAlpha = layered ? 1 : c.opacity;
    if (layered) {
      const margin = project.shadow ? 3 * shadow.blur + Math.abs(shadow.x) + Math.abs(shadow.y) + (shadow.spread || 0) + 2 : 2;
      growBox(dc.getTransform(), [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]], margin);
    }
    const left = c.clipX * w - w / 2,
      top = c.clipY * h - h / 2,
      cw = c.clipW * w,
      ch = c.clipH * h;
    // A bent card's outline carries the rounded corners itself.
    const radius = c.outline ? 0 : Math.min(w, h) * Math.min(0.5, s.radius / 100);
    // A strip of a card (bent cards are drawn as many strips; wipes show part
    // of a card) draws only its own piece of the image and of the shadow.
    const strip = !c.clipPoly && !c.diagonal &&
      (c.clipX > 1e-4 || c.clipY > 1e-4 || c.clipX + c.clipW < 1 - 1e-4 || c.clipY + c.clipH < 1 - 1e-4);
    if (project.shadow && !layered) {
      dc.save();
      if (strip) {
        // The card's shadow, limited to this strip's band (open-ended on the
        // card's outer sides, so the bands tile the plane) and kept outside
        // the card. Each card's shadow is then drawn once in total, and never
        // over its own neighbouring strips.
        const far = 1e5,
          x0 = c.clipX <= 1e-4 ? -far : left,
          x1 = c.clipX + c.clipW >= 1 - 1e-4 ? far : left + cw,
          y0 = c.clipY <= 1e-4 ? -far : top,
          y1 = c.clipY + c.clipH >= 1 - 1e-4 ? far : top + ch;
        dc.beginPath();
        dc.rect(x0, y0, x1 - x0, y1 - y0);
        dc.clip();
        dc.beginPath();
        dc.rect(-far, -far, 2 * far, 2 * far);
        dc.roundRect(-w / 2, -h / 2, w, h, radius);
        dc.clip("evenodd");
      }
      dc.beginPath();
      dc.roundRect(-w / 2, -h / 2, w, h, radius);
      if (!shadow.spread) {
        dc.shadowColor = shadow.rgba;
        dc.shadowBlur = shadow.blur;
        dc.shadowOffsetX = shadow.x;
        dc.shadowOffsetY = shadow.y;
        dc.fillStyle = "#333";
        dc.fill();
      } else {
        const sw = w + 2 * shadow.spread, sh = h + 2 * shadow.spread;
        if (sw > 0 && sh > 0) {
          const shape = new Path2D();
          const r = Math.max(0, Math.min(sw / 2, sh / 2, radius + shadow.spread));
          shape.roundRect(-sw / 2, -sh / 2, sw, sh, r);
          dc.save();
          // Convert the screen-aligned offset into the card's rotated coordinates.
          dc.translate(shadow.x * Math.cos(angle) + shadow.y * Math.sin(angle),
            -shadow.x * Math.sin(angle) + shadow.y * Math.cos(angle));
          dc.filter = `blur(${shadow.blur}px)`;
          dc.fillStyle = shadow.rgba;
          dc.fill(shape);
          dc.restore();
        }
      }
      dc.restore();
    }
    dc.beginPath();
    dc.roundRect(-w / 2, -h / 2, w, h, radius);
    dc.clip();
    if (c.outline) {
      // Clip to the card's shared outline (card space before the matrix), so
      // every slice of a bent card follows one smooth edge.
      const [a, b, m, d] = local || [1, 0, 0, 1],
        det = a * d - b * m || 1;
      dc.beginPath();
      c.outline.forEach(([px, py], k) => {
        const X = px * unit,
          Y = py * unit;
        (k ? dc.lineTo : dc.moveTo).call(dc, (d * X - m * Y) / det, (a * Y - b * X) / det);
      });
      dc.closePath();
      dc.clip();
    }
    dc.shadowColor = "transparent";
    dc.beginPath();
    if (c.clipPoly) {
      // Arbitrary convex clip, points in card-local fractions (0..1).
      c.clipPoly.forEach(([px, py], k) => (k ? dc.lineTo : dc.moveTo).call(dc, px * w - w / 2, py * h - h / 2));
      dc.closePath();
    } else if (c.diagonal) {
      dc.moveTo(-w / 2, -h / 2);
      dc.lineTo(-w / 2 + cw - c.diagonal * w, -h / 2);
      dc.lineTo(-w / 2 + cw, h / 2);
      dc.lineTo(-w / 2, h / 2);
      dc.closePath();
    } else dc.rect(left, top, cw, ch);
    dc.clip();
    if (c.fill) {
      // A plain colour layer (e.g. a wipe's glowing edge), not an image card.
      dc.fillStyle = c.fill;
      dc.fillRect(-w / 2, -h / 2, w, h);
      dc.restore();
      continue;
    }
    const dimensions = imageSize(img),
      crop = centeredCrop(dimensions.width, dimensions.height, w / h);
    // A strip draws only its own piece of the image, plus a 2px margin so edge
    // filtering and anti-aliasing still sample neighbouring pixels.
    let part = null;
    if (strip) {
      const mx = 2 / Math.max(1, w), my = 2 / Math.max(1, h),
        x0 = Math.max(0, c.clipX - mx), y0 = Math.max(0, c.clipY - my),
        x1 = Math.min(1, c.clipX + c.clipW + mx), y1 = Math.min(1, c.clipY + c.clipH + my);
      part = [x0, y0, x1 - x0, y1 - y0];
    }
    drawCard(dc, img, crop, w, h, part);
    if (c.shade < 1 && !layered) {
      dc.fillStyle = `rgba(0,0,0,${1 - c.shade})`;
      dc.fillRect(left, top, cw, ch);
    }
    dc.restore();
    hitboxes.push(hitboxFor(c, x, y, w, h, angle));
  }
  settle();
  renderOverlay(ctx, width, height, project, time);
  return hitboxes;
  function hitboxFor(c, x, y, w, h, angle) {
    return {
      i: c.i,
      x: x - w / 2,
      y: y - h / 2,
      w,
      h,
      cx: x,
      cy: y,
      angle,
      clipX: c.clipX,
      clipY: c.clipY,
      clipW: c.clipW,
      clipH: c.clipH,
      diagonal: c.diagonal,
      local: c.matrix || (c.shear ? [1, c.shear, 0, 1] : null),
      radius: Math.min(0.5, s.radius / 100),
      opacity: c.opacity,
    };
  }
}

// The logo's box on a (width × height) canvas, or null while it loads.
export function logoBounds(project, width, height) {
  const image = project.logo && imageFor(project.logo.src);
  if (!image) return null;
  const { width: iw, height: ih } = imageSize(image);
  return logoBox(project.logo, width, height, iw / ih);
}
export function renderOverlay(ctx, width, height, project, time) {
  const min = Math.min(width, height);
  for (const text of project.texts) {
    ctx.save();
    ctx.fillStyle = text.color;
    ctx.font = `${text.weight || 600} ${(min * text.size) / 100}px Arial`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(
      text.content,
      (width * text.x) / 100,
      (height * text.y) / 100,
      width * 0.9,
    );
    ctx.restore();
  }
  const box = logoBounds(project, width, height);
  if (box && project.logo.opacity > 0) {
    ctx.save();
    ctx.globalAlpha = project.logo.opacity / 100;
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(imageFor(project.logo.src, time) || imageFor(project.logo.src), box.x, box.y, box.w, box.h);
    ctx.restore();
  }
}

export async function prepareMedia(project) {
  const sources = [
    ...placeholderSources,
    ...project.media.map((m) => m?.src),
    project.logo?.src,
    project.bgImage,
  ].filter(Boolean);
  await Promise.all(
    sources.map((src) => {
      if (isGifSource(src)) loadGif(src);
      imageFor(src);
      const image = cache.get(src);
      return Promise.all([
        image.decode().catch(() => {}),
        isGifSource(src) && loadGif(src),
      ]);
    }),
  );
}
