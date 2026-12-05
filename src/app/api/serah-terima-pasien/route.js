import { NextResponse } from "next/server";
import { turso } from "@/lib/turso";
import { getArchiveReadSession } from "@/lib/archive-pin-access.mjs";
import {
  getSerahTerimaSession,
  parseSerahTerimaRow,
  validateSerahTerimaForm,
} from "@/lib/serah-terima-pasien";
import { createPasienIdentityUpsertQuery } from "@/lib/pasien-identitas";

export const dynamic = "force-dynamic";

export async function GET(request) {
  try {
    const session = await getArchiveReadSession("serah-terima");
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    const search = String(new URL(request.url).searchParams.get("search") || "").trim().slice(0, 100);
    const result = await turso.execute({
      sql: `SELECT id, no_rm, nama_pasien, tanggal_serah_terima, data_json,
                   created_by, created_at, updated_at
            FROM serah_terima_pasien
            WHERE UPPER(TRIM(ruangan)) = ?
              AND (? = '' OR no_rm LIKE ? OR nama_pasien LIKE ?)
            ORDER BY tanggal_serah_terima DESC, id DESC
            LIMIT 200`,
      args: [session.ruangan, search, `%${search}%`, `%${search}%`],
    });

    return NextResponse.json({
      success: true,
      data: result.rows.map(parseSerahTerimaRow),
    });
  } catch (error) {
    console.error("Gagal memuat arsip serah terima pasien:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat arsip serah terima pasien." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const session = await getSerahTerimaSession();
    if (!session) return NextResponse.json({ error: "Sesi tidak valid." }, { status: 401 });

    let body;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json({ error: "Format data tidak valid." }, { status: 400 });
    }

    const validated = validateSerahTerimaForm(body);
    if (validated.error) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const form = validated.value;
    const results = await turso.batch([
      {
        sql: `INSERT INTO serah_terima_pasien
                (ruangan, no_rm, nama_pasien, tanggal_serah_terima, data_json, created_by)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [
          session.ruangan,
          form.no_rm,
          form.nama_pasien,
          form.tanggal,
          JSON.stringify(form),
          session.nama || null,
        ],
      },
      createPasienIdentityUpsertQuery({ ruangan: session.ruangan, ...form }),
    ], "write");

    return NextResponse.json({
      success: true,
      data: {
        id: Number(results[0].lastInsertRowid),
        no_rm: form.no_rm,
        nama_pasien: form.nama_pasien,
        tanggal_serah_terima: form.tanggal,
        data: form,
      },
    }, { status: 201 });
  } catch (error) {
    console.error("Gagal menyimpan serah terima pasien:", error);
    return NextResponse.json({ success: false, error: "Gagal menyimpan serah terima pasien." }, { status: 500 });
  }
}
