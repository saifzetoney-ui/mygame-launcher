import crypto from "node:crypto";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const dir = path.dirname(fileURLToPath(import.meta.url));
const dbPath = path.join(dir, "server-data.json");
const port = Number(process.env.KEY_SERVER_PORT || 4780);
const host = process.env.KEY_SERVER_HOST || "127.0.0.1";

function loadDb() {
  if (!fs.existsSync(dbPath)) {
    const initial = {
      adminSecret: process.env.KEY_ADMIN_SECRET || crypto.randomBytes(24).toString("hex"),
      keys: {},
    };
    fs.writeFileSync(dbPath, JSON.stringify(initial, null, 2), "utf8");
    return initial;
  }
  return JSON.parse(fs.readFileSync(dbPath, "utf8"));
}

function saveDb(db) {
  const tmp = dbPath + ".tmp";
  fs.writeFileSync(tmp, JSON.stringify(db, null, 2), "utf8");
  fs.renameSync(tmp, dbPath);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (c) => {
      total += c.length;
      if (total > 64 * 1024) {
        reject(new Error("Body too large"));
        req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on("end", () => {
      try {
        const text = Buffer.concat(chunks).toString("utf8").trim();
        resolve(text ? JSON.parse(text) : {});
      } catch {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function sendJson(res, status, data) {
  const payload = JSON.stringify(data);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Content-Length": Buffer.byteLength(payload),
  });
  res.end(payload);
}

function isAuthorizedAdmin(req, adminSecret) {
  const auth = req.headers.authorization || "";
  if (!auth.startsWith("Bearer ")) return false;
  const token = auth.slice(7).trim();
  const a = Buffer.from(token);
  const b = Buffer.from(adminSecret);
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

function makeShortKey() {
  const alpha = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const group = () =>
    Array.from({ length: 4 }, () => alpha[crypto.randomInt(alpha.length)]).join("");
  return `VI-${group()}-${group()}-${group()}-${group()}`;
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url || "/", `http://${host}:${port}`);
    const db = loadDb();

    if (req.method === "GET" && url.pathname === "/health") {
      return sendJson(res, 200, { ok: true, keyCount: Object.keys(db.keys).length });
    }

    if (req.method === "POST" && url.pathname === "/api/keys/activate") {
      const body = await readJsonBody(req);
      const rawKey = String(body.key || "").trim().toUpperCase();
      const hwid = String(body.hwid || "").trim();
      const record = db.keys[rawKey];

      if (!record) {
        return sendJson(res, 404, { ok: false, message: "Key not found." });
      }
      if (record.revoked) {
        return sendJson(res, 403, { ok: false, message: "Key has been revoked." });
      }
      if (record.expiresAt && Date.parse(record.expiresAt) < Date.now()) {
        return sendJson(res, 403, { ok: false, message: "Key has expired." });
      }
      if (hwid) {
        if (!record.hwids.includes(hwid)) {
          if (record.hwids.length >= (record.maxDevices || 1)) {
            return sendJson(res, 403, {
              ok: false,
              message: `Device activation limit reached (${record.maxDevices}).`,
            });
          }
          record.hwids.push(hwid);
          saveDb(db);
        }
      }
      return sendJson(res, 200, {
        ok: true,
        id: record.id,
        tier: record.tier,
        label: record.label,
        issuedAt: record.createdAt,
        expiresAt: record.expiresAt,
        maxDevices: record.maxDevices,
        boundDevices: record.hwids.length,
      });
    }

    if (req.method === "POST" && url.pathname === "/api/keys/deactivate") {
      const body = await readJsonBody(req);
      const rawKey = String(body.key || "").trim().toUpperCase();
      const hwid = String(body.hwid || "").trim();
      const record = db.keys[rawKey];
      if (!record) {
        return sendJson(res, 404, { ok: false, message: "Key not found." });
      }
      record.hwids = record.hwids.filter((x) => x !== hwid);
      saveDb(db);
      return sendJson(res, 200, { ok: true });
    }

    if (url.pathname.startsWith("/api/admin/")) {
      if (!isAuthorizedAdmin(req, db.adminSecret)) {
        return sendJson(res, 401, { ok: false, message: "Unauthorized" });
      }

      if (req.method === "GET" && url.pathname === "/api/admin/keys") {
        return sendJson(res, 200, { ok: true, keys: Object.values(db.keys) });
      }

      if (req.method === "POST" && url.pathname === "/api/admin/keys") {
        const body = await readJsonBody(req);
        const key = makeShortKey();
        const days = Number(body.days || 0);
        const record = {
          key,
          id: crypto.randomBytes(4).toString("hex").toUpperCase(),
          tier: String(body.tier || "PRO").toUpperCase(),
          label: String(body.label || "Issued License"),
          maxDevices: Math.max(1, Number(body.maxDevices || 1)),
          hwids: [],
          revoked: false,
          createdAt: new Date().toISOString(),
          expiresAt: days > 0 ? new Date(Date.now() + days * 86400 * 1000).toISOString() : null,
        };
        db.keys[key] = record;
        saveDb(db);
        return sendJson(res, 201, { ok: true, record });
      }

      if (req.method === "POST" && url.pathname === "/api/admin/revoke") {
        const body = await readJsonBody(req);
        const rawKey = String(body.key || "").trim().toUpperCase();
        const record = db.keys[rawKey];
        if (!record) {
          return sendJson(res, 404, { ok: false, message: "Key not found." });
        }
        record.revoked = body.revoked !== false;
        saveDb(db);
        return sendJson(res, 200, { ok: true, record });
      }
    }

    sendJson(res, 404, { ok: false, message: "Not found" });
  } catch (err) {
    sendJson(res, 400, { ok: false, message: err instanceof Error ? err.message : "Bad request" });
  }
});

server.listen(port, host, () => {
  console.log(`VI Launcher Key Server listening on http://${host}:${port}`);
});
