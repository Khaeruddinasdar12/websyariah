export interface Duta {
  id: string;
  nama: string;
  nim?: string | null;
  prodi?: string | null;
  semester?: string | null;
  foto?: string | null;
  urut?: number | null;
  aktif: boolean;
  created_at?: string;
  updated_at?: string;
}
