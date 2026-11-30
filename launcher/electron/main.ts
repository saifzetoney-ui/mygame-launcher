import { app, BrowserWindow, dialog, ipcMain, shell } from "electron";
import { execFile, spawn, type ChildProcess } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { pipeline } from "node:stream/promises";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import { LAUNCH_PROFILES } from "../src/data/profiles";
import { ED25519_PUBLIC_KEY_PEM } from "../src/shared/publicKey";
import type {
  ActivateKeyResult,
  DownloadProgressEvent,
  GitHubReleaseInfo,
  HardwareProbe,
  KeyLicenseState,
  LauncherConfig,
  PackageInspection,
  RunningProcessState,
  RuntimeFlavor,
  SessionStats,
  TaskLogEvent,
} from "../src/types/launcher";

const execFileAsync = promisify(execFile);

let mainWindow: BrowserWindow | null = null;
let activeChild: ChildProcess | null = null;
let activeProcessState: RunningProcessState = {
  running: false,
  kind: null,
  label: null,
  pid: null,
  startedAt: null,
};

let cachedHwid: string | null = null;

function getUserDataPath(filename: string): string {
  return path.join(app.getPath("userData"), filename);
}

function detectDefaultPackageRoot(): string {
  const candidates = [
    path.resolve(app.getAppPath(), "..", "GTA6"),
    path.resolve(process.cwd(), "..", "GTA6"),
    path.join(os.homedir(), "Documents", "gta6", "GTA6"),
  ];
  for (const dir of candidates) {
    if (
      fs.existsSync(path.join(dir, "game", "game_scarlett_master.exe")) ||
      fs.existsSync(path.join(dir, "victory.exe")) ||
      fs.existsSync(path.join(dir, "VIctory-MA", "victory.exe")) ||
      fs.existsSync(path.join(dir, "cool_fox", "victory.exe"))
    ) {
      return dir;
    }
  }
  return candidates[0];
}

function defaultConfig(): LauncherConfig {
  const root = detectDefaultPackageRoot();
  return {
    packageRoot: root,
    gameExePath: path.join(root, "game", "game_scarlett_master.exe"),
    selectedProfileId: "victory-custom",
    consoleMode: "series-s",
    resolution: "1440",
    dlss: "off",
    frameGenType: "auto",
    frameGenMultiplier: 0,
    fpsCap: 30,
    menuVendor: "auto",
    customEnvText: "",
    keyServerUrl: "http://127.0.0.1:4780",
    requireKeyGate: false,
    heroImageId: "slate",
    coolFoxRepo: "DoubleGhosty/cool_fox",
    launcherUpdateRepo: "",
  };
}

function readJsonSafe<T>(filePath: string, fallback: T): T {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    return { ...fallback, ...JSON.parse(fs.readFileSync(filePath, "utf8")) };
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, value: unknown): void {
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const tmp = filePath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(value, null, 2), "utf8");
  fs.renameSync(tmp, filePath);
}

function loadConfig(): LauncherConfig {
  return readJsonSafe(getUserDataPath("config.json"), defaultConfig());
}

function saveConfig(partial: Partial<LauncherConfig>): LauncherConfig {
  const next = { ...loadConfig(), ...partial };
  writeJsonAtomic(getUserDataPath("config.json"), next);
  return next;
}

function loadStats(): SessionStats {
  return readJsonSafe(getUserDataPath("stats.json"), {
    totalPlaySeconds: 0,
    launchCount: 0,
    lastPlayedAt: null,
    lastExitCode: null,
    lastProfileId: null,
  });
}

function saveStats(stats: SessionStats): void {
  writeJsonAtomic(getUserDataPath("stats.json"), stats);
}

async function getMachineHwid(): Promise<string> {
  if (cachedHwid) return cachedHwid;
  let raw = `${os.hostname()}|${os.platform()}|${os.arch()}|${os.cpus()[0]?.model ?? "cpu"}`;
  if (process.platform === "win32") {
    try {
      const { stdout } = await execFileAsync("reg", [
        "query",
        "HKLM\\SOFTWARE\\Microsoft\\Cryptography",
        "/v",
        "MachineGuid",
      ]);
      const match = stdout.match(/MachineGuid\s+REG_SZ\s+([A-Za-z0-9-]+)/i);
      if (match?.[1]) {
        raw = `win-guid:${match[1]}`;
      }
    } catch {
      // Fallback already prepared
    }
  }
  cachedHwid = crypto.createHash("sha256").update(raw).digest("hex").slice(0, 16).toUpperCase();
  return cachedHwid;
}

function emptyLicenseState(error?: string): KeyLicenseState {
  return {
    activated: false,
    mode: "none",
    keyId: "",
    keyPreview: "",
    tier: "LOCKED",
    label: "Unactivated",
    issuedAt: null,
    expiresAt: null,
    boundHwid: null,
    lastVerifiedAt: null,
    error,
  };
}

function verifyOfflineEd25519Key(rawKey: string, hwid: string): ActivateKeyResult {
  const trimmed = rawKey.trim();
  const parts = trimmed.split(".");
  if (parts.length !== 3 || parts[0] !== "VI1") {
    return { ok: false, state: emptyLicenseState("Invalid offline key format."), message: "Invalid offline key format." };
  }
  const [, payloadB64, sigB64] = parts;
  let validSig = false;
  try {
    const sigBuf = Buffer.from(sigB64, "base64url");
    validSig = crypto.verify(null, Buffer.from(payloadB64, "utf8"), ED25519_PUBLIC_KEY_PEM, sigBuf);
  } catch {
    validSig = false;
  }
  if (!validSig) {
    return {
      ok: false,
      state: emptyLicenseState("Signature verification failed."),
      message: "Key signature is invalid.",
    };
  }

  let payload: { v: number; id: string; t: string; l: string; iat: number; exp: number; hw: string | null };
  try {
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    return { ok: false, state: emptyLicenseState("Corrupt key payload."), message: "Corrupt key payload." };
  }

  if (payload.v !== 1) {
    return { ok: false, state: emptyLicenseState("Unsupported key version."), message: "Unsupported key version." };
  }
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp > 0 && payload.exp < nowSec) {
    return { ok: false, state: emptyLicenseState("Activation key has expired."), message: "Activation key has expired." };
  }
  if (payload.hw && payload.hw.toUpperCase() !== hwid.toUpperCase()) {
    return {
      ok: false,
      state: emptyLicenseState(`Key is bound to hardware ${payload.hw}.`),
      message: `Key is bound to hardware ${payload.hw}.`,
    };
  }

  const state: KeyLicenseState = {
    activated: true,
    mode: "offline-ed25519",
    keyId: payload.id,
    keyPreview: `VI1.${payload.id}...${sigB64.slice(-6)}`,
    tier: payload.t || "PRO",
    label: payload.l || "Licensed",
    issuedAt: new Date((payload.iat || nowSec) * 1000).toISOString(),
    expiresAt: payload.exp && payload.exp > 0 ? new Date(payload.exp * 1000).toISOString() : null,
    boundHwid: payload.hw || hwid,
    lastVerifiedAt: new Date().toISOString(),
  };

  writeJsonAtomic(getUserDataPath("license.json"), { rawKey: trimmed, state });
  return { ok: true, state, message: `Activated (${state.tier} — ${state.label}).` };
}

async function activateOnlineKey(rawKey: string, hwid: string, serverUrl: string): Promise<ActivateKeyResult> {
  const cleanUrl = serverUrl.trim().replace(/\/+$/, "");
  if (!cleanUrl) {
    return {
      ok: false,
      state: emptyLicenseState("Key Server URL is not configured."),
      message: "Key Server URL is not configured in Settings.",
    };
  }
  try {
    const resp = await fetch(`${cleanUrl}/api/keys/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: rawKey.trim().toUpperCase(), hwid }),
      signal: AbortSignal.timeout(8000),
    });
    const data = (await resp.json()) as {
      ok?: boolean;
      id?: string;
      tier?: string;
      label?: string;
      issuedAt?: string | null;
      expiresAt?: string | null;
      message?: string;
    };
    if (!resp.ok || !data.ok) {
      const msg = data.message || `Key server rejected request (${resp.status})`;
      return { ok: false, state: emptyLicenseState(msg), message: msg };
    }
    const upper = rawKey.trim().toUpperCase();
    const state: KeyLicenseState = {
      activated: true,
      mode: "online-server",
      keyId: data.id || upper.slice(-4),
      keyPreview: `${upper.slice(0, 7)}...${upper.slice(-4)}`,
      tier: data.tier || "PRO",
      label: data.label || "Online License",
      issuedAt: data.issuedAt || null,
      expiresAt: data.expiresAt || null,
      boundHwid: hwid,
      lastVerifiedAt: new Date().toISOString(),
    };
    writeJsonAtomic(getUserDataPath("license.json"), { rawKey: upper, state });
    return { ok: true, state, message: `Activated via server (${state.tier}).` };
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Could not reach key server";
    return { ok: false, state: emptyLicenseState(msg), message: `Key server unreachable: ${msg}` };
  }
}

async function getLicenseState(): Promise<KeyLicenseState> {
  const hwid = await getMachineHwid();
  const stored = readJsonSafe<{ rawKey?: string; state?: KeyLicenseState }>(
    getUserDataPath("license.json"),
    {}
  );
  if (!stored.rawKey || !stored.state?.activated) {
    return emptyLicenseState();
  }
  if (stored.state.mode === "offline-ed25519") {
    const recheck = verifyOfflineEd25519Key(stored.rawKey, hwid);
    return recheck.state;
  }
  if (stored.state.expiresAt && Date.parse(stored.state.expiresAt) < Date.now()) {
    return emptyLicenseState("Activation key has expired.");
  }
  return stored.state;
}

function sendProcessState(state: RunningProcessState): void {
  activeProcessState = state;
  mainWindow?.webContents.send("process:state", state);
}

function emitLog(source: TaskLogEvent["source"], line: string, level: TaskLogEvent["level"] = "info"): void {
  mainWindow?.webContents.send("task:log", {
    source,
    line,
    level,
    timestamp: new Date().toISOString(),
  } satisfies TaskLogEvent);
}

function emitProgress(ev: DownloadProgressEvent): void {
  mainWindow?.webContents.send("download:progress", ev);
}

async function probeVersion(exePath: string): Promise<string | null> {
  if (!fs.existsSync(exePath)) return null;
  try {
    const { stdout } = await execFileAsync(exePath, ["--version"], { timeout: 3000 });
    return stdout.trim().split(/\r?\n/)[0] || null;
  } catch {
    return null;
  }
}

function parseVictoryTomlGameDir(tomlPath: string): string | null {
  try {
    if (!fs.existsSync(tomlPath)) return null;
    const text = fs.readFileSync(tomlPath, "utf8");
    const match = text.match(/^\s*game_dir\s*=\s*['"]([^'"]+)['"]/m);
    return match?.[1] ?? null;
  } catch {
    return null;
  }
}

function collectRecentLogs(dirs: string[]): PackageInspection["recentLogs"] {
  const items: PackageInspection["recentLogs"] = [];
  for (const d of dirs) {
    if (!fs.existsSync(d)) continue;
    try {
      for (const entry of fs.readdirSync(d, { withFileTypes: true })) {
        if (!entry.isFile() || !entry.name.toLowerCase().endsWith(".log")) continue;
        const full = path.join(d, entry.name);
        const st = fs.statSync(full);
        items.push({
          name: entry.name,
          path: full,
          sizeKb: Math.round((st.size / 1024) * 10) / 10,
          modifiedAt: st.mtime.toISOString(),
        });
      }
    } catch {
      // Ignore unreadable directories
    }
  }
  items.sort((a, b) => b.modifiedAt.localeCompare(a.modifiedAt));
  return items.slice(0, 20);
}

async function inspectPackage(rootOverride?: string): Promise<PackageInspection> {
  const cfg = loadConfig();
  const root = rootOverride || cfg.packageRoot;
  const gameExe = cfg.gameExePath && !rootOverride
    ? cfg.gameExePath
    : path.join(root, "game", "game_scarlett_master.exe");

  const maExe = path.join(root, "VIctory-MA", "victory.exe");
  const nextExe = path.join(root, "victory.exe");
  const coolFoxRootExe = path.join(root, "cool_fox", "victory.exe");
  const coolFoxTargetExe = path.join(root, "cool_fox", "target", "release", "victory.exe");
  const coolFoxExe = fs.existsSync(coolFoxRootExe) ? coolFoxRootExe : coolFoxTargetExe;

  const [maVer, nextVer, coolVer] = await Promise.all([
    probeVersion(maExe),
    probeVersion(nextExe),
    probeVersion(coolFoxExe),
  ]);

  let gameSizeGb: number | null = null;
  if (fs.existsSync(gameExe)) {
    const gameDir = path.dirname(gameExe);
    try {
      let total = 0;
      for (const entry of fs.readdirSync(gameDir, { withFileTypes: true })) {
        if (entry.isFile()) {
          total += fs.statSync(path.join(gameDir, entry.name)).size;
        }
      }
      gameSizeGb = Math.round((total / (1024 ** 3)) * 10) / 10;
    } catch {
      gameSizeGb = null;
    }
  }

  const streamlineDir = path.join(root, "nvidia-sdk", "Streamline", "bin", "x64");
  const fidelityFxDir = path.join(root, "fidelityfx");
  const victoryTomlPath = path.join(root, "cool_fox", "victory.toml");

  return {
    packageRoot: root,
    gameExePath: gameExe,
    gameExeExists: fs.existsSync(gameExe),
    gameSizeGb,
    runtimes: {
      victoryMa: { exists: fs.existsSync(maExe), path: maExe, version: maVer },
      victoryNext: { exists: fs.existsSync(nextExe), path: nextExe, version: nextVer },
      coolFox: { exists: fs.existsSync(coolFoxExe), path: coolFoxExe, version: coolVer },
    },
    sdks: {
      streamlineDir,
      streamlineReady: fs.existsSync(path.join(streamlineDir, "sl.interposer.dll")),
      fidelityFxDir,
      fidelityFxReady: fs.existsSync(path.join(fidelityFxDir, "amd_fidelityfx_loader_dx12.dll")),
      d3d12LocalReady:
        fs.existsSync(path.join(root, "D3D12", "D3D12Core.dll")) ||
        fs.existsSync(path.join(root, "cool_fox", "D3D12", "D3D12Core.dll")),
    },
    victoryTomlPath,
    victoryTomlGameDir: parseVictoryTomlGameDir(victoryTomlPath),
    recentLogs: collectRecentLogs([
      path.join(root, "logs"),
      path.join(root, "cool_fox", "logs"),
      path.join(root, "VIctory-MA", "logs"),
    ]),
  };
}

function resolveRuntimeExecutable(root: string, runtime: RuntimeFlavor): string {
  if (runtime === "victory-ma") return path.join(root, "VIctory-MA", "victory.exe");
  if (runtime === "cool-fox") {
    const direct = path.join(root, "cool_fox", "victory.exe");
    const nested = path.join(root, "cool_fox", "target", "release", "victory.exe");
    return fs.existsSync(direct) ? direct : nested;
  }
  return path.join(root, "victory.exe");
}

function parseCustomEnv(text: string): Record<string, string> {
  const out: Record<string, string> = {};
  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const idx = line.indexOf("=");
    if (idx <= 0) continue;
    const key = line.slice(0, idx).trim();
    const val = line.slice(idx + 1).trim();
    if (key) out[key] = val;
  }
  return out;
}

function syncVictoryTomlFile(cfg: LauncherConfig): { ok: boolean; path: string; message: string } {
  const coolFoxDir = path.join(cfg.packageRoot, "cool_fox");
  const tomlPath = path.join(coolFoxDir, "victory.toml");
  if (!fs.existsSync(coolFoxDir)) {
    return { ok: false, path: tomlPath, message: "cool_fox directory does not exist yet." };
  }
  const gameDir = path.dirname(cfg.gameExePath);
  const content = [
    "# Managed by VI Launcher",
    "[paths]",
    `game_dir = '${gameDir}'`,
    "test_titles = []",
    "",
  ].join("\n");
  fs.writeFileSync(tomlPath, content, "utf8");
  return { ok: true, path: tomlPath, message: `Updated ${tomlPath}` };
}

function createWindow(): void {
  const iconCandidate = path.join(__dirname, "..", "build", "icon.png");
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 860,
    minWidth: 1100,
    minHeight: 700,
    frame: false,
    backgroundColor: "#090a0c",
    icon: fs.existsSync(iconCandidate) ? iconCandidate : undefined,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.once("ready-to-show", () => {
    mainWindow?.show();
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, "..", "dist", "index.html"));
  }
}

function registerIpcHandlers(): void {
  ipcMain.handle("window:control", (_, action: "minimize" | "maximize" | "close") => {
    if (!mainWindow) return;
    if (action === "minimize") mainWindow.minimize();
    else if (action === "maximize") {
      if (mainWindow.isMaximized()) mainWindow.unmaximize();
      else mainWindow.maximize();
    } else if (action === "close") mainWindow.close();
  });

  ipcMain.handle("window:isMaximized", () => mainWindow?.isMaximized() ?? false);

  ipcMain.handle("system:hardware", async (): Promise<HardwareProbe> => {
    const hwid = await getMachineHwid();
    let gpus: HardwareProbe["gpus"] = [];
    let osName = `Windows ${os.release()}`;
    let osBuild = os.release();
    if (process.platform === "win32") {
      try {
        const ps = [
          "$os = Get-CimInstance Win32_OperatingSystem | Select-Object Caption, BuildNumber;",
          "$gpus = Get-CimInstance Win32_VideoController | Select-Object Name, AdapterRAM, DriverVersion;",
          "@{ os = $os; gpus = @($gpus) } | ConvertTo-Json -Compress",
        ].join(" ");
        const { stdout } = await execFileAsync(
          "powershell",
          ["-NoProfile", "-Command", ps],
          { timeout: 6000 }
        );
        const parsed = JSON.parse(stdout) as {
          os?: { Caption?: string; BuildNumber?: string };
          gpus?: Array<{ Name?: string; AdapterRAM?: number; DriverVersion?: string }>;
        };
        if (parsed.os?.Caption) osName = parsed.os.Caption.trim();
        if (parsed.os?.BuildNumber) osBuild = parsed.os.BuildNumber;
        if (Array.isArray(parsed.gpus)) {
          gpus = parsed.gpus.map((g) => ({
            name: g.Name || "Unknown GPU",
            vramGb: g.AdapterRAM ? Math.round((g.AdapterRAM / 1024 ** 3) * 10) / 10 : null,
            driver: g.DriverVersion || "N/A",
          }));
        }
      } catch {
        // Ignore PowerShell WMI failures
      }
    }
    return {
      osName,
      osBuild,
      cpuName: os.cpus()[0]?.model?.trim() || "x64 Processor",
      ramGb: Math.round((os.totalmem() / 1024 ** 3) * 10) / 10,
      gpus,
      machineHwid: hwid,
    };
  });

  ipcMain.handle("config:get", () => loadConfig());
  ipcMain.handle("config:save", (_, partial: Partial<LauncherConfig>) => saveConfig(partial));
  ipcMain.handle("package:inspect", (_, rootOverride?: string) => inspectPackage(rootOverride));

  ipcMain.handle("dialog:pickFolder", async (_, title?: string) => {
    if (!mainWindow) return null;
    const res = await dialog.showOpenDialog(mainWindow, {
      title: title || "Select Folder",
      properties: ["openDirectory"],
    });
    return res.canceled ? null : res.filePaths[0] ?? null;
  });

  ipcMain.handle(
    "dialog:pickFile",
    async (_, title?: string, filterName = "Executables", extensions = ["exe"]) => {
      if (!mainWindow) return null;
      const res = await dialog.showOpenDialog(mainWindow, {
        title: title || "Select File",
        properties: ["openFile"],
        filters: [{ name: filterName, extensions }],
      });
      return res.canceled ? null : res.filePaths[0] ?? null;
    }
  );

  ipcMain.handle("shell:openPath", async (_, targetPath: string) => {
    if (fs.existsSync(targetPath)) {
      await shell.openPath(targetPath);
    }
  });

  ipcMain.handle("logs:readTail", async (_, filePath: string, maxLines = 180) => {
    try {
      if (!fs.existsSync(filePath)) return "";
      const text = fs.readFileSync(filePath, "utf8");
      const lines = text.split(/\r?\n/);
      return lines.slice(-maxLines).join("\n");
    } catch (err) {
      return err instanceof Error ? err.message : "Failed to read log file";
    }
  });

  ipcMain.handle("stats:get", () => loadStats());
  ipcMain.handle("keys:state", () => getLicenseState());

  ipcMain.handle("keys:activate", async (_, rawKey: string): Promise<ActivateKeyResult> => {
    const trimmed = String(rawKey || "").trim();
    if (!trimmed) {
      return { ok: false, state: emptyLicenseState("Enter an activation key."), message: "Enter an activation key." };
    }
    const hwid = await getMachineHwid();
    if (trimmed.startsWith("VI1.")) {
      return verifyOfflineEd25519Key(trimmed, hwid);
    }
    const cfg = loadConfig();
    return activateOnlineKey(trimmed, hwid, cfg.keyServerUrl);
  });

  ipcMain.handle("keys:deactivate", async () => {
    const hwid = await getMachineHwid();
    const cfg = loadConfig();
    const stored = readJsonSafe<{ rawKey?: string; state?: KeyLicenseState }>(
      getUserDataPath("license.json"),
      {}
    );
    if (stored.state?.mode === "online-server" && stored.rawKey && cfg.keyServerUrl) {
      try {
        await fetch(`${cfg.keyServerUrl.replace(/\/+$/, "")}/api/keys/deactivate`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ key: stored.rawKey, hwid }),
          signal: AbortSignal.timeout(4000),
        });
      } catch {
        // Clear local license even if server is offline
      }
    }
    try {
      fs.unlinkSync(getUserDataPath("license.json"));
    } catch {
      // Ignore missing file
    }
    return emptyLicenseState();
  });

  ipcMain.handle("releases:coolFox", async (): Promise<GitHubReleaseInfo[]> => {
    const cfg = loadConfig();
    const repo = (cfg.coolFoxRepo || "DoubleGhosty/cool_fox").trim();
    const resp = await fetch(`https://api.github.com/repos/${repo}/releases?per_page=5`, {
      headers: {
        "User-Agent": "VI-Launcher/1.0",
        Accept: "application/vnd.github+json",
      },
      signal: AbortSignal.timeout(12000),
    });
    if (!resp.ok) {
      throw new Error(`GitHub API returned ${resp.status}`);
    }
    const raw = (await resp.json()) as Array<{
      tag_name: string;
      name: string;
      published_at: string;
      html_url: string;
      body: string;
      assets: Array<{ name: string; size: number; browser_download_url: string }>;
    }>;
    return raw.map((r) => ({
      tagName: r.tag_name,
      name: r.name || r.tag_name,
      publishedAt: r.published_at,
      htmlUrl: r.html_url,
      body: r.body || "",
      assets: (r.assets || []).map((a) => ({
        name: a.name,
        size: a.size,
        downloadUrl: a.browser_download_url,
      })),
    }));
  });

  ipcMain.handle(
    "releases:installCoolFox",
    async (_, zipUrl: string, shaUrl: string | null, tagName: string) => {
      const cfg = loadConfig();
      const targetDir = path.join(cfg.packageRoot, "cool_fox");
      const tempDir = path.join(app.getPath("temp"), "vi-launcher-dl");
      fs.mkdirSync(tempDir, { recursive: true });
      fs.mkdirSync(targetDir, { recursive: true });
      const zipPath = path.join(tempDir, `cool_fox-${tagName}.zip`);

      emitLog("download", `Downloading cool_fox ${tagName} from GitHub Releases...`);
      const resp = await fetch(zipUrl, {
        headers: { "User-Agent": "VI-Launcher/1.0" },
        signal: AbortSignal.timeout(180000),
      });
      if (!resp.ok || !resp.body) {
        throw new Error(`Download failed (${resp.status})`);
      }

      const totalBytes = Number(resp.headers.get("content-length") || 0);
      let receivedBytes = 0;
      const writer = fs.createWriteStream(zipPath);
      const reader = Readable.fromWeb(resp.body as never);

      reader.on("data", (chunk: Buffer) => {
        receivedBytes += chunk.length;
        const percent = totalBytes > 0 ? Math.min(100, Math.round((receivedBytes / totalBytes) * 100)) : 0;
        emitProgress({
          id: "cool-fox",
          label: `cool_fox ${tagName}`,
          receivedBytes,
          totalBytes,
          percent,
          status: "downloading",
        });
      });

      await pipeline(reader, writer);

      if (shaUrl) {
        emitProgress({
          id: "cool-fox",
          label: `cool_fox ${tagName}`,
          receivedBytes,
          totalBytes,
          percent: 100,
          status: "verifying",
          message: "Verifying SHA-256 checksum...",
        });
        const shaResp = await fetch(shaUrl, { headers: { "User-Agent": "VI-Launcher/1.0" } });
        if (shaResp.ok) {
          const shaText = await shaResp.text();
          const expected = shaText.trim().split(/\s+/)[0]?.toLowerCase();
          const actual = crypto.createHash("sha256").update(fs.readFileSync(zipPath)).digest("hex").toLowerCase();
          if (expected && expected.length === 64 && expected !== actual) {
            emitProgress({
              id: "cool-fox",
              label: `cool_fox ${tagName}`,
              receivedBytes,
              totalBytes,
              percent: 0,
              status: "error",
              message: "SHA-256 verification failed!",
            });
            throw new Error(`Checksum mismatch: expected ${expected}, got ${actual}`);
          }
          emitLog("download", `SHA-256 verified (${actual.slice(0, 16)}...)`);
        }
      }

      emitProgress({
        id: "cool-fox",
        label: `cool_fox ${tagName}`,
        receivedBytes,
        totalBytes,
        percent: 100,
        status: "extracting",
        message: "Extracting archive into cool_fox/...",
      });

      await execFileAsync(
        "powershell",
        [
          "-NoProfile",
          "-Command",
          `Expand-Archive -LiteralPath '${zipPath.replace(/'/g, "''")}' -DestinationPath '${targetDir.replace(/'/g, "''")}' -Force`,
        ],
        { timeout: 120000 }
      );

      const nestedExe = path.join(targetDir, "target", "release", "victory.exe");
      const topExe = path.join(targetDir, "victory.exe");
      if (fs.existsSync(nestedExe)) {
        fs.copyFileSync(nestedExe, topExe);
      }

      syncVictoryTomlFile(cfg);

      emitProgress({
        id: "cool-fox",
        label: `cool_fox ${tagName}`,
        receivedBytes,
        totalBytes,
        percent: 100,
        status: "done",
        message: "Installed and ready.",
      });
      emitLog("download", `Installed cool_fox ${tagName} into ${targetDir}`);
      return { ok: true, installedDir: targetDir, message: `Installed cool_fox ${tagName}` };
    }
  );

  ipcMain.handle(
    "victory:utility",
    async (
      _,
      runtime: RuntimeFlavor,
      subcommand:
        | "get-dlss"
        | "get-fsr"
        | "get-d3d12"
        | "get-mfg"
        | "preload"
        | "clear-shaders"
        | "upscaler-check"
        | "config"
    ) => {
      if (activeChild) {
        return { ok: false, code: null };
      }
      const cfg = loadConfig();
      const exe = resolveRuntimeExecutable(cfg.packageRoot, runtime);
      if (!fs.existsSync(exe)) {
        emitLog("task", `Runtime not found: ${exe}`, "error");
        return { ok: false, code: -1 };
      }

      const args: string[] = [subcommand];
      if (subcommand === "preload" && fs.existsSync(cfg.gameExePath)) {
        args.push(cfg.gameExePath);
      }

      const env: NodeJS.ProcessEnv = {
        ...process.env,
        VICTORY_GAME_DIR: path.dirname(cfg.gameExePath),
        VICTORY_STREAMLINE_DIR: path.join(cfg.packageRoot, "nvidia-sdk", "Streamline", "bin", "x64"),
        VICTORY_FIDELITYFX_DIR: path.join(cfg.packageRoot, "fidelityfx"),
      };

      emitLog("task", `Running ${path.basename(exe)} ${args.join(" ")}`);
      return await new Promise<{ ok: boolean; code: number | null }>((resolve) => {
        const child = spawn(exe, args, { cwd: path.dirname(exe), env });
        activeChild = child;
        sendProcessState({
          running: true,
          kind: "task",
          label: `victory.exe ${subcommand}`,
          pid: child.pid ?? null,
          startedAt: new Date().toISOString(),
        });

        child.stdout?.on("data", (buf: Buffer) => {
          for (const line of buf.toString("utf8").split(/\r?\n/)) {
            if (line.trim()) emitLog("task", line);
          }
        });
        child.stderr?.on("data", (buf: Buffer) => {
          for (const line of buf.toString("utf8").split(/\r?\n/)) {
            if (line.trim()) emitLog("task", line, "warn");
          }
        });
        child.on("close", (code) => {
          activeChild = null;
          sendProcessState({ running: false, kind: null, label: null, pid: null, startedAt: null });
          emitLog("task", `Task ${subcommand} exited with code ${code ?? 0}`, code === 0 ? "info" : "error");
          resolve({ ok: code === 0, code });
        });
      });
    }
  );

  ipcMain.handle("config:syncVictoryToml", () => syncVictoryTomlFile(loadConfig()));

  ipcMain.handle("process:state", () => activeProcessState);

  ipcMain.handle("process:stop", async () => {
    if (!activeChild || !activeChild.pid) return { ok: false };
    try {
      if (process.platform === "win32") {
        await execFileAsync("taskkill", ["/PID", String(activeChild.pid), "/T", "/F"]);
      } else {
        activeChild.kill("SIGTERM");
      }
      return { ok: true };
    } catch {
      return { ok: false };
    }
  });

  ipcMain.handle("game:launch", async () => {
    if (activeChild) {
      return { ok: false, message: "A process is already running." };
    }
    const cfg = loadConfig();
    if (cfg.requireKeyGate) {
      const lic = await getLicenseState();
      if (!lic.activated) {
        return { ok: false, message: "License key required before launching." };
      }
    }

    const profile = LAUNCH_PROFILES.find((p) => p.id === cfg.selectedProfileId) ?? LAUNCH_PROFILES[0];
    const exe = resolveRuntimeExecutable(cfg.packageRoot, profile.runtime);
    if (!fs.existsSync(exe)) {
      return { ok: false, message: `Runtime binary missing: ${exe}` };
    }
    if (!fs.existsSync(cfg.gameExePath)) {
      return { ok: false, message: `Game executable missing: ${cfg.gameExePath}` };
    }

    const env: NodeJS.ProcessEnv = {
      ...process.env,
      VICTORY_GAME_DIR: path.dirname(cfg.gameExePath),
      VICTORY_STREAMLINE_DIR: path.join(cfg.packageRoot, "nvidia-sdk", "Streamline", "bin", "x64"),
      VICTORY_FIDELITYFX_DIR: path.join(cfg.packageRoot, "fidelityfx"),
      ...profile.envOverrides,
      ...parseCustomEnv(cfg.customEnvText),
    };

    if (cfg.menuVendor !== "auto") {
      env.VICTORY_MENU_VENDOR = cfg.menuVendor;
    }

    let args: string[];
    if (profile.runtime === "cool-fox") {
      syncVictoryTomlFile(cfg);
      if (!env.VICTORY_LOG_DIR) {
        env.VICTORY_LOG_DIR = path.join(cfg.packageRoot, "cool_fox", "logs");
      }
      if (!env.VICTORY_CACHE_DIR) {
        env.VICTORY_CACHE_DIR = path.join(
          process.env.LOCALAPPDATA || path.join(os.homedir(), "AppData", "Local"),
          "VIctory",
          "cache-pareto"
        );
      }
      args = ["run", cfg.gameExePath, "--console", cfg.consoleMode, "--execute"];
    } else {
      args = ["play"];
      if (cfg.consoleMode === "series-s") args.push("--series-s");
      args.push("--res", cfg.resolution);
      args.push("--dlss", cfg.dlss);
      args.push("--fg-type", cfg.frameGenType);
      if (cfg.frameGenMultiplier >= 2) {
        args.push("--framegen", String(cfg.frameGenMultiplier));
      }
      args.push("--fps", String(cfg.fpsCap));
      for (const [k, v] of Object.entries(profile.envOverrides)) {
        args.push("--set", `${k}=${v}`);
      }
      args.push(cfg.gameExePath);
    }

    const startMs = Date.now();
    emitLog("game", `Launching ${profile.name} (${path.basename(exe)} ${args.join(" ")})`);

    const child = spawn(exe, args, {
      cwd: path.dirname(exe),
      env,
      detached: false,
    });
    activeChild = child;

    const stats = loadStats();
    stats.launchCount += 1;
    stats.lastPlayedAt = new Date().toISOString();
    stats.lastProfileId = profile.id;
    saveStats(stats);

    sendProcessState({
      running: true,
      kind: "game",
      label: profile.name,
      pid: child.pid ?? null,
      startedAt: stats.lastPlayedAt,
    });

    child.stdout?.on("data", (buf: Buffer) => {
      for (const line of buf.toString("utf8").split(/\r?\n/)) {
        if (line.trim()) emitLog("game", line);
      }
    });
    child.stderr?.on("data", (buf: Buffer) => {
      for (const line of buf.toString("utf8").split(/\r?\n/)) {
        if (line.trim()) emitLog("game", line, "warn");
      }
    });

    child.on("close", (code) => {
      const elapsedSec = Math.max(0, Math.round((Date.now() - startMs) / 1000));
      const updated = loadStats();
      updated.totalPlaySeconds += elapsedSec;
      updated.lastExitCode = code;
      saveStats(updated);

      activeChild = null;
      sendProcessState({ running: false, kind: null, label: null, pid: null, startedAt: null });
      emitLog("game", `Game session ended after ${elapsedSec}s (exit code ${code ?? 0}).`);
    });

    return { ok: true, pid: child.pid, message: `Launched ${profile.name}` };
  });
}

app.whenReady().then(() => {
  registerIpcHandlers();
  createWindow();
  app.on("activate", () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on("window-all-closed", () => {
  if (process.platform !== "darwin") app.quit();
});
