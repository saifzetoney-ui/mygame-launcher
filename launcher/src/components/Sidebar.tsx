import {
  Download,
  Gamepad2,
  Home,
  KeyRound,
  LayoutGrid,
  Play,
  Search,
  Settings,
  Square,
} from "lucide-react";
import type {
  KeyLicenseState,
  NavTab,
  PackageInspection,
  RunningProcessState,
} from "../types/launcher";

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  filterText: string;
  onFilterTextChange: (value: string) => void;
  pkg: PackageInspection | null;
  license: KeyLicenseState;
  processState: RunningProcessState;
  activeProfileName: string;
  onLaunch: () => void;
  onStop: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  filterText,
  onFilterTextChange,
  pkg,
  license,
  processState,
  activeProfileName,
  onLaunch,
  onStop,
}: SidebarProps) {
  const navItems: Array<{
    id: NavTab;
    label: string;
    icon: typeof Home;
    badge?: string;
  }> = [
    { id: "home", label: "Home", icon: Home },
    { id: "library", label: "Library", icon: LayoutGrid },
    {
      id: "gta6",
      label: "GTA VI",
      icon: Gamepad2,
      badge: pkg?.gameExeExists ? "READY" : "SETUP",
    },
    { id: "downloads", label: "Downloads & SDKs", icon: Download },
    {
      id: "keys",
      label: "Key System",
      icon: KeyRound,
      badge: license.activated ? license.tier : "LOCKED",
    },
    { id: "settings", label: "Settings", icon: Settings },
  ];

  return (
    <aside className="sidebar">
      <div className="sidebar-section-label">Navigation</div>
      <nav className="sidebar-nav">
        {navItems.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.id}
              className={`sidebar-item ${activeTab === item.id ? "active" : ""}`}
              onClick={() => onSelectTab(item.id)}
              type="button"
            >
              <Icon size={16} />
              <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                {item.label}
              </span>
              {item.badge && <span className="badge">{item.badge}</span>}
            </button>
          );
        })}
      </nav>

      <div className="sidebar-footer">
        <div className="filter-box">
          <Search size={13} />
          <input
            value={filterText}
            onChange={(e) => onFilterTextChange(e.target.value)}
            placeholder="Filter library"
          />
        </div>

        <div className="sidebar-status-card">
          <div className="status-row">
            <span>
              <span className={`status-dot ${pkg?.gameExeExists ? "ok" : "warn"}`} />
              Local Game
            </span>
            <strong style={{ color: "var(--text-primary)" }}>
              {pkg?.gameExeExists ? `${pkg.gameSizeGb ?? "?"} GB` : "Missing"}
            </strong>
          </div>
          <div className="status-row">
            <span>
              <span className={`status-dot ${license.activated ? "ok" : "err"}`} />
              License Key
            </span>
            <strong style={{ color: "var(--text-primary)" }}>
              {license.activated ? license.tier : "Locked"}
            </strong>
          </div>
          <div
            style={{
              fontSize: 11,
              color: "var(--text-muted)",
              whiteSpace: "nowrap",
              overflow: "hidden",
              textOverflow: "ellipsis",
            }}
            title={activeProfileName}
          >
            Profile: {activeProfileName}
          </div>

          {processState.running ? (
            <button
              className="btn btn-danger btn-sm"
              onClick={onStop}
              type="button"
              style={{ width: "100%" }}
            >
              <Square size={12} />
              <span>Stop {processState.kind === "game" ? "Game" : "Task"}</span>
            </button>
          ) : (
            <button
              className="btn btn-primary btn-sm"
              onClick={onLaunch}
              disabled={!pkg?.gameExeExists}
              type="button"
              style={{ width: "100%" }}
            >
              <Play size={12} fill="currentColor" />
              <span>Quick Launch</span>
            </button>
          )}
        </div>
      </div>
    </aside>
  );
}
