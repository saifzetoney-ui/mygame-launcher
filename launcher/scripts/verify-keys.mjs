import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pubPem = fs.readFileSync(path.join(root, "keys", "ed25519-public.pem"), "utf8");

function verifyOffline(key, hwid) {
  const parts = key.split(".");
  assert.equal(parts.length, 3);
  assert.equal(parts[0], "VI1");
  const [, payloadB64, sigB64] = parts;
  const sigOk = crypto.verify(
    null,
    Buffer.from(payloadB64, "utf8"),
    pubPem,
    Buffer.from(sigB64, "base64url")
  );
  if (!sigOk) return { ok: false, reason: "bad-sig" };
  const payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.exp && payload.exp < nowSec) return { ok: false, reason: "expired" };
  if (payload.hw && payload.hw !== hwid) return { ok: false, reason: "hwid-mismatch" };
  return { ok: true, payload };
}

async function run() {
  // 1. Test offline keygen + verification
  const generated = execFileSync(
    process.execPath,
    ["scripts/keygen.mjs", "--offline", "--tier", "VIP", "--label", "VerifyTest", "--days", "7"],
    { cwd: root, encoding: "utf8" }
  ).trim();
  const resValid = verifyOffline(generated, "HWID1234");
  assert.equal(resValid.ok, true);
  assert.equal(resValid.payload.t, "VIP");
  assert.equal(resValid.payload.l, "VerifyTest");

  // Tampered key must fail
  const tampered = generated.slice(0, -4) + "AAAA";
  assert.equal(verifyOffline(tampered, "HWID1234").ok, false);

  // HWID-bound key must reject wrong HWID and accept matching HWID
  const hwidKey = execFileSync(
    process.execPath,
    ["scripts/keygen.mjs", "--offline", "--tier", "PRO", "--hwid", "DEAD1234BEEF5678"],
    { cwd: root, encoding: "utf8" }
  ).trim();
  assert.equal(verifyOffline(hwidKey, "OTHER0000").ok, false);
  assert.equal(verifyOffline(hwidKey, "DEAD1234BEEF5678").ok, true);
  console.log("PASS: Offline Ed25519 keygen, signature verification, tamper check, HWID binding.");

  // 2. Test online key-server in isolated temp port + temp DB backup
  const serverDbPath = path.join(root, "key-server", "server-data.json");
  const backupDb = fs.readFileSync(serverDbPath, "utf8");
  const testPort = 4799;
  const serverProc = spawn(process.execPath, ["key-server/server.mjs"], {
    cwd: root,
    env: { ...process.env, KEY_SERVER_PORT: String(testPort), KEY_SERVER_HOST: "127.0.0.1" },
    stdio: "pipe",
  });

  try {
    await new Promise((r) => setTimeout(r, 700));
    const base = `http://127.0.0.1:${testPort}`;
    const health = await fetch(`${base}/health`).then((r) => r.json());
    assert.equal(health.ok, true);

    const db = JSON.parse(backupDb);
    // Reject unauthorized admin request
    const unauth = await fetch(`${base}/api/admin/keys`, { method: "GET" });
    assert.equal(unauth.status, 401);

    // Issue key via admin API (maxDevices=1)
    const created = await fetch(`${base}/api/admin/keys`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${db.adminSecret}`,
      },
      body: JSON.stringify({ tier: "BETA", label: "AutoTest", days: 14, maxDevices: 1 }),
    }).then((r) => r.json());
    assert.equal(created.ok, true);
    const issuedKey = created.record.key;

    // Activate on device A
    const actA = await fetch(`${base}/api/keys/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: issuedKey, hwid: "DEVICE_A" }),
    }).then((r) => r.json());
    assert.equal(actA.ok, true);

    // Device B rejected (maxDevices=1)
    const actB = await fetch(`${base}/api/keys/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: issuedKey, hwid: "DEVICE_B" }),
    });
    assert.equal(actB.status, 403);

    // Deactivate device A, then device B succeeds
    const deactA = await fetch(`${base}/api/keys/deactivate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: issuedKey, hwid: "DEVICE_A" }),
    }).then((r) => r.json());
    assert.equal(deactA.ok, true);

    const actB2 = await fetch(`${base}/api/keys/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: issuedKey, hwid: "DEVICE_B" }),
    }).then((r) => r.json());
    assert.equal(actB2.ok, true);

    // Revoke key -> activation rejected
    const rev = await fetch(`${base}/api/admin/revoke`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${db.adminSecret}`,
      },
      body: JSON.stringify({ key: issuedKey, revoked: true }),
    }).then((r) => r.json());
    assert.equal(rev.ok, true);

    const actRevoked = await fetch(`${base}/api/keys/activate`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key: issuedKey, hwid: "DEVICE_B" }),
    });
    assert.equal(actRevoked.status, 403);
    console.log("PASS: Online key-server API (health, auth, issue, activate, device limit, deactivate, revoke).");
  } finally {
    serverProc.kill("SIGTERM");
    fs.writeFileSync(serverDbPath, backupDb, "utf8");
  }
}

run().catch((err) => {
  console.error(err);
  process.exit(1);
});
