import {
  Activity,
  Cpu,
  FolderCheck,
  KeyRound,
  Play,
  SlidersHorizontal,
  Square,
} from "lucide-react";
import { GTA_COVER_ART, GTA_GALLERY, GTA_HERO_BACKGROUNDS, GTA_LOGO } from "../data/media";
import { LAUNCH_PROFILES } from "../data/profiles";
import type {
  HardwareProbe,
  KeyLicenseState,
  LauncherConfig,
  NavTab,
  PackageInspection,
  RunningProcessState,
  SessionStats,
} from "../types/launcher";

interface HomePageProps {
  config: LauncherConfig;
  pkg: PackageInspection | null;
  hw: HardwareProbe | null;
  license: KeyLicenseState;
  stats: SessionStats;
  processState: RunningProcessState;
  onSelectProfile: (profileId: string) => void;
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

export function HomePage({
  config,
  pkg,
  hw,
  license,
  stats,
  processState,
  onSelectProfile,
  onLaunch,
  onStop,
  onNavigate,
  onOpenLightbox,
}: HomePageProps) {
  const heroBg =
    GTA_HERO_BACKGROUNDS.find((x) => x.id === config.heroImageId) ?? GTA_HERO_BACKGROUNDS[0];
  const activeProfile =
    LAUNCH_PROFILES.find((p) => p.id === config.selectedProfileId) ?? LAUNCH_PROFILES[0];
  const featuredMedia = GTA_GALLERY.slice(0, 4);

  return (
    <div>
      <section className="hero-banner" style={{ height: 310 }}>
        <img src={heroBg.src} alt={heroBg.title} className="hero-bg" />
        <div className="hero-gradient" />
        <div className="hero-overlay-content" style={{ bottom: 26 }}>
          <div className="hero-logo-block">
            <img src={GTA_LOGO} alt="Grand Theft Auto VI" className="hero-logo-img" style={{ height: 96 }} />
            <div className="hero-subtitle">
              Active Profile: <strong style={{ color: "#fff" }}>{activeProfile.name}</strong> ·{" "}
              {config.consoleMode.toUpperCase()} · {config.resolution.toUpperCase()}
            </div>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button className="btn" type="button" onClick={() => onNavigate("gta6")}>
              <SlidersHorizontal size={15} />
              <span>Open Hub</span>
            </button>
            {processState.running ? (
              <button className="btn btn-danger" type="button" onClick={onStop}>
                <Square size={15} />
                <span>Stop Process</span>
              </button>
            ) : (
              <button
                className="btn btn-primary"
                type="button"
                disabled={!pkg?.gameExeExists}
                onClick={onLaunch}
              >
                <Play size={15} fill="currentColor" />
                <span>Play GTA VI</span>
              </button>
            )}
          </div>
        </div>
      </section>

      <div className="page-pad" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
            gap: 14,
          }}
        >
          <div className="card">
            <div className="card-title">
              <span>Local Package</span>
              <FolderCheck size={15} color="var(--text-secondary)" />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ fontSize: 20, fontWeight: 700 }}>
                {pkg?.gameExeExists ? "Ready to Launch" : "Path Missing"}
              </span>
              <span className={`pill ${pkg?.gameExeExists ? "ok" : "warn"}`}>
                {pkg?.gameExeExists ? `${pkg.gameSizeGb ?? "?"} GB` : "Setup Needed"}
              </span>
            </div>
            <div className="mono" style={{ fontSize: 11.5, color: "var(--text-muted)", wordBreak: "break-all" }}>
              {pkg?.packageRoot || config.packageRoot}
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span>System & GPU</span>
              <Cpu size={15} color="var(--text-secondary)" />
            </div>
            <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>
              {hw?.gpus[0]?.name || "Detecting GPU..."}
            </div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              {hw ? `${hw.ramGb} GB RAM · ${hw.cpuName}` : "Probing local hardware..."}
            </div>
          </div>

          <div className="card">
            <div className="card-title">
              <span>Key & Session</span>
              <KeyRound size={15} color="var(--text-secondary)" />
            </div>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 6 }}>
              <span style={{ fontSize: 18, fontWeight: 700 }}>
                {license.activated ? `${license.tier} License` : "Gate Disabled"}
              </span>
              <span className={`pill ${license.activated ? "ok" : ""}`}>
                {license.activated ? license.mode : "Local"}
              </span>
            </div>
            <div style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Playtime: <strong>{formatDuration(stats.totalPlaySeconds)}</strong> · Launches:{" "}
              <strong>{stats.launchCount}</strong>
            </div>
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Quick Switch GPU & Compatibility Profiles</span>
            <button className="btn btn-sm" type="button" onClick={() => onNavigate("settings")}>
              <Activity size={13} />
              <span>Tune Flags</span>
            </button>
          </div>
          <div className="profile-grid">
            {LAUNCH_PROFILES.slice(0, 6).map((p) => {
              const active = p.id === config.selectedProfileId;
              return (
                <button
                  key={p.id}
                  type="button"
                  className={`profile-card ${active ? "active" : ""}`}
                  onClick={() => onSelectProfile(p.id)}
                >
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 6 }}>
                    <strong style={{ fontSize: 13 }}>{p.name}</strong>
                    <span className="pill">{p.badge}</span>
                  </div>
                  <span style={{ fontSize: 11.5, color: "var(--text-secondary)" }}>{p.subtitle}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="card">
          <div className="card-title">
            <span>Leonida Showcase</span>
            <button className="btn btn-sm" type="button" onClick={() => onNavigate("gta6")}>
              <span>View All ({GTA_GALLERY.length})</span>
            </button>
          </div>
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(220px, 1fr))",
              gap: 12,
            }}
          >
            <div
              style={{
                borderRadius: 10,
                overflow: "hidden",
                border: "1px solid var(--border-subtle)",
                position: "relative",
                aspectRatio: "16 / 9",
                cursor: "pointer",
              }}
              onClick={() => onNavigate("gta6")}
            >
              <img
                src={GTA_COVER_ART}
                alt="Grand Theft Auto VI"
                style={{ width: "100%", height: "100%", objectFit: "cover" }}
              />
              <div className="gallery-caption">
                <div>
                  <div style={{ fontSize: 12.5, fontWeight: 700 }}>Grand Theft Auto VI</div>
                  <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>Open Game Hub</div>
                </div>
              </div>
            </div>

            {featuredMedia.map((item) => {
              const gIdx = GTA_GALLERY.findIndex((x) => x.id === item.id);
              return (
                <div
                  key={item.id}
                  style={{
                    borderRadius: 10,
                    overflow: "hidden",
                    border: "1px solid var(--border-subtle)",
                    position: "relative",
                    aspectRatio: "16 / 9",
                    cursor: "pointer",
                  }}
                  onClick={() => onOpenLightbox(gIdx >= 0 ? gIdx : 0)}
                >
                  <img
                    src={item.src}
                    alt={item.title}
                    style={{ width: "100%", height: "100%", objectFit: "cover" }}
                  />
                  <div className="gallery-caption">
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 700 }}>{item.title}</div>
                      <div style={{ fontSize: 11, color: "var(--text-secondary)" }}>{item.category}</div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
