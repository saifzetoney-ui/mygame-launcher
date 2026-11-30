import { useEffect, useState } from "react";
import {
  CheckCircle2,
  FolderOpen,
  Image as ImageIcon,
  KeyRound,
  Maximize2,
  Play,
  SlidersHorizontal,
  Square,
  Terminal,
} from "lucide-react";
import { GTA_GALLERY, GTA_HERO_BACKGROUNDS, GTA_LOGO } from "../data/media";
import { LAUNCH_PROFILES } from "../data/profiles";
import type {
  HardwareProbe,
  KeyLicenseState,
  LauncherConfig,
  NavTab,
  PackageInspection,
  RunningProcessState,
  SessionStats,
  TaskLogEvent,
} from "../types/launcher";

interface GameDetailPageProps {
  config: LauncherConfig;
  pkg: PackageInspection | null;
  hw: HardwareProbe | null;
  license: KeyLicenseState;
  stats: SessionStats;
  processState: RunningProcessState;
  liveLogs: TaskLogEvent[];
  onSelectProfile: (profileId: string) => void;
  onUpdateConfig: (partial: Partial<LauncherConfig>) => Promise<void>;
  onLaunch: () => void;
  onStop: () => void;
  onNavigate: (tab: NavTab) => void;
  onOpenLightbox: (index: number) => void;
}

function formatDuration(seconds: number): string {
  if (seconds < 60) return `${seconds}s`;
  const hrs = Math.floor(seconds / 3600);
  const mins = Math.floor((seconds % 3600) / 60);
  return hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
}

export function GameDetailPage({
  config,
  pkg,
  hw,
  license,
  stats,
  processState,
  liveLogs,
  onSelectProfile,
  onUpdateConfig,
  onLaunch,
  onStop,
  onNavigate,
  onOpenLightbox,
}: GameDetailPageProps) {
  const [selectedMediaIdx, setSelectedMediaIdx] = useState(0);
  const [selectedLogTail, setSelectedLogTail] = useState("");
  const [activeLogFile, setActiveLogFile] = useState<string | null>(null);

  const heroBg =
    GTA_HERO_BACKGROUNDS.find((x) => x.id === config.heroImageId) ?? GTA_HERO_BACKGROUNDS[0];
  const activeProfile =
    LAUNCH_PROFILES.find((p) => p.id === config.selectedProfileId) ?? LAUNCH_PROFILES[0];
  const currentMedia = GTA_GALLERY[selectedMediaIdx] ?? GTA_GALLERY[0];

  useEffect(() => {
    const newest = pkg?.recentLogs[0];
    if (newest && !activeLogFile) {
      setActiveLogFile(newest.path);
      window.viLauncher.readLogTail(newest.path, 90).then(setSelectedLogTail);
    }
  }, [pkg, activeLogFile]);

  const displayedLogText =
    liveLogs.length > 0
      ? liveLogs
          .slice(-90)
          .map((l) => `[${l.source}] ${l.line}`)
          .join("\n")
      : selectedLogTail || "No session log output captured yet.";

  return (
    <div>
      {/* Hero Banner */}
      <section className="hero-banner">
        <img src={heroBg.src} alt={heroBg.title} className="hero-bg" />
        <div className="hero-gradient" />

        <div className="hero-overlay-content">
          <div className="hero-logo-block">
            <img src={GTA_LOGO} alt="Grand Theft Auto VI" className="hero-logo-img" />
            <div className="hero-subtitle">
              Rockstar Games · State of Leonida · Scarlett D3D12 Compatibility Layer
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            {GTA_HERO_BACKGROUNDS.map((bg) => (
              <button
                key={bg.id}
                type="button"
                className="btn btn-sm"
                style={{
                  background: bg.id === heroBg.id ? "rgba(255,255,255,0.2)" : "rgba(15,17,21,0.7)",
                  borderColor: bg.id === heroBg.id ? "#e5e7eb" : "rgba(255,255,255,0.14)",
                  fontSize: 11,
                }}
                onClick={() => onUpdateConfig({ heroImageId: bg.id })}
                title={`Switch backdrop to ${bg.title}`}
              >
                <ImageIcon size={11} />
                <span>{bg.shortLabel || bg.title}</span>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Glass Action Bar */}
      <div className="action-bar-wrap">
        <div className="action-bar">
          <div className="action-bar-left">
            <span className={`pill ${pkg?.gameExeExists ? "ok" : "warn"}`}>
              <span className={`status-dot ${pkg?.gameExeExists ? "ok" : "warn"}`} />
              {pkg?.gameExeExists
                ? `Local Build Ready (${pkg.gameSizeGb ?? "?"} GB)`
                : "game_scarlett_master.exe Missing"}
            </span>

            <select
              className="select-dark"
              value={config.selectedProfileId}
              onChange={(e) => onSelectProfile(e.target.value)}
              style={{ minWidth: 255 }}
            >
              {LAUNCH_PROFILES.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <span className="pill">{config.consoleMode}</span>
            <span className="pill">{config.resolution}</span>
            <span className="pill">
              {config.fpsCap >= 1000 ? "Uncapped FPS" : `${config.fpsCap} FPS`}
            </span>
          </div>

          <div className="action-bar-right">
            <button
              type="button"
              className="btn"
              onClick={() => onNavigate("settings")}
              title="Open Runtime & Video Settings"
            >
              <SlidersHorizontal size={15} />
              <span>Options</span>
            </button>

            {processState.running ? (
              <button type="button" className="btn btn-danger" onClick={onStop}>
                <Square size={15} />
                <span>Stop</span>
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-primary"
                disabled={!pkg?.gameExeExists}
                onClick={onLaunch}
                style={{ minWidth: 138 }}
              >
                <Play size={15} fill="currentColor" />
                <span>Play</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Two-Column Content */}
      <div className="detail-grid">
        {/* Left Column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div className="card">
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
              <div>
                <div style={{ fontSize: 13.5, fontWeight: 600 }}>
                  Grand Theft Auto VI · Xbox Series (Scarlett)
                </div>
                <div style={{ fontSize: 12, color: "var(--text-secondary)", marginTop: 2 }}>
                  Published by Rockstar Games · Active Runtime: <strong>{activeProfile.runtime}</strong>{" "}
                  ({activeProfile.scriptHint || "custom"})
                </div>
              </div>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => pkg && window.viLauncher.openPath(pkg.packageRoot)}
                disabled={!pkg}
              >
                <FolderOpen size={13} />
                <span>Open Folder</span>
              </button>
            </div>
            <p style={{ margin: "10px 0 0", fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.55 }}>
              {activeProfile.description}
            </p>
          </div>

          {/* Real Rockstar GTA VI Media Gallery */}
          <div className="card">
            <div className="card-title">
              <span>Official GTA VI Media & Leonida Gallery</span>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onOpenLightbox(selectedMediaIdx)}
              >
                <Maximize2 size={12} />
                <span>Fullscreen</span>
              </button>
            </div>

            <div className="gallery-main" onClick={() => onOpenLightbox(selectedMediaIdx)}>
              <img src={currentMedia.src} alt={currentMedia.title} />
              <div className="gallery-caption">
                <div>
                  <div style={{ fontSize: 14, fontWeight: 700 }}>{currentMedia.title}</div>
                  <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
                    {currentMedia.caption}
                  </div>
                </div>
                <span className="pill">{currentMedia.category}</span>
              </div>
            </div>

            <div className="gallery-thumbs">
              {GTA_GALLERY.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  className={`gallery-thumb ${idx === selectedMediaIdx ? "active" : ""}`}
                  onClick={() => setSelectedMediaIdx(idx)}
                  title={`${item.title} (${item.category})`}
                >
                  <img src={item.src} alt={item.title} />
                </button>
              ))}
            </div>
          </div>

          {/* All Launch Profiles */}
          <div className="card">
            <div className="card-title">
              <span>All Launch Profiles</span>
              <span className="pill">{LAUNCH_PROFILES.length} presets</span>
            </div>
            <div className="profile-grid">
              {LAUNCH_PROFILES.map((p) => {
                const isSelected = p.id === config.selectedProfileId;
                return (
                  <button
                    key={p.id}
                    type="button"
                    className={`profile-card ${isSelected ? "active" : ""}`}
                    onClick={() => onSelectProfile(p.id)}
                  >
                    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                      <strong style={{ fontSize: 12.5 }}>{p.name}</strong>
                      <span className="pill">{p.badge}</span>
                    </div>
                    <div style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{p.subtitle}</div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {/* Right Sidebar Column */}
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {/* Key License Widget */}
          <div className="card">
            <div className="card-title">
              <span>Key License</span>
              <KeyRound size={15} color="var(--text-secondary)" />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
              <strong style={{ fontSize: 16 }}>
                {license.activated ? `${license.tier} · ${license.label}` : "Not Activated"}
              </strong>
              <span className={`pill ${license.activated ? "ok" : "warn"}`}>
                {license.activated ? "Verified" : "Unverified"}
              </span>
            </div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)", display: "flex", flexDirection: "column", gap: 4 }}>
              <div>
                Mode: <span className="mono">{license.mode}</span>
              </div>
              <div>
                HWID: <span className="mono">{hw?.machineHwid || "..."}</span>
              </div>
              {license.expiresAt && (
                <div>Expires: {new Date(license.expiresAt).toLocaleDateString()}</div>
              )}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              style={{ width: "100%", marginTop: 12 }}
              onClick={() => onNavigate("keys")}
            >
              Manage Activation Key
            </button>
          </div>

          {/* Playtime & Stats */}
          <div className="card">
            <div className="card-title">
              <span>Playtime & Sessions</span>
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
              <div style={{ background: "#101217", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 10 }}>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Total Playtime</div>
                <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>
                  {formatDuration(stats.totalPlaySeconds)}
                </div>
              </div>
              <div style={{ background: "#101217", border: "1px solid var(--border-subtle)", borderRadius: 8, padding: 10 }}>
                <div style={{ fontSize: 11, color: "var(--text-muted)" }}>Launches</div>
                <div style={{ fontSize: 18, fontWeight: 700, marginTop: 2 }}>{stats.launchCount}</div>
              </div>
            </div>
            <div style={{ marginTop: 10, fontSize: 12, color: "var(--text-secondary)" }}>
              Last played:{" "}
              {stats.lastPlayedAt ? new Date(stats.lastPlayedAt).toLocaleString() : "Never"}
            </div>
          </div>

          {/* Hardware & SDK Readiness */}
          <div className="card">
            <div className="card-title">
              <span>Runtime & SDK Readiness</span>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12.5 }}>
              {[
                { label: "VIctory Next", ok: !!pkg?.runtimes.victoryNext.exists },
                { label: "VIctory-MA", ok: !!pkg?.runtimes.victoryMa.exists },
                { label: "cool_fox Runtime", ok: !!pkg?.runtimes.coolFox.exists },
                { label: "NVIDIA Streamline DLSS", ok: !!pkg?.sdks.streamlineReady },
                { label: "AMD FidelityFX SDK", ok: !!pkg?.sdks.fidelityFxReady },
              ].map((row) => (
                <div
                  key={row.label}
                  style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}
                >
                  <span style={{ color: "var(--text-secondary)" }}>{row.label}</span>
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 5, color: row.ok ? "var(--status-ok)" : "var(--status-warn)" }}>
                    <CheckCircle2 size={13} />
                    <span>{row.ok ? "Ready" : "Missing"}</span>
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              className="btn btn-sm"
              style={{ width: "100%", marginTop: 12 }}
              onClick={() => onNavigate("downloads")}
            >
              Download Runtimes / SDKs
            </button>
          </div>

          {/* Session Log Preview */}
          <div className="card">
            <div className="card-title">
              <span style={{ display: "inline-flex", alignItems: "center", gap: 6 }}>
                <Terminal size={14} />
                <span>Console & Session Log</span>
              </span>
              {pkg?.recentLogs && pkg.recentLogs.length > 0 && (
                <select
                  className="select-dark"
                  style={{ height: 26, fontSize: 11, maxWidth: 165 }}
                  value={activeLogFile || ""}
                  onChange={(e) => {
                    const p = e.target.value;
                    setActiveLogFile(p);
                    window.viLauncher.readLogTail(p, 90).then(setSelectedLogTail);
                  }}
                >
                  {pkg.recentLogs.map((log) => (
                    <option key={log.path} value={log.path}>
                      {log.name} ({log.sizeKb} KB)
                    </option>
                  ))}
                </select>
              )}
            </div>
            <pre className="console-log-box">{displayedLogText}</pre>
          </div>
        </div>
      </div>
    </div>
  );
}
