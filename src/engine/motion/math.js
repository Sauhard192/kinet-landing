// Independently authored, time-addressable motion primitives. No accumulated state.
export const TAU = Math.PI * 2;
export const clamp = (v, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, v));
export const mod = (v, n = 1) => ((v % n) + n) % n;
export const mix = (a, b, t) => a + (b - a) * t;
export const ease = (t) => {
  t = clamp(t);
  return clamp(t * t * t * (t * (t * 6 - 15) + 10));
};
export const ramp = (t, a, b) => ease((t - a) / (b - a));
export const pulse = (t, a, b, c, d) => ramp(t, a, b) * (1 - ramp(t, c, d));
export const hash = (i) => mod(Math.sin(i * 127.1 + 311.7) * 43758.5453);
export const signed = (v, n) => mod(v + n / 2, n) - n / 2;
export function stepped(phase, steps, hold = 0.4) {
  const cursor = phase * steps,
    whole = Math.floor(cursor);
  return (whole + ease((mod(cursor) - hold) / (1 - hold))) / steps;
}
export const edge = (p, margin = 0.1) =>
  ramp(p, 0, margin) * (1 - ramp(p, 1 - margin, 1));
export function blendPose(a, b, t) {
  return Object.fromEntries(
    Object.keys(a).map((k) => [
      k,
      k === "i" ? a.i : mix(a[k], b[k] ?? a[k], t),
    ]),
  );
}
