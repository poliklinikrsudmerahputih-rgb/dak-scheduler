"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";
import {
  applyImutLiveResults,
  getImutManualHistory,
  getImutManualReferenceLabel,
  IMUT_MANUAL_GROUPS
} from "@/lib/imut-manual-indicators.mjs";

const numberFormat = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 });

function parseValue(value) {
  const match = String(value ?? "").replace(",", ".").match(/-?\d+(?:\.\d+)?/);
  return match ? Number(match[0]) : null;
}

function asPercentage(value) {
  if (value === null) return null;
  return Math.abs(value) <= 1 ? value * 100 : value;
}

function getChartData(rows) {
  return rows.flatMap((entry) => {
    if (/menit/i.test(`${entry.target} ${entry.capaian}`)) return [];
    const target = parseValue(entry.target);
    const capaian = parseValue(entry.capaian);
    if (target === null || capaian === null) return [];
    return [{
      label: entry.chart_label || entry.indikator_nama,
      target: asPercentage(target),
      capaian: asPercentage(capaian)
    }];
  });
}

function getComparison(entry) {
  const target = parseValue(entry.target);
  const capaian = parseValue(entry.capaian);
  if (target === null || capaian === null) return null;
  const actual = /menit/i.test(`${entry.target} ${entry.capaian}`)
    ? capaian
    : asPercentage(capaian);
  const threshold = /menit/i.test(`${entry.target} ${entry.capaian}`)
    ? target
    : asPercentage(target);
  const isMaximum = /≤|<=|</.test(entry.target);
  return isMaximum ? actual <= threshold : actual >= threshold;
}

function formatValue(value) {
  return value === "" || value === null || value === undefined ? "—" : value;
}

export default function ImutManualGroupSummary({
  entries = [],
  automaticIndicators = [],
  rekap = []
}) {
  const displayEntries = applyImutLiveResults(entries, automaticIndicators, rekap);

  return (
    <div className="space-y-4">
      {IMUT_MANUAL_GROUPS.map((group) => {
        const rows = displayEntries.filter((entry) => entry.kelompok === group.key);
        const chartData = getChartData(rows);
        const history = getImutManualHistory(group.key);
        const referenceChartData = history.data.length === 1
          ? history.metrics.map((metric) => ({
            label: metric.label,
            capaian: history.data[0][metric.dataKey],
            target: metric.target
          })).filter((item) => item.capaian !== null)
          : [];
        const displayedChartData = chartData.length ? chartData : referenceChartData;
        const minuteRows = rows.filter((entry) => /menit/i.test(`${entry.target} ${entry.capaian}`));

        return (
          <section key={group.key} className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
            <header className="border-b border-slate-200 px-4 py-3">
              <h3 className="text-sm font-black text-slate-900">{group.label}</h3>
              <p className="mt-1 text-[10px] text-slate-500">{rows.length} indikator · perbandingan capaian dengan target</p>
            </header>

            {displayedChartData.length > 0 ? (
              <>
                {!chartData.length && referenceChartData.length > 0 && (
                  <p className="px-4 pt-3 text-[10px] font-semibold text-amber-700">Grafik referensi Excel Agustus 2026 · belum tersimpan</p>
                )}
                <div className="h-[240px] min-w-0 px-2 py-3 sm:h-[280px] sm:px-4" aria-label={`Diagram capaian ${group.key}`}>
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={displayedChartData} margin={{ top: 8, right: 8, left: -18, bottom: 24 }}>
                      <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="label" tick={{ fontSize: 9 }} interval={0} angle={-12} textAnchor="end" height={48} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} tickFormatter={(value) => `${value}%`} />
                      <Tooltip formatter={(value, name) => [`${numberFormat.format(value)}%`, name]} />
                      <Legend wrapperStyle={{ fontSize: 10 }} />
                      <Bar dataKey="capaian" name="Capaian" fill="#0f766e" radius={[4, 4, 0, 0]} />
                      <Bar dataKey="target" name="Target" fill="#94a3b8" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </>
            ) : (
              <p className="px-4 py-5 text-xs text-slate-500">Diagram persentase tampil setelah nilai capaian dan target diisi.</p>
            )}

            {history.data.length > 1 && history.metrics.length > 0 && (
              <section className="border-t border-slate-100 px-3 py-3 sm:px-4">
                <h4 className="text-xs font-black text-slate-800">Tren referensi Excel · Juli–September 2026</h4>
                <div className="mt-2 h-[210px] min-w-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={history.data} margin={{ top: 8, right: 10, left: -18, bottom: 4 }}>
                      <CartesianGrid stroke="#e2e8f0" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="bulan" tick={{ fontSize: 10 }} />
                      <YAxis domain={[0, 100]} tick={{ fontSize: 9 }} tickFormatter={(value) => `${value}%`} />
                      <Tooltip formatter={(value) => [`${numberFormat.format(value)}%`, "Capaian"]} />
                      <Legend wrapperStyle={{ fontSize: 9 }} />
                      {history.metrics.map((metric, index) => (
                        <Line
                          key={metric.dataKey}
                          type="monotone"
                          dataKey={metric.dataKey}
                          name={metric.label}
                          stroke={["#0f766e", "#2563eb", "#d97706", "#7c3aed"][index % 4]}
                          strokeWidth={2}
                          connectNulls
                          dot={{ r: 3 }}
                        />
                      ))}
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              </section>
            )}

            {minuteRows.length > 0 && (
              <div className="mx-4 mb-3 rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs">
                <p className="font-black text-amber-950">Indikator dengan satuan menit</p>
                {minuteRows.map((entry) => (
                  <p key={entry.indikator_key} className="mt-1 text-amber-900">
                    {entry.indikator_nama}: capaian {formatValue(entry.capaian)} · target {formatValue(entry.target)}
                  </p>
                ))}
                <p className="mt-1 text-[10px] text-amber-800">Ditampilkan terpisah dari diagram persentase karena satuannya berbeda.</p>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead className="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-600">
                  <tr>
                    <th scope="col" className="border-b border-slate-200 px-3 py-2">Indikator</th>
                    <th scope="col" className="border-b border-slate-200 px-3 py-2">Numerator / denominator</th>
                    <th scope="col" className="border-b border-slate-200 px-3 py-2">Target</th>
                    <th scope="col" className="border-b border-slate-200 px-3 py-2">Capaian</th>
                    <th scope="col" className="border-b border-slate-200 px-3 py-2">Status / keterangan</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((entry) => {
                    const comparison = getComparison(entry);
                    return (
                      <tr key={entry.id || `${entry.kelompok}-${entry.indikator_key}`} className="odd:bg-white even:bg-slate-50/70">
                        <th scope="row" className="border-b border-slate-100 px-3 py-2 font-bold text-slate-800">{entry.indikator_nama}</th>
                        <td className="border-b border-slate-100 px-3 py-2">{formatValue(entry.numerator)} / {formatValue(entry.denominator)}</td>
                        <td className="border-b border-slate-100 px-3 py-2">{formatValue(entry.target)}</td>
                        <td className="border-b border-slate-100 px-3 py-2 font-bold">{formatValue(entry.capaian)}</td>
                        <td className="border-b border-slate-100 px-3 py-2">
                          <span className={`font-bold ${comparison === null ? "text-slate-500" : comparison ? "text-emerald-800" : "text-red-700"}`}>
                            {comparison === null ? "Belum diisi" : comparison ? "Sesuai target" : "Tidak sesuai target"}
                          </span>
                          {entry.keterangan && <p className="mt-1 whitespace-normal text-[10px] font-normal text-slate-500">{entry.keterangan}</p>}
                          {entry.is_live && <p className="mt-1 text-[10px] font-semibold text-teal-700">Data otomatis dari input kartu dokter</p>}
                          {entry.is_reference && <p className="mt-1 text-[10px] font-semibold text-amber-700">{getImutManualReferenceLabel(entry.reference_period)}</p>}
                        </td>
                      </tr>
                    );
                  })}
                  {rows.length === 0 && (
                    <tr><td colSpan={5} className="px-4 py-5 text-center text-xs text-slate-500">Belum ada indikator pada kelompok ini.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        );
      })}
    </div>
  );
}
