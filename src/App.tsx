import React, { useState, useEffect, useCallback } from 'react';
import { User, Sekolah, Divisi, Anggota, JadwalLatihan, AbsenPelatihItem, AbsenAsistenPelatihItem, AbsenSiswaEntry, EventLog, isSchoolCoach, isSchoolPembina } from './types';
import { StorageService } from './data/storage';
import { FirebaseSync, SyncStatus, onSyncStatusChange } from './data/firebaseSync';
import { Navbar } from './components/Navbar';
import { LoginView } from './components/LoginModal';
import { AdminDashboard } from './components/AdminDashboard';
import { PelatihDashboard } from './components/PelatihDashboard';
import { AsistenPelatihDashboard } from './components/AsistenPelatihDashboard';
import { PembinaDashboard } from './components/PembinaDashboard';
import { QrScannerModal } from './components/QrScannerModal';
import { TahunAjaranModal } from './components/TahunAjaranModal';
import { OfflineBanner } from './components/OfflineBanner';
import { AppDialogHost } from './components/AppDialogHost';
import { getCurrentMonthName, getLocalDateString } from './utils/dateUtils';

export default function App() {
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [selectedSekolahId, setSelectedSekolahId] = useState<string>('');

  const [usersList, setUsersList] = useState<User[]>([]);
  const [sekolahList, setSekolahList] = useState<Sekolah[]>([]);
  const [divisiList, setDivisiList] = useState<Divisi[]>([]);
  const [jadwalList, setJadwalList] = useState<JadwalLatihan[]>([]);
  const [anggotaList, setAnggotaList] = useState<Anggota[]>([]);
  const [absenPelatihList, setAbsenPelatihList] = useState<AbsenPelatihItem[]>([]);
  const [absenAsistenList, setAbsenAsistenList] = useState<AbsenAsistenPelatihItem[]>([]);
  const [absenSiswaList, setAbsenSiswaList] = useState<AbsenSiswaEntry[]>([]);
  const [eventsList, setEventsList] = useState<EventLog[]>([]);

  const [activeTahunAjaran, setActiveTahunAjaran] = useState<string>('2024/2025');
  const [tahunAjaranList, setTahunAjaranList] = useState<string[]>([]);
  const [isTahunAjaranModalOpen, setIsTahunAjaranModalOpen] = useState(false);

  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [activeScanJadwalId, setActiveScanJadwalId] = useState<string | undefined>(undefined);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('offline');

  const loadAllData = useCallback(() => {
    const user = StorageService.getCurrentUser();
    setCurrentUser(user);

    const users = StorageService.getUsers();
    setUsersList(users);

    const sekolah = StorageService.getSekolah();
    setSekolahList(sekolah);

    const visibleSekolah =
      user && user.role === 'pelatih'
        ? sekolah.filter(s => isSchoolCoach(s, user.id))
        : user && user.role === 'pembina'
        ? sekolah.filter(s => isSchoolPembina(s, user.id))
        : sekolah;

    const selectedSch = StorageService.getSelectedSekolahId();
    if (user && (user.role === 'pelatih' || user.role === 'pembina')) {
      const isValid = visibleSekolah.some(s => s.id === selectedSch);
      if (!isValid && visibleSekolah.length > 0) {
        setSelectedSekolahId(visibleSekolah[0].id);
        StorageService.setSelectedSekolahId(visibleSekolah[0].id);
      } else if (visibleSekolah.length === 0) {
        setSelectedSekolahId('');
      } else {
        setSelectedSekolahId(selectedSch);
      }
    } else {
      setSelectedSekolahId(selectedSch || (sekolah.length > 0 ? sekolah[0].id : ''));
    }

    setDivisiList(StorageService.getDivisi());
    setJadwalList(StorageService.getJadwal());
    setAnggotaList(StorageService.getAnggota());
    setAbsenPelatihList(StorageService.getAbsenPelatih());
    setAbsenAsistenList(StorageService.getAbsenAsisten());
    setAbsenSiswaList(StorageService.getAbsenSiswa());
    setEventsList(StorageService.getEvents());

    setActiveTahunAjaran(StorageService.getActiveTahunAjaran());
    setTahunAjaranList(StorageService.getTahunAjaranList());
  }, []);

  // Initialize and load state + Firebase real-time sync
  useEffect(() => {
    loadAllData();
    const unsubStatus = onSyncStatusChange(setSyncStatus);
    void FirebaseSync.init(loadAllData);
    return () => {
      unsubStatus();
      FirebaseSync.stop();
    };
  }, [loadAllData]);

  const handleSelectSekolah = (id: string) => {
    setSelectedSekolahId(id);
    StorageService.setSelectedSekolahId(id);
  };

  const handleSelectTahunAjaran = (tahun: string) => {
    if (currentUser?.role === 'pembina') {
      setActiveTahunAjaran(tahun);
      return;
    }
    StorageService.setActiveTahunAjaran(tahun);
    loadAllData();
  };

  const handleLogout = () => {
    StorageService.setCurrentUser(null);
    setCurrentUser(null);
  };

  const handleOpenQrScanner = (jadwalId?: string) => {
    setActiveScanJadwalId(jadwalId);
    setIsQrScannerOpen(true);
  };

  const handleQrScanSuccess = (
    student: Anggota,
    columnNumber: number,
    monthName?: string,
    jadwalId?: string,
    customTanggal?: string
  ) => {
    const activeBulan = monthName || getCurrentMonthName();
    const newEntry: AbsenSiswaEntry = {
      id: `abs-${student.id}-${activeBulan}-${columnNumber}-${Date.now()}`,
      sekolahId: student.sekolahId,
      anggotaId: student.id,
      ...(jadwalId ? { jadwalId } : {}),
      bulan: activeBulan,
      tahunAjaran: StorageService.getActiveTahunAjaran(),
      kolomIndex: columnNumber,
      tanggal: customTanggal || getLocalDateString(),
      status: 'Hadir',
      signatureUrl: student.signatureUrl
    };

    StorageService.saveAbsenSiswa(newEntry);
    loadAllData();
  };

  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950 flex flex-col">
        <AppDialogHost />
        <OfflineBanner />
        <LoginView onLoginSuccess={(u) => { setCurrentUser(u); loadAllData(); }} />
      </div>
    );
  }

  // Filter school list based on user role: pelatih & pembina only see schools assigned by Admin
  const displayedSekolahList =
    currentUser.role === 'pelatih'
      ? sekolahList.filter(s => isSchoolCoach(s, currentUser.id))
      : currentUser.role === 'pembina'
      ? sekolahList.filter(s => isSchoolPembina(s, currentUser.id))
      : sekolahList;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 font-sans flex flex-col">
      <AppDialogHost />
      {/* Offline Status Banner */}
      <OfflineBanner />

      {/* Top Navbar */}
      <Navbar
        currentUser={currentUser}
        sekolahList={displayedSekolahList}
        jadwalList={jadwalList}
        selectedSekolahId={selectedSekolahId}
        onSelectSekolah={handleSelectSekolah}
        activeTahunAjaran={activeTahunAjaran}
        tahunAjaranList={tahunAjaranList}
        onSelectTahunAjaran={handleSelectTahunAjaran}
        onOpenManageTahunAjaran={
          currentUser.role === 'pembina' ? undefined : () => setIsTahunAjaranModalOpen(true)
        }
        onOpenQrScanner={handleOpenQrScanner}
        onLogout={handleLogout}
        syncStatus={syncStatus}
        onManualSync={
          currentUser.role === 'pembina'
            ? undefined
            : async () => {
                await FirebaseSync.pushAllLocalToFirebase();
                loadAllData();
              }
        }
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 py-4 sm:px-6 sm:py-6">
        {currentUser.role === 'admin' ? (
          <AdminDashboard
            usersList={usersList}
            sekolahList={sekolahList}
            absenPelatihList={absenPelatihList}
            absenAsistenList={absenAsistenList}
            anggotaList={anggotaList}
            divisiList={divisiList}
            absenSiswaList={absenSiswaList}
            eventsList={eventsList}
            activeTahunAjaran={activeTahunAjaran}
            onOpenManageTahunAjaran={() => setIsTahunAjaranModalOpen(true)}
            onDataChanged={loadAllData}
          />
        ) : currentUser.role === 'asisten_pelatih' ? (
          <AsistenPelatihDashboard
            currentUser={currentUser}
            sekolahList={sekolahList}
            absenAsistenList={absenAsistenList}
            activeTahunAjaran={activeTahunAjaran}
            onDataChanged={loadAllData}
          />
        ) : currentUser.role === 'pembina' ? (
          <PembinaDashboard
            currentUser={currentUser}
            sekolahList={displayedSekolahList}
            selectedSekolahId={selectedSekolahId}
            onSelectSekolah={handleSelectSekolah}
            onDataChanged={loadAllData}
            usersList={usersList}
            divisiList={divisiList}
            jadwalList={jadwalList}
            anggotaList={anggotaList}
            absenPelatihList={absenPelatihList}
            absenAsistenList={absenAsistenList}
            absenSiswaList={absenSiswaList}
            eventsList={eventsList}
            activeTahunAjaran={activeTahunAjaran}
          />
        ) : (
          <PelatihDashboard
            currentUser={currentUser}
            sekolahList={displayedSekolahList}
            selectedSekolahId={selectedSekolahId}
            onSelectSekolah={handleSelectSekolah}
            onOpenQrScanner={handleOpenQrScanner}
            onDataChanged={loadAllData}
            usersList={usersList}
            divisiList={divisiList}
            jadwalList={jadwalList}
            anggotaList={anggotaList}
            absenPelatihList={absenPelatihList}
            absenAsistenList={absenAsistenList}
            absenSiswaList={absenSiswaList}
            eventsList={eventsList}
            activeTahunAjaran={activeTahunAjaran}
            onOpenManageTahunAjaran={() => setIsTahunAjaranModalOpen(true)}
          />
        )}
      </main>

      {/* Global QR Scanner Modal */}
      <QrScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => {
          setIsQrScannerOpen(false);
          setActiveScanJadwalId(undefined);
        }}
        selectedSekolahId={selectedSekolahId}
        jadwalList={jadwalList}
        initialJadwalId={activeScanJadwalId}
        onScanSuccess={handleQrScanSuccess}
      />

      {/* Academic Year Management Modal */}
      <TahunAjaranModal
        isOpen={isTahunAjaranModalOpen}
        onClose={() => setIsTahunAjaranModalOpen(false)}
        activeTahunAjaran={activeTahunAjaran}
        tahunAjaranList={tahunAjaranList}
        sekolahList={sekolahList}
        absenSiswaList={absenSiswaList}
        absenPelatihList={absenPelatihList}
        onSelectActive={handleSelectTahunAjaran}
        onDataChanged={loadAllData}
      />

      {/* Footer */}
      <footer className="bg-white text-slate-500 text-center text-xs py-3.5 border-t border-slate-200 mt-auto no-print">
        <p>Forum Ekstrakurikuler Marching Band · Sistem Presensi QR & Rekapitulasi Laporan</p>
      </footer>
    </div>
  );
}
