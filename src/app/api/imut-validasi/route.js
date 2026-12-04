import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { getVerifiedSession } from "@/lib/verified-session";
import { IMUT_REPORT_TARGETS } from "@/lib/imut-indicators";
import {
  calculateMcaAgreement,
  getImutValidationSampleSize,
  IMUT_VALIDATOR_CODES,
  IMUT_VALIDATION_INDICATORS,
} from "@/lib/imut-validation.mjs";
import { turso } from "@/lib/turso";

export const dynamic = "force-dynamic";

const indicatorByKey = new Map(
  IMUT_VALIDATION_INDICATORS.map((indicator) => [indicator.key, indicator])
);

async function getValidatorSession() {
  const session = await getVerifiedSession();
  const id = Number(session?.id);
  const ruangan = String(session?.ruangan || "").trim().toUpperCase();
  const nama = String(session?.nama || session?.username || "").trim();

  if (!Number.isSafeInteger(id) || id <= 0 || !ruangan || !nama) return null;
  return {
    id: String(id),
    nama,
    role: String(session?.role || "").trim(),
    ruangan,
  };
}

async function ensureValidationTables() {
  await turso.execute(`CREATE TABLE IF NOT EXISTS imut_validasi (
    id TEXT PRIMARY KEY,
    ruangan TEXT NOT NULL,
    periode_key TEXT NOT NULL,
    tanggal_mulai TEXT NOT NULL,
    tanggal_selesai TEXT NOT NULL,
    indikator_key TEXT NOT NULL,
    indikator_nama TEXT NOT NULL,
    populasi INTEGER NOT NULL,
    target_sampel INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'draft',
    justifikasi TEXT NOT NULL DEFAULT '',
    dibuat_oleh_id TEXT NOT NULL,
    dibuat_oleh_nama TEXT NOT NULL,
    validator_id TEXT,
    validator_nama TEXT,
    validator_role TEXT,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
    submitted_at TEXT
  )`);
  await turso.execute(`CREATE UNIQUE INDEX IF NOT EXISTS idx_imut_validasi_periode_indikator
    ON imut_validasi (ruangan, periode_key, indikator_key)`);
  await turso.execute(`CREATE TABLE IF NOT EXISTS imut_validasi_sampel (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    validasi_id TEXT NOT NULL,
    source_id TEXT NOT NULL,
    collector_code TEXT NOT NULL,
    validator_code TEXT,
    is_match INTEGER,
    UNIQUE (validasi_id, source_id)
  )`);
}

function getPeriod(params) {
  const month = Number(params.get("bulan"));
  const year = Number(params.get("tahun"));
  if (
    !Number.isInteger(month) || month < 1 || month > 12 ||
    !Number.isInteger(year) || year < 2000 || year > 9999
  ) {
    return null;
  }

  const monthText = String(month).padStart(2, "0");
  return {
    key: `${year}-${monthText}`,
    start: `${year}-${monthText}-01`,
    end: `${year}-${monthText}-${String(new Date(year, month, 0).getDate()).padStart(2, "0")}`,
  };
}

function buildCandidateQuery(indicator, period, ruangan, sourceIds = []) {
  const roomFilter = `(dokter.ruangan IS NULL OR TRIM(dokter.ruangan) = '' OR UPPER(TRIM(dokter.ruangan)) = ?)`;
  const idFilter = sourceIds.length
    ? ` AND sumber.id IN (${sourceIds.map(() => "?").join(", ")})`
    : "";
  const idArgs = sourceIds.map(String);

  if (indicator.source === "attendance") {
    return {
      sql: `SELECT
              CAST(sumber.id AS TEXT) AS source_id,
              sumber.tanggal,
              sumber.nama_dokter,
              sumber.klinik,
              NULL AS no_rm,
              sumber.jam_jadwal_master,
              sumber.jam_hadir_aktual,
              sumber.menit_terlambat,
              NULL AS waktu_tunggu_menit,
              NULL AS identifikasi_pra_tindakan,
              CASE WHEN CAST(sumber.is_terlambat AS INTEGER) = 1 THEN 'D' ELSE 'E' END AS collector_code
            FROM log_imut_keterlambatan sumber
            JOIN master_dokter dokter ON CAST(dokter.id AS TEXT) = sumber.dokter_id
            WHERE sumber.tanggal BETWEEN ? AND ?
              AND ${roomFilter}
              AND CAST(sumber.is_terlambat AS INTEGER) IN (0, 1)${idFilter}`,
      args: [period.start, period.end, ruangan, ...idArgs],
    };
  }

  const identificationFilter = indicator.source === "identification"
    ? `AND UPPER(TRIM(CAST(sumber.identifikasi_pra_tindakan AS TEXT))) IN ('YA', 'TIDAK', '1', '0', 'TRUE', 'FALSE')`
    : "";
  const waitingFilter = indicator.source === "waiting_time"
    ? "AND sumber.waktu_tunggu_menit IS NOT NULL AND CAST(sumber.waktu_tunggu_menit AS REAL) >= 0"
    : "";
  const collectorCode = indicator.source === "identification"
    ? `CASE
        WHEN UPPER(TRIM(CAST(sumber.identifikasi_pra_tindakan AS TEXT))) IN ('YA', '1', 'TRUE') THEN 'E'
        ELSE 'D'
      END`
    : `CASE
        WHEN CAST(sumber.waktu_tunggu_menit AS REAL) < 60
          AND EXISTS (
            SELECT 1
            FROM log_imut_keterlambatan kehadiran
            WHERE kehadiran.dokter_id = sumber.dokter_id
              AND kehadiran.tanggal = sumber.tanggal
              AND CAST(kehadiran.is_terlambat AS INTEGER) = 0
          )
        THEN 'E'
        ELSE 'D'
      END`;

  return {
    sql: `SELECT
            CAST(sumber.id AS TEXT) AS source_id,
            sumber.tanggal,
            sumber.nama_dokter,
            sumber.klinik,
            sumber.no_rm,
            sumber.jam_jadwal_master,
            sumber.jam_hadir_aktual,
            NULL AS menit_terlambat,
            sumber.waktu_tunggu_menit,
            sumber.identifikasi_pra_tindakan,
            ${collectorCode} AS collector_code
          FROM log_imut_pasien sumber
          JOIN master_dokter dokter ON CAST(dokter.id AS TEXT) = sumber.dokter_id
          WHERE sumber.tanggal BETWEEN ? AND ?
            AND ${roomFilter}
            ${identificationFilter}
            ${waitingFilter}${idFilter}`,
    args: [period.start, period.end, ruangan, ...idArgs],
  };
}

function sampleTarget(population) {
  return getImutValidationSampleSize(
    population,
    IMUT_REPORT_TARGETS.targetPIC,
    IMUT_REPORT_TARGETS.targetValidasi
  );
}

async function getCandidateCount(indicator, period, ruangan) {
  const query = buildCandidateQuery(indicator, period, ruangan);
  const result = await turso.execute({
    sql: `SELECT COUNT(*) AS total FROM (${query.sql}) candidates`,
    args: query.args,
  });
  return Number(result.rows?.[0]?.total) || 0;
}

async function getValidationSamples(validation, indicator, period, ruangan) {
  const storedSamples = await turso.execute({
    sql: `SELECT id, source_id, collector_code, validator_code, is_match
          FROM imut_validasi_sampel
          WHERE validasi_id = ?
          ORDER BY id`,
    args: [validation.id],
  });
  const sampleRows = storedSamples.rows || [];
  if (!sampleRows.length) return [];

  const query = buildCandidateQuery(
    indicator,
    period,
    ruangan,
    sampleRows.map((sample) => sample.source_id)
  );
  const sourceResult = await turso.execute({ sql: query.sql, args: query.args });
  const sourceById = new Map((sourceResult.rows || []).map((row) => [String(row.source_id), row]));
  if (sourceById.size !== sampleRows.length) {
    throw new Error("Sebagian data sampel sumber sudah tidak tersedia. Hubungi administrator.");
  }

  return sampleRows.map((sample) => ({
    id: Number(sample.id),
    ...sourceById.get(String(sample.source_id)),
    collector_code: sample.collector_code,
    validator_code: sample.validator_code || "",
    is_match: sample.is_match === null ? null : Number(sample.is_match) === 1,
  }));
}

async function getValidationByPeriod(ruangan, period, indicator) {
  const result = await turso.execute({
    sql: `SELECT *
          FROM imut_validasi
          WHERE ruangan = ? AND periode_key = ? AND indikator_key = ?
          LIMIT 1`,
    args: [ruangan, period.key, indicator.key],
  });
  return result.rows?.[0] || null;
}

async function buildResponse(ruangan, period, indicator) {
  const validation = await getValidationByPeriod(ruangan, period, indicator);
  if (!validation) {
    const population = await getCandidateCount(indicator, period, ruangan);
    return {
      periode: period.key,
      populasi: population,
      target_sampel: sampleTarget(population),
      validasi: null,
      sampel: [],
    };
  }

  const samples = await getValidationSamples(validation, indicator, period, ruangan);
  return {
    periode: period.key,
    populasi: Number(validation.populasi) || 0,
    target_sampel: Number(validation.target_sampel) || samples.length,
    validasi: {
      id: validation.id,
      indikator_key: validation.indikator_key,
      indikator_nama: validation.indikator_nama,
      status: validation.status,
      justifikasi: validation.justifikasi || "",
      dibuat_oleh_nama: validation.dibuat_oleh_nama,
      validator_nama: validation.validator_nama || "",
      validator_role: validation.validator_role || "",
      created_at: validation.created_at,
      submitted_at: validation.submitted_at,
    },
    sampel: samples,
    mca: calculateMcaAgreement(samples),
  };
}

function getRequestFields(params) {
  const period = getPeriod(params);
  const indicator = indicatorByKey.get(String(params.get("indikator") || ""));
  return period && indicator ? { period, indicator } : null;
}

async function getValidationSession() {
  const session = await getVerifiedSession();
  const id = Number(session?.id);
  const ruangan = String(session?.ruangan || "").trim().toUpperCase();
  const nama = String(session?.nama || session?.username || "").trim();
  if (!Number.isSafeInteger(id) || id <= 0 || !ruangan || !nama) return null;
  return {
    id: String(id),
    nama,
    role: String(session?.role || "").trim(),
    ruangan,
  };
}

export async function GET(request) {
  try {
    const user = await getValidationSession();
    if (!user) {
      return NextResponse.json({ error: "Login diperlukan untuk membuka data sampel validasi." }, { status: 401 });
    }

    const fields = getRequestFields(new URL(request.url).searchParams);
    if (!fields) {
      return NextResponse.json({ error: "Periode atau indikator validasi tidak valid." }, { status: 400 });
    }

    await ensureValidationTables();
    return NextResponse.json(
      await buildResponse(user.ruangan, fields.period, fields.indicator)
    );
  } catch (error) {
    console.error("Gagal memuat sampel validasi IMUT:", error);
    return NextResponse.json({ error: "Gagal memuat data validasi IMUT." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
    const user = await getValidationSession();
    if (!user) {
      return NextResponse.json({ error: "Login diperlukan untuk melakukan validasi." }, { status: 401 });
    }

    const body = await request.json();
    await ensureValidationTables();

    if (body?.action === "buat_sampel") {
      const fields = getRequestFields(new URLSearchParams({
        bulan: String(body.bulan || ""),
        tahun: String(body.tahun || ""),
        indikator: String(body.indikator || ""),
      }));
      if (!fields) {
        return NextResponse.json({ error: "Periode atau indikator validasi tidak valid." }, { status: 400 });
      }

      const existing = await getValidationByPeriod(user.ruangan, fields.period, fields.indicator);
      if (existing) {
        return NextResponse.json(await buildResponse(user.ruangan, fields.period, fields.indicator));
      }

      const population = await getCandidateCount(fields.indicator, fields.period, user.ruangan);
      const target = sampleTarget(population);
      if (!target) {
        return NextResponse.json({ error: "Belum ada data IMUT yang dapat divalidasi pada periode ini." }, { status: 400 });
      }

      const candidateQuery = buildCandidateQuery(fields.indicator, fields.period, user.ruangan);
      const selectedResult = await turso.execute({
        sql: `SELECT * FROM (${candidateQuery.sql}) candidates ORDER BY RANDOM() LIMIT ?`,
        args: [...candidateQuery.args, target],
      });
      const selectedSamples = selectedResult.rows || [];
      if (!selectedSamples.length) {
        return NextResponse.json({ error: "Sampel IMUT tidak tersedia untuk validasi." }, { status: 409 });
      }

      const validationId = randomUUID();
      const queries = [
        {
          sql: `INSERT OR IGNORE INTO imut_validasi
                (id, ruangan, periode_key, tanggal_mulai, tanggal_selesai, indikator_key,
                 indikator_nama, populasi, target_sampel, dibuat_oleh_id, dibuat_oleh_nama)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          args: [
            validationId,
            user.ruangan,
            fields.period.key,
            fields.period.start,
            fields.period.end,
            fields.indicator.key,
            fields.indicator.label,
            population,
            target,
            user.id,
            user.nama,
          ],
        },
        ...selectedSamples.map((sample) => ({
          sql: `INSERT OR IGNORE INTO imut_validasi_sampel
                (validasi_id, source_id, collector_code)
                SELECT ?, ?, ? WHERE EXISTS (
                  SELECT 1 FROM imut_validasi WHERE id = ?
                )`,
          args: [validationId, String(sample.source_id), sample.collector_code, validationId],
        })),
      ];
      await turso.batch(queries, "write");

      return NextResponse.json(
        await buildResponse(user.ruangan, fields.period, fields.indicator),
        { status: 201 }
      );
    }

    if (body?.action === "kirim_hasil") {
      const validationId = String(body.validasi_id || "").trim();
      const justification = String(body.justifikasi || "").trim();
      const responses = body.sampel;
      if (
        !validationId || validationId.length > 64 ||
        justification.length < 3 || justification.length > 1000 ||
        !Array.isArray(responses)
      ) {
        return NextResponse.json({ error: "Lengkapi justifikasi dan hasil validasi setiap sampel." }, { status: 400 });
      }

      const validationResult = await turso.execute({
        sql: "SELECT * FROM imut_validasi WHERE id = ? AND ruangan = ? LIMIT 1",
        args: [validationId, user.ruangan],
      });
      const validation = validationResult.rows?.[0];
      if (!validation) {
        return NextResponse.json({ error: "Data validasi tidak ditemukan pada ruangan Anda." }, { status: 404 });
      }
      if (validation.status !== "draft") {
        return NextResponse.json({ error: "Hasil validasi ini sudah dikirim dan tidak dapat diubah." }, { status: 409 });
      }

      const storedResult = await turso.execute({
        sql: "SELECT id, collector_code FROM imut_validasi_sampel WHERE validasi_id = ? ORDER BY id",
        args: [validationId],
      });
      const storedSamples = storedResult.rows || [];
      const responseById = new Map();
      for (const response of responses) {
        const sampleId = Number(response?.id);
        const code = String(response?.validator_code || "").toUpperCase();
        if (
          !Number.isSafeInteger(sampleId) || sampleId <= 0 ||
          !IMUT_VALIDATOR_CODES.includes(code) ||
          responseById.has(sampleId)
        ) {
          return NextResponse.json({ error: "Kode E, D, atau B wajib dipilih untuk setiap sampel." }, { status: 400 });
        }
        responseById.set(sampleId, code);
      }
      if (
        storedSamples.length === 0 ||
        responseById.size !== storedSamples.length ||
        storedSamples.some((sample) => !responseById.has(Number(sample.id)))
      ) {
        return NextResponse.json({ error: "Daftar hasil validasi tidak sesuai dengan sampel yang dipilih." }, { status: 400 });
      }

      const queries = storedSamples.map((sample) => {
        const validatorCode = responseById.get(Number(sample.id));
        return {
          sql: `UPDATE imut_validasi_sampel
                SET validator_code = ?, is_match = ?
                WHERE id = ? AND validasi_id = ?`,
          args: [
            validatorCode,
            validatorCode === sample.collector_code ? 1 : 0,
            Number(sample.id),
            validationId,
          ],
        };
      });
      queries.push({
        sql: `UPDATE imut_validasi
              SET status = 'submitted',
                  justifikasi = ?,
                  validator_id = ?,
                  validator_nama = ?,
                  validator_role = ?,
                  submitted_at = CURRENT_TIMESTAMP
              WHERE id = ? AND ruangan = ? AND status = 'draft'`,
        args: [
          justification,
          user.id,
          user.nama,
          user.role,
          validationId,
          user.ruangan,
        ],
      });
      await turso.batch(queries, "write");

      const submittedResult = await turso.execute({
        sql: "SELECT * FROM imut_validasi WHERE id = ? AND ruangan = ? LIMIT 1",
        args: [validationId, user.ruangan],
      });
      const submitted = submittedResult.rows?.[0];
      if (submitted?.status !== "submitted") {
        return NextResponse.json({ error: "Validasi belum tersimpan. Muat ulang dan coba kembali." }, { status: 409 });
      }

      const indicator = indicatorByKey.get(submitted.indikator_key);
      const period = {
        key: submitted.periode_key,
        start: submitted.tanggal_mulai,
        end: submitted.tanggal_selesai,
      };
      return NextResponse.json(
        await buildResponse(user.ruangan, period, indicator)
      );
    }

    return NextResponse.json({ error: "Aksi validasi tidak dikenal." }, { status: 400 });
  } catch (error) {
    console.error("Gagal menyimpan validasi IMUT:", error);
    return NextResponse.json({ error: "Gagal menyimpan hasil validasi IMUT." }, { status: 500 });
  }
}
