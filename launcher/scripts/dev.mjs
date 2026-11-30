import { createServer } from "vite";
import { spawn } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build } from "esbuild";
import electronPath from "electron";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

async function buildElectron() {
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
}

async function start() {
  await buildElectron();
  const server = await createServer({
    root,
    configFile: path.join(root, "vite.config.ts"),
  });
  await server.listen();
  const port = server.config.server.port ?? 5173;
  const devUrl = `http://localhost:${port}`;

  const child = spawn(String(electronPath), ["."], {
    cwd: root,
    stdio: "inherit",
    env: {
      ...process.env,
      VITE_DEV_SERVER_URL: devUrl,
    },
  });

  child.on("exit", async (code) => {
    await server.close();
    process.exit(code ?? 0);
  });
}

start().catch((err) => {
  console.error(err);
  process.exit(1);
});
