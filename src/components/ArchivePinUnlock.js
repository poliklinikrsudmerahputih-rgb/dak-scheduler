"use client";

import { useState } from "react";
import { AlertCircle, KeyRound, Loader2, UnlockKeyhole } from "lucide-react";

export default function ArchivePinUnlock({
  type,
  rooms,
  room,
  onRoomChange,
  onUnlocked,
}) {
  const [pin, setPin] = useState("");
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState("");
  const managementPath = type === "skrining" ? "/arsip-skrining-pasien" : "/arsip-serah-terima-pasien";

  const handleUnlock = async event => {
    event.preventDefault();
    setError("");
    setUnlocking(true);
    try {
      const response = await fetch(`/api/arsip-pin/${type}/access`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ruangan: room, pin }),
      });
      const result = await response.json();
      if (!response.ok || !result.success) {
        throw new Error(result.error || "PIN arsip tidak dapat diverifikasi.");
      }
      setPin("");
      await onUnlocked();
    } catch (unlockError) {
      setError(unlockError.message || "PIN arsip tidak dapat diverifikasi.");
    } finally {
      setUnlocking(false);
    }
  };

  return (
    <form onSubmit={handleUnlock} className="rounded-xl border border-amber-200 bg-amber-50 p-3">
      <div className="mb-2 flex items-center gap-2 text-amber-950">
        <KeyRound size={15} />
        <h4 className="text-[10px] font-black uppercase tracking-wide">Masukkan PIN arsip</h4>
      </div>
      <p className="mb-3 text-[10px] leading-4 text-amber-900">
        Akses ini hanya untuk melihat dan mengunduh arsip ruangan yang dipilih. Minta PIN kepada pengelola ruangan.
      </p>
      <p className="mb-3 text-[10px] leading-4 text-amber-900">
        Pengelola dapat membuat atau mengganti PIN melalui <a href={managementPath} target="_blank" rel="noopener noreferrer" className="font-bold underline">menu arsip web utama</a>.
      </p>
      <label className="block text-[10px] font-bold text-slate-700">
        Ruangan arsip
        <select
          required
          value={room}
          onChange={event => onRoomChange(event.target.value)}
          disabled={rooms.length === 0 || unlocking}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
        >
          <option value="">Pilih ruangan</option>
          {rooms.map(item => <option key={item} value={item}>{item}</option>)}
        </select>
      </label>
      <label className="mt-2 block text-[10px] font-bold text-slate-700">
        PIN 6–12 angka
        <input
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          pattern="[0-9]{6,12}"
          maxLength={12}
          value={pin}
          onChange={event => setPin(event.target.value.replace(/\D/g, "").slice(0, 12))}
          disabled={!room || unlocking}
          className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2.5 py-2 text-xs"
          required
        />
      </label>
      <button
        type="submit"
        disabled={!room || pin.length < 6 || unlocking}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-amber-900 px-3 py-2 text-[10px] font-bold text-white hover:bg-amber-950 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {unlocking ? <Loader2 size={13} className="animate-spin" /> : <UnlockKeyhole size={13} />}
        Buka arsip
      </button>
      {rooms.length === 0 && <p className="mt-2 text-[10px] text-red-700">Daftar ruangan belum tersedia.</p>}
      {error && <p role="alert" className="mt-2 flex items-start gap-1.5 text-[10px] font-semibold text-red-700"><AlertCircle size={13} className="shrink-0" />{error}</p>}
    </form>
  );
}
