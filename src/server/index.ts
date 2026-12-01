import { timingSafeEqual } from "node:crypto";
import { existsSync } from "node:fs";
import path from "node:path";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express, { type NextFunction, type Request, type Response } from "express";
import { config } from "./config";
import { videos } from "./db";
import { galleryPage } from "./gallery";
import { createMcpServer, galleryUrl } from "./mcp";
import { startWorker, videoDir } from "./render";

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", "loopback, uniquelocal");

const tokenOk = (t: unknown) => {
  if (typeof t !== "string") return false;
  const a = Buffer.from(t);
  const b = Buffer.from(config.token);
  return a.length === b.length && timingSafeEqual(a, b);
};

const requireToken = (req: Request, res: Response, next: NextFunction) => {
  if (!tokenOk(req.params.token)) {
    res.status(404).send("Not found");
    return;
  }
  next();
};

app.get("/", (_req, res) => {
  res.type("text").send("infobot");
});
app.get("/health", (_req, res) => {
  res.json({ ok: true });
});

// --- MCP (Streamable HTTP, brez sej) ---------------------------------------
app.post("/mcp/:token", requireToken, express.json({ limit: "2mb" }), async (req, res) => {
  const server = createMcpServer();
  const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined, enableJsonResponse: true });
  res.on("close", () => {
    void transport.close();
    void server.close();
  });
  try {
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  } catch (e) {
    console.error("[mcp]", e);
    if (!res.headersSent) res.status(500).json({ jsonrpc: "2.0", error: { code: -32603, message: "Internal error" }, id: null });
  }
});
app.all("/mcp/:token", requireToken, (_req, res) => {
  res.status(405).set("Allow", "POST").json({ jsonrpc: "2.0", error: { code: -32000, message: "Method not allowed" }, id: null });
});

// --- Galerija ---------------------------------------------------------------
app.get("/g/:token", requireToken, (req, res) => {
  res.set("Cache-Control", "no-store").type("html").send(galleryPage(videos.list(100), `/g/${req.params.token}`));
});
app.post("/g/:token/publish", requireToken, express.urlencoded({ extended: false }), (req, res) => {
  const { id, platform, url } = req.body as Record<string, string>;
  if (videos.get(id) && /^https?:\/\//.test(url ?? "") && (platform === "youtube" || platform === "instagram")) {
    videos.update(id, platform === "youtube" ? { youtube_url: url } : { instagram_url: url });
  }
  res.redirect(303, `/g/${req.params.token}`);
});

// --- Datoteke ---------------------------------------------------------------
// Id videa je naključen (72 bitov), zato so te povezave lahko javne (npr. za Instagram API).
app.get("/v/:id/:file", (req, res) => {
  const { id, file } = req.params as { id: string; file: string };
  if (!/^[A-Za-z0-9_-]{12}$/.test(id) || !["video.mp4", "cover.jpg"].includes(file)) {
    res.status(404).end();
    return;
  }
  const p = path.join(videoDir(id), file);
  if (!existsSync(p)) {
    res.status(404).end();
    return;
  }
  res.sendFile(p, { maxAge: "7d" });
});

// Samo za Chrome med renderjem (isti zabojnik).
const localOnly = (req: Request, res: Response, next: NextFunction) => {
  const ip = req.socket.remoteAddress ?? "";
  if (ip === "127.0.0.1" || ip === "::1" || ip === "::ffff:127.0.0.1") return next();
  res.status(404).end();
};
app.get("/internal/:id/:file", localOnly, (req, res) => {
  const { id, file } = req.params as { id: string; file: string };
  if (!/^[A-Za-z0-9_-]{12}$/.test(id) || !/^voice-\d+\.wav$/.test(file)) {
    res.status(404).end();
    return;
  }
  res.sendFile(path.join(videoDir(id), file));
});

const flagsDir = path.resolve("node_modules/flag-icons/flags/4x3");
app.get("/flags/:file", (req, res) => {
  if (!/^[a-z]{2}\.svg$/.test(req.params.file)) {
    res.status(404).end();
    return;
  }
  res.sendFile(path.join(flagsDir, req.params.file), { maxAge: "30d" }, (err) => {
    if (err && !res.headersSent) res.status(404).end();
  });
});

app.listen(config.port, () => {
  console.log(`infobot posluša na :${config.port}`);
  console.log(`Galerija: ${galleryUrl()}`);
  console.log(`MCP:      ${config.publicUrl}/mcp/${config.token}`);
  startWorker().catch((e) => console.error("[worker]", e));
});
