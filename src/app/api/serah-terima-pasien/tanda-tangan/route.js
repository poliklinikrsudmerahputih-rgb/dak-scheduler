import { NextResponse } from "next/server";
import { turso } from "@/lib/turso";
import { getSerahTerimaUserSession } from "@/lib/serah-terima-pasien";

export const dynamic = "force-dynamic";

const signatureDataUrlPattern = /^data:image\/png;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/;
const maxSignatureDataUrlLength = 200_000;

export async function GET() {
  try {
    const session = await getSerahTerimaUserSession();
    if (!session) return NextResponse.json({ error: "Sesi login tidak valid." }, { status: 401 });

    const result = await turso.execute({
      sql: `SELECT signature_data FROM tanda_tangan_petugas
            WHERE UPPER(TRIM(ruangan)) = ? AND user_id = ?
            LIMIT 1`,
      args: [session.ruangan, session.id],
    });
    return NextResponse.json({
      success: true,
      data: {
        nama: session.nama,
        signature: String(result.rows[0]?.signature_data || ""),
      },
    });
  } catch (error) {
    console.error("Gagal memuat tanda tangan tersimpan:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat tanda tangan tersimpan." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getSerahTerimaUserSession();
    if (!session) return NextResponse.json({ error: "Sesi login tidak valid." }, { status: 401 });

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
    }

    const signature = body?.signature;
    if (
      typeof signature !== "string" ||
      signature.length > maxSignatureDataUrlLength ||
      !signatureDataUrlPattern.test(signature)
    ) {
      return NextResponse.json({ error: "Format tanda tangan tidak valid atau ukurannya terlalu besar." }, { status: 400 });
    }

    await turso.execute({
      sql: `INSERT INTO tanda_tangan_petugas (ruangan, user_id, nama_petugas, signature_data)
            VALUES (?, ?, ?, ?)
            ON CONFLICT(ruangan, user_id) DO UPDATE SET
              nama_petugas = excluded.nama_petugas,
              signature_data = excluded.signature_data,
              updated_at = CURRENT_TIMESTAMP`,
      args: [session.ruangan, session.id, session.nama || "Petugas", signature],
    });

    return NextResponse.json({
      success: true,
      data: { nama: session.nama || "Petugas", signature },
    });
  } catch (error) {
    console.error("Gagal menyimpan tanda tangan tersimpan:", error);
    return NextResponse.json({ success: false, error: "Gagal menyimpan tanda tangan." }, { status: 500 });
  }
}
