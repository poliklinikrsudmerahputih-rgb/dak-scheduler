import { NextResponse } from "next/server";
import { turso } from "@/lib/turso";
import { getRegisteredRuangan } from "@/lib/pasien-identitas";
import { normalizePetugasName } from "@/lib/skrining-petugas-signatures.mjs";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const searchParams = new URL(request.url).searchParams;
    const requestedRoom = String(searchParams.get("ruangan") || "").trim();
    const namaPetugas = normalizePetugasName(searchParams.get("nama_petugas"));
    if (!requestedRoom || !namaPetugas || namaPetugas.length > 160) {
      return NextResponse.json({ error: "Ruangan dan nama petugas wajib diisi dengan benar." }, { status: 400 });
    }

    const ruangan = await getRegisteredRuangan(requestedRoom);
    if (!ruangan) return NextResponse.json({ error: "Ruangan tidak terdaftar." }, { status: 400 });

    const result = await turso.execute({
      sql: `SELECT signature_data FROM tanda_tangan_petugas_public
            WHERE UPPER(TRIM(ruangan)) = ? AND nama_petugas_key = ?
            LIMIT 1`,
      args: [ruangan, namaPetugas.toLocaleUpperCase("id-ID")],
    });
    return NextResponse.json({
      success: true,
      data: { signature: String(result.rows[0]?.signature_data || "") },
    });
  } catch (error) {
    console.error("Gagal memuat tanda tangan skrining:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat tanda tangan petugas." }, { status: 500 });
  }
}
