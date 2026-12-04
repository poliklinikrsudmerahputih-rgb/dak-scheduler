import { skriningSymptoms } from "@/lib/skrining-pasien-rajal-validation.mjs";

export function createSerahTerimaPrefill(screening) {
  const symptoms = Object.values(skriningSymptoms)
    .flat()
    .filter(([key]) => screening.gejala?.[key])
    .map(([, label]) => label);

  return {
    no_rm: screening.no_rm || "",
    nama_pasien: screening.nama_pasien,
    jenis_kelamin: screening.jenis_kelamin,
    tanggal_lahir: screening.tanggal_lahir,
    unit_asal: "Poliklinik",
    unit_tujuan: "IGD",
    tanggal: screening.tanggal,
    diagnosis: `Skrining awal rawat jalan - kategori ${screening.kategori}`,
    keluhan: symptoms.join(", ") || `Kategori ${screening.kategori}`,
    catatan_tambahan: `Hasil skrining: ${screening.kategori}. Tindak lanjut: ${screening.tindak_lanjut}.`,
  };
}
