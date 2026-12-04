"use client";

import { useState } from "react";
import useSWR from "swr";
import { CheckCircle2, KeyRound, Loader2, Pencil, Save } from "lucide-react";
import { getImutManualReferenceLabel } from "@/lib/imut-manual-indicators.mjs";

const numberFormat = new Intl.NumberFormat("id-ID");

function getCurrentMonth() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit"
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}`;
}

async function fetchJSON(url) {
  const response = await fetch(url, { cache: "no-store" });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Gagal memuat data IMUT manual.");
  return result;
}

async function postJSON(url, body) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || "Gagal menyimpan data IMUT manual.");
  return result;
}

function emptyForm() {
  return {
    kelompok: "INM",
    indikator_nama: "",
    numerator: "",
    denominator: "",
    target: "",
    capaian: "",
    pic_nama: "",
    keterangan: ""
  };
}

function displayNumber(value) {
  const number = Number(value);
  return value !== "" && Number.isFinite(number) ? numberFormat.format(number) : value || "—";
}

export default function ImutManualInputPanel({ initialMonth = "" }) {
  const [month, setMonth] = useState(initialMonth || getCurrentMonth);
  const [pin, setPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState("");
  const [busy, setBusy] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [notice, setNotice] = useState("");

  const [year, monthNumber] = month.split("-");
  const manualUrl = month
    ? `/api/imut-manual?bulan=${encodeURIComponent(monthNumber)}&tahun=${encodeURIComponent(year)}`
    : null;
  const { data, error, mutate } = useSWR(manualUrl, fetchJSON, {
    revalidateOnFocus: true,
    dedupingInterval: 30000
  });
  const {
    data: pinStatus,
    error: pinStatusError,
    mutate: mutatePinStatus
  } = useSWR("/api/imut-manual/pin", fetchJSON, {
    revalidateOnFocus: true,
    dedupingInterval: 30000
  });
  const entries = Array.isArray(data?.data) ? data.data : [];
  const isUnlocked = data?.can_edit === true;

  const handleUnlock = async (event) => {
    event.preventDefault();
    setBusy("unlock");
    setErrorMessage("");
    setNotice("");
    try {
      await postJSON("/api/imut-manual/access", { pin });
      setPin("");
      await mutate();
      setNotice("Akses PIC terbuka selama 8 jam pada perangkat ini.");
    } catch (requestError) {
      setErrorMessage(requestError.message || "PIN PIC tidak dapat diverifikasi.");
    } finally {
      setBusy("");
    }
  };

  const handleSetPin = async (event) => {
    event.preventDefault();
    setBusy("pin");
    setErrorMessage("");
    setNotice("");
    try {
      if (newPin !== confirmPin) throw new Error("Konfirmasi PIN tidak sama.");
      await postJSON("/api/imut-manual/pin", { pin: newPin });
      setNewPin("");
      setConfirmPin("");
      await mutatePinStatus();
      await mutate();
      setNotice("PIN PIC berhasil diperbarui. PIC harus membuka akses kembali menggunakan PIN baru.");
    } catch (requestError) {
      setErrorMessage(requestError.message || "PIN PIC gagal diperbarui.");
    } finally {
      setBusy("");
    }
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setBusy("save");
    setErrorMessage("");
    setNotice("");
    try {
      await postJSON("/api/imut-manual", {
        ...form,
        id: editingId || undefined,
        bulan: monthNumber,
        tahun: year
      });
      await mutate();
      setForm(emptyForm());
      setEditingId("");
      setNotice("Capaian IMUT manual berhasil disimpan.");
    } catch (requestError) {
      setErrorMessage(requestError.message || "Capaian IMUT manual gagal disimpan.");
    } finally {
      setBusy("");
    }
  };

  const startEditing = (entry) => {
    setEditingId(entry.id || "");
    setForm({
      kelompok: entry.kelompok || "INM",
      indikator_nama: entry.indikator_nama || "",
      numerator: entry.numerator || "",
      denominator: entry.denominator || "",
      target: entry.target || "",
      capaian: entry.capaian || "",
      pic_nama: entry.pic_nama || "",
      keterangan: entry.keterangan || ""
    });
    setErrorMessage("");
    setNotice("");
  };

  return (
    <section className="space-y-4">
      <div className="rounded-xl border border-blue-200 bg-blue-50 p-4 sm:p-5">
        <h2 className="text-base font-black text-blue-950">Input IMUT Manual</h2>
        <p className="mt-1 text-xs leading-5 text-blue-900">
          Template indikator SPM, INM, dan IMP dari file capaian tersedia tanpa membuat PIN. Data referensi Excel Juli–September 2026 ditampilkan sesuai bulan; penyimpanan atau perubahan tetap memerlukan akses PIC.
        </p>
      </div>

      <div className="grid gap-3 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-[minmax(12rem,0.5fr)_1fr] sm:items-end">
        <label className="grid gap-1 text-xs font-bold text-slate-600">
          Bulan laporan
          <input
            type="month"
            value={month}
            onChange={(event) => {
              setMonth(event.target.value);
              setEditingId("");
              setForm(emptyForm());
            }}
            className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm text-slate-800"
          />
        </label>
        <div className="text-xs text-slate-500">
          Data manual disimpan per bulan untuk unit POLIKLINIK dan dapat dilihat dalam ringkasan capaian mutu.
        </div>
      </div>

      {errorMessage && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800">
          {errorMessage}
        </p>
      )}
      {notice && (
        <p role="status" className="flex items-center gap-2 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800">
          <CheckCircle2 size={16} /> {notice}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <KeyRound size={17} className="text-teal-800" />
          <h3 className="text-sm font-black text-slate-900">Akses PIC dan pengaturan PIN</h3>
        </div>
        {!isUnlocked && (
          <form onSubmit={handleUnlock} className="flex flex-col gap-2 sm:flex-row">
            <label className="sr-only" htmlFor="imut-pic-pin">PIN PIC</label>
            <input
              id="imut-pic-pin"
              type="password"
              inputMode="numeric"
              autoComplete="one-time-code"
              pattern="[0-9]{6,12}"
              maxLength={12}
              value={pin}
              onChange={(event) => setPin(event.target.value.replace(/\D/g, ""))}
              placeholder={data?.pin_configured ? "Masukkan PIN PIC 6-12 angka" : "PIN PIC belum dibuat"}
              disabled={!data?.pin_configured || busy === "unlock"}
              className="h-10 min-w-0 flex-1 rounded-lg border border-slate-300 px-3 text-sm"
              required
            />
            <button
              type="submit"
              disabled={!data?.pin_configured || busy === "unlock" || pin.length < 6}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 text-xs font-bold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "unlock" && <Loader2 className="animate-spin" size={15} />}
              Buka Akses PIC
            </button>
          </form>
        )}
        {isUnlocked && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-bold text-emerald-800">
            Akses input PIC aktif selama 8 jam. PIN baru akan menutup sesi akses yang lama.
          </p>
        )}
        {!data?.pin_configured && !data?.can_edit && (
          <p className="mt-2 text-xs text-amber-800">PIN belum tersedia. Akun DAK-PRO dari ruangan POLIKLINIK perlu membuat PIN terlebih dahulu.</p>
        )}
        {pinStatus?.can_manage && (
          <form onSubmit={handleSetPin} className="mt-4 grid gap-2 border-t border-slate-100 pt-4 sm:grid-cols-[1fr_1fr_auto]">
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              {pinStatus.configured ? "PIN PIC baru" : "Buat PIN PIC"}
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]{6,12}"
                maxLength={12}
                value={newPin}
                onChange={(event) => setNewPin(event.target.value.replace(/\D/g, ""))}
                placeholder="6-12 angka"
                autoComplete="new-password"
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Konfirmasi PIN
              <input
                type="password"
                inputMode="numeric"
                pattern="[0-9]{6,12}"
                maxLength={12}
                value={confirmPin}
                onChange={(event) => setConfirmPin(event.target.value.replace(/\D/g, ""))}
                placeholder="Ulangi PIN"
                autoComplete="new-password"
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm"
                required
              />
            </label>
            <button
              type="submit"
              disabled={busy === "pin" || newPin.length < 6 || newPin !== confirmPin}
              className="inline-flex min-h-10 items-center justify-center gap-2 self-end rounded-lg border border-slate-300 bg-white px-4 text-xs font-bold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {busy === "pin" ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
              Simpan PIN
            </button>
            <p className="text-[11px] leading-5 text-slate-500 sm:col-span-3">
              Akun DAK-PRO terverifikasi di ruangan POLIKLINIK dapat membuat atau mengganti PIN. PIN disimpan dalam bentuk hash dan tidak bisa ditampilkan kembali.
            </p>
          </form>
        )}
        {pinStatusError && (
          <p role="alert" className="mt-2 text-xs text-red-700">{pinStatusError.message || "Status pengaturan PIN gagal dimuat."}</p>
        )}
      </section>

      {isUnlocked && (
        <form onSubmit={handleSave} className="space-y-4 rounded-xl border border-teal-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-black text-slate-900">{editingId ? "Ubah capaian IMUT manual" : "Tambah capaian IMUT manual"}</h3>
            {editingId && (
              <button
                type="button"
                onClick={() => {
                  setEditingId("");
                  setForm(emptyForm());
                }}
                className="text-xs font-bold text-slate-600 underline"
              >
                Batalkan perubahan
              </button>
            )}
          </div>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Kelompok indikator
              <select
                value={form.kelompok}
                onChange={(event) => setForm((current) => ({ ...current, kelompok: event.target.value }))}
                className="h-10 rounded-lg border border-slate-300 bg-white px-3 text-sm font-normal text-slate-800"
              >
                <option value="SPM">SPM</option>
                <option value="INM">INM</option>
                <option value="IMP">IMP</option>
              </select>
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600 sm:col-span-2 lg:col-span-3">
              Nama indikator
              <input
                value={form.indikator_nama}
                onChange={(event) => setForm((current) => ({ ...current, indikator_nama: event.target.value }))}
                maxLength={160}
                placeholder="Contoh: Kepuasan pelanggan rawat jalan"
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800"
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Numerator
              <input
                inputMode="decimal"
                value={form.numerator}
                onChange={(event) => setForm((current) => ({ ...current, numerator: event.target.value }))}
                placeholder="Angka atau -"
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Denominator
              <input
                inputMode="decimal"
                value={form.denominator}
                onChange={(event) => setForm((current) => ({ ...current, denominator: event.target.value }))}
                placeholder="Angka atau -"
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800"
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Target
              <input
                value={form.target}
                onChange={(event) => setForm((current) => ({ ...current, target: event.target.value }))}
                maxLength={80}
                placeholder="Contoh: 100% atau ≤ 60 menit"
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800"
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Capaian
              <input
                value={form.capaian}
                onChange={(event) => setForm((current) => ({ ...current, capaian: event.target.value }))}
                maxLength={80}
                placeholder="Contoh: 80,3 menit atau 100%"
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800"
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600">
              Nama PIC
              <input
                value={form.pic_nama}
                onChange={(event) => setForm((current) => ({ ...current, pic_nama: event.target.value }))}
                maxLength={120}
                className="h-10 rounded-lg border border-slate-300 px-3 text-sm font-normal text-slate-800"
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-bold text-slate-600 sm:col-span-2 lg:col-span-3">
              Keterangan
              <textarea
                value={form.keterangan}
                onChange={(event) => setForm((current) => ({ ...current, keterangan: event.target.value }))}
                maxLength={1000}
                rows={2}
                className="rounded-lg border border-slate-300 p-3 text-sm font-normal text-slate-800"
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={busy === "save"}
            className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg bg-teal-800 px-4 text-xs font-bold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
          >
            {busy === "save" ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
            Simpan Capaian
          </button>
        </form>
      )}

      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 px-4 py-3">
          <h3 className="text-sm font-black text-slate-900">Capaian IMUT Manual · {month}</h3>
        </div>
        {error ? (
          <p role="alert" className="p-4 text-sm text-red-700">{error.message}</p>
        ) : entries.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] border-collapse text-left text-xs">
              <thead className="bg-slate-100 text-[10px] uppercase tracking-wide text-slate-600">
                <tr>
                  <th className="border-b border-slate-200 px-3 py-3">Kelompok</th>
                  <th className="border-b border-slate-200 px-3 py-3">Indikator</th>
                  <th className="border-b border-slate-200 px-3 py-3">Numerator</th>
                  <th className="border-b border-slate-200 px-3 py-3">Denominator</th>
                  <th className="border-b border-slate-200 px-3 py-3">Target</th>
                  <th className="border-b border-slate-200 px-3 py-3">Capaian</th>
                  <th className="border-b border-slate-200 px-3 py-3">Keterangan / PIC</th>
                  {isUnlocked && <th className="border-b border-slate-200 px-3 py-3">Aksi</th>}
                </tr>
              </thead>
              <tbody>
                {entries.map((entry) => (
                  <tr key={entry.id || `${entry.kelompok}-${entry.indikator_key}`} className="odd:bg-white even:bg-slate-50/70">
                    <td className="border-b border-slate-100 px-3 py-3 font-black text-teal-900">{entry.kelompok}</td>
                    <th scope="row" className="border-b border-slate-100 px-3 py-3 font-bold text-slate-800">{entry.indikator_nama}</th>
                    <td className="border-b border-slate-100 px-3 py-3">{displayNumber(entry.numerator)}</td>
                    <td className="border-b border-slate-100 px-3 py-3">{displayNumber(entry.denominator)}</td>
                    <td className="border-b border-slate-100 px-3 py-3">{entry.target}</td>
                    <td className="border-b border-slate-100 px-3 py-3 font-bold">{entry.capaian}</td>
                    <td className="border-b border-slate-100 px-3 py-3">
                      <div>{entry.keterangan || "—"}</div>
                      <div className="mt-1 text-[10px] text-slate-500">PIC: {entry.pic_nama}</div>
                      {entry.is_reference && (
                        <div className="mt-1 text-[10px] font-semibold text-amber-700">{getImutManualReferenceLabel(entry.reference_period)}</div>
                      )}
                      {entry.is_template && !entry.is_reference && (
                        <div className="mt-1 text-[10px] font-semibold text-slate-500">Template indikator · belum diisi</div>
                      )}
                    </td>
                    {isUnlocked && (
                      <td className="border-b border-slate-100 px-3 py-3">
                        <button
                          type="button"
                          onClick={() => startEditing(entry)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2 py-1.5 font-bold text-slate-700 hover:bg-slate-50"
                        >
                          <Pencil size={13} /> Ubah
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p className="p-6 text-center text-sm text-slate-500">
            {data ? "Belum ada capaian IMUT manual pada bulan ini." : "Memuat capaian IMUT manual..."}
          </p>
        )}
      </section>
    </section>
  );
}
