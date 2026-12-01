// Lokalni glas (Kokoro, ~90 MB model) — brez API ključev. Model se ob prvi
// uporabi prenese s Hugging Face in shrani v DATA_DIR/models.
import { env } from "@huggingface/transformers";
import { KokoroTTS } from "kokoro-js";
import { config, paths } from "./config";

env.cacheDir = paths.models;

export const VOICES = [
  "am_michael",
  "am_adam",
  "am_eric",
  "am_liam",
  "am_onyx",
  "af_heart",
  "af_bella",
  "af_nicole",
  "af_sarah",
  "bm_george",
  "bm_daniel",
  "bf_emma",
] as const;

let ttsPromise: Promise<KokoroTTS> | null = null;
const getTts = () =>
  (ttsPromise ??= KokoroTTS.from_pretrained("onnx-community/Kokoro-82M-v1.0-ONNX", { dtype: "q8", device: "cpu" }).catch((e) => {
    ttsPromise = null;
    throw e;
  }));

/** Ustvari WAV in vrne trajanje v sekundah. */
export async function speak(text: string, outFile: string, voice?: string): Promise<number> {
  const tts = await getTts();
  const v = voice && (VOICES as readonly string[]).includes(voice) ? voice : config.defaultVoice;
  const audio = await tts.generate(text, { voice: v as (typeof VOICES)[number], speed: 1.05 });
  await audio.save(outFile);
  return audio.audio.length / audio.sampling_rate;
}
