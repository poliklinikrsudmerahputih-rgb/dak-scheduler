import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { getVerifiedSession } from "@/lib/verified-session";
import { turso } from "@/lib/turso";

export const IMUT_MANUAL_ROOM = "POLIKLINIK";
const accessCookieName = "imut_pic_access";

function getSigningSecret() {
  const secret = process.env.SESSION_SECRET || process.env.TURSO_AUTH_TOKEN;
  if (!secret) throw new Error("SESSION_SECRET atau TURSO_AUTH_TOKEN diperlukan untuk validasi akses PIC.");
  return secret;
}

export async function ensureImutManualTables() {
  await turso.execute(`CREATE TABLE IF NOT EXISTS imut_manual_settings (
    ruangan TEXT PRIMARY KEY,
    pin_hash TEXT NOT NULL,
    pin_updated_at TEXT NOT NULL,
    updated_by_id TEXT NOT NULL,
    updated_by_nama TEXT NOT NULL
  )`);
  await turso.execute(`CREATE TABLE IF NOT EXISTS imut_manual_capaian (
    id TEXT PRIMARY KEY,
    ruangan TEXT NOT NULL,
    periode_key TEXT NOT NULL,
    indikator_key TEXT NOT NULL,
    kelompok TEXT NOT NULL DEFAULT 'INM',
    indikator_nama TEXT NOT NULL,
    numerator TEXT NOT NULL DEFAULT '',
    denominator TEXT NOT NULL DEFAULT '',
    target TEXT NOT NULL DEFAULT '',
    capaian TEXT NOT NULL DEFAULT '',
    keterangan TEXT NOT NULL DEFAULT '',
    pic_nama TEXT NOT NULL,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (ruangan, periode_key, indikator_key)
  )`);
  const columns = await turso.execute("PRAGMA table_info(imut_manual_capaian)");
  if (!columns.rows?.some((column) => column.name === "kelompok")) {
    await turso.execute("ALTER TABLE imut_manual_capaian ADD COLUMN kelompok TEXT NOT NULL DEFAULT 'INM'");
  }
  await turso.execute(`CREATE TABLE IF NOT EXISTS imut_manual_pin_attempts (
    attempt_key TEXT PRIMARY KEY,
    attempts INTEGER NOT NULL,
    window_started_at INTEGER NOT NULL,
    blocked_until INTEGER NOT NULL DEFAULT 0
  )`);
}

export async function getImutManualMainSession() {
  const session = await getVerifiedSession();
  const id = Number(session?.id);
  const ruangan = String(session?.ruangan || "").trim().toUpperCase();
  const nama = String(session?.nama || session?.username || "").trim();
  if (!Number.isSafeInteger(id) || id <= 0 || !nama || ruangan !== IMUT_MANUAL_ROOM) return null;
  return { id: String(id), nama, ruangan };
}

async function readImutManualSettings() {
  const result = await turso.execute({
    sql: "SELECT pin_hash, pin_updated_at FROM imut_manual_settings WHERE ruangan = ? LIMIT 1",
    args: [IMUT_MANUAL_ROOM]
  });
  return result.rows?.[0] || null;
}

export async function getImutManualSettings() {
  return readImutManualSettings();
}

function signPayload(encodedPayload) {
  return createHmac("sha256", getSigningSecret()).update(encodedPayload).digest("base64url");
}

function createAccessToken(pinUpdatedAt) {
  const payload = {
    ruangan: IMUT_MANUAL_ROOM,
    pin_updated_at: pinUpdatedAt,
    exp: Date.now() + 8 * 60 * 60 * 1000
  };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  return `${encodedPayload}.${signPayload(encodedPayload)}`;
}

function readAccessToken(value) {
  const [encodedPayload, signature, extra] = String(value || "").split(".");
  if (!encodedPayload || !signature || extra) return null;

  try {
    const expected = Buffer.from(signPayload(encodedPayload), "base64url");
    const received = Buffer.from(signature, "base64url");
    if (expected.length !== received.length || !timingSafeEqual(expected, received)) return null;
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    if (payload.ruangan !== IMUT_MANUAL_ROOM || Number(payload.exp) <= Date.now()) return null;
    return payload;
  } catch (error) {
    if (error instanceof SyntaxError) return null;
    throw error;
  }
}

export function setImutManualAccessCookie(response, pinUpdatedAt) {
  response.cookies.set(accessCookieName, createAccessToken(pinUpdatedAt), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    maxAge: 60 * 60 * 8,
    path: "/",
    sameSite: "lax"
  });
}

export async function hasImutManualPicAccess() {
  const cookie = (await cookies()).get(accessCookieName);
  const payload = readAccessToken(cookie?.value);
  if (!payload) return false;

  const settings = await readImutManualSettings();
  return Boolean(settings && payload.pin_updated_at === settings.pin_updated_at);
}

export function getImutManualAttemptKey(request) {
  const address = String(
    request.headers.get("x-real-ip")
    || request.headers.get("x-forwarded-for")?.split(",")[0]
    || "unknown"
  ).trim();
  return createHmac("sha256", getSigningSecret())
    .update(`${IMUT_MANUAL_ROOM}:${address}`)
    .digest("hex");
}
