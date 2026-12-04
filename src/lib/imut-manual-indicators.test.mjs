import assert from "node:assert/strict";
import test from "node:test";
import {
  applyImutLiveResults,
  IMUT_MANUAL_GROUPS,
  mergeImutManualIndicators
} from "./imut-manual-indicators.mjs";

test("manual indicator templates include SPM, INM, and IMP indicators", () => {
  const entries = mergeImutManualIndicators("2026-12");

  assert.equal(entries.length, 11);
  assert.deepEqual(
    [...new Set(entries.map((entry) => entry.kelompok))],
    IMUT_MANUAL_GROUPS.map((group) => group.key)
  );
  assert.ok(entries.every((entry) => entry.is_template));
});

test("August 2026 templates include the Excel reference values", () => {
  const entries = mergeImutManualIndicators("2026-08");
  const waitingTimeSPM = entries.find((entry) => entry.kelompok === "SPM" && entry.indikator_nama === "Waktu tunggu di rawat jalan");
  const waitingTimeINM = entries.find((entry) => entry.kelompok === "INM" && entry.indikator_nama === "Waktu tunggu rawat jalan");
  const practiceIMP = entries.find((entry) => entry.kelompok === "IMP");

  assert.equal(waitingTimeSPM.numerator, "9278");
  assert.equal(waitingTimeSPM.capaian, "72,48 menit");
  assert.equal(waitingTimeINM.capaian, "49,21%");
  assert.equal(practiceIMP.numerator, "34");
  assert.equal(practiceIMP.capaian, "26,56%");
});

test("saved indicator values override the template while custom rows remain grouped", () => {
  const entries = mergeImutManualIndicators("2026-08", [
    {
      id: "saved-1",
      indikator_key: "kepatuhan identifikasi pasien",
      indikator_nama: "Kepatuhan identifikasi pasien",
      kelompok: "INM",
      numerator: "120",
      denominator: "128",
      target: "100%",
      capaian: "93,75%",
      keterangan: "",
      pic_nama: "PIC"
    },
    {
      id: "custom-1",
      indikator_key: "indikator baru",
      indikator_nama: "Indikator baru",
      kelompok: "SPM",
      numerator: "1",
      denominator: "2",
      target: "100%",
      capaian: "50%",
      keterangan: "",
      pic_nama: "PIC"
    }
  ]);
  const identification = entries.find((entry) => entry.indikator_key === "kepatuhan identifikasi pasien");
  const custom = entries.find((entry) => entry.indikator_key === "indikator baru");

  assert.equal(identification.id, "saved-1");
  assert.equal(identification.capaian, "93,75%");
  assert.equal(identification.is_template, false);
  assert.equal(custom.kelompok, "SPM");
});

test("live card data replaces only unsaved matching templates in the group summary", () => {
  const entries = mergeImutManualIndicators("2026-08", [
    {
      id: "saved-1",
      indikator_key: "kepatuhan identifikasi pasien",
      kelompok: "INM",
      indikator_nama: "Kepatuhan identifikasi pasien",
      numerator: "110",
      denominator: "128",
      target: "100%",
      capaian: "85,94%",
      keterangan: "",
      pic_nama: "PIC"
    }
  ]);
  const live = applyImutLiveResults(entries, [
    { key: "identifikasiPraTindakan", numerator: 128, denominator: 128, target: 100, capaian: 100 },
    { key: "waktuTungguRawatJalan", numerator: 60, denominator: 100, target: 80, capaian: 60 },
    { key: "kepatuhanJamPraktik", numerator: 34, denominator: 128, target: 80, capaian: 26.6 }
  ], [{ sampelWaktuTunggu: 2, totalWaktuTunggu: 120 }]);
  const savedIdentification = live.find((entry) => entry.id === "saved-1");
  const waitingTimeSPM = live.find((entry) => entry.indikator_key === "waktu tunggu di rawat jalan");
  const waitingTimeINM = live.find((entry) => entry.indikator_key === "waktu tunggu rawat jalan");
  const practiceIMP = live.find((entry) => entry.kelompok === "IMP");

  assert.equal(savedIdentification.capaian, "85,94%");
  assert.equal(waitingTimeSPM.capaian, "60 menit");
  assert.equal(waitingTimeINM.capaian, "60%");
  assert.equal(practiceIMP.capaian, "26,6%");
  assert.equal(waitingTimeSPM.is_live, true);
});
