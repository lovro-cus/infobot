import React from "react";
import { AbsoluteFill, Html5Audio, interpolate, Sequence, useCurrentFrame, useVideoConfig } from "remotion";
import type { RenderProps } from "../shared/spec";
import { SceneVisual } from "./scenes";
import { DEFAULT_ACCENT, SAFE, theme } from "./theme";

/** Glas začne nekaj sličic po začetku prizora. */
export const VOICE_DELAY = 6;
/** Premor po koncu glasu, preden pride naslednji prizor. */
export const TAIL = 14;

const Background: React.FC<{ accent: string }> = ({ accent }) => {
  const frame = useCurrentFrame();
  const drift = (frame * 0.4) % 80;
  return (
    <AbsoluteFill style={{ background: theme.bg }}>
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(${theme.faint} 1px, transparent 1px), linear-gradient(90deg, ${theme.faint} 1px, transparent 1px)`,
          backgroundSize: "80px 80px",
          backgroundPosition: `0 ${drift}px`,
          opacity: 0.35,
        }}
      />
      <AbsoluteFill
        style={{
          background: `radial-gradient(900px 700px at 85% 10%, ${accent}26, transparent 70%), radial-gradient(800px 800px at 0% 100%, ${theme.second}1f, transparent 70%)`,
        }}
      />
    </AbsoluteFill>
  );
};

/** Podnapisi: besedilo razdelimo na kose po ~3 besede, čas sorazmeren z dolžino. */
const Captions: React.FC<{ text: string; frames: number; accent: string }> = ({ text, frames, accent }) => {
  const frame = useCurrentFrame() - VOICE_DELAY;
  const words = text.split(/\s+/).filter(Boolean);
  const chunks: string[][] = [];
  let cur: string[] = [];
  for (const w of words) {
    cur.push(w);
    const len = cur.join(" ").length;
    if (cur.length >= 4 || len > 20 || /[.,!?;:]$/.test(w)) {
      chunks.push(cur);
      cur = [];
    }
  }
  if (cur.length) chunks.push(cur);
  const weights = chunks.map((c) => c.join(" ").length + 4);
  const total = weights.reduce((a, b) => a + b, 0);
  const speech = Math.max(1, frames);
  let acc = 0;
  let active = chunks.length - 1;
  let start = 0;
  let end = speech;
  for (let i = 0; i < chunks.length; i++) {
    const s = (acc / total) * speech;
    acc += weights[i];
    const e = (acc / total) * speech;
    if (frame < e) {
      active = i;
      start = s;
      end = e;
      break;
    }
  }
  if (frame < 0 || frame > speech + 8) return null;
  const chunk = chunks[active];
  const wordFrac = (frame - start) / Math.max(1, end - start);
  const hi = Math.min(chunk.length - 1, Math.floor(wordFrac * chunk.length));
  const pop = interpolate(frame - start, [0, 4], [0.92, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <div
      style={{
        position: "absolute",
        left: SAFE.left,
        right: 1080 - SAFE.right,
        top: 1330,
        display: "flex",
        justifyContent: "center",
      }}
    >
      <div
        style={{
          transform: `scale(${pop})`,
          fontSize: 62,
          fontWeight: 800,
          textAlign: "center",
          lineHeight: 1.2,
          padding: "14px 28px",
          borderRadius: 20,
          background: "rgba(5,8,18,0.72)",
          textTransform: "uppercase",
          letterSpacing: -0.5,
        }}
      >
        {chunk.map((w, i) => (
          <span key={i} style={{ color: i === hi ? accent : theme.text }}>
            {w}
            {i < chunk.length - 1 ? " " : ""}
          </span>
        ))}
      </div>
    </div>
  );
};

const SceneFrame: React.FC<{ frames: number; children: React.ReactNode }> = ({ frames, children }) => {
  const frame = useCurrentFrame();
  const out = interpolate(frame, [frames - 7, frames], [1, 0], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
  return (
    <AbsoluteFill
      style={{
        opacity: out,
        transform: `scale(${interpolate(out, [0, 1], [0.97, 1])})`,
        padding: `${SAFE.top + 60}px ${1080 - SAFE.right}px 0 ${SAFE.left}px`,
        height: 1300,
      }}
    >
      {children}
    </AbsoluteFill>
  );
};

export const InfoVideo: React.FC<RenderProps> = ({ spec, sceneFrames, audio, flagBase, channel }) => {
  const frame = useCurrentFrame();
  const { durationInFrames } = useVideoConfig();
  const accent = spec.accent ?? DEFAULT_ACCENT;
  const ctx = { accent, flagBase, sources: spec.sources };
  let from = 0;
  return (
    <AbsoluteFill style={{ fontFamily: theme.font, color: theme.text }}>
      <Background accent={accent} />
      {spec.scenes.map((scene, i) => {
        const frames = sceneFrames[i] ?? 90;
        const start = from;
        from += frames;
        return (
          <Sequence key={i} from={start} durationInFrames={frames} name={`${i + 1}: ${scene.visual.type}`}>
            <SceneFrame frames={frames}>
              <SceneVisual v={scene.visual} ctx={ctx} />
            </SceneFrame>
            <Captions text={scene.narration} frames={frames - VOICE_DELAY - TAIL} accent={accent} />
            {audio[i] ? (
              <Sequence from={VOICE_DELAY}>
                <Html5Audio src={audio[i]!} />
              </Sequence>
            ) : null}
          </Sequence>
        );
      })}
      {/* Napredek in ime kanala */}
      <div style={{ position: "absolute", top: 170, left: SAFE.left, right: 1080 - SAFE.right, height: 8, borderRadius: 4, background: theme.faint }}>
        <div style={{ width: `${(frame / durationInFrames) * 100}%`, height: "100%", borderRadius: 4, background: accent }} />
      </div>
      <div style={{ position: "absolute", top: 196, left: SAFE.left, fontSize: 30, fontWeight: 600, color: theme.muted, letterSpacing: 0.5 }}>
        {channel}
      </div>
    </AbsoluteFill>
  );
};
