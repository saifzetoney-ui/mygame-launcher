import { useCallback, useEffect, useState } from "react";
import { KeyGate } from "./components/KeyGate";
import { Lightbox } from "./components/Lightbox";
import { Sidebar } from "./components/Sidebar";
import { TitleBar } from "./components/TitleBar";
import { GTA_GALLERY } from "./data/media";
import { LAUNCH_PROFILES } from "./data/profiles";
import { DownloadsPage } from "./pages/DownloadsPage";
import { GameDetailPage } from "./pages/GameDetailPage";
import { HomePage } from "./pages/HomePage";
import { KeySystemPage } from "./pages/KeySystemPage";
import { LibraryPage } from "./pages/LibraryPage";
import { SettingsPage } from "./pages/SettingsPage";
import type {
  DownloadProgressEvent,
  HardwareProbe,
  KeyLicenseState,
  LauncherConfig,
  NavTab,
  PackageInspection,
  RunningProcessState,
  SessionStats,
  TaskLogEvent,
} from "./types/launcher";

const DEFAULT_LICENSE: KeyLicenseState = {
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
};

export default function App() {
  const [navHistory, setNavHistory] = useState<NavTab[]>(["gta6"]);
  const [navIndex, setNavIndex] = useState(0);
  const [searchQuery, setSearchQuery] = useState("");
  const [filterText, setFilterText] = useState("");
  const [isMaximized, setIsMaximized] = useState(false);

  const [config, setConfig] = useState<LauncherConfig | null>(null);
  const [pkg, setPkg] = useState<PackageInspection | null>(null);
  const [hw, setHw] = useState<HardwareProbe | null>(null);
  const [license, setLicense] = useState<KeyLicenseState>(DEFAULT_LICENSE);
  const [stats, setStats] = useState<SessionStats>({
    totalPlaySeconds: 0,
    launchCount: 0,
    lastPlayedAt: null,
    lastExitCode: null,
    lastProfileId: null,
  });
  const [processState, setProcessState] = useState<RunningProcessState>({
    running: false,
    kind: null,
    label: null,
    pid: null,
    startedAt: null,
  });
  const [liveLogs, setLiveLogs] = useState<TaskLogEvent[]>([]);
  const [downloadProgress, setDownloadProgress] = useState<DownloadProgressEvent | null>(null);
  const [lightboxIdx, setLightboxIdx] = useState<number | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const activeTab = navHistory[navIndex] ?? "gta6";

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 3500);
  }, []);

  const refreshPackage = useCallback(async () => {
    const inspected = await window.viLauncher.inspectPackage();
    setPkg(inspected);
  }, []);

  const refreshAll = useCallback(async () => {
    const [cfg, inspected, hardware, lic, st, proc, maxState] = await Promise.all([
      window.viLauncher.getConfig(),
      window.viLauncher.inspectPackage(),
      window.viLauncher.getHardware(),
      window.viLauncher.getLicenseState(),
      window.viLauncher.getStats(),
      window.viLauncher.getProcessState(),
      window.viLauncher.isMaximized(),
    ]);
    setConfig(cfg);
    setPkg(inspected);
    setHw(hardware);
    setLicense(lic);
    setStats(st);
    setProcessState(proc);
    setIsMaximized(maxState);
  }, []);

  useEffect(() => {
    refreshAll();
    const unsubProc = window.viLauncher.onProcessState((st) => {
      setProcessState(st);
      if (!st.running) {
        window.viLauncher.getStats().then(setStats);
        refreshPackage();
      }
    });
    const unsubLog = window.viLauncher.onLogLine((ev) => {
      setLiveLogs((prev) => [...prev.slice(-240), ev]);
    });
    const unsubDl = window.viLauncher.onDownloadProgress((ev) => {
      setDownloadProgress(ev);
    });
    return () => {
      unsubProc();
      unsubLog();
      unsubDl();
    };
  }, [refreshAll, refreshPackage]);

  function navigateTo(tab: NavTab) {
    if (tab === activeTab) return;
    const nextHist = [...navHistory.slice(0, navIndex + 1), tab];
    setNavHistory(nextHist);
    setNavIndex(nextHist.length - 1);
  }

  function handleSearchChange(val: string) {
    setSearchQuery(val);
    setFilterText(val);
    if (val.trim() && activeTab !== "library") {
      navigateTo("library");
    }
  }

  async function handleUpdateConfig(partial: Partial<LauncherConfig>) {
    const updated = await window.viLauncher.saveConfig(partial);
    setConfig(updated);
  }

  async function handleSelectProfile(profileId: string) {
    const p = LAUNCH_PROFILES.find((x) => x.id === profileId);
    if (!p) return;
    await handleUpdateConfig({
      selectedProfileId: p.id,
      consoleMode: p.consoleMode,
      resolution: p.resolution,
      dlss: p.dlss,
      frameGenType: p.frameGenType,
      frameGenMultiplier: p.frameGenMultiplier,
      fpsCap: p.fpsCap,
      menuVendor: p.menuVendor,
    });
    showToast(`Profile switched to ${p.name}`);
  }

  async function handleLaunch() {
    setLiveLogs([]);
    const res = await window.viLauncher.launchGame();
    showToast(res.message);
  }

  async function handleStop() {
    await window.viLauncher.stopActiveProcess();
    showToast("Stopped active process.");
  }

  async function handleActivateKey(rawKey: string) {
    const res = await window.viLauncher.activateKey(rawKey);
    setLicense(res.state);
    if (res.ok) {
      showToast(res.message);
    }
    return { ok: res.ok, message: res.message };
  }

  async function handleDeactivateKey() {
    const next = await window.viLauncher.deactivateKey();
    setLicense(next);
    showToast("Key deactivated on this device.");
  }

  async function handleToggleMaximize() {
    await window.viLauncher.windowControl("maximize");
    setIsMaximized(await window.viLauncher.isMaximized());
  }

  if (!config) {
    return (
      <div className="app-shell" style={{ alignItems: "center", justifyContent: "center" }}>
        <div style={{ color: "var(--text-secondary)", fontSize: 13 }}>Loading VI Launcher...</div>
      </div>
    );
  }

  const activeProfile =
    LAUNCH_PROFILES.find((p) => p.id === config.selectedProfileId) ?? LAUNCH_PROFILES[0];
  const gated = config.requireKeyGate && !license.activated;

  return (
    <div className="app-shell">
      <TitleBar
        canGoBack={navIndex > 0}
        canGoForward={navIndex < navHistory.length - 1}
        onBack={() => setNavIndex((i) => Math.max(0, i - 1))}
        onForward={() => setNavIndex((i) => Math.min(navHistory.length - 1, i + 1))}
        searchQuery={searchQuery}
        onSearchChange={handleSearchChange}
        processState={processState}
        license={license}
        onOpenKeys={() => !gated && navigateTo("keys")}
        isMaximized={isMaximized}
        onToggleMaximize={handleToggleMaximize}
      />

      {gated ? (
        <KeyGate
          hwid={hw?.machineHwid || ""}
          keyServerUrl={config.keyServerUrl}
          onUpdateKeyServerUrl={async (url) => {
            await handleUpdateConfig({ keyServerUrl: url });
            showToast("Saved Key Server URL");
          }}
          onActivate={handleActivateKey}
        />
      ) : (
        <div className="workspace-body">
          <Sidebar
            activeTab={activeTab}
            onSelectTab={navigateTo}
            filterText={filterText}
            onFilterTextChange={(val) => {
              setFilterText(val);
              if (val.trim() && activeTab !== "library") navigateTo("library");
            }}
            pkg={pkg}
            license={license}
            processState={processState}
            activeProfileName={activeProfile.name}
            onLaunch={handleLaunch}
            onStop={handleStop}
          />

          <main className="main-scroll">
            {activeTab === "home" && (
              <HomePage
                config={config}
                pkg={pkg}
                hw={hw}
                license={license}
                stats={stats}
                processState={processState}
                onSelectProfile={handleSelectProfile}
                onLaunch={handleLaunch}
                onStop={handleStop}
                onNavigate={navigateTo}
                onOpenLightbox={setLightboxIdx}
              />
            )}
            {activeTab === "library" && (
              <LibraryPage
                config={config}
                pkg={pkg}
                stats={stats}
                processState={processState}
                filterText={filterText}
                onSelectProfile={handleSelectProfile}
                onLaunch={handleLaunch}
                onStop={handleStop}
                onNavigate={navigateTo}
              />
            )}
            {activeTab === "gta6" && (
              <GameDetailPage
                config={config}
                pkg={pkg}
                hw={hw}
                license={license}
                stats={stats}
                processState={processState}
                liveLogs={liveLogs}
                onSelectProfile={handleSelectProfile}
                onUpdateConfig={handleUpdateConfig}
                onLaunch={handleLaunch}
                onStop={handleStop}
                onNavigate={navigateTo}
                onOpenLightbox={setLightboxIdx}
              />
            )}
            {activeTab === "downloads" && (
              <DownloadsPage
                config={config}
                pkg={pkg}
                processState={processState}
                downloadProgress={downloadProgress}
                liveLogs={liveLogs}
                onRefreshPackage={refreshPackage}
                onUpdateConfig={handleUpdateConfig}
              />
            )}
            {activeTab === "keys" && (
              <KeySystemPage
                config={config}
                hw={hw}
                license={license}
                onActivate={handleActivateKey}
                onDeactivate={handleDeactivateKey}
                onUpdateConfig={handleUpdateConfig}
              />
            )}
            {activeTab === "settings" && (
              <SettingsPage
                config={config}
                pkg={pkg}
                hw={hw}
                processState={processState}
                onUpdateConfig={handleUpdateConfig}
                onSelectProfile={handleSelectProfile}
                onRefreshPackage={refreshPackage}
              />
            )}
          </main>
        </div>
      )}

      <Lightbox
        items={GTA_GALLERY}
        index={lightboxIdx}
        onClose={() => setLightboxIdx(null)}
        onChangeIndex={setLightboxIdx}
      />

      {toast && (
        <div
          style={{
            position: "fixed",
            bottom: 18,
            right: 20,
            zIndex: 80,
            background: "#181c24",
            border: "1px solid #3c4454",
            borderRadius: 9,
            padding: "9px 14px",
            fontSize: 12.5,
            color: "#f3f4f6",
            boxShadow: "0 12px 30px rgba(0,0,0,0.6)",
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
