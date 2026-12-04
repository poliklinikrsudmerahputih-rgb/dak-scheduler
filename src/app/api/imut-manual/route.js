import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import {
  ensureImutManualTables,
  hasImutManualPicAccess,
  getImutManualSettings,
  IMUT_MANUAL_ROOM
} from "@/lib/imut-manual-access.mjs";
import { validateManualFields } from "@/lib/imut-manual-validation.mjs";
import { mergeImutManualIndicators } from "@/lib/imut-manual-indicators.mjs";
import { turso } from "@/lib/turso";

export const dynamic = "force-dynamic";

function getPeriod(params) {
  const month = Number(params.get("bulan"));
  const year = Number(params.get("tahun"));
  if (
    !Number.isInteger(month) || month < 1 || month > 12 ||
    !Number.isInteger(year) || year < 2000 || year > 9999
  ) {
    return null;
  }
  return `${year}-${String(month).padStart(2, "0")}`;
}

export async function GET(request) {
  try {
    await ensureImutManualTables();
    const period = getPeriod(new URL(request.url).searchParams);
    if (!period) {
      return NextResponse.json({ error: "Bulan atau tahun laporan tidak valid." }, { status: 400 });
    }

    const result = await turso.execute({
      sql: `SELECT id, periode_key, indikator_key, kelompok, indikator_nama, numerator, denominator,
                   target, capaian, keterangan, pic_nama, updated_at
            FROM imut_manual_capaian
            WHERE ruangan = ? AND periode_key = ?
            ORDER BY indikator_nama COLLATE NOCASE`,
      args: [IMUT_MANUAL_ROOM, period]
    });

    const [settings, canEdit] = await Promise.all([
      getImutManualSettings(),
      hasImutManualPicAccess()
    ]);

    return NextResponse.json({
      periode: period,
      pin_configured: Boolean(settings),
      can_edit: canEdit,
      data: mergeImutManualIndicators(period, result.rows || [])
    });
  } catch (error) {
    console.error("Gagal memuat capaian IMUT manual:", error);
    return NextResponse.json({ error: "Gagal memuat capaian IMUT manual." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    await ensureImutManualTables();
    if (!await hasImutManualPicAccess()) {
      return NextResponse.json({ error: "Masukkan PIN PIC yang valid untuk menyimpan capaian IMUT manual." }, { status: 401 });
    }

    const body = await request.json();
    const period = getPeriod(new URLSearchParams({
      bulan: String(body?.bulan || ""),
      tahun: String(body?.tahun || "")
    }));
    if (!period) {
      return NextResponse.json({ error: "Bulan atau tahun laporan tidak valid." }, { status: 400 });
    }

    const fields = validateManualFields(body);
    if (fields.error) {
      return NextResponse.json({ error: fields.error }, { status: 400 });
    }

    const id = String(body?.id || "").trim();
    if (id) {
      const current = await turso.execute({
        sql: `SELECT id FROM imut_manual_capaian
              WHERE id = ? AND ruangan = ? AND periode_key = ?
              LIMIT 1`,
        args: [id, IMUT_MANUAL_ROOM, period]
      });
      if (!current.rows?.length) {
        return NextResponse.json({ error: "Data IMUT manual tidak ditemukan pada periode ini." }, { status: 404 });
      }

      const duplicate = await turso.execute({
        sql: `SELECT id FROM imut_manual_capaian
              WHERE ruangan = ? AND periode_key = ? AND indikator_key = ? AND id != ?
              LIMIT 1`,
        args: [IMUT_MANUAL_ROOM, period, fields.indikator_key, id]
      });
      if (duplicate.rows?.length) {
        return NextResponse.json({ error: "Nama indikator tersebut sudah ada pada periode ini." }, { status: 409 });
      }

      await turso.execute({
        sql: `UPDATE imut_manual_capaian
              SET indikator_key = ?, kelompok = ?, indikator_nama = ?, numerator = ?, denominator = ?,
                  target = ?, capaian = ?, keterangan = ?, pic_nama = ?, updated_at = ?
              WHERE id = ? AND ruangan = ? AND periode_key = ?`,
        args: [
          fields.indikator_key,
          fields.kelompok,
          fields.indikator_nama,
          fields.numerator,
          fields.denominator,
          fields.target,
          fields.capaian,
          fields.keterangan,
          fields.pic_nama,
          new Date().toISOString(),
          id,
          IMUT_MANUAL_ROOM,
          period
        ]
      });
    } else {
      const duplicate = await turso.execute({
        sql: `SELECT id FROM imut_manual_capaian
              WHERE ruangan = ? AND periode_key = ? AND indikator_key = ?
              LIMIT 1`,
        args: [IMUT_MANUAL_ROOM, period, fields.indikator_key]
      });
      if (duplicate.rows?.length) {
        return NextResponse.json({ error: "Nama indikator tersebut sudah ada pada periode ini. Pilih data yang ada untuk mengubahnya." }, { status: 409 });
      }

      await turso.execute({
        sql: `INSERT INTO imut_manual_capaian
                (id, ruangan, periode_key, indikator_key, kelompok, indikator_nama, numerator,
                 denominator, target, capaian, keterangan, pic_nama)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        args: [
          randomUUID(),
          IMUT_MANUAL_ROOM,
          period,
          fields.indikator_key,
          fields.kelompok,
          fields.indikator_nama,
          fields.numerator,
          fields.denominator,
          fields.target,
          fields.capaian,
          fields.keterangan,
          fields.pic_nama
        ]
      });
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Gagal menyimpan capaian IMUT manual:", error);
    return NextResponse.json({ error: "Gagal menyimpan capaian IMUT manual." }, { status: 500 });
  }
}
