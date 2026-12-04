import sourceDefaults from "./templateDefaults.json" with { type: "json" };

const control = (
  label,
  value,
  sliderRange,
  hardRange = sliderRange,
  step = 1,
  unit = "%",
) => ({ label, default: value, sliderRange, hardRange, step, unit });
export const sharedControls = {
  shadowBlur: control("Blur", 1.4, [0, 10], [0, 20], 0.1),
  shadowSpread: control("Spread", 0, [-10, 10], [-10, 10], 0.1),
  shadowOpacity: control("Opacity", 25, [0, 100]),
  shadowX: control("X offset", 0, [-10, 10], [-50, 50], 0.1),
  shadowY: control("Y offset", 1.3, [-10, 10], [-50, 50], 0.1),
  gradientAngle: control("Gradient angle", 45, [0, 360], [0, 360], 1, "°"),
  padding: control("Padding", 6, [0, 35]),
  radius: control("Corner radius", 3, [0, 45], [0, 50], 0.5),
  tiltX: control("Tilt X", 33.36701296923175, [-90, 90], [-180, 180], 1, "°"),
  tiltY: control("Legacy tilt Y", 0, [-90, 90], [-180, 180], 1, "°"),
  tiltZ: control("Tilt Z", 0, [-90, 90], [-180, 180], 1, "°"),
  tilt: control("Tilt", -28, [-90, 90], [-180, 180], 1, "°"),
  opening: control("Ring opening", 55, [0, 100]),
  scatter: control("Scatter", 70, [0, 100]),
  sizeVar: control("Size variation", 30, [0, 100]),
  parallax: control("Parallax", 50, [0, 100]),
  edgeFade: control("Edge fade", 0, [0, 100]),
  cylinderSize: control("Cylinder size", 80, [30, 160], [20, 200]),
  globeSize: control("Globe size", 50, [20, 120], [10, 200]),
  rowTilt: control("Row tilt", 30, [-90, 90], [-180, 180], 1, "°"),
  ringSize: control("Ring size", 80, [20, 400], [10, 800]),
  cardSize: control("Card size", 21, [8, 100], [1, 200]),
  spiralTurns: control("Spiral turns", 3.75, [1, 8], [1, 8], 0.25, ""),
  spiralCardCount: control("Card count", 24, [4, 80], [4, 80], 1, ""),
  spiralRadius: control("Spiral radius", 150, [37.5, 300], [37.5, 300], 0.5),
  cardDepthScale: control("Card depth scale", 0, [0, 100]),
  sizeContrast: control("Size contrast", 24, [0, 100]),
  fade: control("Back fade", 70, [0, 100]),
  perspective: control("Perspective", 18, [0, 100]),
  x: control("X", 0, [-50, 50], [-100, 100]),
  y: control("Y", 0, [-50, 50], [-100, 100]),
  zoom: control("Zoom", 100, [30, 180], [10, 300]),
  gap: control("Gap", 5, [0, 50], [0, 100]),
  curvature: control("Curvature", 65, [-100, 100]),
  cascadeVersion: control("Cascade version", 1, [1, 1], [1, 1], 1, ""),
  direction: control("Direction", -1, [-1, 1], [-1, 1], 2, ""),
  isoTilt: control("Tilt", 70, [0, 90]),
  isoSpacing: control("Spacing", 40, [20, 100], [5, 200]),
  isoMotion: control("Motion", 0, [0, 1], [0, 1], 1, ""),
  isoDirection: control("Direction", 0, [0, 3], [0, 3], 1, ""),
  focusGap: control("Focus gap", 85, [30, 150], [0, 300], 5),
  centerScale: control("Center scale", 100, [80, 160], [50, 250], 5),
  swingAngle: control("Swing angle", 30, [5, 80], [0, 180], 1, "°"),
  float: control("Float", 2.5, [0, 8], [0, 20], 0.5),
  // Multi-scene templates.
  lanes: control("Rows", 3, [1, 7], [1, 7], 1, ""),
  laneGap: control("Row gap", 3, [0, 12], [0, 30], 0.5),
  cardGap: control("Card gap", 3, [0, 12], [0, 30], 0.25),
  stackStyle: control("Stack style", 0, [0, 1], [0, 1], 1, ""),
  stackScale: control("Stack size", 50, [10, 100], [5, 100], 5),
  cameraZoom: control("Camera zoom", 50, [0, 120], [0, 200], 5),
  drift: control("Drift", 16, [0, 40], [0, 100]),
  laneDelay: control("Row delay", 4, [0, 12], [0, 30]),
  stripZoom: control("Strip zoom", 2, [1.2, 3], [1, 5], 0.1, "×"),
  gridGap: control("Gap", 2, [0, 8], [0, 20], 0.5),
  stripDirection: control("Direction", 0, [0, 1], [0, 1], 1, ""),
  focusMode: control("Zoom target", 0, [0, 1], [0, 1], 1, ""),
  stripMotion: control("Movement", 0, [0, 1], [0, 1], 1, ""),
  stripFade: control("Fade", 0, [0, 1], [0, 1], 1, ""),
  rowCard: control("Row card size", 60, [20, 100], [5, 100]),
  deckDepth: control("Deck depth", 5, [0, 15], [0, 30]),
  ringCard: control("Ring card size", 30, [10, 60], [5, 100]),
  sweepRingSize: control("Ring size", 36, [10, 60], [5, 120]),
  heroSize: control("Hero size", 58, [30, 100], [10, 100]),
  heroGap: control("Hero spacing", 4, [0, 40], [0, 80]),
  columns: control("Columns", 3, [2, 5], [2, 8], 1, ""),
  perColumn: control("Cards per column", 6, [3, 10], [2, 16], 1, ""),
  columnDrift: control("Column drift", 22, [0, 50], [0, 100]),
  rowRise: control("Row rise", 12, [0, 40], [0, 80]),
  collageZoom: control("Collage zoom", 40, [15, 80], [5, 100]),
  staggerX: control("Row stagger", 68, [0, 150], [0, 300]),
  rowPitch: control("Row pitch", 61, [25, 150], [10, 300]),
  cardSpacing: control("Card spacing", 186, [60, 300], [30, 400], 2),
  reelDirection: control("Direction", 0, [0, 3], [0, 3], 1, ""),
  reelSpin: control("Spin", 90, [0, 180], [0, 360], 5, "°"),
  deckCards: control("Deck cards", 6, [2, 10], [2, 16], 1, ""),
  fanSpread: control("Fan spread", 7.8, [0, 25], [0, 50], 0.2),
  fanAngle: control("Fan angle", -47, [-90, 90], [-180, 180], 1, "°"),
  rowShift: control("Row shift", 77, [0, 150], [0, 300]),
  wallPullback: control("Wall pull-back", 80, [50, 100], [30, 100]),
  // Orbit templates.
  orbitDirection: control("Direction", 0, [0, 2], [0, 2], 1, ""),
  orbitMotion: control("Motion", 0, [0, 2], [0, 2], 1, ""),
  pulse: control("Pulse strength", 60, [10, 90], [0, 100], 5),
  ringHeight: control("Ring depth", 26, [8, 60], [5, 100]),
  spread: control("Spread", 100, [0, 100], [0, 100]),
  lean: control("Lean to centre", 0, [0, 100], [0, 100], 5),
  depthFade: control("Depth fade", 60, [20, 90], [0, 100], 5),
  focusZoom: control("Zoom in", 2.4, [1.5, 3.5], [1, 5], 0.1, "×"),
  zoomStyle: control("Zoom style", 0, [0, 1], [0, 1], 1, ""),
  spinStops: control("Spin stops", 5, [2, 20], [2, 40], 1, ""),
  rotateY: control("Rotate Y", 0, [-70, 70], [-89, 89], 1, "°"),
  rotateYScope: control("Rotate Y scope", 0, [0, 1], [0, 1], 1, ""),
  cardFacing: control("Cards", 0, [0, 1], [0, 1], 1, ""),
  rings: control("Rings", 3, [2, 4], [2, 4], 1, ""),
  vortexDepth: control("Depth", 50, [10, 100], [0, 100], 5),
  cardStyle: control("Card style", 0, [0, 1], [0, 1], 1, ""),
  wheelSize: control("Wheel size", 92, [50, 100], [10, 150]),
  rotations: control("Rotations / loop", 1, [1, 4], [1, 8], 1, ""),
  wheelMotion: control("Movement", 0, [0, 1], [0, 1], 1, ""),
  anticipation: control("Anticipation", 20, [0, 40], [0, 100]),
  overshoot: control("Overshoot", 10, [0, 30], [0, 100]),
  hold: control("Hold", 33, [0, 60], [0, 95]),
  stagger: control("Stagger", 40, [0, 100], [0, 100]),
  spinStyle: control("Spin style", 0, [0, 2], [0, 2], 1, ""),
  spinRate: control("Spins / loop", 2, [1, 8], [1, 16], 1, ""),
  flipAxis: control("Flip axis", 0, [0, 1], [0, 1], 1, ""),
  // Carousel & Flow templates.
  curve: control("3D curve (out / in)", 70, [-100, 100], [-100, 100], 5),
  bloomCurve: control("Curve (out / in)", 0, [-100, 100], [-100, 100], 5),
  flowMotion: control("Motion", 0, [0, 1], [0, 1], 1, ""),
  flowDirection: control("Direction", 0, [0, 1], [0, 1], 1, ""),
  sideTilt: control("Side tilt", 40, [0, 70], [0, 85], 1, "°"),
  flowAngle: control("Flow angle", 0, [0, 90], [0, 90], 1, "°"),
  axis: control("Direction", 0, [0, 1], [0, 1], 1, ""),
  sideScale: control("Side card scale", 82, [60, 100], [30, 100]),
  diagDirection: control("Direction", 0, [0, 3], [0, 3], 1, ""),
  overlap: control("Overlap", 55, [0, 85], [0, 95]),
  zigzag: control("Zigzag offset", 55, [0, 90], [0, 100], 5),
  weave: control("Zigzag mode", 0, [0, 1], [0, 1], 1, ""),
  glide: control("Slide portion", 80, [30, 95], [10, 100], 5),
  bandHeight: control("Card height", 55, [30, 80], [10, 100]),
  mosaicLayout: control("Layout", 0, [0, 2], [0, 2], 1, ""),
  // Grid templates.
  revealOrder: control("Reveal order", 0, [0, 2], [0, 2], 1, ""),
  dimming: control("Background dim", 45, [0, 80], [0, 100], 5),
  visibleShare: control("Visible share", 62, [30, 85], [10, 95]),
  rowSize: control("Row size", 45, [18, 70], [10, 100]),
  tickerTilt: control("Tilt", -6, [-15, 15], [-45, 45], 1, "°"),
  rowGap: control("Row gap", 4, [1, 10], [0, 20], 0.5),
  tickerMotion: control("Movement", 0, [0, 2], [0, 2], 1, ""),
  pulseCount: control("Pulses / loop", 3, [1, 8], [1, 16], 1, ""),
  pulseAmount: control("Zoom pulse amount", 25, [5, 60], [0, 100]),
  waypointZoom: control("Zoom amount", 1.8, [1.2, 3], [1, 5], 0.1, "×"),
  creepSpeed: control("Creep speed", 15, [0, 50], [0, 100]),
  pause: control("Pause", 35, [0, 70], [0, 90]),
  tickerFlow: control("Flow", 0, [0, 2], [0, 2], 1, ""),
  rowDelay: control("Row delay", 8, [2, 20], [0, 40]),
  feedSpacing: control("Spacing", 70, [40, 140], [20, 200]),
  laneSpread: control("Lane spread", 100, [0, 100], [0, 100]),
  flickLength: control("Flick length", 55, [20, 100], [10, 100], 5),
  feedMotion: control("Motion", 0, [0, 1], [0, 1], 1, ""),
  feedEnter: control("Card enters by", 0, [0, 1], [0, 1], 1, ""),
  fadeIn: control("Fade in", 50, [10, 100], [5, 100], 5),
  // Spotlight & Focus templates.
  travel: control("Travel distance", 60, [20, 120], [0, 200], 5),
  ghosts: control("Ghost trail", 1, [0, 1], [0, 1], 1, ""),
  railSize: control("Rail size", 26, [18, 40], [10, 60]),
  peek: control("Stack peek", 4, [2, 8], [0, 15], 0.5),
  kenZoom: control("Zoom amount", 12, [4, 25], [0, 50]),
  panDir: control("Pan direction", 0, [0, 2], [0, 2], 1, ""),
  // Reveal & Wipe templates.
  edgeAngle: control("Edge angle", -20, [-45, 45], [-90, 90], 1, "°"),
  edgeGlow: control("Edge glow", 60, [0, 100], [0, 100]),
  strips: control("Strips", 7, [3, 14], [1, 30], 1, ""),
  splitRatio: control("Split", 50, [30, 70], [10, 90]),
  wipeStyle: control("Style", 0, [0, 1], [0, 1], 1, ""),
  pattern: control("Pattern", 0, [0, 4], [0, 4], 1, ""),
  openFrom: control("Open from", 0, [0, 3], [0, 3], 1, ""),
  rows: control("Rows", 4, [2, 8], [1, 12], 1, ""),
  slats: control("Slats", 8, [3, 16], [2, 30], 1, ""),
  speedVariation: control("Speed variation", 0, [0, 100], [0, 100]),
  // Stack & Scatter templates.
  inset: control("Card inset", 4, [0, 15], [0, 30], 0.5),
  depthScale: control("Depth scale", 95, [85, 100], [70, 100]),
  dropRotation: control("Rotation", 100, [0, 200], [0, 300], 5),
  deckMotion: control("Motion", 0, [0, 1], [0, 1], 1, ""),
  trailLength: control("Trail length", 18, [8, 24], [2, 40], 1, ""),
  popFrom: control("Pop from", 50, [0, 80], [0, 100], 5),
  burstFlow: control("Flow", 0, [0, 2], [0, 2], 1, ""),
  groupSize: control("Volley group", 3, [2, 10], [1, 20], 1, ""),
  throwHeight: control("Throw height", 75, [40, 95], [10, 100], 5),
  tossSpin: control("Spin", 12, [0, 45], [0, 90], 1, "°"),
  tossFlow: control("Flow", 1, [0, 1], [0, 1], 1, ""),
  danceSpacing: control("Spacing", 0, [-20, 20], [-50, 50]),
  // Depth Scroll
  depthCards: control("Card count", 24, [4, 50], [1, 80], 1, ""),
  depthGap: control("Depth gap", 32, [18, 80], [5, 100]),
  spreadAngle: control("Spread angle", -58, [-180, 180], [-180, 180], 1, "°"),
  wobble: control("Wobble", 0, [0, 100], [0, 100]),
  depthLayout: control("Layout", 1, [0, 1], [0, 1], 1, ""),
  depthDirection: control("Direction", 0, [0, 1], [0, 1], 1, ""),
};
export const defaultSettings = Object.fromEntries(
  Object.entries(sharedControls).map(([k, c]) => [k, c.default]),
);

// Recommended editing ranges, not clipping limits. Defaults remain reference-derived.
export const templateOverrides = {};
function ranges(names, values) {
  for (const name of names)
    templateOverrides[name] = {
      ...templateOverrides[name],
      ...Object.fromEntries(
        Object.entries(values).map(([key, sliderRange]) => [
          key,
          { sliderRange },
        ]),
      ),
    };
}
ranges(
  [
    "Sphere Wall",
    "Sphere Cascade",
    "Cylinder Roll",
    "Curved Parallax",
    "Ticker Tilt",
  ],
  { cardSize: [8, 60], gap: [0, 30], perspective: [0, 60] },
);
ranges(
  [
    "Grid Reveal",
    "Pop Grid",
    "Flip Grid",
    "Spotlight Zoom",
    "Grid Zoom Strip",
    "Position Dance",
  ],
  { cardSize: [8, 70], gap: [0, 35], perspective: [0, 60] },
);
ranges(["Globe Gallery"], {
  cardSize: [8, 50],
  gap: [0, 25],
  perspective: [0, 55],
});
ranges(
  ["Ring Orbit", "Cover Ring", "Cover Ring Vertical", "Orbit Carousel"],
  {
    cardSize: [8, 70],
    gap: [0, 35],
    ringSize: [30, 250],
    opening: [10, 85],
    perspective: [0, 70],
  },
);
ranges(
  [
    "Card Totem",
    "Film Strip",
    "Cover Flow",
    "Cover Flow Vertical",
    "Carousel Flow",
    "Focus Slider",
    "Diagonal Carousel",
    "Mosaic Marquee",
    "Ticker Loop",
    "Column Drift",
    "Feed Scroll",
  ],
  { cardSize: [8, 80], gap: [0, 40], perspective: [0, 65] },
);
ranges(["Cards Spiral"], {
  cardSize: [8, 65],
  gap: [0, 35],
  perspective: [0, 75],
});
templateOverrides["Depth Scroll"] = {
  cardSize: { default: 25, sliderRange: [20, 70] },
  spread: { default: 74, sliderRange: [0, 120], hardRange: [0, 150] },
  depthFade: { default: 45, sliderRange: [0, 100] },
};

templateOverrides["Globe Gallery"] = {
  ...templateOverrides["Globe Gallery"],
  cardSize: { default: 25, sliderRange: [10, 25], hardRange: [10, 25] },
  globeSize: { sliderRange: [50, 120], hardRange: [50, 200] },
  gap: { default: 25 },
};
templateOverrides["Sphere Wall"] = {
  ...templateOverrides["Sphere Wall"],
  tiltX: { default: 0 },
  tiltZ: { default: 0 },
  curvature: { default: 65 },
  gap: { default: 12, sliderRange: [0, 50] },
};
templateOverrides["Sphere Cascade"] = {
  ...templateOverrides["Sphere Cascade"],
  ...templateOverrides["Sphere Wall"],
  direction: { default: 1 },
};
templateOverrides["Cylinder Roll"] = {
  ...templateOverrides["Cylinder Roll"],
  tiltZ: { default: 0 },
  direction: { default: 1 },
  gap: { default: 12, sliderRange: [0, 50] },
};
templateOverrides["Curved Parallax"] = {
  ...templateOverrides["Curved Parallax"],
  tiltZ: { default: 0 }, direction: { default: 1 },
  curvature: { default: 20, sliderRange: [-150, 75], hardRange: [-150, 75] },
  scatter: { default: 30, sliderRange: [0, 30], hardRange: [0, 30] },
  fade: { default: 30 },
  cardSize: { default: 28, sliderRange: [12, 60], hardRange: [1, 200] },
  zoom: { default: 100, sliderRange: [50, 180], hardRange: [10, 300] },
  gap: { default: 25, sliderRange: [0, 100], hardRange: [0, 100] },
};
templateOverrides["Iso Cascade"] = {
  cardSize: { default: 42, sliderRange: [25, 70] },
  isoTilt: { default: 70 },
  isoSpacing: { default: 40 },
};
templateOverrides["Iso Focus"] = {
  cardSize: { default: 42, sliderRange: [25, 70] },
  isoTilt: { default: 20 },
  isoSpacing: { default: 20, sliderRange: [10, 60] },
  isoDirection: { default: 1 },
};
templateOverrides["Iso Orbit"] = {
  isoTilt: { default: 55, sliderRange: [20, 100], hardRange: [5, 100] },
  isoSpacing: { default: 18, sliderRange: [0, 60], hardRange: [0, 200] },
};
templateOverrides["Sweep Ring"] = { cardGap: { default: 4 } };
templateOverrides["Triple Scene"] = {
  cardGap: { default: 1.5, sliderRange: [0, 8] },
  rowTilt: { default: 17, sliderRange: [-40, 40], unit: "%" },
};
templateOverrides["Collage Reel"] = { heroSize: { default: 52, sliderRange: [25, 100] } };
templateOverrides["Fan Shuffle"] = {
  cardGap: { default: 2.5, sliderRange: [0, 8] },
  columns: { sliderRange: [2, 6] },
};
// Template-specific panels: these templates show Zoom, Corner radius, the
// listed controls and Card ratio, and nothing else. A `choice` entry renders a
// scrollable segmented picker over a numeric setting.
const pick = (key, label, options) => ({ choice: key, label, options });
const spreadPanel = (what) => [
  ["lanes", `${what}s`],
  ["laneGap", `${what} gap`],
  ["cardGap"],
  pick("stackStyle", "Stack style", [[0, "Single point"], [1, `${what} edges`]]),
  ["stackScale"],
  ["cameraZoom"],
  ["drift"],
  ["laneDelay", `${what} delay`],
];
const when = (key, values) => ({ key, values });
const spinDirection = pick("orbitDirection", "Direction", [[0, "Clockwise"], [1, "Counter-clockwise"]]);
const ringMotion = pick("orbitMotion", "Motion", [[0, "Linear"], [1, "Fast–slow–fast"]]);
const wheelPanel = (bottom) => [
  spinDirection,
  ["cardSize"],
  ["wheelSize"],
  ["rotations"],
  pick("wheelMotion", "Movement", [[0, "Continuous"], [1, "Stepped (tick)"]]),
  ["anticipation", null, when("wheelMotion", [1])],
  ["overshoot", null, when("wheelMotion", [1])],
  ["hold", null, when("wheelMotion", [1])],
  ...(bottom ? [["stagger", null, when("wheelMotion", [1])]] : []),
  pick("spinStyle", "Spin style", [[0, "None (follow wheel)"], [1, "Self-rotate"], [2, "3D flip"]]),
  ["spinRate", null, when("spinStyle", [1, 2])],
  { ...pick("flipAxis", "Flip axis", [[0, "Horizontal"], [1, "Vertical"]]), when: when("spinStyle", [2]) },
];
const flowMotionPick = pick("flowMotion", "Motion", [[0, "Continuous"], [1, "Stop at center"]]);
const axisPick = pick("axis", "Direction", [[0, "Horizontal"], [1, "Vertical"]]);
// Panel templates whose cards fill grid cells, so Card ratio does nothing.
export const panelWithoutRatio = new Set([
  "Grid Reveal", "Spotlight Zoom", "Flip Grid", "Pop Grid", "Center Stage", "Focus Shift", "Zoom Parallax",
  "Diagonal Wipe", "Stripe Reveal", "Split Reveal", "Mosaic Wipe",
]);
// Panel templates sized only by their own controls: no Zoom slider, and zoom
// is pinned to 100% when rendering.
export const panelWithoutZoom = new Set(["Wheel Carousel", "Wheel Spin Bottom"]);
export const templatePanels = {
  "Orbit Showcase": [
    spinDirection, ringMotion, ["pulse", null, when("orbitMotion", [1])], ["ringSize", "Ring width"], ["ringHeight"],
    ["tilt", "Ring tilt"], ["spread"], ["cardSize"], ["perspective"], ["fade", "Back fade"],
  ],
  "Orbit Bloom": [
    spinDirection, ringMotion, ["pulse", null, when("orbitMotion", [1])], ["lean"], ["ringSize", "Ring width"], ["ringHeight"],
    ["tilt", "Ring tilt"], ["cardSize"], ["perspective"], ["fade", "Back fade"], ["bloomCurve"],
  ],
  "Orbit Carousel": [["spread"], ["depthFade"]],
  "Photo Orbit": [
    spinDirection,
    pick("orbitMotion", "Motion", [[0, "Linear"], [1, "Fast–slow–fast"], [2, "Step per card"]]),
    ["pulse", null, when("orbitMotion", [1])], ["ringSize", "Ring width"], ["ringHeight", "Ring height"], ["cardSize"],
  ],
  "Focus Orbit": [
    spinDirection,
    pick("orbitMotion", "Motion", [[0, "Smooth"], [1, "Fast–slow–fast"]]),
    ["pulse", null, when("orbitMotion", [1])], ["focusZoom"],
    pick("zoomStyle", "Zoom style", [[0, "Overlap"], [1, "Spotlight"]]),
    ["spinStops"], ["ringSize", "Ring size"], ["rotateY"],
    pick("rotateYScope", "Rotate Y scope", [[0, "Always"], [1, "Zoom only"]]),
    ["perspective"],
    pick("cardFacing", "Cards", [[0, "Face front"], [1, "Follow rotation"]]),
    ["cardSize"],
  ],
  "Depth Scroll": [
    ["cardSize"], ["depthCards"], ["depthGap"], ["spread"],
    ["spreadAngle", null, when("depthLayout", [0])],
    ["wobble"], ["depthFade"],
    pick("depthLayout", "Layout", [[0, "Fan"], [1, "Scatter"]]),
    pick("depthDirection", "Direction", [[0, "Forward"], [1, "Backward"]]),
  ],
  "Vortex Spin": [
    ["rings"], ["ringSize", "Ring size"], ["cardSize"],
    pick("cardStyle", "Card style", [[0, "Curved"], [1, "Flat"]]),
    ["vortexDepth"], ["fade", "Back fade"],
    pick("orbitDirection", "Direction", [[0, "Clockwise"], [1, "Counter-clockwise"], [2, "Alternate"]]),
  ],
  "Wheel Spin": wheelPanel(false),
  "Wheel Spin Bottom": wheelPanel(true),
  "Card Totem": [["cardSize"], ["gap"], ["curve"], flowMotionPick],
  "Film Strip": [["cardSize"], ["gap"], ["curve"], flowMotionPick],
  "Wheel Carousel": [
    spinDirection, ["cardSize"], ["wheelSize"], ["anticipation"], ["overshoot"], ["hold"],
  ],
  "Cover Flow": [
    ["cardSize"], ["gap"], ["sideTilt"], ["flowAngle"],
    pick("flowDirection", "Direction", [[0, "Right → left"], [1, "Left → right"]]),
    flowMotionPick,
  ],
  "Cover Flow Vertical": [
    ["cardSize"], ["gap"], ["sideTilt"],
    pick("flowDirection", "Direction", [[0, "Bottom → top"], [1, "Top → bottom"]]),
    flowMotionPick,
  ],
  "Carousel Flow": [axisPick, ["sideScale"], ["gap"]],
  "Diagonal Carousel": [
    pick("diagDirection", "Direction", [[0, "Down-right ↘"], [1, "Down-left ↙"], [2, "Up-right ↗"], [3, "Up-left ↖"]]),
    pick("wheelMotion", "Movement", [[0, "Continuous"], [1, "Stepped (per card)"]]),
    ["stagger", null, when("wheelMotion", [1])],
    ["cardSize"], ["overlap"],
  ],
  "Focus Slider": [
    axisPick, ["cardSize"], ["centerScale"], ["zigzag"],
    pick("weave", "Zigzag mode", [[0, "Alternate (flip each step)"], [1, "Fixed"]]),
    ["gap"], ["glide"],
  ],
  "Grid Reveal": [["gap"], pick("revealOrder", "Reveal order", [[0, "Rows"], [1, "Columns"], [2, "Diagonal"]])],
  "Spotlight Zoom": [["gap"], ["dimming"]],
  "Flip Grid": [["gap"], pick("flipAxis", "Flip axis", [[0, "Horizontal"], [1, "Vertical"]])],
  "Pop Grid": [["gap"], ["visibleShare"]],
  "Ticker Loop": [
    ["rowSize"], ["tickerTilt"], ["rowGap"],
    pick("tickerMotion", "Movement", [[0, "Continuous"], [1, "Zoom pulse"], [2, "Zoom waypoints"]]),
    ["pulseCount", null, when("tickerMotion", [1])],
    ["pulseAmount", null, when("tickerMotion", [1])],
    ["spinStops", "Stops", when("tickerMotion", [2])],
    ["waypointZoom", null, when("tickerMotion", [2])],
    ["creepSpeed", null, when("tickerMotion", [2])],
    ["pause", null, when("tickerMotion", [1, 2])],
    pick("axis", "Orientation", [[0, "Horizontal"], [1, "Vertical"]]),
    pick("tickerFlow", "Direction", [[0, "Opposed"], [1, "Same way"]]),
  ],
  "Ticker Tilt": [
    ["rowSize"], ["tilt"], ["perspective"], ["rowGap"],
    pick("tickerFlow", "Flow", [[0, "Opposed"], [1, "Same way"], [2, "Staggered"]]),
    ["rowDelay", null, when("tickerFlow", [2])],
    pick("flowDirection", "Direction", [[0, "Left"], [1, "Right"]]),
  ],
  "Column Drift": [["gap"]],
  "Center Stage": [["travel"], pick("ghosts", "Ghost trail", [[1, "On"], [0, "Off"]]), ["cardSize"]],
  "Focus Shift": [["railSize"], ["gap"]],
  "Deck Peel": [["cardSize"], ["peek"]],
  "Zoom Parallax": [["kenZoom"], pick("panDir", "Pan direction", [[0, "Alternate"], [1, "Left"], [2, "Right"]])],
  "Diagonal Wipe": [["edgeAngle"], ["edgeGlow"]],
  "Stripe Reveal": [["strips"]],
  "Split Reveal": [["splitRatio"], ["gap"]],
  "Stack Slide": [["inset"], ["depthScale"]],
  "Cascade Drop": [["dropRotation"], ["cardSize"]],
  "Cascade Deck": [["cardSize"], ["overlap"], pick("deckMotion", "Motion", [[0, "One by one"], [1, "All together"]])],
  "Image Trail": [["cardSize"], ["trailLength"], ["popFrom"]],
  "Poster Burst": [
    pick("burstFlow", "Flow", [[0, "One by one"], [1, "Staggered"], [2, "Volley"]]),
    ["overlap", "Stagger overlap", when("burstFlow", [1])],
    ["groupSize", null, when("burstFlow", [2])],
    ["hold", "Hold time", when("burstFlow", [0])],
  ],
  "Card Toss": [
    ["cardSize"], ["sizeVar"], ["throwHeight"], ["spread", "Horizontal spread"], ["tossSpin"],
    pick("tossFlow", "Flow", [[0, "One by one"], [1, "Staggered"]]),
  ],
  "Position Dance": [["cardSize"], ["danceSpacing"]],
  "Mosaic Wipe": [
    pick("wipeStyle", "Style", [[0, "Grid"], [1, "Blinds"]]),
    { ...pick("pattern", "Pattern", [[0, "Normal"], [1, "Diagonal"], [2, "Radial"], [3, "Spiral"], [4, "Random"]]), when: when("wipeStyle", [0]) },
    ["rows", null, when("wipeStyle", [0])],
    ["columns", null, when("wipeStyle", [0])],
    { ...pick("axis", "Orientation", [[0, "Horizontal"], [1, "Vertical"]]), when: when("wipeStyle", [1]) },
    { ...pick("openFrom", "Open from", [[0, "Start"], [1, "End"], [2, "Center"], [3, "Alternate"]]), when: when("wipeStyle", [1]) },
    ["slats", null, when("wipeStyle", [1])],
    ["stagger"], ["speedVariation"],
  ],
  "Feed Scroll": [
    ["cardSize"], ["feedSpacing"], ["laneSpread"], ["flickLength"],
    pick("feedMotion", "Motion", [[0, "Flicks"], [1, "Steady"]]),
    { ...pick("feedEnter", "Card enters by", [[0, "Fade"], [1, "Slide"]]), when: when("feedMotion", [0]) },
    ["fadeIn"],
    ["stagger", null, when("feedMotion", [0])],
  ],
  "Mosaic Marquee": [
    ["bandHeight"], ["gap"],
    pick("mosaicLayout", "Layout", [[0, "Layout 1"], [1, "Layout 2"], [2, "Layout 3"]]),
    pick("flowDirection", "Direction", [[0, "Left"], [1, "Right"]]),
  ],
  "Spread Rows": spreadPanel("Row"),
  "Spread Columns": spreadPanel("Column"),
  "Grid Zoom Strip": [
    ["stripZoom"],
    ["gridGap"],
    pick("stripDirection", "Direction", [[0, "Horizontal"], [1, "Vertical"]]),
    pick("focusMode", "Zoom target", [[0, "Start (card 1)"], [1, "Center (card 5)"]]),
    pick("stripMotion", "Movement", [[0, "Smooth"], [1, "Stepped"]]),
    pick("stripFade", "Fade", [[0, "Off"], [1, "On"]]),
  ],
  "Sweep Ring": [["rowCard"], ["cardGap"], ["deckDepth"], ["ringCard"], ["sweepRingSize"]],
  "Triple Scene": [
    ["heroSize"], ["heroGap"], ["columns"], ["perColumn"], ["cardGap"],
    ["columnDrift"], ["rowTilt", "Row tilt"], ["rowRise"],
  ],
  "Collage Reel": [
    ["heroSize"], ["collageZoom"], ["staggerX"], ["rowPitch"], ["cardSpacing"],
    pick("reelDirection", "Direction", [[0, "Up"], [1, "Down"], [2, "Left"], [3, "Right"]]),
    ["reelSpin"],
  ],
  "Fan Shuffle": [
    ["deckCards"], ["fanSpread"], ["fanAngle"], ["columns"], ["cardGap"],
    ["rowShift"], ["wallPullback"],
  ],
};
// Orbit templates. ringSize = ring width (mapped from Animos ringWidth),
// tilt = ring tilt, fade = back fade, all mapped from the reference params.
templateOverrides["Orbit Showcase"] = {
  ringSize: { sliderRange: [30, 90] },
  ringHeight: { default: 26, sliderRange: [8, 60] },
  tilt: { sliderRange: [-45, 45] },
  cardSize: { sliderRange: [12, 34] },
  perspective: { sliderRange: [0, 100] },
  fade: { sliderRange: [0, 90] },
};
templateOverrides["Orbit Bloom"] = {
  ringSize: { sliderRange: [30, 95] },
  ringHeight: { default: 25, sliderRange: [8, 95] },
  tilt: { sliderRange: [-45, 45] },
  cardSize: { sliderRange: [10, 34] },
  perspective: { sliderRange: [0, 100] },
  fade: { sliderRange: [0, 90] },
};
templateOverrides["Orbit Carousel"] = { spread: { default: 70, sliderRange: [40, 100] } };
templateOverrides["Photo Orbit"] = {
  ringSize: { sliderRange: [30, 80] },
  ringHeight: { default: 56, label: "Ring height", sliderRange: [30, 80] },
  cardSize: { sliderRange: [14, 38] },
};
templateOverrides["Focus Orbit"] = {
  ringSize: { sliderRange: [40, 95] },
  cardSize: { sliderRange: [10, 32] },
  perspective: { sliderRange: [0, 80] },
};
templateOverrides["Vortex Spin"] = {
  ringSize: { sliderRange: [20, 90] },
  cardSize: { sliderRange: [8, 24] },
  fade: { sliderRange: [0, 80] },
  orbitDirection: { default: 2 },
};
templateOverrides["Wheel Spin"] = { cardSize: { sliderRange: [12, 45] } };
templateOverrides["Wheel Spin Bottom"] = {
  cardSize: { sliderRange: [10, 36] },
  wheelSize: { default: 50, sliderRange: [30, 90] },
};
// Carousel & Flow templates (values from the Animos reference params).
const flowOverrides = {
  "Card Totem": { cardSize: { sliderRange: [22, 50] }, gap: { sliderRange: [1, 8] } },
  "Film Strip": { cardSize: { sliderRange: [22, 48] }, gap: { sliderRange: [1, 8] } },
  "Wheel Carousel": {
    cardSize: { sliderRange: [40, 90] },
    wheelSize: { default: 105, sliderRange: [70, 160], hardRange: [10, 250] },
  },
  "Cover Flow": { cardSize: { sliderRange: [30, 62] }, gap: { sliderRange: [0, 16] }, flowMotion: { default: 1 } },
  "Cover Flow Vertical": { cardSize: { sliderRange: [30, 62] }, gap: { sliderRange: [0, 16] }, flowMotion: { default: 1 } },
  "Carousel Flow": { gap: { sliderRange: [1, 15] } },
  "Diagonal Carousel": { cardSize: { default: 40, sliderRange: [20, 70] } },
  "Focus Slider": {
    cardSize: { sliderRange: [40, 100] },
    centerScale: { default: 200, sliderRange: [120, 260], hardRange: [100, 300] },
    gap: { sliderRange: [1, 20] },
  },
  "Mosaic Marquee": { gap: { sliderRange: [0.5, 8] } },
};
// Grid templates (values from the Animos reference params).
Object.assign(flowOverrides, {
  "Grid Reveal": { gap: { sliderRange: [0, 10] } },
  "Spotlight Zoom": { gap: { sliderRange: [0, 10] } },
  "Flip Grid": { gap: { sliderRange: [0, 10] } },
  "Pop Grid": { gap: { sliderRange: [0, 10] } },
  "Ticker Loop": { spinStops: { label: "Stops", sliderRange: [2, 12] } },
  "Ticker Tilt": {
    rowSize: { default: 32, sliderRange: [15, 60] },
    tilt: { default: 30, sliderRange: [-55, 55] },
    perspective: { default: 60, sliderRange: [0, 100] },
  },
  "Column Drift": { gap: { sliderRange: [1, 8] } },
  "Center Stage": { cardSize: { sliderRange: [60, 100] } },
  "Focus Shift": { gap: { sliderRange: [0.5, 8] } },
  "Deck Peel": { cardSize: { sliderRange: [35, 65] } },
  "Feed Scroll": { cardSize: { default: 52, sliderRange: [30, 80] }, stagger: { default: 0 } },
  "Split Reveal": { gap: { sliderRange: [0, 8] } },
  "Mosaic Wipe": { columns: { default: 4, sliderRange: [2, 8] }, stagger: { default: 60 } },
  "Cascade Drop": { cardSize: { sliderRange: [50, 95] } },
  "Cascade Deck": { cardSize: { sliderRange: [45, 100] }, overlap: { default: 70, sliderRange: [40, 85] } },
  "Image Trail": { cardSize: { sliderRange: [10, 32] } },
  "Poster Burst": { overlap: { default: 60, sliderRange: [20, 100], hardRange: [0, 100] }, hold: { default: 30 } },
  "Card Toss": { cardSize: { sliderRange: [14, 45] }, sizeVar: { sliderRange: [0, 50] }, spread: { default: 70 } },
  "Position Dance": { cardSize: { sliderRange: [16, 42] } },
});
for (const [name, values] of Object.entries(flowOverrides))
  templateOverrides[name] = { ...templateOverrides[name], ...values };
templateOverrides["Cards Spiral"] = {
  ...templateOverrides["Cards Spiral"],
  tilt: { default: 0, sliderRange: [-180, 180], hardRange: [-180, 180] },
  perspective: { sliderRange: [0, 100] },
};
const resolvedControls = new Map();
export function getTemplateControls(name) {
  if (resolvedControls.has(name)) return resolvedControls.get(name);
  const params = sourceDefaults[name]?.params || {};
  const mapped = {
    scatter: "scatter", sizeVar: "sizeVar", parallax: "parallax", edgeFade: "edgeFade",
    globeSize: "globeSize",
    rowTilt: "rowTilt",
    padding: "padding",
    radius: "cornerRadius",
    tilt: params.ringTilt !== undefined ? "ringTilt" : "tilt",
    opening: "ringDepth",
    ringSize: params.ringWidth !== undefined ? "ringWidth" : "ringSize",
    cardSize: "cardSize",
    fade: params.backFade !== undefined ? "backFade" : "depthFade",
    perspective: "perspective",
    gap: "gap",
    x: "offsetX",
    y: "offsetY",
  };
  const result = Object.fromEntries(
    Object.entries(sharedControls).map(([key, shared]) => {
      const override = templateOverrides[name]?.[key] || {};
      const value = override.default ?? params[mapped[key]] ?? shared.default;
      const range = override.sliderRange || shared.sliderRange;
      return [
        key,
        {
          ...shared,
          ...override,
          default: value,
          sliderRange: [Math.min(range[0], value), Math.max(range[1], value)],
          hardRange: [...(override.hardRange || shared.hardRange)],
        },
      ];
    }),
  );
  for (const c of Object.values(result)) {
    Object.freeze(c.sliderRange);
    Object.freeze(c.hardRange);
    Object.freeze(c);
  }
  Object.freeze(result);
  resolvedControls.set(name, result);
  return result;
}
export function normalizeControlValue(name, key, value) {
  const c = getTemplateControls(name)[key];
  if (!c) throw Error(`Unknown control: ${key}`);
  if (!Number.isFinite(value))
    throw Error(`Invalid ${c.label.toLowerCase()} value.`);
  return Math.max(c.hardRange[0], Math.min(c.hardRange[1], value));
}
export function assertControlValue(name, key, value) {
  if (normalizeControlValue(name, key, value) !== value) {
    const c = getTemplateControls(name)[key];
    throw Error(
      `${c.label} must be between ${c.hardRange[0]} and ${c.hardRange[1]}.`,
    );
  }
}
