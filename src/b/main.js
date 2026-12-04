// Version B. Shared engine, canvas loop, video loader and the A/B switch live in src/shared/engine.js.
import "./styles.css";
import {
  templates, groups, templateDefaults, prepareRenderer, getTemplateControls, usesThree,
  EDITOR_URL, ph, reduced, $, $$, clamp, range, groupLabel, byName, is3D, tag, linkOut,
  project, Stage, tickers, versionSwitch,
} from "../shared/engine.js";

versionSwitch("b");

// ---------- hero: the highlighted word cycles ----------
const wordEl = $("#word"), wordText = $("span", wordEl);
const words = ["in motion", "in orbit", "in 3D", "on a loop"];
let wi = 0;
function fitWord() {
  const pad = wordEl.offsetWidth - wordText.offsetWidth;
  wordEl.style.width = wordEl.offsetWidth + "px";
  return pad;
}
if (!reduced) setInterval(() => {
  if (document.hidden) return;
  const pad = fitWord();
  wordEl.classList.add("out");
  setTimeout(() => {
    wi = (wi + 1) % words.length;
    wordText.textContent = words[wi];
    wordEl.style.width = pad + wordText.offsetWidth + "px";
    wordEl.classList.remove("out");
  }, 300);
}, 2600);

// ---------- features: templates card plays through a few templates on its own ----------
const showcase = ["Ring Orbit", "Sphere Wall", "Cover Flow", "Orbit Bloom", "Iso Cascade", "Cards Spiral", "Deck Peel", "Card Toss"];
let si = 0;
const tplStage = new Stage($("#tplCanvas"), project(showcase[0]));
const showTpl = () => {
  tplStage.set(project(showcase[si]));
  $("#tplLabel").textContent = tag(showcase[si]);
};
showTpl();
if (!reduced) setInterval(() => { if (tplStage.visible && !document.hidden) { si = (si + 1) % showcase.length; showTpl(); } }, 4500);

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

// ---------- frames & backgrounds: one project, cycling through ratios and backgrounds ----------
const ratioProject = project("Cover Flow");
const ratioStage = new Stage($("#ratioCanvas"), ratioProject);
const frames = [
  ["16:9", "YouTube, LinkedIn", { bgMode: "Colour", bg: "#101014" }],
  ["4:3", "Dribbble shot", { bgMode: "Gradient", bg: "#0b1a5c", bg2: "#1e6bff" }],
  ["1:1", "Instagram feed", { bgMode: "Colour", bg: "#f4f4f4" }],
  ["4:5", "Instagram portrait", { bgMode: "Gradient", bg: "#ff8a3d", bg2: "#ff4f8b" }],
  ["9:16", "Reels, TikTok, Shorts", { bgMode: "Colour", bg: "#101014" }],
];
let fi = 0;
const ratioBox = $("#ratioBox"), ratioArea = ratioBox.parentElement, ratioItems = $$("#ratioList li");
// largest box of the current ratio that fits the area
function fitFrame() {
  const [w, h] = frames[fi][0].split(":").map(Number);
  const cs = getComputedStyle(ratioArea);
  const aw = ratioArea.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
  const ah = innerWidth > 900 ? 380 : 300;
  const bw = Math.min(aw, ah * (w / h));
  ratioBox.style.width = `${Math.round(bw)}px`;
  ratioBox.style.height = `${Math.round(bw * (h / w))}px`;
}
new ResizeObserver(fitFrame).observe(ratioArea);
function showFrame() {
  const [r, feed, bg] = frames[fi];
  fitFrame();
  Object.assign(ratioProject, bg);
  $("#ratioLabel").textContent = `${r} · ${feed}`;
  ratioItems.forEach((li, i) => li.classList.toggle("on", i === fi));
  ratioStage.dirty = true;
}
showFrame();
if (!reduced) setInterval(() => { if (ratioStage.visible && !document.hidden) { fi = (fi + 1) % frames.length; showFrame(); } }, 3200);

// ---------- made for: tinted live templates ----------
$$(".person canvas").forEach((c) => new Stage(c, project(c.dataset.template), { fps: 30 }));
$$(".p-tpl").forEach((el) => (el.textContent = `Shown: ${tag(el.dataset.for)}`));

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
