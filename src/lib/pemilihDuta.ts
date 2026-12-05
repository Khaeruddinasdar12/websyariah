import roster from '@/data/pemilih-duta.json';

type RosterEntry = [nama: string, prodi: string, lahir: string];

const pemilih = roster as unknown as Record<string, RosterEntry>;

export function findPemilih(nim: string) {
  const row = pemilih[nim];
  if (!row || row.length < 3) return null;
  return { nama: row[0], prodi: row[1], lahir: row[2] };
}
