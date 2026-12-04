import { ratios } from "./model.js";
export function imageSize(image) {
  return {
    width: image.naturalWidth || image.width || 1,
    height: image.naturalHeight || image.height || 1,
  };
}
export function cardAspect(project, image) {
  if (project.cardRatio === "Frame") return ratios[project.ratio];
  if (project.cardRatio === "Auto") {
    const { width, height } = imageSize(image);
    return width / height;
  }
  return ratios[project.cardRatio] || 1;
}
export function centeredCrop(width, height, aspect) {
  const sourceAspect = width / height;
  const w = sourceAspect > aspect ? height * aspect : width;
  const h = sourceAspect > aspect ? height : width / aspect;
  return { x: (width - w) / 2, y: (height - h) / 2, width: w, height: h };
}
export function cropScale(width, height, aspect) {
  const sourceAspect = width / height;
  return sourceAspect > aspect
    ? [aspect / sourceAspect, 1]
    : [1, sourceAspect / aspect];
}
