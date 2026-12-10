export type UserRole = 'admin' | 'pelatih' | 'asisten_pelatih' | 'pembina';

export interface PembinaSignatureRecord {
  schoolId: string;
  semester: 'Ganjil' | 'Genap';
  tahunAjaran: string;
  signatureUrl: string;
  signedByUserId: string;
  signedByName: string;
  signedByNip?: string;
  signedAt: string;
}

export interface User {
  id: string;
  name: string;
  username: string;
  password?: string;
  role: UserRole;
  nip?: string;
  phone?: string;
  specialty?: string;
  active: boolean;
  avatarUrl?: string;
}

export interface Sekolah {
  id: string;
  pelatihId: string; // Pelatih Utama / Koordinator
  pelatihIds?: string[]; // Tim Pelatih Kolaborator (termasuk Pelatih Utama & Pelatih Mitra)
  pembinaIds?: string[]; // Pembina Ekstrakurikuler yang ditugaskan oleh Admin
  namaSekolah: string;
  kepalaSekolah: string;
  nipKepalaSekolah?: string;
  tahunAjaran: string; // e.g. "2024/2025"
  alamat?: string;
}

// Helper: Cek apakah user adalah pelatih (utama atau kolaborator) di sekolah tersebut
export function isSchoolCoach(school: Sekolah | undefined | null, coachId: string | undefined | null): boolean {
  if (!school || !coachId) return false;
  if (school.pelatihId === coachId) return true;
  if (Array.isArray(school.pelatihIds) && school.pelatihIds.includes(coachId)) return true;
  return false;
}

// Helper: Ambil seluruh ID pelatih di sekolah tersebut
export function getSchoolCoachIds(school: Sekolah | undefined | null): string[] {
  if (!school) return [];
  const set = new Set<string>();
  if (school.pelatihId) set.add(school.pelatihId);
  if (Array.isArray(school.pelatihIds)) {
    school.pelatihIds.forEach(id => {
      if (id) set.add(id);
    });
  }
  return Array.from(set);
}

// Helper: Cek apakah user pembina ditugaskan ke sekolah tersebut oleh Admin
export function isSchoolPembina(school: Sekolah | undefined | null, pembinaId: string | undefined | null): boolean {
  if (!school || !pembinaId) return false;
  return Array.isArray(school.pembinaIds) && school.pembinaIds.includes(pembinaId);
}

// Helper: Ambil seluruh ID pembina yang ditugaskan di sekolah tersebut
export function getSchoolPembinaIds(school: Sekolah | undefined | null): string[] {
  if (!school || !Array.isArray(school.pembinaIds)) return [];
  return Array.from(new Set(school.pembinaIds.filter(Boolean)));
}

export interface Divisi {
  id: string;
  pelatihId: string;
  sekolahId?: string;
  namaDivisi: string;
  deskripsi?: string;
}

export interface Anggota {
  id: string;
  pelatihId: string;
  sekolahId: string;
  nama: string;
  kelas: string;
  divisiNama: string;
  nis?: string;
  qrCodeData: string;
  signatureUrl?: string; // Data URL of drawn signature
  createdAt: string;
}

export interface JadwalLatihan {
  id: string;
  pelatihId: string;
  sekolahId: string;
  hari: string; // e.g., "Senin", "Rabu", "Sabtu"
  tanggal?: string; // YYYY-MM-DD (tanggal sesi latihan terjadwal)
  jamMulai: string; // e.g., "14:00"
  jamSelesai: string; // e.g., "16:30"
  catatan?: string; // Opsional topik / rencana sesi latihan
  reminderEnabled: boolean;
  reminderMinutesBefore: number;
}

export interface AbsenPelatihItem {
  id: string;
  pelatihId: string;
  pelatihNama?: string;
  pelatih2Id?: string; // ID Pelatih ke-2 (Kolaborator / Pendamping)
  pelatih2Nama?: string; // Nama Pelatih ke-2
  sekolahId: string;
  jadwalId?: string; // Tautan ke sesi jadwal latihan terjadwal
  tahunAjaran?: string; // e.g. "2024/2025"
  tanggal: string; // YYYY-MM-DD
  hariTanggalFormat: string; // e.g. "Senin, 12 Ags 2026"
  jamMulai: string;
  jamSelesai: string;
  materiPokok: string;
  pencapaianPercent: number; // 0 - 100
  fotoDokumentasiUrl: string; // Data URL or Image URL
  parafPelatihUrl?: string; // Tanda tangan Pelatih 1
  parafPelatih2Url?: string; // Tanda tangan Pelatih 2
  statusKepalaSekolah: 'Mengetahui' | 'Menunggu';
  catatan?: string;
  // Status Verifikasi oleh Admin
  statusVerifikasiAdmin?: 'menunggu' | 'diverifikasi' | 'ditolak';
  diverifikasiOleh?: string;
  diverifikasiPada?: string;
  catatanAdmin?: string;
}

export interface AbsenAsistenPelatihItem {
  id: string;
  asistenId: string;
  asistenName: string;
  sekolahId: string;
  sekolahNama: string;
  tahunAjaran?: string; // e.g. "2024/2025"
  tanggal: string; // YYYY-MM-DD
  hariTanggalFormat: string; // e.g. "Senin, 15 Ags 2026"
  jamMulai: string;
  jamSelesai: string;
  statusKehadiran: 'Hadir' | 'Izin' | 'Sakit' | 'Tugas Luar';
  kegiatanPendampingan: string; // Deskripsi materi / tugas pendampingan
  divisiBinaan?: string; // e.g. "Percussion", "Brass", "Color Guard", "Pit Instrument", "Display Drill"
  fotoDokumentasiUrl?: string;
  parafAsistenUrl?: string;
  catatan?: string;
  createdAt?: string;
}

export interface EventLog {
  id: string;
  sekolahId: string;
  tanggal: string; // YYYY-MM-DD
  namaEvent: string;
  keterangan?: string;
  lokasi?: string;
  prestasi?: string;
  fotoUrl?: string;
  tahunAjaran?: string;
  createdByName?: string;
}

export interface AbsenSiswaEntry {
  id: string;
  sekolahId: string;
  anggotaId: string;
  jadwalId?: string; // Tautan ke sesi jadwal latihan terjadwal
  bulan: string; // e.g., "Januari", "Agustus"
  tahunAjaran: string; // e.g. "2024/2025"
  kolomIndex: number; // 1 to 5 (represent practice dates in month)
  tanggal: string; // YYYY-MM-DD
  status: 'Hadir' | 'Izin' | 'Sakit' | 'Alfa';
  signatureUrl?: string;
}
