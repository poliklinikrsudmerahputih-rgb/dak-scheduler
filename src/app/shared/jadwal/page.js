"use client";

import React, { useEffect, useRef, useState } from "react";
import { format, getDay, getDaysInMonth } from "date-fns";
import { id } from "date-fns/locale";
import { createAsistenPenggantiWhatsAppUrl } from "@/lib/asisten-pengganti-whatsapp";

const hariLibur2026 = new Set([
  "2026-01-01", "2026-01-16", "2026-02-16", "2026-02-17", "2026-03-18",
  "2026-03-19", "2026-03-20", "2026-03-21", "2026-03-22", "2026-03-23",
  "2026-03-24", "2026-03-31", "2026-04-03", "2026-04-05", "2026-05-01",
  "2026-05-14", "2026-05-15", "2026-05-27", "2026-05-28", "2026-06-01",
  "2026-06-16", "2026-08-17", "2026-08-25", "2026-12-24", "2026-12-25",
]);
const hariLibur2027 = new Set([
  "2027-01-01", "2027-01-05", "2027-02-05", "2027-02-06", "2027-03-08",
  "2027-03-09", "2027-03-10", "2027-03-11", "2027-03-12", "2027-03-15",
  "2027-03-25", "2027-03-26", "2027-03-28", "2027-05-01", "2027-05-06",
  "2027-05-17", "2027-05-18", "2027-05-19", "2027-05-20", "2027-06-01",
  "2027-06-06", "2027-08-15", "2027-08-17", "2027-12-24", "2027-12-25",
  "2027-12-26",
]);
const singkatanHari = ["M", "SN", "SL", "R", "K", "J", "S"];
const urutanProfesi = { Bidan: 1, "Psikologi Klinis": 2, Perawat: 3, "Terapis Gigi": 4, Fisioterapis: 5, Admin: 6 };
const keteranganSimbolCuti = {
  L: "Libur",
  CT: "Cuti tahunan",
  CS: "Sakit",
  DL: "Dinas luar",
  CM: "Cuti melahirkan",
  TP: "Tutup pendaftaran",
};

export default function SharedJadwal() {
  const [jadwalRows, setJadwalRows] = useState([]);
  const [sdmList, setSdmList] = useState([]);
  const [approvedStaffLeaves, setApprovedStaffLeaves] = useState([]);
  const [dokterLegend, setDokterLegend] = useState([]);
  const [pergantianAsistenRows, setPergantianAsistenRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filterText, setFilterText] = useState("");
  const [showPersonLegend, setShowPersonLegend] = useState(false);
  const [personLegendData, setPersonLegendData] = useState([]);
  const [bulan, setBulan] = useState(new Date().getMonth() + 1);
  const [tahun, setTahun] = useState(new Date().getFullYear());
  const [ruangan, setRuangan] = useState("POLIKLINIK");
  const [showLegend, setShowLegend] = useState(false);
  const [groupSnapshot, setGroupSnapshot] = useState([]);
  const [selectedSymbolPopover, setSelectedSymbolPopover] = useState(null);
  const symbolPopoverRef = useRef(null);

  useEffect(() => {
    const sp = new URLSearchParams(window.location.search);
    const b = sp.get("bulan");
    const t = sp.get("tahun");
    const r = sp.get("ruangan");
    const role = sp.get("role");
    const name = sp.get("name");
    const q = sp.get("filter") || sp.get("q");
    const groups = sp.get("kelompok");
    if (b) setBulan(Number(b));
    if (t) setTahun(Number(t));
    if (r) setRuangan(String(r).toUpperCase());
    if (role) setFilterText(role);
    if (name) setFilterText(name);
    if (q) setFilterText(q);
    if (groups) {
      try {
        const parsedGroups = JSON.parse(groups);
        setGroupSnapshot(Array.isArray(parsedGroups)
          ? parsedGroups.filter(group =>
            group
            && typeof group.id === "string"
            && typeof group.nama === "string"
            && Array.isArray(group.anggotaIds)
          ).map(group => ({
            id: group.id,
            nama: group.nama,
            keterangan: typeof group.keterangan === "string" ? group.keterangan : "",
            anggotaIds: group.anggotaIds.map(String),
          }))
          : []);
      } catch (error) {
        console.error("Parameter kelompok jadwal pada tautan tidak valid.", error);
      }
    }
  }, []);

  useEffect(() => {
    async function fetchData() {
      setLoading(true);
      try {
        const q = `?bulan=${bulan}&tahun=${tahun}&ruangan=${ruangan}&isPublic=true`;
        const leaveQuery = `?bulan=${bulan}&tahun=${tahun}&ruangan=${encodeURIComponent(ruangan)}&isPublic=true`;
        const [resJadwal, resSdm, resDokter, resPergantian, resCuti] = await Promise.all([
          fetch(`/api/jadwal${q}`),
          fetch(`/api/sdm?ruangan=${ruangan}`),
          fetch(`/api/dokter?ruangan=${ruangan}`),
          fetch(`/api/pergantian-asisten?bulan=${bulan}&tahun=${tahun}&ruangan=${encodeURIComponent(ruangan)}`),
          fetch(`/api/cuti-sdm${leaveQuery}`)
        ]);
        const jd = await resJadwal.json();
        const sdm = await resSdm.json();
        const dk = await resDokter.json();
        const substitutions = await resPergantian.json();
        const leaves = await resCuti.json();

        setJadwalRows(Array.isArray(jd) ? jd : []);
        setSdmList(Array.isArray(sdm) ? sdm : []);
        setApprovedStaffLeaves(Array.isArray(leaves) ? leaves : []);
        setDokterLegend(Array.isArray(dk) ? dk : []);
        setPergantianAsistenRows(Array.isArray(substitutions) ? substitutions : []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [bulan, tahun, ruangan]);

  useEffect(() => {
    if (!selectedSymbolPopover) return;

    const dismissPopover = () => setSelectedSymbolPopover(null);
    const handlePointerDown = event => {
      const target = event.target;
      if (symbolPopoverRef.current?.contains(target)) return;
      if (target instanceof Element && target.closest("[data-schedule-symbol-trigger]")) return;
      dismissPopover();
    };
    const handleKeyDown = event => {
      if (event.key === "Escape") dismissPopover();
    };

    window.addEventListener("scroll", dismissPopover, true);
    window.addEventListener("resize", dismissPopover);
    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("scroll", dismissPopover, true);
      window.removeEventListener("resize", dismissPopover);
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [selectedSymbolPopover]);

  const jumlahHari = getDaysInMonth(new Date(tahun, bulan - 1));
  const shareReplacementOnWhatsApp = (row) => {
    const url = createAsistenPenggantiWhatsAppUrl({
      entry: row,
      dokter: row,
      ruangan,
      origin: window.location.origin,
    });
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // build map of jadwal by key sdm_id-tanggal
  const jadwalMap = new Map();
  jadwalRows.forEach(r => {
    const key = `${r.sdm_id}-${r.tanggal}`;
    jadwalMap.set(key, r.simbol);
  });

  // Match Buat Jadwal: show active SDM, plus historical names found in saved schedules.
  const viewingDate = new Date(tahun, bulan - 1);
  const now = new Date();
  const isViewingCurrentMonth = viewingDate.getMonth() === now.getMonth() && viewingDate.getFullYear() === now.getFullYear();
  const viewingFirstDay = new Date(tahun, bulan - 1, 1);
  const activeSdm = (sdmList || []).filter(person => {
    if (person.tampil_di_jadwal === 0 || person.tampil_di_jadwal === "0") return false;
    const isActive = person.is_aktif === 1 || person.is_aktif === "1" || person.is_aktif === true;
    const endDate = person.tanggal_akhir_kerja ? new Date(person.tanggal_akhir_kerja) : null;
    const lastMutation = person.last_mutasi ? new Date(person.last_mutasi) : null;
    if (isActive) return !endDate || endDate >= viewingFirstDay;
    return Boolean(lastMutation && lastMutation > viewingFirstDay);
  });
  const activeIds = new Set(activeSdm.map(person => String(person.id)));
  const historicalExtras = [];
  if (!isViewingCurrentMonth) {
    const seen = new Set();
    (jadwalRows || []).forEach(r => {
      const personId = String(r.sdm_id || "");
      if (!personId || activeIds.has(personId) || seen.has(personId)) return;
      seen.add(personId);
      const fromSdm = (sdmList || []).find(person => String(person.id) === personId) || {};
      historicalExtras.push({
        id: personId,
        nama: r.sdm_nama || fromSdm.nama || `ID:${personId}`,
        jabatan: r.sdm_jabatan || fromSdm.jabatan || "",
        tampil_di_jadwal: fromSdm.tampil_di_jadwal ?? 1,
        is_aktif: fromSdm.is_aktif ?? 1
      });
    });
  }
  let daftar = [...activeSdm, ...historicalExtras];
  if (filterText) {
    const t = filterText.toLowerCase();
    daftar = daftar.filter(s => (s.jabatan || '').toLowerCase().includes(t) || (s.nama || '').toLowerCase().includes(t));
  }

  daftar.sort((a,b) => (urutanProfesi[a.jabatan]||99) - (urutanProfesi[b.jabatan]||99) || (a.nama||'').localeCompare(b.nama||''));

  const groupsFromShare = groupSnapshot.map(group => ({
    ...group,
    anggota: daftar.filter(person => group.anggotaIds.includes(String(person.id))),
  })).filter(group => group.anggota.length > 0);
  const assignedPersonIds = new Set(groupsFromShare.flatMap(group => group.anggota.map(person => String(person.id))));
  const unassignedPeople = daftar.filter(person => !assignedPersonIds.has(String(person.id)));
  const fallbackGroups = (groupSnapshot.length ? unassignedPeople : daftar).reduce((groups, person) => {
    const role = String(person.jabatan || "Lainnya").trim() || "Lainnya";
    let group = groups.find(item => item.nama === role);
    if (!group) {
      group = { id: `jabatan:${role}`, nama: role, keterangan: "", anggota: [] };
      groups.push(group);
    }
    group.anggota.push(person);
    return groups;
  }, []);
  const kelompokTampilan = groupSnapshot.length
    ? [...groupsFromShare, ...fallbackGroups]
    : fallbackGroups;
  const approvedLeaveByPersonDay = new Map();
  approvedStaffLeaves.forEach(leave => {
    const normalizedName = String(leave.nama_sdm || "").trim().replace(/\s+/g, " ").toLocaleUpperCase("id-ID");
    if (!normalizedName) return;
    for (let day = 1; day <= jumlahHari; day++) {
      const date = new Date(tahun, bulan - 1, day);
      if (getDay(date) === 0) continue;
      const dateKey = format(date, "yyyy-MM-dd");
      if (dateKey >= String(leave.tgl_mulai || "") && dateKey <= String(leave.tgl_selesai || "")) {
        approvedLeaveByPersonDay.set(`${normalizedName}|${day}`, leave.jenis_cuti);
      }
    }
  });
  const doctorSymbolDescriptions = new Map();
  dokterLegend.forEach(doctor => {
    const symbol = String(doctor.simbol_praktik || "").trim().toLocaleUpperCase("id-ID");
    const description = String(doctor.keterangan_simbol || "").trim();
    if (!symbol || !description) return;
    const descriptions = doctorSymbolDescriptions.get(symbol) || [];
    if (!descriptions.some(item => item.toLocaleLowerCase("id-ID") === description.toLocaleLowerCase("id-ID"))) {
      descriptions.push(description);
      doctorSymbolDescriptions.set(symbol, descriptions);
    }
  });
  const getScheduleSymbolDescription = symbol => {
    const key = String(symbol || "").trim().toLocaleUpperCase("id-ID");
    return keteranganSimbolCuti[key]
      || doctorSymbolDescriptions.get(key)?.join("; ")
      || "Keterangan untuk simbol ini belum tersedia.";
  };
  const handleScheduleSymbolClick = (event, symbol, cellId) => {
    if (selectedSymbolPopover?.cellId === cellId) {
      setSelectedSymbolPopover(null);
      return;
    }

    const rect = event.currentTarget.getBoundingClientRect();
    const bubbleWidth = Math.min(288, window.innerWidth - 24);
    const bubbleHeight = Math.min(224, window.innerHeight - 24);
    const placement = rect.bottom + bubbleHeight + 12 <= window.innerHeight ? "below" : "above";
    const left = Math.max(12, Math.min(
      rect.left + rect.width / 2 - bubbleWidth / 2,
      window.innerWidth - bubbleWidth - 12,
    ));
    const top = placement === "below"
      ? rect.bottom + 8
      : Math.max(12, rect.top - bubbleHeight - 8);
    const tailLeft = Math.max(10, Math.min(rect.left + rect.width / 2 - left - 6, bubbleWidth - 22));

    setSelectedSymbolPopover({
      cellId,
      symbol: String(symbol).trim(),
      description: getScheduleSymbolDescription(symbol),
      top,
      left,
      tailLeft,
      placement,
    });
  };

  return (
    <div className="min-h-screen bg-slate-50 p-2 text-slate-900 md:p-5">
      <div className="mx-auto max-w-screen-2xl">
        <header className="mb-5 rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-emerald-950 p-5 text-white shadow-lg sm:p-7">
          <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-emerald-300">Pusat Informasi Poliklinik</p>
          <div className="mt-2 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h1 className="text-xl font-black sm:text-2xl">Jadwal &amp; Informasi Poliklinik</h1>
              <p className="mt-1 text-sm font-semibold text-slate-300">{`JADWAL DINAS ${ruangan} · ${format(new Date(tahun, bulan - 1), "MMMM yyyy", { locale: id })}`}</p>
            </div>
            <a href="/view-jadwal" className="w-fit rounded-lg border border-white/20 px-3 py-2 text-xs font-bold text-white hover:bg-white/10">
              Kembali ke Pusat Informasi
            </a>
          </div>
        </header>

        <section className="mb-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-950">
          Jadwal ini hanya dapat dilihat. Untuk perubahan, silakan hubungi pengelola jadwal.
        </section>

        <div className="mb-4 flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-3 shadow-sm lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <input value={filterText} onChange={e => setFilterText(e.target.value)} placeholder="Filter nama atau jabatan" className="min-w-0 flex-1 rounded border border-slate-300 bg-white p-2 text-sm text-slate-900 placeholder:text-slate-500 lg:flex-none" />
            <button onClick={() => {
              setFilterText("");
              setPersonLegendData([]);
              const sp = new URLSearchParams(window.location.search);
              sp.delete("filter"); sp.delete("role"); sp.delete("name"); sp.delete("q");
              const newUrl = `${window.location.pathname}?${sp.toString()}`.replace(/\?$/, "");
              window.history.replaceState({}, document.title, newUrl || window.location.pathname);
            }} className="rounded bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-900">Reset</button>
            <select value={bulan} onChange={e => setBulan(Number(e.target.value))} className="rounded border border-slate-300 bg-white p-2 text-sm text-slate-900">
              {Array.from({ length: 12 }).map((_, i) => <option key={i} value={i + 1}>{format(new Date(2020, i, 1), "MMMM", { locale: id })}</option>)}
            </select>
            <input type="number" value={tahun} onChange={e => setTahun(Number(e.target.value))} className="w-24 rounded border border-slate-300 bg-white p-2 text-sm text-slate-900" />
            <button onClick={() => {
              if (filterText.trim()) {
                const t = filterText.toLowerCase();
                const matched = daftar.filter(s => (s.nama || "").toLowerCase().includes(t) || (s.jabatan || "").toLowerCase().includes(t));
                const people = matched.map(s => {
                  const entries = jadwalRows.filter(r => String(r.sdm_id) === String(s.id)).map(r => ({ tanggal: r.tanggal, simbol: r.simbol }));
                  return { id: s.id, nama: s.nama, jabatan: s.jabatan, entries };
                });
                setPersonLegendData(people);
                setShowPersonLegend(true);
              } else {
                setShowLegend(true);
              }
            }} className="rounded bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-900">Keterangan</button>
          </div>
          <a href="/view-jadwal" className="text-sm font-bold text-emerald-800 underline">Pusat Informasi Poliklinik</a>
        </div>

        {loading ? <div className="rounded-xl bg-white p-6 text-center font-semibold text-slate-600">Memuat jadwal...</div> : daftar.length === 0 ? (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center font-semibold text-slate-600">Tidak ada jadwal untuk periode ini.</div>
        ) : (
          <div className="space-y-5">
            {kelompokTampilan.map((group, groupIndex) => (
              <section key={group.id} className="overflow-hidden rounded-xl border border-slate-300 bg-white shadow-sm">
                <div className="border-b-2 border-slate-800 px-4 py-3">
                  <h2 className="text-sm font-black uppercase text-slate-900">{group.nama || `Kelompok ${groupIndex + 1}`}</h2>
                  {group.keterangan && <p className="mt-1 text-xs text-slate-600">{group.keterangan}</p>}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-max table-fixed border-collapse">
                    <thead>
                      <tr className="bg-slate-700 text-white">
                        <th className="w-10 border border-black p-1 text-[9px]" rowSpan="2">NO</th>
                        <th className="w-48 border border-black p-1 text-left text-[9px]" rowSpan="2">NAMA &amp; JABATAN</th>
                        <th className="border border-black p-1 text-[9px]" colSpan={jumlahHari}>TANGGAL</th>
                        <th className="w-24 border border-black p-1 text-[9px]" rowSpan="2">REKAP</th>
                      </tr>
                      <tr className="bg-slate-700 text-white">
                        {Array.from({ length: jumlahHari }).map((_, i) => {
                          const date = new Date(tahun, bulan - 1, i + 1);
                          const dateKey = format(date, "yyyy-MM-dd");
                          const isRedDate = getDay(date) === 0 || (tahun === 2026 && hariLibur2026.has(dateKey)) || (tahun === 2027 && hariLibur2027.has(dateKey));
                          return (
                            <th key={i} className={`w-8 border border-black p-1 text-[8px] ${isRedDate ? "bg-red-100 text-red-700" : ""}`}>
                              {i + 1}<br />{singkatanHari[getDay(date)]}
                            </th>
                          );
                        })}
                      </tr>
                    </thead>
                    <tbody>
                      {group.anggota.map((person, index) => {
                        const recap = {};
                        const cells = Array.from({ length: jumlahHari }, (_, i) => {
                          const leave = approvedLeaveByPersonDay.get(
                            `${String(person.nama || "").trim().replace(/\s+/g, " ").toLocaleUpperCase("id-ID")}|${i + 1}`,
                          );
                          const symbol = leave || jadwalMap.get(`${person.id}-${i + 1}`) || "";
                          if (symbol) recap[symbol] = (recap[symbol] || 0) + 1;
                          return symbol;
                        });
                        return (
                          <tr key={person.id} className="border-b border-slate-300">
                            <td className="border border-black p-1 text-center text-[9px] font-bold">{index + 1}</td>
                            <td className="border border-black p-1 text-[9px]">
                              <div className="font-bold">{person.nama}</div>
                              <div className="text-[8px] text-slate-600">{person.jabatan}</div>
                            </td>
                            {cells.map((symbol, i) => {
                              const cellId = `${person.id}-${i + 1}`;
                              const isSymbolPopoverOpen = selectedSymbolPopover?.cellId === cellId;
                              return (
                                <td key={i} className="border border-black p-0.5 text-center text-[9px] font-bold">
                                  {symbol ? (
                                    <button
                                      type="button"
                                      data-schedule-symbol-trigger
                                      aria-haspopup="dialog"
                                      aria-expanded={isSymbolPopoverOpen}
                                      aria-controls={isSymbolPopoverOpen ? "schedule-symbol-popover" : undefined}
                                      aria-label={`Simbol ${symbol}. Klik untuk melihat keterangan`}
                                      title={`Klik untuk melihat keterangan ${symbol}`}
                                      onClick={event => handleScheduleSymbolClick(event, symbol, cellId)}
                                      className="min-w-6 rounded px-1 py-0.5 font-bold text-slate-900 underline decoration-dotted decoration-slate-400 underline-offset-2 transition hover:bg-emerald-100 hover:text-emerald-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                                    >
                                      {symbol}
                                    </button>
                                  ) : null}
                                </td>
                              );
                            })}
                            <td className="border border-black p-1 text-[8px] font-semibold">
                              <div className="flex flex-wrap gap-1">
                                {Object.entries(recap).map(([symbol, count]) => {
                                  const cellId = `${person.id}-recap-${symbol}`;
                                  const isSymbolPopoverOpen = selectedSymbolPopover?.cellId === cellId;
                                  return (
                                    <button
                                      key={symbol}
                                      type="button"
                                      data-schedule-symbol-trigger
                                      aria-haspopup="dialog"
                                      aria-expanded={isSymbolPopoverOpen}
                                      aria-controls={isSymbolPopoverOpen ? "schedule-symbol-popover" : undefined}
                                      aria-label={`Simbol ${symbol}, ${count} hari. Klik untuk melihat keterangan`}
                                      title={`Klik untuk melihat keterangan ${symbol}`}
                                      onClick={event => handleScheduleSymbolClick(event, symbol, cellId)}
                                      className="rounded px-0.5 text-slate-900 underline decoration-dotted decoration-slate-400 underline-offset-2 transition hover:bg-emerald-100 hover:text-emerald-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                                    >
                                      {symbol}:{count}
                                    </button>
                                  );
                                })}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )}

        {pergantianAsistenRows.length > 0 && (
          <section className="mt-6 rounded-xl border border-amber-300 bg-amber-50 p-4">
            <h2 className="text-sm font-black uppercase tracking-wide text-amber-950">Informasi Pergantian Asisten</h2>
            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
              {pergantianAsistenRows.map(row => (
                <article key={`${row.dokter_id}-${row.tanggal}`} className="rounded-lg border border-amber-300 bg-white p-3">
                  <span className="inline-flex rounded-full bg-amber-100 px-2 py-1 text-[9px] font-black uppercase text-amber-950">⚠️ Ganti Asisten</span>
                  <h3 className="mt-2 text-sm font-black text-slate-900">{row.nama_dokter}</h3>
                  <p className="text-xs font-semibold text-slate-600">{row.klinik} · {format(new Date(`${row.tanggal}T00:00:00`), "dd MMMM yyyy", { locale: id })}</p>
                  <p className="mt-2 text-xs font-semibold text-amber-950">
                    Asisten Pengganti: {row.asisten_pengganti_nama} (Menggantikan {row.asisten_awal_nama} • Alasan: {row.alasan_pergantian})
                  </p>
                  {row.catatan_pergantian && <p className="mt-1 text-xs text-slate-600">Catatan: {row.catatan_pergantian}</p>}
                  <button type="button" onClick={() => shareReplacementOnWhatsApp(row)} className="mt-3 rounded-lg bg-emerald-600 px-3 py-2 text-[10px] font-black uppercase text-white hover:bg-emerald-700">
                    Kirim Info ke WA Rajal
                  </button>
                </article>
              ))}
            </div>
          </section>
        )}

        {selectedSymbolPopover && (
          <div
            ref={symbolPopoverRef}
            id="schedule-symbol-popover"
            role="dialog"
            aria-modal="false"
            aria-label={`Keterangan simbol ${selectedSymbolPopover.symbol}`}
            className="fixed z-[80] w-[min(18rem,calc(100vw-1.5rem))] text-left"
            style={{ top: selectedSymbolPopover.top, left: selectedSymbolPopover.left }}
          >
            <span
              aria-hidden="true"
              className={`absolute z-0 h-3 w-3 rotate-45 border-slate-300 bg-white ${
                selectedSymbolPopover.placement === "below"
                  ? "-top-1.5 border-l border-t"
                  : "-bottom-1.5 border-b border-r"
              }`}
              style={{ left: selectedSymbolPopover.tailLeft }}
            />
            <div className="relative z-10 max-h-[min(14rem,calc(100dvh-1.5rem))] overflow-y-auto rounded-2xl border border-slate-300 bg-white p-3 shadow-2xl">
              <div className="flex items-start gap-3">
                <span className="grid min-h-9 min-w-9 place-items-center rounded-xl bg-emerald-50 px-2 text-sm font-black text-emerald-900">
                  {selectedSymbolPopover.symbol}
                </span>
                <div className="min-w-0 flex-1">
                  <h3 className="text-xs font-black text-slate-900">Keterangan Simbol</h3>
                  <p className="mt-1 break-words text-xs leading-relaxed text-slate-600">{selectedSymbolPopover.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedSymbolPopover(null)}
                  aria-label="Tutup keterangan simbol"
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-600"
                >
                  <span aria-hidden="true" className="text-lg leading-none">×</span>
                </button>
              </div>
            </div>
          </div>
        )}

        {showLegend && (
          <div className="fixed inset-0 bg-black/40 z-50 flex items-center justify-center">
            <div className="bg-white rounded p-6 max-w-xl w-full">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-black">Keterangan Simbol</h4>
                <button onClick={() => setShowLegend(false)} className="px-3 py-1 bg-slate-100 rounded">Tutup</button>
              </div>
              <div className="space-y-3 max-h-72 overflow-auto text-sm">
                {dokterLegend.filter(d => d.keterangan_simbol && d.keterangan_simbol.trim() !== '').map((d,i) => (
                  <div key={i}>
                    <div className="font-bold">{d.simbol_praktik}</div>
                    <div className="text-slate-600">{d.keterangan_simbol}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {showPersonLegend && (
          <div className="fixed inset-0 bg-black/50 z-60 flex items-center justify-center p-4">
            <div className="bg-white rounded p-6 max-w-2xl w-full overflow-auto">
              <div className="flex justify-between items-center mb-4">
                <h4 className="font-black">Keterangan Jadwal - Filter: {filterText}</h4>
                <button onClick={() => setShowPersonLegend(false)} className="px-3 py-1 bg-slate-100 rounded">Tutup</button>
              </div>
              <div className="space-y-4 text-sm">
                {personLegendData.length === 0 && <div>Tidak ada data untuk nama ini.</div>}
                {personLegendData.map((p, idx) => (
                  <div key={p.id} className="border-b pb-3">
                    <div className="font-bold">{p.nama}</div>
                    <div className="text-xs text-slate-600 mb-2">{p.jabatan}</div>
                    <div className="grid grid-cols-2 gap-2">
                      {p.entries.length === 0 && <div className="col-span-2 text-slate-500">Tidak ada jadwal untuk periode ini.</div>}
                      {p.entries.map((e,i) => (
                        <div key={i} className="flex justify-between items-center border rounded p-2">
                          <div className="font-mono text-[12px]">Tanggal: {e.tanggal}</div>
                          <div className="text-sm font-bold">{e.simbol}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
