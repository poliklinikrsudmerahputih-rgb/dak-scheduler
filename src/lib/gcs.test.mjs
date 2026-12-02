import assert from "node:assert/strict";
import test from "node:test";
import { getGcsConsciousness, getGcsScore } from "./gcs.mjs";

const formWithGcs = (gcs_e, gcs_m, gcs_v) => ({ gcs_e, gcs_m, gcs_v });

test("classifies consciousness at each hospital GCS range boundary", () => {
  const cases = [
    [formWithGcs("4", "6", "5"), 15, "Compos Mentis"],
    [formWithGcs("4", "6", "4"), 14, "Compos Mentis"],
    [formWithGcs("4", "5", "4"), 13, "Apatis"],
    [formWithGcs("4", "5", "3"), 12, "Apatis"],
    [formWithGcs("3", "5", "3"), 11, "Somnolen"],
    [formWithGcs("2", "3", "2"), 7, "Somnolen"],
    [formWithGcs("2", "3", "1"), 6, "Soporcoma"],
    [formWithGcs("1", "2", "1"), 4, "Soporcoma"],
    [formWithGcs("1", "1", "1"), 3, "Coma"],
  ];

  for (const [form, score, consciousness] of cases) {
    assert.equal(getGcsScore(form), score);
    assert.equal(getGcsConsciousness(form), consciousness);
  }
});

test("does not classify incomplete or invalid GCS components", () => {
  for (const form of [
    formWithGcs("4", "6", ""),
    formWithGcs("5", "6", "5"),
    formWithGcs("2.5", "4", "3"),
  ]) {
    assert.equal(getGcsScore(form), "");
    assert.equal(getGcsConsciousness(form), "");
  }
});
