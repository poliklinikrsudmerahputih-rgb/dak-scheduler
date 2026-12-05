import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import {
  clearArchivePinAttempts,
  ensureArchivePinTables,
  getArchivePinAttemptKey,
  getArchivePinAttemptState,
  getArchivePinSettings,
  isValidArchivePin,
  normalizeArchivePinType,
  normalizeArchiveRoom,
  saveArchivePinFailedAttempt,
  setArchivePinAccessCookie,
} from "@/lib/archive-pin-access.mjs";

export const dynamic = "force-dynamic";

export async function POST(request, context) {
  try {
    const { type: requestedType } = await context.params;
    const type = normalizeArchivePinType(requestedType);
    if (!type) return NextResponse.json({ error: "Jenis arsip tidak valid." }, { status: 404 });

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format data PIN tidak valid." }, { status: 400 });
    }

    const room = normalizeArchiveRoom(body?.ruangan);
    const pin = String(body?.pin || "");
    if (!room || !isValidArchivePin(pin)) {
      return NextResponse.json({ error: "Pilih ruangan dan masukkan PIN 6 sampai 12 angka." }, { status: 400 });
    }

    await ensureArchivePinTables();
    const now = Date.now();
    const attemptKey = getArchivePinAttemptKey(request, type);
    const attemptState = await getArchivePinAttemptState(attemptKey, now);
    if (attemptState.blockedUntil > now) {
      return NextResponse.json({ error: "Terlalu banyak percobaan PIN. Coba kembali dalam 15 menit." }, { status: 429 });
    }

    const settings = await getArchivePinSettings(type, room);
    if (!settings) {
      return NextResponse.json({ error: "PIN belum diatur untuk ruangan ini. Hubungi pengelola arsip." }, { status: 409 });
    }

    if (!await bcrypt.compare(pin, settings.pin_hash)) {
      const blockedUntil = await saveArchivePinFailedAttempt(attemptKey, attemptState, now);
      return NextResponse.json(
        { error: blockedUntil ? "Terlalu banyak percobaan PIN. Akses dibatasi selama 15 menit." : "PIN tidak sesuai." },
        { status: blockedUntil ? 429 : 401 },
      );
    }

    await clearArchivePinAttempts(attemptKey);
    const response = NextResponse.json({ success: true });
    setArchivePinAccessCookie(response, type, room, settings.pin_updated_at);
    return response;
  } catch (error) {
    console.error("Gagal memverifikasi PIN arsip:", error);
    return NextResponse.json({ success: false, error: "Gagal memverifikasi PIN arsip." }, { status: 500 });
  }
}
