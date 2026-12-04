// Kinet landing page. Every animated canvas on this page is drawn by Kinet's own
// render engine, vendored in src/engine by scripts/sync-engine.sh.
import "./styles.css";
import { templates, groups, templateDefaults, ratios } from "./engine/model.js";
import { draw, prepareRenderer } from "./engine/renderEngine.js";
import { prepareMedia } from "./engine/renderer.js";
import { getTemplateControls } from "./engine/controls.js";
import { usesThree } from "./engine/layout3d.js";

const EDITOR_URL = "https://sauhard192.github.io/kinet/";
const BASE = import.meta.env.BASE_URL;
const ph = (n) => `${BASE}assets/images/placeholders/placeholder-${String(n).padStart(2, "0")}.webp`;
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const range = (v, a, b) => clamp((v - a) / (b - a));
const groupLabel = (g) => (g.charAt(0) + g.slice(1).toLowerCase()).replace("3d", "3D");
const byName = Object.fromEntries(templates.map((t, i) => [t.name, { ...t, n: String(i + 1).padStart(2, "0") }]));
const is3D = (name) => usesThree({ template: name });
const tag = (name) => `${byName[name].n} · ${name}${is3D(name) ? " · 3D" : ""}`;
const linkOut = (a) => { a.href = EDITOR_URL; a.target = "_blank"; a.rel = "noopener"; };

// A project in the same shape the editor uses. With no media, the engine falls
// back to Kinet's placeholder images.
function project(name, extra = {}) {
  return { version: 2, name, template: name, ...templateDefaults(name), media: [], templateStates: {}, ...extra };
}
function nearestRatio(w, h) {
  const a = w / h;
  return Object.keys(ratios).reduce((best, k) =>
    Math.abs(Math.log(ratios[k] / a)) < Math.abs(Math.log(ratios[best] / a)) ? k : best,
  );
}

// ---------- stages: one canvas each, all drawn from a single animation loop ----------
const stages = new Set();
class Stage {
  constructor(canvas, proj, { fps = 60, time } = {}) {
    Object.assign(this, { canvas, ctx: canvas.getContext("2d"), fps, time, visible: false, ready: false, last: 0, token: 0 });
    this.set(proj);
    new ResizeObserver(() => this.resize()).observe(canvas);
    new IntersectionObserver(([e]) => (this.visible = e.isIntersecting), { rootMargin: "120px" }).observe(canvas);
    stages.add(this);
  }
  set(proj) {
    this.project = proj;
    if (this.canvas.width > 1) proj.ratio = nearestRatio(this.canvas.width, this.canvas.height);
    this.ready = false;
    const token = ++this.token;
    prepareRenderer(proj)
      .then(() => { if (token === this.token) { this.ready = true; this.dirty = true; } })
      .catch(() => (this.canvas.title = "3D preview unavailable in this browser"));
  }
  resize() {
    const r = this.canvas.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(r.width * d)), h = Math.max(1, Math.round(r.height * d));
    if (w !== this.canvas.width || h !== this.canvas.height) { this.canvas.width = w; this.canvas.height = h; }
    this.project.ratio = nearestRatio(w, h);
    this.dirty = true;
  }
  frame(now) {
    if (!this.visible || !this.ready) return;
    if (reduced && !this.dirty) return;
    if (!this.dirty && now - this.last < 1000 / this.fps - 2) return;
    this.last = now;
    this.dirty = false;
    const d = this.project.duration;
    const t = this.time ? this.time(now) : reduced ? 2 : now / 1000;
    try {
      draw(this.ctx, this.canvas.width, this.canvas.height, this.project, ((t % d) + d) % d);
    } catch { this.dirty = true; } // the 3D renderer can still be loading
  }
}
const tickers = [];
(function loop(now) {
  if (!document.hidden) {
    for (const f of tickers) f(now);
    for (const s of stages) s.frame(now);
  }
  requestAnimationFrame(loop);
})(performance.now());
prepareMedia(project("Ring Orbit")).then(() => stages.forEach((s) => (s.dirty = true)));

// ---------- static bits ----------
let seq = 0;
$$(".art").forEach((el) => (el.style.backgroundImage = `url(${ph(el.dataset.ph ? +el.dataset.ph : (seq++ % 9) + 1)})`));
$$("[data-editor]").forEach(linkOut);
$("#year").textContent = new Date().getFullYear();

// ---------- hero carousel: three families of live templates ----------
const sets = [
  ["Ring Orbit", "Sphere Wall", "Globe Gallery", "Cards Spiral", "Cover Ring", "Cylinder Roll"],
  ["Orbit Bloom", "Cover Flow", "Wheel Carousel", "Film Strip", "Diagonal Carousel", "Iso Cascade"],
  ["Flip Grid", "Pop Grid", "Deck Peel", "Card Toss", "Poster Burst", "Mosaic Wipe"],
];
const slidesEl = $("#slides");
slidesEl.innerHTML = [-2, -1, 0, 1, 2].map((k) =>
  `<div class="slide${k === 0 ? " c" : Math.abs(k) === 2 ? " far" : ""}" data-k="${k}"${k ? ' aria-hidden="true"' : ""}><canvas${k ? "" : ' role="img"'}></canvas></div>`).join("");
const slideEls = $$(".slide", slidesEl);
const slideStages = slideEls.map((el) => new Stage($("canvas", el), project(sets[0][0]), { fps: el.dataset.k === "0" ? 60 : 20 }));
let setIdx = 0, idx = 0, touched = false;
function go(i) {
  const list = sets[setIdx], n = list.length;
  idx = ((i % n) + n) % n;
  slideEls.forEach((el, s) => {
    const name = list[(idx + s - 2 + n * 2) % n];
    if (el.dataset.name === name) return;
    el.dataset.name = name;
    // each slot gets its own project object, so the slots can have different frame ratios
    slideStages[s].set(project(name));
    el.classList.remove("swap"); void el.offsetWidth; el.classList.add("swap");
  });
  const name = list[idx], p = templateDefaults(name);
  $("#capName").innerHTML = `${name} <svg width="14" height="14" aria-hidden="true"><use href="#i-out"/></svg>`;
  $("#capName").setAttribute("aria-label", `Open ${name} in the Kinet editor`);
  $("#capMeta").textContent = `${byName[name].n} · ${groupLabel(byName[name].group)}${is3D(name) ? " · 3D" : ""} · ${p.count} cards · ${p.duration}s loop`;
  $("canvas", slideEls[2]).setAttribute("aria-label", `${name} template, playing live`);
}
go(0);
$("#prev").onclick = () => { touched = true; go(idx - 1); };
$("#next").onclick = () => { touched = true; go(idx + 1); };
slidesEl.addEventListener("click", (e) => {
  const el = e.target.closest(".slide"); if (!el || el.classList.contains("c")) return;
  touched = true; go(idx + +el.dataset.k);
});
$$("#show .tab").forEach((tab) => tab.addEventListener("click", () => {
  $$("#show .tab").forEach((t) => t.setAttribute("aria-selected", t === tab));
  touched = true; setIdx = +tab.dataset.set; go(0);
}));
$("#ratioChips").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  $$("#ratioChips .chip").forEach((x) => x.setAttribute("aria-pressed", x === b));
  slidesEl.style.setProperty("--ar", b.dataset.r.replace(":", " / "));
});
let showVisible = false;
new IntersectionObserver(([e]) => (showVisible = e.isIntersecting), { threshold: 0.4 }).observe($("#show"));
if (!reduced) setInterval(() => { if (showVisible && !touched && !document.hidden) go(idx + 1); }, 6500);

// ---------- the editor: real screenshots, one tab each ----------
const shotCaps = {
  editor: "The whole editor on one screen. Every change previews instantly.",
  search: "Press ⌘K to search all sixty templates without leaving the keyboard.",
  export: "MP4 or WebM, 720p to 4K, 30 or 60 fps, looped up to four times.",
};
$$(".shot .tab").forEach((tab) => tab.addEventListener("click", () => {
  $$(".shot .tab").forEach((t) => t.setAttribute("aria-selected", t === tab));
  $$(".shot img").forEach((img) => (img.hidden = img.dataset.shot !== tab.dataset.shot));
  $("#shotCap").textContent = shotCaps[tab.dataset.shot];
}));

// ---------- how it works: one pinned scene, scroll drives Drop → Pick → Export ----------
const scene = $("#scene"), pin = $(".pin", scene);
const heroNames = ["Ring Orbit", "Iso Cascade", "Cover Flow", "Orbit Bloom"];
const heroProjects = Object.fromEntries(heroNames.map((n) => [n, project(n)]));
heroNames.forEach((n) => prepareRenderer(heroProjects[n]).catch(() => {}));
let heroTime = 0, heroName = "Ring Orbit", lastNow = performance.now(), lastScroll = scrollY;
const heroStage = new Stage($("#heroCanvas"), heroProjects[heroName], { time: () => heroTime });

$("#mediaSlots").innerHTML = Array.from({ length: 12 }, (_, i) =>
  `<div class="slot"><div class="art" style="background-image:url(${ph((i % 9) + 1)})"></div></div>`).join("");
$("#tplList").innerHTML = heroNames.map((n, i) =>
  `<div class="thumb" data-name="${n}"><div class="art" style="background-image:url(${ph(i * 2 + 1)})"></div>${n}</div>`).join("");

const steps = $$("#steps li");
function sceneProgress() {
  const r = scene.getBoundingClientRect(), top = parseFloat(getComputedStyle(pin).top) || 0;
  return clamp((top - r.top) / Math.max(1, r.height - pin.offsetHeight));
}
tickers.push((now) => {
  const dt = Math.min(0.1, (now - lastNow) / 1000);
  lastNow = now;
  const sr = scene.getBoundingClientRect();
  if (sr.bottom < -200 || sr.top > innerHeight + 200) { lastScroll = scrollY; return; }
  const p = sceneProgress();
  const step = p < 0.34 ? 0 : p < 0.67 ? 1 : 2;
  const local = [range(p, 0.02, 0.3), range(p, 0.36, 0.64), range(p, 0.7, 0.95)];

  // 01 Drop: the ring gains a card for each image dropped in
  const dropped = 6 + Math.round(local[0] * 6);
  heroProjects["Ring Orbit"].count = dropped;
  $$("#mediaSlots .slot").forEach((s, i) => s.classList.toggle("in", i < dropped));
  $("#mediaCount").textContent = `${dropped} / 12`;

  // 02 Pick: scrolling flips through four templates
  const name = step === 0 ? "Ring Orbit" : heroNames[Math.min(3, Math.floor(local[1] * 4))];
  if (name !== heroName) { heroName = name; heroStage.set(heroProjects[name]); }
  $$("#tplList .thumb").forEach((t) => t.classList.toggle("on", t.dataset.name === name));
  $("#nowPlaying").textContent = tag(name);
  $("#edTitle").textContent = name;

  // 03 Export: the playhead belongs to the scroll, frame by frame
  const d = heroProjects[name].duration;
  if (step === 2) heroTime = local[2] * d;
  else heroTime += reduced ? 0 : dt + (scrollY - lastScroll) * 0.004;
  lastScroll = scrollY;
  const frames = Math.round(d * 60), frame = Math.round(local[2] * frames);
  $("#exFrame").textContent = local[2] >= 1 ? "Saved · kinet-showcase.mp4" : `Frame ${frame} / ${frames}`;
  $("#exBar").style.width = local[2] * 100 + "%";
  scene.dataset.step = step;
  $("#exportBtn").classList.toggle("glow", step === 2);

  const t = ((heroTime % d) + d) % d;
  $("#heroFill").style.width = $("#heroHead").style.left = (t / d) * 100 + "%";
  $("#heroTime").textContent = `${t.toFixed(1).padStart(4, "0")}s / ${d.toFixed(1)}s`;
  steps.forEach((li, i) => {
    li.classList.toggle("on", i === step);
    li.classList.toggle("done", i < step);
    $("i b", li).style.width = local[i] * 100 + "%";
  });
});

// ---------- properties: the real Ring Orbit controls ----------
const tuneProject = project("Ring Orbit");
const tuneStage = new Stage($("#tuneCanvas"), tuneProject);
const controls = getTemplateControls("Ring Orbit");
const tuneKeys = [["tilt", "Ring tilt"], ["ringSize", "Ring size"], ["opening", "Ring opening"], ["cardSize", "Card size"], ["radius", "Corner radius"]];
$("#tuneSliders").insertAdjacentHTML("beforeend", tuneKeys.map(([k, label]) => {
  const c = controls[k], v = tuneProject.settings[k];
  return `<label class="prop"><div class="row"><span>${label}</span><span data-out="${k}">${Math.round(v)}${c.unit}</span></div>
    <input type="range" data-k="${k}" min="${c.sliderRange[0]}" max="${c.sliderRange[1]}" step="${c.step}" value="${v}"></label>`;
}).join("") + `<label class="prop"><div class="row"><span>Duration</span><span data-out="duration">${tuneProject.duration}s</span></div>
  <input type="range" data-k="duration" min="6" max="30" step="1" value="${tuneProject.duration}"></label>`);
$("#tuneSliders").addEventListener("input", (e) => {
  const k = e.target.dataset.k, v = +e.target.value;
  if (k === "duration") tuneProject.duration = v;
  else tuneProject.settings[k] = v;
  $(`[data-out="${k}"]`).textContent = k === "duration" ? `${v}s` : `${Math.round(v)}${controls[k].unit}`;
  tuneStage.dirty = true;
});

// ---------- backgrounds ----------
const bgProject = project("Cards Spiral");
const bgStage = new Stage($("#bgCanvas"), bgProject);
$("#bgLabel").textContent = tag("Cards Spiral");
const backgrounds = [
  { bgMode: "Colour", bg: "#101014" },
  { bgMode: "Colour", bg: "#f4f4f4" },
  { bgMode: "Gradient", bg: "#0b1a5c", bg2: "#1e6bff" },
  { bgMode: "Gradient", bg: "#ff8a3d", bg2: "#ff4f8b" },
];
$("#swatches").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (!b) return;
  $$("#swatches button").forEach((x) => x.setAttribute("aria-pressed", x === b));
  Object.assign(bgProject, backgrounds[+b.dataset.i]);
  bgStage.dirty = true;
});

// ---------- templates gallery: all 60, live ----------
const featured = ["Ring Orbit", "Sphere Wall", "Globe Gallery", "Cards Spiral", "Collage Reel", "Iso Cascade",
  "Orbit Bloom", "Cover Flow", "Flip Grid", "Deck Peel", "Mosaic Wipe", "Card Toss"];
const gallery = $("#gallery");
gallery.innerHTML = templates.map((t) => `
  <a class="tile" data-name="${t.name}" data-group="${t.group}" aria-label="Open ${t.name} in the Kinet editor">
    <div class="stage"><canvas aria-hidden="true"></canvas></div>
    <div class="meta"><span><span class="n">${byName[t.name].n}</span>${t.name}</span>${is3D(t.name) ? '<span class="tag3d">3D</span>' : '<svg class="open" width="14" height="14" aria-hidden="true"><use href="#i-out"/></svg>'}</div>
  </a>`).join("");
$$(".tile", gallery).forEach((tile) => {
  new Stage($("canvas", tile), project(tile.dataset.name), { fps: 24 });
  linkOut(tile);
});
const filters = [["Featured", ""], ["All 60", "*"], ...groups.map((g) => [groupLabel(g.name), g.name])];
$("#filters").innerHTML = filters.map(([label, g], i) =>
  `<button class="chip" aria-pressed="${i === 0}" data-g="${g}">${label}</button>`).join("");
function filterGallery(g) {
  let shown = 0;
  $$(".tile", gallery).forEach((tile) => {
    const show = g === "" ? featured.includes(tile.dataset.name) : g === "*" || tile.dataset.group === g;
    tile.hidden = !show;
    shown += show;
  });
  $$("#filters .chip").forEach((x) => x.setAttribute("aria-pressed", x.dataset.g === g));
  $("#galleryCount").textContent = `Showing ${shown} of 60, all rendering live`;
}
$("#filters").addEventListener("click", (e) => {
  const b = e.target.closest("button"); if (b) filterGallery(b.dataset.g);
});
filterGallery("");

// footer + announcement links that jump to a filtered gallery
$("#footGroups").innerHTML = groups.map((g) => `<li><button data-filter="${g.name}">${groupLabel(g.name)}</button></li>`).join("");
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-filter]"); if (!b) return;
  e.preventDefault();
  filterGallery(b.dataset.filter);
  $("#templates").scrollIntoView({ behavior: reduced ? "auto" : "smooth" });
});
