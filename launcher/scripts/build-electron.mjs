import { build } from "esbuild";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function main() {
  await Promise.all([
    build({
      entryPoints: [path.join(root, "electron/main.ts")],
      outfile: path.join(root, "dist-electron/main.cjs"),
      bundle: true,
      platform: "node",
      target: "node22",
      format: "cjs",
      external: ["electron"],
      sourcemap: true,
    }),
    build({
      entryPoints: [path.join(root, "electron/preload.ts")],
      outfile: path.join(root, "dist-electron/preload.cjs"),
      bundle: true,
      platform: "node",
      target: "node22",
      format: "cjs",
      external: ["electron"],
      sourcemap: true,
    }),
  ]);
  console.log("Built Electron main + preload bundles.");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
