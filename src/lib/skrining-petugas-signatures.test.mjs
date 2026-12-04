import assert from "node:assert/strict";
import test from "node:test";
import {
  createPetugasSignatureUpsertQuery,
  isValidPetugasSignature,
  normalizePetugasName,
} from "./skrining-petugas-signatures.mjs";

test("normalizes staff names consistently for saved signature lookup", () => {
  assert.equal(normalizePetugasName("  Siti   Aminah "), "Siti Aminah");
  assert.equal(isValidPetugasSignature("data:image/png;base64,AAAA"), true);
  assert.equal(isValidPetugasSignature("data:image/png;base64,"), false);
  assert.equal(isValidPetugasSignature("data:image/jpeg;base64,AAAA"), false);
});

test("upserts a screening signature by room and normalized staff name", () => {
  const query = createPetugasSignatureUpsertQuery({
    ruangan: "POLIKLINIK",
    nama_petugas: " Siti   Aminah ",
    signature: "data:image/png;base64,AAAA",
  });
  assert.match(query.sql, /ON CONFLICT\(ruangan, nama_petugas_key\)/);
  assert.deepEqual(query.args, [
    "POLIKLINIK",
    "Siti Aminah",
    "SITI AMINAH",
    "data:image/png;base64,AAAA",
  ]);
});
