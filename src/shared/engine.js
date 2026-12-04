// Shared by both landing page versions (a/ and b/). Every animated canvas is drawn
// by Kinet's own render engine, vendored in src/engine by scripts/sync-engine.sh.
import "./fonts.css";
import { templates, groups, templateDefaults, ratios } from "../engine/model.js";
import { draw, prepareRenderer } from "../engine/renderEngine.js";
import { prepareMedia } from "../engine/renderer.js";
import { getTemplateControls } from "../engine/controls.js";
import { usesThree } from "../engine/layout3d.js";

export { templates, groups, templateDefaults, prepareRenderer, getTemplateControls, usesThree };

export const EDITOR_URL = "https://sauhard192.github.io/kinet/";
export const BASE = import.meta.env.BASE_URL;
export const asset = (path) => BASE + path.replace(/^\//, "");
export const ph = (n) => asset(`assets/images/placeholders/placeholder-${String(n).padStart(2, "0")}.webp`);
export const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
export const $ = (s, el = document) => el.querySelector(s);
export const $$ = (s, el = document) => [...el.querySelectorAll(s)];
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const range = (v, a, b) => clamp((v - a) / (b - a));
export const groupLabel = (g) => (g.charAt(0) + g.slice(1).toLowerCase()).replace("3d", "3D");
export const byName = Object.fromEntries(templates.map((t, i) => [t.name, { ...t, n: String(i + 1).padStart(2, "0") }]));
export const is3D = (name) => usesThree({ template: name });
export const tag = (name) => `${byName[name].n} · ${name}${is3D(name) ? " · 3D" : ""}`;
export const linkOut = (a) => { a.href = EDITOR_URL; a.target = "_blank"; a.rel = "noopener"; };

// A project in the same shape the editor uses. With no media, the engine falls
// back to Kinet's placeholder images.
export function project(name, extra = {}) {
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
export class Stage {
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
export const tickers = [];
(function loop(now) {
  if (!document.hidden) {
    for (const f of tickers) f(now);
    for (const s of stages) s.frame(now);
  }
  requestAnimationFrame(loop);
})(performance.now());
prepareMedia(project("Ring Orbit")).then(() => stages.forEach((s) => (s.dirty = true)));

// ---------- page bits both versions have ----------
let seq = 0;
$$(".art").forEach((el) => (el.style.backgroundImage = `url(${ph(el.dataset.ph ? +el.dataset.ph : (seq++ % 9) + 1)})`));
$$("[data-editor]").forEach(linkOut);
$$("[data-year]").forEach((el) => (el.textContent = new Date().getFullYear()));

// the editor screen recording: loads and plays only while on screen
const demo = $("#demo");
if (demo) {
  new IntersectionObserver(([e]) => {
    if (e.isIntersecting && !demo.src) { demo.src = asset(demo.dataset.src); demo.preload = "auto"; }
    if (reduced) { demo.controls = true; return; }
    if (e.isIntersecting) demo.play().catch(() => (demo.controls = true));
    else demo.pause();
  }, { rootMargin: "200px" }).observe(demo);
}

// ---------- A/B switch: jump to the other version, at the same section when it has one ----------
export function versionSwitch(current) {
  const other = current === "a" ? "b" : "a";
  const el = document.createElement("nav");
  el.className = "ab-switch";
  el.setAttribute("aria-label", "Design version");
  el.innerHTML = `<a href="${BASE}" title="Compare versions">Versions</a>` +
    ["a", "b"].map((v) => `<a href="${BASE}${v}/" data-v="${v}"${v === current ? ' aria-current="page"' : ""}>${v.toUpperCase()}</a>`).join("");
  document.body.appendChild(el);
  el.querySelector(`[data-v="${other}"]`).addEventListener("click", (e) => {
    // the section currently at the top of the screen
    const ids = $$("main section[id]").filter((s) => s.getBoundingClientRect().top < innerHeight * 0.4);
    const id = ids.length ? ids[ids.length - 1].id : "";
    if (id) e.currentTarget.href = `${BASE}${other}/#${id}`;
  });
}
