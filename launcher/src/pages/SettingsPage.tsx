import { useState } from "react";
import { Activity, FolderOpen, RefreshCw, Save } from "lucide-react";
import { GTA_HERO_BACKGROUNDS } from "../data/media";
import { LAUNCH_PROFILES } from "../data/profiles";
import type {
  ConsoleMode,
  DlssPreset,
  FrameGenType,
  HardwareProbe,
  LauncherConfig,
  MenuVendor,
  PackageInspection,
  ResolutionPreset,
  RunningProcessState,
} from "../types/launcher";

interface SettingsPageProps {
  config: LauncherConfig;
  pkg: PackageInspection | null;
  hw: HardwareProbe | null;
  processState: RunningProcessState;
  onUpdateConfig: (partial: Partial<LauncherConfig>) => Promise<void>;
  onSelectProfile: (profileId: string) => void;
  onRefreshPackage: () => Promise<void>;
}

export function SettingsPage({
  config,
  pkg,
  hw,
  processState,
  onUpdateConfig,
  onSelectProfile,
  onRefreshPackage,
}: SettingsPageProps) {
  const [customEnvDraft, setCustomEnvDraft] = useState(config.customEnvText);
  const [coolFoxRepoDraft, setCoolFoxRepoDraft] = useState(config.coolFoxRepo);
  const [tomlMsg, setTomlMsg] = useState<string | null>(null);

  async function pickPackageRoot() {
    const dir = await window.viLauncher.pickFolder("Select GTA6 Package Directory");
    if (!dir) return;
    await onUpdateConfig({
      packageRoot: dir,
      gameExePath: `${dir}\\game\\game_scarlett_master.exe`,
    });
    await onRefreshPackage();
  }

  async function pickGameExe() {
    const file = await window.viLauncher.pickFile(
      "Select game_scarlett_master.exe",
      "Xbox Series Executable",
      ["exe"]
    );
    if (!file) return;
    await onUpdateConfig({ gameExePath: file });
    await onRefreshPackage();
  }

  async function handleSyncToml() {
    const res = await window.viLauncher.syncVictoryToml();
    setTomlMsg(res.message);
    await onRefreshPackage();
  }

  return (
    <div className="page-pad" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Settings & Diagnostics</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-secondary)" }}>
          Configure local paths, rendering options, custom environment switches, and launcher
          appearance
        </p>
      </div>

      {/* Paths */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="card-title">
          <span>Local Package & Executable Paths</span>
          <button type="button" className="btn btn-sm" onClick={handleSyncToml}>
            <RefreshCw size={13} />
            <span>Sync victory.toml</span>
          </button>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Package Root</label>
          <div style={{ display: "flex", gap: 8 }}>
            <input className="input-dark mono" style={{ flex: 1 }} value={config.packageRoot} readOnly />
            <button type="button" className="btn btn-sm" onClick={pickPackageRoot}>
              <FolderOpen size={13} />
              <span>Browse</span>
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            Title Executable (game_scarlett_master.exe)
          </label>
          <div style={{ display: "flex", gap: 8 }}>
            <input className="input-dark mono" style={{ flex: 1 }} value={config.gameExePath} readOnly />
            <button type="button" className="btn btn-sm" onClick={pickGameExe}>
              <FolderOpen size={13} />
              <span>Browse</span>
            </button>
          </div>
        </div>

        {tomlMsg && <div style={{ fontSize: 12, color: "var(--status-ok)" }}>{tomlMsg}</div>}
        {pkg?.victoryTomlGameDir && (
          <div style={{ fontSize: 11.5, color: "var(--text-muted)" }}>
            cool_fox/victory.toml game_dir: <code className="mono">{pkg.victoryTomlGameDir}</code>
          </div>
        )}
      </div>

      {/* Graphics & Runtime Options */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 14 }}>
        <div className="card-title">
          <span>Graphics, Upscaling & Frame Generation</span>
        </div>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(210px, 1fr))",
            gap: 12,
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Launch Profile</label>
            <select
              className="select-dark"
              value={config.selectedProfileId}
              onChange={(e) => onSelectProfile(e.target.value)}
            >
              {LAUNCH_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Console Mode</label>
            <select
              className="select-dark"
              value={config.consoleMode}
              onChange={(e) => onUpdateConfig({ consoleMode: e.target.value as ConsoleMode })}
            >
              <option value="series-x">Series X (Full detail & skin)</option>
              <option value="series-s">Series S (1280x720 low VRAM)</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Output Resolution</label>
            <select
              className="select-dark"
              value={config.resolution}
              onChange={(e) => onUpdateConfig({ resolution: e.target.value as ResolutionPreset })}
            >
              <option value="1080to1440">1080p -&gt; 1440p</option>
              <option value="1440">1440p Native</option>
              <option value="4k">4K (3840x2160)</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>DLSS Mode</label>
            <select
              className="select-dark"
              value={config.dlss}
              onChange={(e) => onUpdateConfig({ dlss: e.target.value as DlssPreset })}
            >
              <option value="quality">Quality</option>
              <option value="dlaa">DLAA</option>
              <option value="balanced">Balanced</option>
              <option value="performance">Performance</option>
              <option value="ultraperformance">Ultra Performance</option>
              <option value="off">Off</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Frame Gen Type</label>
            <select
              className="select-dark"
              value={config.frameGenType}
              onChange={(e) => onUpdateConfig({ frameGenType: e.target.value as FrameGenType })}
            >
              <option value="auto">Auto</option>
              <option value="dlss">NVIDIA DLSS FG</option>
              <option value="fsr">AMD FSR 3</option>
              <option value="fsr4">AMD FSR 4 (Experimental)</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Frame Gen Multiplier</label>
            <select
              className="select-dark"
              value={config.frameGenMultiplier}
              onChange={(e) => onUpdateConfig({ frameGenMultiplier: Number(e.target.value) })}
            >
              <option value={0}>Off</option>
              <option value={2}>2x</option>
              <option value={3}>3x</option>
              <option value={4}>4x</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>FPS Cap</label>
            <select
              className="select-dark"
              value={config.fpsCap}
              onChange={(e) => onUpdateConfig({ fpsCap: Number(e.target.value) })}
            >
              <option value={30}>30 FPS (Title default)</option>
              <option value={60}>60 FPS</option>
              <option value={120}>120 FPS</option>
              <option value={1000}>Uncapped (1000)</option>
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>F1 Menu Vendor</label>
            <select
              className="select-dark"
              value={config.menuVendor}
              onChange={(e) => onUpdateConfig({ menuVendor: e.target.value as MenuVendor })}
            >
              <option value="auto">Auto</option>
              <option value="nvidia">NVIDIA</option>
              <option value="amd">AMD</option>
            </select>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            Custom <code className="mono">VICTORY_*</code> Environment Overrides (one{" "}
            <code className="mono">KEY=VALUE</code> per line)
          </label>
          <textarea
            className="textarea-dark mono"
            rows={4}
            value={customEnvDraft}
            onChange={(e) => setCustomEnvDraft(e.target.value)}
            placeholder={"VICTORY_PORT_CONSTANTS=1\nVICTORY_FRAME_INTERVAL_MS=16.667"}
          />
          <div>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => onUpdateConfig({ customEnvText: customEnvDraft })}
            >
              <Save size={13} />
              <span>Save Environment Overrides</span>
            </button>
          </div>
        </div>
      </div>

      {/* Appearance & Updates */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="card-title">
          <span>Launcher Appearance & Release Source</span>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))", gap: 12 }}>
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>Default GTA VI Hero Backdrop</label>
            <select
              className="select-dark"
              value={config.heroImageId}
              onChange={(e) => onUpdateConfig({ heroImageId: e.target.value })}
            >
              {GTA_HERO_BACKGROUNDS.map((bg) => (
                <option key={bg.id} value={bg.id}>
                  {bg.title}
                </option>
              ))}
            </select>
          </div>

          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>cool_fox GitHub Repo</label>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input-dark mono"
                style={{ flex: 1 }}
                value={coolFoxRepoDraft}
                onChange={(e) => setCoolFoxRepoDraft(e.target.value)}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onUpdateConfig({ coolFoxRepo: coolFoxRepoDraft.trim() })}
              >
                Save
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Diagnostics */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Activity size={15} />
            <span>Hardware & Runtime Diagnostics</span>
          </span>
        </div>

        {hw && (
          <div style={{ fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.6 }}>
            <div>
              OS: <strong style={{ color: "var(--text-primary)" }}>{hw.osName}</strong> (Build {hw.osBuild})
            </div>
            <div>
              CPU: <strong style={{ color: "var(--text-primary)" }}>{hw.cpuName}</strong> ·{" "}
              {hw.ramGb} GB RAM
            </div>
            <div>
              GPUs:{" "}
              {hw.gpus.map((g) => `${g.name}${g.vramGb ? ` (${g.vramGb} GB)` : ""}`).join(", ")}
            </div>
          </div>
        )}

        <div style={{ display: "flex", gap: 10, flexWrap: "wrap", marginTop: 4 }}>
          <button
            type="button"
            className="btn btn-sm"
            disabled={processState.running}
            onClick={() => window.viLauncher.runVictoryUtility("victory-next", "upscaler-check")}
          >
            Run upscaler-check
          </button>
          <button
            type="button"
            className="btn btn-sm"
            disabled={processState.running}
            onClick={() => window.viLauncher.runVictoryUtility("victory-next", "config")}
          >
            Run victory config
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => pkg && window.viLauncher.openPath(`${pkg.packageRoot}\\cool_fox\\logs`)}
          >
            Open cool_fox Logs
          </button>
        </div>
      </div>
    </div>
  );
}
