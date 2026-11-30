import { contextBridge, ipcRenderer } from "electron";
import type {
  DownloadProgressEvent,
  LauncherConfig,
  RunningProcessState,
  RuntimeFlavor,
  TaskLogEvent,
  ViLauncherApi,
} from "../src/types/launcher";

const api: ViLauncherApi = {
  windowControl: (action) => ipcRenderer.invoke("window:control", action),
  isMaximized: () => ipcRenderer.invoke("window:isMaximized"),
  getHardware: () => ipcRenderer.invoke("system:hardware"),
  getConfig: () => ipcRenderer.invoke("config:get"),
  saveConfig: (partial: Partial<LauncherConfig>) =>
    ipcRenderer.invoke("config:save", partial),
  inspectPackage: (rootOverride?: string) =>
    ipcRenderer.invoke("package:inspect", rootOverride),
  pickFolder: (title?: string) => ipcRenderer.invoke("dialog:pickFolder", title),
  pickFile: (title?: string, filterName?: string, extensions?: string[]) =>
    ipcRenderer.invoke("dialog:pickFile", title, filterName, extensions),
  openPath: (targetPath: string) => ipcRenderer.invoke("shell:openPath", targetPath),
  readLogTail: (filePath: string, maxLines = 180) =>
    ipcRenderer.invoke("logs:readTail", filePath, maxLines),
  getStats: () => ipcRenderer.invoke("stats:get"),
  getLicenseState: () => ipcRenderer.invoke("keys:state"),
  activateKey: (rawKey: string) => ipcRenderer.invoke("keys:activate", rawKey),
  deactivateKey: () => ipcRenderer.invoke("keys:deactivate"),
  checkCoolFoxReleases: () => ipcRenderer.invoke("releases:coolFox"),
  installCoolFoxRelease: (zipUrl, shaUrl, tagName) =>
    ipcRenderer.invoke("releases:installCoolFox", zipUrl, shaUrl, tagName),
  runVictoryUtility: (runtime: RuntimeFlavor, subcommand) =>
    ipcRenderer.invoke("victory:utility", runtime, subcommand),
  launchGame: () => ipcRenderer.invoke("game:launch"),
  stopActiveProcess: () => ipcRenderer.invoke("process:stop"),
  getProcessState: () => ipcRenderer.invoke("process:state"),
  syncVictoryToml: () => ipcRenderer.invoke("config:syncVictoryToml"),
  onProcessState: (cb: (state: RunningProcessState) => void) => {
    const handler = (_: unknown, state: RunningProcessState) => cb(state);
    ipcRenderer.on("process:state", handler);
    return () => ipcRenderer.removeListener("process:state", handler);
  },
  onLogLine: (cb: (ev: TaskLogEvent) => void) => {
    const handler = (_: unknown, ev: TaskLogEvent) => cb(ev);
    ipcRenderer.on("task:log", handler);
    return () => ipcRenderer.removeListener("task:log", handler);
  },
  onDownloadProgress: (cb: (ev: DownloadProgressEvent) => void) => {
    const handler = (_: unknown, ev: DownloadProgressEvent) => cb(ev);
    ipcRenderer.on("download:progress", handler);
    return () => ipcRenderer.removeListener("download:progress", handler);
  },
};

contextBridge.exposeInMainWorld("viLauncher", api);
