import { mod, ease, hash, TAU, edge } from "./math.js";
import { footprint, gridPage } from "./sizing.js";
const ISO_ANGLE = (34 * Math.PI) / 180;
export function isoCascade(e) {
  const s = e.s;
  const direction = Math.round(Math.min(3, Math.max(0, s.isoDirection ?? 0)));
  const isStepped = Math.round(s.isoMotion ?? 0) === 1;
  const descending = direction >= 2;
  const travel = direction === 1 || direction === 3 ? -1 : 1;
  const shear = (descending ? -1 : 1) * Math.min(0.9, Math.max(0, (s.isoTilt ?? 70) / 100));
  const height = Math.max(0.05, s.cardSize / 10);
  const pitch = Math.max(0.05, (height * Math.max(5, s.isoSpacing ?? 40)) / 100);
  // Kinet's y axis points up: the ascending ribbon runs up-right.
  const ux = Math.cos(ISO_ANGLE),
    uy = (descending ? -1 : 1) * Math.sin(ISO_ANGLE);
  let widest = 0;
  for (let i = 0; i < e.n; i++) widest = Math.max(widest, e.aspect(i));
  const reach =
    (Math.hypot(e.fw, e.fh) / 2) * (100 / Math.max(10, s.zoom ?? 100)) +
    ((Math.abs(s.x ?? 0) + Math.abs(s.y ?? 0)) / 100) * Math.max(e.fw, e.fh) +
    height * (Math.max(1, widest) + Math.abs(shear) * widest);
  const span = Math.min(200, Math.ceil(reach / pitch) + 1);
  const cursor = e.phase * e.n,
    beat = Math.floor(cursor),
    local = cursor - beat;
  for (let h = beat - span; h <= beat + span; h++) {
    let offset;
    if (isStepped) {
      // Cards nearest the centre lead and the rest follow, then everything
      // settles for a hold before the next beat.
      const rel = beat - h;
      const delay = 0.12 + Math.min(Math.abs(rel), 6) * 0.035;
      offset = rel + ease((local - delay) / 0.5);
    } else offset = cursor - h;
    const along = offset * pitch;
    const i = mod(h, Math.max(1, e.n));
    e.add(h, {
      x: along * travel * ux,
      y: along * travel * uy,
      z: along * 0.001,
      width: height * e.aspect(i),
      shear,
    });
  }
}

// Iso Focus: two sheared stacks either side of an isolated centre card. Each
// beat the ribbon steps one slot (centre cards lead, the rest ripple after),
// so a new card slides out of one stack into the spotlight and on into the
// other. Focus gap opens space around the centre; Center scale enlarges it.
// Direction: 1 down-left (default), 0 up-right.
export function isoFocus(e) {
  const s = e.s;
  const height = Math.max(0.05, s.cardSize / 10);
  const shear = Math.min(0.9, Math.max(0, (s.isoTilt ?? 20) / 100));
  const pitch = Math.max(0.05, (height * Math.max(5, s.isoSpacing ?? 20)) / 100);
  const gap = (height * (s.focusGap ?? 85)) / 100;
  const boost = (s.centerScale ?? 100) / 100;
  const axis = Math.round(s.isoDirection ?? 1) === 0 ? -1 : 1;
  const ux = Math.cos(ISO_ANGLE) * axis,
    uy = Math.sin(ISO_ANGLE) * axis;
  let widest = 0;
  for (let i = 0; i < e.n; i++) widest = Math.max(widest, e.aspect(i));
  const reach =
    (Math.hypot(e.fw, e.fh) / 2) * (100 / Math.max(10, s.zoom ?? 100)) +
    ((Math.abs(s.x ?? 0) + Math.abs(s.y ?? 0)) / 100) * Math.max(e.fw, e.fh) +
    height * Math.max(1, boost) * (Math.max(1, widest) + shear * widest);
  const span = Math.min(200, Math.ceil((reach + gap) / pitch) + 2);
  const cursor = e.phase * e.n,
    beat = Math.floor(cursor),
    local = cursor - beat;
  for (let h = beat - span; h <= beat + span; h++) {
    const rel = h - beat;
    const delay = 0.15 + Math.min(Math.abs(rel), 5) * 0.04;
    const k = rel - ease((local - delay) / 0.5);
    const along = k * pitch + gap * Math.max(-1, Math.min(1, k));
    const i = mod(h, Math.max(1, e.n));
    e.add(h, {
      x: along * ux,
      y: along * uy,
      z: -k * 0.001,
      width: height * e.aspect(i),
      scale: 1 + (boost - 1) * Math.max(0, 1 - Math.abs(k)),
      shear,
    });
  }
}

// Iso Orbit: a 3x3 card grid lying in an isometric plane. The plane swings
// back and forth (or spins fully) about its vertical axis while every card
// bobs on its own phase. Tilt flattens the plane; Spacing opens the grid;
// Float sets the bob height. Cards nearer the viewer draw on top.
export function isoOrbit(e) {
  const s = e.s,
    c30 = Math.cos(Math.PI / 6);
  const tilt = Math.max(0.05, (s.isoTilt ?? 55) / 100);
  const spacing = Math.max(0, (s.isoSpacing ?? 18) / 100);
  const floatAmp = (s.float ?? 2.5) / 10;
  let aspect = 0;
  for (let i = 0; i < Math.min(9, e.n); i++) aspect = Math.max(aspect, e.aspect(i));
  const colPitch = aspect * (1 + spacing),
    rowPitch = 1 + spacing;
  const extent = Math.hypot(colPitch, rowPitch) + Math.hypot(aspect, 1) / 2;
  const halfX = Math.SQRT2 * c30 * extent,
    halfY = Math.SQRT2 * c30 * tilt * extent;
  // Fit the swept footprint inside the frame (6% margin), then breathe a little.
  const margin = 0.6;
  const scale =
    Math.min((e.fw / 2 - margin) / halfX, (e.fh / 2 - margin - floatAmp) / halfY) * 0.85;
  const angle =
    Math.round(s.isoMotion ?? 0) === 1
      ? e.t
      : (((s.swingAngle ?? 30) * Math.PI) / 180) * Math.sin(e.t);
  const cos = Math.cos(angle),
    sin = Math.sin(angle);
  // Canvas-space affine (y down): rotate in-plane, turn 45 degrees, squash by tilt.
  const a = (cos - sin) * c30,
    b = (cos + sin) * c30 * tilt,
    c = (-sin - cos) * c30,
    d = (-sin + cos) * c30 * tilt;
  // More than nine slots: page through them, fading the grid at each turn.
  const page = e.n > 9 ? gridPage(e, 9) : null;
  for (let cell = 0; cell < 9; cell++) {
    const slot = cell + (page ? page.offset : 0);
    const gx = ((cell % 3) - 1) * colPitch,
      gy = (Math.floor(cell / 3) - 1) * rowPitch;
    const depth = gx * b + gy * d;
    const bob = floatAmp * Math.sin(e.t + hash(cell + 17) * TAU);
    e.add(slot, {
      x: (gx * a + gy * c) * scale,
      y: -(depth * scale - bob),
      z: depth,
      width: scale * e.aspect(mod(slot, Math.max(1, e.n))),
      opacity: page ? edge(page.phase, 0.08) : 1,
      matrix: [a, b, c, d],
    });
  }
}
