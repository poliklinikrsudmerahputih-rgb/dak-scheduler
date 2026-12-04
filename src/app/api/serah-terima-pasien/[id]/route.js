import { NextResponse } from "next/server";
import { turso } from "@/lib/turso";
import {
  getSerahTerimaSession,
  parseSerahTerimaId,
  validateSerahTerimaForm,
} from "@/lib/serah-terima-pasien";
import { createPasienIdentityUpsertQuery } from "@/lib/pasien-identitas";

export const dynamic = "force-dynamic";

export async function PUT(request, { params }) {
  try {
    const session = await getSerahTerimaSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    const id = parseSerahTerimaId((await params).id);
    if (!id) return NextResponse.json({ error: "ID dokumen tidak valid." }, { status: 400 });

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
    }

    const validated = validateSerahTerimaForm(body, { requireDigitalSignatures: false });
    if (validated.error) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const form = validated.value;
    const results = await turso.batch([
      {
        sql: `UPDATE serah_terima_pasien
              SET no_rm = ?, nama_pasien = ?, tanggal_serah_terima = ?,
                  data_json = ?, updated_by = ?, updated_at = CURRENT_TIMESTAMP
              WHERE id = ? AND UPPER(TRIM(ruangan)) = ?`,
        args: [
          form.no_rm,
          form.nama_pasien,
          form.tanggal,
          JSON.stringify(form),
          session.nama || null,
          id,
          session.ruangan,
        ],
      },
      createPasienIdentityUpsertQuery(
        { ruangan: session.ruangan, ...form },
        { type: "handover", id }
      ),
    ], "write");
    const result = results[0];
    if (!result.rowsAffected) {
      return NextResponse.json({ error: "Dokumen tidak ditemukan di ruangan Anda." }, { status: 404 });
    }

    return NextResponse.json({
      success: true,
      data: {
        id,
        no_rm: form.no_rm,
        nama_pasien: form.nama_pasien,
        tanggal_serah_terima: form.tanggal,
        data: form,
      },
    });
  } catch (error) {
    console.error("Gagal memperbarui serah terima pasien:", error);
    return NextResponse.json({ success: false, error: "Gagal memperbarui serah terima pasien." }, { status: 500 });
  }
}

export async function DELETE(_request, { params }) {
  try {
    const session = await getSerahTerimaSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    const id = parseSerahTerimaId((await params).id);
    if (!id) return NextResponse.json({ error: "ID dokumen tidak valid." }, { status: 400 });

    const result = await turso.execute({
      sql: "DELETE FROM serah_terima_pasien WHERE id = ? AND UPPER(TRIM(ruangan)) = ?",
      args: [id, session.ruangan],
    });
    if (!result.rowsAffected) {
      return NextResponse.json({ error: "Dokumen tidak ditemukan di ruangan Anda." }, { status: 404 });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Gagal menghapus serah terima pasien:", error);
    return NextResponse.json({ success: false, error: "Gagal menghapus serah terima pasien." }, { status: 500 });
  }
}
