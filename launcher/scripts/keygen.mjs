import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const privPath = path.join(root, "keys", "ed25519-private.pem");
const serverDataFile = path.join(root, "key-server", "server-data.json");

function parseArgs(argv) {
  const opts = {
    mode: "offline",
    tier: "PRO",
    label: "Standard License",
    days: 0,
    hwid: null,
    maxDevices: 1,
    count: 1,
  };
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === "--online") opts.mode = "online";
    else if (a === "--offline") opts.mode = "offline";
    else if (a === "--tier") opts.tier = String(argv[++i] || "PRO").toUpperCase();
    else if (a === "--label") opts.label = String(argv[++i] || "License");
    else if (a === "--days") opts.days = Number(argv[++i] || 0);
    else if (a === "--hwid") opts.hwid = String(argv[++i] || "").trim() || null;
    else if (a === "--max-devices") opts.maxDevices = Math.max(1, Number(argv[++i] || 1));
    else if (a === "--count") opts.count = Math.max(1, Number(argv[++i] || 1));
  }
  return opts;
}

function makeShortKey() {
  const alpha = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const group = () =>
    Array.from({ length: 4 }, () => alpha[crypto.randomInt(alpha.length)]).join("");
  return `VI-${group()}-${group()}-${group()}-${group()}`;
}

function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.mode === "offline") {
    if (!fs.existsSync(privPath)) {
      console.error("Missing keys/ed25519-private.pem. Run `npm run init-keys` first.");
      process.exit(1);
    }
    const privateKeyPem = fs.readFileSync(privPath, "utf8");
    const nowSec = Math.floor(Date.now() / 1000);
    for (let i = 0; i < opts.count; i += 1) {
      const payload = {
        v: 1,
        id: crypto.randomBytes(4).toString("hex").toUpperCase(),
        t: opts.tier,
        l: opts.label,
        iat: nowSec,
        exp: opts.days > 0 ? nowSec + opts.days * 86400 : 0,
        hw: opts.hwid,
      };
      const b64 = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
      const sig = crypto.sign(null, Buffer.from(b64, "utf8"), privateKeyPem).toString("base64url");
      console.log(`VI1.${b64}.${sig}`);
    }
    return;
  }

  let db = { adminSecret: crypto.randomBytes(24).toString("hex"), keys: {} };
  if (fs.existsSync(serverDataFile)) {
    db = JSON.parse(fs.readFileSync(serverDataFile, "utf8"));
  }
  const expiresAt =
    opts.days > 0 ? new Date(Date.now() + opts.days * 86400 * 1000).toISOString() : null;
  for (let i = 0; i < opts.count; i += 1) {
    const key = makeShortKey();
    db.keys[key] = {
      key,
      id: crypto.randomBytes(4).toString("hex").toUpperCase(),
      tier: opts.tier,
      label: opts.label,
      maxDevices: opts.maxDevices,
      hwids: opts.hwid ? [opts.hwid] : [],
      revoked: false,
      createdAt: new Date().toISOString(),
      expiresAt,
    };
    console.log(key);
  }
  fs.writeFileSync(serverDataFile, JSON.stringify(db, null, 2), "utf8");
}

main();
