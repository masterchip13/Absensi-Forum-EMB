import { JadwalLatihan, Sekolah, User, isSchoolCoach, isSchoolPembina } from '../types';
import { getLocalDateString, formatIndonesianDate } from './dateUtils';

export interface ScheduleReminderItem {
  jadwal: JadwalLatihan;
  sekolah: Sekolah | undefined;
  status: 'starting_soon' | 'in_progress' | 'upcoming_today' | 'upcoming_week';
  minutesUntilStart: number;
  timeRemainingText: string;
  hari: string;
  tanggal?: string;
  tanggalLabel?: string;
  jamMulai: string;
  jamSelesai: string;
}

const INDONESIAN_DAYS = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];

export function getIndonesianDayName(date: Date = new Date()): string {
  return INDONESIAN_DAYS[date.getDay()];
}

// Convert "HH:mm" to minutes since midnight
export function timeStringToMinutes(timeStr: string): number {
  if (!timeStr) return 0;
  const [h, m] = timeStr.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

// Check upcoming training reminders for the logged-in coach
export function getScheduleReminders(
  jadwalList: JadwalLatihan[],
  sekolahList: Sekolah[],
  currentUser: User | null,
  currentDate: Date = new Date()
): {
  startingSoonList: ScheduleReminderItem[];
  todayList: ScheduleReminderItem[];
  upcomingList: ScheduleReminderItem[];
  allActiveReminders: ScheduleReminderItem[];
} {
  if (!currentUser) {
    return { startingSoonList: [], todayList: [], upcomingList: [], allActiveReminders: [] };
  }

  const todayName = getIndonesianDayName(currentDate);
  const todayDateStr = getLocalDateString(currentDate);
  const currentMinutes = currentDate.getHours() * 60 + currentDate.getMinutes();

  // Filter schedules relevant to this user (including collaborating coaches and assigned pembina)
  const canViewAllSchools = currentUser.role === 'admin';
  const userSekolahIds = canViewAllSchools
    ? sekolahList.map(s => s.id)
    : currentUser.role === 'pembina'
    ? sekolahList.filter(s => isSchoolPembina(s, currentUser.id)).map(s => s.id)
    : sekolahList.filter(s => isSchoolCoach(s, currentUser.id)).map(s => s.id);

  const relevantJadwal = jadwalList.filter(j =>
    canViewAllSchools || j.pelatihId === currentUser.id || userSekolahIds.includes(j.sekolahId)
  );

  const startingSoonList: ScheduleReminderItem[] = [];
  const todayList: ScheduleReminderItem[] = [];
  const upcomingList: ScheduleReminderItem[] = [];
  const allActiveReminders: ScheduleReminderItem[] = [];

  for (const j of relevantJadwal) {
    const sekolah = sekolahList.find(s => s.id === j.sekolahId);
    const startMin = timeStringToMinutes(j.jamMulai);
    const endMin = timeStringToMinutes(j.jamSelesai);
    const diff = startMin - currentMinutes;
    const reminderWindow = j.reminderMinutesBefore > 0 ? j.reminderMinutesBefore : 60;

    // Exact date match if tanggal is specified; fallback to weekday name for legacy schedules
    const isToday = j.tanggal
      ? j.tanggal === todayDateStr
      : j.hari.trim().toLowerCase() === todayName.toLowerCase();

    if (isToday) {
      let status: 'starting_soon' | 'in_progress' | 'upcoming_today' = 'upcoming_today';
      let timeRemainingText = '';

      if (diff > 0 && diff <= reminderWindow) {
        status = 'starting_soon';
        timeRemainingText = `Dimulai dalam ${diff} menit`;
      } else if (diff <= 0 && (endMin - currentMinutes) > 0) {
        status = 'in_progress';
        timeRemainingText = `Sedang berlangsung (hingga ${j.jamSelesai})`;
      } else if (diff > reminderWindow) {
        const hours = Math.floor(diff / 60);
        const mins = diff % 60;
        timeRemainingText = hours > 0
          ? `Mulai dalam ${hours} jam ${mins > 0 ? `${mins} mnt` : ''}`
          : `Mulai dalam ${mins} menit`;
      } else {
        timeRemainingText = `Selesai hari ini (${j.jamSelesai})`;
      }

      const item: ScheduleReminderItem = {
        jadwal: j,
        sekolah,
        status,
        minutesUntilStart: diff,
        timeRemainingText,
        hari: j.hari,
        tanggal: j.tanggal,
        tanggalLabel: j.tanggal ? formatIndonesianDate(j.tanggal) : j.hari,
        jamMulai: j.jamMulai,
        jamSelesai: j.jamSelesai
      };

      todayList.push(item);

      // Only trigger urgent alert banner/chime if reminder is enabled
      if (j.reminderEnabled !== false && (status === 'starting_soon' || status === 'in_progress')) {
        startingSoonList.push(item);
        allActiveReminders.push(item);
      }
    } else if (j.tanggal && j.tanggal > todayDateStr) {
      upcomingList.push({
        jadwal: j,
        sekolah,
        status: 'upcoming_week',
        minutesUntilStart: Number.MAX_SAFE_INTEGER,
        timeRemainingText: `${formatIndonesianDate(j.tanggal)} • ${j.jamMulai} - ${j.jamSelesai}`,
        hari: j.hari,
        tanggal: j.tanggal,
        tanggalLabel: formatIndonesianDate(j.tanggal),
        jamMulai: j.jamMulai,
        jamSelesai: j.jamSelesai
      });
    }
  }

  startingSoonList.sort((a, b) => a.minutesUntilStart - b.minutesUntilStart);
  todayList.sort((a, b) => a.minutesUntilStart - b.minutesUntilStart);
  upcomingList.sort((a, b) => (a.tanggal || '').localeCompare(b.tanggal || '') || a.jamMulai.localeCompare(b.jamMulai));

  return { startingSoonList, todayList, upcomingList, allActiveReminders };
}

// Notification sound player
export function playNotificationTone() {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const osc1 = ctx.createOscillator();
    const gain1 = ctx.createGain();
    osc1.type = 'triangle';
    osc1.frequency.setValueAtTime(659.25, now); // E5
    gain1.gain.setValueAtTime(0.2, now);
    gain1.gain.exponentialRampToValueAtTime(0.01, now + 0.15);
    osc1.connect(gain1);
    gain1.connect(ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.15);

    const osc2 = ctx.createOscillator();
    const gain2 = ctx.createGain();
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(880, now + 0.12); // A5
    gain2.gain.setValueAtTime(0.25, now + 0.12);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    osc2.connect(gain2);
    gain2.connect(ctx.destination);
    osc2.start(now + 0.12);
    osc2.stop(now + 0.4);
  } catch (e) {
    // Ignore audio restrictions
  }
}

// Browser notification permission helper
export async function requestBrowserNotification(): Promise<boolean> {
  if (!('Notification' in window)) return false;
  if (Notification.permission === 'granted') return true;
  if (Notification.permission !== 'denied') {
    const perm = await Notification.requestPermission();
    return perm === 'granted';
  }
  return false;
}

export function sendBrowserNotification(title: string, body: string) {
  if (!('Notification' in window) || Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/icon.svg'
    });
  } catch (e) {
    // Ignore
  }
}
