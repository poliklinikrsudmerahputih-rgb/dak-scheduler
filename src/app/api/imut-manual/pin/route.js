import bcrypt from "bcrypt";
import { NextResponse } from "next/server";
import {
  ensureImutManualTables,
  getImutManualMainSession,
  getImutManualSettings,
  IMUT_MANUAL_ROOM
} from "@/lib/imut-manual-access.mjs";
import { isValidManualPicPin } from "@/lib/imut-manual-validation.mjs";
import { turso } from "@/lib/turso";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    await ensureImutManualTables();
    const [settings, session] = await Promise.all([
      getImutManualSettings(),
      getImutManualMainSession()
    ]);
    return NextResponse.json({
      configured: Boolean(settings),
      can_manage: Boolean(session)
    });
  } catch (error) {
    console.error("Gagal memuat pengaturan PIN IMUT manual:", error);
    return NextResponse.json({ error: "Gagal memuat pengaturan PIN IMUT manual." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getImutManualMainSession();
    if (!session) {
      return NextResponse.json({ error: "Pengaturan PIN hanya dapat diubah oleh akun DAK-PRO di ruangan POLIKLINIK." }, { status: 401 });
    }

    const body = await request.json();
    const pin = String(body?.pin || "");
    if (!isValidManualPicPin(pin)) {
      return NextResponse.json({ error: "PIN harus terdiri dari 6 sampai 12 angka." }, { status: 400 });
    }

    await ensureImutManualTables();
    const pinHash = await bcrypt.hash(pin, 10);
    const updatedAt = new Date().toISOString();
    await turso.execute({
      sql: `INSERT INTO imut_manual_settings
              (ruangan, pin_hash, pin_updated_at, updated_by_id, updated_by_nama)
            VALUES (?, ?, ?, ?, ?)
            ON CONFLICT(ruangan) DO UPDATE SET
              pin_hash = excluded.pin_hash,
              pin_updated_at = excluded.pin_updated_at,
              updated_by_id = excluded.updated_by_id,
              updated_by_nama = excluded.updated_by_nama`,
      args: [IMUT_MANUAL_ROOM, pinHash, updatedAt, session.id, session.nama]
    });

    return NextResponse.json({ success: true, configured: true });
  } catch (error) {
    console.error("Gagal menyimpan pengaturan PIN IMUT manual:", error);
    return NextResponse.json({ error: "Gagal menyimpan PIN IMUT manual." }, { status: 500 });
  }
}
