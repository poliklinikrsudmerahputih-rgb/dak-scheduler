"use client";

import { useCallback, useEffect, useState } from "react";
import { AlertCircle, CheckCircle2, KeyRound, Loader2, Save } from "lucide-react";

export default function ArchivePinSettings({ type, title }) {
  const [canManage, setCanManage] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [room, setRoom] = useState("");
  const [pin, setPin] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch(`/api/arsip-pin/${type}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal memuat pengaturan PIN arsip.");
      }
      setCanManage(Boolean(result.can_manage));
      setConfigured(Boolean(result.configured));
      setRoom(String(result.ruangan || ""));
    } catch (loadError) {
      setError(loadError.message || "Gagal memuat pengaturan PIN arsip.");
    } finally {
      setLoading(false);
    }
  }, [type]);

  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const handleSave = async event => {
    event.preventDefault();
    setError("");
    setNotice("");
    if (pin !== confirmation) {
      setError("PIN dan konfirmasi PIN tidak sama.");
      return;
    }
    if (!/^\d{6,12}$/.test(pin)) {
      setError("PIN harus terdiri dari 6 sampai 12 angka.");
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`/api/arsip-pin/${type}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "Gagal menyimpan PIN arsip.");
      }
      setConfigured(true);
      setPin("");
      setConfirmation("");
      setNotice("PIN berhasil disimpan. Akses dengan PIN lama telah dibatalkan.");
    } catch (saveError) {
      setError(saveError.message || "Gagal menyimpan PIN arsip.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mb-4 rounded-xl border border-slate-200 bg-slate-50 p-3">
      <div className="mb-2 flex items-center gap-2">
        <KeyRound size={15} className="text-teal-800" />
        <h4 className="text-[10px] font-black uppercase tracking-wide text-slate-800">PIN widget · {title}</h4>
      </div>
      {loading ? (
        <p className="flex items-center gap-2 py-2 text-[10px] text-slate-500"><Loader2 size={13} className="animate-spin" /> Memuat pengaturan...</p>
      ) : canManage ? (
        <>
          <p className="mb-2 text-[10px] leading-4 text-slate-600">
            Ruangan <b>{room}</b>. PIN membuka akses lihat dan unduh selama 8 jam, hanya untuk arsip ruangan ini.
          </p>
          <form onSubmit={handleSave} className="space-y-2">
            <label className="block text-[10px] font-bold text-slate-600">
              {configured ? "PIN baru" : "Buat PIN"}
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                pattern="[0-9]{6,12}"
                maxLength={12}
                value={pin}
                onChange={event => setPin(event.target.value.replace(/\D/g, "").slice(0, 12))}
                placeholder="6–12 angka"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                required
              />
            </label>
            <label className="block text-[10px] font-bold text-slate-600">
              Konfirmasi PIN
              <input
                type="password"
                inputMode="numeric"
                autoComplete="new-password"
                pattern="[0-9]{6,12}"
                maxLength={12}
                value={confirmation}
                onChange={event => setConfirmation(event.target.value.replace(/\D/g, "").slice(0, 12))}
                placeholder="Ulangi PIN"
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
                required
              />
            </label>
            <button
              type="submit"
              disabled={saving || pin.length < 6 || pin !== confirmation}
              className="inline-flex items-center gap-1.5 rounded-lg bg-teal-800 px-3 py-2 text-[10px] font-bold text-white hover:bg-teal-900 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {saving ? <Loader2 size={13} className="animate-spin" /> : <Save size={13} />}
              {configured ? "Ganti PIN" : "Simpan PIN"}
            </button>
          </form>
          <p className="mt-2 text-[9px] leading-4 text-slate-500">
            PIN disimpan dalam bentuk hash dan tidak bisa ditampilkan kembali. Mengganti PIN membatalkan akses PIN sebelumnya.
          </p>
        </>
      ) : (
        <p className="text-[10px] text-slate-600">Masuk dengan akun DAK-PRO ruangan untuk mengatur PIN arsip.</p>
      )}
      {error && <p role="alert" className="mt-2 flex items-start gap-1.5 text-[10px] font-semibold text-red-700"><AlertCircle size={13} className="shrink-0" />{error}</p>}
      {notice && <p role="status" className="mt-2 flex items-start gap-1.5 text-[10px] font-semibold text-emerald-700"><CheckCircle2 size={13} className="shrink-0" />{notice}</p>}
    </section>
  );
}
