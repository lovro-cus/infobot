import type { VideoSpec } from "../shared/spec";
import { config } from "./config";
import type { VideoRow } from "./db";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

const STATUS: Record<VideoRow["status"], string> = {
  queued: "V vrsti",
  rendering: "Izdelujem",
  done: "Pripravljen",
  failed: "Napaka",
};

export function galleryPage(rows: VideoRow[], base: string) {
  const busy = rows.some((r) => r.status === "queued" || r.status === "rendering");
  const mcpUrl = `${config.publicUrl}/mcp/${config.token}`;
  const cards = rows
    .map((r) => {
      const spec = JSON.parse(r.spec) as VideoSpec;
      const tags = spec.hashtags.map((h) => (h.startsWith("#") ? h : "#" + h)).join(" ");
      const caption = `${spec.caption}\n\n${tags}`;
      const file = `/v/${r.id}/video.mp4`;
      const pct = r.progress != null ? ` ${Math.round(r.progress * 100)} %` : "";
      const media =
        r.status === "done"
          ? `<video src="${file}" poster="/v/${r.id}/cover.jpg" controls preload="none" playsinline></video>`
          : `<div class="ph">${STATUS[r.status]}${r.status === "rendering" ? pct : ""}</div>`;
      const pub = (["youtube", "instagram"] as const)
        .map((p) => {
          const url = p === "youtube" ? r.youtube_url : r.instagram_url;
          const name = p === "youtube" ? "YouTube" : "Instagram";
          return url
            ? `<a class="pill ok" href="${esc(url)}" target="_blank" rel="noopener">${name} ✓</a>`
            : `<form method="post" action="${base}/publish" class="pubf"><input type="hidden" name="id" value="${r.id}"><input type="hidden" name="platform" value="${p}"><input name="url" type="url" placeholder="Povezava ${name}" required><button>Objavljeno</button></form>`;
        })
        .join("");
      return `<article class="card">
  ${media}
  <div class="body">
    <div class="meta"><span class="st st-${r.status}">${STATUS[r.status]}</span> ${new Date(r.created_at).toLocaleString("sl-SI", { timeZone: "Europe/Ljubljana" })}${r.duration_sec ? ` · ${Math.round(r.duration_sec)} s` : ""}</div>
    <h2>${esc(r.title)}</h2>
    ${r.error ? `<pre class="err">${esc(r.error.slice(0, 600))}</pre>` : ""}
    <div class="actions">
      ${r.status === "done" ? `<a class="btn primary" href="${file}" download="${r.id}.mp4">Prenesi MP4</a>` : ""}
      <button class="btn" data-copy="${esc(r.title)}">Kopiraj naslov</button>
      <button class="btn" data-copy="${esc(caption)}">Kopiraj opis</button>
    </div>
    <details><summary>Opis in viri</summary><p class="cap">${esc(caption).replace(/\n/g, "<br>")}</p>
    <ul>${spec.sources.map((s) => `<li><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.name)}</a></li>`).join("")}</ul></details>
    <div class="pub">${pub}</div>
  </div>
</article>`;
    })
    .join("\n");

  return `<!doctype html><html lang="sl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="robots" content="noindex"><title>Infobot</title>
${busy ? '<meta http-equiv="refresh" content="20">' : ""}
<style>
:root{color-scheme:dark;--bg:#0a0f1e;--card:#121a33;--line:#24304f;--text:#e8edf7;--muted:#8d9bb5;--acc:#22c55e}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--text);font:15px/1.5 system-ui,-apple-system,Segoe UI,sans-serif}
header{padding:24px 28px 8px;max-width:1300px;margin:auto}h1{margin:0;font-size:24px}header p{color:var(--muted);margin:4px 0 0}
.mcp{margin-top:14px;padding:12px 14px;border:1px solid var(--line);border-radius:10px;background:var(--card);font-size:14px}
.mcp code{word-break:break-all;color:var(--acc)}
main{max-width:1300px;margin:auto;padding:16px 28px 60px;display:grid;grid-template-columns:repeat(auto-fill,minmax(300px,1fr));gap:20px}
.card{background:var(--card);border:1px solid var(--line);border-radius:14px;overflow:hidden;display:flex;flex-direction:column}
video,.ph{width:100%;aspect-ratio:9/16;background:#05070f;display:block}
.ph{display:flex;align-items:center;justify-content:center;color:var(--muted);font-size:18px}
.body{padding:14px 16px 16px;display:flex;flex-direction:column;gap:10px}
h2{font-size:17px;margin:0;line-height:1.3}.meta{font-size:13px;color:var(--muted)}
.st{font-weight:600}.st-done{color:var(--acc)}.st-failed{color:#f87171}.st-rendering,.st-queued{color:#fbbf24}
.actions{display:flex;flex-wrap:wrap;gap:8px}
.btn{font:inherit;font-size:14px;padding:8px 12px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer;text-decoration:none}
.btn:hover{border-color:var(--muted)}.btn.primary{background:var(--acc);border-color:var(--acc);color:#05200f;font-weight:600}
details{font-size:14px;color:var(--muted)}summary{cursor:pointer}.cap{color:var(--text)}a{color:#7dd3fc}
.err{white-space:pre-wrap;font-size:12px;color:#fca5a5;background:#2a1220;padding:8px;border-radius:8px;max-height:160px;overflow:auto}
.pub{display:flex;flex-direction:column;gap:6px}.pubf{display:flex;gap:6px}
.pubf input{flex:1;min-width:0;font:inherit;font-size:13px;padding:6px 8px;border-radius:8px;border:1px solid var(--line);background:#0b1124;color:var(--text)}
.pubf button{font:inherit;font-size:13px;padding:6px 10px;border-radius:8px;border:1px solid var(--line);background:transparent;color:var(--text);cursor:pointer}
.pill{font-size:13px;text-decoration:none}.ok{color:var(--acc)}
.empty{color:var(--muted);grid-column:1/-1}
</style></head><body>
<header><h1>Infobot</h1><p>Kratki infografični videi · ${esc(config.channel)}</p>
<div class="mcp">MCP strežnik za Claude / ChatGPT (ne deli te povezave): <code>${esc(mcpUrl)}</code></div></header>
<main>${cards || '<p class="empty">Še ni videov. V Claude ali ChatGPT napiši: »Naredi 2 nova videa z infobot.«</p>'}</main>
<script>
document.querySelectorAll("[data-copy]").forEach(b=>b.addEventListener("click",async()=>{
  await navigator.clipboard.writeText(b.dataset.copy);const t=b.textContent;b.textContent="Kopirano ✓";setTimeout(()=>b.textContent=t,1500)}));
</script></body></html>`;
}
