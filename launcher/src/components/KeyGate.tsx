import { useState } from "react";
import { Check, Copy, KeyRound, Lock, Server, ShieldCheck } from "lucide-react";
import { GTA_HERO_BACKGROUNDS, GTA_LOGO } from "../data/media";

interface KeyGateProps {
  hwid: string;
  keyServerUrl: string;
  onUpdateKeyServerUrl: (url: string) => Promise<void>;
  onActivate: (rawKey: string) => Promise<{ ok: boolean; message: string }>;
}

export function KeyGate({
  hwid,
  keyServerUrl,
  onUpdateKeyServerUrl,
  onActivate,
}: KeyGateProps) {
  const [keyInput, setKeyInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [showServerCfg, setShowServerCfg] = useState(false);
  const [serverDraft, setServerDraft] = useState(keyServerUrl);
  const [copiedHwid, setCopiedHwid] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!keyInput.trim() || busy) return;
    setBusy(true);
    setErrorMsg(null);
    try {
      const res = await onActivate(keyInput.trim());
      if (!res.ok) {
        setErrorMsg(res.message);
      }
    } finally {
      setBusy(false);
    }
  }

  function copyHwid() {
    navigator.clipboard.writeText(hwid);
    setCopiedHwid(true);
    setTimeout(() => setCopiedHwid(false), 1600);
  }

  return (
    <div className="keygate-overlay">
      <img
        src={GTA_HERO_BACKGROUNDS[0].src}
        alt="Grand Theft Auto VI"
        className="keygate-bg"
      />

      <form className="keygate-card" onSubmit={handleSubmit}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <img src={GTA_LOGO} alt="Grand Theft Auto VI" style={{ height: 48, width: "auto" }} />
          <span className="pill">
            <Lock size={12} />
            <span>KEY REQUIRED</span>
          </span>
        </div>

        <div>
          <h2 style={{ margin: "0 0 6px", fontSize: 19, fontWeight: 700 }}>
            Activate VI Launcher
          </h2>
          <p style={{ margin: 0, fontSize: 13, color: "var(--text-secondary)", lineHeight: 1.5 }}>
            Enter an offline signed key (<code className="mono">VI1....</code>) or an online license
            key (<code className="mono">VI-XXXX-XXXX-XXXX-XXXX</code>) to unlock your library and
            launch profiles.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "9px 12px",
            borderRadius: 8,
            background: "#101217",
            border: "1px solid var(--border-subtle)",
            fontSize: 12,
          }}
        >
          <span style={{ color: "var(--text-muted)" }}>Machine HWID</span>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <code className="mono" style={{ color: "var(--text-primary)" }}>
              {hwid || "Loading..."}
            </code>
            <button
              type="button"
              className="icon-btn"
              onClick={copyHwid}
              title="Copy Machine HWID"
            >
              {copiedHwid ? <Check size={13} /> : <Copy size={13} />}
            </button>
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
          <label style={{ fontSize: 12, fontWeight: 600, color: "var(--text-secondary)" }}>
            Activation Key
          </label>
          <input
            className="input-dark mono"
            value={keyInput}
            onChange={(e) => setKeyInput(e.target.value)}
            placeholder="VI1.<payload>.<signature> or VI-XXXX-XXXX-XXXX-XXXX"
            autoFocus
            style={{ width: "100%", height: 40, fontSize: 12.5 }}
          />
        </div>

        {errorMsg && (
          <div
            style={{
              padding: "9px 12px",
              borderRadius: 8,
              background: "rgba(153, 27, 27, 0.25)",
              border: "1px solid rgba(248, 113, 113, 0.35)",
              color: "#fca5a5",
              fontSize: 12.5,
            }}
          >
            {errorMsg}
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <button
            type="submit"
            className="btn btn-primary"
            style={{ flex: 1 }}
            disabled={busy || !keyInput.trim()}
          >
            <KeyRound size={15} />
            <span>{busy ? "Verifying..." : "Unlock Launcher"}</span>
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => setShowServerCfg((v) => !v)}
            title="Key Server Settings"
          >
            <Server size={15} />
          </button>
        </div>

        {showServerCfg && (
          <div
            style={{
              padding: 12,
              borderRadius: 8,
              background: "#101217",
              border: "1px solid var(--border-subtle)",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <span style={{ fontSize: 12, color: "var(--text-secondary)" }}>
              Online Key Server Endpoint (used for <code className="mono">VI-XXXX-...</code> keys)
            </span>
            <div style={{ display: "flex", gap: 8 }}>
              <input
                className="input-dark mono"
                value={serverDraft}
                onChange={(e) => setServerDraft(e.target.value)}
                placeholder="http://127.0.0.1:4780"
                style={{ flex: 1, height: 32, fontSize: 12 }}
              />
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => onUpdateKeyServerUrl(serverDraft)}
              >
                Save
              </button>
            </div>
          </div>
        )}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 8,
            fontSize: 11.5,
            color: "var(--text-muted)",
          }}
        >
          <ShieldCheck size={14} />
          <span>Ed25519 signature verification & optional online HWID activation.</span>
        </div>
      </form>
    </div>
  );
}
