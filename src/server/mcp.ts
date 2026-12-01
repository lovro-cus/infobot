import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { videoSpecSchema } from "../shared/spec";
import { sampleSpec } from "../shared/sample";
import { config } from "./config";
import { imfData, imfSearch, wbData, wbSearch } from "./data";
import { ideas, videos, type VideoRow } from "./db";
import { PLAYBOOK } from "./playbook";
import { rmSync } from "node:fs";
import { kick, videoDir } from "./render";

const text = (value: unknown) => ({
  content: [{ type: "text" as const, text: typeof value === "string" ? value : JSON.stringify(value, null, 2) }],
});

const fail = (msg: string) => ({ content: [{ type: "text" as const, text: msg }], isError: true });

export const galleryUrl = () => `${config.publicUrl}/g/${config.token}`;

function describe(v: VideoRow) {
  const spec = JSON.parse(v.spec);
  const base = `${config.publicUrl}/v/${v.id}`;
  return {
    id: v.id,
    status: v.status,
    progress: v.progress != null ? Math.round(v.progress * 100) + "%" : undefined,
    title: v.title,
    topic: v.topic,
    created_at: v.created_at,
    duration_sec: v.duration_sec ? Math.round(v.duration_sec) : undefined,
    video_url: v.status === "done" ? `${base}/video.mp4` : undefined,
    cover_url: v.status === "done" ? `${base}/cover.jpg` : undefined,
    error: v.error ?? undefined,
    caption_for_posting: `${spec.caption}\n\n${(spec.hashtags as string[]).map((h) => (h.startsWith("#") ? h : "#" + h)).join(" ")}`,
    youtube_url: v.youtube_url ?? undefined,
    instagram_url: v.instagram_url ?? undefined,
  };
}

const codes = z
  .array(z.string().min(2).max(3))
  .max(12)
  .optional()
  .describe("ISO2 or ISO3 country codes. Omit to get a ranking of all countries.");

export function createMcpServer() {
  const server = new McpServer({ name: "infobot", version: "1.0.0" });

  server.registerTool(
    "start_here",
    {
      title: "Playbook and status",
      description:
        "ALWAYS call this first. Returns the full playbook for producing videos (workflow, script structure, visual templates, rules), an example video spec, and recent topics to avoid.",
      annotations: { readOnlyHint: true },
    },
    async () => {
      const recent = videos.topics().slice(0, 40);
      return text(
        `${PLAYBOOK}\n\n## Already made (do not repeat)\n${recent.map((r) => `- ${r.topic} — "${r.title}"`).join("\n") || "(nothing yet)"}\n\n` +
          `## Queue\n${JSON.stringify(videos.counts())}\n\nGallery for the user: ${galleryUrl()}\n\n` +
          `## Example create_video input\n${JSON.stringify(sampleSpec, null, 1)}`,
      );
    },
  );

  server.registerTool(
    "list_videos",
    {
      title: "List videos",
      description: "Recent videos with status, links and posting captions.",
      inputSchema: { limit: z.number().int().min(1).max(100).optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ limit }) => text(videos.list(limit ?? 20).map(describe)),
  );

  server.registerTool(
    "get_video",
    {
      title: "Get video",
      description: "Status of one video. When status is 'done' it includes the MP4 link, cover image and caption for posting.",
      inputSchema: { id: z.string() },
      annotations: { readOnlyHint: true },
    },
    async ({ id }) => {
      const v = videos.get(id);
      return v ? text(describe(v)) : fail(`Video ${id} does not exist.`);
    },
  );

  server.registerTool(
    "create_video",
    {
      title: "Create video",
      description:
        "Submit a finished video script. The server generates the voice-over, captions and animation and renders a 1080×1920 MP4 (takes a few minutes). Call start_here first for the rules and templates.",
      inputSchema: videoSpecSchema.shape,
    },
    async (spec) => {
      const parsed = videoSpecSchema.safeParse(spec);
      if (!parsed.success) return fail(`Invalid spec:\n${z.prettifyError(parsed.error)}`);
      const dup = videos.topics().find((t) => t.topic.toLowerCase() === parsed.data.topic.toLowerCase());
      if (dup) return fail(`Topic "${dup.topic}" was already made ("${dup.title}"). Pick a different angle/topic key.`);
      const row = videos.create(parsed.data);
      void kick();
      return text({
        ...describe(row),
        message: "Queued. Poll get_video every ~60 s until status is 'done'.",
        gallery: galleryUrl(),
      });
    },
  );

  server.registerTool(
    "delete_video",
    {
      title: "Delete video",
      description: "Remove a video from the list (e.g. a failed or bad one).",
      inputSchema: { id: z.string() },
      annotations: { destructiveHint: true },
    },
    async ({ id }) => {
      const v = videos.get(id);
      if (!v) return fail(`Video ${id} does not exist.`);
      if (v.status === "rendering") return fail("Video is rendering right now; try again after it finishes.");
      videos.delete(id);
      rmSync(videoDir(id), { recursive: true, force: true });
      return text(`Deleted ${id}.`);
    },
  );

  server.registerTool(
    "mark_published",
    {
      title: "Mark as published",
      description: "Record that a video was posted (URL of the YouTube / Instagram post).",
      inputSchema: { id: z.string(), platform: z.enum(["youtube", "instagram"]), url: z.string().url() },
    },
    async ({ id, platform, url }) => {
      if (!videos.get(id)) return fail(`Video ${id} does not exist.`);
      videos.update(id, platform === "youtube" ? { youtube_url: url } : { instagram_url: url });
      return text("Saved.");
    },
  );

  server.registerTool(
    "save_ideas",
    {
      title: "Save ideas",
      description: "Store video ideas in the backlog for later.",
      inputSchema: {
        ideas: z
          .array(
            z.object({
              title: z.string().min(3).max(200),
              angle: z.string().max(500).optional().describe("The twist / why it is interesting."),
              data_hint: z.string().max(500).optional().describe("Where the data is (indicator id, URL)."),
              score: z.number().int().min(1).max(10).optional(),
            }),
          )
          .min(1)
          .max(30),
      },
    },
    async ({ ideas: items }) => text(ideas.add(items)),
  );

  server.registerTool(
    "list_ideas",
    {
      title: "List ideas",
      description: "Backlog of video ideas, best first.",
      inputSchema: { status: z.enum(["new", "used", "dropped"]).optional() },
      annotations: { readOnlyHint: true },
    },
    async ({ status }) => text(ideas.list(status ?? "new")),
  );

  server.registerTool(
    "update_idea",
    {
      title: "Update idea",
      description: "Mark an idea as used (with video id) or dropped.",
      inputSchema: { id: z.number().int(), status: z.enum(["new", "used", "dropped"]), video_id: z.string().optional() },
    },
    async ({ id, status, video_id }) => {
      ideas.setStatus(id, status, video_id);
      return text("Saved.");
    },
  );

  server.registerTool(
    "find_data_worldbank",
    {
      title: "Search World Bank indicators",
      description: "Search ~1,500 World Development Indicators by keywords (e.g. 'gdp per capita', 'inflation', 'unemployment youth').",
      inputSchema: { query: z.string().min(2) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ query }) => text(await wbSearch(query)),
  );

  server.registerTool(
    "get_data_worldbank",
    {
      title: "Get World Bank data",
      description:
        "Get data for a World Bank indicator. Without `countries`: ranking of all countries by latest value (highest and lowest). With `countries`: yearly series for those countries.",
      inputSchema: {
        indicator: z.string().describe("Indicator id, e.g. NY.GDP.PCAP.CD"),
        countries: codes,
        from_year: z.number().int().optional(),
        to_year: z.number().int().optional(),
        top: z.number().int().min(3).max(50).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (a) => {
      try {
        return text(await wbData({ indicator: a.indicator, countries: a.countries, from: a.from_year, to: a.to_year, top: a.top }));
      } catch (e) {
        return fail(String(e instanceof Error ? e.message : e));
      }
    },
  );

  server.registerTool(
    "find_data_imf",
    {
      title: "Search IMF indicators",
      description: "Search IMF DataMapper indicators (World Economic Outlook incl. forecasts: GDP, inflation, debt, unemployment …).",
      inputSchema: { query: z.string().min(2) },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async ({ query }) => text(await imfSearch(query)),
  );

  server.registerTool(
    "get_data_imf",
    {
      title: "Get IMF data",
      description: "Get IMF DataMapper data. Without `countries`: ranking by latest value in range. With `countries`: yearly series.",
      inputSchema: {
        indicator: z.string().describe("e.g. NGDPDPC (GDP per capita), PCPIPCH (inflation), GGXWDG_NGDP (debt % GDP)"),
        countries: codes,
        from_year: z.number().int().optional(),
        to_year: z.number().int().optional(),
        top: z.number().int().min(3).max(50).optional(),
      },
      annotations: { readOnlyHint: true, openWorldHint: true },
    },
    async (a) => {
      try {
        return text(await imfData({ indicator: a.indicator, countries: a.countries, from: a.from_year, to: a.to_year, top: a.top }));
      } catch (e) {
        return fail(String(e instanceof Error ? e.message : e));
      }
    },
  );

  server.registerPrompt(
    "make_videos",
    {
      title: "Make new videos",
      description: "Find fresh ideas and produce videos end-to-end.",
      argsSchema: { count: z.string().optional() },
    },
    ({ count }) => ({
      messages: [
        {
          role: "user",
          content: {
            type: "text",
            text: `Using the infobot tools, produce ${count ?? "2"} new videos end-to-end: call start_here, research fresh ideas with real data, submit them with create_video, wait until they are rendered and give me the links and captions.`,
          },
        },
      ],
    }),
  );

  return server;
}
