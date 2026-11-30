import { useState } from "react";
import { Check, Copy, KeyRound, LockOpen, Server, Shield, Unplug } from "lucide-react";
import type { HardwareProbe, KeyLicenseState, LauncherConfig } from "../types/launcher";

interface KeySystemPageProps {
  config: LauncherConfig;
  hw: HardwareProbe | null;
  license: KeyLicenseState;
  onActivate: (rawKey: string) => Promise<{ ok: boolean; message: string }>;
  onDeactivate: () => Promise<void>;
  onUpdateConfig: (partial: Partial<LauncherConfig>) => Promise<void>;
}

export function KeySystemPage({
  config,
  hw,
  license,
  onActivate,
  onDeactivate,
  onUpdateConfig,
}: KeySystemPageProps) {
  const [newKey, setNewKey] = useState("");
  const [feedback, setFeedback] = useState<{ ok: boolean; text: string } | null>(null);
  const [serverUrlDraft, setServerUrlDraft] = useState(config.keyServerUrl);
  const [serverHealth, setServerHealth] = useState<string | null>(null);
  const [copiedHwid, setCopiedHwid] = useState(false);

  async function handleActivate(e: React.FormEvent) {
    e.preventDefault();
    if (!newKey.trim()) return;
    const res = await onActivate(newKey.trim());
    setFeedback({ ok: res.ok, text: res.message });
    if (res.ok) setNewKey("");
  }

  async function handlePingServer() {
    setServerHealth("Checking...");
    const clean = serverUrlDraft.trim().replace(/\/+$/, "");
    try {
      const resp = await fetch(`${clean}/health`);
      const data = (await resp.json()) as { ok?: boolean; keyCount?: number };
      if (resp.ok && data.ok) {
        setServerHealth(`Online · ${data.keyCount ?? 0} keys in store`);
      } else {
        setServerHealth(`HTTP ${resp.status}`);
      }
    } catch (err) {
      setServerHealth(err instanceof Error ? err.message : "Unreachable");
    }
  }

  return (
    <div className="page-pad" style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <div>
        <h1 style={{ margin: 0, fontSize: 22, fontWeight: 700 }}>Key System & Licensing</h1>
        <p style={{ margin: "4px 0 0", fontSize: 13, color: "var(--text-secondary)" }}>
          Cryptographic offline Ed25519 keys (<code className="mono">VI1....</code>) and optional
          HWID-bound server keys (<code className="mono">VI-XXXX-XXXX-XXXX-XXXX</code>)
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(340px, 1fr))",
          gap: 16,
        }}
      >
        {/* Active License Status */}
        <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card-title">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
              <Shield size={15} />
              <span>Current Activation</span>
            </span>
            <span className={`pill ${license.activated ? "ok" : "warn"}`}>
              {license.activated ? "ACTIVE" : "LOCKED"}
            </span>
          </div>

          <div style={{ fontSize: 12.5, display: "flex", flexDirection: "column", gap: 7 }}>
            <div className="status-row">
              <span>Tier / Label</span>
              <strong style={{ color: "var(--text-primary)" }}>
                {license.activated ? `${license.tier} · ${license.label}` : "None"}
              </strong>
            </div>
            <div className="status-row">
              <span>Verification Mode</span>
              <span className="mono">{license.mode}</span>
            </div>
            <div className="status-row">
              <span>Key Preview</span>
              <span className="mono">{license.keyPreview || "—"}</span>
            </div>
            <div className="status-row">
              <span>Expiration</span>
              <span>
                {license.expiresAt ? new Date(license.expiresAt).toLocaleString() : "Lifetime"}
              </span>
            </div>
            <div className="status-row">
              <span>Machine HWID</span>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span className="mono" style={{ color: "var(--text-primary)" }}>
                  {hw?.machineHwid || "..."}
                </span>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => {
                    if (!hw?.machineHwid) return;
                    navigator.clipboard.writeText(hw.machineHwid);
                    setCopiedHwid(true);
                    setTimeout(() => setCopiedHwid(false), 1500);
                  }}
                  title="Copy HWID"
                >
                  {copiedHwid ? <Check size={12} /> : <Copy size={12} />}
                </button>
              </div>
            </div>
          </div>

          {license.activated && (
            <button
              type="button"
              className="btn btn-danger btn-sm"
              style={{ marginTop: "auto" }}
              onClick={onDeactivate}
            >
              <Unplug size={13} />
              <span>Deactivate Key on This PC</span>
            </button>
          )}
        </div>

        {/* Enter / Switch Key */}
        <form className="card" onSubmit={handleActivate} style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <div className="card-title">
            <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
              <KeyRound size={15} />
              <span>Activate or Switch Key</span>
            </span>
          </div>

          <label style={{ fontSize: 12, color: "var(--text-secondary)" }}>
            Paste your offline Ed25519 key or online server key:
          </label>
          <input
            className="input-dark mono"
            value={newKey}
            onChange={(e) => setNewKey(e.target.value)}
            placeholder="VI1.<payload>.<signature> or VI-XXXX-XXXX-XXXX-XXXX"
          />

          {feedback && (
            <div
              style={{
                fontSize: 12.5,
                color: feedback.ok ? "var(--status-ok)" : "var(--status-err)",
              }}
            >
              {feedback.text}
            </div>
          )}

          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "auto", gap: 10 }}>
            <label style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 12.5, cursor: "pointer" }}>
              <input
                type="checkbox"
                checked={config.requireKeyGate}
                onChange={(e) => onUpdateConfig({ requireKeyGate: e.target.checked })}
              />
              <span>Require Key Gate at Startup</span>
            </label>

            <button type="submit" className="btn btn-primary btn-sm" disabled={!newKey.trim()}>
              <LockOpen size={13} />
              <span>Verify Key</span>
            </button>
          </div>
        </form>
      </div>

      {/* Key Server Configuration */}
      <div className="card" style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        <div className="card-title">
          <span style={{ display: "inline-flex", alignItems: "center", gap: 7 }}>
            <Server size={15} />
            <span>Online Key Server Configuration</span>
          </span>
          {serverHealth && <span className="pill">{serverHealth}</span>}
        </div>
        <div style={{ display: "flex", gap: 10, flexWrap: "wrap" }}>
          <input
            className="input-dark mono"
            style={{ flex: 1, minWidth: 260 }}
            value={serverUrlDraft}
            onChange={(e) => setServerUrlDraft(e.target.value)}
            placeholder="http://127.0.0.1:4780"
          />
          <button
            type="button"
            className="btn"
            onClick={() => onUpdateConfig({ keyServerUrl: serverUrlDraft.trim() })}
          >
            Save Endpoint
          </button>
          <button type="button" className="btn" onClick={handlePingServer}>
            Test Connection
          </button>
        </div>

        <div
          style={{
            marginTop: 4,
            padding: 12,
            borderRadius: 8,
            background: "#101217",
            border: "1px solid var(--border-subtle)",
            fontSize: 12,
            color: "var(--text-secondary)",
          }}
        >
          <div style={{ fontWeight: 600, color: "var(--text-primary)", marginBottom: 6 }}>
            Issuing New Keys (Admin CLI)
          </div>
          <pre className="mono" style={{ margin: 0, whiteSpace: "pre-wrap", color: "#cbd5e1" }}>
            {`# Offline Ed25519 signed key (works with zero server):\nnpm run keygen -- --offline --tier FOUNDER --label "VIP" --days 0\n\n# Online short key bound to key-server:\nnpm run keygen -- --online --tier PRO --label "Tester" --days 30 --max-devices 1\nnpm run key-server`}
          </pre>
        </div>
      </div>
    </div>
  );
}
