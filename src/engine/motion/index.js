import { applyTransitions } from "../transitions.js";
import sourceDefaults from "../templateDefaults.json" with { type: "json" };
import { settingsAt, ratios, templates } from "../model.js";
import { templatePanels } from "../controls.js";
import { mod, TAU } from "./math.js";
import * as depth from "./depth.js";
import { curvedParallax } from "./curvedParallax.js";
import { cylinderRoll } from "./cylinder.js";
import * as flat from "./flat.js";
import * as multi from "./multiscene.js";
import * as orbit2d from "./orbit2d.js";
import * as flow from "./carousel2d.js";
import * as grid from "./grid2d.js";
import * as focus from "./focus2d.js";
import * as reveal from "./reveal2d.js";
import * as stack from "./stack2d.js";

// Explicit per-template dispatch: no fallback to a generic animation family.
export const motions = {
  "Ring Orbit": [depth.ringOrbit, "three"],
  "Sphere Wall": [depth.curvedWall, "three"],
  "Globe Gallery": [depth.orbitGlobe, "three"],
  "Sphere Cascade": [depth.sphereCascade, "three"],
  "Cylinder Roll": [cylinderRoll, "three"],
  "Curved Parallax": [curvedParallax, "three"],
  "Cards Spiral": [depth.spiral, "three"],
  "Depth Scroll": [depth.depthScroll, "three"],
  "Cover Ring": [(e) => depth.coverRing(e), "three"],
  "Cover Ring Vertical": [(e) => depth.coverRing(e, true), "three"],
  "Triple Scene": [multi.tripleScene, "flat"],
  "Collage Reel": [multi.collageReel, "flat"],
  "Fan Shuffle": [multi.fanShuffle, "flat"],
  "Sweep Ring": [multi.sweepRing, "flat"],
  "Grid Zoom Strip": [multi.gridZoomStrip, "flat"],
  "Spread Rows": [(e) => multi.spreadLanes(e), "flat"],
  "Spread Columns": [(e) => multi.spreadLanes(e, true), "flat"],
  "Iso Cascade": [flat.isoCascade, "flat"],
  "Iso Focus": [flat.isoFocus, "flat"],
  "Iso Orbit": [flat.isoOrbit, "flat"],
  "Orbit Showcase": [orbit2d.orbitShowcase, "flat"],
  "Orbit Bloom": [orbit2d.orbitBloom, "flat"],
  "Orbit Carousel": [orbit2d.orbitCarousel, "flat"],
  "Photo Orbit": [orbit2d.photoOrbit, "flat"],
  "Focus Orbit": [orbit2d.focusOrbit, "flat"],
  "Vortex Spin": [orbit2d.vortexSpin, "flat"],
  "Wheel Spin": [orbit2d.wheelSpin, "flat"],
  "Wheel Spin Bottom": [orbit2d.wheelSpinBottom, "flat"],
  "Card Totem": [flow.cardTotem, "flat"],
  "Film Strip": [flow.filmStrip, "flat"],
  "Wheel Carousel": [flow.wheelCarousel, "flat"],
  "Cover Flow": [flow.coverFlowH, "flat"],
  "Cover Flow Vertical": [flow.coverFlowV, "flat"],
  "Carousel Flow": [flow.carouselFlow, "flat"],
  "Diagonal Carousel": [flow.diagonalCarousel, "flat"],
  "Focus Slider": [flow.focusSlider, "flat"],
  "Mosaic Marquee": [flow.mosaicMarquee, "flat"],
  "Grid Reveal": [grid.gridReveal, "flat"],
  "Spotlight Zoom": [grid.spotlightZoom, "flat"],
  "Flip Grid": [grid.flipGrid, "flat"],
  "Pop Grid": [grid.popGrid, "flat"],
  "Ticker Loop": [grid.tickerLoop, "flat"],
  "Ticker Tilt": [grid.tickerTilt, "flat"],
  "Column Drift": [grid.columnDrift, "flat"],
  "Feed Scroll": [grid.feedScroll, "flat"],
  "Center Stage": [focus.centerStage, "flat"],
  "Focus Shift": [focus.focusShift, "flat"],
  "Deck Peel": [focus.deckPeel, "flat"],
  "Zoom Parallax": [focus.zoomParallax, "flat"],
  "Diagonal Wipe": [reveal.diagonalWipe, "flat"],
  "Stripe Reveal": [reveal.stripeReveal, "flat"],
  "Split Reveal": [reveal.splitReveal, "flat"],
  "Mosaic Wipe": [reveal.mosaicWipe, "flat"],
  "Stack Slide": [stack.stackSlide, "flat"],
  "Cascade Drop": [stack.cascadeDrop, "flat"],
  "Cascade Deck": [stack.cascadeDeck, "flat"],
  "Image Trail": [stack.imageTrail, "flat"],
  "Poster Burst": [stack.posterBurst, "flat"],
  "Card Toss": [stack.cardToss, "flat"],
  "Position Dance": [stack.positionDance, "flat"],
};
// Match the exposed Tilt controls, plus existing globe/bloom tilt behavior.
const compositionTilt = new Set([
  ...templates
    .filter((t) =>
      ["ring", "vertical", "wall", "grid", "flip", "pop"].includes(t.kind),
    )
    .map((t) => t.name),
  "Globe Gallery",
  "Orbit Bloom",
]);
export function motionLayout(project, time, { aspectFor } = {}) {
  const entry = motions[project.template];
  if (!entry) throw Error(`Unknown motion template: ${project.template}`);
  const s = settingsAt(project, time),
    ref = sourceDefaults[project.template].params;
  const phase = mod(time / project.duration),
    aspect = ratios[project.ratio] || 1;
  const fixedRatio =
    ratios[project.cardRatio] ||
    (project.cardRatio === "Frame" ? aspect : null);
  const aspects = Array.from({ length: Math.max(1, project.count) }, (_, i) => {
    const media = project.media?.[i];
    const intrinsic =
      aspectFor?.(i) ??
      (media?.width && media?.height ? media.width / media.height : 480 / 560);
    return (
      fixedRatio ||
      (Number.isFinite(intrinsic) && intrinsic > 0 ? intrinsic : 480 / 560)
    );
  });
  const ratio = Math.min(...aspects);
  // Padding is a 2D-only control; old 3D saved values remain loadable but inert.
  const padding = entry[1] === "three" ? 0 : s.padding;
  const referencePadding = entry[1] === "three" ? 0 : (ref.padding || 6);
  const size = Math.max(0.01, (s.cardSize / 10) * (1 - padding / 150));
  const fw = 10 * Math.max(1, aspect),
    fh = 10 * Math.max(1, 1 / aspect);
  const e = {
    p: project,
    s,
    ref,
    phase,
    t: phase * TAU,
    n: project.count,
    ratio,
    aspect: (i) => aspects[mod(i, aspects.length)],
    size,
    fw,
    fh,
    cards: [],
    rotation: [0, 0, 0],
  };
  e.width = (w) =>
    Math.max(
      0.001,
      (w * (s.cardSize / (ref.cardSize || 21)) * (1 - padding / 150)) /
        (1 - referencePadding / 150),
    );
  e.fitWidth = Math.max(
    0.05,
    Math.min(fw, fh * ratio) * (1 - (padding / 100) * 2),
  );
  e.pose = (i, v = {}) => ({
    i: mod(i, Math.max(1, e.n)),
    x: 0,
    y: 0,
    z: 0,
    rx: 0,
    ry: 0,
    rz: 0,
    scale: 1,
    width: size,
    height: 0,
    surface: 0,
    opacity: 1,
    shade: 1,
    bend: 0,
    clipX: 0,
    clipY: 0,
    clipW: 1,
    clipH: 1,
    diagonal: 0,
    clipPoly: null,
    fill: null,
    outline: null,
    quad: null,
    group: null,
    shear: 0,
    matrix: null,
    ...v,
  });
  e.add = (i, v) => e.cards.push(e.pose(i, v));
  if (e.n > 0) entry[0](e);
  if (!["Sphere Wall", "Sphere Cascade", "Cylinder Roll", "Curved Parallax", "Globe Gallery"].includes(project.template) && compositionTilt.has(project.template) && !templatePanels[project.template]) {
    const angle = (-s.tilt * Math.PI) / 180;
    if (entry[1] === "three") {
      // Three.js applies this parent rotation to positions and card faces together.
      e.rotation[2] += angle;
    } else {
      // Bake the same rigid transform into flat poses so drawing and picking agree.
      const cos = Math.cos(angle),
        sin = Math.sin(angle);
      for (const card of e.cards) {
        const { x, y } = card;
        card.x = x * cos - y * sin;
        card.y = x * sin + y * cos;
        card.rz += angle;
      }
    }
  }
  applyTransitions(e.cards, project, time, fw, fh);
  if (entry[1] === "flat") {
    for (const card of e.cards) {
      card.x += card.transitionX || 0;
      card.y += card.transitionY || 0;
    }
  }
  return {
    cards: e.cards,
    occluder: e.occluder,
    size,
    ratio,
    settings: s,
    rotation: e.rotation,
    kind: entry[1],
  };
}
