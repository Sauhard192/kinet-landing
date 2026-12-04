import { TAU } from "./math.js";

// Time-addressable card rows on a horizontal, open-ended cylinder.
export function cylinderRoll(e) {
  const radius = (e.s.cylinderSize ?? 80) / 10;
  const width = Math.max(0.08, 2.25 * e.s.cardSize / 21);
  const height = width / e.ratio;
  const gap = Math.min(width, height) * e.s.gap / 100;
  const pitch = width + gap;
  const step = Math.min(Math.PI, (height + gap) / radius);
  const travel = e.phase * e.n * (e.s.direction === -1 ? -1 : 1);
  const offset = Math.floor(travel), fraction = travel - offset;
  const roll = (e.s.tiltZ ?? 0) * Math.PI / 180;
  const cos = Math.cos(roll), sin = Math.sin(roll);
  const zoom = e.s.zoom / 100, aspect = e.fw / e.fh;
  const tangent = Math.tan((18 + e.s.perspective * 0.65) * Math.PI / 360);
  const cameraZ = 5 / tangent * Math.max(1, 1/aspect) / zoom;
  const ox = e.s.x / 10 * Math.max(1, aspect) / zoom;
  const oy = -e.s.y / 10 * Math.max(1, 1/aspect) / zoom;
  const eyeX = -ox*cos - oy*sin, eyeY = ox*sin - oy*cos;
  const margin = 2 * Math.hypot(width,height);
  const halfY = (cameraZ + 2*radius)*tangent;
  const halfX = halfY*aspect;
  const span = Math.abs(cos)*halfX + Math.abs(sin)*halfY + margin;
  const firstCol = Math.floor((eyeX-span)/pitch), lastCol = Math.ceil((eyeX+span)/pitch);
  const center = Math.atan2(eyeY,cameraZ+radius);
  const visibleAngle = Math.acos(Math.min(1,radius/Math.hypot(eyeY,cameraZ+radius)));
  const cardAngle = Math.min(Math.PI,height/radius);
  const firstRow = Math.ceil((center-visibleAngle-cardAngle/2)/step-fraction);
  const lastRow = Math.floor((center+visibleAngle+cardAngle/2)/step-fraction);
  // The depth-only cylinder blocks rear surfaces without painting a color.
  e.occluder = { type: "cylinder", radius, length: 2*(Math.abs(eyeX)+span+pitch), z: -radius };
  e.rotation = [0,0,roll];
  const surfaceRadius = radius + Math.max(0.005,radius*0.001);
  for(let row=firstRow;row<=lastRow;row++) {
    const angle = (row+fraction)*step;
    const y = surfaceRadius*Math.sin(angle), z = surfaceRadius*Math.cos(angle)-radius;
    for(let col=firstCol;col<=lastCol;col++) {
      const x = col*pitch;
      const viewY = (cameraZ-z)*tangent;
      if(Math.abs(x*cos-y*sin+ox)>viewY*aspect+margin || Math.abs(x*sin+y*cos+oy)>viewY+margin) continue;
      e.add(col*(e.n+1)+row-offset, {x,y,z,rx:-angle,width,cylinderRadius:surfaceRadius});
    }
  }
}
