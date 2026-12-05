import { supabase } from '@/lib/supabase';

export const DUTA_PATH = '/pemilihan-duta-2026';
export const DUTA_STATS_PATH = '/pemilihan-duta-2026/statistik';
export const FSHI_MAHASISWA = 1343;

const jumlah = new Intl.NumberFormat('id-ID');
const persen = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
});

export function formatJumlah(nilai: number) {
  return jumlah.format(nilai);
}

export function persenDari(bagian: number, dasar: number) {
  if (dasar <= 0) return 0;
  return Math.min(100, (bagian / dasar) * 100);
}

export function formatPersen(bagian: number, dasar: number) {
  return persen.format(persenDari(bagian, dasar));
}

export type DutaKandidatSuara = {
  id: string;
  nama: string;
  foto: string | null;
  suara: number;
};

export type DutaRingkasan = {
  total: number;
  kandidat: DutaKandidatSuara[];
};

export async function fetchRingkasanDuta(): Promise<DutaRingkasan | null> {
  const { data, error } = await supabase.rpc('ringkasan_suara_duta');
  if (error || !data || typeof data !== 'object') return null;
  const payload = data as DutaRingkasan;
  return {
    total: Number(payload.total) || 0,
    kandidat: Array.isArray(payload.kandidat) ? payload.kandidat : [],
  };
}
