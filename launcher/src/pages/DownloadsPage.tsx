import { useState } from "react";
import {
  CheckCircle2,
  Cpu,
  Download,
  FolderSearch,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Trash2,
} from "lucide-react";
import type {
  DownloadProgressEvent,
  GitHubReleaseInfo,
  LauncherConfig,
  PackageInspection,
  RunningProcessState,
  RuntimeFlavor,
  TaskLogEvent,
} from "../types/launcher";

interface DownloadsPageProps {
  config: LauncherConfig;
  pkg: PackageInspection | null;
  processState: RunningProcessState;
  downloadProgress: DownloadProgressEvent | null;
  liveLogs: TaskLogEvent[];
  onRefreshPackage: () => Promise<void>;
  onUpdateConfig: (partial: Partial<LauncherConfig>) => Promise<void>;
}

export function DownloadsPage({
  config,
  pkg,
  processState,
  downloadProgress,
  liveLogs,
  onRefreshPackage,
  onUpdateConfig,
}: DownloadsPageProps) {
  const [releases, setReleases] = useState<GitHubReleaseInfo[]>([]);
  const [checkingReleases, setCheckingReleases] = useState(false);
  const [releaseError, setReleaseError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [selectedRuntime, setSelectedRuntime] = useState<RuntimeFlavor>("victory-next");

  async function handleCheckReleases() {
    setCheckingReleases(true);
    setReleaseError(null);
    try {
      const list = await window.viLauncher.checkCoolFoxReleases();
      setReleases(list);
    } catch (err) {
      setReleaseError(err instanceof Error ? err.message : "Failed to fetch GitHub Releases");
    } finally {
      setCheckingReleases(false);
    }
  }

  async function handleInstallRelease(rel: GitHubReleaseInfo) {
    const zipAsset = rel.assets.find((a) => a.name.toLowerCase().endsWith(".zip"));
    const shaAsset = rel.assets.find((a) => a.name.toLowerCase().endsWith(".sha256"));
    if (!zipAsset) {
      setReleaseError(`Release ${rel.tagName} has no .zip asset.`);
      return;
    }
    setReleaseError(null);
    setStatusMessage(null);
    try {
      const res = await window.viLauncher.installCoolFoxRelease(
        zipAsset.downloadUrl,
        shaAsset?.downloadUrl ?? null,
        rel.tagName
      );
      setStatusMessage(res.message);
      await onRefreshPackage();
    } catch (err) {
      setReleaseError(err instanceof Error ? err.message : "Install failed");
    }
  }

  async function handleRunUtility(
    subcommand: "get-dlss" | "get-fsr" | "get-d3d12" | "get-mfg" | "preload" | "clear-shaders"
  ) {
    setStatusMessage(null);
    const res = await window.viLauncher.runVictoryUtility(selectedRuntime, subcommand);
    setStatusMessage(
      res.ok
        ? `Completed ${subcommand} successfully.`
        : `Command ${subcommand} exited with code ${res.code ?? -1}.`
    );
    await onRefreshPackage();
  }

  async function handleLocatePackageRoot() {
    const picked = await window.viLauncher.pickFolder("Select GTA6 Portable Root Folder");
    if (!picked) return;
    await onUpdateConfig({
      packageRoot: picked,
      gameExePath: `${picked}\\game\\game_scarlett_master.exe`,
    });
    await onRefreshPackage();
  }

  const sdkTasks = [
    {
      id: "get-dlss" as const,
      title: "NVIDIA DLSS & Frame Gen",
      desc: "Downloads Streamline / DLSS / FG DLLs (~70 MB) directly via victory.exe get-dlss.",
      ready: !!pkg?.sdks.streamlineReady,
    },
    {
      id: "get-fsr" as const,
      title: "AMD FidelityFX FSR 3",
      desc: "Downloads AMD FSR 3 frame generation DLLs (~30 MB) via victory.exe get-fsr.",
      ready: !!pkg?.sdks.fidelityFxReady,
    },
    {
      id: "get-d3d12" as const,
      title: "D3D12Core.dll (Win10)",
      desc: "Fetches Microsoft D3D12 Agility SDK (~22 MB) from NuGet for Windows 10 systems.",
      ready: !!pkg?.sdks.d3d12LocalReady,
    },
    {
      id: "get-mfg" as const,
      title: "MFG Unlocker (RTX 20/30)",
      desc: "Fetches MFG Unlocker (~5 MB) for frame generation support on older RTX GPUs.",
      ready: false,
    },
  ];

  return (
    <div className="page-pad" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Downloads & Runtime Setup</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-secondary)" }}>
          One-click runtime updates, SHA-256 verified cool_fox installation, GPU SDKs, and shader
          pre-warming
        </p>
      </div>

      {/* Local Title Verification */}
      <div className="card">
        <div className="card-title">
          <span>Local Title Package Status</span>
          <span className={`pill ${pkg?.gameExeExists ? "ok" : "warn"}`}>
            {pkg?.gameExeExists ? `Ready (${pkg.gameSizeGb ?? "?"} GB)` : "Needs Local Path"}
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap" }}>
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)" }}>
            Package Root: <code className="mono" style={{ color: "var(--text-primary)" }}>{config.packageRoot}</code>
            <div style={{ marginTop: 4, fontSize: 11.5, color: "var(--text-muted)" }}>
              Point this to your local GTA6 portable directory containing{" "}
              <code className="mono">game\game_scarlett_master.exe</code>.
            </div>
          </div>
          <button type="button" className="btn btn-sm" onClick={handleLocatePackageRoot}>
            <FolderSearch size={14} />
            <span>Locate Local Folder</span>
          </button>
        </div>
      </div>

      {/* cool_fox GitHub Releases Downloader */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Download size={15} />
            <span>cool_fox Runtime Updater ({config.coolFoxRepo})</span>
          </span>
          <button
            type="button"
            className="btn btn-sm btn-primary"
            onClick={handleCheckReleases}
            disabled={checkingReleases}
          >
            <RefreshCw size={13} />
            <span>{checkingReleases ? "Checking GitHub..." : "Check GitHub Releases"}</span>
          </button>
        </div>

        <div style={{ fontSize: 12.5, color: "var(--text-secondary)", marginBottom: 12 }}>
          Installed version:{" "}
          <strong style={{ color: "var(--text-primary)" }}>
            {pkg?.runtimes.coolFox.exists ? pkg.runtimes.coolFox.version || "Present" : "Not installed"}
          </strong>
          {downloadProgress && (
            <div
              style={{
                marginTop: 10,
                padding: 10,
                borderRadius: 8,
                background: "#101217",
                border: "1px solid var(--border-subtle)",
              }}
            >
              <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, marginBottom: 6 }}>
                <span>
                  {downloadProgress.label} — {downloadProgress.message || downloadProgress.status}
                </span>
                <strong>{downloadProgress.percent}%</strong>
              </div>
              <div style={{ height: 7, borderRadius: 999, background: "#1f242e", overflow: "hidden" }}>
                <div
                  style={{
                    width: `${downloadProgress.percent}%`,
                    height: "100%",
                    background: "#e5e7eb",
                    transition: "width 0.15s ease",
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {releaseError && (
          <div style={{ color: "#fca5a5", fontSize: 12.5, marginBottom: 10 }}>{releaseError}</div>
        )}
        {statusMessage && (
          <div style={{ color: "#86efac", fontSize: 12.5, marginBottom: 10 }}>{statusMessage}</div>
        )}

        {releases.length > 0 && (
          <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
            {releases.map((rel) => {
              const zip = rel.assets.find((a) => a.name.toLowerCase().endsWith(".zip"));
              const hasSha = rel.assets.some((a) => a.name.toLowerCase().endsWith(".sha256"));
              return (
                <div
                  key={rel.tagName}
                  style={{
                    padding: 12,
                    borderRadius: 9,
                    background: "#111419",
                    border: "1px solid var(--border-subtle)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 12,
                  }}
                >
                  <div>
                    <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                      <strong style={{ fontSize: 14 }}>{rel.name}</strong>
                      <span className="pill">{rel.tagName}</span>
                      {hasSha && (
                        <span className="pill ok">
                          <ShieldCheck size={11} />
                          <span>SHA-256</span>
                        </span>
                      )}
                    </div>
                    <div style={{ fontSize: 12, color: "var(--text-muted)", marginTop: 4 }}>
                      Published {new Date(rel.publishedAt).toLocaleString()}
                      {zip ? ` · ${zip.name} (${(zip.size / (1024 * 1024)).toFixed(1)} MB)` : ""}
                    </div>
                  </div>
                  <button
                    type="button"
                    className="btn btn-sm btn-primary"
                    disabled={!zip || processState.running}
                    onClick={() => handleInstallRelease(rel)}
                  >
                    <Download size={13} />
                    <span>Download & Install</span>
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* SDK Fetchers & Shader Cache */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
            <Cpu size={15} />
            <span>GPU SDKs & Shader Pre-Warming</span>
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span style={{ fontSize: 12, color: "var(--text-muted)" }}>Runner:</span>
            <select
              className="select-dark"
              style={{ height: 30, fontSize: 12 }}
              value={selectedRuntime}
              onChange={(e) => setSelectedRuntime(e.target.value as RuntimeFlavor)}
            >
              <option value="victory-next">VIctory-NVIDIA-Next</option>
              <option value="victory-ma">VIctory-MA</option>
              <option value="cool-fox">cool_fox</option>
            </select>
          </div>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
            gap: 10,
            marginBottom: 14,
          }}
        >
          {sdkTasks.map((task) => (
            <div
              key={task.id}
              style={{
                padding: 12,
                borderRadius: 9,
                background: "#111419",
                border: "1px solid var(--border-subtle)",
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div>
                <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                  <strong style={{ fontSize: 13 }}>{task.title}</strong>
                  {task.ready && (
                    <span className="pill ok">
                      <CheckCircle2 size={11} />
                      <span>Ready</span>
                    </span>
                  )}
                </div>
                <p style={{ margin: "6px 0 0", fontSize: 12, color: "var(--text-secondary)", lineHeight: 1.4 }}>
                  {task.desc}
                </p>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                disabled={processState.running}
                onClick={() => handleRunUtility(task.id)}
              >
                <Download size={13} />
                <span>Fetch via victory.exe</span>
              </button>
            </div>
          ))}
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <button
            type="button"
            className="btn"
            disabled={processState.running}
            onClick={() => handleRunUtility("preload")}
          >
            <span>Preload & Compile Shaders</span>
          </button>
          <button
            type="button"
            className="btn btn-danger"
            disabled={processState.running}
            onClick={() => handleRunUtility("clear-shaders")}
          >
            <Trash2 size={14} />
            <span>Clear Shader Cache</span>
          </button>
        </div>
      </div>

      {/* Live Output Console */}
      <div className="card">
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Terminal size={14} />
            <span>Task & Download Output</span>
          </span>
        </div>
        <pre className="console-log-box">
          {liveLogs.length > 0
            ? liveLogs
                .slice(-100)
                .map((l) => `[${new Date(l.timestamp).toLocaleTimeString()}] [${l.source}] ${l.line}`)
                .join("\n")
            : "Waiting for download or runtime task..."}
        </pre>
      </div>
    </div>
  );
}
