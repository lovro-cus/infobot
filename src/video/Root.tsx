import React from "react";
import { Composition } from "remotion";
import { FPS, HEIGHT, WIDTH, type RenderProps } from "../shared/spec";
import { sampleSpec } from "../shared/sample";
import { InfoVideo } from "./Video";

const defaultProps: RenderProps = {
  spec: sampleSpec,
  sceneFrames: sampleSpec.scenes.map(() => 5 * FPS),
  audio: sampleSpec.scenes.map(() => null),
  flagBase: "http://localhost:3310/flags",
  channel: "@infobot",
};

export const Root: React.FC = () => (
  <Composition
    id="InfoVideo"
    component={InfoVideo}
    width={WIDTH}
    height={HEIGHT}
    fps={FPS}
    durationInFrames={300}
    defaultProps={defaultProps}
    calculateMetadata={({ props }) => ({
      durationInFrames: Math.max(30, props.sceneFrames.reduce((a, b) => a + b, 0)),
    })}
  />
);
