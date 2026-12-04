import assert from "node:assert/strict";
import test from "node:test";
import {
  shouldOpenSerahTerima,
  validateSkriningForm,
} from "./skrining-pasien-rajal-validation.mjs";

const validForm = {
  no_rm: "RM-001",
  nama_pasien: "Siti Aminah",
  jenis_kelamin: "P",
  tanggal_lahir: "1980-01-02",
  tanggal: "2026-12-04",
  jam: "20:30",
  kategori: "MERAH",
  gejala: { kejang: true },
  petugas_skrining: "Petugas Poli",
  ttd_petugas_skrining: "data:image/png;base64,AAAA",
};

test("validates categories and derives the correct follow-up", () => {
  for (const category of ["MERAH", "ORANGE"]) {
    const result = validateSkriningForm({ ...validForm, kategori: category });
    assert.equal(result.error, undefined);
    assert.equal(result.value.tindak_lanjut, "Masuk Ruang IGD");
    assert.equal(shouldOpenSerahTerima(category), true);
  }
  assert.equal(validateSkriningForm({ ...validForm, kategori: "KUNING" }).value.tindak_lanjut, "Antrian pasien didahulukan di poli");
  assert.equal(validateSkriningForm({ ...validForm, kategori: "HIJAU" }).value.tindak_lanjut, "Sesuai Antrian");
  assert.equal(shouldOpenSerahTerima("KUNING"), false);
  assert.equal(shouldOpenSerahTerima("HIJAU"), false);
  assert.equal(validateSkriningForm(validForm).value.gejala.kejang, true);
});

test("rejects invalid category, date, and symptom values", () => {
  assert.match(validateSkriningForm({ ...validForm, kategori: "BIRU" }).error, /kategori/i);
  assert.match(validateSkriningForm({ ...validForm, tanggal: "2026-02-30" }).error, /tanggal/i);
  assert.match(validateSkriningForm({ ...validForm, gejala: { kejang: "ya" } }).error, /gejala/i);
});

test("requires patient identity and screening officer", () => {
  assert.match(validateSkriningForm({ ...validForm, no_rm: "" }).error, /no. rm/i);
  assert.match(validateSkriningForm({ ...validForm, nama_pasien: "" }).error, /nama pasien/i);
  assert.match(validateSkriningForm({ ...validForm, petugas_skrining: "" }).error, /petugas/i);
  assert.match(validateSkriningForm({ ...validForm, ttd_petugas_skrining: "" }).error, /tanda tangan/i);
  assert.match(validateSkriningForm({ ...validForm, ttd_petugas_skrining: "bukan-gambar" }).error, /tanda tangan/i);
});
