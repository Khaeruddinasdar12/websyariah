const ALLOWED_PRODI = [
  'hukum ekonomi syariah',
  'hukum keluarga islam',
  'hukum tata negara',
];

export function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/['’`]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function asText(value: unknown): string {
  if (typeof value === 'string' || typeof value === 'number') return String(value).trim();
  if (value && typeof value === 'object') {
    const record = value as Record<string, unknown>;
    return asText(record.nama ?? record.name ?? record.label ?? '');
  }
  return '';
}

export function readMahasiswa(payload: unknown) {
  const root = (payload ?? {}) as Record<string, unknown>;
  const data = root.data as Record<string, unknown> | undefined;
  const attributes = (data?.attributes ?? data ?? root) as Record<string, unknown>;

  const prodi = asText(
    attributes.program_studi ?? attributes.nama_program_studi ?? attributes.prodi
  );
  const status = asText(attributes.status_mahasiswa ?? attributes.status);
  const nama = asText(attributes.nama);
  const lahir = asText(attributes.tanggal_lahir ?? attributes.tanggallahir ?? attributes.tgl_lahir);

  if (prodi || status || lahir) return { prodi, status, nama, lahir };
  return { prodi: '', status: '', nama: '', lahir: '' };
}

export function isAllowedProdi(prodi: string) {
  const normalized = normalizeText(prodi).replace(/tatanegara/g, 'tata negara');
  return ALLOWED_PRODI.some((item) => normalized.includes(item));
}

export function isAktifStatus(status: string) {
  const normalized = normalizeText(status);
  if (!normalized) return false;
  if (/(tidak|nonaktif|non aktif|cuti|lulus|keluar|dropout|mengundurkan|do\b)/.test(normalized)) {
    return false;
  }
  return normalized === 'aktif' || normalized.startsWith('aktif');
}

export function normalizeNim(value: string) {
  return value.replace(/\s+/g, '').trim();
}

export function isValidNim(value: string) {
  return /^[a-zA-Z0-9]{5,20}$/.test(value);
}

/** 8 Desember 2026, 16.00 WITA (Asia/Makassar, UTC+8, tanpa pergantian musim). */
export const DUTA_DEADLINE = new Date('2026-12-08T16:00:00+08:00');
export const DUTA_DEADLINE_LABEL = '8 Desember 2026 pukul 16.00 WITA';

export function isVotingOpen(now = new Date()) {
  return now.getTime() < DUTA_DEADLINE.getTime();
}

export function normalizeBirthInput(value: string) {
  return value.replace(/\D/g, '');
}

export function isValidBirthInput(value: string) {
  if (!/^\d{8}$/.test(value)) return false;
  const day = Number(value.slice(0, 2));
  const month = Number(value.slice(2, 4));
  const year = Number(value.slice(4, 8));
  if (year < 1940 || year > 2020) return false;
  const date = new Date(Date.UTC(year, month - 1, day));
  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function birthKey(value: string) {
  const digits = value.replace(/\D/g, '');
  if (/^\d{4}-\d{2}-\d{2}/.test(value)) return digits.slice(0, 8);
  if (/^\d{8}$/.test(digits) && Number(digits.slice(0, 4)) > 1900) return digits;
  if (/^\d{8}$/.test(digits)) return `${digits.slice(4, 8)}${digits.slice(2, 4)}${digits.slice(0, 2)}`;
  const spaced = value.match(/(\d{2})[./-](\d{2})[./-](\d{4})/);
  if (spaced) return `${spaced[3]}${spaced[2]}${spaced[1]}`;
  return '';
}

export function inputBirthKey(value: string) {
  return isValidBirthInput(value) ? `${value.slice(4, 8)}${value.slice(2, 4)}${value.slice(0, 2)}` : '';
}
