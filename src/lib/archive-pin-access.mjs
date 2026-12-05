import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { isValidManualPicPin } from "@/lib/imut-manual-validation.mjs";
import { getVerifiedSession } from "@/lib/verified-session";
import { turso } from "@/lib/turso";

export const archivePinTypes = ["skrining", "serah-terima"];

const accessCookieNames = {
  skrining: "arsip_skrining_pin",
  "serah-terima": "arsip_serah_terima_pin",
};

const attemptWindowMs = 15 * 60 * 1000;
const attemptLimit = 5;

export function normalizeArchivePinType(value) {
  return archivePinTypes.includes(value) ? value : null;
}

export function normalizeArchiveRoom(value) {
  const room = String(value || "").trim().toUpperCase();
  return room.length > 0 && room.length <= 100 ? room : null;
}

export function isValidArchivePin(value) {
  return isValidManualPicPin(value);
}

function getSigningSecret() {
  const secret = process.env.SESSION_SECRET || process.env.TURSO_AUTH_TOKEN;
  if (!secret) throw new Error("SESSION_SECRET atau TURSO_AUTH_TOKEN diperlukan untuk validasi PIN arsip.");
  return secret;
}

export async function ensureArchivePinTables() {
  await turso.execute(`CREATE TABLE IF NOT EXISTS archive_pin_settings (
    archive_type TEXT NOT NULL,
    ruangan TEXT NOT NULL,
    pin_hash TEXT NOT NULL,
    pin_updated_at TEXT NOT NULL,
    updated_by_id TEXT NOT NULL,
    updated_by_nama TEXT NOT NULL,
    PRIMARY KEY (archive_type, ruangan)
  )`);
  await turso.execute(`CREATE TABLE IF NOT EXISTS archive_pin_attempts (
    attempt_key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL,
    window_started_at INTEGER NOT NULL,
    blocked_until INTEGER NOT NULL DEFAULT 0
  )`);
}

export async function getArchivePinManagerSession() {
  const session = await getVerifiedSession();
  const id = Number(session?.id);
  const ruangan = normalizeArchiveRoom(session?.ruangan);
  const nama = String(session?.nama || session?.username || "").trim();
  if (!Number.isSafeInteger(id) || id <= 0 || !ruangan || !nama) return null;
  return { id: String(id), nama, ruangan };
}

export async function getArchivePinSettings(type, room) {
  const normalizedType = normalizeArchivePinType(type);
  const normalizedRoom = normalizeArchiveRoom(room);
  if (!normalizedType || !normalizedRoom) return null;

  const result = await turso.execute({
    sql: `SELECT pin_hash, pin_updated_at
          FROM archive_pin_settings
          WHERE archive_type = ? AND ruangan = ?
          LIMIT 1`,
    args: [normalizedType, normalizedRoom],
  });
  return result.rows?.[0] || null;
}

export async function saveArchivePinSettings(type, manager, pinHash) {
  const updatedAt = new Date().toISOString();
  await turso.execute({
    sql: `INSERT INTO archive_pin_settings
            (archive_type, ruangan, pin_hash, pin_updated_at, updated_by_id, updated_by_nama)
          VALUES (?, ?, ?, ?, ?, ?)
          ON CONFLICT(archive_type, ruangan) DO UPDATE SET
            pin_hash = excluded.pin_hash,
            pin_updated_at = excluded.pin_updated_at,
            updated_by_id = excluded.updated_by_id,
            updated_by_nama = excluded.updated_by_nama`,
    args: [type, manager.ruangan, pinHash, updatedAt, manager.id, manager.nama],
  });
  return updatedAt;
}

function getAttemptSigningKey() {
  return getSigningSecret();
}

export function getArchivePinAttemptKey(request, type) {
  const address = String(
    request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]
    || "unknown",
  ).trim();
  return createHmac("sha256", getAttemptSigningKey())
    .update(`${type}:${address}`)
    .digest("hex");
}

export async function getArchivePinAttemptState(attemptKey, now) {
  const result = await turso.execute({
    sql: `SELECT attempts, window_started_at, blocked_until
          FROM archive_pin_attempts
          WHERE attempt_key = ?
          LIMIT 1`,
    args: [attemptKey],
  });
  const row = result.rows?.[0];
  if (!row) return { attempts: 0, windowStartedAt: now, blockedUntil: 0 };
  if (Number(row.blocked_until) > now) {
    return {
      attempts: Number(row.attempts) || 0,
      windowStartedAt: Number(row.window_started_at) || now,
      blockedUntil: Number(row.blocked_until),
    };
  }
  if (now - Number(row.window_started_at) >= attemptWindowMs) {
    return { attempts: 0, windowStartedAt: now, blockedUntil: 0 };
  }
  return {
    attempts: Number(row.attempts) || 0,
    windowStartedAt: Number(row.window_started_at) || now,
    blockedUntil: 0,
  };
}

export async function saveArchivePinFailedAttempt(attemptKey, state, now) {
  const attempts = state.attempts + 1;
  const blockedUntil = attempts >= attemptLimit ? now + attemptWindowMs : 0;
  await turso.execute({
    sql: `INSERT INTO archive_pin_attempts
            (attempt_key, attempts, window_started_at, blocked_until)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(attempt_key) DO UPDATE SET
            attempts = excluded.attempts,
            window_started_at = excluded.window_started_at,
            blocked_until = excluded.blocked_until`,
    args: [attemptKey, attempts, state.windowStartedAt, blockedUntil],
  });
  return blockedUntil;
}

export async function clearArchivePinAttempts(attemptKey) {
  await turso.execute({
    sql: "DELETE FROM archive_pin_attempts WHERE attempt_key = ?",
    args: [attemptKey],
  });
}

function signPayload(encodedPayload) {
  return createHmac("sha256", getSigningSecret()).update(encodedPayload).digest("base64url");
}

function createAccessToken(type, room, pinUpdatedAt) {
  const payload = {
    archive_type: type,
    ruangan: room,
    pin_updated_at: pinUpdatedAt,
    exp: Date.now() + 8 * 60 * 60 * 1000,
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encodedPayload}.${signPayload(encodedPayload)}`;
}

function readAccessToken(type, value) {
  const [encodedPayload, signature, extra] = String(value || "").split(".");
  if (!encodedPayload || !signature || extra) return null;

  try {
    const expected = Buffer.from(signPayload(encodedPayload), "base64url");
    const received = Buffer.from(signature, "base64url");
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    const room = normalizeArchiveRoom(payload.ruangan);
    const expiresAt = Number(payload.exp);
    if (
      payload.archive_type !== type ||
      !room ||
      typeof payload.pin_updated_at !== "string" ||
      !Number.isSafeInteger(expiresAt) ||
      expiresAt <= Date.now()
    ) return null;
    return { ...payload, ruangan: room };
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export function setArchivePinAccessCookie(response, type, room, pinUpdatedAt) {
  response.cookies.set(
    accessCookieNames[type],
    createAccessToken(type, room, pinUpdatedAt),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 8,
      path: "/api",
      sameSite: "lax",
    },
  );
}

export async function getArchiveReadSession(type) {
  const normalizedType = normalizeArchivePinType(type);
  if (!normalizedType) return null;

  const session = await getVerifiedSession();
  const sessionRoom = normalizeArchiveRoom(session?.ruangan);
  if (sessionRoom) return { ruangan: sessionRoom };

  const cookie = (await cookies()).get(accessCookieNames[normalizedType]);
  const payload = readAccessToken(normalizedType, cookie?.value);
  if (!payload) return null;

  await ensureArchivePinTables();
  const settings = await getArchivePinSettings(normalizedType, payload.ruangan);
  if (!settings || settings.pin_updated_at !== payload.pin_updated_at) return null;
  return { ruangan: payload.ruangan };
}
