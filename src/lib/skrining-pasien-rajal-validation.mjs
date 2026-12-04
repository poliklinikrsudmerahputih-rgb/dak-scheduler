export const skriningCategories = ["MERAH", "ORANGE", "KUNING", "HIJAU"];

export const skriningSymptoms = {
  MERAH: [
    ["tidak_sadarkan_diri", "Tidak sadarkan diri atau pingsan"],
    ["sulit_bernafas", "Tidak bernafas atau kesulitan bernafas"],
    ["nadi_tidak_teraba", "Nadi tidak teraba atau henti jantung"],
    ["kejang", "Kejang"],
  ],
  ORANGE: [
    ["nyeri_hebat", "Nyeri hebat"],
    ["nyeri_dada", "Nyeri dada"],
  ],
  KUNING: [
    ["tampak_pucat", "Tampak pucat"],
    ["lemas", "Lemas"],
    ["sempoyongan", "Sempoyongan"],
  ],
  HIJAU: [
    ["kondisi_stabil", "Kondisi stabil"],
  ],
};

export const skriningFollowUps = {
  MERAH: "Masuk Ruang IGD",
  ORANGE: "Masuk Ruang IGD",
  KUNING: "Antrian pasien didahulukan di poli",
  HIJAU: "Sesuai Antrian",
};

export const shouldOpenSerahTerima = category => ["MERAH", "ORANGE"].includes(category);

const isValidDate = value => {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};

export function validateSkriningForm(input) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "Data formulir tidak valid." };
  }

  const nama_pasien = typeof input.nama_pasien === "string" ? input.nama_pasien.trim() : "";
  const no_rm = typeof input.no_rm === "string" ? input.no_rm.trim().toLocaleUpperCase("id-ID") : "";
  const petugas_skrining = typeof input.petugas_skrining === "string" ? input.petugas_skrining.trim() : "";
  const ttd_petugas_skrining = typeof input.ttd_petugas_skrining === "string" ? input.ttd_petugas_skrining : "";
  const jenis_kelamin = String(input.jenis_kelamin || "").trim().toUpperCase();
  const tanggal_lahir = String(input.tanggal_lahir || "").trim();
  const tanggal = String(input.tanggal || "").trim();
  const jam = String(input.jam || "").trim();
  const kategori = String(input.kategori || "").trim().toUpperCase();

  if (nama_pasien.length > 200 || no_rm.length > 80 || petugas_skrining.length > 160 || ttd_petugas_skrining.length > 200_000) {
    return { error: "No. RM, nama pasien, atau petugas melebihi batas karakter." };
  }
  if (!no_rm || !nama_pasien || !petugas_skrining || !ttd_petugas_skrining) {
    return { error: "No. RM, nama pasien, nama petugas, dan tanda tangan wajib diisi." };
  }
  if (
    ttd_petugas_skrining.length <= "data:image/png;base64,".length ||
    !/^data:image\/png;base64,(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=|[A-Za-z0-9+/]{4})$/.test(ttd_petugas_skrining)
  ) {
    return { error: "Tanda tangan petugas harus berupa gambar PNG yang valid." };
  }
  if (!["P", "L"].includes(jenis_kelamin)) {
    return { error: "Jenis kelamin pasien wajib dipilih." };
  }
  if (!isValidDate(tanggal)) {
    return { error: "Tanggal skrining harus valid." };
  }
  if (tanggal_lahir && !isValidDate(tanggal_lahir)) {
    return { error: "Tanggal lahir harus valid." };
  }
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(jam)) {
    return { error: "Jam skrining harus valid." };
  }
  if (!skriningCategories.includes(kategori)) {
    return { error: "Pilih satu kategori skrining pasien." };
  }

  const symptoms = {};
  const knownSymptoms = Object.values(skriningSymptoms).flatMap(options => options.map(([key]) => key));
  for (const key of knownSymptoms) {
    if (input.gejala?.[key] !== undefined && typeof input.gejala[key] !== "boolean") {
      return { error: "Pilihan gejala tidak valid." };
    }
    symptoms[key] = input.gejala?.[key] === true;
  }

  return {
    value: {
      no_rm,
      nama_pasien,
      jenis_kelamin,
      tanggal_lahir,
      tanggal,
      jam,
      kategori,
      gejala: symptoms,
      tindak_lanjut: skriningFollowUps[kategori],
      petugas_skrining,
      ttd_petugas_skrining,
    },
  };
}
