export type NavTab =
  | "home"
  | "library"
  | "gta6"
  | "downloads"
  | "keys"
  | "settings";

export type RuntimeFlavor = "victory-ma" | "victory-next" | "cool-fox";

export type ConsoleMode = "series-x" | "series-s";

export type ResolutionPreset = "1080to1440" | "1440" | "4k";

export type DlssPreset =
  | "quality"
  | "dlaa"
  | "balanced"
  | "performance"
  | "ultraperformance"
  | "off";

export type FrameGenType = "auto" | "dlss" | "fsr" | "fsr4";

export type MenuVendor = "auto" | "nvidia" | "amd";

export interface LaunchProfile {
  id: string;
  name: string;
  subtitle: string;
  runtime: RuntimeFlavor;
  badge: string;
  description: string;
  consoleMode: ConsoleMode;
  resolution: ResolutionPreset;
  dlss: DlssPreset;
  frameGenType: FrameGenType;
  frameGenMultiplier: number; // 0 = off, 2..6 = enabled
  fpsCap: number; // 30, 60, 120, 1000
  menuVendor: MenuVendor;
  scriptHint?: string;
  envOverrides: Record<string, string>;
}

export interface LauncherConfig {
  packageRoot: string;
  gameExePath: string;
  selectedProfileId: string;
  consoleMode: ConsoleMode;
  resolution: ResolutionPreset;
  dlss: DlssPreset;
  frameGenType: FrameGenType;
  frameGenMultiplier: number;
  fpsCap: number;
  menuVendor: MenuVendor;
  customEnvText: string;
  keyServerUrl: string;
  requireKeyGate: boolean;
  heroImageId: string;
  coolFoxRepo: string;
  launcherUpdateRepo: string;
}

export interface KeyLicenseState {
  activated: boolean;
  mode: "offline-ed25519" | "online-server" | "none";
  keyId: string;
  keyPreview: string;
  tier: string;
  label: string;
  issuedAt: string | null;
  expiresAt: string | null;
  boundHwid: string | null;
  lastVerifiedAt: string | null;
  error?: string;
}

export interface HardwareProbe {
  osName: string;
  osBuild: string;
  cpuName: string;
  ramGb: number;
  gpus: Array<{ name: string; vramGb: number | null; driver: string }>;
  machineHwid: string;
}

export interface PackageInspection {
  packageRoot: string;
  gameExePath: string;
  gameExeExists: boolean;
  gameSizeGb: number | null;
  runtimes: {
    victoryMa: { exists: boolean; path: string; version: string | null };
    victoryNext: { exists: boolean; path: string; version: string | null };
    coolFox: { exists: boolean; path: string; version: string | null };
  };
  sdks: {
    streamlineDir: string;
    streamlineReady: boolean;
    fidelityFxDir: string;
    fidelityFxReady: boolean;
    d3d12LocalReady: boolean;
  };
  victoryTomlPath: string;
  victoryTomlGameDir: string | null;
  recentLogs: Array<{
    name: string;
    path: string;
    sizeKb: number;
    modifiedAt: string;
  }>;
}

export interface GitHubReleaseAsset {
  name: string;
  size: number;
  downloadUrl: string;
}

export interface GitHubReleaseInfo {
  tagName: string;
  name: string;
  publishedAt: string;
  htmlUrl: string;
  body: string;
  assets: GitHubReleaseAsset[];
}

export interface SessionStats {
  totalPlaySeconds: number;
  launchCount: number;
  lastPlayedAt: string | null;
  lastExitCode: number | null;
  lastProfileId: string | null;
}

export interface RunningProcessState {
  running: boolean;
  kind: "game" | "task" | null;
  label: string | null;
  pid: number | null;
  startedAt: string | null;
}

export interface TaskLogEvent {
  source: "game" | "task" | "download";
  line: string;
  level: "info" | "warn" | "error";
  timestamp: string;
}

export interface DownloadProgressEvent {
  id: string;
  label: string;
  receivedBytes: number;
  totalBytes: number;
  percent: number;
  status: "downloading" | "verifying" | "extracting" | "done" | "error";
  message?: string;
}

export interface ActivateKeyResult {
  ok: boolean;
  state: KeyLicenseState;
  message: string;
}

export interface ViLauncherApi {
  windowControl: (action: "minimize" | "maximize" | "close") => Promise<void>;
  isMaximized: () => Promise<boolean>;
  getHardware: () => Promise<HardwareProbe>;
  getConfig: () => Promise<LauncherConfig>;
  saveConfig: (partial: Partial<LauncherConfig>) => Promise<LauncherConfig>;
  inspectPackage: (rootOverride?: string) => Promise<PackageInspection>;
  pickFolder: (title?: string) => Promise<string | null>;
  pickFile: (title?: string, filterName?: string, extensions?: string[]) => Promise<string | null>;
  openPath: (targetPath: string) => Promise<void>;
  readLogTail: (filePath: string, maxLines?: number) => Promise<string>;
  getStats: () => Promise<SessionStats>;
  getLicenseState: () => Promise<KeyLicenseState>;
  activateKey: (rawKey: string) => Promise<ActivateKeyResult>;
  deactivateKey: () => Promise<KeyLicenseState>;
  checkCoolFoxReleases: () => Promise<GitHubReleaseInfo[]>;
  installCoolFoxRelease: (
    zipUrl: string,
    shaUrl: string | null,
    tagName: string
  ) => Promise<{ ok: boolean; installedDir: string; message: string }>;
  runVictoryUtility: (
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
  ) => Promise<{ ok: boolean; code: number | null }>;
  launchGame: () => Promise<{ ok: boolean; pid?: number; message: string }>;
  stopActiveProcess: () => Promise<{ ok: boolean }>;
  getProcessState: () => Promise<RunningProcessState>;
  syncVictoryToml: () => Promise<{ ok: boolean; path: string; message: string }>;
  onProcessState: (cb: (state: RunningProcessState) => void) => () => void;
  onLogLine: (cb: (ev: TaskLogEvent) => void) => () => void;
  onDownloadProgress: (cb: (ev: DownloadProgressEvent) => void) => () => void;
}

declare global {
  interface Window {
    viLauncher: ViLauncherApi;
  }
}
