import { defineConfig } from "tsup";

export default defineConfig({
  entry: ["src/index.ts"],
  format: ["esm"],
  target: "node20",
  platform: "node",
  outDir: "dist",
  clean: true,
  sourcemap: true,
  // Bundle the workspace package (raw TS) but keep node_modules external.
  noExternal: ["@qub/shared"],
  skipNodeModulesBundle: true,
});
