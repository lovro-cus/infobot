// Ob gradnji Docker slike vnaprej pripravi Remotion bundle (hitrejši zagon renderja).
import path from "node:path";
import { bundle } from "@remotion/bundler";

const outDir = path.resolve(process.env.BUNDLE_DIR ?? "build/bundle");
await bundle({ entryPoint: path.resolve("src/video/index.ts"), outDir });
console.log("Bundle:", outDir);
