import "@fontsource/inter/400.css";
import "@fontsource/inter/600.css";
import "@fontsource/inter/800.css";

export const theme = {
  bg: "#0a0f1e",
  bg2: "#121a33",
  text: "#f8fafc",
  muted: "#94a3b8",
  faint: "rgba(148,163,184,0.18)",
  bar: "#3b4a6b",
  second: "#38bdf8",
  third: "#f59e0b",
  font: "Inter, system-ui, sans-serif",
};

export const DEFAULT_ACCENT = "#22c55e";

/** Varna cona za Shorts/Reels: zgoraj ~220 px in spodaj ~420 px prekrije vmesnik. */
export const SAFE = { top: 230, bottom: 1500, left: 70, right: 1010 };

type Fmt = { prefix?: string; suffix?: string; decimals?: number };

export function formatNumber(value: number, fmt: Fmt = {}): string {
  const { prefix = "", suffix = "" } = fmt;
  const abs = Math.abs(value);
  let scaled = value;
  let unit = "";
  // Velika števila brez lastne enote skrajšamo (1.2M, 3.4B, 5T).
  if (!suffix) {
    if (abs >= 1e12) [scaled, unit] = [value / 1e12, "T"];
    else if (abs >= 1e9) [scaled, unit] = [value / 1e9, "B"];
    else if (abs >= 1e6) [scaled, unit] = [value / 1e6, "M"];
  }
  const decimals = fmt.decimals ?? (unit ? 1 : abs < 10 && abs % 1 !== 0 ? 1 : 0);
  const num = Math.abs(scaled).toLocaleString("en-US", {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
  return `${value < 0 ? "−" : ""}${prefix}${num}${unit}${suffix}`;
}
