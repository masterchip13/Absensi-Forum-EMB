import { User, Sekolah, Divisi, Anggota, JadwalLatihan, AbsenPelatihItem, AbsenAsistenPelatihItem, EventLog, AbsenSiswaEntry, PembinaSignatureRecord } from '../types';
import {
  INITIAL_USERS,
  INITIAL_SEKOLAH,
  INITIAL_DIVISI,
  INITIAL_JADWAL,
  INITIAL_ANGGOTA,
  INITIAL_ABSEN_PELATIH,
  INITIAL_ABSEN_ASISTEN,
  INITIAL_EVENTS,
  INITIAL_ABSEN_SISWA
} from './initialData';
import { FirebaseSync } from './firebaseSync';

export const STORAGE_KEYS = {
  USERS: 'fmb_users_v1',
  SEKOLAH: 'fmb_sekolah_v1',
  DIVISI: 'fmb_divisi_v1',
  JADWAL: 'fmb_jadwal_v1',
  ANGGOTA: 'fmb_anggota_v1',
  ABSEN_PELATIH: 'fmb_absen_pelatih_v1',
  ABSEN_ASISTEN: 'fmb_absen_asisten_v1',
  EVENTS: 'fmb_events_v1',
  ABSEN_SISWA: 'fmb_absen_siswa_v1',
  CURRENT_USER: 'fmb_current_user_v1',
  SELECTED_SEKOLAH: 'fmb_selected_sekolah_v1',
  TAHUN_AJARAN_LIST: 'fmb_tahun_ajaran_list_v1',
  ACTIVE_TAHUN_AJARAN: 'fmb_active_tahun_ajaran_v1',
  PEMBINA_SIGNATURES: 'fmb_pembina_signatures_v1'
};

const DEFAULT_TAHUN_AJARAN_LIST = ['2023/2024', '2024/2025', '2025/2026', '2026/2027'];
const DEFAULT_ACTIVE_TAHUN_AJARAN = '2024/2025';

// Helper to get item from localStorage or initialize default
function getStoredItem<T>(key: string, defaultValue: T): T {
  try {
    const data = localStorage.getItem(key);
    if (!data) {
      try {
        localStorage.setItem(key, JSON.stringify(defaultValue));
      } catch (e) {
        console.warn('Could not set default item in localStorage:', key, e);
      }
      return defaultValue;
    }
    return JSON.parse(data);
  } catch (e) {
    console.error('Error reading localStorage key:', key, e);
    return defaultValue;
  }
}

export function setStoredItem<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {
    console.warn(`Error saving to localStorage key "${key}":`, e);

    // Quota recovery mechanism
    if (Array.isArray(value)) {
      try {
        // Strategy 1: Truncate large data URLs in older items (keep first 8 intact)
        const sanitizedArray = value.map((item, idx) => {
          if (idx >= 8 && item && typeof item === 'object') {
            const newItem = { ...item };
            if (newItem.fotoDokumentasiUrl && newItem.fotoDokumentasiUrl.length > 500) {
              newItem.fotoDokumentasiUrl = '';
            }
            if (newItem.signatureUrl && newItem.signatureUrl.length > 500) {
              newItem.signatureUrl = '';
            }
            return newItem;
          }
          return item;
        });

        localStorage.setItem(key, JSON.stringify(sanitizedArray));
        console.info(`Saved sanitized array to "${key}" after quota warning.`);
        return;
      } catch (err2) {
        // Strategy 2: Slice to top 12 items
        try {
          const trimmed = value.slice(0, 12);
          localStorage.setItem(key, JSON.stringify(trimmed));
          console.info(`Saved trimmed 12 items to "${key}" after quota warning.`);
          return;
        } catch (err3) {
          console.error(`Failed to save to "${key}" even after trimming:`, err3);
        }
      }
    }
  }
}

export const StorageService = {
  // Reset all data back to mock defaults
  resetToDefaults: () => {
    localStorage.clear();
    setStoredItem(STORAGE_KEYS.USERS, INITIAL_USERS);
    setStoredItem(STORAGE_KEYS.SEKOLAH, INITIAL_SEKOLAH);
    setStoredItem(STORAGE_KEYS.DIVISI, INITIAL_DIVISI);
    setStoredItem(STORAGE_KEYS.JADWAL, INITIAL_JADWAL);
    setStoredItem(STORAGE_KEYS.ANGGOTA, INITIAL_ANGGOTA);
    setStoredItem(STORAGE_KEYS.ABSEN_PELATIH, INITIAL_ABSEN_PELATIH);
    setStoredItem(STORAGE_KEYS.ABSEN_ASISTEN, INITIAL_ABSEN_ASISTEN);
    setStoredItem(STORAGE_KEYS.EVENTS, INITIAL_EVENTS);
    setStoredItem(STORAGE_KEYS.ABSEN_SISWA, INITIAL_ABSEN_SISWA);
    setStoredItem(STORAGE_KEYS.CURRENT_USER, null);
    setStoredItem(STORAGE_KEYS.SELECTED_SEKOLAH, '');
    setStoredItem(STORAGE_KEYS.TAHUN_AJARAN_LIST, DEFAULT_TAHUN_AJARAN_LIST);
    setStoredItem(STORAGE_KEYS.ACTIVE_TAHUN_AJARAN, DEFAULT_ACTIVE_TAHUN_AJARAN);
    setStoredItem(STORAGE_KEYS.PEMBINA_SIGNATURES, {});
  },

  // Current Auth User
  getCurrentUser: (): User | null => {
    const user = getStoredItem<User | null>(STORAGE_KEYS.CURRENT_USER, null);
    if (
      user &&
      (user.username === 'budi' ||
        user.username === 'siti' ||
        user.id === 'u-pelatih-1' ||
        user.id === 'u-pelatih-2' ||
        user.id === 'u-pembina-1')
    ) {
      return null;
    }
    return user;
  },
  setCurrentUser: (user: User | null) => {
    setStoredItem(STORAGE_KEYS.CURRENT_USER, user);
  },

  // Active School Selection
  getSelectedSekolahId: (): string => {
    const list = StorageService.getSekolah();
    const stored = getStoredItem<string>(STORAGE_KEYS.SELECTED_SEKOLAH, '');
    if (stored && list.some(s => s.id === stored)) return stored;
    return list.length > 0 ? list[0].id : '';
  },
  setSelectedSekolahId: (id: string) => {
    setStoredItem(STORAGE_KEYS.SELECTED_SEKOLAH, id);
  },

  // Users
  getUsers: (): User[] => {
    let users = getStoredItem<User[]>(STORAGE_KEYS.USERS, INITIAL_USERS);
    const filteredUsers = users.filter(
      u =>
        u.username !== 'budi' &&
        u.username !== 'siti' &&
        u.id !== 'u-pelatih-1' &&
        u.id !== 'u-pelatih-2' &&
        u.id !== 'u-pembina-1'
    );

    let updated = filteredUsers.length !== users.length;
    users = filteredUsers;

    // Ensure default coach accounts exist if none present
    const hasCoach = users.some(u => u.role === 'pelatih');
    if (!hasCoach) {
      const coachDefaults = INITIAL_USERS.filter(u => u.role === 'pelatih');
      users = [...users, ...coachDefaults];
      updated = true;
    }
    if (updated) {
      setStoredItem(STORAGE_KEYS.USERS, users);
    }
    return users;
  },
  saveUser: (user: User) => {
    const users = StorageService.getUsers();
    const index = users.findIndex(u => u.id === user.id);
    if (index >= 0) {
      users[index] = user;
    } else {
      users.push(user);
    }
    setStoredItem(STORAGE_KEYS.USERS, users);
    FirebaseSync.saveUser(user);
  },
  deleteUser: (userId: string) => {
    const users = StorageService.getUsers().filter(u => u.id !== userId);
    setStoredItem(STORAGE_KEYS.USERS, users);
    FirebaseSync.deleteUser(userId);

    // Clean up deleted user from sekolah pembinaIds if present
    const sekolahList = StorageService.getSekolah();
    sekolahList.forEach(sch => {
      if (Array.isArray(sch.pembinaIds) && sch.pembinaIds.includes(userId)) {
        StorageService.saveSekolah({
          ...sch,
          pembinaIds: sch.pembinaIds.filter(id => id !== userId)
        });
      }
    });
  },

  // Sekolah
  getSekolah: (): Sekolah[] => {
    let list = getStoredItem<Sekolah[]>(STORAGE_KEYS.SEKOLAH, INITIAL_SEKOLAH);
    list = list.filter(s => s.pelatihId !== 'u-pelatih-1' && s.pelatihId !== 'u-pelatih-2' && !['sch-1', 'sch-2', 'sch-3'].includes(s.id));
    
    // Auto-migrate any unassigned or admin-assigned schools to first available coach & normalize pelatihIds
    let needsSave = false;
    list = list.map(s => {
      let updated = { ...s };
      if (!updated.pelatihId || updated.pelatihId === 'u-admin') {
        needsSave = true;
        updated.pelatihId = 'u-coach-1';
      }
      // Ensure pelatihIds array exists and contains pelatihId
      if (!Array.isArray(updated.pelatihIds) || updated.pelatihIds.length === 0) {
        needsSave = true;
        updated.pelatihIds = updated.id === 'sch-smpn2-cigombong' ? ['u-coach-1', 'u-coach-2'] : [updated.pelatihId];
      } else if (!updated.pelatihIds.includes(updated.pelatihId)) {
        needsSave = true;
        updated.pelatihIds = [updated.pelatihId, ...updated.pelatihIds];
      }
      return updated;
    });
    if (needsSave) {
      setStoredItem(STORAGE_KEYS.SEKOLAH, list);
    }
    return list;
  },
  saveSekolah: (sekolah: Sekolah) => {
    const list = StorageService.getSekolah();
    // Normalize pelatihIds and pembinaIds on save
    const coachIds = new Set<string>();
    if (sekolah.pelatihId) coachIds.add(sekolah.pelatihId);
    if (Array.isArray(sekolah.pelatihIds)) {
      sekolah.pelatihIds.forEach(id => {
        if (id) coachIds.add(id);
      });
    }
    const pembinaIds = new Set<string>();
    if (Array.isArray(sekolah.pembinaIds)) {
      sekolah.pembinaIds.forEach(id => {
        if (id) pembinaIds.add(id);
      });
    }
    const normalizedSekolah: Sekolah = {
      ...sekolah,
      pelatihIds: Array.from(coachIds),
      pembinaIds: Array.from(pembinaIds)
    };

    const index = list.findIndex(s => s.id === normalizedSekolah.id);
    if (index >= 0) list[index] = normalizedSekolah;
    else list.push(normalizedSekolah);
    setStoredItem(STORAGE_KEYS.SEKOLAH, list);
    FirebaseSync.saveSekolah(normalizedSekolah);
  },
  deleteSekolah: (id: string) => {
    const list = StorageService.getSekolah().filter(s => s.id !== id);
    setStoredItem(STORAGE_KEYS.SEKOLAH, list);

    const anggotaToDelete = StorageService.getAnggota().filter(a => a.sekolahId === id);
    const remainingAnggota = StorageService.getAnggota().filter(a => a.sekolahId !== id);
    setStoredItem(STORAGE_KEYS.ANGGOTA, remainingAnggota);

    const jadwalToDelete = StorageService.getJadwal().filter(j => j.sekolahId === id);
    const remainingJadwal = StorageService.getJadwal().filter(j => j.sekolahId !== id);
    setStoredItem(STORAGE_KEYS.JADWAL, remainingJadwal);

    const absenPelatihToDelete = StorageService.getAbsenPelatih().filter(a => a.sekolahId === id);
    const remainingAbsenPelatih = StorageService.getAbsenPelatih().filter(a => a.sekolahId !== id);
    setStoredItem(STORAGE_KEYS.ABSEN_PELATIH, remainingAbsenPelatih);

    const absenAsistenToDelete = StorageService.getAbsenAsisten().filter(a => a.sekolahId === id);
    const remainingAbsenAsisten = StorageService.getAbsenAsisten().filter(a => a.sekolahId !== id);
    setStoredItem(STORAGE_KEYS.ABSEN_ASISTEN, remainingAbsenAsisten);

    const eventsToDelete = StorageService.getEvents().filter(e => e.sekolahId === id);
    const remainingEvents = StorageService.getEvents().filter(e => e.sekolahId !== id);
    setStoredItem(STORAGE_KEYS.EVENTS, remainingEvents);

    const absenSiswaToDelete = StorageService.getAbsenSiswa().filter(a => a.sekolahId === id);
    const remainingAbsenSiswa = StorageService.getAbsenSiswa().filter(a => a.sekolahId !== id);
    setStoredItem(STORAGE_KEYS.ABSEN_SISWA, remainingAbsenSiswa);

    FirebaseSync.deleteSekolahWithCascade(id, {
      anggotaIds: anggotaToDelete.map(a => a.id),
      jadwalIds: jadwalToDelete.map(j => j.id),
      absenPelatihIds: absenPelatihToDelete.map(a => a.id),
      absenAsistenIds: absenAsistenToDelete.map(a => a.id),
      eventIds: eventsToDelete.map(e => e.id),
      absenSiswaIds: absenSiswaToDelete.map(a => a.id)
    });
  },

  // Divisi
  getDivisi: (): Divisi[] => {
    const list = getStoredItem<Divisi[]>(STORAGE_KEYS.DIVISI, INITIAL_DIVISI);
    return list.filter(d => d.pelatihId !== 'u-pelatih-1' && d.pelatihId !== 'u-pelatih-2');
  },
  saveDivisi: (divisi: Divisi) => {
    const list = StorageService.getDivisi();
    const index = list.findIndex(d => d.id === divisi.id);
    if (index >= 0) list[index] = divisi;
    else list.push(divisi);
    setStoredItem(STORAGE_KEYS.DIVISI, list);
    FirebaseSync.saveDivisi(divisi);
  },
  deleteDivisi: (id: string) => {
    const list = StorageService.getDivisi().filter(d => d.id !== id);
    setStoredItem(STORAGE_KEYS.DIVISI, list);
    FirebaseSync.deleteDivisi(id);
  },

  // Jadwal Latihan
  getJadwal: (): JadwalLatihan[] => {
    const list = getStoredItem<JadwalLatihan[]>(STORAGE_KEYS.JADWAL, INITIAL_JADWAL);
    return list.filter(j => j.pelatihId !== 'u-pelatih-1' && j.pelatihId !== 'u-pelatih-2' && !['sch-1', 'sch-2', 'sch-3'].includes(j.sekolahId));
  },
  saveJadwal: (jadwal: JadwalLatihan) => {
    const list = StorageService.getJadwal();
    const index = list.findIndex(j => j.id === jadwal.id);
    if (index >= 0) list[index] = jadwal;
    else list.push(jadwal);
    setStoredItem(STORAGE_KEYS.JADWAL, list);
    FirebaseSync.saveJadwal(jadwal);
  },
  deleteJadwal: (id: string) => {
    const list = StorageService.getJadwal().filter(j => j.id !== id);
    setStoredItem(STORAGE_KEYS.JADWAL, list);
    FirebaseSync.deleteJadwal(id);
  },

  // Anggota (Siswa)
  getAnggota: (): Anggota[] => {
    const list = getStoredItem<Anggota[]>(STORAGE_KEYS.ANGGOTA, INITIAL_ANGGOTA);
    return list.filter(a => a.pelatihId !== 'u-pelatih-1' && a.pelatihId !== 'u-pelatih-2' && !['sch-1', 'sch-2', 'sch-3'].includes(a.sekolahId));
  },
  saveAnggota: (anggota: Anggota) => {
    const list = StorageService.getAnggota();
    const index = list.findIndex(a => a.id === anggota.id);
    if (index >= 0) list[index] = anggota;
    else list.push(anggota);
    setStoredItem(STORAGE_KEYS.ANGGOTA, list);
    FirebaseSync.saveAnggota(anggota);
  },
  deleteAnggota: (id: string) => {
    const list = StorageService.getAnggota().filter(a => a.id !== id);
    setStoredItem(STORAGE_KEYS.ANGGOTA, list);

    const allAbsenSiswa = StorageService.getAbsenSiswa();
    const relatedAbsenIds = allAbsenSiswa.filter(a => a.anggotaId === id).map(a => a.id);
    if (relatedAbsenIds.length > 0) {
      const remainingAbsen = allAbsenSiswa.filter(a => a.anggotaId !== id);
      setStoredItem(STORAGE_KEYS.ABSEN_SISWA, remainingAbsen);
      FirebaseSync.deleteMultipleAbsenSiswa(relatedAbsenIds);
    }

    FirebaseSync.deleteAnggota(id);
  },

  // Absen Pelatih & Dokumentasi
  getAbsenPelatih: (): AbsenPelatihItem[] => {
    const list = getStoredItem<AbsenPelatihItem[]>(STORAGE_KEYS.ABSEN_PELATIH, INITIAL_ABSEN_PELATIH);
    return list.filter(a => a.pelatihId !== 'u-pelatih-1' && a.pelatihId !== 'u-pelatih-2' && !['sch-1', 'sch-2', 'sch-3'].includes(a.sekolahId));
  },
  saveAbsenPelatih: (item: AbsenPelatihItem) => {
    const list = StorageService.getAbsenPelatih();
    const index = list.findIndex(a => a.id === item.id);
    if (index >= 0) list[index] = item;
    else list.unshift(item); // top is newest
    setStoredItem(STORAGE_KEYS.ABSEN_PELATIH, list);
    FirebaseSync.saveAbsenPelatih(item);
  },
  deleteAbsenPelatih: (id: string) => {
    const list = StorageService.getAbsenPelatih().filter(a => a.id !== id);
    setStoredItem(STORAGE_KEYS.ABSEN_PELATIH, list);
    FirebaseSync.deleteAbsenPelatih(id);
  },

  // Absen Asisten Pelatih
  getAbsenAsisten: (): AbsenAsistenPelatihItem[] => {
    const list = getStoredItem<AbsenAsistenPelatihItem[]>(STORAGE_KEYS.ABSEN_ASISTEN, INITIAL_ABSEN_ASISTEN);
    return list.filter(a => !['sch-1', 'sch-2', 'sch-3'].includes(a.sekolahId));
  },
  saveAbsenAsisten: (item: AbsenAsistenPelatihItem) => {
    const list = StorageService.getAbsenAsisten();
    const index = list.findIndex(a => a.id === item.id);
    if (index >= 0) list[index] = item;
    else list.unshift(item); // top is newest
    setStoredItem(STORAGE_KEYS.ABSEN_ASISTEN, list);
    FirebaseSync.saveAbsenAsisten(item);
  },
  deleteAbsenAsisten: (id: string) => {
    const list = StorageService.getAbsenAsisten().filter(a => a.id !== id);
    setStoredItem(STORAGE_KEYS.ABSEN_ASISTEN, list);
    FirebaseSync.deleteAbsenAsisten(id);
  },

  // Events
  getEvents: (): EventLog[] => {
    const list = getStoredItem<EventLog[]>(STORAGE_KEYS.EVENTS, INITIAL_EVENTS);
    return list.filter(e => !['sch-1', 'sch-2', 'sch-3'].includes(e.sekolahId));
  },
  saveEvent: (evt: EventLog) => {
    const list = StorageService.getEvents();
    const index = list.findIndex(e => e.id === evt.id);
    if (index >= 0) list[index] = evt;
    else list.push(evt);
    setStoredItem(STORAGE_KEYS.EVENTS, list);
    FirebaseSync.saveEvent(evt);
  },
  deleteEvent: (id: string) => {
    const list = StorageService.getEvents().filter(e => e.id !== id);
    setStoredItem(STORAGE_KEYS.EVENTS, list);
    FirebaseSync.deleteEvent(id);
  },

  // Absen Siswa (Column 1 - 5)
  getAbsenSiswa: (): AbsenSiswaEntry[] => {
    const list = getStoredItem<AbsenSiswaEntry[]>(STORAGE_KEYS.ABSEN_SISWA, INITIAL_ABSEN_SISWA);
    return list.filter(a => !['sch-1', 'sch-2', 'sch-3'].includes(a.sekolahId));
  },
  saveAbsenSiswa: (entry: AbsenSiswaEntry) => {
    const list = StorageService.getAbsenSiswa();
    const slotIndex = list.findIndex(
      a => a.anggotaId === entry.anggotaId &&
           a.bulan === entry.bulan &&
           a.tahunAjaran === entry.tahunAjaran &&
           a.kolomIndex === entry.kolomIndex
    );
    const idIndex = list.findIndex(a => a.id === entry.id);

    let entryToSave = entry;
    if (slotIndex >= 0) {
      if (idIndex >= 0 && idIndex !== slotIndex) {
        const duplicateId = list[slotIndex].id;
        list[slotIndex] = entryToSave;
        list.splice(idIndex, 1);
        FirebaseSync.deleteAbsenSiswa(duplicateId);
      } else {
        entryToSave = { ...entry, id: list[slotIndex].id };
        list[slotIndex] = entryToSave;
      }
    } else if (idIndex >= 0) {
      list[idIndex] = entryToSave;
    } else {
      list.push(entryToSave);
    }

    setStoredItem(STORAGE_KEYS.ABSEN_SISWA, list);
    FirebaseSync.saveAbsenSiswa(entryToSave);
  },
  deleteAbsenSiswa: (id: string) => {
    const list = StorageService.getAbsenSiswa().filter(a => a.id !== id);
    setStoredItem(STORAGE_KEYS.ABSEN_SISWA, list);
    FirebaseSync.deleteAbsenSiswa(id);
  },
  deleteMultipleAbsenSiswa: (ids: string[]) => {
    const set = new Set(ids);
    const list = StorageService.getAbsenSiswa().filter(a => !set.has(a.id));
    setStoredItem(STORAGE_KEYS.ABSEN_SISWA, list);
    FirebaseSync.deleteMultipleAbsenSiswa(ids);
  },
  resetAbsenSiswa: (filter?: { sekolahId?: string; bulan?: string; tahunAjaran?: string }) => {
    let list = StorageService.getAbsenSiswa();
    const toDeleteIds: string[] = [];

    if (!filter || (filter.sekolahId === 'all' && filter.bulan === 'all')) {
      // Reset all
      toDeleteIds.push(...list.map(a => a.id));
      list = [];
    } else {
      list = list.filter(item => {
        const matchSekolah = !filter.sekolahId || filter.sekolahId === 'all' || item.sekolahId === filter.sekolahId;
        const matchBulan = !filter.bulan || filter.bulan === 'all' || item.bulan === filter.bulan;
        const matchTahun = !filter.tahunAjaran || item.tahunAjaran === filter.tahunAjaran;
        if (matchSekolah && matchBulan && matchTahun) {
          toDeleteIds.push(item.id);
          return false;
        }
        return true;
      });
    }

    setStoredItem(STORAGE_KEYS.ABSEN_SISWA, list);
    if (toDeleteIds.length > 0) {
      FirebaseSync.deleteMultipleAbsenSiswa(toDeleteIds);
    }
  },

  // Tahun Ajaran Management
  getTahunAjaranList: (): string[] => {
    return getStoredItem<string[]>(STORAGE_KEYS.TAHUN_AJARAN_LIST, DEFAULT_TAHUN_AJARAN_LIST);
  },
  getActiveTahunAjaran: (): string => {
    return getStoredItem<string>(STORAGE_KEYS.ACTIVE_TAHUN_AJARAN, DEFAULT_ACTIVE_TAHUN_AJARAN);
  },
  setActiveTahunAjaran: (tahun: string) => {
    setStoredItem(STORAGE_KEYS.ACTIVE_TAHUN_AJARAN, tahun);
    FirebaseSync.saveSettings({ activeTahunAjaran: tahun });
  },
  saveTahunAjaranList: (list: string[]) => {
    setStoredItem(STORAGE_KEYS.TAHUN_AJARAN_LIST, list);
    FirebaseSync.saveSettings({ tahunAjaranList: list });
  },
  addTahunAjaran: (tahun: string) => {
    const list = StorageService.getTahunAjaranList();
    if (!list.includes(tahun)) {
      list.push(tahun);
      // Sort academic years (e.g. 2023/2024, 2024/2025)
      list.sort((a, b) => a.localeCompare(b));
      StorageService.saveTahunAjaranList(list);
    }
  },
  deleteTahunAjaran: (tahun: string) => {
    const active = StorageService.getActiveTahunAjaran();
    if (tahun === active) return; // Cannot delete current active academic year
    const list = StorageService.getTahunAjaranList().filter(t => t !== tahun);
    StorageService.saveTahunAjaranList(list);
  },

  // Pembina Signatures on Grade Report Documents
  getPembinaSignatures: (): Record<string, PembinaSignatureRecord> => {
    return getStoredItem<Record<string, PembinaSignatureRecord>>(STORAGE_KEYS.PEMBINA_SIGNATURES, {});
  },
  savePembinaSignature: (key: string, record: PembinaSignatureRecord) => {
    const all = StorageService.getPembinaSignatures();
    const next = { ...all, [key]: record };
    setStoredItem(STORAGE_KEYS.PEMBINA_SIGNATURES, next);
    FirebaseSync.savePembinaSignature(key, record);
  },
  deletePembinaSignature: (key: string) => {
    const all = { ...StorageService.getPembinaSignatures() };
    delete all[key];
    setStoredItem(STORAGE_KEYS.PEMBINA_SIGNATURES, all);
    FirebaseSync.deletePembinaSignature(key);
  }
};
