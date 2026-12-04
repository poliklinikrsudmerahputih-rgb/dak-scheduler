import assert from "node:assert/strict";
import test from "node:test";
import {
  isValidManualPicPin,
  normalizeManualIndicatorKey,
  parseManualNumber,
  validateManualFields
} from "./imut-manual-validation.mjs";

test("manual indicator keys normalize whitespace, casing, and Unicode", () => {
  assert.equal(normalizeManualIndicatorKey("  Waktu   Tunggu Rawat Jalan "), "waktu tunggu rawat jalan");
  assert.equal(normalizeManualIndicatorKey("ＫＥＰＵＡＳＡＮ"), "kepuasan");
});

test("manual numerator and denominator accept positive decimals or an exclusion marker", () => {
  assert.equal(parseManualNumber("12,5"), "12.5");
  assert.equal(parseManualNumber("-"), "-");
  assert.equal(parseManualNumber("-1"), null);
  assert.equal(parseManualNumber("1e3"), null);
});

test("manual achievement stays PIC-entered instead of being calculated", () => {
  const result = validateManualFields({
    kelompok: "SPM",
    indikator_nama: "Waktu tunggu",
    numerator: "8",
    denominator: "10",
    target: "< 60 menit",
    capaian: "80,3 menit",
    pic_nama: "Perawat PIC",
    keterangan: ""
  });

  assert.equal(result.error, undefined);
  assert.equal(result.capaian, "80,3 menit");
  assert.equal(result.indikator_key, "waktu tunggu");
  assert.equal(result.kelompok, "SPM");
});

test("manual indicator category must be SPM, INM, or IMP", () => {
  const result = validateManualFields({
    kelompok: "OTHER",
    indikator_nama: "Indikator",
    target: "100%",
    capaian: "100%",
    pic_nama: "PIC"
  });

  assert.match(result.error, /SPM, INM, atau IMP/);
});

test("manual PIC PIN must contain 6 to 12 digits", () => {
  assert.equal(isValidManualPicPin("123456"), true);
  assert.equal(isValidManualPicPin("123456789012"), true);
  assert.equal(isValidManualPicPin("12345"), false);
  assert.equal(isValidManualPicPin("12345a"), false);
});
