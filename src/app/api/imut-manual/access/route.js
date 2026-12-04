import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import {
  ensureImutManualTables,
  getImutManualAttemptKey,
  getImutManualSettings,
  setImutManualAccessCookie
} from "@/lib/imut-manual-access.mjs";
import { isValidManualPicPin } from "@/lib/imut-manual-validation.mjs";
import { turso } from "@/lib/turso";

export const dynamic = "force-dynamic";

const attemptWindowMs = 15 * 60 * 1000;
const attemptLimit = 5;

async function getAttemptState(attemptKey, now) {
  const result = await turso.execute({
    sql: "SELECT attempts, window_started_at, blocked_until FROM imut_manual_pin_attempts WHERE attempt_key = ? LIMIT 1",
    args: [attemptKey]
  });
  const row = result.rows?.[0];
  if (!row) return { attempts: 0, windowStartedAt: now, blockedUntil: 0 };
  if (Number(row.blocked_until) > now) {
    return {
      attempts: Number(row.attempts) || 0,
      windowStartedAt: Number(row.window_started_at) || now,
      blockedUntil: Number(row.blocked_until)
    };
  }
  if (now - Number(row.window_started_at) >= attemptWindowMs) {
    return { attempts: 0, windowStartedAt: now, blockedUntil: 0 };
  }
  return {
    attempts: Number(row.attempts) || 0,
    windowStartedAt: Number(row.window_started_at) || now,
    blockedUntil: 0
  };
}

async function saveFailedAttempt(attemptKey, state, now) {
  const attempts = state.attempts + 1;
  const blockedUntil = attempts >= attemptLimit ? now + attemptWindowMs : 0;
  await turso.execute({
    sql: `INSERT INTO imut_manual_pin_attempts
            (attempt_key, attempts, window_started_at, blocked_until)
          VALUES (?, ?, ?, ?)
          ON CONFLICT(attempt_key) DO UPDATE SET
            attempts = excluded.attempts,
            window_started_at = excluded.window_started_at,
            blocked_until = excluded.blocked_until`,
    args: [attemptKey, attempts, state.windowStartedAt, blockedUntil]
  });
  return blockedUntil;
}

export async function POST(request) {
  try {
    await ensureImutManualTables();
    const body = await request.json();
    const pin = String(body?.pin || "");
    if (!isValidManualPicPin(pin)) {
      return NextResponse.json({ error: "Masukkan PIN PIC yang terdiri dari 6 sampai 12 angka." }, { status: 400 });
    }

    const settings = await getImutManualSettings();
    if (!settings) {
      return NextResponse.json({ error: "PIN PIC belum dibuat oleh admin ruangan." }, { status: 409 });
    }

    const now = Date.now();
    const attemptKey = getImutManualAttemptKey(request);
    const attemptState = await getAttemptState(attemptKey, now);
    if (attemptState.blockedUntil > now) {
      return NextResponse.json(
        { error: "Terlalu banyak percobaan PIN. Coba kembali dalam 15 menit." },
        { status: 429 }
      );
    }

    if (!await bcrypt.compare(pin, settings.pin_hash)) {
      const blockedUntil = await saveFailedAttempt(attemptKey, attemptState, now);
      return NextResponse.json(
        { error: blockedUntil ? "Terlalu banyak percobaan PIN. Akses dibatasi selama 15 menit." : "PIN PIC tidak sesuai." },
        { status: blockedUntil ? 429 : 401 }
      );
    }

    await turso.execute({
      sql: "DELETE FROM imut_manual_pin_attempts WHERE attempt_key = ?",
      args: [attemptKey]
    });
    const response = NextResponse.json({ success: true });
    setImutManualAccessCookie(response, settings.pin_updated_at);
    return response;
  } catch (error) {
    console.error("Gagal memverifikasi PIN IMUT manual:", error);
    return NextResponse.json({ error: "Gagal memverifikasi PIN PIC." }, { status: 500 });
  }
}
