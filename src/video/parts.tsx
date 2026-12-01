import React from "react";
import { Img, interpolate, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { theme } from "./theme";

export const Flag: React.FC<{ code?: string; base: string; size?: number }> = ({ code, base, size = 64 }) => {
  const [broken, setBroken] = React.useState(false);
  if (!code || broken) return null;
  return (
    <Img
      src={`${base}/${code.toLowerCase()}.svg`}
      // Manjkajoča zastavica ne sme ustaviti renderja.
      onError={() => setBroken(true)}
      style={{
        width: size,
        height: (size * 3) / 4,
        borderRadius: 8,
        objectFit: "cover",
        boxShadow: "0 2px 10px rgba(0,0,0,0.4)",
        flexShrink: 0,
      }}
    />
  );
};

/** Vstop: rahel zamik navzgor in pojav, z zamikom `delay` sličic. */
export const useEnter = (delay = 0) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const s = spring({ frame: frame - delay, fps, config: { damping: 200 } });
  return {
    progress: s,
    style: {
      opacity: s,
      transform: `translateY(${interpolate(s, [0, 1], [40, 0])}px)`,
    } as React.CSSProperties,
  };
};

export const SceneTitle: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { style } = useEnter(0);
  return (
    <div
      style={{
        ...style,
        fontSize: 62,
        fontWeight: 800,
        lineHeight: 1.12,
        letterSpacing: -1,
        color: theme.text,
        marginBottom: 50,
      }}
    >
      {children}
    </div>
  );
};
