import React, { useState, useRef, useEffect } from 'react';
import { User, Sekolah, JadwalLatihan } from '../types';
import { TutWuriLogo, MarchingBandLogo } from './Logos';
import { NotificationBell } from './NotificationBell';
import {
  LogOut,
  QrCode,
  School,
  Calendar,
  Settings,
  RefreshCw,
  Cloud,
  CloudOff,
  ChevronDown,
  Check
} from 'lucide-react';
import { StorageService } from '../data/storage';
import { FirebaseSync, SyncStatus } from '../data/firebaseSync';

interface NavbarProps {
  currentUser: User | null;
  sekolahList: Sekolah[];
  jadwalList?: JadwalLatihan[];
  selectedSekolahId: string;
  onSelectSekolah: (id: string) => void;
  activeTahunAjaran?: string;
  tahunAjaranList?: string[];
  onSelectTahunAjaran?: (tahun: string) => void;
  onOpenManageTahunAjaran?: () => void;
  onOpenQrScanner: (jadwalId?: string) => void;
  onLogout: () => void;
  syncStatus?: SyncStatus;
  onManualSync?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentUser,
  sekolahList,
  jadwalList = [],
  selectedSekolahId,
  onSelectSekolah,
  activeTahunAjaran = '2024/2025',
  tahunAjaranList = ['2023/2024', '2024/2025', '2025/2026', '2026/2027'],
  onSelectTahunAjaran,
  onOpenManageTahunAjaran,
  onOpenQrScanner,
  onLogout,
  syncStatus = 'connected',
  onManualSync
}) => {
  const [isSyncing, setIsSyncing] = useState(false);
  const [isSchoolDropdownOpen, setIsSchoolDropdownOpen] = useState(false);
  const [isYearDropdownOpen, setIsYearDropdownOpen] = useState(false);
  const [isUserMenuOpen, setIsUserMenuOpen] = useState(false);

  const schoolRef = useRef<HTMLDivElement>(null);
  const yearRef = useRef<HTMLDivElement>(null);
  const userRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (schoolRef.current && !schoolRef.current.contains(target)) {
        setIsSchoolDropdownOpen(false);
      }
      if (yearRef.current && !yearRef.current.contains(target)) {
        setIsYearDropdownOpen(false);
      }
      if (userRef.current && !userRef.current.contains(target)) {
        setIsUserMenuOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSyncClick = async () => {
    setIsSyncing(true);
    if (onManualSync) {
      await onManualSync();
    } else {
      await FirebaseSync.pushAllLocalToFirebase();
    }
    setTimeout(() => setIsSyncing(false), 600);
  };

  const selectedSchool = sekolahList.find(s => s.id === selectedSekolahId) || sekolahList[0];

  const roleLabel =
    currentUser?.role === 'admin'
      ? 'Administrator'
      : currentUser?.role === 'asisten_pelatih'
      ? 'Asisten Pelatih'
      : currentUser?.role === 'pembina'
      ? 'Pembina'
      : 'Pelatih';

  return (
    <header className="sticky top-0 z-40 bg-slate-900 text-white border-b border-slate-800 no-print">
      <div className="max-w-7xl mx-auto px-3 sm:px-6">
        <div className="flex items-center justify-between h-14 sm:h-16 gap-2 sm:gap-4">
          {/* Left: Brand Lockup */}
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex items-center gap-1.5 shrink-0">
              <TutWuriLogo className="w-7 h-7" />
              <MarchingBandLogo className="w-7 h-7" />
            </div>
            <div className="min-w-0">
              <h1 className="text-sm sm:text-base font-bold tracking-tight text-white truncate">
                Absensi Marching Band
              </h1>
              <p className="text-[11px] text-slate-400 truncate hidden sm:block">
                Forum Ekstrakurikuler · TA {activeTahunAjaran}
              </p>
            </div>
          </div>

          {/* Right: Clean Workspace Controls */}
          {currentUser && (
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* 1. School Switcher (shown for Pelatih & Pembina when schools exist) */}
              {(currentUser.role === 'pelatih' || currentUser.role === 'pembina') && sekolahList.length > 0 && (
                <div className="relative" ref={schoolRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setIsSchoolDropdownOpen(!isSchoolDropdownOpen);
                      setIsYearDropdownOpen(false);
                      setIsUserMenuOpen(false);
                    }}
                    className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700/80 text-slate-100 rounded-xl border border-slate-700 transition text-xs font-medium max-w-[140px] sm:max-w-[210px] cursor-pointer"
                    title="Pilih Sekolah Aktif"
                  >
                    <School className="w-3.5 h-3.5 text-blue-400 shrink-0" />
                    <span className="truncate">
                      {selectedSchool ? selectedSchool.namaSekolah : 'Pilih Sekolah'}
                    </span>
                    <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform shrink-0 ${isSchoolDropdownOpen ? 'rotate-180' : ''}`} />
                  </button>

                  {isSchoolDropdownOpen && (
                    <div className="absolute right-0 mt-2 w-64 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 py-1.5 z-50 animate-in fade-in zoom-in-95">
                      <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-800">
                        {currentUser.role === 'pembina' ? 'Daftar Sekolah' : 'Sekolah Binaan'}
                      </div>
                      <div className="max-h-60 overflow-y-auto p-1 space-y-0.5">
                        {sekolahList.map((s) => {
                          const isSelected = s.id === selectedSekolahId;
                          return (
                            <button
                              key={s.id}
                              type="button"
                              onClick={() => {
                                onSelectSekolah(s.id);
                                setIsSchoolDropdownOpen(false);
                              }}
                              className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition cursor-pointer ${
                                isSelected
                                  ? 'bg-blue-600/20 text-blue-200 font-semibold'
                                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                              }`}
                            >
                              <span className="truncate pr-2">{s.namaSekolah}</span>
                              {isSelected && <Check className="w-3.5 h-3.5 text-blue-400 shrink-0" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* 2. Academic Year Selector (Desktop) */}
              <div className="relative hidden md:block" ref={yearRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsYearDropdownOpen(!isYearDropdownOpen);
                    setIsSchoolDropdownOpen(false);
                    setIsUserMenuOpen(false);
                  }}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-800 hover:bg-slate-700/80 text-slate-200 rounded-xl border border-slate-700 transition text-xs font-medium cursor-pointer tabular-nums"
                  title="Pilih Tahun Ajaran"
                >
                  <Calendar className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span>{activeTahunAjaran}</span>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform shrink-0 ${isYearDropdownOpen ? 'rotate-180' : ''}`} />
                </button>

                {isYearDropdownOpen && (
                  <div className="absolute right-0 mt-2 w-56 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 py-1.5 z-50 animate-in fade-in zoom-in-95">
                    <div className="px-3 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-800 flex items-center justify-between">
                      <span>Tahun Ajaran</span>
                      {onOpenManageTahunAjaran && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsYearDropdownOpen(false);
                            onOpenManageTahunAjaran();
                          }}
                          className="text-amber-400 hover:text-amber-300 transition cursor-pointer"
                          title="Kelola Tahun Ajaran"
                        >
                          <Settings className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <div className="p-1 space-y-0.5">
                      {tahunAjaranList.map((t) => {
                        const isSelected = t === activeTahunAjaran;
                        return (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              if (onSelectTahunAjaran) onSelectTahunAjaran(t);
                              if (currentUser.role !== 'pembina') {
                                StorageService.setActiveTahunAjaran(t);
                              }
                              setIsYearDropdownOpen(false);
                            }}
                            className={`w-full text-left px-2.5 py-2 rounded-lg text-xs flex items-center justify-between transition cursor-pointer tabular-nums ${
                              isSelected
                                ? 'bg-amber-500/20 text-amber-200 font-semibold'
                                : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                            }`}
                          >
                            <span>{t}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-amber-400 shrink-0" />}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* 3. Scan QR Primary CTA (Pelatih only) */}
              {currentUser.role === 'pelatih' && (
                <button
                  type="button"
                  onClick={() => onOpenQrScanner()}
                  className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold px-3 py-1.5 rounded-xl transition text-xs cursor-pointer"
                  title="Scan QR Presensi Anggota"
                >
                  <QrCode className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Scan QR</span>
                </button>
              )}

              {/* 4. Notification Bell */}
              <NotificationBell
                currentUser={currentUser}
                jadwalList={jadwalList}
                sekolahList={sekolahList}
                onOpenQrScanner={onOpenQrScanner}
                onSelectSekolah={onSelectSekolah}
              />

              {/* 5. User Account Popover */}
              <div className="relative" ref={userRef}>
                <button
                  type="button"
                  onClick={() => {
                    setIsUserMenuOpen(!isUserMenuOpen);
                    setIsSchoolDropdownOpen(false);
                    setIsYearDropdownOpen(false);
                  }}
                  className="flex items-center gap-2 p-1 sm:px-2.5 sm:py-1.5 bg-slate-800 hover:bg-slate-700/80 text-slate-100 rounded-xl border border-slate-700 transition cursor-pointer"
                  title="Menu Akun"
                >
                  <div className="w-6 h-6 rounded-lg bg-blue-600 flex items-center justify-center text-white font-bold text-xs">
                    {currentUser.name.charAt(0).toUpperCase()}
                  </div>

                  <div className="hidden sm:flex flex-col items-start text-left">
                    <span className="text-xs font-semibold text-white leading-tight truncate max-w-[110px]">
                      {currentUser.name.split(' ')[0]}
                    </span>
                    <span className="text-[10px] text-slate-400 leading-tight">
                      {roleLabel}
                    </span>
                  </div>

                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform ${isUserMenuOpen ? 'rotate-180' : ''}`} />
                </button>

                {isUserMenuOpen && (
                  <div className="absolute right-0 mt-2 w-72 bg-slate-900 rounded-xl shadow-2xl border border-slate-700 py-2 z-50 animate-in fade-in zoom-in-95">
                    <div className="px-4 py-2.5 border-b border-slate-800">
                      <p className="text-xs font-bold text-white truncate">{currentUser.name}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">
                        {roleLabel}{currentUser.nip ? ` · NIP ${currentUser.nip}` : ''}
                      </p>
                    </div>

                    {/* Mobile Academic Year Selector */}
                    <div className="md:hidden px-3 py-2 border-b border-slate-800">
                      <div className="text-[11px] font-semibold text-slate-400 mb-1.5 flex items-center justify-between">
                        <span>Tahun Ajaran</span>
                        {onOpenManageTahunAjaran && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsUserMenuOpen(false);
                              onOpenManageTahunAjaran();
                            }}
                            className="text-amber-400 text-[11px] font-semibold cursor-pointer"
                          >
                            Kelola
                          </button>
                        )}
                      </div>
                      <div className="grid grid-cols-2 gap-1">
                        {tahunAjaranList.map(t => (
                          <button
                            key={t}
                            type="button"
                            onClick={() => {
                              if (onSelectTahunAjaran) onSelectTahunAjaran(t);
                              if (currentUser.role !== 'pembina') {
                                StorageService.setActiveTahunAjaran(t);
                              }
                              setIsUserMenuOpen(false);
                            }}
                            className={`px-2 py-1.5 rounded-lg text-xs font-medium text-center tabular-nums cursor-pointer ${
                              t === activeTahunAjaran
                                ? 'bg-amber-500 text-slate-950 font-semibold'
                                : 'bg-slate-800 text-slate-300 hover:bg-slate-700'
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="p-1.5 space-y-0.5">
                      {currentUser.role !== 'pembina' ? (
                        <button
                          type="button"
                          onClick={handleSyncClick}
                          disabled={isSyncing}
                          className="w-full text-left px-3 py-2 rounded-lg text-xs flex items-center justify-between hover:bg-slate-800 text-slate-200 transition cursor-pointer"
                        >
                          <div className="flex items-center gap-2.5">
                            {syncStatus === 'connected' ? (
                              <Cloud className="w-4 h-4 text-emerald-400" />
                            ) : (
                              <CloudOff className="w-4 h-4 text-amber-400" />
                            )}
                            <div>
                              <span className="font-medium block">Sinkronisasi Cloud</span>
                              <span className="text-[11px] text-slate-400">
                                {syncStatus === 'connected' ? 'Firebase terhubung' : 'Menghubungkan...'}
                              </span>
                            </div>
                          </div>
                          <RefreshCw className={`w-3.5 h-3.5 text-slate-400 ${isSyncing ? 'animate-spin text-blue-400' : ''}`} />
                        </button>
                      ) : (
                        <div className="px-3 py-2 rounded-lg text-xs flex items-center gap-2.5 text-slate-300">
                          {syncStatus === 'connected' ? (
                            <Cloud className="w-4 h-4 text-emerald-400" />
                          ) : (
                            <CloudOff className="w-4 h-4 text-amber-400" />
                          )}
                          <div>
                            <span className="font-medium block">Mode Pembina (Lihat &amp; TTD Nilai)</span>
                            <span className="text-[11px] text-slate-400">
                              {syncStatus === 'connected' ? 'Terhubung ke database' : 'Mode cache lokal'}
                            </span>
                          </div>
                        </div>
                      )}

                      {onOpenManageTahunAjaran && (
                        <button
                          type="button"
                          onClick={() => {
                            setIsUserMenuOpen(false);
                            onOpenManageTahunAjaran();
                          }}
                          className="w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2.5 hover:bg-slate-800 text-slate-200 transition cursor-pointer"
                        >
                          <Settings className="w-4 h-4 text-amber-400" />
                          <span className="font-medium">Kelola Tahun Ajaran</span>
                        </button>
                      )}
                    </div>

                    <div className="pt-1 mt-1 border-t border-slate-800 px-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setIsUserMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full text-left px-3 py-2 rounded-lg text-xs flex items-center gap-2.5 text-rose-300 hover:bg-rose-950/50 hover:text-rose-200 transition font-medium cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 text-rose-400" />
                        <span>Keluar Akun</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
