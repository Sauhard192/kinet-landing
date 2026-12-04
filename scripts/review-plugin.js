// Dev-only comment store for the review mode (src/shared/review.js).
// Comments live in review/comments.json so they can be read and resolved from the repo.
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { resolve } from "node:path";

export default function reviewPlugin() {
  const file = resolve(process.cwd(), "review/comments.json");
  // Each comment carries a thread: [{ from: "you" | "claude", text, at }].
  // Older comments with a single `reply` are upgraded into a thread on read.
  const load = () => {
    const list = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : [];
    for (const c of list) {
      c.thread ??= [];
      if (c.reply && !c.thread.length) c.thread.push({ from: "claude", text: c.reply, at: c.updated || c.created });
      delete c.reply;
    }
    return list;
  };
  const save = (list) => {
    mkdirSync(resolve(process.cwd(), "review"), { recursive: true });
    writeFileSync(file, JSON.stringify(list, null, 2) + "\n");
  };
  const body = (req) => new Promise((ok, fail) => {
    let s = "";
    req.on("data", (c) => (s += c));
    req.on("end", () => { try { ok(s ? JSON.parse(s) : {}); } catch (e) { fail(e); } });
  });
  const send = (res, code, data) => {
    res.statusCode = code;
    res.setHeader("Content-Type", "application/json");
    res.end(JSON.stringify(data));
  };

  return {
    name: "kinet-review",
    apply: "serve",
    configureServer(server) {
      server.middlewares.use("/__comments", async (req, res) => {
        try {
          const list = load();
          const id = decodeURIComponent((req.url || "/").replace(/^\/|\?.*$/g, ""));
          if (req.method === "GET") return send(res, 200, list);
          if (req.method === "POST" && !id) {
            const c = await body(req);
            const item = {
              id: `c${Date.now().toString(36)}`, page: c.page, section: c.section || "", selector: c.selector,
              fx: c.fx, fy: c.fy, near: c.near || "", viewport: c.viewport, text: String(c.text || "").trim(),
              status: "open", thread: [], created: new Date().toISOString(),
            };
            list.push(item); save(list);
            return send(res, 201, item);
          }
          // POST /__comments/<id>/reply  { from: "you" | "claude", text }
          const [cid, sub] = id.split("/");
          const i = list.findIndex((c) => c.id === cid);
          if (i < 0) return send(res, 404, { error: "not found" });
          if (req.method === "POST" && sub === "reply") {
            const c = await body(req);
            const from = c.from === "claude" ? "claude" : "you";
            const text = String(c.text || "").trim();
            if (!text) return send(res, 400, { error: "empty" });
            list[i].thread.push({ from, text, at: new Date().toISOString() });
            if (from === "you" && list[i].status === "resolved") list[i].status = "open"; // replying reopens it
            list[i].updated = new Date().toISOString();
            save(list);
            return send(res, 200, list[i]);
          }
          if (req.method === "PATCH") {
            const c = await body(req);
            for (const k of ["text", "status"]) if (k in c) list[i][k] = c[k];
            if (c.reply) list[i].thread.push({ from: "claude", text: String(c.reply), at: new Date().toISOString() });
            list[i].updated = new Date().toISOString();
            save(list);
            return send(res, 200, list[i]);
          }
          if (req.method === "DELETE") { list.splice(i, 1); save(list); return send(res, 200, { ok: true }); }
          send(res, 405, { error: "method" });
        } catch (e) { send(res, 500, { error: String(e) }); }
      });
    },
  };
}
