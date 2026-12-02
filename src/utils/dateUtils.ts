/**
 * Indonesian Month and Date Utilities
 */

export const BULAN_OPTIONS = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember'
];

export const MONTH_SHORT_MAP: Record<string, string> = {
  'Januari': 'Jan',
  'Februari': 'Feb',
  'Maret': 'Mar',
  'April': 'Apr',
  'Mei': 'Mei',
  'Juni': 'Jun',
  'Juli': 'Jul',
  'Agustus': 'Ags',
  'September': 'Sep',
  'Oktober': 'Okt',
  'November': 'Nov',
  'Desember': 'Des'
};

/**
 * Returns the Indonesian name of the current ongoing month (e.g., "November", "Desember")
 */
export function getCurrentMonthName(): string {
  const monthIdx = new Date().getMonth(); // 0 = Januari, 10 = November
  return BULAN_OPTIONS[monthIdx] || 'Januari';
}

/**
 * Returns short abbreviation for a given month or current month
 */
export function getMonthShort(monthName?: string): string {
  const target = monthName || getCurrentMonthName();
  return MONTH_SHORT_MAP[target] || target.substring(0, 3);
}

/**
 * Returns local date string in YYYY-MM-DD format (no UTC shift)
 */
export function getLocalDateString(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/**
 * Parses YYYY-MM-DD in local time
 */
export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

/**
 * Returns Indonesian month name from YYYY-MM-DD
 */
export function getMonthNameFromDateString(dateStr?: string): string {
  if (!dateStr) return getCurrentMonthName();
  const parts = dateStr.split('-').map(Number);
  if (parts.length < 2 || !parts[1]) return getCurrentMonthName();
  return BULAN_OPTIONS[parts[1] - 1] || getCurrentMonthName();
}

/**
 * Formats YYYY-MM-DD into e.g. "Sabtu, 14 Nov 2026"
 */
export function formatIndonesianDate(dateStr?: string): string {
  if (!dateStr) return '-';
  const d = parseLocalDate(dateStr);
  const dayNames = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const monthNames = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Ags', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${dayNames[d.getDay()]}, ${d.getDate()} ${monthNames[d.getMonth()]} ${d.getFullYear()}`;
}

const INDONESIAN_MONTH_TOKEN_MAP: Record<string, number> = {
  jan: 0, januari: 0,
  feb: 1, februari: 1,
  mar: 2, maret: 2,
  apr: 3, april: 3,
  mei: 4,
  jun: 5, juni: 5,
  jul: 6, juli: 6,
  ags: 7, agu: 7, agustus: 7,
  sep: 8, sept: 8, september: 8,
  okt: 9, oktober: 9,
  nov: 10, november: 10,
  des: 11, desember: 11
};

/**
 * Converts a YYYY-MM-DD, DD/MM/YYYY, ISO string, or Indonesian formatted date
 * into a local timestamp for chronological sorting (oldest to newest).
 */
export function getDateSortTimestamp(dateStr?: string, fallbackFormatted?: string): number {
  const tryParse = (raw?: string): number | null => {
    if (!raw) return null;
    const trimmed = raw.trim();
    if (!trimmed) return null;

    const isoDateMatch = trimmed.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);
    if (isoDateMatch) {
      const y = Number(isoDateMatch[1]);
      const m = Number(isoDateMatch[2]) - 1;
      const d = Number(isoDateMatch[3]);
      return new Date(y, m, d).getTime();
    }

    const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
    if (dmyMatch) {
      const d = Number(dmyMatch[1]);
      const m = Number(dmyMatch[2]) - 1;
      const y = Number(dmyMatch[3]);
      return new Date(y, m, d).getTime();
    }

    const indoMatch = trimmed.match(/(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/);
    if (indoMatch) {
      const d = Number(indoMatch[1]);
      const monthIdx = INDONESIAN_MONTH_TOKEN_MAP[indoMatch[2].toLowerCase()];
      const y = Number(indoMatch[3]);
      if (monthIdx !== undefined) {
        return new Date(y, monthIdx, d).getTime();
      }
    }

    const parsed = Date.parse(trimmed);
    return Number.isNaN(parsed) ? null : parsed;
  };

  return tryParse(dateStr) ?? tryParse(fallbackFormatted) ?? Number.MAX_SAFE_INTEGER;
}
