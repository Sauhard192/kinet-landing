// Reply to a review comment as Claude (needs the dev server running).
// Usage: node scripts/reply.mjs <comment-id> "message" [--resolve]
//        node scripts/reply.mjs --list          (comments waiting on a reply)
const BASE = process.env.REVIEW_URL || "http://127.0.0.1:4321/__comments";
const [first, text, flag] = process.argv.slice(2);

if (!first || first === "--list") {
  const list = await (await fetch(BASE)).json();
  const waiting = list.filter((c) => c.status !== "resolved" && (c.thread?.at(-1)?.from ?? "you") === "you");
  for (const c of waiting) {
    console.log(`${c.id}  ${c.page}#${c.section}  near: "${c.near}"`);
    console.log(`  you: ${c.thread?.at(-1)?.text ?? c.text}`);
  }
  if (!waiting.length) console.log("No comments waiting on a reply.");
  process.exit(0);
}

const res = await fetch(`${BASE}/${encodeURIComponent(first)}/reply`, {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ from: "claude", text }),
});
if (!res.ok) { console.error(await res.text()); process.exit(1); }
if (flag === "--resolve") {
  await fetch(`${BASE}/${encodeURIComponent(first)}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ status: "resolved" }) });
}
console.log("sent");
