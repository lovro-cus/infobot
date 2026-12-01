import { existsSync, mkdirSync, rmSync } from "node:fs";
import path from "node:path";
import { bundle } from "@remotion/bundler";
import { ensureBrowser, renderMedia, renderStill, selectComposition } from "@remotion/renderer";
import { FPS, videoSpecSchema, type RenderProps } from "../shared/spec";
import { config, paths } from "./config";
import { videos } from "./db";
import { speak } from "./tts";

const VOICE_DELAY = 6; // enako kot v src/video/Video.tsx
const TAIL = 14;

let serveUrl: Promise<string> | null = null;
function getServeUrl() {
  return (serveUrl ??= (async () => {
    if (existsSync(path.join(config.bundleDir, "index.html"))) return config.bundleDir;
    console.log("[render] gradim Remotion bundle …");
    return bundle({ entryPoint: path.resolve("src/video/index.ts") });
  })());
}

const flagsDir = path.resolve("node_modules/flag-icons/flags/4x3");
const flagOk = (f?: string) => !!f && existsSync(path.join(flagsDir, `${f.toLowerCase()}.svg`));
/** Neznane kode zastavic odstranimo, preden gre video v render. */
function dropUnknownFlags(spec: { scenes: { visual: Record<string, unknown> }[] }) {
  const fix = (o: Record<string, unknown> | undefined) => {
    if (o && typeof o.flag === "string" && !flagOk(o.flag)) delete o.flag;
  };
  for (const { visual: v } of spec.scenes) {
    fix(v);
    if (Array.isArray(v.items)) v.items.forEach(fix);
    fix(v.left as Record<string, unknown> | undefined);
    fix(v.right as Record<string, unknown> | undefined);
  }
}

export const videoDir = (id: string) => path.join(paths.videos, id);

async function renderOne(id: string) {
  const row = videos.get(id);
  if (!row) return;
  const spec = videoSpecSchema.parse(JSON.parse(row.spec));
  dropUnknownFlags(spec);
  const dir = videoDir(id);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  videos.update(id, { status: "rendering", progress: 0, error: null });

  // 1) Glas za vsak prizor
  const sceneFrames: number[] = [];
  const audio: string[] = [];
  for (let i = 0; i < spec.scenes.length; i++) {
    const file = `voice-${i}.wav`;
    const sec = await speak(spec.scenes[i].narration, path.join(dir, file), spec.voice);
    const minSec = spec.scenes[i].visual.type === "line_chart" || spec.scenes[i].visual.type === "bar_ranking" ? 3.6 : 2.2;
    sceneFrames.push(Math.ceil(Math.max(sec, minSec) * FPS) + VOICE_DELAY + TAIL);
    audio.push(`${config.internalUrl}/internal/${id}/${file}`);
    videos.update(id, { progress: ((i + 1) / spec.scenes.length) * 0.15 });
  }

  const inputProps: RenderProps = {
    spec,
    sceneFrames,
    audio,
    flagBase: `${config.internalUrl}/flags`,
    channel: config.channel,
  };

  // 2) Video
  const url = await getServeUrl();
  const composition = await selectComposition({ serveUrl: url, id: "InfoVideo", inputProps });
  const out = path.join(dir, "video.mp4");
  let last = 0;
  await renderMedia({
    composition,
    serveUrl: url,
    codec: "h264",
    crf: 20,
    audioCodec: "aac",
    outputLocation: out,
    inputProps,
    concurrency: config.renderConcurrency,
    onProgress: ({ progress }) => {
      if (progress - last > 0.03) {
        last = progress;
        videos.update(id, { progress: 0.15 + progress * 0.83 });
      }
    },
  });

  // 3) Naslovna slika (sredina prvega prizora)
  await renderStill({
    composition,
    serveUrl: url,
    inputProps,
    output: path.join(dir, "cover.jpg"),
    imageFormat: "jpeg",
    jpegQuality: 85,
    frame: Math.min(sceneFrames[0] - 1, 45),
  });

  for (let i = 0; i < spec.scenes.length; i++) rmSync(path.join(dir, `voice-${i}.wav`), { force: true });
  videos.update(id, {
    status: "done",
    progress: 1,
    duration_sec: sceneFrames.reduce((a, b) => a + b, 0) / FPS,
  });
}

let running = false;
/** Obdela vrsto po en video naenkrat. */
export async function kick() {
  if (running) return;
  running = true;
  try {
    for (let row = videos.nextQueued(); row; row = videos.nextQueued()) {
      const t0 = Date.now();
      console.log(`[render] ${row.id} „${row.title}“`);
      try {
        await renderOne(row.id);
        console.log(`[render] ${row.id} končan v ${Math.round((Date.now() - t0) / 1000)} s`);
      } catch (e) {
        const msg = e instanceof Error ? e.message : String(e);
        console.error(`[render] ${row.id} napaka:`, e);
        videos.update(row.id, { status: "failed", error: msg.slice(0, 2000) });
      }
    }
  } finally {
    running = false;
  }
}

export async function startWorker() {
  videos.requeueStuck();
  await ensureBrowser();
  void kick();
}
