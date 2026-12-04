import { NextResponse } from "next/server";
import { turso } from "@/lib/turso";
import { validateSerahTerimaForm } from "@/lib/serah-terima-pasien";
import { createPasienIdentityUpsertQuery } from "@/lib/pasien-identitas";

export const dynamic = "force-dynamic";

async function getRegisteredRooms() {
  const result = await turso.execute({
    sql: `SELECT DISTINCT UPPER(TRIM(ruangan)) AS ruangan
          FROM users
          WHERE ruangan IS NOT NULL AND TRIM(ruangan) <> ''
          ORDER BY UPPER(TRIM(ruangan))`,
  });
  return result.rows.map(row => String(row.ruangan || "").trim()).filter(Boolean);
}

async function getMasterDoctorOptions() {
  const result = await turso.execute({
    sql: `SELECT DISTINCT TRIM(nama_dokter) AS nama_dokter, TRIM(klinik) AS klinik
          FROM master_dokter
          WHERE nama_dokter IS NOT NULL AND TRIM(nama_dokter) <> ''
            AND klinik IS NOT NULL AND TRIM(klinik) <> ''
          ORDER BY TRIM(klinik), TRIM(nama_dokter)`,
  });
  const normalize = value => String(value || "").replace(/\s+/g, " ").trim();
  const doctorsByKey = new Map();
  for (const row of result.rows) {
    const nama_dokter = normalize(row.nama_dokter);
    const klinik = normalize(row.klinik);
    const key = `${klinik.toUpperCase()}|${nama_dokter.toUpperCase()}`;
    if (nama_dokter && klinik && !doctorsByKey.has(key)) {
      doctorsByKey.set(key, { nama_dokter, klinik });
    }
  }
  const doctors = [...doctorsByKey.values()];
  const units = [...new Map(doctors.map(doctor => [doctor.klinik.toUpperCase(), doctor.klinik])).values()];
  return { units, doctors };
}

export async function GET() {
  try {
    const [rooms, masterDoctorOptions] = await Promise.all([
      getRegisteredRooms(),
      getMasterDoctorOptions(),
    ]);
    return NextResponse.json({
      success: true,
      data: { rooms, ...masterDoctorOptions },
    });
  } catch (error) {
    console.error("Gagal memuat daftar ruangan serah terima pasien:", error);
    return NextResponse.json({ success: false, error: "Gagal memuat daftar ruangan." }, { status: 500 });
  }
}

export async function POST(request) {
  try {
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
    const requestedRoom = String(body.archiveRoom || "").trim().toUpperCase();
    const ruangan = (await getRegisteredRooms()).find(room => room === requestedRoom);
    if (!ruangan) {
      return NextResponse.json({ error: "Pilih ruangan arsip yang terdaftar." }, { status: 400 });
    }

    const results = await turso.batch([
      {
        sql: `INSERT INTO serah_terima_pasien
                (ruangan, no_rm, nama_pasien, tanggal_serah_terima, data_json, created_by)
              VALUES (?, ?, ?, ?, ?, ?)`,
        args: [
          ruangan,
          form.no_rm,
          form.nama_pasien,
          form.tanggal,
          JSON.stringify(form),
          "Form publik",
        ],
      },
      createPasienIdentityUpsertQuery({ ruangan, ...form }),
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
    console.error("Gagal menyimpan serah terima pasien dari form publik:", error);
    return NextResponse.json({ success: false, error: "Gagal menyimpan serah terima pasien." }, { status: 500 });
  }
}
