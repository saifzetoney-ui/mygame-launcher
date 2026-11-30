import {
  ArrowLeft,
  ArrowRight,
  KeyRound,
  Maximize2,
  Minus,
  Search,
  Square,
  X,
} from "lucide-react";
import type { KeyLicenseState, RunningProcessState } from "../types/launcher";

interface TitleBarProps {
  canGoBack: boolean;
  canGoForward: boolean;
  onBack: () => void;
  onForward: () => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  processState: RunningProcessState;
  license: KeyLicenseState;
  onOpenKeys: () => void;
  isMaximized: boolean;
  onToggleMaximize: () => void;
}

export function TitleBar({
  canGoBack,
  canGoForward,
  onBack,
  onForward,
  searchQuery,
  onSearchChange,
  processState,
  license,
  onOpenKeys,
  isMaximized,
  onToggleMaximize,
}: TitleBarProps) {
  return (
    <header className="titlebar">
      <div className="titlebar-left">
        <div className="titlebar-brand">
          <span className="brand-mark">VI</span>
          <span>VI Launcher</span>
        </div>
        <span className="version-pill">v1.0.0</span>
      </div>

      <div className="titlebar-center">
        <div className="nav-history-btns">
          <button
            className="icon-btn"
            onClick={onBack}
            disabled={!canGoBack}
            title="Back"
            type="button"
          >
            <ArrowLeft size={15} />
          </button>
          <button
            className="icon-btn"
            onClick={onForward}
            disabled={!canGoForward}
            title="Forward"
            type="button"
          >
            <ArrowRight size={15} />
          </button>
        </div>

        <div className="titlebar-search">
          <Search size={14} />
          <input
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search library, GPU profiles, media or logs..."
          />
        </div>
      </div>

      <div className="titlebar-right">
        {processState.running && (
          <span className="pill ok" style={{ marginRight: 4 }}>
            <span className="status-dot ok" />
            {processState.kind === "game" ? "In Game" : "Task Running"}
          </span>
        )}
        <button
          className="btn btn-sm"
          style={{ height: 28, background: "#14171d" }}
          onClick={onOpenKeys}
          type="button"
          title="Key System & License"
        >
          <KeyRound size={13} />
          <span>{license.activated ? license.tier : "Locked"}</span>
        </button>

        <button
          className="win-ctrl"
          onClick={() => window.viLauncher.windowControl("minimize")}
          title="Minimize"
          type="button"
        >
          <Minus size={14} />
        </button>
        <button
          className="win-ctrl"
          onClick={onToggleMaximize}
          title={isMaximized ? "Restore" : "Maximize"}
          type="button"
        >
          {isMaximized ? <Square size={12} /> : <Maximize2 size={12} />}
        </button>
        <button
          className="win-ctrl close"
          onClick={() => window.viLauncher.windowControl("close")}
          title="Close"
          type="button"
        >
          <X size={14} />
        </button>
      </div>
    </header>
  );
}
