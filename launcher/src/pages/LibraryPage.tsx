import { FolderOpen, Play, Settings2, Square } from "lucide-react";
import { GTA_COVER_ART, GTA_HERO_BACKGROUNDS } from "../data/media";
import { LAUNCH_PROFILES } from "../data/profiles";
import type {
  LauncherConfig,
  NavTab,
  PackageInspection,
  RunningProcessState,
  SessionStats,
} from "../types/launcher";

interface LibraryPageProps {
  config: LauncherConfig;
  pkg: PackageInspection | null;
  stats: SessionStats;
  processState: RunningProcessState;
  filterText: string;
  onSelectProfile: (profileId: string) => void;
  onLaunch: () => void;
  onStop: () => void;
  onNavigate: (tab: NavTab) => void;
}

export function LibraryPage({
  config,
  pkg,
  stats,
  processState,
  filterText,
  onSelectProfile,
  onLaunch,
  onStop,
  onNavigate,
}: LibraryPageProps) {
  const q = filterText.trim().toLowerCase();
  const matchesMain =
    !q ||
    "grand theft auto vi gta 6 leonida vice city".includes(q) ||
    LAUNCH_PROFILES.some((p) => p.name.toLowerCase().includes(q));

  const runtimeCards = [
    {
      id: "victory-next",
      name: "VIctory-NVIDIA-Next",
      desc: "Universal auto-GPU runtime with F1 settings menu, F3 live stats, DLSS & FSR 4 support.",
      info: pkg?.runtimes.victoryNext,
      image: GTA_HERO_BACKGROUNDS[0].src,
      defaultProfile: "victory-next-auto",
    },
    {
      id: "victory-ma",
      name: "VIctory-MA Fork",
      desc: "NVIDIA Streamline & DLSS Frame Generation 2x tuned fork with shader hitch mitigations.",
      info: pkg?.runtimes.victoryMa,
      image: GTA_HERO_BACKGROUNDS[1].src,
      defaultProfile: "victory-ma-nvidia",
    },
    {
      id: "cool-fox",
      name: "cool_fox Compatibility Layer",
      desc: "Open-source Pareto residency runtime with 4 GB, AMD 16 GB+, RT, and RTX 5070 Ti profiles.",
      info: pkg?.runtimes.coolFox,
      image: GTA_HERO_BACKGROUNDS[2].src,
      defaultProfile: "cool-fox-default",
    },
  ].filter(
    (c) => !q || c.name.toLowerCase().includes(q) || c.desc.toLowerCase().includes(q)
  );

  return (
    <div className="page-pad" style={{ display: "flex", flexDirection: "column", gap: 20 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Library</h1>
          <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-secondary)" }}>
            Installed title builds and configured compatibility runtimes
          </p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={() => pkg && window.viLauncher.openPath(pkg.packageRoot)}
          disabled={!pkg}
        >
          <FolderOpen size={15} />
          <span>Open Package Folder</span>
        </button>
      </div>

      {matchesMain && (
        <div
          className="card"
          style={{
            padding: 0,
            overflow: "hidden",
            display: "grid",
            gridTemplateColumns: "340px 1fr",
          }}
        >
          <div style={{ position: "relative", minHeight: 200, background: "#0d0f13" }}>
            <img
              src={GTA_COVER_ART}
              alt="Grand Theft Auto VI"
              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
            />
          </div>

          <div
            style={{
              padding: 20,
              display: "flex",
              flexDirection: "column",
              justifyContent: "space-between",
              gap: 14,
            }}
          >
            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 6 }}>
                <h2 style={{ margin: 0, fontSize: 20, fontWeight: 700 }}>Grand Theft Auto VI</h2>
                <span className={`pill ${pkg?.gameExeExists ? "ok" : "warn"}`}>
                  {pkg?.gameExeExists ? `Installed · ${pkg.gameSizeGb ?? "?"} GB` : "Not Located"}
                </span>
              </div>
              <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
                Xbox Series Scarlett build running locally through VIctory / cool_fox D3D12
                translation layer. Active profile:{" "}
                <strong>
                  {LAUNCH_PROFILES.find((p) => p.id === config.selectedProfileId)?.name || "Default"}
                </strong>{" "}
                · Launches: <strong>{stats.launchCount}</strong>.
              </p>
            </div>

            <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
              {processState.running ? (
                <button className="btn btn-danger" type="button" onClick={onStop}>
                  <Square size={14} />
                  <span>Stop Game</span>
                </button>
              ) : (
                <button
                  className="btn btn-primary"
                  type="button"
                  disabled={!pkg?.gameExeExists}
                  onClick={onLaunch}
                >
                  <Play size={14} fill="currentColor" />
                  <span>Play Now</span>
                </button>
              )}
              <button className="btn" type="button" onClick={() => onNavigate("gta6")}>
                <span>Game Details & Media</span>
              </button>
              <button className="btn" type="button" onClick={() => onNavigate("settings")}>
                <Settings2 size={14} />
                <span>Configure Paths</span>
              </button>
            </div>
          </div>
        </div>
      )}

      <div>
        <h2 style={{ margin: "0 0 12px", fontSize: 15, fontWeight: 600, color: "var(--text-secondary)" }}>
          Compatibility Runtimes
        </h2>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))",
            gap: 14,
          }}
        >
          {runtimeCards.map((rt) => (
            <div
              key={rt.id}
              className="card"
              style={{ padding: 0, overflow: "hidden", display: "flex", flexDirection: "column" }}
            >
              <div style={{ height: 120, position: "relative", background: "#0d0f13" }}>
                <img
                  src={rt.image}
                  alt={rt.name}
                  style={{ width: "100%", height: "100%", objectFit: "cover", opacity: 0.72 }}
                />
                <div className="hero-gradient" />
                <span
                  className={`pill ${rt.info?.exists ? "ok" : "warn"}`}
                  style={{ position: "absolute", top: 10, right: 10 }}
                >
                  {rt.info?.exists ? rt.info.version || "Installed" : "Missing"}
                </span>
              </div>
              <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 10, flex: 1 }}>
                <strong style={{ fontSize: 15 }}>{rt.name}</strong>
                <p style={{ margin: 0, fontSize: 12.5, color: "var(--text-secondary)", lineHeight: 1.45, flex: 1 }}>
                  {rt.desc}
                </p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    className="btn btn-sm"
                    style={{ flex: 1 }}
                    type="button"
                    onClick={() => {
                      onSelectProfile(rt.defaultProfile);
                      onNavigate("gta6");
                    }}
                  >
                    Use Runtime
                  </button>
                  {rt.id === "cool-fox" && (
                    <button
                      className="btn btn-sm"
                      type="button"
                      onClick={() => onNavigate("downloads")}
                    >
                      Updates
                    </button>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
