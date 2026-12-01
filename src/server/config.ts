import { randomBytes } from "node:crypto";
import { mkdirSync } from "node:fs";
import { availableParallelism } from "node:os";
import path from "node:path";

const root = process.cwd();
const isProd = process.env.NODE_ENV === "production";

function secret(): string {
  const s = process.env.ACCESS_TOKEN?.trim();
  if (s) {
    if (s.length < 24) throw new Error("ACCESS_TOKEN mora imeti vsaj 24 znakov.");
    return s;
  }
  if (isProd) throw new Error("Manjka ACCESS_TOKEN.");
  return "dev-" + randomBytes(12).toString("hex");
}

const port = Number(process.env.PORT ?? 3000);

export const config = {
  port,
  isProd,
  token: secret(),
  dataDir: path.resolve(process.env.DATA_DIR ?? path.join(root, "data")),
  publicUrl: (process.env.PUBLIC_URL ?? `http://localhost:${port}`).replace(/\/$/, ""),
  /** Naslov, prek katerega Chrome med renderjem bere zvok in zastavice. */
  internalUrl: `http://127.0.0.1:${port}`,
  channel: process.env.CHANNEL_NAME ?? "@infobot",
  bundleDir: path.resolve(process.env.BUNDLE_DIR ?? path.join(root, "build", "bundle")),
  // Remotion zavrne več niti, kot jih vidi sistem (omejitev cpus v Dockerju).
  renderConcurrency: Math.max(1, Math.min(Number(process.env.RENDER_CONCURRENCY ?? 1) || 1, availableParallelism())),
  defaultVoice: process.env.VOICE ?? "am_michael",
};

export const paths = {
  videos: path.join(config.dataDir, "videos"),
  models: path.join(config.dataDir, "models"),
  cache: path.join(config.dataDir, "cache"),
  db: path.join(config.dataDir, "infobot.db"),
};

for (const p of [config.dataDir, paths.videos, paths.models, paths.cache]) mkdirSync(p, { recursive: true });
