import assert from "node:assert/strict";
import test from "node:test";
import {
  calculateMcaAgreement,
  getImutValidationSampleSize,
} from "./imut-validation.mjs";

test("validation sample size follows the selected 48/128 ratio", () => {
  assert.equal(getImutValidationSampleSize(128, 128, 48), 48);
  assert.equal(getImutValidationSampleSize(149, 128, 48), 48);
  assert.equal(getImutValidationSampleSize(64, 128, 48), 24);
  assert.equal(getImutValidationSampleSize(1, 128, 48), 1);
  assert.equal(getImutValidationSampleSize(0, 128, 48), 0);
});

test("MCA agreement counts matching E/D/B codes against the full sample", () => {
  const rows = Array.from({ length: 16 }, (_, index) => ({
    collector_code: index < 14 ? "E" : "D",
    validator_code: index < 14 ? "E" : "D",
  }));
  rows[14].validator_code = "E";
  rows[15].validator_code = "E";

  assert.deepEqual(calculateMcaAgreement(rows), {
    total: 16,
    completed: 16,
    matches: 14,
    agreement: 87.5,
    isValid: true,
  });
});

test("MCA is not reported until every selected sample has a validator code", () => {
  const result = calculateMcaAgreement([
    { collector_code: "E", validator_code: "E" },
    { collector_code: "D", validator_code: "" },
  ]);

  assert.equal(result.agreement, null);
  assert.equal(result.isValid, false);
  assert.equal(result.completed, 1);
});
