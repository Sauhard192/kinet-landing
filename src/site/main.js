// Kinet landing page. Shared engine, canvas loop and video loader live in src/shared/engine.js.
import "./styles.css";
import { ctaShader } from "./cta-shader.js";
import {
  templates, groups, templateDefaults, prepareRenderer, getTemplateControls, usesThree,
  EDITOR_URL, ph, reduced, $, $$, clamp, range, groupLabel, byName, is3D, tag, linkOut,
  project, Stage, tickers, asset, prepareMedia,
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

// ---------- made for: tinted live templates ----------
$$(".person canvas").forEach((c) => new Stage(c, project(c.dataset.template), { fps: 30 }));

// ---------- examples: a carousel that slides as the page scrolls; it can be dragged too ----------
const PHOTOS = (key, n = 6) => Array.from({ length: n }, (_, i) => asset(`assets/images/examples/${key}-${i + 1}.webp`));
$$(".c-frame canvas").forEach((canvas) => {
  const photos = PHOTOS(canvas.dataset.example, Number(canvas.dataset.count) || 6);
  const proj = project(canvas.dataset.template, { bgMode: "Colour", bg: canvas.dataset.bg });
  if (canvas.dataset.cards) proj.count = Number(canvas.dataset.cards); // fewer cards than the template default
  // fill every card slot the template has, cycling through the photos
  proj.media = Array.from({ length: proj.count }, (_, i) => ({ src: photos[i % photos.length] }));
  if (canvas.dataset.cardRatio) proj.cardRatio = canvas.dataset.cardRatio; // e.g. 16:9 for slide-shaped work
  if (canvas.dataset.bg2) { Object.assign(proj, { bgMode: "Gradient", bg2: canvas.dataset.bg2 }); proj.settings.gradientAngle = 90; } // straight down, bg to bg2
  if (canvas.dataset.fade) proj.settings.fade = Number(canvas.dataset.fade); // back fade, 0 to 100
  if (canvas.dataset.cardSize) proj.settings.cardSize = Number(canvas.dataset.cardSize); // bigger cards than the default
  const stage = new Stage(canvas, proj, { fps: 30 });
  prepareMedia(proj).then(() => (stage.dirty = true));
});
{
  // The section is as tall as the row is wide. While it scrolls past, its inner
  // panel stays pinned and the row slides left, so the page only moves on once
  // the last card is in view.
  const section = $("#examples"), pin = $(".c-pin", section), track = $("#cTrack");
  let travel = 0, x = null;
  const layout = () => {
    const pad = $("h2", section).getBoundingClientRect().left;
    track.style.paddingLeft = track.style.paddingRight = `${pad}px`;
    travel = Math.max(0, track.scrollWidth - innerWidth);
    section.style.height = `${pin.offsetHeight + travel}px`;
  };
  if (reduced) section.classList.add("static");
  else {
    layout();
    new ResizeObserver(layout).observe(pin);
    addEventListener("resize", layout);
    tickers.push(() => {
      const r = section.getBoundingClientRect();
      if (r.bottom < -100 || r.top > innerHeight + 100) return;
      const top = parseFloat(getComputedStyle(pin).top) || 0;
      const p = clamp((top - r.top) / Math.max(1, travel));
      const target = -p * travel;
      x = x === null ? target : x + (target - x) * 0.18;
      track.style.transform = `translate3d(${x.toFixed(1)}px,0,0)`;
    });
  }
}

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

// ---------- step cards: revealed one by one as the section scrolls into view ----------
const stepCards = $$(".step");
if (!reduced && "IntersectionObserver" in window) {
  document.documentElement.classList.add("pop-ready");
  stepCards.forEach((el, i) => el.style.setProperty("--i", i));
  // the whole row is watched, so the cards always come in left to right, one after another
  const io = new IntersectionObserver(([e]) => {
    if (e.isIntersecting) { stepCards.forEach((el) => el.classList.add("in")); io.disconnect(); }
  }, { threshold: 0.3 });
  io.observe($(".steps"));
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
