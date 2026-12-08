// Bundles the API into dist/index.js so it can run with plain `node`.
// Our own code (including @repo/shared) is bundled; npm packages stay as imports.
import { build } from "esbuild";
import pkg from "../package.json" with { type: "json" };

await build({
  entryPoints: ["src/index.ts"],
  outfile: "dist/index.js",
  bundle: true,
  platform: "node",
  target: "node22",
  format: "esm",
  sourcemap: true,
  external: Object.keys(pkg.dependencies).filter((name) => !name.startsWith("@repo/")),
});
console.log("Built dist/index.js");
