import React, { useState, useMemo } from 'react';
import {
  User,
  Sekolah,
  Divisi,
  Anggota,
  JadwalLatihan,
  AbsenPelatihItem,
  AbsenAsistenPelatihItem,
  AbsenSiswaEntry,
  EventLog,
  getSchoolCoachIds,
  isSchoolPembina
} from '../types';
import { AuditPresensi } from './AuditPresensi';
import { JadwalManager } from './JadwalManager';
import { AnggotaManager } from './AnggotaManager';
import { AbsenPelatih } from './AbsenPelatih';
import { RekapPdf } from './RekapPdf';
import { PenilaianAnggota } from './PenilaianAnggota';
import { StatistikKehadiran } from './StatistikKehadiran';
import { DokumentasiGaleri } from './DokumentasiGaleri';
import { EventManager } from './EventManager';
import { NavDropdown, NavDropdownGroup } from './NavDropdown';
import { StorageService } from '../data/storage';
import { formatIndonesianDate, getLocalDateString } from '../utils/dateUtils';
import {
  LayoutDashboard,
  ClipboardCheck,
  Calendar,
  Users,
  PenTool,
  FileText,
  Award,
  BarChart3,
  Image as ImageIcon,
  Sparkles,
  ShieldCheck,
  Clock,
  ArrowRight,
  School
} from 'lucide-react';

interface PembinaDashboardProps {
  currentUser: User;
  sekolahList: Sekolah[];
  selectedSekolahId: string;
  onSelectSekolah: (id: string) => void;
  onDataChanged: () => void;
  usersList?: User[];
  divisiList: Divisi[];
  jadwalList: JadwalLatihan[];
  anggotaList: Anggota[];
  absenPelatihList: AbsenPelatihItem[];
  absenAsistenList?: AbsenAsistenPelatihItem[];
  absenSiswaList: AbsenSiswaEntry[];
  eventsList: EventLog[];
  activeTahunAjaran?: string;
}

type PembinaTab =
  | 'beranda'
  | 'rekap_kehadiran'
  | 'jadwal'
  | 'anggota'
  | 'jurnal_pelatih'
  | 'laporan_kegiatan'
  | 'nilai_anggota'
  | 'statistik'
  | 'galeri'
  | 'event';

export const PembinaDashboard: React.FC<PembinaDashboardProps> = ({
  currentUser,
  sekolahList,
  selectedSekolahId,
  onSelectSekolah,
  onDataChanged,
  usersList,
  divisiList,
  jadwalList,
  anggotaList,
  absenPelatihList,
  absenAsistenList = [],
  absenSiswaList,
  eventsList,
  activeTahunAjaran = '2024/2025'
}) => {
  const [activeTab, setActiveTab] = useState<PembinaTab>('beranda');

  // Defense-in-depth: strictly limit to schools assigned to this Pembina by Admin
  const assignedSekolahList = useMemo(
    () => sekolahList.filter((s) => isSchoolPembina(s, currentUser.id)),
    [sekolahList, currentUser.id]
  );

  const assignedSchoolIds = useMemo(
    () => assignedSekolahList.map((s) => s.id),
    [assignedSekolahList]
  );

  const activeSchoolId = assignedSchoolIds.includes(selectedSekolahId)
    ? selectedSekolahId
    : assignedSekolahList[0]?.id || '';
  const activeSchool =
    assignedSekolahList.find((s) => s.id === activeSchoolId) || assignedSekolahList[0];

  const allUsers = useMemo(
    () => (usersList && usersList.length > 0 ? usersList : StorageService.getUsers()),
    [usersList]
  );

  const assignedCoachIds = useMemo(() => {
    const ids = new Set<string>();
    assignedSekolahList.forEach((s) => {
      getSchoolCoachIds(s).forEach((cid) => ids.add(cid));
    });
    return ids;
  }, [assignedSekolahList]);

  // Scope all records strictly to schools assigned to this Pembina
  const assignedDivisiList = useMemo(
    () =>
      divisiList.filter(
        (d) =>
          (d.sekolahId && assignedSchoolIds.includes(d.sekolahId)) ||
          (!d.sekolahId && assignedCoachIds.has(d.pelatihId))
      ),
    [divisiList, assignedSchoolIds, assignedCoachIds]
  );
  const assignedAnggotaList = useMemo(
    () => anggotaList.filter((a) => assignedSchoolIds.includes(a.sekolahId)),
    [anggotaList, assignedSchoolIds]
  );
  const assignedJadwalList = useMemo(
    () => jadwalList.filter((j) => assignedSchoolIds.includes(j.sekolahId)),
    [jadwalList, assignedSchoolIds]
  );
  const assignedAbsenPelatihList = useMemo(
    () => absenPelatihList.filter((a) => assignedSchoolIds.includes(a.sekolahId)),
    [absenPelatihList, assignedSchoolIds]
  );
  const assignedAbsenAsistenList = useMemo(
    () => absenAsistenList.filter((a) => assignedSchoolIds.includes(a.sekolahId)),
    [absenAsistenList, assignedSchoolIds]
  );
  const assignedAbsenSiswaList = useMemo(
    () => absenSiswaList.filter((a) => assignedSchoolIds.includes(a.sekolahId)),
    [absenSiswaList, assignedSchoolIds]
  );
  const assignedEventsList = useMemo(
    () => eventsList.filter((e) => assignedSchoolIds.includes(e.sekolahId)),
    [eventsList, assignedSchoolIds]
  );

  const schoolAnggota = useMemo(
    () => assignedAnggotaList.filter((a) => a.sekolahId === activeSchoolId),
    [assignedAnggotaList, activeSchoolId]
  );
  const schoolJadwal = useMemo(
    () => assignedJadwalList.filter((j) => j.sekolahId === activeSchoolId),
    [assignedJadwalList, activeSchoolId]
  );
  const schoolAbsenPelatih = useMemo(
    () => assignedAbsenPelatihList.filter((a) => a.sekolahId === activeSchoolId),
    [assignedAbsenPelatihList, activeSchoolId]
  );
  const schoolEvents = useMemo(
    () => assignedEventsList.filter((e) => e.sekolahId === activeSchoolId),
    [assignedEventsList, activeSchoolId]
  );

  const activeCoachIds = activeSchool ? getSchoolCoachIds(activeSchool) : [];
  const activeSchoolCoaches = allUsers.filter((u) => activeCoachIds.includes(u.id));
  const todayStr = getLocalDateString();

  const sortedSchoolJadwal = useMemo(
    () =>
      [...schoolJadwal].sort((a, b) => {
        const aPast = a.tanggal ? a.tanggal < todayStr : false;
        const bPast = b.tanggal ? b.tanggal < todayStr : false;
        if (aPast !== bPast) return aPast ? 1 : -1;
        return (a.tanggal || '').localeCompare(b.tanggal || '') || a.jamMulai.localeCompare(b.jamMulai);
      }),
    [schoolJadwal, todayStr]
  );

  if (assignedSekolahList.length === 0) {
    return (
      <div className="bg-white rounded-2xl p-8 border border-slate-200 text-center max-w-lg mx-auto my-12">
        <div className="w-12 h-12 bg-amber-50 text-amber-700 rounded-xl flex items-center justify-center mx-auto mb-3 border border-amber-200">
          <School className="w-6 h-6" />
        </div>
        <h3 className="text-base font-bold text-slate-900">Belum Ada Sekolah Ditugaskan</h3>
        <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
          Akun Pembina <strong>{currentUser.name}</strong> belum ditugaskan ke sekolah mana pun oleh Administrator. Hubungi Admin untuk mengatur penugasan sekolah.
        </p>
      </div>
    );
  }

  const navGroups: NavDropdownGroup<PembinaTab>[] = [
    {
      title: 'Pemantauan & Kehadiran',
      items: [
        { id: 'beranda', label: 'Beranda', icon: <LayoutDashboard className="w-4 h-4" /> },
        { id: 'rekap_kehadiran', label: 'Rekap Kehadiran', icon: <ClipboardCheck className="w-4 h-4" /> },
        { id: 'jadwal', label: 'Jadwal Latihan', badge: schoolJadwal.length, icon: <Calendar className="w-4 h-4" /> },
        { id: 'anggota', label: 'Data Anggota', badge: schoolAnggota.length, icon: <Users className="w-4 h-4" /> },
        { id: 'jurnal_pelatih', label: 'Jurnal Pelatih', badge: schoolAbsenPelatih.length, icon: <PenTool className="w-4 h-4" /> }
      ]
    },
    {
      title: 'Laporan, Nilai & Arsip',
      items: [
        { id: 'laporan_kegiatan', label: 'Cetak Laporan Kegiatan', icon: <FileText className="w-4 h-4" /> },
        { id: 'nilai_anggota', label: 'Nilai & TTD Pembina', icon: <Award className="w-4 h-4" /> },
        { id: 'statistik', label: 'Statistik Kehadiran', icon: <BarChart3 className="w-4 h-4" /> },
        { id: 'galeri', label: 'Galeri Dokumentasi', icon: <ImageIcon className="w-4 h-4" /> },
        { id: 'event', label: 'Event Sekolah', badge: schoolEvents.length, icon: <Sparkles className="w-4 h-4" /> }
      ]
    }
  ];

  return (
    <div className="space-y-4">
      {/* Pembina Read-Only Policy Banner */}
      <div className="bg-amber-50/90 border border-amber-200 rounded-2xl px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-2 no-print">
        <div className="flex items-start sm:items-center gap-2.5">
          <div className="p-2 bg-amber-100 text-amber-800 rounded-xl shrink-0">
            <ShieldCheck className="w-4 h-4" />
          </div>
          <div>
            <p className="text-xs font-bold text-amber-950">
              Mode Pembina — Hanya Lihat Data &amp; Tanda Tangan Dokumen Nilai
            </p>
            <p className="text-[11px] text-amber-800">
              Menampilkan data dan rekap kehadiran sekolah yang ditugaskan oleh Administrator ({assignedSekolahList.length} sekolah). Pembina tidak dapat mengedit data, hanya dapat menandatangani dokumen nilai anggota.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('nilai_anggota')}
          className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold transition cursor-pointer shrink-0 self-start sm:self-center"
        >
          <PenTool className="w-3.5 h-3.5" />
          <span>TTD Nilai Anggota</span>
        </button>
      </div>

      {/* Fast Dropdown Navigation & School Selector Toolbar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:px-4 sm:py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-3 no-print">
        <div className="flex flex-wrap items-center gap-2.5">
          <NavDropdown
            groups={navGroups}
            activeId={activeTab}
            onSelect={setActiveTab}
            menuLabel="Menu Pembina"
          />

          {activeTab !== 'beranda' && (
            <button
              type="button"
              onClick={() => setActiveTab('beranda')}
              className="flex items-center gap-1.5 px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs font-semibold transition cursor-pointer whitespace-nowrap"
            >
              <LayoutDashboard className="w-3.5 h-3.5" />
              <span>Beranda</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center justify-between lg:justify-end gap-2.5">
          {assignedSekolahList.length > 1 ? (
            <select
              value={activeSchoolId}
              onChange={(e) => onSelectSekolah(e.target.value)}
              aria-label="Pilih Sekolah Aktif"
              className="bg-slate-50 border border-slate-300 rounded-xl px-3 py-2 text-xs font-semibold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none cursor-pointer max-w-[240px]"
            >
              {assignedSekolahList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.namaSekolah}
                </option>
              ))}
            </select>
          ) : (
            <span className="text-xs font-semibold text-slate-600 truncate max-w-[240px] px-1">
              {activeSchool?.namaSekolah}
            </span>
          )}

          <button
            type="button"
            onClick={() => setActiveTab('laporan_kegiatan')}
            className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer whitespace-nowrap shrink-0"
          >
            <FileText className="w-4 h-4" />
            <span>Cetak Laporan</span>
          </button>
        </div>
      </div>

      {/* Main Content Workspace */}
      <section className="min-w-0 space-y-4">
        {activeTab === 'beranda' && (
          <div className="space-y-4">
            {/* School Overview Header */}
            <div className="bg-white rounded-2xl border border-slate-200 p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="min-w-0">
                <h2 className="text-base sm:text-lg font-bold text-slate-900 truncate">
                  {activeSchool?.namaSekolah}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Pembina: {currentUser.name} · Tahun Ajaran {activeTahunAjaran}
                  {activeSchoolCoaches.length > 0 && (
                    <span> · Pelatih: {activeSchoolCoaches.map((c) => c.name).join(', ')}</span>
                  )}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setActiveTab('nilai_anggota')}
                  className="flex items-center gap-1.5 bg-amber-600 hover:bg-amber-700 text-white font-semibold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer"
                >
                  <Award className="w-4 h-4" />
                  <span>Nilai &amp; TTD Dokumen</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('laporan_kegiatan')}
                  className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer"
                >
                  <FileText className="w-4 h-4" />
                  <span>Laporan Kegiatan</span>
                </button>
              </div>
            </div>

            {/* Clean Metrics Row */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('anggota')}
                className="text-left p-4 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition cursor-pointer"
              >
                <span className="text-xs text-slate-500 font-medium block">Anggota Aktif</span>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{schoolAnggota.length}</p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('jadwal')}
                className="text-left p-4 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition cursor-pointer"
              >
                <span className="text-xs text-slate-500 font-medium block">Jadwal Latihan</span>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{schoolJadwal.length}</p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('jurnal_pelatih')}
                className="text-left p-4 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition cursor-pointer"
              >
                <span className="text-xs text-slate-500 font-medium block">Jurnal Pelatih</span>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{schoolAbsenPelatih.length}</p>
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('event')}
                className="text-left p-4 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition cursor-pointer"
              >
                <span className="text-xs text-slate-500 font-medium block">Event Sekolah</span>
                <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">{schoolEvents.length}</p>
              </button>
            </div>

            {/* Quick Navigation Cards for Pembina */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <h3 className="font-bold text-slate-900 text-sm mb-3">Akses Cepat Pembina</h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                <button
                  type="button"
                  onClick={() => setActiveTab('rekap_kehadiran')}
                  className="p-3 bg-slate-50 hover:bg-blue-50/60 border border-slate-200 hover:border-blue-200 rounded-xl text-left transition cursor-pointer"
                >
                  <span className="text-[11px] font-semibold text-blue-700 block">Presensi Siswa</span>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">Rekap Kehadiran Anggota</p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('laporan_kegiatan')}
                  className="p-3 bg-slate-50 hover:bg-emerald-50/60 border border-slate-200 hover:border-emerald-200 rounded-xl text-left transition cursor-pointer"
                >
                  <span className="text-[11px] font-semibold text-emerald-700 block">Dokumen Bulanan</span>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">Lihat &amp; Cetak Laporan</p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('nilai_anggota')}
                  className="p-3 bg-amber-50/60 hover:bg-amber-100/70 border border-amber-200 rounded-xl text-left transition cursor-pointer"
                >
                  <span className="text-[11px] font-semibold text-amber-800 block">Pengesahan Nilai</span>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">Lihat &amp; TTD Nilai Anggota</p>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('statistik')}
                  className="p-3 bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-left transition cursor-pointer"
                >
                  <span className="text-[11px] font-semibold text-slate-600 block">Evaluasi &amp; Media</span>
                  <p className="text-xs font-bold text-slate-900 mt-0.5">Statistik &amp; Galeri Kegiatan</p>
                </button>
              </div>
            </div>

            {/* Upcoming / Recent Schedule Preview */}
            <div className="bg-white rounded-2xl p-4 border border-slate-200">
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold text-slate-900 text-sm flex items-center gap-2">
                  <Clock className="w-4 h-4 text-amber-600" />
                  <span>Jadwal Latihan Sekolah</span>
                </h3>
                <button
                  type="button"
                  onClick={() => setActiveTab('jadwal')}
                  className="text-xs text-blue-600 font-semibold hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <span>Lihat Jadwal</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {sortedSchoolJadwal.length === 0 ? (
                <p className="text-xs text-slate-500 py-2">
                  Belum ada jadwal latihan tercatat untuk sekolah ini.
                </p>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                  {sortedSchoolJadwal.slice(0, 6).map((j) => {
                    const linkedCount = new Set(
                      assignedAbsenSiswaList
                        .filter(
                          (a) =>
                            a.sekolahId === j.sekolahId &&
                            a.status === 'Hadir' &&
                            (a.jadwalId === j.id || (j.tanggal && a.tanggal === j.tanggal))
                        )
                        .map((a) => a.anggotaId)
                    ).size;

                    return (
                      <div key={j.id} className="p-3 bg-slate-50 border border-slate-200 rounded-xl">
                        <span className="text-xs font-bold text-slate-900 block truncate">
                          {j.tanggal ? formatIndonesianDate(j.tanggal) : `Hari ${j.hari}`}
                        </span>
                        <span className="text-xs text-slate-600 tabular-nums block mt-0.5">
                          {j.jamMulai} - {j.jamSelesai} · {linkedCount} hadir
                        </span>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {activeTab === 'rekap_kehadiran' && (
          <AuditPresensi
            sekolahList={assignedSekolahList}
            anggotaList={assignedAnggotaList}
            absenSiswaList={assignedAbsenSiswaList}
            usersList={allUsers}
          />
        )}

        {activeTab === 'jadwal' && (
          <JadwalManager
            currentPelatihId={currentUser.id}
            selectedSekolahId={activeSchoolId}
            sekolahList={assignedSekolahList}
            jadwalList={assignedJadwalList}
            absenSiswaList={assignedAbsenSiswaList}
            absenPelatihList={assignedAbsenPelatihList}
            onDataChanged={onDataChanged}
            readOnly={true}
          />
        )}

        {activeTab === 'anggota' && (
          <AnggotaManager
            currentPelatihId={currentUser.id}
            selectedSekolahId={activeSchoolId}
            sekolahList={assignedSekolahList}
            divisiList={assignedDivisiList}
            anggotaList={assignedAnggotaList}
            onDataChanged={onDataChanged}
            readOnly={true}
          />
        )}

        {activeTab === 'jurnal_pelatih' && (
          <AbsenPelatih
            currentPelatihId={currentUser.id}
            currentPelatihName={currentUser.name}
            selectedSekolahId={activeSchoolId}
            sekolahList={assignedSekolahList}
            usersList={allUsers}
            jadwalList={assignedJadwalList}
            absenPelatihList={assignedAbsenPelatihList}
            onDataChanged={onDataChanged}
            readOnly={true}
          />
        )}

        {activeTab === 'laporan_kegiatan' && (
          <RekapPdf
            sekolahList={assignedSekolahList}
            selectedSekolahId={activeSchoolId}
            absenPelatihList={assignedAbsenPelatihList}
            absenAsistenList={assignedAbsenAsistenList}
            usersList={allUsers}
            anggotaList={assignedAnggotaList}
            absenSiswaList={assignedAbsenSiswaList}
            eventsList={assignedEventsList}
            activeTahunAjaran={activeTahunAjaran}
            readOnly={true}
          />
        )}

        {activeTab === 'nilai_anggota' && (
          <PenilaianAnggota
            sekolahList={assignedSekolahList}
            selectedSekolahId={activeSchoolId}
            anggotaList={assignedAnggotaList}
            absenSiswaList={assignedAbsenSiswaList}
            absenPelatihList={assignedAbsenPelatihList}
            usersList={allUsers}
            isPembina={true}
            currentUser={currentUser}
            onDataChanged={onDataChanged}
          />
        )}

        {activeTab === 'statistik' && (
          <StatistikKehadiran
            sekolahList={assignedSekolahList}
            divisiList={assignedDivisiList}
            anggotaList={assignedAnggotaList}
            absenSiswaList={assignedAbsenSiswaList}
            absenPelatihList={assignedAbsenPelatihList}
            selectedSekolahId={activeSchoolId}
            onSelectSekolah={onSelectSekolah}
          />
        )}

        {activeTab === 'galeri' && (
          <DokumentasiGaleri
            absenPelatihList={assignedAbsenPelatihList}
            eventsList={assignedEventsList}
            sekolahList={assignedSekolahList}
            usersList={allUsers}
            selectedSekolahId={activeSchoolId}
            onSelectSekolah={onSelectSekolah}
            canDelete={false}
          />
        )}

        {activeTab === 'event' && (
          <EventManager
            sekolahList={assignedSekolahList}
            selectedSekolahId={activeSchoolId}
            onSelectSekolah={onSelectSekolah}
            eventsList={assignedEventsList}
            currentUser={currentUser}
            onDataChanged={onDataChanged}
            activeTahunAjaran={activeTahunAjaran}
            readOnly={true}
          />
        )}
      </section>
    </div>
  );
};
