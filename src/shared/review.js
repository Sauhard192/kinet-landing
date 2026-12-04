// Review mode (local dev only): click anywhere to leave a comment pinned to that spot.
// Comments are stored in review/comments.json by scripts/review-plugin.js.
import "./review.css";

const page = location.pathname.replace(/\/+$/, "/") || "/";
const API = "/__comments";
let comments = [], on = false, draft = null, openId = null;

// ---------- where a comment points: a CSS path plus the click's position inside that element ----------
function cssPath(el) {
  const parts = [];
  while (el && el.nodeType === 1 && el !== document.body) {
    if (el.id && !/^__/.test(el.id)) { parts.unshift(`#${CSS.escape(el.id)}`); break; }
    const sibs = [...el.parentElement.children].filter((s) => s.tagName === el.tagName);
    parts.unshift(el.tagName.toLowerCase() + (sibs.length > 1 ? `:nth-of-type(${sibs.indexOf(el) + 1})` : ""));
    el = el.parentElement;
  }
  return parts.join(" > ");
}
const sectionOf = (el) => el.closest("section[id], header, footer")?.id || el.closest("section, header, footer")?.tagName.toLowerCase() || "";
const nearText = (el) => (el.closest("h1,h2,h3,p,button,a,li,figure,article,section")?.innerText || "").replace(/\s+/g, " ").trim().slice(0, 80);
function anchorPoint(c) {
  const el = document.querySelector(c.selector);
  if (!el) return null;
  const r = el.getBoundingClientRect();
  if (!r.width && !r.height) return null;
  return { x: r.left + r.width * c.fx, y: r.top + r.height * c.fy };
}

// ---------- UI ----------
const root = document.createElement("div");
root.id = "__review";
root.innerHTML = `
  <div class="rv-pins"></div>
  <div class="rv-hl"></div>
  <div class="rv-pop" hidden></div>
  <aside class="rv-panel" hidden><header><b>Comments</b><span class="rv-count"></span><button class="rv-x" data-act="panel" aria-label="Close list">✕</button></header><ol></ol></aside>
  <div class="rv-bar">
    <button class="rv-toggle" data-act="toggle" title="Comment mode (C)"><span class="rv-dot"></span>Comment</button>
    <button class="rv-list" data-act="panel" title="All comments on this page">List <span class="rv-n">0</span></button>
  </div>`;
document.body.appendChild(root);
const pinsEl = root.querySelector(".rv-pins"), pop = root.querySelector(".rv-pop"), hl = root.querySelector(".rv-hl"), panel = root.querySelector(".rv-panel");

const esc = (s) => String(s).replace(/[&<>"]/g, (ch) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[ch]);
const mine = () => comments.filter((c) => c.page === page);

function render() {
  const list = mine();
  root.querySelector(".rv-n").textContent = list.filter((c) => c.status !== "resolved").length;
  // a pin gets a dot when Claude has answered and it's your turn
  pinsEl.innerHTML = list.map((c, i) =>
    `<button class="rv-pin ${c.status}${c.id === openId ? " open" : ""}${c.status !== "resolved" && thread(c).at(-1).from === "claude" ? " answered" : ""}" data-id="${c.id}" title="${esc(c.text)}">${c.status === "resolved" ? "✓" : i + 1}</button>`).join("");
  root.querySelector(".rv-count").textContent = `${list.length} on this page`;
  root.querySelector(".rv-panel ol").innerHTML = list.map((c, i) => `
    <li class="${c.status}" data-id="${c.id}">
      <span class="rv-num">${c.status === "resolved" ? "✓" : i + 1}</span>
      <div><p>${esc(c.text)}</p>${(c.thread || []).length ? `<p class="rv-reply">${esc(thread(c).at(-1).from === "claude" ? "Claude: " : "You: ")}${esc(thread(c).at(-1).text)}</p>` : ""}<small>${esc(c.section || "page")} · ${c.status} · ${thread(c).length} message${thread(c).length > 1 ? "s" : ""}</small></div>
    </li>`).join("") || `<li class="rv-empty">No comments yet. Turn on Comment and click anything.</li>`;
  place();
}
function place() {
  for (const pin of pinsEl.children) {
    const c = comments.find((x) => x.id === pin.dataset.id), pt = c && anchorPoint(c);
    pin.style.display = pt ? "" : "none";
    if (pt) pin.style.transform = `translate(${pt.x}px, ${pt.y}px)`;
  }
  if (!pop.hidden) {
    const pt = draft ? { x: draft.x, y: draft.y } : anchorPoint(comments.find((c) => c.id === openId) || {});
    if (pt) {
      const w = 300, x = Math.min(Math.max(12, pt.x + 18), innerWidth - w - 12), y = Math.min(Math.max(12, pt.y - 10), innerHeight - pop.offsetHeight - 12);
      pop.style.transform = `translate(${x}px, ${y}px)`;
    }
  }
}

function openDraft(x, y, el) {
  const r = el.getBoundingClientRect();
  draft = { x, y, el, fx: (x - r.left) / Math.max(1, r.width), fy: (y - r.top) / Math.max(1, r.height) };
  openId = null;
  pop.innerHTML = `<textarea placeholder="What should change here?" rows="3"></textarea>
    <div class="rv-row"><span class="rv-hint">⌘↵ to save</span><button data-act="cancel">Cancel</button><button class="rv-primary" data-act="save">Comment</button></div>`;
  pop.hidden = false; place();
  pop.querySelector("textarea").focus();
}
const thread = (c) => [{ from: "you", text: c.text }, ...(c.thread || [])];
const sig = (c) => `${c.status}|${(c.thread || []).length}`;
const waitingOnClaude = (c) => c.status !== "resolved" && thread(c).at(-1).from === "you";
function openComment(id, keepDraft) {
  const c = comments.find((x) => x.id === id); if (!c) return;
  const typed = keepDraft ? pop.querySelector("textarea")?.value || "" : "";
  draft = null; openId = id;
  pop.innerHTML = `<div class="rv-thread">${thread(c).map((m) =>
      `<div class="rv-msg ${m.from}"><b>${m.from === "claude" ? "Claude" : "You"}</b><p>${esc(m.text)}</p></div>`).join("")}
      ${waitingOnClaude(c) ? `<div class="rv-typing">Claude will reply here</div>` : ""}</div>
    <textarea placeholder="Reply…" rows="2"></textarea>
    <div class="rv-row"><span class="rv-hint">${c.status}</span><button data-act="delete">Delete</button>
    <button data-act="${c.status === "resolved" ? "reopen" : "resolve"}">${c.status === "resolved" ? "Reopen" : "Resolve"}</button>
    <button class="rv-primary" data-act="reply">Reply</button></div>`;
  const ta = pop.querySelector("textarea"); ta.value = typed;
  pop.dataset.sig = sig(c);
  pop.hidden = false; render();
  const t = pop.querySelector(".rv-thread"); t.scrollTop = t.scrollHeight;
  if (keepDraft && typed) ta.focus();
}
async function reply() {
  const ta = pop.querySelector("textarea"), text = ta?.value.trim(); if (!text || !openId) return;
  ta.value = "";
  await fetch(`${API}/${openId}/reply`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: "you", text }) });
  await load();
}
function closePop() { pop.hidden = true; draft = null; openId = null; render(); }

async function load() {
  try { comments = await (await fetch(API)).json(); } catch { return; }
  const c = !pop.hidden && openId && !draft && comments.find((x) => x.id === openId);
  // only redraw the open comment when its thread changed, so typing isn't interrupted
  if (c && pop.dataset.sig !== sig(c)) openComment(openId, true); else render();
}
async function save() {
  const text = pop.querySelector("textarea").value.trim(); if (!text) return;
  const { el, fx, fy } = draft;
  const c = await (await fetch(API, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({
    page, section: sectionOf(el), selector: cssPath(el), fx, fy, near: nearText(el), viewport: `${innerWidth}x${innerHeight}`, text,
  }) })).json();
  comments.push(c); closePop();
}
async function patch(id, data) {
  await fetch(`${API}/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) });
  await load();
}

function setOn(v) {
  on = v;
  document.documentElement.classList.toggle("reviewing", on);
  root.querySelector(".rv-toggle").classList.toggle("on", on);
  if (!on) { hl.style.display = "none"; if (draft) closePop(); }
}

// ---------- events ----------
root.addEventListener("click", (e) => {
  const b = e.target.closest("[data-act], .rv-pin, .rv-panel li[data-id]");
  if (!b) return;
  e.stopPropagation();
  const act = b.dataset.act;
  if (act === "toggle") setOn(!on);
  else if (act === "panel") { panel.hidden = !panel.hidden; }
  else if (act === "cancel") closePop();
  else if (act === "save") save();
  else if (act === "reply") reply();
  else if (act === "resolve") patch(openId, { status: "resolved" });
  else if (act === "reopen") patch(openId, { status: "open" });
  else if (act === "delete") { const id = openId; closePop(); fetch(`${API}/${id}`, { method: "DELETE" }).then(load); }
  else if (b.classList.contains("rv-pin")) openComment(b.dataset.id);
  else if (b.dataset.id) {
    const c = comments.find((x) => x.id === b.dataset.id), el = c && document.querySelector(c.selector);
    if (el) { el.scrollIntoView({ block: "center" }); setTimeout(() => openComment(c.id), 350); }
  }
});
// in comment mode, clicks on the page create comments instead of following links
document.addEventListener("click", (e) => {
  if (!on || root.contains(e.target)) return;
  e.preventDefault(); e.stopPropagation();
  openDraft(e.clientX, e.clientY, e.target);
}, true);
document.addEventListener("mousemove", (e) => {
  if (!on || root.contains(e.target)) { hl.style.display = "none"; return; }
  const r = e.target.getBoundingClientRect();
  Object.assign(hl.style, { display: "block", transform: `translate(${r.left}px, ${r.top}px)`, width: `${r.width}px`, height: `${r.height}px` });
}, true);
addEventListener("keydown", (e) => {
  const typing = e.target.closest?.("textarea, input");
  if (typing && e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); draft ? save() : reply(); return; }
  if (e.key === "Escape") { if (!pop.hidden) closePop(); else if (on) setOn(false); return; }
  if (!typing && (e.key === "c" || e.key === "C") && !e.metaKey && !e.ctrlKey && !e.altKey) setOn(!on);
});
addEventListener("scroll", place, { passive: true });
addEventListener("resize", place);
setInterval(() => { place(); }, 250);       // layouts shift as canvases and videos load
setInterval(() => { if (!document.hidden) load(); }, 3000);  // picks up changes made from the file
load();
