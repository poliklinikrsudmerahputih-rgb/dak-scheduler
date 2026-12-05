import { NextResponse } from "next/server";
import { turso } from "@/lib/turso";
import { getArchiveReadSession } from "@/lib/archive-pin-access.mjs";
import {
  getSkriningSession,
  parseSkriningRow,
  validateSkriningForm,
} from "@/lib/skrining-pasien-rajal";
import { createPasienIdentityUpsertQuery } from "@/lib/pasien-identitas";
import { createPetugasSignatureUpsertQuery } from "@/lib/skrining-petugas-signatures.mjs";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getArchiveReadSession("skrining");
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    const search = String(new URL(request.url).searchParams.get("search") || "").trim().slice(0, 100);
    const result = await turso.execute({
      sql: `SELECT id, no_rm, nama_pasien, tanggal, kategori, data_json,
                   created_by, created_at, updated_at
            FROM skrining_pasien_rajal
            WHERE UPPER(TRIM(ruangan)) = ?
              AND (? = '' OR no_rm LIKE ? OR nama_pasien LIKE ?)
            ORDER BY tanggal DESC, id DESC
            LIMIT 200`,
      args: [session.ruangan, search, `%${search}%`, `%${search}%`],
    });

    return NextResponse.json({ success: true, data: result.rows.map(parseSkriningRow) });
  } catch (error) {
    console.error("Gagal memuat arsip skrining pasien rawat jalan:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat arsip skrining pasien." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getSkriningSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
    }

    const validated = validateSkriningForm(body);
    if (validated.error) return NextResponse.json({ error: validated.error }, { status: 400 });

    const form = validated.value;
    const results = await turso.batch([
      {
        sql: `INSERT INTO skrining_pasien_rajal
                (ruangan, no_rm, nama_pasien, tanggal, kategori, data_json, created_by)
              VALUES (?, ?, ?, ?, ?, ?, ?)`,
        args: [
          session.ruangan,
          form.no_rm,
          form.nama_pasien,
          form.tanggal,
          form.kategori,
          JSON.stringify(form),
          session.nama || null,
        ],
      },
      createPasienIdentityUpsertQuery({ ruangan: session.ruangan, ...form }),
      createPetugasSignatureUpsertQuery({
        ruangan: session.ruangan,
        nama_petugas: form.petugas_skrining,
        signature: form.ttd_petugas_skrining,
      }),
    ], "write");

    return NextResponse.json({
      success: true,
      data: { id: Number(results[0].lastInsertRowid), ...form },
    }, { status: 201 });
  } catch (error) {
    console.error("Gagal menyimpan skrining pasien rawat jalan:", error);
    return NextResponse.json({ success: false, error: "Gagal menyimpan skrining pasien." }, { status: 500 });
  }
}
