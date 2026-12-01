// Opis videa, ki ga pošlje klepetalni model (Claude/ChatGPT) prek MCP.
// Isti tipi se uporabljajo v strežniku (preverjanje) in v Remotion predlogah.
import { z } from "zod";

const flag = z
  .string()
  .regex(/^[a-zA-Z]{2}$/)
  .optional()
  .describe("ISO 3166-1 alpha-2 country code for a flag, e.g. 'us', 'de'.");

const numberFormat = {
  prefix: z.string().max(4).optional().describe("e.g. '$', '€'"),
  suffix: z.string().max(12).optional().describe("e.g. '%', 'k', ' years'"),
  decimals: z.number().int().min(0).max(3).optional(),
};

export const visualSchema = z.discriminatedUnion("type", [
  z.object({
    type: z.literal("title"),
    headline: z.string().min(1).max(70).describe("Big hook text, 3-9 words."),
    subline: z.string().max(90).optional(),
    emoji: z.string().max(8).optional(),
  }),
  z.object({
    type: z.literal("big_number"),
    value: z.number(),
    ...numberFormat,
    label: z.string().min(1).max(70),
    sublabel: z.string().max(90).optional(),
    flag,
  }),
  z.object({
    type: z.literal("bar_ranking"),
    title: z.string().min(1).max(60),
    ...numberFormat,
    items: z
      .array(
        z.object({
          label: z.string().min(1).max(24),
          value: z.number(),
          flag,
          highlight: z.boolean().optional(),
        }),
      )
      .min(2)
      .max(10)
      .describe("Already sorted in the order to show (usually descending)."),
  }),
  z.object({
    type: z.literal("line_chart"),
    title: z.string().min(1).max(60),
    ...numberFormat,
    series: z
      .array(
        z.object({
          name: z.string().min(1).max(24),
          points: z
            .array(z.object({ x: z.union([z.number(), z.string().max(10)]), y: z.number() }))
            .min(2)
            .max(80),
        }),
      )
      .min(1)
      .max(3),
  }),
  z.object({
    type: z.literal("comparison"),
    title: z.string().min(1).max(60),
    left: z.object({ label: z.string().min(1).max(24), value: z.number(), flag }),
    right: z.object({ label: z.string().min(1).max(24), value: z.number(), flag }),
    ...numberFormat,
    note: z.string().max(80).optional(),
  }),
  z.object({
    type: z.literal("fact"),
    text: z.string().min(1).max(140),
    emphasis: z.string().max(40).optional().describe("Word/phrase inside text to highlight."),
    emoji: z.string().max(8).optional(),
  }),
  z.object({
    type: z.literal("outro"),
    text: z.string().max(80).optional(),
    cta: z.string().max(40).optional(),
  }),
]);

export const sceneSchema = z.object({
  narration: z
    .string()
    .min(3)
    .max(260)
    .describe("Voice-over for this scene in English. 1-2 short sentences. Numbers written as a speaker would say them."),
  visual: visualSchema,
});

export const videoSpecSchema = z.object({
  title: z.string().min(5).max(95).describe("YouTube Shorts title, curiosity-driven, no clickbait lies."),
  topic: z.string().min(3).max(120).describe("Short topic key used to avoid repeats, e.g. 'median salary by country 2024'."),
  scenes: z.array(sceneSchema).min(3).max(9),
  caption: z.string().min(10).max(1500).describe("Description for YouTube / Instagram caption."),
  hashtags: z.array(z.string().regex(/^#?[\p{L}\p{N}_]+$/u).max(40)).max(15),
  sources: z
    .array(z.object({ name: z.string().min(2).max(120), url: z.string().url() }))
    .min(1)
    .max(6),
  voice: z.string().max(20).optional().describe("Kokoro voice id, default am_michael."),
  accent: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional()
    .describe("Accent color, e.g. #22c55e."),
});

export type VideoSpec = z.infer<typeof videoSpecSchema>;
export type Scene = z.infer<typeof sceneSchema>;
export type Visual = z.infer<typeof visualSchema>;

/** Kar dobi Remotion kompozicija ob renderju. */
export type RenderProps = {
  spec: VideoSpec;
  /** Trajanje vsakega prizora v sličicah (glas + premor). */
  sceneFrames: number[];
  /** URL zvočne datoteke glasu za vsak prizor (ali null). */
  audio: (string | null)[];
  /** Osnovni URL zastavic, npr. http://localhost:3000/flags */
  flagBase: string;
  channel: string;
};

export const FPS = 30;
export const WIDTH = 1080;
export const HEIGHT = 1920;
