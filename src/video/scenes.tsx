import React from "react";
import { Easing, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import type { Visual } from "../shared/spec";
import { Flag, SceneTitle, useEnter } from "./parts";
import { formatNumber, theme } from "./theme";

type Ctx = { accent: string; flagBase: string; sources: { name: string }[] };
type P<T extends Visual["type"]> = { v: Extract<Visual, { type: T }>; ctx: Ctx };

const count = (frame: number, fps: number, delay = 0, dur = 1.3) =>
  interpolate(frame - delay, [0, dur * fps], [0, 1], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
    easing: Easing.out(Easing.cubic),
  });

const Title: React.FC<P<"title">> = ({ v, ctx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const words = v.headline.split(/\s+/);
  const emoji = spring({ frame: frame - 4, fps, config: { damping: 9, mass: 0.6 } });
  const sub = useEnter(words.length * 3 + 8);
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%" }}>
      {v.emoji ? <div style={{ fontSize: 150, transform: `scale(${emoji})`, marginBottom: 30 }}>{v.emoji}</div> : null}
      <div style={{ fontSize: 96, fontWeight: 800, lineHeight: 1.04, letterSpacing: -2.5 }}>
        {words.map((w, i) => {
          const s = spring({ frame: frame - i * 3, fps, config: { damping: 14 } });
          return (
            <span
              key={i}
              style={{
                display: "inline-block",
                marginRight: 22,
                opacity: s,
                transform: `translateY(${interpolate(s, [0, 1], [50, 0])}px)`,
                color: i === words.length - 1 ? ctx.accent : theme.text,
              }}
            >
              {w}
            </span>
          );
        })}
      </div>
      {v.subline ? (
        <div style={{ ...sub.style, marginTop: 36, fontSize: 46, color: theme.muted, fontWeight: 600, lineHeight: 1.25 }}>
          {v.subline}
        </div>
      ) : null}
    </div>
  );
};

const BigNumber: React.FC<P<"big_number">> = ({ v, ctx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = count(frame, fps, 6);
  const label = useEnter(2);
  const sub = useEnter(30);
  const text = formatNumber(v.value * t, v);
  const finalLen = formatNumber(v.value, v).length;
  const size = finalLen > 9 ? 150 : finalLen > 6 ? 190 : 230;
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%" }}>
      <div style={{ ...label.style, display: "flex", alignItems: "center", gap: 24, fontSize: 54, fontWeight: 600, color: theme.muted, lineHeight: 1.2 }}>
        <Flag code={v.flag} base={ctx.flagBase} size={84} />
        <span>{v.label}</span>
      </div>
      <div
        style={{
          fontSize: size,
          fontWeight: 800,
          letterSpacing: -6,
          color: ctx.accent,
          margin: "20px 0",
          fontVariantNumeric: "tabular-nums",
          textShadow: `0 0 60px ${ctx.accent}55`,
        }}
      >
        {text}
      </div>
      {v.sublabel ? <div style={{ ...sub.style, fontSize: 46, fontWeight: 600, lineHeight: 1.25 }}>{v.sublabel}</div> : null}
    </div>
  );
};

const BarRanking: React.FC<P<"bar_ranking">> = ({ v, ctx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const max = Math.max(...v.items.map((i) => Math.abs(i.value)), 1e-9);
  const n = v.items.length;
  const rowH = Math.min(110, 900 / n);
  const anyHighlight = v.items.some((i) => i.highlight);
  return (
    <div>
      <SceneTitle>{v.title}</SceneTitle>
      {v.items.map((item, i) => {
        const delay = 8 + i * 4;
        const t = count(frame, fps, delay, 1.0);
        const appear = spring({ frame: frame - delay, fps, config: { damping: 200 } });
        const color = item.highlight || (!anyHighlight && i === 0) ? ctx.accent : theme.bar;
        return (
          <div key={i} style={{ display: "flex", alignItems: "center", height: rowH, opacity: appear, gap: 18 }}>
            <div style={{ width: 52, fontSize: rowH * 0.36, color: theme.muted, fontWeight: 600, textAlign: "right" }}>{i + 1}</div>
            <Flag code={item.flag} base={ctx.flagBase} size={Math.min(64, rowH * 0.62)} />
            <div
              style={{
                width: 230,
                fontSize: rowH * 0.34,
                fontWeight: item.highlight ? 800 : 600,
                color: item.highlight ? ctx.accent : theme.text,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {item.label}
            </div>
            <div style={{ flex: 1, position: "relative", height: rowH * 0.72 }}>
              <div
                style={{
                  position: "absolute",
                  inset: 0,
                  width: `${(Math.abs(item.value) / max) * 100 * t * 0.62}%`,
                  minWidth: 6,
                  background: color,
                  borderRadius: 10,
                }}
              />
              <div
                style={{
                  position: "absolute",
                  left: `calc(${(Math.abs(item.value) / max) * 100 * t * 0.62}% + 18px)`,
                  top: 0,
                  bottom: 0,
                  display: "flex",
                  alignItems: "center",
                  fontSize: rowH * 0.36,
                  fontWeight: 800,
                  color: item.highlight ? ctx.accent : theme.text,
                  fontVariantNumeric: "tabular-nums",
                  whiteSpace: "nowrap",
                }}
              >
                {formatNumber(item.value * t, v)}
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};

const SERIES_COLORS = (accent: string) => [accent, theme.second, theme.third];

const LineChart: React.FC<P<"line_chart">> = ({ v, ctx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const W = 940;
  const H = 760;
  const pad = { l: 10, r: 150, t: 30, b: 70 };
  const all = v.series.flatMap((s) => s.points.map((p) => p.y));
  let min = Math.min(...all);
  let max = Math.max(...all);
  if (min > 0 && min / max < 0.5) min = 0;
  if (max === min) max = min + 1;
  const span = max - min;
  min -= span * 0.05;
  max += span * 0.08;
  const len = Math.max(...v.series.map((s) => s.points.length));
  const x = (i: number) => pad.l + (i / (len - 1)) * (W - pad.l - pad.r);
  const y = (val: number) => pad.t + (1 - (val - min) / (max - min)) * (H - pad.t - pad.b);
  const t = count(frame, fps, 10, 2.4);
  const colors = SERIES_COLORS(ctx.accent);
  const xs = v.series[0].points.map((p) => String(p.x));
  const tickIdx = [0, Math.floor((xs.length - 1) / 2), xs.length - 1];
  const gridVals = [0, 0.25, 0.5, 0.75, 1].map((f) => min + f * (max - min));
  return (
    <div>
      <SceneTitle>{v.title}</SceneTitle>
      {v.series.length > 1 ? (
        <div style={{ display: "flex", gap: 36, marginTop: -24, marginBottom: 20 }}>
          {v.series.map((s, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 36, fontWeight: 600 }}>
              <div style={{ width: 28, height: 10, borderRadius: 5, background: colors[i] }} />
              {s.name}
            </div>
          ))}
        </div>
      ) : null}
      <svg width={W} height={H} style={{ overflow: "visible" }}>
        {gridVals.map((g, i) => (
          <g key={i}>
            <line x1={pad.l} x2={W - pad.r} y1={y(g)} y2={y(g)} stroke={theme.faint} strokeWidth={2} />
          </g>
        ))}
        {tickIdx.map((i) => (
          <text key={i} x={x(i)} y={H - 18} fill={theme.muted} fontSize={32} fontWeight={600} textAnchor={i === 0 ? "start" : i === xs.length - 1 ? "end" : "middle"}>
            {xs[i]}
          </text>
        ))}
        {v.series.map((s, si) => {
          const pts = s.points.map((p, i) => [x(i), y(p.y)] as const);
          const d = pts.map(([px, py], i) => `${i ? "L" : "M"}${px},${py}`).join(" ");
          // Dolžina poti za postopno risanje.
          let total = 0;
          for (let i = 1; i < pts.length; i++) total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          const idx = Math.min(pts.length - 1, Math.floor(t * (pts.length - 1)));
          const frac = t * (pts.length - 1) - idx;
          const a = pts[idx];
          const b = pts[Math.min(idx + 1, pts.length - 1)];
          const head = [a[0] + (b[0] - a[0]) * frac, a[1] + (b[1] - a[1]) * frac];
          const pa = s.points[idx].y;
          const pb = s.points[Math.min(idx + 1, pts.length - 1)].y;
          const headVal = pa + (pb - pa) * frac;
          const area = `${d} L${pts[pts.length - 1][0]},${H - pad.b} L${pts[0][0]},${H - pad.b} Z`;
          return (
            <g key={si}>
              {v.series.length === 1 ? (
                <>
                  <defs>
                    <linearGradient id={`g${si}`} x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor={colors[si]} stopOpacity={0.35} />
                      <stop offset="100%" stopColor={colors[si]} stopOpacity={0} />
                    </linearGradient>
                    <clipPath id={`c${si}`}>
                      <rect x={0} y={0} width={head[0]} height={H} />
                    </clipPath>
                  </defs>
                  <path d={area} fill={`url(#g${si})`} clipPath={`url(#c${si})`} />
                </>
              ) : null}
              <path
                d={d}
                fill="none"
                stroke={colors[si]}
                strokeWidth={9}
                strokeLinejoin="round"
                strokeLinecap="round"
                strokeDasharray={total}
                strokeDashoffset={total * (1 - t)}
              />
              <circle cx={head[0]} cy={head[1]} r={14} fill={colors[si]} stroke={theme.bg} strokeWidth={5} />
              <text x={head[0] + 24} y={head[1] + 13} fill={colors[si]} fontSize={40} fontWeight={800}>
                {formatNumber(headVal, v)}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
};

const Comparison: React.FC<P<"comparison">> = ({ v, ctx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = count(frame, fps, 10, 1.4);
  const max = Math.max(Math.abs(v.left.value), Math.abs(v.right.value), 1e-9);
  const ratio = Math.min(Math.abs(v.left.value), Math.abs(v.right.value)) > 0
    ? Math.max(Math.abs(v.left.value), Math.abs(v.right.value)) / Math.min(Math.abs(v.left.value), Math.abs(v.right.value))
    : null;
  const ratioIn = useEnter(10 + 1.4 * fps);
  const note = useEnter(20 + 1.4 * fps);
  const col = (side: typeof v.left, color: string) => (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 20 }}>
      <div style={{ fontSize: 64, fontWeight: 800, color, fontVariantNumeric: "tabular-nums" }}>{formatNumber(side.value * t, v)}</div>
      <div style={{ height: 560, width: 220, display: "flex", alignItems: "flex-end" }}>
        <div style={{ width: "100%", height: `${(Math.abs(side.value) / max) * 100 * t}%`, background: color, borderRadius: 16, minHeight: 8 }} />
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 44, fontWeight: 700 }}>
        <Flag code={side.flag} base={ctx.flagBase} size={64} />
        {side.label}
      </div>
    </div>
  );
  const leftBigger = Math.abs(v.left.value) >= Math.abs(v.right.value);
  return (
    <div>
      <SceneTitle>{v.title}</SceneTitle>
      <div style={{ display: "flex", gap: 40, position: "relative" }}>
        {col(v.left, leftBigger ? ctx.accent : theme.second)}
        {col(v.right, leftBigger ? theme.second : ctx.accent)}
        {ratio && ratio >= 1.15 ? (
          <div
            style={{
              ...ratioIn.style,
              position: "absolute",
              left: "50%",
              top: 160,
              marginLeft: -95,
              width: 190,
              textAlign: "center",
              fontSize: 64,
              fontWeight: 800,
              background: theme.text,
              color: theme.bg,
              borderRadius: 999,
              padding: "10px 0",
            }}
          >
            {ratio >= 10 ? Math.round(ratio) : ratio.toFixed(1)}×
          </div>
        ) : null}
      </div>
      {v.note ? <div style={{ ...note.style, marginTop: 40, fontSize: 42, color: theme.muted, fontWeight: 600, textAlign: "center" }}>{v.note}</div> : null}
    </div>
  );
};

const Fact: React.FC<P<"fact">> = ({ v, ctx }) => {
  const e = useEnter(4);
  const em = useEnter(0);
  const parts = v.emphasis && v.text.includes(v.emphasis) ? v.text.split(v.emphasis) : [v.text];
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%" }}>
      {v.emoji ? <div style={{ ...em.style, fontSize: 130, marginBottom: 30 }}>{v.emoji}</div> : null}
      <div style={{ ...e.style, fontSize: 74, fontWeight: 800, lineHeight: 1.15, letterSpacing: -1.5 }}>
        {parts.map((p, i) => (
          <React.Fragment key={i}>
            {p}
            {i < parts.length - 1 ? (
              <span style={{ color: theme.bg, background: ctx.accent, padding: "0 14px", borderRadius: 12, boxDecorationBreak: "clone" }}>{v.emphasis}</span>
            ) : null}
          </React.Fragment>
        ))}
      </div>
    </div>
  );
};

const Outro: React.FC<P<"outro">> = ({ v, ctx }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const a = useEnter(0);
  const b = useEnter(10);
  const c = useEnter(20);
  const pulse = 1 + 0.04 * Math.sin((frame / fps) * Math.PI * 2);
  return (
    <div style={{ display: "flex", flexDirection: "column", justifyContent: "center", height: "100%" }}>
      <div style={{ ...a.style, fontSize: 80, fontWeight: 800, lineHeight: 1.1, letterSpacing: -2 }}>{v.text ?? "Did this surprise you?"}</div>
      <div
        style={{
          ...b.style,
          marginTop: 50,
          alignSelf: "flex-start",
          fontSize: 54,
          fontWeight: 800,
          color: theme.bg,
          background: ctx.accent,
          padding: "22px 44px",
          borderRadius: 999,
          transform: `${b.style.transform} scale(${pulse})`,
        }}
      >
        {v.cta ?? "Follow for more data"}
      </div>
      <div style={{ ...c.style, marginTop: 70, fontSize: 34, color: theme.muted, lineHeight: 1.4 }}>
        Source: {ctx.sources.map((s) => s.name).join(", ")}
      </div>
    </div>
  );
};

export const SceneVisual: React.FC<{ v: Visual; ctx: Ctx }> = ({ v, ctx }) => {
  switch (v.type) {
    case "title":
      return <Title v={v} ctx={ctx} />;
    case "big_number":
      return <BigNumber v={v} ctx={ctx} />;
    case "bar_ranking":
      return <BarRanking v={v} ctx={ctx} />;
    case "line_chart":
      return <LineChart v={v} ctx={ctx} />;
    case "comparison":
      return <Comparison v={v} ctx={ctx} />;
    case "fact":
      return <Fact v={v} ctx={ctx} />;
    case "outro":
      return <Outro v={v} ctx={ctx} />;
  }
};
