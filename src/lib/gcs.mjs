export const consciousnessOptions = [
  { value: "Compos Mentis", range: "14–15" },
  { value: "Apatis", range: "12–13" },
  { value: "Somnolen", range: "7–11" },
  { value: "Soporcoma", range: "4–6" },
  { value: "Coma", range: "3" },
];

export const getGcsScore = (form) => {
  const values = [
    [form.gcs_e, 4],
    [form.gcs_m, 6],
    [form.gcs_v, 5],
  ];
  if (values.some(([value]) => value === "" || value == null)) return "";
  const scores = values.map(([value]) => Number(value));
  if (scores.some((score, index) => !Number.isInteger(score) || score < 1 || score > values[index][1])) return "";
  return scores.reduce((total, score) => total + score, 0);
};

export const getGcsConsciousness = (form) => {
  const score = getGcsScore(form);
  if (!score) return "";
  if (score >= 14) return "Compos Mentis";
  if (score >= 12) return "Apatis";
  if (score >= 7) return "Somnolen";
  if (score >= 4) return "Soporcoma";
  return "Coma";
};
