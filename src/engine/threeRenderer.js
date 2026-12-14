import { shadowStyle, shadowSpreadFilter } from "./shadow.js";
import { cardAspect, cropScale, imageSize } from "./crop.js";
import * as THREE from "three";
import { cardTexture, focusCards, render as render2d, renderOverlay } from "./renderer.js";
import { layout3d } from "./layout3d.js";

const transitionOffset = new THREE.Vector3();
const inverseComposition = new THREE.Quaternion();

// One shared WebGL context serves the stage, exports and every visible thumbnail.
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  alpha: true,
  preserveDrawingBuffer: true,
  powerPreference: "high-performance",
});
renderer.setPixelRatio(1);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x000000, 0);
const shadowCanvas = document.createElement("canvas");
const shadowContext = shadowCanvas.getContext("2d");
const scene = new THREE.Scene(),
  group = new THREE.Group();
scene.add(group);
const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 150);
const geometry = new THREE.PlaneGeometry(1, 1);
const curvedGeometries = new Map();
const cylinderCardGeometries = new Map();
const cylinderBlocker = new THREE.Mesh(
  new THREE.CylinderGeometry(1, 1, 1, 256, 1, true),
  new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: true, side: THREE.DoubleSide }),
);
cylinderBlocker.rotation.z = Math.PI / 2;
cylinderBlocker.renderOrder = -1000;
cylinderBlocker.visible = false;
group.add(cylinderBlocker);
function cylinderCardGeometry(width, height, radius) {
  const bend = height / radius;
  const aspect = width / height;
  const key = `${bend.toFixed(6)}:${aspect.toFixed(6)}`;
  if (!cylinderCardGeometries.has(key)) {
    const g = new THREE.PlaneGeometry(1, 1, 1, 24);
    const positions = g.attributes.position;
    for (let i=0; i<positions.count; i++) {
      const y = positions.getY(i);
      positions.setXYZ(i, positions.getX(i), Math.sin(y*bend)/bend, (Math.cos(y*bend)-1)/(bend*aspect));
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    cylinderCardGeometries.set(key,g);
  }
  return cylinderCardGeometries.get(key);
}
function geometryFor(bend) {
  const key = Math.round(bend * 64);
  if (!key) return geometry;
  if (!curvedGeometries.has(key)) {
    const g = new THREE.PlaneGeometry(1, 1, 20, 1),
      p = g.attributes.position,
      b = key / 64;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setXYZ(i, Math.sin(x * b) / b, p.getY(i), (Math.cos(x * b) - 1) / b);
    }
    g.computeBoundingBox();
    g.computeBoundingSphere();
    curvedGeometries.set(key, g);
  }
  return curvedGeometries.get(key);
}
const meshes = [],
  textures = new Map(),
  raycaster = new THREE.Raycaster();
const anisotropy = renderer.capabilities.getMaxAnisotropy();
let bufferWidth = 0,
  bufferHeight = 0;
function textureFor(image) {
  if (!textures.has(image)) {
    const texture = new THREE.CanvasTexture(image);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = anisotropy;
    texture.userData.version = image.version;
    textures.set(image, texture);
    if (textures.size > 96) {
      const [old, tex] = textures.entries().next().value;
      tex.dispose();
      textures.delete(old);
    }
  }
  const texture = textures.get(image);
  // A GIF's canvas shows a new frame: upload it again.
  if (texture.userData.version !== image.version) {
    texture.userData.version = image.version;
    texture.needsUpdate = true;
  }
  return texture;
}
function makeCard() {
  const material = new THREE.MeshBasicMaterial({
    side: THREE.DoubleSide,
    alphaTest: 0.001,
    transparent: true,
  });
  const uniforms = {
    cylinderClip: { value: new THREE.Vector4() },
    cylinderArc: { value: 0 },
    radius: { value: 0.03 },
    aspect: { value: 0.86 },
    cropScale: { value: new THREE.Vector2(1, 1) },
  };
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <common>",
      "#include <common>\nuniform float radius; uniform float aspect; uniform vec2 cropScale; uniform vec4 cylinderClip; uniform float cylinderArc;",
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <map_fragment>",
      `${THREE.ShaderChunk.map_fragment.replace("vMapUv", "((vMapUv - 0.5) * cropScale + 0.5)")}
   if(cylinderArc!=0.0) {
     float angle=cylinderClip.x+(vMapUv.y-0.5)*cylinderArc;
     if(cylinderClip.y*sin(angle)+cylinderClip.z*cos(angle)<=cylinderClip.w) discard;
   }
   vec2 dimensions=vec2(aspect,1.0);
   float r=radius*min(aspect,1.0);
   vec2 q=abs((vMapUv-.5)*dimensions)-(dimensions*.5-r);
   float d=length(max(q,0.0))+min(max(q.x,q.y),0.0)-r;
   // Fade the rounded edge over one pixel instead of discarding it. A hard
   // discard also threw away the partly covered pixels along the card's
   // straight sides (their centres fall just outside), which left every edge
   // jagged. The fade sits half a pixel out so straight sides stay to the
   // hardware anti-aliasing and only the corners are shaped here.
   float coverage=clamp(1.0-d/max(fwidth(d),1e-5),0.0,1.0);
   if(coverage<=0.0) discard;
   diffuseColor.a*=coverage;
  `,
    );
  };
  const mesh = new THREE.Mesh(geometry, material);
  mesh.userData.uniforms = uniforms;
  group.add(mesh);
  meshes.push(mesh);
  return mesh;
}
function configure(width, height, project, time, options = {}) {
  const layout = layout3d(project, time, {
      aspectFor: (i) =>
        cardAspect(project, cardTexture(project, i, options.mono)),
    }),
    { cards, size, ratio, settings: s, kind } = layout;
  focusCards(cards, options.focusSlot);
  if (width > bufferWidth || height > bufferHeight) {
    bufferWidth = Math.max(bufferWidth, width);
    bufferHeight = Math.max(bufferHeight, height);
    renderer.setSize(bufferWidth, bufferHeight, false);
  }
  renderer.setViewport(0, 0, width, height);
  camera.aspect = width / height;
  camera.fov = 18 + s.perspective * 0.65;
  camera.position.set(
    0,
    0,
    (5 / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) *
      Math.max(1, height / width),
  );
  // Deep layouts place cards far beyond the usual 150-unit range.
  camera.far = ["Curved Parallax", "Depth Scroll"].includes(project.template) ? 1000 : 150;
  camera.updateProjectionMatrix();
  group.position.set(
    (s.x / 10) * Math.max(1, width / height),
    (-s.y / 10) * Math.max(1, height / width),
    0,
  );
  group.scale.setScalar(s.zoom / 100);
  group.rotation.set(...layout.rotation, "ZXY");
  inverseComposition.copy(group.quaternion).invert();
  cylinderBlocker.visible = layout.occluder?.type === "cylinder";
  if (cylinderBlocker.visible) {
    const { radius, length, z } = layout.occluder;
    cylinderBlocker.scale.set(radius, length, radius);
    cylinderBlocker.position.set(0, 0, z);
  }
  for (let i = 0; i < cards.length; i++) {
    const c = cards[i],
      mesh = meshes[i] || makeCard();
    mesh.visible = c.opacity >= 0.001 && c.scale >= 0.001;
    // Opaque cards draw in the opaque pass, where the depth test alone
    // decides which card shows where they overlap. In the transparent pass
    // they were drawn in an order sorted by card centre, which flips as two
    // overlapping cards pass each other and made the overlap blink. Their
    // rounded corners keep a smooth edge through alpha-to-coverage (the
    // GPU's multisampling) instead of blending. Only faded cards blend.
    const faded = c.opacity < 0.999;
    if (mesh.material.transparent !== faded) {
      mesh.material.transparent = faded;
      mesh.material.alphaToCoverage = !faded;
      mesh.material.needsUpdate = true;
    }
    mesh.material.opacity = c.opacity;
    mesh.material.depthWrite = !faded;
    mesh.userData.slot = c.i;
    mesh.position.set(c.x, c.y, c.z);
    if (c.transitionX || c.transitionY) {
      transitionOffset.set(c.transitionX || 0, c.transitionY || 0, 0).applyQuaternion(inverseComposition);
      mesh.position.add(transitionOffset);
    }
    mesh.rotation.set(c.rx, c.ry, c.rz, "YXZ");
    const image = cardTexture(project, c.i, options.mono, time),
      effectiveRatio =
        c.surface && c.height ? c.width / c.height : cardAspect(project, image),
      dimensions = imageSize(image);
    mesh.geometry = c.cylinderRadius
      ? cylinderCardGeometry(c.width, c.width / effectiveRatio, c.cylinderRadius)
      : geometryFor(c.bend);
    const clip = c.cylinderClip;
    mesh.userData.uniforms.cylinderClip.value.set(clip?.angle ?? 0, clip?.eyeY ?? 0, clip?.eyeZ ?? 0, clip?.radius ?? 0);
    mesh.userData.uniforms.cylinderArc.value = clip ? c.width / effectiveRatio / clip.radius : 0;
    mesh.scale.set(
      c.width * c.scale,
      (c.width * c.scale) / effectiveRatio,
      c.width * c.scale,
    );
    mesh.userData.uniforms.cropScale.value.set(
      ...cropScale(dimensions.width, dimensions.height, effectiveRatio),
    );
    const tex = textureFor(image);
    if (mesh.material.map !== tex) {
      const hadMap = !!mesh.material.map;
      mesh.material.map = tex;
      if (!hadMap) mesh.material.needsUpdate = true;
    }
    // Darken distant cards without making overlapping faces transparent.
    mesh.material.color.setScalar(
      c.shade * (["Globe Gallery", "Curved Parallax", "Depth Scroll"].includes(project.template) ? 1 : Math.max(0.25, 1 - (Math.max(0, -c.z) * s.fade) / 1200)),
    );
    mesh.userData.uniforms.radius.value = Math.min(0.5, s.radius / 100);
    mesh.userData.uniforms.aspect.value = effectiveRatio;
  }
  for (let i = cards.length; i < meshes.length; i++) meshes[i].visible = false;
  // Slider edits can create new cylinder bends. Retain active geometry, bound old entries.
  if (cylinderCardGeometries.size > 128) {
    const active = new Set(meshes.filter((mesh) => mesh.visible).map((mesh) => mesh.geometry));
    for (const [key, geometry] of cylinderCardGeometries) {
      if (!active.has(geometry)) {
        geometry.dispose();
        cylinderCardGeometries.delete(key);
      }
    }
  }
  if (project.template === "Globe Gallery") {
    const globeRadius = 2.7 * ((s.globeSize ?? 50) / 50) * s.zoom / 100;
    group.position.z -= Math.max(0, globeRadius - camera.position.z * 0.55);
  }
  scene.updateMatrixWorld(true);
  camera.updateMatrixWorld(true);
  return layout;
}
// Supersampling: the GPU's own antialiasing takes only ~4 samples per pixel,
// so near-flat card edges can still show steps. With `supersample` the scene
// is drawn at up to that many times the size and shrunk onto the canvas,
// within a pixel budget so large stages and 4K exports stay affordable.
const SUPERSAMPLE_BUDGET = 9e6;
function supersampleScale(width, height, wanted = 1) {
  if (!(wanted > 1)) return 1;
  const max = renderer.capabilities.maxTextureSize,
    scale = Math.min(wanted, Math.sqrt(SUPERSAMPLE_BUDGET / (width * height)), max / width, max / height);
  // Below ~1.25× the shrink blurs more than it smooths.
  return scale >= 1.25 ? scale : 1;
}
export function renderThree(ctx, width, height, project, time, options = {}) {
  if (renderer.getContext().isContextLost())
    throw Error("WebGL context was lost. Reload the editor to resume.");
  const scale = supersampleScale(width, height, options.supersample),
    drawWidth = Math.round(width * scale),
    drawHeight = Math.round(height * scale);
  const layout = configure(drawWidth, drawHeight, project, time, options);
  render2d(
    ctx,
    width,
    height,
    { ...project, count: 0, texts: [], logo: null },
    time,
    options,
  );
  renderer.render(scene, camera);
  if (project.shadow) {
    const shadow = shadowStyle(project, layout.settings, width, height);
    if (shadowCanvas.width !== width) shadowCanvas.width = width;
    if (shadowCanvas.height !== height) shadowCanvas.height = height;
    shadowContext.clearRect(0,0,width,height);
    shadowContext.drawImage(renderer.domElement,0,bufferHeight-drawHeight,drawWidth,drawHeight,0,0,width,height);
    shadowContext.globalCompositeOperation = "source-in";
    shadowContext.fillStyle = shadow.color;
    shadowContext.fillRect(0,0,width,height);
    shadowContext.globalCompositeOperation = "source-over";
    ctx.save();
    ctx.filter = `${shadow.spread ? shadowSpreadFilter(shadow.spread) + " " : ""}blur(${shadow.blur}px)`;
    ctx.globalAlpha = shadow.opacity;
    ctx.drawImage(shadowCanvas,shadow.x,shadow.y);
    ctx.restore();
  }
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(
    renderer.domElement,
    0,
    bufferHeight - drawHeight,
    drawWidth,
    drawHeight,
    0,
    0,
    width,
    height,
  );
  ctx.restore();
  renderOverlay(ctx, width, height, project, time);
}
export function pickThree(width, height, project, time, x, y) {
  configure(width, height, project, time);
  raycaster.setFromCamera(
    new THREE.Vector2((x / width) * 2 - 1, 1 - (y / height) * 2),
    camera,
  );

  const blockedAt = cylinderBlocker.visible
    ? (raycaster.intersectObject(cylinderBlocker)[0]?.distance ?? Infinity)
    : Infinity;
  const hit = raycaster.intersectObjects(meshes).find((h) => {
    if (h.distance > blockedAt) return false;
    if (!h.object.visible) return false;
    const uniforms = h.object.userData.uniforms;
    const clip = uniforms.cylinderClip.value;
    const angle = clip.x + (h.uv.y-0.5)*uniforms.cylinderArc.value;
    if (uniforms.cylinderArc.value!==0 && clip.y*Math.sin(angle)+clip.z*Math.cos(angle)<=clip.w) return false;
    const ratio = h.object.userData.uniforms.aspect.value,
      r = h.object.userData.uniforms.radius.value * Math.min(ratio, 1);
    const qx = Math.abs((h.uv.x - 0.5) * ratio) - (ratio * 0.5 - r),
      qy = Math.abs(h.uv.y - 0.5) - (0.5 - r);
    return (
      Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) +
        Math.min(Math.max(qx, qy), 0) -
        r <=
      0
    );
  });
  return hit?.object.userData.slot ?? -1;
}
export function disposeThree() {
  for (const m of meshes) m.material.dispose();
  geometry.dispose();
  cylinderBlocker.geometry.dispose();
  cylinderBlocker.material.dispose();
  for (const g of cylinderCardGeometries.values()) g.dispose();
  cylinderCardGeometries.clear();
  for (const g of curvedGeometries.values()) g.dispose();
  curvedGeometries.clear();
  for (const t of textures.values()) t.dispose();
  textures.clear();
  renderer.dispose();
}
if (import.meta.hot) import.meta.hot.dispose(disposeThree);
