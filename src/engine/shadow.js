// Shadow lengths are percentages of the shorter frame edge, independent of zoom.
export function shadowStyle(project, settings, width, height) {
  const unit = Math.min(width,height)/100;
  const color = /^#[0-9a-f]{6}$/i.test(project.shadowColor || "") ? project.shadowColor : "#000000";
  const opacity = Math.max(0,Math.min(1,(settings.shadowOpacity ?? 25)/100));
  return {
    color,
    rgba: `${color}${Math.round(opacity*255).toString(16).padStart(2,"0")}`,
    opacity,
    spread: Math.max(-10, Math.min(10, settings.shadowSpread ?? 0))*unit,
    blur: (settings.shadowBlur ?? 1.4)*unit,
    x: (settings.shadowX ?? 0)*unit,
    y: (settings.shadowY ?? 1.3)*unit,
  };
}

// Reuse a native morphology filter to expand/erode the rendered 3D silhouette.
let spreadMorphology;
export function shadowSpreadFilter(spread) {
  if (!spread) return "none";
  if (!spreadMorphology) {
    const ns = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(ns, "svg");
    svg.setAttribute("width", "0");
    svg.setAttribute("height", "0");
    svg.style.position = "absolute";
    svg.setAttribute("aria-hidden", "true");
    const filter = document.createElementNS(ns, "filter");
    filter.id = "kinet-shadow-spread";
    filter.setAttribute("x", "-100%");
    filter.setAttribute("y", "-100%");
    filter.setAttribute("width", "300%");
    filter.setAttribute("height", "300%");
    filter.setAttribute("color-interpolation-filters", "sRGB");
    spreadMorphology = document.createElementNS(ns, "feMorphology");
    filter.append(spreadMorphology);
    svg.append(filter);
    document.body.append(svg);
  }
  spreadMorphology.setAttribute("operator", spread > 0 ? "dilate" : "erode");
  spreadMorphology.setAttribute("radius", String(Math.abs(spread)));
  return "url(#kinet-shadow-spread)";
}
