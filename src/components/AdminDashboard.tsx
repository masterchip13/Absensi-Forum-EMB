import React, { useState, useMemo } from 'react';
import * as XLSX from 'xlsx';
import { User, UserRole, Sekolah, AbsenPelatihItem, AbsenAsistenPelatihItem, Anggota, Divisi, AbsenSiswaEntry, EventLog, isSchoolCoach, isSchoolPembina } from '../types';
import { StorageService } from '../data/storage';
import { DokumentasiGaleri, PhotoItemType } from './DokumentasiGaleri';
import { StatistikKehadiran } from './StatistikKehadiran';
import { EventManager } from './EventManager';
import { PenilaianAnggota } from './PenilaianAnggota';
import { SekolahManager } from './SekolahManager';
import { RekapPdf } from './RekapPdf';
import { AuditPresensi } from './AuditPresensi';
import { NavDropdown, NavDropdownGroup } from './NavDropdown';
import { formatNamaKapital } from '../utils/nameFormatter';
import { BULAN_OPTIONS, getCurrentMonthName, getLocalDateString, parseLocalDate } from '../utils/dateUtils';
import { askConfirm, showToast } from '../utils/uiDialogs';
import { 
  Shield, 
  UserPlus, 
  Users, 
  School, 
  Camera, 
  CheckCircle2, 
  Trash2, 
  Edit2, 
  Key, 
  Phone, 
  Award, 
  Search, 
  Sparkles, 
  BarChart3, 
  Calendar, 
  Settings, 
  ChevronDown,
  UserCheck,
  FileSpreadsheet,
  Printer,
  Download,
  Eye,
  XCircle,
  Clock,
  AlertCircle,
  Building2,
  Layers,
  FileText,
  Filter,
  CheckCircle,
  ClipboardList,
  AlertTriangle,
  TrendingDown,
  RotateCcw,
  CheckSquare,
  Square,
  PlusCircle,
  X,
  Save
} from 'lucide-react';

interface AdminDashboardProps {
  usersList: User[];
  sekolahList: Sekolah[];
  absenPelatihList: AbsenPelatihItem[];
  absenAsistenList?: AbsenAsistenPelatihItem[];
  anggotaList: Anggota[];
  divisiList?: Divisi[];
  absenSiswaList?: AbsenSiswaEntry[];
  eventsList?: EventLog[];
  activeTahunAjaran?: string;
  onOpenManageTahunAjaran?: () => void;
  onDataChanged: () => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  usersList,
  sekolahList,
  absenPelatihList,
  absenAsistenList = [],
  anggotaList,
  divisiList = [],
  absenSiswaList = [],
  eventsList = [],
  activeTahunAjaran = '2024/2025',
  onOpenManageTahunAjaran,
  onDataChanged
}) => {
  const [activeTab, setActiveTab] = useState<'pelatih' | 'sekolah' | 'absensi' | 'penilaian' | 'laporan' | 'audit' | 'statistik' | 'dokumentasi' | 'event'>('pelatih');
  const [absensiSubTab, setAbsensiSubTab] = useState<'siswa' | 'pelatih' | 'asisten'>('siswa');
  const [userRoleFilter, setUserRoleFilter] = useState<'all' | 'pelatih' | 'asisten_pelatih' | 'pembina'>('all');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  // User Form States
  const [role, setRole] = useState<UserRole>('pelatih');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nip, setNip] = useState('');
  const [phone, setPhone] = useState('');
  const [specialty, setSpecialty] = useState('');
  const [assignedPembinaSchoolIds, setAssignedPembinaSchoolIds] = useState<string[]>([]);
  const [userFormError, setUserFormError] = useState('');

  // Attendance Records Filter States
  const [filterAbsenSekolah, setFilterAbsenSekolah] = useState<string>('all');
  const [filterAbsenBulan, setFilterAbsenBulan] = useState<string>('all');
  const [filterAbsenStatus, setFilterAbsenStatus] = useState<string>('all');
  const [searchAnggotaText, setSearchAnggotaText] = useState<string>('');

  // Attendance Management States (Edit, Delete, Reset, Manual Add, Bulk Selection)
  const [selectedAbsenIds, setSelectedAbsenIds] = useState<string[]>([]);
  const [editingAbsenEntry, setEditingAbsenEntry] = useState<AbsenSiswaEntry | null>(null);
  const [isEditAbsenModalOpen, setIsEditAbsenModalOpen] = useState<boolean>(false);
  const [isResetAbsenModalOpen, setIsResetAbsenModalOpen] = useState<boolean>(false);
  const [isAddAbsenModalOpen, setIsAddAbsenModalOpen] = useState<boolean>(false);
  const [resetScope, setResetScope] = useState<'filtered' | 'all'>('filtered');
  const [resetConfirmText, setResetConfirmText] = useState<string>('');

  // Form states for Editing Absen
  const [editStatus, setEditStatus] = useState<'Hadir' | 'Sakit' | 'Izin' | 'Alfa'>('Hadir');
  const [editTanggal, setEditTanggal] = useState<string>('');
  const [editBulan, setEditBulan] = useState<string>('');
  const [editKolomIndex, setEditKolomIndex] = useState<number>(1);

  // Form states for Adding Absen Manual
  const [addSekolahId, setAddSekolahId] = useState<string>('');
  const [addAnggotaId, setAddAnggotaId] = useState<string>('');
  const [addAnggotaSearch, setAddAnggotaSearch] = useState<string>('');
  const [addBulan, setAddBulan] = useState<string>(getCurrentMonthName());
  const [addKolomIndex, setAddKolomIndex] = useState<number>(1);
  const [addTanggal, setAddTanggal] = useState<string>(getLocalDateString());
  const [addStatus, setAddStatus] = useState<'Hadir' | 'Sakit' | 'Izin' | 'Alfa'>('Hadir');

  // Assistant Recap Filter States
  const [filterAsistenId, setFilterAsistenId] = useState<string>('all');
  const [filterAsistenSekolah, setFilterAsistenSekolah] = useState<string>('all');
  const [filterAsistenBulan, setFilterAsistenBulan] = useState<string>('all');
  const [previewPhotoUrl, setPreviewPhotoUrl] = useState<string | null>(null);

  // Coach Activity Report Verification States
  const [filterVerifikasiPelatih, setFilterVerifikasiPelatih] = useState<'all' | 'menunggu' | 'diverifikasi' | 'ditolak'>('all');
  const [rejectingAbsenItem, setRejectingAbsenItem] = useState<AbsenPelatihItem | null>(null);
  const [revisiNote, setRevisiNote] = useState<string>('');
  const [selectedJurnalDetail, setSelectedJurnalDetail] = useState<AbsenPelatihItem | null>(null);

  const bulanList = BULAN_OPTIONS;

  const pelatihUsers = usersList.filter(u => u.role === 'pelatih');
  const asistenUsers = usersList.filter(u => u.role === 'asisten_pelatih');
  const pembinaUsers = usersList.filter(u => u.role === 'pembina');

  const displayedUsers = useMemo(() => {
    if (userRoleFilter === 'pelatih') return pelatihUsers;
    if (userRoleFilter === 'asisten_pelatih') return asistenUsers;
    if (userRoleFilter === 'pembina') return pembinaUsers;
    return usersList.filter(u => u.role === 'pelatih' || u.role === 'asisten_pelatih' || u.role === 'pembina');
  }, [usersList, userRoleFilter, pelatihUsers, asistenUsers, pembinaUsers]);

  const openAddModal = (defaultRole: UserRole = 'pelatih') => {
    setEditingId(null);
    setRole(defaultRole);
    setName('');
    setUsername('');
    setPassword(defaultRole === 'pembina' ? '' : 'coach123');
    setNip('');
    setPhone('');
    setSpecialty(defaultRole === 'pembina' ? 'Pembina Ekstrakurikuler' : defaultRole === 'asisten_pelatih' ? 'Asisten Pelatih' : 'Pelatih Marching Band');
    setAssignedPembinaSchoolIds([]);
    setUserFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (u: User) => {
    setEditingId(u.id);
    setRole(u.role);
    setName(u.name);
    setUsername(u.username);
    setPassword(u.password || '');
    setNip(u.nip || '');
    setPhone(u.phone || '');
    setSpecialty(u.specialty || '');
    setAssignedPembinaSchoolIds(
      u.role === 'pembina' ? sekolahList.filter(s => isSchoolPembina(s, u.id)).map(s => s.id) : []
    );
    setUserFormError('');
    setIsModalOpen(true);
  };

  const handleTogglePembinaSchool = (schoolId: string) => {
    setAssignedPembinaSchoolIds(prev =>
      prev.includes(schoolId) ? prev.filter(id => id !== schoolId) : [...prev, schoolId]
    );
  };

  const handleSaveUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError('');
    const cleanName = name.trim();
    const cleanUsername = username.trim();
    if (!cleanName || !cleanUsername) {
      setUserFormError('Nama lengkap dan username wajib diisi.');
      return;
    }

    const duplicate = usersList.find(
      u => u.id !== editingId && u.username.trim().toLowerCase() === cleanUsername.toLowerCase()
    );
    if (duplicate) {
      const msg = `Username "${cleanUsername}" sudah digunakan oleh akun lain (${duplicate.name}).`;
      setUserFormError(msg);
      showToast(msg, 'warning');
      return;
    }

    const existingUser = editingId ? usersList.find(u => u.id === editingId) : undefined;
    const newUser: User = {
      id: editingId || `u-${role}-${Date.now()}`,
      name: cleanName,
      username: cleanUsername,
      password: password.trim() || '123456',
      role,
      nip: nip.trim(),
      phone: phone.trim(),
      specialty: specialty.trim(),
      active: existingUser?.active ?? true
    };

    StorageService.saveUser(newUser);

    // Sync school assignment for pembina role (or clean up if changed away from pembina)
    const targetSchoolSet = new Set(role === 'pembina' ? assignedPembinaSchoolIds : []);
    sekolahList.forEach(sch => {
      const currentPembinas = Array.isArray(sch.pembinaIds) ? sch.pembinaIds : [];
      const currentlyAssigned = currentPembinas.includes(newUser.id);
      const shouldBeAssigned = targetSchoolSet.has(sch.id);
      if (currentlyAssigned !== shouldBeAssigned) {
        const nextPembinas = shouldBeAssigned
          ? [...currentPembinas, newUser.id]
          : currentPembinas.filter(id => id !== newUser.id);
        StorageService.saveSekolah({
          ...sch,
          pembinaIds: nextPembinas
        });
      }
    });

    setIsModalOpen(false);
    showToast(editingId ? 'Data akun berhasil diperbarui.' : 'Akun baru berhasil ditambahkan.', 'success');
    onDataChanged();
  };

  const handleDeleteUser = async (id: string, userName: string) => {
    const confirmed = await askConfirm({
      title: 'Hapus Akun User?',
      message: `Apakah Anda yakin ingin menghapus akun user "${userName}"?`,
      confirmText: 'Hapus',
      variant: 'danger'
    });
    if (confirmed) {
      StorageService.deleteUser(id);
      showToast(`Akun "${userName}" dihapus.`, 'info');
      onDataChanged();
    }
  };

  // Filtered Student Attendance Records across All Schools
  const filteredAbsenSiswa = useMemo(() => {
    return absenSiswaList.filter(item => {
      if (filterAbsenSekolah !== 'all' && item.sekolahId !== filterAbsenSekolah) return false;
      if (filterAbsenBulan !== 'all' && item.bulan !== filterAbsenBulan) return false;
      if (filterAbsenStatus !== 'all' && item.status !== filterAbsenStatus) return false;
      if (searchAnggotaText.trim()) {
        const student = anggotaList.find(a => a.id === item.anggotaId);
        const nameMatch = student ? student.nama.toLowerCase().includes(searchAnggotaText.toLowerCase()) : false;
        if (!nameMatch) return false;
      }
      return true;
    });
  }, [absenSiswaList, filterAbsenSekolah, filterAbsenBulan, filterAbsenStatus, searchAnggotaText, anggotaList]);

  // Filtered Coach Practice Logs across All Schools
  const filteredAbsenPelatih = useMemo(() => {
    return absenPelatihList.filter(item => {
      if (filterAbsenSekolah !== 'all' && item.sekolahId !== filterAbsenSekolah) return false;
      if (filterAbsenBulan !== 'all' && item.tanggal) {
        const d = parseLocalDate(item.tanggal);
        const m = bulanList[d.getMonth()];
        if (m !== filterAbsenBulan) return false;
      }
      if (filterVerifikasiPelatih !== 'all') {
        const status = item.statusVerifikasiAdmin || 'menunggu';
        if (status !== filterVerifikasiPelatih) return false;
      }
      return true;
    });
  }, [absenPelatihList, filterAbsenSekolah, filterAbsenBulan, filterVerifikasiPelatih, bulanList]);

  // Filtered Assistant Attendance List for Admin
  const filteredAbsenAsisten = useMemo(() => {
    return absenAsistenList.filter(item => {
      if (filterAsistenId !== 'all' && item.asistenId !== filterAsistenId) return false;
      if (filterAsistenSekolah !== 'all' && item.sekolahId !== filterAsistenSekolah) return false;
      if (filterAsistenBulan !== 'all' && item.tanggal) {
        const d = parseLocalDate(item.tanggal);
        const m = bulanList[d.getMonth()];
        if (m !== filterAsistenBulan) return false;
      }
      return true;
    });
  }, [absenAsistenList, filterAsistenId, filterAsistenSekolah, filterAsistenBulan, bulanList]);

  // Export Filtered Student Attendance to Excel
  const handleExportAllAttendanceExcel = () => {
    try {
      const wb = XLSX.utils.book_new();
      const rows: any[][] = [
        ['REKAP SELURUH PRESENSI SISWA EKSTRAKURIKULER MARCHING BAND'],
        [`Tahun Pelajaran: ${activeTahunAjaran}`],
        [`Filter Sekolah: ${filterAbsenSekolah === 'all' ? 'Semua Sekolah' : (sekolahList.find(s => s.id === filterAbsenSekolah)?.namaSekolah || '-')}`],
        [`Filter Bulan: ${filterAbsenBulan === 'all' ? 'Semua Bulan' : filterAbsenBulan}`],
        [`Tanggal Unduh: ${new Date().toLocaleDateString('id-ID')}`],
        [],
        ['No', 'Nama Siswa', 'Sekolah', 'Kelas', 'Divisi', 'Bulan', 'Kolom / Sesi', 'Tanggal', 'Status Kehadiran']
      ];

      filteredAbsenSiswa.forEach((item, idx) => {
        const student = anggotaList.find(a => a.id === item.anggotaId);
        const school = sekolahList.find(s => s.id === item.sekolahId);
        rows.push([
          idx + 1,
          student?.nama || '-',
          school?.namaSekolah || '-',
          student?.kelas || '-',
          student?.divisiNama || '-',
          item.bulan,
          `Minggu Ke-${item.kolomIndex}`,
          item.tanggal,
          item.status
        ]);
      });

      const ws = XLSX.utils.aoa_to_sheet(rows);
      ws['!cols'] = [
        { wch: 6 },
        { wch: 28 },
        { wch: 32 },
        { wch: 10 },
        { wch: 18 },
        { wch: 14 },
        { wch: 14 },
        { wch: 14 },
        { wch: 16 }
      ];

      XLSX.utils.book_append_sheet(wb, ws, 'Presensi Siswa');
      XLSX.writeFile(wb, `Rekap_Presensi_Siswa_${activeTahunAjaran.replace('/', '-')}.xlsx`);
    } catch (err) {
      console.error('Export failed:', err);
      showToast('Terjadi kesalahan saat mengekspor Excel.', 'error');
    }
  };

  // Export Filtered Student Attendance to CSV (.csv) with UTF-8 BOM
  const handleExportAttendanceCSV = () => {
    try {
      const selectedSchoolName = filterAbsenSekolah === 'all' 
        ? 'Semua Sekolah' 
        : (sekolahList.find(s => s.id === filterAbsenSekolah)?.namaSekolah || 'Sekolah');
      
      const rows: string[][] = [
        ['REKAP DAFTAR PRESENSI KEHADIRAN ANGGOTA MARCHING BAND'],
        [`Tahun Pelajaran: ${activeTahunAjaran}`],
        [`Filter Sekolah: ${selectedSchoolName}`],
        [`Filter Bulan: ${filterAbsenBulan === 'all' ? 'Semua Bulan' : filterAbsenBulan}`],
        [`Filter Status: ${filterAbsenStatus === 'all' ? 'Semua Status' : filterAbsenStatus}`],
        [`Pencarian Nama: ${searchAnggotaText.trim() ? searchAnggotaText : 'Semua Anggota'}`],
        [`Total Data: ${filteredAbsenSiswa.length} rekaman presensi`],
        [`Tanggal Unduh: ${new Date().toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' })}`],
        [],
        ['No', 'Nama Siswa', 'Sekolah', 'Kelas', 'Divisi / Alat', 'Bulan', 'Pertemuan / Sesi', 'Tanggal', 'Status Kehadiran']
      ];

      filteredAbsenSiswa.forEach((item, idx) => {
        const student = anggotaList.find(a => a.id === item.anggotaId);
        const school = sekolahList.find(s => s.id === item.sekolahId);
        rows.push([
          String(idx + 1),
          student?.nama ? formatNamaKapital(student.nama) : '-',
          school?.namaSekolah || '-',
          student?.kelas || '-',
          student?.divisiNama || '-',
          item.bulan || '-',
          `Minggu Ke-${item.kolomIndex}`,
          item.tanggal || '-',
          item.status || '-'
        ]);
      });

      // Format RFC 4180 CSV with UTF-8 BOM
      const csvContent = '\ufeff' + rows.map(r => r.map(cell => {
        const str = String(cell ?? '');
        if (str.includes(',') || str.includes('"') || str.includes('\n') || str.includes('\r') || str.includes(';')) {
          return `"${str.replace(/"/g, '""')}"`;
        }
        return str;
      }).join(',')).join('\r\n');

      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      const cleanSchool = selectedSchoolName.replace(/[^a-zA-Z0-9]/g, '_');
      const cleanMonth = filterAbsenBulan === 'all' ? 'Semua_Bulan' : filterAbsenBulan;
      link.download = `Rekap_Presensi_Siswa_${cleanSchool}_${cleanMonth}_${activeTahunAjaran.replace('/', '-')}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    } catch (err) {
      console.error('Export CSV failed:', err);
      showToast('Terjadi kesalahan saat mengekspor file CSV.', 'error');
    }
  };

  // --- Admin Verification Handlers for Coach Practice Reports ---
  const handleVerifyAbsenPelatih = (item: AbsenPelatihItem) => {
    const updated: AbsenPelatihItem = {
      ...item,
      statusVerifikasiAdmin: 'diverifikasi',
      diverifikasiOleh: 'Administrator',
      diverifikasiPada: new Date().toISOString(),
      catatanAdmin: undefined
    };
    StorageService.saveAbsenPelatih(updated);
    onDataChanged();
  };

  const handleRevokeVerifyAbsenPelatih = async (item: AbsenPelatihItem) => {
    const confirmed = await askConfirm({
      title: 'Batalkan Verifikasi?',
      message: 'Batalkan status verifikasi laporan kegiatan ini menjadi "Menunggu"?',
      confirmText: 'Ya, Batalkan',
      variant: 'warning'
    });
    if (confirmed) {
      const updated: AbsenPelatihItem = {
        ...item,
        statusVerifikasiAdmin: 'menunggu',
        diverifikasiOleh: undefined,
        diverifikasiPada: undefined,
        catatanAdmin: undefined
      };
      StorageService.saveAbsenPelatih(updated);
      showToast('Status verifikasi dikembalikan ke Menunggu.', 'info');
      onDataChanged();
    }
  };

  const handleOpenRejectModal = (item: AbsenPelatihItem) => {
    setRejectingAbsenItem(item);
    setRevisiNote(item.catatanAdmin || '');
  };

  const handleConfirmReject = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rejectingAbsenItem) return;
    const updated: AbsenPelatihItem = {
      ...rejectingAbsenItem,
      statusVerifikasiAdmin: 'ditolak',
      diverifikasiOleh: 'Administrator',
      diverifikasiPada: new Date().toISOString(),
      catatanAdmin: revisiNote.trim() || 'Perlu perbaikan laporan latihan oleh pelatih'
    };
    StorageService.saveAbsenPelatih(updated);
    setRejectingAbsenItem(null);
    setRevisiNote('');
    onDataChanged();
  };

  const handleBatchVerifyAbsenPelatih = async () => {
    const pendingItems = filteredAbsenPelatih.filter(item => (item.statusVerifikasiAdmin || 'menunggu') !== 'diverifikasi');
    if (pendingItems.length === 0) {
      showToast('Semua laporan kegiatan pelatih pada filter ini sudah terverifikasi!', 'info');
      return;
    }
    const confirmed = await askConfirm({
      title: 'Verifikasi Massal?',
      message: `Verifikasi sekaligus ${pendingItems.length} laporan kegiatan pelatih yang belum diverifikasi?`,
      confirmText: 'Verifikasi Semua',
      variant: 'info'
    });
    if (confirmed) {
      pendingItems.forEach(item => {
        StorageService.saveAbsenPelatih({
          ...item,
          statusVerifikasiAdmin: 'diverifikasi',
          diverifikasiOleh: 'Administrator',
          diverifikasiPada: new Date().toISOString(),
          catatanAdmin: undefined
        });
      });
      showToast(`${pendingItems.length} laporan kegiatan berhasil diverifikasi.`, 'success');
      onDataChanged();
    }
  };

  const handleDeleteAbsenPelatih = async (item: AbsenPelatihItem) => {
    const schoolName = sekolahList.find(s => s.id === item.sekolahId)?.namaSekolah || 'Sekolah';
    const confirmed = await askConfirm({
      title: 'Hapus Jurnal Pelatih?',
      message: `Hapus jurnal pelatih "${item.materiPokok}" (${schoolName} • ${item.hariTanggalFormat || item.tanggal})?\n\nData yang dihapus tidak dapat dipulihkan.`,
      confirmText: 'Hapus',
      variant: 'danger'
    });
    if (confirmed) {
      StorageService.deleteAbsenPelatih(item.id);
      if (selectedJurnalDetail?.id === item.id) {
        setSelectedJurnalDetail(null);
      }
      showToast('Jurnal pelatih berhasil dihapus.', 'info');
      onDataChanged();
    }
  };

  const handleDeleteGalleryPhoto = async (item: PhotoItemType) => {
    if (item.kind === 'latihan') {
      const confirmed = await askConfirm({
        title: 'Hapus Foto Dokumentasi?',
        message: `Hapus foto dokumentasi "${item.title}" dari galeri?\n\nCatatan jurnal latihan tetap tersimpan tanpa foto.`,
        confirmText: 'Hapus Foto',
        variant: 'danger'
      });
      if (confirmed) {
        StorageService.saveAbsenPelatih({
          ...item.data,
          fotoDokumentasiUrl: ''
        });
        showToast('Foto dokumentasi dihapus dari galeri.', 'info');
        onDataChanged();
      }
    } else {
      const confirmed = await askConfirm({
        title: 'Hapus Foto Event?',
        message: `Hapus foto event "${item.title}" dari galeri?\n\nData event tetap tersimpan tanpa foto.`,
        confirmText: 'Hapus Foto',
        variant: 'danger'
      });
      if (confirmed) {
        StorageService.saveEvent({
          ...item.data,
          fotoUrl: ''
        });
        showToast('Foto event dihapus dari galeri.', 'info');
        onDataChanged();
      }
    }
  };

  // --- Attendance (Absen Siswa) Management Handlers ---

  const handleOpenEditAbsen = (entry: AbsenSiswaEntry) => {
    setEditingAbsenEntry(entry);
    setEditStatus(entry.status);
    setEditTanggal(entry.tanggal || getLocalDateString());
    setEditBulan(entry.bulan || getCurrentMonthName());
    setEditKolomIndex(entry.kolomIndex || 1);
    setIsEditAbsenModalOpen(true);
  };

  const handleSaveEditedAbsen = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingAbsenEntry) return;

    const updatedEntry: AbsenSiswaEntry = {
      ...editingAbsenEntry,
      status: editStatus,
      tanggal: editTanggal,
      bulan: editBulan,
      kolomIndex: Number(editKolomIndex)
    };

    StorageService.saveAbsenSiswa(updatedEntry);
    setIsEditAbsenModalOpen(false);
    setEditingAbsenEntry(null);
    onDataChanged();
  };

  const handleDeleteSingleAbsen = async (entry: AbsenSiswaEntry) => {
    const student = anggotaList.find(a => a.id === entry.anggotaId);
    const studentName = student?.nama ? formatNamaKapital(student.nama) : 'Anggota';
    const confirmed = await askConfirm({
      title: 'Hapus Data Presensi?',
      message: `Apakah Anda yakin ingin menghapus data presensi:\n\nNama: ${studentName}\nBulan: ${entry.bulan} (Minggu ke-${entry.kolomIndex})\nStatus: ${entry.status}\n\nData yang dihapus tidak dapat dipulihkan.`,
      confirmText: 'Hapus',
      variant: 'danger'
    });
    if (confirmed) {
      StorageService.deleteAbsenSiswa(entry.id);
      setSelectedAbsenIds(prev => prev.filter(id => id !== entry.id));
      showToast('Data presensi dihapus.', 'info');
      onDataChanged();
    }
  };

  const handleDeleteMultipleAbsen = async () => {
    if (selectedAbsenIds.length === 0) return;
    const confirmed = await askConfirm({
      title: 'Hapus Presensi Terpilih?',
      message: `Apakah Anda yakin ingin menghapus ${selectedAbsenIds.length} data presensi yang telah dicentang?\n\nTindakan ini permanen dan tidak dapat dibatalkan.`,
      confirmText: `Hapus (${selectedAbsenIds.length})`,
      variant: 'danger'
    });
    if (confirmed) {
      StorageService.deleteMultipleAbsenSiswa(selectedAbsenIds);
      setSelectedAbsenIds([]);
      showToast(`${selectedAbsenIds.length} data presensi dihapus.`, 'info');
      onDataChanged();
    }
  };

  const handleBatchChangeStatus = async (newStatus: 'Hadir' | 'Sakit' | 'Izin' | 'Alfa') => {
    if (selectedAbsenIds.length === 0) return;
    const confirmed = await askConfirm({
      title: 'Ubah Status Massal?',
      message: `Ubah status ${selectedAbsenIds.length} data presensi yang dipilih menjadi "${newStatus}"?`,
      confirmText: `Ubah ke ${newStatus}`,
      variant: 'warning'
    });
    if (confirmed) {
      selectedAbsenIds.forEach(id => {
        const item = absenSiswaList.find(a => a.id === id);
        if (item) {
          StorageService.saveAbsenSiswa({ ...item, status: newStatus });
        }
      });
      showToast(`${selectedAbsenIds.length} presensi diubah ke ${newStatus}.`, 'success');
      setSelectedAbsenIds([]);
      onDataChanged();
    }
  };

  const handleToggleSelectAll = () => {
    if (filteredAbsenSiswa.length === 0) return;
    if (selectedAbsenIds.length === filteredAbsenSiswa.length) {
      setSelectedAbsenIds([]);
    } else {
      setSelectedAbsenIds(filteredAbsenSiswa.map(item => item.id));
    }
  };

  const handleToggleSelect = (id: string) => {
    setSelectedAbsenIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const handleOpenResetModal = () => {
    setResetScope('filtered');
    setResetConfirmText('');
    setIsResetAbsenModalOpen(true);
  };

  const handleExecuteReset = () => {
    if (resetScope === 'all') {
      if (resetConfirmText.trim().toUpperCase() !== 'RESET') {
        showToast('Ketik kata "RESET" dengan huruf kapital untuk mengonfirmasi penghapusan seluruh data presensi!', 'warning');
        return;
      }
      StorageService.resetAbsenSiswa();
    } else {
      StorageService.resetAbsenSiswa({
        sekolahId: filterAbsenSekolah,
        bulan: filterAbsenBulan,
        tahunAjaran: activeTahunAjaran
      });
    }

    setSelectedAbsenIds([]);
    setIsResetAbsenModalOpen(false);
    onDataChanged();
    showToast('Data presensi berhasil direset!', 'success');
  };

  const handleOpenAddAbsenModal = () => {
    const defaultSch = filterAbsenSekolah !== 'all' ? filterAbsenSekolah : (sekolahList[0]?.id || '');
    setAddSekolahId(defaultSch);
    const schoolMembers = anggotaList.filter(a => a.sekolahId === defaultSch);
    setAddAnggotaId(schoolMembers[0]?.id || '');
    setAddAnggotaSearch('');
    setAddBulan(filterAbsenBulan !== 'all' ? filterAbsenBulan : getCurrentMonthName());
    setAddKolomIndex(1);
    setAddTanggal(getLocalDateString());
    setAddStatus('Hadir');
    setIsAddAbsenModalOpen(true);
  };

  const handleAddSekolahChange = (schId: string) => {
    setAddSekolahId(schId);
    const schoolMembers = anggotaList.filter(a => a.sekolahId === schId);
    setAddAnggotaId(schoolMembers[0]?.id || '');
    setAddAnggotaSearch('');
  };

  const handleSaveNewAbsen = (e: React.FormEvent) => {
    e.preventDefault();
    if (!addAnggotaId || !addSekolahId) {
      showToast('Pilih sekolah dan anggota terlebih dahulu!', 'warning');
      return;
    }

    const member = anggotaList.find(a => a.id === addAnggotaId);
    const newEntry: AbsenSiswaEntry = {
      id: `abs-${addAnggotaId}-${addBulan}-${addKolomIndex}-${Date.now()}`,
      sekolahId: addSekolahId,
      anggotaId: addAnggotaId,
      bulan: addBulan,
      tahunAjaran: activeTahunAjaran,
      kolomIndex: Number(addKolomIndex),
      tanggal: addTanggal,
      status: addStatus,
      signatureUrl: member?.signatureUrl
    };

    StorageService.saveAbsenSiswa(newEntry);
    setIsAddAbsenModalOpen(false);
    showToast('Presensi siswa berhasil disimpan.', 'success');
    onDataChanged();
  };

  const pendingVerifikasiCount = useMemo(
    () => absenPelatihList.filter(a => (a.statusVerifikasiAdmin || 'menunggu') === 'menunggu').length,
    [absenPelatihList]
  );

  const navGroups: NavDropdownGroup<typeof activeTab>[] = [
    {
      title: 'Pengawasan & Presensi',
      items: [
        { id: 'absensi', label: 'Absensi & Jurnal', badge: pendingVerifikasiCount > 0 ? pendingVerifikasiCount : undefined, icon: <ClipboardList className="w-4 h-4" /> },
        { id: 'audit', label: 'Audit Presensi', icon: <AlertTriangle className="w-4 h-4" />, highlight: true },
        { id: 'statistik', label: 'Statistik', icon: <BarChart3 className="w-4 h-4" /> }
      ]
    },
    {
      title: 'Data Utama',
      items: [
        { id: 'pelatih', label: 'Pelatih, Asisten & Pembina', badge: pelatihUsers.length + asistenUsers.length + pembinaUsers.length, icon: <Users className="w-4 h-4" /> },
        { id: 'sekolah', label: 'Sekolah Binaan', badge: sekolahList.length, icon: <School className="w-4 h-4" /> },
        { id: 'event', label: 'Event Sekolah', badge: eventsList.length, icon: <Sparkles className="w-4 h-4" /> }
      ]
    },
    {
      title: 'Laporan & Arsip',
      items: [
        { id: 'laporan', label: 'Laporan Resmi', icon: <FileText className="w-4 h-4" /> },
        { id: 'penilaian', label: 'Nilai Siswa', icon: <Award className="w-4 h-4" /> },
        { id: 'dokumentasi', label: 'Galeri Foto', icon: <Camera className="w-4 h-4" /> }
      ]
    }
  ];

  return (
    <div className="space-y-4">
      {/* Compact Workspace Header & KPI Summary */}
      <div className="bg-white rounded-2xl border border-slate-200 px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-slate-900 text-amber-400 rounded-xl">
            <Shield className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-sm sm:text-base font-bold text-slate-900">Panel Administrator</h2>
            <p className="text-xs text-slate-500">
              Tahun Ajaran Aktif · <strong className="text-slate-800">{activeTahunAjaran}</strong>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {pendingVerifikasiCount > 0 && (
            <button
              type="button"
              onClick={() => { setActiveTab('absensi'); setAbsensiSubTab('pelatih'); }}
              className="flex items-center gap-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 font-semibold text-xs px-3 py-1.5 rounded-xl transition cursor-pointer tabular-nums"
            >
              <Clock className="w-3.5 h-3.5 text-amber-600" />
              <span>{pendingVerifikasiCount} Jurnal Menunggu</span>
            </button>
          )}
          {onOpenManageTahunAjaran && (
            <button
              type="button"
              onClick={onOpenManageTahunAjaran}
              className="flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs px-3.5 py-2 rounded-xl transition cursor-pointer"
            >
              <Settings className="w-3.5 h-3.5 text-amber-400" />
              <span>Tahun Ajaran</span>
            </button>
          )}
        </div>
      </div>

      {/* Clean KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          type="button"
          onClick={() => setActiveTab('pelatih')}
          className="text-left p-3.5 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition cursor-pointer"
        >
          <span className="text-xs text-slate-500 font-medium block">Pelatih, Asisten & Pembina</span>
          <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">{pelatihUsers.length + asistenUsers.length + pembinaUsers.length}</p>
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('sekolah')}
          className="text-left p-3.5 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition cursor-pointer"
        >
          <span className="text-xs text-slate-500 font-medium block">Sekolah Binaan</span>
          <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">{sekolahList.length}</p>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab('absensi'); setAbsensiSubTab('siswa'); }}
          className="text-left p-3.5 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition cursor-pointer"
        >
          <span className="text-xs text-slate-500 font-medium block">Presensi Siswa</span>
          <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">{absenSiswaList.length}</p>
        </button>

        <button
          type="button"
          onClick={() => { setActiveTab('absensi'); setAbsensiSubTab('pelatih'); }}
          className="text-left p-3.5 bg-white rounded-2xl border border-slate-200 hover:border-slate-300 transition cursor-pointer"
        >
          <span className="text-xs text-slate-500 font-medium block">Jurnal Pelatih</span>
          <p className="text-xl font-bold text-slate-900 mt-0.5 tabular-nums">{absenPelatihList.length}</p>
        </button>
      </div>

      {/* Dropdown Navigation Bar */}
      <div className="bg-white rounded-2xl border border-slate-200 p-3 sm:px-4 sm:py-3 flex flex-wrap items-center justify-between gap-3">
        <NavDropdown
          groups={navGroups}
          activeId={activeTab}
          onSelect={setActiveTab}
          menuLabel="Menu Admin"
        />

        <div className="flex items-center gap-3 text-xs text-slate-500 tabular-nums">
          <span>
            Total Anggota <strong className="text-slate-900">{anggotaList.length}</strong>
          </span>
        </div>
      </div>

      {/* Main Content Panel */}
      <div className="min-w-0 bg-white rounded-2xl border border-slate-200 p-4 sm:p-5">

        {/* TAB 1: KELOLA AKUN PELATIH / COACH MANAGEMENT */}
        {activeTab === 'pelatih' && (
          <div className="space-y-4">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
              {/* Subtabs Role Filter */}
              <div className="flex flex-wrap bg-slate-100 p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setUserRoleFilter('all')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    userRoleFilter === 'all' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Semua Akun ({usersList.filter(u => u.role !== 'admin').length})
                </button>
                <button
                  type="button"
                  onClick={() => setUserRoleFilter('pelatih')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    userRoleFilter === 'pelatih' ? 'bg-blue-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Coach / Pelatih ({pelatihUsers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUserRoleFilter('asisten_pelatih')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    userRoleFilter === 'asisten_pelatih' ? 'bg-emerald-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Asisten Pelatih ({asistenUsers.length})
                </button>
                <button
                  type="button"
                  onClick={() => setUserRoleFilter('pembina')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                    userRoleFilter === 'pembina' ? 'bg-violet-600 text-white shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Pembina ({pembinaUsers.length})
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() => openAddModal('pembina')}
                  className="flex items-center gap-1.5 bg-violet-600 hover:bg-violet-700 text-white font-bold text-xs px-3 py-2 rounded-xl shadow-xs transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Tambah Pembina</span>
                </button>
                <button
                  onClick={() => openAddModal('pelatih')}
                  className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4" />
                  <span>Tambah Coach (Pelatih)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              {displayedUsers.map((u) => {
                const isAsisten = u.role === 'asisten_pelatih';
                const isPembinaUser = u.role === 'pembina';
                const coachedSchools = sekolahList.filter(s => isSchoolCoach(s, u.id));
                const sessionsLogged = isAsisten
                  ? absenAsistenList.filter(a => a.asistenId === u.id).length
                  : absenPelatihList.filter(a => a.pelatihId === u.id).length;

                return (
                  <div
                    key={u.id}
                    className="p-4 bg-white border border-slate-200 hover:border-slate-300 rounded-2xl transition flex flex-col justify-between"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <div className={`w-10 h-10 rounded-xl font-bold flex items-center justify-center text-xs shrink-0 ${
                            isPembinaUser ? 'bg-violet-600 text-white' : isAsisten ? 'bg-emerald-600 text-white' : 'bg-blue-600 text-white'
                          }`}>
                            {u.name.substring(0, 2).toUpperCase()}
                          </div>
                          <div className="min-w-0">
                            <h4 className="font-bold text-slate-900 text-sm leading-tight truncate">{u.name}</h4>
                            <p className="text-[11px] text-slate-500 mt-0.5">
                              {isPembinaUser ? 'Pembina' : isAsisten ? 'Asisten Pelatih' : 'Pelatih'} · @{u.username}
                            </p>
                          </div>
                        </div>

                        <span className={`text-[11px] font-semibold shrink-0 ${
                          u.active !== false ? 'text-emerald-700' : 'text-rose-600'
                        }`}>
                          {u.active !== false ? 'Aktif' : 'Nonaktif'}
                        </span>
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-600 border-t border-slate-100 pt-3 mb-3">
                        {u.specialty && (
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-slate-400">Spesialisasi</span>
                            <span className="font-medium text-slate-800 truncate max-w-[175px]">{u.specialty}</span>
                          </div>
                        )}
                        {u.nip && (
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-slate-400">NIP</span>
                            <span className="font-mono text-slate-700 text-[11px]">{u.nip}</span>
                          </div>
                        )}
                        {u.phone && (
                          <div className="flex justify-between items-center gap-2">
                            <span className="text-slate-400">WhatsApp</span>
                            <span className="font-medium text-slate-700 tabular-nums">{u.phone}</span>
                          </div>
                        )}
                        {isPembinaUser ? (
                          <div className="pt-1.5 border-t border-slate-100 space-y-1.5">
                            <span className="text-slate-400 block text-[11px]">Sekolah Ditugaskan</span>
                            {(() => {
                              const pembinaSchools = sekolahList.filter(s => isSchoolPembina(s, u.id));
                              if (pembinaSchools.length === 0) {
                                return (
                                  <span className="text-[11px] text-amber-700 block bg-amber-50 px-2.5 py-1.5 rounded-lg border border-amber-200/80">
                                    Belum ditugaskan ke sekolah (klik Edit atau atur di Sekolah Binaan)
                                  </span>
                                );
                              }
                              return (
                                <div className="space-y-1">
                                  {pembinaSchools.map(sch => (
                                    <div key={sch.id} className="text-[11px] font-medium text-violet-900 bg-violet-50 px-2 py-1 rounded-lg border border-violet-200/80 truncate">
                                      {sch.namaSekolah}
                                    </div>
                                  ))}
                                </div>
                              );
                            })()}
                            <div className="text-[10.5px] font-medium text-slate-500">
                              Akses: Lihat data sekolah ditugaskan &amp; TTD dokumen nilai
                            </div>
                          </div>
                        ) : !isAsisten && (
                          <div className="pt-1.5 border-t border-slate-100">
                            <span className="text-slate-400 block text-[11px] mb-1">Sekolah Binaan</span>
                            {coachedSchools.length === 0 ? (
                              <span className="text-[11px] text-amber-700 block">
                                Belum ditugaskan (atur di menu Sekolah Binaan)
                              </span>
                            ) : (
                              <div className="space-y-1">
                                {coachedSchools.map(sch => {
                                  const isLead = sch.pelatihId === u.id;
                                  return (
                                    <div key={sch.id} className="text-[11px] font-medium text-slate-800 bg-slate-50 px-2 py-1 rounded-lg flex items-center justify-between gap-2 border border-slate-200/70">
                                      <span className="truncate">{sch.namaSekolah}</span>
                                      <span className={`text-[10px] font-semibold shrink-0 ${
                                        isLead ? 'text-blue-700' : 'text-slate-500'
                                      }`}>
                                        {isLead ? 'Utama' : 'Kolaborator'}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        )}
                        {!isPembinaUser && (
                          <div className="flex justify-between items-center pt-1.5 border-t border-slate-100">
                            <span className="text-slate-400">Total Sesi Log</span>
                            <strong className="text-slate-900 tabular-nums">
                              {sessionsLogged} Sesi
                            </strong>
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-end gap-1.5 pt-2.5 border-t border-slate-100">
                      <button
                        type="button"
                        onClick={() => openEditModal(u)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-lg transition flex items-center gap-1 cursor-pointer"
                      >
                        <Edit2 className="w-3.5 h-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteUser(u.id, u.name)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition flex items-center gap-1 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: KELOLA SEKOLAH & PENUGASAN PELATIH */}
        {activeTab === 'sekolah' && (
          <div className="space-y-4">
            <SekolahManager
              currentPelatihId="u-admin"
              sekolahList={sekolahList}
              usersList={usersList}
              isAdmin={true}
              onDataChanged={onDataChanged}
            />
          </div>
        )}

        {/* TAB 3: SEMUA REKAP ABSENSI (SISWA, JURNAL PELATIH, LOG ASISTEN) */}
        {activeTab === 'absensi' && (
          <div className="space-y-4">
            {/* Sub-navigation between Siswa, Jurnal Pelatih, and Asisten */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-3">
              <div className="flex bg-slate-100 p-1 rounded-xl gap-1">
                <button
                  type="button"
                  onClick={() => setAbsensiSubTab('siswa')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    absensiSubTab === 'siswa' ? 'bg-white text-teal-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Users className="w-3.5 h-3.5 text-teal-600" />
                  <span>Presensi Siswa / Anggota ({absenSiswaList.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAbsensiSubTab('pelatih')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    absensiSubTab === 'pelatih' ? 'bg-white text-blue-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Calendar className="w-3.5 h-3.5 text-blue-600" />
                  <span>Jurnal Latihan Pelatih ({absenPelatihList.length})</span>
                </button>

                <button
                  type="button"
                  onClick={() => setAbsensiSubTab('asisten')}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer flex items-center gap-1.5 ${
                    absensiSubTab === 'asisten' ? 'bg-white text-emerald-800 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                  <span>Log Asisten Pelatih ({absenAsistenList.length})</span>
                </button>
              </div>

              {absensiSubTab === 'siswa' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleOpenAddAbsenModal}
                    className="flex items-center gap-1.5 bg-blue-600 hover:bg-blue-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
                    title="Catat kehadiran anggota baru secara manual"
                  >
                    <PlusCircle className="w-4 h-4" />
                    <span>Catat Presensi</span>
                  </button>

                  <button
                    onClick={handleOpenResetModal}
                    className="flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
                    title="Menu reset atau kosongkan data presensi kehadiran"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset Absensi</span>
                  </button>

                  <button
                    onClick={handleExportAllAttendanceExcel}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
                    title="Unduh seluruh rekaman presensi ke format Excel (.xlsx)"
                  >
                    <FileSpreadsheet className="w-4 h-4 text-emerald-100" />
                    <span>Unduh Excel</span>
                  </button>

                  <button
                    onClick={handleExportAttendanceCSV}
                    className="flex items-center gap-1.5 bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
                    title="Unduh rekaman presensi ke format CSV (.csv) sesuai filter aktif"
                  >
                    <Download className="w-4 h-4 text-teal-100" />
                    <span>Unduh CSV</span>
                  </button>
                </div>
              )}

              {absensiSubTab === 'pelatih' && (
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    onClick={handleBatchVerifyAbsenPelatih}
                    className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl shadow-xs transition cursor-pointer"
                    title="Verifikasi sekaligus seluruh laporan kegiatan pelatih pada filter ini"
                  >
                    <CheckCircle className="w-4 h-4 text-emerald-100" />
                    <span>Verifikasi Semua</span>
                  </button>
                </div>
              )}
            </div>

            {/* Filter Controls Row */}
            <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Sekolah:</label>
                <select
                  value={filterAbsenSekolah}
                  onChange={(e) => setFilterAbsenSekolah(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">Semua Sekolah Binaan</option>
                  {sekolahList.map(s => (
                    <option key={s.id} value={s.id}>{s.namaSekolah}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-slate-600 mb-1">Bulan:</label>
                <select
                  value={filterAbsenBulan}
                  onChange={(e) => setFilterAbsenBulan(e.target.value)}
                  className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  <option value="all">Semua Bulan</option>
                  {bulanList.map(b => (
                    <option key={b} value={b}>{b}</option>
                  ))}
                </select>
              </div>

              {absensiSubTab === 'pelatih' && (
                <div>
                  <label className="block text-[11px] font-bold text-slate-600 mb-1">Status Verifikasi Admin:</label>
                  <select
                    value={filterVerifikasiPelatih}
                    onChange={(e) => setFilterVerifikasiPelatih(e.target.value as any)}
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="all">Semua Status Verifikasi</option>
                    <option value="menunggu">Menunggu Verifikasi</option>
                    <option value="diverifikasi">Terverifikasi</option>
                    <option value="ditolak">Perlu Revisi / Ditolak</option>
                  </select>
                </div>
              )}

              {absensiSubTab === 'siswa' && (
                <>
                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Status Kehadiran:</label>
                    <select
                      value={filterAbsenStatus}
                      onChange={(e) => setFilterAbsenStatus(e.target.value)}
                      className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
                    >
                      <option value="all">Semua Status</option>
                      <option value="Hadir">Hadir</option>
                      <option value="Izin">Izin</option>
                      <option value="Sakit">Sakit</option>
                      <option value="Alfa">Alfa</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold text-slate-600 mb-1">Cari Nama Anggota:</label>
                    <div className="relative">
                      <input
                        type="text"
                        placeholder="Ketik nama anggota..."
                        value={searchAnggotaText}
                        onChange={(e) => setSearchAnggotaText(e.target.value)}
                        className="w-full px-3 py-1.5 pl-8 bg-white border border-slate-300 rounded-xl text-xs font-semibold text-slate-800 focus:ring-2 focus:ring-blue-500"
                      />
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-2.5" />
                    </div>
                  </div>
                </>
              )}
            </div>

            {/* Sub-view 1: Student Attendance Table */}
            {absensiSubTab === 'siswa' && (
              <div className="space-y-3">
                {/* Bulk Selection Action Bar */}
                {selectedAbsenIds.length > 0 && (
                  <div className="bg-amber-400 text-slate-950 p-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 shadow-md animate-fade-in border border-amber-500">
                    <div className="flex items-center gap-2">
                      <CheckSquare className="w-5 h-5 font-black text-slate-950" />
                      <span className="font-extrabold text-xs">
                        {selectedAbsenIds.length} Data Presensi Dipilih
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[11px] font-bold text-slate-900">Ubah Status Massal:</span>
                      <button
                        type="button"
                        onClick={() => handleBatchChangeStatus('Hadir')}
                        className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs"
                      >
                        Hadir
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBatchChangeStatus('Izin')}
                        className="px-2.5 py-1 bg-blue-700 hover:bg-blue-800 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs"
                      >
                        Izin
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBatchChangeStatus('Sakit')}
                        className="px-2.5 py-1 bg-amber-700 hover:bg-amber-800 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs"
                      >
                        Sakit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleBatchChangeStatus('Alfa')}
                        className="px-2.5 py-1 bg-rose-700 hover:bg-rose-800 text-white rounded-lg text-xs font-bold transition cursor-pointer shadow-xs"
                      >
                        Alfa
                      </button>

                      <div className="h-4 w-px bg-slate-950/20 mx-1" />

                      <button
                        type="button"
                        onClick={handleDeleteMultipleAbsen}
                        className="flex items-center gap-1 px-3 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-xs font-extrabold transition cursor-pointer shadow-xs"
                        title="Hapus semua presensi terpilih"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus Terpilih ({selectedAbsenIds.length})</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => setSelectedAbsenIds([])}
                        className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-xs font-bold transition cursor-pointer"
                      >
                        Batal
                      </button>
                    </div>
                  </div>
                )}

                <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                  {filteredAbsenSiswa.length === 0 ? (
                    <div className="p-8 text-center text-slate-500 bg-white">
                      <Users className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                      <p className="text-xs font-bold text-slate-700">Tidak ada data presensi anggota yang sesuai filter.</p>
                      <p className="text-[11px] text-slate-400 mt-1">Gunakan tombol "+ Catat Presensi" di atas untuk menambahkan catatan kehadiran baru.</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto max-h-[550px]">
                      <table className="w-full text-left text-xs bg-white">
                        <thead className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[10px] tracking-wider sticky top-0 border-b border-slate-200">
                          <tr>
                            <th className="p-3 text-center w-10">
                              <input
                                type="checkbox"
                                checked={filteredAbsenSiswa.length > 0 && selectedAbsenIds.length === filteredAbsenSiswa.length}
                                onChange={handleToggleSelectAll}
                                className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                title="Pilih semua yang tampil"
                              />
                            </th>
                            <th className="p-3 text-center w-12">No</th>
                            <th className="p-3 text-center">Nama Anggota</th>
                            <th className="p-3">Sekolah</th>
                            <th className="p-3 text-center">Kelas</th>
                            <th className="p-3">Divisi</th>
                            <th className="p-3 text-center">Bulan & Sesi</th>
                            <th className="p-3 text-center">Tanggal</th>
                            <th className="p-3 text-center">Status</th>
                            <th className="p-3 text-center">Tanda Tangan</th>
                            <th className="p-3 text-center w-24">Aksi</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {filteredAbsenSiswa.map((entry, idx) => {
                            const student = anggotaList.find(a => a.id === entry.anggotaId);
                            const school = sekolahList.find(s => s.id === entry.sekolahId);
                            const isSelected = selectedAbsenIds.includes(entry.id);
                            return (
                              <tr key={entry.id} className={`hover:bg-slate-50/80 transition ${isSelected ? 'bg-amber-50/40' : ''}`}>
                                <td className="p-3 text-center">
                                  <input
                                    type="checkbox"
                                    checked={isSelected}
                                    onChange={() => handleToggleSelect(entry.id)}
                                    className="rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                                  />
                                </td>
                                <td className="p-3 text-center font-medium text-slate-500">{idx + 1}</td>
                                <td className="p-3 font-bold text-slate-900 text-center">{student?.nama ? formatNamaKapital(student.nama) : 'Anggota Dihapus'}</td>
                                <td className="p-3 font-medium text-slate-700 truncate max-w-[200px]">{school?.namaSekolah || '-'}</td>
                                <td className="p-3 text-center text-slate-600 font-semibold">{student?.kelas || '-'}</td>
                                <td className="p-3 text-slate-700">{student?.divisiNama || '-'}</td>
                                <td className="p-3 text-center">
                                  <span className="font-semibold text-slate-800">{entry.bulan}</span>
                                  <span className="text-[10px] text-slate-500 block">Minggu {entry.kolomIndex}</span>
                                </td>
                                <td className="p-3 text-center font-mono text-[11px] text-slate-600">{entry.tanggal}</td>
                                <td className="p-3 text-center">
                                  <span className={`inline-block px-2.5 py-0.5 rounded-full text-[10px] font-black ${
                                    entry.status === 'Hadir' 
                                      ? 'bg-emerald-100 text-emerald-800 border border-emerald-300' 
                                      : entry.status === 'Izin'
                                      ? 'bg-blue-100 text-blue-800 border border-blue-300'
                                      : entry.status === 'Sakit'
                                      ? 'bg-amber-100 text-amber-800 border border-amber-300'
                                      : 'bg-rose-100 text-rose-800 border border-rose-300'
                                  }`}>
                                    {entry.status}
                                  </span>
                                </td>
                                <td className="p-3 text-center">
                                  {entry.signatureUrl ? (
                                    <img src={entry.signatureUrl} alt="TTD" className="h-6 max-w-[60px] object-contain mx-auto" />
                                  ) : (
                                    <span className="text-[10px] text-slate-400 italic">Otomatis</span>
                                  )}
                                </td>
                                <td className="p-3 text-center">
                                  <div className="flex items-center justify-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() => handleOpenEditAbsen(entry)}
                                      className="p-1.5 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-lg transition cursor-pointer"
                                      title="Edit presensi kehadiran anggota"
                                    >
                                      <Edit2 className="w-3.5 h-3.5" />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => handleDeleteSingleAbsen(entry)}
                                      className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg transition cursor-pointer"
                                      title="Hapus rekaman presensi ini"
                                    >
                                      <Trash2 className="w-3.5 h-3.5" />
                                    </button>
                                  </div>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Sub-view 2: Coach Journal Table */}
            {absensiSubTab === 'pelatih' && (
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                {filteredAbsenPelatih.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 bg-white">
                    <Calendar className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-700">Belum ada catatan jurnal latihan pelatih pada filter ini.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[550px]">
                    <table className="w-full text-left text-xs bg-white">
                      <thead className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[10px] tracking-wider sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="p-3 text-center w-10">No</th>
                          <th className="p-3">Pelatih</th>
                          <th className="p-3">Sekolah</th>
                          <th className="p-3">Hari & Tanggal</th>
                          <th className="p-3 text-center">Waktu</th>
                          <th className="p-3">Materi Pokok / Kegiatan</th>
                          <th className="p-3 text-center">Capaian</th>
                          <th className="p-3 text-center">Foto Bukti</th>
                          <th className="p-3 text-center">Paraf Akun</th>
                          <th className="p-3 text-center">Status Verifikasi</th>
                          <th className="p-3 text-center">Aksi Verifikasi</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredAbsenPelatih.map((item, idx) => {
                          const coach = usersList.find(u => u.id === item.pelatihId);
                          const school = sekolahList.find(s => s.id === item.sekolahId);
                          const verifStatus = item.statusVerifikasiAdmin || 'menunggu';
                          return (
                            <tr key={item.id} className="hover:bg-slate-50/80 transition">
                              <td className="p-3 text-center font-medium text-slate-500">{idx + 1}</td>
                              <td className="p-3">
                                <span className="font-bold text-blue-900 block">{coach?.name || item.pelatihNama || 'Pelatih 1'}</span>
                                {item.pelatih2Nama && (
                                  <span className="text-[11px] font-medium text-slate-600 block mt-0.5">
                                    Kolaborator: {item.pelatih2Nama}
                                  </span>
                                )}
                              </td>
                              <td className="p-3 font-semibold text-slate-800">{school?.namaSekolah || '-'}</td>
                              <td className="p-3 text-slate-700">{item.hariTanggalFormat || item.tanggal}</td>
                              <td className="p-3 text-center text-slate-600 font-mono text-[11px]">{item.jamMulai} - {item.jamSelesai}</td>
                              <td className="p-3 font-medium text-slate-800 max-w-xs">
                                <button
                                  type="button"
                                  onClick={() => setSelectedJurnalDetail(item)}
                                  className="text-left hover:text-blue-600 hover:underline cursor-pointer group"
                                  title="Klik untuk melihat detail lengkap jurnal"
                                >
                                  {item.materiPokok}
                                </button>
                              </td>
                              <td className="p-3 text-center font-bold text-emerald-700">{item.pencapaianPercent}%</td>
                              <td className="p-3 text-center">
                                {item.fotoDokumentasiUrl ? (
                                  <button
                                    onClick={() => setPreviewPhotoUrl(item.fotoDokumentasiUrl)}
                                    className="text-blue-700 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                                  >
                                    <Camera className="w-3.5 h-3.5" />
                                    <span>Lihat</span>
                                  </button>
                                ) : (
                                  <span className="text-slate-400">-</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {item.parafPelatihUrl || item.parafPelatih2Url ? (
                                  <div className="flex items-center justify-center gap-1.5">
                                    {item.parafPelatihUrl && (
                                      <div className="flex flex-col items-center">
                                        <img src={item.parafPelatihUrl} alt="Paraf 1" className="h-6 max-w-[45px] object-contain" />
                                        <span className="text-[8px] text-emerald-700 font-semibold mt-0.5">Pelatih 1</span>
                                      </div>
                                    )}
                                    {item.parafPelatih2Url && (
                                      <div className="flex flex-col items-center border-l border-slate-200 pl-1.5">
                                        <img src={item.parafPelatih2Url} alt="Paraf 2" className="h-6 max-w-[45px] object-contain" />
                                        <span className="text-[8px] text-indigo-700 font-semibold mt-0.5">Pelatih 2</span>
                                      </div>
                                    )}
                                  </div>
                                ) : (
                                  <span className="text-slate-400 italic text-[10px]">Belum tanda tangan</span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                {verifStatus === 'diverifikasi' ? (
                                  <div className="flex flex-col items-center">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-emerald-100 text-emerald-800 border border-emerald-300">
                                      <CheckCircle2 className="w-3 h-3 text-emerald-600" />
                                      Terverifikasi
                                    </span>
                                    {item.diverifikasiPada && (
                                      <span className="text-[9px] text-slate-400 mt-0.5 font-mono">
                                        {new Date(item.diverifikasiPada).toLocaleDateString('id-ID')}
                                      </span>
                                    )}
                                  </div>
                                ) : verifStatus === 'ditolak' ? (
                                  <div className="flex flex-col items-center">
                                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-rose-100 text-rose-800 border border-rose-300">
                                      <AlertCircle className="w-3 h-3 text-rose-600" />
                                      Perlu Revisi
                                    </span>
                                    {item.catatanAdmin && (
                                      <span className="text-[10px] text-rose-600 italic max-w-[130px] truncate mt-0.5" title={item.catatanAdmin}>
                                        "{item.catatanAdmin}"
                                      </span>
                                    )}
                                  </div>
                                ) : (
                                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-extrabold bg-amber-100 text-amber-800 border border-amber-300">
                                    <Clock className="w-3 h-3 text-amber-600" />
                                    Menunggu
                                  </span>
                                )}
                              </td>
                              <td className="p-3 text-center">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setSelectedJurnalDetail(item)}
                                    className="flex items-center gap-1 bg-blue-50 hover:bg-blue-100 text-blue-700 font-bold text-[11px] px-2.5 py-1 rounded-lg transition border border-blue-200 cursor-pointer shadow-2xs"
                                    title="Lihat detail lengkap jurnal kegiatan pelatih"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Detail</span>
                                  </button>
                                  {verifStatus !== 'diverifikasi' ? (
                                    <>
                                      <button
                                        onClick={() => handleVerifyAbsenPelatih(item)}
                                        className="flex items-center gap-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-[11px] px-2.5 py-1 rounded-lg transition shadow-2xs cursor-pointer"
                                        title="Verifikasi laporan kegiatan ini"
                                      >
                                        <CheckCircle2 className="w-3.5 h-3.5" />
                                        <span>Setujui</span>
                                      </button>
                                      <button
                                        onClick={() => handleOpenRejectModal(item)}
                                        className="flex items-center gap-1 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-[11px] px-2 py-1 rounded-lg transition border border-rose-200 cursor-pointer"
                                        title="Tolak atau minta revisi"
                                      >
                                        <XCircle className="w-3.5 h-3.5" />
                                        <span>Revisi</span>
                                      </button>
                                    </>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => handleRevokeVerifyAbsenPelatih(item)}
                                      className="text-[10px] font-semibold text-slate-500 hover:text-slate-800 underline cursor-pointer"
                                      title="Batalkan status verifikasi laporan ini"
                                    >
                                      Batalkan
                                    </button>
                                  )}
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteAbsenPelatih(item)}
                                    className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg transition border border-rose-200 cursor-pointer"
                                    title="Hapus jurnal pelatih ini"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* Sub-view 3: Assistant Attendance Table */}
            {absensiSubTab === 'asisten' && (
              <div className="border border-slate-200 rounded-2xl overflow-hidden shadow-2xs">
                {filteredAbsenAsisten.length === 0 ? (
                  <div className="p-8 text-center text-slate-500 bg-white">
                    <UserCheck className="w-10 h-10 text-slate-300 mx-auto mb-2" />
                    <p className="text-xs font-bold text-slate-700">Belum ada rekaman log asisten pelatih.</p>
                  </div>
                ) : (
                  <div className="overflow-x-auto max-h-[550px]">
                    <table className="w-full text-left text-xs bg-white">
                      <thead className="bg-slate-100 text-slate-700 font-extrabold uppercase text-[10px] tracking-wider sticky top-0 border-b border-slate-200">
                        <tr>
                          <th className="p-3 text-center w-12">No</th>
                          <th className="p-3">Asisten Pelatih</th>
                          <th className="p-3">Hari & Tanggal</th>
                          <th className="p-3">Sekolah & Divisi</th>
                          <th className="p-3 text-center">Waktu</th>
                          <th className="p-3 text-center">Status</th>
                          <th className="p-3">Kegiatan Pendampingan</th>
                          <th className="p-3 text-center">Foto</th>
                          <th className="p-3 text-center">Paraf</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200">
                        {filteredAbsenAsisten.map((item, idx) => (
                          <tr key={item.id} className="hover:bg-slate-50/80 transition">
                            <td className="p-3 text-center font-medium text-slate-500">{idx + 1}</td>
                            <td className="p-3 font-bold text-slate-900">{item.asistenName}</td>
                            <td className="p-3 font-medium text-slate-700">{item.hariTanggalFormat || item.tanggal}</td>
                            <td className="p-3 font-semibold text-emerald-800">
                              {item.sekolahNama}
                              {item.divisiBinaan && (
                                <span className="block text-[10px] text-teal-600 font-normal">
                                  Divisi: {item.divisiBinaan}
                                </span>
                              )}
                            </td>
                            <td className="p-3 text-center text-slate-600 font-mono text-[11px]">{item.jamMulai} - {item.jamSelesai}</td>
                            <td className="p-3 text-center">
                              <span className={`inline-block px-2 py-0.5 rounded text-[10px] font-bold ${
                                item.statusKehadiran === 'Hadir' ? 'bg-emerald-100 text-emerald-800' : 'bg-amber-100 text-amber-800'
                              }`}>
                                {item.statusKehadiran}
                              </span>
                            </td>
                            <td className="p-3 text-slate-700 max-w-xs truncate" title={item.kegiatanPendampingan}>
                              {item.kegiatanPendampingan || '-'}
                            </td>
                            <td className="p-3 text-center">
                              {item.fotoDokumentasiUrl ? (
                                <button
                                  onClick={() => setPreviewPhotoUrl(item.fotoDokumentasiUrl || null)}
                                  className="text-emerald-700 font-bold hover:underline inline-flex items-center gap-1 cursor-pointer"
                                >
                                  <Camera className="w-3.5 h-3.5" />
                                  <span>Lihat</span>
                                </button>
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                            <td className="p-3 text-center">
                              {item.parafAsistenUrl ? (
                                <img src={item.parafAsistenUrl} alt="Paraf" className="h-6 max-w-[50px] object-contain mx-auto" />
                              ) : (
                                <span className="text-slate-400">-</span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* TAB AUDIT PRESENSI (EVALUASI KEHADIRAN TERENDAH TIAP SEKOLAH) */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            <AuditPresensi
              sekolahList={sekolahList}
              anggotaList={anggotaList}
              absenSiswaList={absenSiswaList}
              usersList={usersList}
            />
          </div>
        )}

        {/* TAB 4: REKAP NILAI SISWA (PENILAIAN ANGGOTA & RAPORT) */}
        {activeTab === 'penilaian' && (
          <div className="space-y-4">
            <PenilaianAnggota
              sekolahList={sekolahList}
              selectedSekolahId={sekolahList[0]?.id || ''}
              anggotaList={anggotaList}
              absenSiswaList={absenSiswaList}
              absenPelatihList={absenPelatihList}
              usersList={usersList}
            />
          </div>
        )}

        {/* TAB 5: CETAK LAPORAN RESMI (REKAP PDF / WORD / EXCEL) */}
        {activeTab === 'laporan' && (
          <div className="space-y-4">
            <RekapPdf
              sekolahList={sekolahList}
              selectedSekolahId={sekolahList[0]?.id || ''}
              absenPelatihList={absenPelatihList}
              absenAsistenList={absenAsistenList}
              anggotaList={anggotaList}
              absenSiswaList={absenSiswaList}
              eventsList={eventsList}
              usersList={usersList}
              activeTahunAjaran={activeTahunAjaran}
            />
          </div>
        )}

        {/* TAB 6: STATISTIK KEHADIRAN */}
        {activeTab === 'statistik' && (
          <div className="space-y-4">
            <StatistikKehadiran
              sekolahList={sekolahList}
              divisiList={divisiList}
              anggotaList={anggotaList}
              absenSiswaList={absenSiswaList}
              absenPelatihList={absenPelatihList}
            />
          </div>
        )}

        {/* TAB 7: EVENT MANAGER */}
        {activeTab === 'event' && (
          <div className="space-y-4">
            <EventManager
              sekolahList={sekolahList}
              selectedSekolahId=""
              eventsList={eventsList}
              onDataChanged={onDataChanged}
              activeTahunAjaran={activeTahunAjaran}
            />
          </div>
        )}

        {/* TAB 8: DOKUMENTASI GALERI */}
        {activeTab === 'dokumentasi' && (
          <div className="space-y-4">
            <DokumentasiGaleri
              absenPelatihList={absenPelatihList}
              eventsList={eventsList}
              sekolahList={sekolahList}
              usersList={usersList}
              canDelete={true}
              onDeletePhoto={handleDeleteGalleryPhoto}
            />
          </div>
        )}
        </div>

      {/* Modal Add/Edit User (Coach or Assistant) */}
      {isModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-xl overflow-hidden border border-slate-200">
            <div className="bg-slate-900 text-white p-4 flex items-center justify-between">
              <h3 className="font-bold text-sm flex items-center gap-2">
                <Users className="w-4 h-4 text-blue-400" />
                {editingId
                  ? 'Edit Data User'
                  : role === 'asisten_pelatih'
                  ? 'Tambah Asisten Pelatih'
                  : role === 'pembina'
                  ? 'Tambah Akun Pembina'
                  : 'Tambah Coach (Pelatih) Baru'}
              </h3>
              <button onClick={() => setIsModalOpen(false)} className="text-slate-400 hover:text-white cursor-pointer">✕</button>
            </div>

            <form onSubmit={handleSaveUser} className="p-4 space-y-3">
              {userFormError && (
                <div className="p-2.5 bg-rose-50 border border-rose-200 rounded-xl text-xs font-semibold text-rose-700 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{userFormError}</span>
                </div>
              )}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Peran Akun / Role</label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as UserRole)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-900 focus:ring-2 focus:ring-blue-500 focus:outline-none"
                >
                  <option value="pelatih">Coach (Pelatih)</option>
                  <option value="asisten_pelatih">Asisten Pelatih</option>
                  <option value="pembina">Pembina Ekstrakurikuler</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Nama Lengkap & Gelar <span className="text-rose-500">*</span></label>
                <input
                  type="text"
                  required
                  placeholder="Contoh: Hendra Pratama, S.Pd"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">Spesialisasi / Keahlian</label>
                <input
                  type="text"
                  placeholder="Contoh: Brass & Display Drill / Percussion"
                  value={specialty}
                  onChange={(e) => setSpecialty(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Username Login <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    required
                    placeholder="coach"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">Password <span className="text-rose-500">*</span></label>
                  <input
                    type="text"
                    required
                    placeholder="coach123"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">NIP (Nomor Induk Pegawai) - Opsional</label>
                <input
                  type="text"
                  placeholder="198904122015021004"
                  value={nip}
                  onChange={(e) => setNip(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">No. HP / WhatsApp</label>
                <input
                  type="text"
                  placeholder="Contoh: 081298765432"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {role === 'pembina' && (
                <div className="p-3 bg-violet-50/70 border border-violet-200 rounded-xl space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-xs font-bold text-violet-950">
                      Penugasan Sekolah Pembina
                    </label>
                    <span className="text-[10px] font-bold text-violet-700 bg-violet-100 px-2 py-0.5 rounded-full border border-violet-200">
                      {assignedPembinaSchoolIds.length} Sekolah
                    </span>
                  </div>
                  <p className="text-[10.5px] text-violet-800 leading-relaxed">
                    Pilih sekolah yang dapat dipantau rekap kehadirannya dan ditandatangani dokumen nilainya oleh Pembina ini.
                  </p>
                  {sekolahList.length === 0 ? (
                    <p className="text-[11px] text-slate-500 italic">Belum ada sekolah terdaftar.</p>
                  ) : (
                    <div className="space-y-1.5 max-h-36 overflow-y-auto pt-1">
                      {sekolahList.map(sch => {
                        const checked = assignedPembinaSchoolIds.includes(sch.id);
                        return (
                          <label
                            key={sch.id}
                            className={`flex items-center gap-2 p-2 rounded-lg border text-xs cursor-pointer transition ${
                              checked
                                ? 'bg-violet-100/80 border-violet-300 text-violet-950 font-semibold'
                                : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => handleTogglePembinaSchool(sch.id)}
                              className="rounded text-violet-600 focus:ring-violet-500 w-4 h-4 cursor-pointer"
                            />
                            <span className="truncate">{sch.namaSekolah}</span>
                          </label>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}

              <div className="flex gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsModalOpen(false)}
                  className="flex-1 py-2 text-xs font-semibold text-slate-600 bg-slate-100 rounded-xl hover:bg-slate-200 transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className={`flex-1 py-2 text-xs font-bold text-white rounded-xl shadow-xs transition cursor-pointer ${
                    role === 'pembina'
                      ? 'bg-violet-600 hover:bg-violet-700'
                      : role === 'asisten_pelatih'
                      ? 'bg-emerald-600 hover:bg-emerald-700'
                      : 'bg-blue-600 hover:bg-blue-700'
                  }`}
                >
                  Simpan Akun
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Photo Preview Modal for Admin */}
      {previewPhotoUrl && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4"
          onClick={() => setPreviewPhotoUrl(null)}
        >
          <div className="max-w-xl w-full bg-white rounded-2xl overflow-hidden shadow-2xl p-2" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between p-3 border-b border-slate-100">
              <span className="text-xs font-bold text-slate-800">Foto Bukti Dokumentasi</span>
              <button onClick={() => setPreviewPhotoUrl(null)} className="text-slate-400 hover:text-slate-700 cursor-pointer">
                <XCircle className="w-5 h-5" />
              </button>
            </div>
            <div className="p-2">
              <img src={previewPhotoUrl} alt="Bukti Foto" className="w-full max-h-[70vh] object-contain rounded-xl" />
            </div>
          </div>
        </div>
      )}

      {/* Modal Edit Presensi Anggota */}
      {isEditAbsenModalOpen && editingAbsenEntry && (
        <div className="fixed inset-0 z-50 bg-slate-950/75 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 animate-scale-up">
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-800 rounded-xl">
                  <Edit2 className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base">Edit Presensi Anggota</h3>
                  <p className="text-xs text-slate-400">Koreksi status dan rincian kehadiran</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => { setIsEditAbsenModalOpen(false); setEditingAbsenEntry(null); }}
                className="text-white/80 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditedAbsen} className="p-5 space-y-4">
              {/* Info Anggota */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl space-y-1">
                <span className="text-[10px] font-black uppercase tracking-wider text-slate-400">Identitas Anggota</span>
                <p className="text-sm font-extrabold text-slate-900">
                  {formatNamaKapital(anggotaList.find(a => a.id === editingAbsenEntry.anggotaId)?.nama || 'Anggota')}
                </p>
                <p className="text-xs text-slate-600 font-medium">
                  {sekolahList.find(s => s.id === editingAbsenEntry.sekolahId)?.namaSekolah || '-'} • Divisi {anggotaList.find(a => a.id === editingAbsenEntry.anggotaId)?.divisiNama || 'Umum'}
                </p>
              </div>

              {/* Status Kehadiran Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Status Kehadiran:</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['Hadir', 'Izin', 'Sakit', 'Alfa'] as const).map(status => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setEditStatus(status)}
                      className={`py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer border ${
                        editStatus === status
                          ? status === 'Hadir'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : status === 'Izin'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                            : status === 'Sakit'
                            ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                            : 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bulan Laporan */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Bulan Presensi:</label>
                <select
                  value={editBulan}
                  onChange={(e) => setEditBulan(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  {BULAN_OPTIONS.map(m => (
                    <option key={m} value={m}>{m} {m === getCurrentMonthName() ? '★ (Bulan Berjalan)' : ''}</option>
                  ))}
                </select>
              </div>

              {/* Kolom / Sesi Pertemuan */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pertemuan / Sesi:</label>
                  <select
                    value={editKolomIndex}
                    onChange={(e) => setEditKolomIndex(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={1}>Minggu 1 (Kolom 1)</option>
                    <option value={2}>Minggu 2 (Kolom 2)</option>
                    <option value={3}>Minggu 3 (Kolom 3)</option>
                    <option value={4}>Minggu 4 (Kolom 4)</option>
                    <option value={5}>Minggu 5 (Kolom 5)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Kegiatan:</label>
                  <input
                    type="date"
                    value={editTanggal}
                    onChange={(e) => setEditTanggal(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => { setIsEditAbsenModalOpen(false); setEditingAbsenEntry(null); }}
                  className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan Perubahan</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Reset Absensi Anggota */}
      {isResetAbsenModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 animate-scale-up">
            <div className="bg-rose-700 text-white p-4 sm:p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-rose-800 rounded-xl">
                  <RotateCcw className="w-4 h-4 text-white" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base">Reset Data Absensi</h3>
                  <p className="text-xs text-rose-100">Hapus atau kosongkan rekaman kehadiran anggota</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsResetAbsenModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-2xl flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                <p className="text-xs text-rose-800 leading-relaxed font-medium">
                  <b>Peringatan:</b> Tindakan reset ini akan menghapus data presensi secara permanen dari penyimpanan lokal dan sinkronisasi cloud.
                </p>
              </div>

              {/* Radio Scope */}
              <div className="space-y-2.5">
                <label className="block text-xs font-bold text-slate-800">Pilih Cakupan Reset:</label>
                
                <label className={`block p-3 rounded-2xl border cursor-pointer transition ${
                  resetScope === 'filtered' ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}>
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="resetScope"
                      checked={resetScope === 'filtered'}
                      onChange={() => setResetScope('filtered')}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span className="text-xs font-extrabold text-slate-900">Reset Sesuai Filter Saat Ini</span>
                  </div>
                  <div className="mt-1.5 ml-5 text-[11px] text-slate-600 space-y-0.5">
                    <p>• Sekolah: <b>{filterAbsenSekolah === 'all' ? 'Semua Sekolah' : (sekolahList.find(s => s.id === filterAbsenSekolah)?.namaSekolah || '-')}</b></p>
                    <p>• Bulan: <b>{filterAbsenBulan === 'all' ? 'Semua Bulan' : filterAbsenBulan}</b></p>
                    <p className="text-rose-600 font-bold mt-1">
                      Data yang akan dihapus: {filteredAbsenSiswa.length} presensi
                    </p>
                  </div>
                </label>

                <label className={`block p-3 rounded-2xl border cursor-pointer transition ${
                  resetScope === 'all' ? 'border-rose-500 bg-rose-50/50' : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}>
                  <div className="flex items-center gap-2">
                    <input
                      type="radio"
                      name="resetScope"
                      checked={resetScope === 'all'}
                      onChange={() => setResetScope('all')}
                      className="text-rose-600 focus:ring-rose-500"
                    />
                    <span className="text-xs font-extrabold text-slate-900">Reset Seluruh Presensi Anggota</span>
                  </div>
                  <p className="mt-1 ml-5 text-[11px] text-rose-600 font-bold">
                    Akan menghapus seluruh {absenSiswaList.length} data presensi siswa di semua sekolah!
                  </p>
                </label>
              </div>

              {/* Confirmation text if all */}
              {resetScope === 'all' && (
                <div className="p-3 bg-slate-100 rounded-xl space-y-1.5">
                  <label className="block text-[11px] font-bold text-slate-700">
                    Ketik kata <span className="text-rose-600 font-mono font-black">RESET</span> untuk konfirmasi:
                  </label>
                  <input
                    type="text"
                    value={resetConfirmText}
                    onChange={(e) => setResetConfirmText(e.target.value)}
                    placeholder="Ketik RESET disini..."
                    className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-bold text-slate-900 focus:ring-2 focus:ring-rose-500"
                  />
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsResetAbsenModalOpen(false)}
                  className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={handleExecuteReset}
                  disabled={resetScope === 'all' && resetConfirmText.trim().toUpperCase() !== 'RESET'}
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 disabled:bg-slate-300 disabled:text-slate-500 rounded-xl shadow-md transition cursor-pointer"
                >
                  Konfirmasi Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal Catat Presensi Manual */}
      {isAddAbsenModalOpen && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl overflow-hidden border border-slate-200 animate-scale-up">
            <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-800 rounded-xl">
                  <PlusCircle className="w-4 h-4 text-blue-400" />
                </div>
                <div>
                  <h3 className="font-bold text-sm sm:text-base">Catat Presensi Anggota</h3>
                  <p className="text-xs text-slate-400">Tambah kehadiran manual siswa</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddAbsenModalOpen(false)}
                className="text-white/80 hover:text-white p-1 rounded-lg cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveNewAbsen} className="p-5 space-y-4">
              {/* Pilih Sekolah */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Pilih Sekolah:</label>
                <select
                  value={addSekolahId}
                  onChange={(e) => handleAddSekolahChange(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                  required
                >
                  {sekolahList.map(s => (
                    <option key={s.id} value={s.id}>{s.namaSekolah}</option>
                  ))}
                </select>
              </div>

              {/* Pilih Anggota dengan Pencarian */}
              {(() => {
                const schoolMembers = anggotaList.filter(a => a.sekolahId === addSekolahId);
                const query = addAnggotaSearch.trim().toLowerCase();
                const filteredMembers = query
                  ? schoolMembers.filter(a =>
                      a.nama.toLowerCase().includes(query) ||
                      (a.divisiNama || '').toLowerCase().includes(query) ||
                      (a.kelas || '').toLowerCase().includes(query)
                    )
                  : schoolMembers;

                return (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <label className="block text-xs font-bold text-slate-700">Pilih Anggota Siswa:</label>
                      {schoolMembers.length > 0 && (
                        <span className="text-[10px] font-semibold text-slate-500 tabular-nums">
                          {filteredMembers.length}/{schoolMembers.length} siswa
                        </span>
                      )}
                    </div>
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                      <input
                        type="text"
                        value={addAnggotaSearch}
                        onChange={(e) => {
                          const val = e.target.value;
                          setAddAnggotaSearch(val);
                          const q = val.trim().toLowerCase();
                          const nextMatches = q
                            ? schoolMembers.filter(a =>
                                a.nama.toLowerCase().includes(q) ||
                                (a.divisiNama || '').toLowerCase().includes(q) ||
                                (a.kelas || '').toLowerCase().includes(q)
                              )
                            : schoolMembers;
                          if (nextMatches.length > 0 && !nextMatches.some(a => a.id === addAnggotaId)) {
                            setAddAnggotaId(nextMatches[0].id);
                          } else if (nextMatches.length === 0) {
                            setAddAnggotaId('');
                          }
                        }}
                        placeholder="Cari nama siswa, kelas, atau divisi..."
                        className="w-full pl-8 pr-8 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 placeholder:text-slate-400 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                      />
                      {addAnggotaSearch && (
                        <button
                          type="button"
                          onClick={() => {
                            setAddAnggotaSearch('');
                            if (!addAnggotaId && schoolMembers.length > 0) {
                              setAddAnggotaId(schoolMembers[0].id);
                            }
                          }}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-slate-400 hover:text-slate-700 rounded-full hover:bg-slate-200 transition cursor-pointer"
                          title="Reset pencarian"
                          aria-label="Reset pencarian"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                    <select
                      value={addAnggotaId}
                      onChange={(e) => setAddAnggotaId(e.target.value)}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                      required
                    >
                      <option value="">
                        {filteredMembers.length === 0
                          ? '-- Tidak ada siswa yang cocok --'
                          : '-- Pilih Nama Siswa --'}
                      </option>
                      {filteredMembers.map(a => (
                        <option key={a.id} value={a.id}>
                          {formatNamaKapital(a.nama)} ({a.divisiNama || 'Umum'} - {a.kelas || '-'})
                        </option>
                      ))}
                    </select>
                  </div>
                );
              })()}

              {/* Status Kehadiran Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1.5">Status Kehadiran:</label>
                <div className="grid grid-cols-4 gap-2">
                  {(['Hadir', 'Izin', 'Sakit', 'Alfa'] as const).map(status => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setAddStatus(status)}
                      className={`py-2 px-3 rounded-xl text-xs font-black transition cursor-pointer border ${
                        addStatus === status
                          ? status === 'Hadir'
                            ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                            : status === 'Izin'
                            ? 'bg-blue-600 text-white border-blue-600 shadow-sm'
                            : status === 'Sakit'
                            ? 'bg-amber-600 text-white border-amber-600 shadow-sm'
                            : 'bg-rose-600 text-white border-rose-600 shadow-sm'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              {/* Bulan Laporan */}
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Bulan Presensi:</label>
                <select
                  value={addBulan}
                  onChange={(e) => setAddBulan(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                >
                  {BULAN_OPTIONS.map(m => (
                    <option key={m} value={m}>{m} {m === getCurrentMonthName() ? '★ (Bulan Berjalan)' : ''}</option>
                  ))}
                </select>
              </div>

              {/* Kolom / Sesi Pertemuan */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Pertemuan / Sesi:</label>
                  <select
                    value={addKolomIndex}
                    onChange={(e) => setAddKolomIndex(Number(e.target.value))}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                  >
                    <option value={1}>Minggu 1 (Kolom 1)</option>
                    <option value={2}>Minggu 2 (Kolom 2)</option>
                    <option value={3}>Minggu 3 (Kolom 3)</option>
                    <option value={4}>Minggu 4 (Kolom 4)</option>
                    <option value={5}>Minggu 5 (Kolom 5)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Tanggal Kegiatan:</label>
                  <input
                    type="date"
                    value={addTanggal}
                    onChange={(e) => setAddTanggal(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>

              {/* Actions */}
              <div className="flex gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setIsAddAbsenModalOpen(false)}
                  className="flex-1 py-2.5 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2.5 text-xs font-bold text-white bg-blue-600 hover:bg-blue-700 rounded-xl shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <Save className="w-4 h-4" />
                  <span>Simpan Presensi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Penolakan / Permintaan Revisi Laporan Kegiatan Pelatih */}
      {rejectingAbsenItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs animate-fade-in">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden">
            <div className="p-4 bg-rose-600 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <AlertCircle className="w-5 h-5 text-rose-200" />
                <h3 className="font-black text-sm">Minta Revisi / Tolak Laporan Pelatih</h3>
              </div>
              <button
                type="button"
                onClick={() => setRejectingAbsenItem(null)}
                className="text-rose-100 hover:text-white p-1 rounded-lg hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReject} className="p-4 space-y-3.5">
              <div className="bg-rose-50 border border-rose-200 p-3 rounded-xl text-xs space-y-1">
                <p className="font-bold text-rose-900">
                  {rejectingAbsenItem.hariTanggalFormat || rejectingAbsenItem.tanggal}
                </p>
                <p className="text-slate-700">
                  Materi: <span className="font-semibold">{rejectingAbsenItem.materiPokok}</span>
                </p>
                <p className="text-slate-500 text-[11px]">
                  Berikan catatan mengapa laporan latihan ini ditolak atau bagian mana yang perlu diperbaiki oleh pelatih.
                </p>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Catatan Revisi dari Admin: <span className="text-rose-500">*</span>
                </label>
                <textarea
                  required
                  rows={3}
                  placeholder="Contoh: Foto dokumentasi kurang jelas, mohon upload foto latihan yang menampilkan barisan peserta..."
                  value={revisiNote}
                  onChange={(e) => setRevisiNote(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:ring-2 focus:ring-rose-500 focus:outline-none"
                />
              </div>

              <div className="flex gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setRejectingAbsenItem(null)}
                  className="flex-1 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl transition cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="flex-1 py-2 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl shadow-md transition cursor-pointer flex items-center justify-center gap-1.5"
                >
                  <AlertCircle className="w-4 h-4" />
                  <span>Kirim Permintaan Revisi</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal Detail Jurnal Kegiatan Pelatih */}
      {selectedJurnalDetail && (() => {
        const coach1 = usersList.find(u => u.id === selectedJurnalDetail.pelatihId);
        const coach2 = selectedJurnalDetail.pelatih2Id ? usersList.find(u => u.id === selectedJurnalDetail.pelatih2Id) : null;
        const school = sekolahList.find(s => s.id === selectedJurnalDetail.sekolahId);
        const verifStatus = selectedJurnalDetail.statusVerifikasiAdmin || 'menunggu';

        return (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/75 backdrop-blur-xs animate-fade-in overflow-y-auto">
            <div className="bg-white w-full max-w-2xl rounded-2xl shadow-2xl border border-slate-200 overflow-hidden my-auto max-h-[92vh] flex flex-col">
              {/* Modal Header */}
              <div className="px-5 py-4 bg-slate-900 text-white flex items-center justify-between shrink-0">
                <div className="flex items-center gap-2.5">
                  <div className="p-2 bg-slate-800 rounded-xl text-blue-400">
                    <ClipboardList className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="font-bold text-base tracking-tight">Detail Jurnal Kegiatan Pelatih</h3>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {school?.namaSekolah || 'Sekolah'} · {selectedJurnalDetail.hariTanggalFormat || selectedJurnalDetail.tanggal}
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {verifStatus === 'diverifikasi' ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-emerald-500 text-white shadow-xs">
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Terverifikasi
                    </span>
                  ) : verifStatus === 'ditolak' ? (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-rose-500 text-white shadow-xs">
                      <AlertCircle className="w-3.5 h-3.5" />
                      Perlu Revisi
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black bg-amber-400 text-slate-950 shadow-xs">
                      <Clock className="w-3.5 h-3.5" />
                      Menunggu Verifikasi
                    </span>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedJurnalDetail(null)}
                    className="text-slate-300 hover:text-white p-1.5 rounded-lg hover:bg-white/10 transition cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              {/* Modal Body */}
              <div className="p-5 space-y-4 overflow-y-auto flex-1 text-slate-800">
                {/* 1. Informasi Waktu & Sekolah */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 p-3.5 rounded-xl border border-slate-200 text-xs">
                  <div className="flex items-start gap-2.5">
                    <School className="w-4 h-4 text-blue-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Sekolah</span>
                      <span className="font-bold text-slate-900 text-sm">{school?.namaSekolah || '-'}</span>
                      <span className="text-[11px] text-slate-500 block">{school?.alamat || 'Kabupaten Bogor'}</span>
                    </div>
                  </div>

                  <div className="flex items-start gap-2.5">
                    <Calendar className="w-4 h-4 text-indigo-600 mt-0.5 shrink-0" />
                    <div>
                      <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block">Waktu Latihan</span>
                      <span className="font-bold text-slate-900">{selectedJurnalDetail.hariTanggalFormat || selectedJurnalDetail.tanggal}</span>
                      <span className="text-[11px] font-mono font-semibold text-indigo-700 block mt-0.5">
                        Pukul {selectedJurnalDetail.jamMulai} s/d {selectedJurnalDetail.jamSelesai} WIB
                      </span>
                    </div>
                  </div>
                </div>

                {/* 2. Pelatih & Tanda Tangan Input */}
                <div>
                  <h4 className="text-xs font-bold text-slate-700 uppercase tracking-wider mb-2 flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-blue-600" />
                    Tim Pelatih & Tanda Tangan (Paraf Asli Yang Diinput)
                  </h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {/* Pelatih 1 */}
                    <div className="p-3 bg-blue-50/70 border border-blue-200 rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-blue-700 bg-blue-100 px-2 py-0.5 rounded-full">
                          Pelatih 1
                        </span>
                        <span className="text-[10px] text-slate-500">@{coach1?.username || 'pelatih'}</span>
                      </div>
                      <div>
                        <div className="font-bold text-slate-900 text-sm">
                          {coach1?.name || selectedJurnalDetail.pelatihNama || 'Pelatih 1'}
                        </div>
                        <div className="text-[11px] text-slate-600 font-mono">
                          {coach1?.nip ? `NIP. ${coach1.nip}` : 'Pelatih Marching Band'}
                        </div>
                      </div>

                      <div className="bg-white p-2 rounded-lg border border-blue-200 text-center">
                        <span className="text-[9px] font-semibold text-slate-400 block mb-1">Paraf / Tanda Tangan Asli:</span>
                        {selectedJurnalDetail.parafPelatihUrl ? (
                          <div className="h-16 flex items-center justify-center">
                            <img
                              src={selectedJurnalDetail.parafPelatihUrl}
                              alt="TTD Pelatih 1"
                              className="h-14 max-w-[150px] object-contain mx-auto"
                            />
                          </div>
                        ) : (
                          <div className="h-16 flex items-center justify-center text-xs text-slate-400 italic">
                            Belum ada paraf
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Pelatih 2 jika ada */}
                    {selectedJurnalDetail.pelatih2Nama || selectedJurnalDetail.parafPelatih2Url ? (
                      <div className="p-3 bg-indigo-50/70 border border-indigo-200 rounded-xl space-y-2">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-100 px-2 py-0.5 rounded-full">
                            Pelatih 2 (Kolaborator)
                          </span>
                          <span className="text-[10px] text-slate-500">@{coach2?.username || 'kolaborator'}</span>
                        </div>
                        <div>
                          <div className="font-bold text-slate-900 text-sm">
                            {coach2?.name || selectedJurnalDetail.pelatih2Nama || 'Pelatih 2'}
                          </div>
                          <div className="text-[11px] text-slate-600 font-mono">
                            {coach2?.nip ? `NIP. ${coach2.nip}` : 'Pelatih Pendamping'}
                          </div>
                        </div>

                        <div className="bg-white p-2 rounded-lg border border-indigo-200 text-center">
                          <span className="text-[9px] font-semibold text-slate-400 block mb-1">Paraf / Tanda Tangan Asli:</span>
                          {selectedJurnalDetail.parafPelatih2Url ? (
                            <div className="h-16 flex items-center justify-center">
                              <img
                                src={selectedJurnalDetail.parafPelatih2Url}
                                alt="TTD Pelatih 2"
                                className="h-14 max-w-[150px] object-contain mx-auto"
                              />
                            </div>
                          ) : (
                            <div className="h-16 flex items-center justify-center text-xs text-slate-400 italic">
                              Belum ada paraf
                            </div>
                          )}
                        </div>
                      </div>
                    ) : (
                      <div className="p-3 bg-slate-50 border border-dashed border-slate-200 rounded-xl flex items-center justify-center text-xs text-slate-400 italic text-center">
                        Tidak ada pelatih kolaborator pada pertemuan ini (Pelatih Tunggal).
                      </div>
                    )}
                  </div>
                </div>

                {/* 3. Materi Pokok & Capaian */}
                <div className="space-y-3">
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      Materi Pokok / Agenda Latihan
                    </span>
                    <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl text-xs sm:text-sm font-medium text-slate-800 leading-relaxed whitespace-pre-wrap">
                      {selectedJurnalDetail.materiPokok || '-'}
                    </div>
                  </div>

                  <div>
                    <div className="flex items-center justify-between text-xs mb-1 font-bold">
                      <span className="text-slate-600">Tingkat Capaian Target Materi:</span>
                      <span className="text-emerald-700 text-sm font-extrabold">{selectedJurnalDetail.pencapaianPercent || 0}%</span>
                    </div>
                    <div className="w-full bg-slate-200 rounded-full h-2.5 overflow-hidden">
                      <div
                        className="bg-emerald-600 h-2.5 rounded-full transition-all duration-300"
                        style={{ width: `${Math.min(100, Math.max(0, selectedJurnalDetail.pencapaianPercent || 0))}%` }}
                      ></div>
                    </div>
                  </div>
                </div>

                {/* 4. Catatan / Evaluasi */}
                {selectedJurnalDetail.catatan && (
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1">
                      Catatan & Evaluasi Latihan dari Pelatih
                    </span>
                    <div className="p-3 bg-amber-50/70 border border-amber-200 rounded-xl text-xs text-amber-950 font-medium italic leading-relaxed">
                      "{selectedJurnalDetail.catatan}"
                    </div>
                  </div>
                )}

                {/* 5. Foto Dokumentasi Kegiatan */}
                {selectedJurnalDetail.fotoDokumentasiUrl && (
                  <div>
                    <span className="text-[10px] font-bold text-slate-500 uppercase tracking-wider block mb-1.5">
                      Foto Bukti Dokumentasi Kegiatan Latihan
                    </span>
                    <div className="border border-slate-200 rounded-xl overflow-hidden bg-slate-950/5 p-1 text-center">
                      <img
                        src={selectedJurnalDetail.fotoDokumentasiUrl}
                        alt="Dokumentasi Latihan"
                        className="max-h-64 mx-auto object-contain rounded-lg cursor-pointer hover:opacity-95 transition"
                        onClick={() => setPreviewPhotoUrl(selectedJurnalDetail.fotoDokumentasiUrl)}
                        title="Klik untuk melihat foto ukuran penuh"
                      />
                      <span className="text-[10px] text-slate-400 block mt-1">
                        Klik gambar untuk memperbesar resolusi penuh
                      </span>
                    </div>
                  </div>
                )}

                {/* 6. Catatan Revisi Admin jika ada */}
                {selectedJurnalDetail.catatanAdmin && (
                  <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1">
                    <span className="text-[10px] font-bold text-rose-700 uppercase tracking-wider flex items-center gap-1">
                      <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                      Catatan Permintaan Revisi Admin:
                    </span>
                    <p className="text-xs text-rose-950 font-medium">
                      "{selectedJurnalDetail.catatanAdmin}"
                    </p>
                  </div>
                )}
              </div>

              {/* Modal Footer Actions */}
              <div className="p-4 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-2">
                  {verifStatus !== 'diverifikasi' ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          handleVerifyAbsenPelatih(selectedJurnalDetail);
                          setSelectedJurnalDetail(prev => prev ? { ...prev, statusVerifikasiAdmin: 'diverifikasi', diverifikasiOleh: 'Admin' } : null);
                        }}
                        className="flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-3.5 py-2 rounded-xl transition shadow-md cursor-pointer"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Setujui Laporan Ini</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const target = selectedJurnalDetail;
                          setSelectedJurnalDetail(null);
                          handleOpenRejectModal(target);
                        }}
                        className="flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs px-3 py-2 rounded-xl transition border border-rose-200 cursor-pointer"
                      >
                        <XCircle className="w-4 h-4" />
                        <span>Minta Revisi</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        handleRevokeVerifyAbsenPelatih(selectedJurnalDetail);
                        setSelectedJurnalDetail(prev => prev ? { ...prev, statusVerifikasiAdmin: 'menunggu' } : null);
                      }}
                      className="text-xs font-semibold text-slate-600 hover:text-slate-900 underline cursor-pointer px-2"
                    >
                      Batalkan Status Verifikasi
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => handleDeleteAbsenPelatih(selectedJurnalDetail)}
                    className="flex items-center gap-1.5 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold text-xs px-3 py-2 rounded-xl transition border border-rose-200 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Hapus Jurnal</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedJurnalDetail(null)}
                    className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-bold rounded-xl transition cursor-pointer"
                  >
                    Tutup
                  </button>
                </div>
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
