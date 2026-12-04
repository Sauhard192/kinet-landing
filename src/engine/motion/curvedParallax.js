import { mod, hash } from "./math.js";

// Four coaxial surfaces. Radius spacing never reaches zero, regardless of card size.
export function curvedParallax(e) {
  const { s } = e;
  const curvature = Math.max(-150, Math.min(75, s.curvature));
  const separation = 1.5 + 3.5 * s.parallax / 100;
  // Signed radii share one axis. Zero is the exact four-plane limit.
  const outer = curvature === 0 ? 0 : 800 / curvature + (curvature > 0 ? 3 * separation : 0);
  const roll = s.tiltZ * Math.PI / 180;
  const cos = Math.cos(roll), sin = Math.sin(roll);
  const aspect = e.fw / e.fh, zoom = s.zoom / 100;
  const tangent = Math.tan((18 + s.perspective * 0.65) * Math.PI / 360);
  const cameraZ = 5 / tangent * Math.max(1, 1/aspect) / zoom;
  const ox = s.x / 10 * Math.max(1, aspect) / zoom;
  const oy = -s.y / 10 * Math.max(1, 1/aspect) / zoom;
  const eyeX = -ox*cos - oy*sin, eyeY = ox*sin - oy*cos;
  const eyeZ = cameraZ + outer;
  const scatter = Math.max(0,Math.min(1,s.scatter/30));
  e.rotation = [0, 0, roll];
  for (let layer=0; layer<4; layer++) {
    const radius = outer === 0 ? 0 : outer-layer*separation;
    const width = 2.25*s.cardSize/21 * (1-0.55*s.sizeVar/100*layer/3);
    const height = width/e.ratio;
    // Add clearance rather than clamping it, so even low Gap values take effect.
    const gap = 0.3+Math.min(width,height)*s.gap/100;
    // Keep the loop travel distance independent of Gap, while spacing changes.
    const referenceGap = Math.max(0.3,Math.min(width,height)*0.25);
    const margin = 2*Math.hypot(width,height);
    const halfY = (cameraZ+3*separation+12)*tangent, halfX = halfY*aspect;
    const span = Math.abs(cos)*halfX+Math.abs(sin)*halfY+margin;
    // Limit density at extreme framing rather than allocating thousands of hidden cards.
    const verticalSpan = Math.abs(sin)*halfX+Math.abs(cos)*halfY+margin;
    const densityPitch = Math.sqrt(4*span*verticalSpan/400);
    const pitch = Math.max(width*1.5,densityPitch)+gap*1.5;
    const loopLength = Math.max(e.n,4)*Math.max((height+referenceGap)*1.5,densityPitch);
    // Fit whole rows into a fixed travel period: changing spacing cannot accelerate
    // playback or break the seam. Horizontal spacing changes continuously; vertical
    // spacing redistributes whenever another complete row fits into the loop.
    const desiredRowPitch = Math.max(height*1.5,densityPitch)+gap*1.5;
    const loopRows = Math.max(1,Math.floor(loopLength/desiredRowPitch));
    const rowPitch = loopLength/loopRows;
    const travelDistance = e.phase*loopLength*(s.direction===-1 ? -1 : 1);
    const travel = travelDistance/rowPitch;
    const offset = Math.floor(travel), fraction = travel-offset;
    // Include the full jitter excursion when searching for conflicting neighbors.
    const nearbyCols = Math.ceil((width+gap)/pitch+1.6*scatter);
    const nearbyRows = Math.ceil((height+gap)/rowPitch+1.6*scatter);
    // Jitter may cross cell boundaries. Stable local priorities remove collisions
    // in unwrapped surface coordinates, independently of the viewport and time.
    const candidates = new Map();
    const candidate = (row,col) => {
      const key = `${row}:${col}`;
      if (candidates.has(key)) return candidates.get(key);
      const seed = mod(row,loopRows)*131+col*17+layer*997;
      const value = {
        x: (col+layer*0.27+(hash(seed+19)-0.5)*scatter*1.6)*pitch,
        distance: (row+layer*0.23+(hash(seed+7)-0.5)*scatter*1.6)*rowPitch,
        priority: hash(seed+83),
        occupied: hash(seed+43)>=0.35,
      };
      candidates.set(key,value);
      return value;
    };
    const hasClearance = (row,col,card) => {
      for (let dr=-nearbyRows;dr<=nearbyRows;dr++) for (let dc=-nearbyCols;dc<=nearbyCols;dc++) {
        if (dr===0 && dc===0) continue;
        const other = candidate(row+dr,col+dc);
        if (!other.occupied) continue;
        const wins = other.priority<card.priority ||
          (other.priority===card.priority && (dr<0 || (dr===0 && dc<0)));
        if (wins && Math.abs(card.x-other.x)<width+gap &&
          Math.abs(card.distance-other.distance)<height+gap) return false;
      }
      return true;
    };
    const arcForY = (y) => radius === 0 ? y : radius*Math.asin(Math.max(-1,Math.min(1,y/radius)));
    const low = arcForY(eyeY-verticalSpan);
    const high = arcForY(eyeY+verticalSpan);
    const first = Math.floor((low-height)/rowPitch-fraction)-1;
    const last = Math.ceil((high+height)/rowPitch-fraction)+1;
    for (let row=first; row<=last; row++) {
      // Repeat the pattern every slot cycle: wrapping time preserves positions and images.
      const identity = row-offset;
      for (let col=Math.floor((eyeX-span)/pitch); col<=Math.ceil((eyeX+span)/pitch); col++) {
        const card = candidate(identity,col);
        if (!card.occupied || !hasClearance(identity,col,card)) continue;
        const distance = card.distance+travelDistance;
        const angle = radius === 0 ? 0 : distance/radius;
        const x = card.x;
        // Bound the front branch; the renderer clips rear-facing fragments at the rim.
        if (radius !== 0 && Math.abs(angle)>Math.PI/2+height/Math.abs(radius)/2) continue;
        const y = radius === 0 ? distance : radius*Math.sin(angle);
        const z = -layer*separation - (radius === 0 ? 0 : 2*radius*Math.sin(angle/2)**2);
        const viewY = (cameraZ-z)*tangent;
        if (viewY<=0 || Math.abs(x*cos-y*sin+ox)>viewY*aspect+margin || Math.abs(x*sin+y*cos+oy)>viewY+margin) continue;
        e.add(col*(e.n+1)+mod(identity,loopRows)+layer, {
          x,y,z,rx:-angle,width,cylinderRadius:radius,
          cylinderClip: radius === 0 ? null : { angle, eyeY, eyeZ, radius },
          // At maximum Back fade retain at least 25% brightness.
          shade: 1-0.75*(s.fade/100)*Math.min(1,Math.max(0,-z)/(3*separation)),
          opacity: 1,
        });
      }
    }
  }
}
