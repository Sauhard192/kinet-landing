import { motions, motionLayout } from "./motion/index.js";
export const usesThree = (project) =>
  motions[project.template]?.[1] === "three";
export const layout3d = motionLayout;
