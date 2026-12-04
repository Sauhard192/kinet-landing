// Kinet landing page. Shared engine, canvas loop and video loader live in src/shared/engine.js.
import "./styles.css";
import { ctaShader } from "./cta-shader.js";
import {
  templates, groups, templateDefaults, prepareRenderer, getTemplateControls, usesThree,
  EDITOR_URL, ph, reduced, $, $$, clamp, range, groupLabel, byName, is3D, tag, linkOut,
  project, Stage, tickers, asset,
} from "../shared/engine.js";

// ---------- hero: the highlighted word cycles ----------
const wordEl = $("#word"), wordText = $("span", wordEl);
const words = ["in motion", "in 3D", "on a loop"];
let wi = 0;
// The pill animates its width between words. The new word only fades in once the
// pill has finished growing, so the text is never wider than the shape around it.
// Widths are read with offsetWidth (layout size), which ignores the fade's scale transform.
if (!reduced) setInterval(() => {
  if (document.hidden) return;
  const from = wordEl.offsetWidth;
  wordEl.style.width = `${from}px`;
  wordEl.classList.add("out");
  setTimeout(() => {
    wi = (wi + 1) % words.length;
    wordText.textContent = words[wi];
    wordEl.style.width = "auto";                 // measure the pill at its natural width
    const to = wordEl.offsetWidth;
    wordEl.style.width = `${from}px`;
    void wordEl.offsetWidth;                     // commit the start width so the change animates
    wordEl.style.width = `${to}px`;
    setTimeout(() => wordEl.classList.remove("out"), 420);
  }, 300);
}, 3000);

// ---------- features: templates card plays through a few templates on its own ----------
const showcase = ["Ring Orbit", "Sphere Wall", "Cover Flow", "Orbit Bloom", "Iso Cascade", "Cards Spiral", "Deck Peel", "Card Toss"];
let si = 0;
const tplStage = new Stage($("#tplCanvas"), project(showcase[0]));
const showTpl = () => {
  tplStage.set(project(showcase[si]));
  $("#tplCanvas").setAttribute("aria-label", `${showcase[si]} template, playing live`);
};
showTpl();
if (!reduced) setInterval(() => { if (tplStage.visible && !document.hidden) { si = (si + 1) % showcase.length; showTpl(); } }, 4500);

// ---------- recordings of the real editor: load when near the screen, play only while visible ----------
const clips = $$("video.clip");
const clipSeen = new IntersectionObserver((entries) => entries.forEach((e) => {
  const v = e.target;
  if (e.isIntersecting && !v.src) { v.src = asset(v.dataset.src); v.preload = "auto"; }
  v.dataset.visible = e.isIntersecting ? "1" : "";
  syncClip(v);
}), { rootMargin: "200px" });
function syncClip(v) {
  const want = v.dataset.visible === "1";
  if (reduced) { v.controls = want; return; }
  if (want && v.paused) v.play().catch(() => (v.controls = true));
  if (!want && !v.paused) v.pause();
}
clips.forEach((v) => clipSeen.observe(v));

// ---------- frames & backgrounds: one project, playing through each frame ratio ----------
// The frame never animates its size (that would resize the canvas every frame and
// flicker). It fades out, changes shape while hidden, draws once, then fades back in.
const ratioProject = project("Cover Flow");
const ratioStage = new Stage($("#ratioCanvas"), ratioProject);
const frames = [
  ["16:9", "YouTube, LinkedIn", { bgMode: "Colour", bg: "#101014" }],
  ["4:3", "Dribbble shot", { bgMode: "Colour", bg: "#101014" }],
  ["1:1", "Instagram feed", { bgMode: "Colour", bg: "#101014" }],
  ["4:5", "Instagram portrait", { bgMode: "Colour", bg: "#101014" }],
  ["9:16", "Reels, TikTok, Shorts", { bgMode: "Colour", bg: "#101014" }],
];
const FRAME_MS = 3400;
let fi = 0;
const ratioBox = $("#ratioBox"), playerStage = $("#playerStage"), fopts = $$("#frameOpts .fopt");
$("#frameOpts").style.setProperty("--dur", `${FRAME_MS}ms`);
// largest box of the current ratio that fits the stage, with breathing room
function fitFrame() {
  const [w, h] = frames[fi][0].split(":").map(Number);
  const pad = innerWidth > 900 ? 36 : 22;
  const aw = playerStage.clientWidth - pad * 2, ah = playerStage.clientHeight - pad * 2;
  const bw = Math.min(aw, ah * (w / h));
  ratioBox.style.width = `${Math.round(bw)}px`;
  ratioBox.style.height = `${Math.round(bw * (h / w))}px`;
}
function markFrame() {
  fopts.forEach((o, i) => {
    o.classList.toggle("on", i === fi);
    const bar = $("b", o); bar.style.animation = "none"; void bar.offsetWidth; bar.style.animation = "";
  });
  $("#feedLabel").textContent = frames[fi][1];
  Object.assign(ratioProject, frames[fi][2]);
}
new ResizeObserver(fitFrame).observe(playerStage);
fitFrame(); markFrame();
function nextFrame() {
  ratioBox.classList.add("out");
  setTimeout(() => {
    fi = (fi + 1) % frames.length;
    fitFrame(); markFrame();
    ratioStage.dirty = true;
    // let the resized canvas draw once before it fades back in
    requestAnimationFrame(() => requestAnimationFrame(() => ratioBox.classList.remove("out")));
  }, 220);
}
if (!reduced) setInterval(() => { if (ratioStage.visible && !document.hidden) nextFrame(); }, FRAME_MS);

// ---------- made for: tinted live templates ----------
$$(".person canvas").forEach((c) => new Stage(c, project(c.dataset.template), { fps: 30 }));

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
  new Stage($("canvas", tile), project(tile.dataset.name), { fps: 24, mono: true });
  linkOut(tile, tile.dataset.name);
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

// ---------- hero preview ----------
// Desktop: starts tilted (top edge toward you) and straightens as you scroll, eased every frame.
// Phones: no scroll tilt; a one-time entrance animation in CSS instead (see .window in styles.css).
const heroWin = $(".hero .window");
const phone = matchMedia("(max-width: 900px)");
if (heroWin && !reduced) {
  const START = 16; // degrees
  let angle = START;
  tickers.push(() => {
    if (phone.matches) { if (heroWin.style.transform) { heroWin.style.transform = ""; heroWin.style.boxShadow = ""; } return; }
    const end = Math.max(1, heroWin.offsetTop - innerHeight * 0.18); // fully straight once it's near the top
    const target = START * (1 - clamp(scrollY / end));
    angle += (target - angle) * 0.12;
    if (Math.abs(target - angle) < 0.01) angle = target;
    heroWin.style.transform = `perspective(1600px) rotateX(${(-angle).toFixed(3)}deg)`;
    // the shadow follows the tilt: big and soft while lifted, small and tight once it settles
    const k = angle / START, L = (a, b) => (a + (b - a) * k).toFixed(1);
    heroWin.style.boxShadow = `0 ${L(1, 2)}px ${L(2, 4)}px #0000000f, 0 ${L(10, 70)}px ${L(24, 110)}px ${L(-10, -20)}px rgba(15,23,42,${L(0.22, 0.35)}), 0 ${L(18, 110)}px ${L(40, 160)}px ${L(-24, -50)}px rgba(22,104,242,${L(0.18, 0.35)})`;
  });
}

// ---------- custom cursor: a soft arrow that trails the pointer with eased lag ----------
// Mouse and trackpad only; touch screens keep their normal behaviour.
if (matchMedia("(hover: hover) and (pointer: fine)").matches) {
  const cur = document.createElement("div");
  cur.className = "cursor";
  cur.setAttribute("aria-hidden", "true");
  cur.innerHTML = `<svg viewBox="0 0 24 24" stroke-linejoin="round" stroke-linecap="round"><path d="M13.97 15.76a3 3 0 0 1 1.8-1.8l5.71-2.08a1 1 0 0 0-.1-1.8l-17-7a1 1 0 0 0-1.3 1.3l7 17a1 1 0 0 0 1.86-.04z" /></svg>`;
  document.body.appendChild(cur);
  document.documentElement.classList.add("has-cursor");
  let tx = -100, ty = -100, x = -100, y = -100, seen = false;
  addEventListener("pointermove", (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!seen) { x = tx; y = ty; seen = true; cur.classList.add("on"); }
    cur.classList.toggle("hot", !!e.target.closest?.("a, button, summary, [role=button]"));
    // in comment mode the page uses a crosshair; the arrow shows only over the comment UI
    cur.classList.toggle("away", document.documentElement.classList.contains("reviewing") && !e.target.closest?.("#__review"));
  }, { passive: true });
  document.addEventListener("pointerleave", () => cur.classList.remove("on"));
  document.addEventListener("pointerenter", () => seen && cur.classList.add("on"));
  addEventListener("pointerdown", () => cur.classList.add("down"));
  addEventListener("pointerup", () => cur.classList.remove("down"));
  tickers.push(() => {
    const k = reduced ? 1 : 0.22;               // share of the gap closed each frame
    x += (tx - x) * k; y += (ty - y) * k;
    cur.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)`;
  });
}

// ---------- step cards: a subtle springy pop as they scroll into view ----------
const stepCards = $$(".step");
if (!reduced && "IntersectionObserver" in window) {
  document.documentElement.classList.add("pop-ready");
  stepCards.forEach((el, i) => el.style.setProperty("--i", i));
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
  }), { threshold: 0.25, rootMargin: "0px 0px -8% 0px" });
  stepCards.forEach((el) => io.observe(el));
}

// ---------- closing section: animated shader background ----------
const ctaEl = document.querySelector(".cta");
if (ctaEl) ctaShader(ctaEl, { reduced });

// ---------- Founders card: a launch post that types itself, posts, and gets reactions ----------
const postEl = $(".post");
if (postEl) {
  const typed = $(".typed", postEl), counts = $$(".stat b", postEl);
  const line = "v2 is live. Here's what's new \u2193";
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const final = () => { typed.textContent = line; postEl.classList.add("attached", "posted"); counts.forEach((b) => (b.textContent = Number(b.dataset.to).toLocaleString())); };
  let seen = false;
  new IntersectionObserver(([e]) => (seen = e.isIntersecting), { threshold: 0.3 }).observe(postEl);
  async function run() {
    for (;;) {
      while (!seen || document.hidden) await wait(300);
      postEl.classList.remove("attached", "posted", "pressing");
      typed.textContent = ""; counts.forEach((b) => (b.textContent = "0"));
      await wait(500);
      for (const ch of line) { typed.textContent += ch; await wait(ch === " " ? 70 : 45 + Math.random() * 45); }
      await wait(300); postEl.classList.add("attached");
      await wait(700); postEl.classList.add("pressing");
      await wait(160); postEl.classList.remove("pressing"); postEl.classList.add("posted");
      const t0 = performance.now();
      while (performance.now() - t0 < 1400) {
        const k = 1 - Math.pow(1 - (performance.now() - t0) / 1400, 3);
        counts.forEach((b) => (b.textContent = Math.round(b.dataset.to * k).toLocaleString()));
        await wait(40);
      }
      counts.forEach((b) => (b.textContent = Number(b.dataset.to).toLocaleString()));
      await wait(3200);
    }
  }
  if (reduced) final(); else run();
}
