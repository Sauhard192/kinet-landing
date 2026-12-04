import { render } from "./renderer.js";
import { usesThree } from "./layout3d.js";
let engine, pending;
export function loadThree() {
  return (pending ??= import("./threeRenderer.js")
    .then((m) => (engine = m))
    .catch((error) => {
      pending = null;
      throw error;
    }));
}
export async function prepareRenderer(project) {
  if (usesThree(project)) await loadThree();
}
export function draw(ctx, width, height, project, time, options = {}) {
  if (usesThree(project)) {
    if (!engine) throw Error("The 3D renderer is still loading.");
    engine.renderThree(ctx, width, height, project, time, options);
  } else render(ctx, width, height, project, time, options);
}
export function pick(width, height, project, time, x, y, hits) {
  if (usesThree(project) && engine)
    return engine.pickThree(width, height, project, time, x, y);
  return (
    [...hits].reverse().find((h) => {
      const dx = x - h.cx,
        dy = y - h.cy,
        c = Math.cos(h.angle),
        s = Math.sin(h.angle);
      let lx = dx * c + dy * s,
        ly = -dx * s + dy * c;
      if (h.local) {
        // Undo the card's own affine (shear or isometric plane).
        const [a, b, m, n] = h.local,
          det = a * n - m * b || 1e-9;
        [lx, ly] = [(n * lx - m * ly) / det, (-b * lx + a * ly) / det];
      }
      const u = lx / h.w + 0.5,
        v = ly / h.h + 0.5;
      if (u < 0 || u > 1 || v < 0 || v > 1 || h.opacity < 0.05) return false;
      if (h.diagonal) {
        if (u > h.clipW - h.diagonal * (1 - v)) return false;
      } else if (
        u < h.clipX ||
        u > h.clipX + h.clipW ||
        v < h.clipY ||
        v > h.clipY + h.clipH
      )
        return false;
      const r = h.radius * Math.min(h.w, h.h),
        qx = Math.abs((u - 0.5) * h.w) - (h.w / 2 - r),
        qy = Math.abs((v - 0.5) * h.h) - (h.h / 2 - r);
      return (
        Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
          Math.min(Math.max(qx, qy), 0) <=
        r
      );
    })?.i ?? -1
  );
}
