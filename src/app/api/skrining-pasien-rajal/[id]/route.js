import { NextResponse } from "next/server";
import { turso } from "@/lib/turso";
import {
  getSkriningSession,
  parseSkriningId,
  validateSkriningForm,
} from "@/lib/skrining-pasien-rajal";
import { createPasienIdentityUpsertQuery } from "@/lib/pasien-identitas";
import { createPetugasSignatureUpsertQuery } from "@/lib/skrining-petugas-signatures.mjs";

export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  try {
    const session = await getSkriningSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    const id = parseSkriningId((await params).id);
    if (!id) return NextResponse.json({ error: "ID dokumen tidak valid." }, { status: 400 });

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
        sql: `UPDATE skrining_pasien_rajal
              SET no_rm = ?, nama_pasien = ?, tanggal = ?, kategori = ?, data_json = ?,
                  updated_by = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ? AND UPPER(TRIM(ruangan)) = ?`,
        args: [
          form.no_rm,
          form.nama_pasien,
          form.tanggal,
          form.kategori,
          JSON.stringify(form),
          session.nama || null,
          id,
          session.ruangan,
        ],
      },
      createPasienIdentityUpsertQuery(
        { ruangan: session.ruangan, ...form },
        { type: "screening", id }
      ),
      createPetugasSignatureUpsertQuery({
        ruangan: session.ruangan,
        nama_petugas: form.petugas_skrining,
        signature: form.ttd_petugas_skrining,
      }),
    ], "write");
    const result = results[0];
    if (!result.rowsAffected) {
      return NextResponse.json({ error: "Dokumen tidak ditemukan di ruangan Anda." }, { status: 404 });
    }

    return NextResponse.json({ success: true, data: { id, ...form } });
  } catch (error) {
    console.error("Gagal memperbarui skrining pasien rawat jalan:", error);
    return NextResponse.json({ success: false, error: "Gagal memperbarui skrining pasien." }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const session = await getSkriningSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    const id = parseSkriningId((await params).id);
    if (!id) return NextResponse.json({ error: "ID dokumen tidak valid." }, { status: 400 });

    const result = await turso.execute({
      sql: "DELETE FROM skrining_pasien_rajal WHERE id = ? AND UPPER(TRIM(ruangan)) = ?",
      args: [id, session.ruangan],
    });
    if (!result.rowsAffected) {
      return NextResponse.json({ error: "Dokumen tidak ditemukan di ruangan Anda." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Gagal menghapus skrining pasien rawat jalan:", error);
    return NextResponse.json({ success: false, error: "Gagal menghapus skrining pasien." }, { status: 500 });
  }
}
