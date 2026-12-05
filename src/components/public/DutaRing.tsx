import { formatPersen, formatJumlah, persenDari } from '@/lib/dutaElection';

type DutaRingProps = {
  bagian: number;
  dasar: number;
  label: string;
  large?: boolean;
};

export default function DutaRing({ bagian, dasar, label, large = false }: DutaRingProps) {
  const nilai = Number(persenDari(bagian, dasar).toFixed(1));
  const teks = `${formatJumlah(bagian)} dari ${formatJumlah(dasar)} mahasiswa, ${formatPersen(bagian, dasar)} persen`;

  return (
    <div className={`duta-ring-wrap ${large ? 'is-large' : ''}`}>
      <progress
        className="duta-ring"
        max={100}
        value={nilai}
        aria-label={label}
        aria-valuetext={teks}
      />
      <div className="duta-ring-content" aria-hidden="true">
        {formatPersen(bagian, dasar)}%
      </div>
    </div>
  );
}
