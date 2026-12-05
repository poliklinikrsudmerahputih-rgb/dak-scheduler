import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import {
  ensureArchivePinTables,
  getArchivePinManagerSession,
  getArchivePinSettings,
  isValidArchivePin,
  normalizeArchivePinType,
  saveArchivePinSettings,
} from "@/lib/archive-pin-access.mjs";

export const dynamic = "force-dynamic";

async function getType(context) {
  const { type } = await context.params;
  return normalizeArchivePinType(type);
}

export async function GET(_request, context) {
  try {
    const type = await getType(context);
    if (!type) return NextResponse.json({ error: "Jenis arsip tidak valid." }, { status: 404 });

    const manager = await getArchivePinManagerSession();
    if (!manager) {
      return NextResponse.json({ error: "Masuk dengan akun ruangan untuk mengatur PIN arsip." }, { status: 401 });
    }

    await ensureArchivePinTables();
    const settings = await getArchivePinSettings(type, manager.ruangan);
    return NextResponse.json({
      success: true,
      can_manage: true,
      configured: Boolean(settings),
      ruangan: manager.ruangan,
      session_hours: 8,
    });
  } catch (error) {
    console.error("Gagal memuat pengaturan PIN arsip:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat pengaturan PIN arsip." }, { status: 500 });
  }
}

export async function POST(request, context) {
  try {
    const type = await getType(context);
    if (!type) return NextResponse.json({ error: "Jenis arsip tidak valid." }, { status: 404 });

    const manager = await getArchivePinManagerSession();
    if (!manager) {
      return NextResponse.json({ error: "Masuk dengan akun ruangan untuk mengatur PIN arsip." }, { status: 401 });
    }

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format data PIN tidak valid." }, { status: 400 });
    }
    const pin = String(body?.pin || "");
    if (!isValidArchivePin(pin)) {
      return NextResponse.json({ error: "PIN harus terdiri dari 6 sampai 12 angka." }, { status: 400 });
    }

    await ensureArchivePinTables();
    const pinHash = await bcrypt.hash(pin, 10);
    await saveArchivePinSettings(type, manager, pinHash);
    return NextResponse.json({ success: true, configured: true, ruangan: manager.ruangan });
  } catch (error) {
    console.error("Gagal menyimpan pengaturan PIN arsip:", error);
    return NextResponse.json({ success: false, error: "Gagal menyimpan PIN arsip." }, { status: 500 });
  }
}
