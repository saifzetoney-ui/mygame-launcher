# VI Launcher Key Server

Lightweight, zero-dependency HTTP server for issuing, validating, device-binding (HWID), and revoking short `VI-XXXX-XXXX-XXXX-XXXX` activation keys.

## Quick Start

```powershell
# Generate Ed25519 offline keypair + initial online key database
npm run init-keys

# Start the key verification server (default http://127.0.0.1:4780)
npm run key-server
```

## CLI Key Generation

```powershell
# Offline signed Ed25519 key (no server required)
npm run keygen -- --offline --tier FOUNDER --label "VIP" --days 0

# Online short key registered into key-server/server-data.json
npm run keygen -- --online --tier PRO --label "Friend Access" --days 30 --max-devices 1
```

## Admin HTTP Endpoints

Pass `Authorization: Bearer <adminSecret>` (found in `keys/admin-secret.txt` or `key-server/server-data.json`):

- `GET /api/admin/keys` — list all keys and bound HWID counts
- `POST /api/admin/keys` — body `{ "tier": "PRO", "label": "Beta", "days": 30, "maxDevices": 1 }`
- `POST /api/admin/revoke` — body `{ "key": "VI-...", "revoked": true }`
