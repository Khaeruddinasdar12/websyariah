"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePageTitle } from '@/hooks/usePageTitle';
import DutaRing from '@/components/public/DutaRing';
import {
  DUTA_PATH,
  FSHI_MAHASISWA,
  fetchRingkasanDuta,
  formatJumlah,
  formatPersen,
  type DutaRingkasan,
} from '@/lib/dutaElection';
import '@/app/duta.css';

function initials(nama: string) {
  return nama
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export default function DutaStats() {
  usePageTitle('Statistik Duta 2026');
  const [ringkasan, setRingkasan] = useState<DutaRingkasan | null>(null);
  const [failed, setFailed] = useState(false);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    let active = true;
    const load = async () => {
      const data = await fetchRingkasanDuta();
      if (!active) return;
      setRingkasan(data);
      setFailed(!data);
    };
    load();
    const timer = window.setInterval(load, 20000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const suara = ringkasan?.total ?? 0;

  return (
    <div className={`duta-page ${paused ? 'is-paused' : ''}`}>
      <div className="duta-ambient" aria-hidden="true" />
      <div className="duta-wrap">
        <header className="duta-hero">
          <div>
            <p className="duta-kicker">Statistik 2026</p>
            <h1>Partisipasi pemilihan duta.</h1>
            <p className="duta-lead">
              Persentase dihitung dari {formatJumlah(FSHI_MAHASISWA)} mahasiswa Fakultas Syariah dan
              Hukum Islam saat ini. Angka ini dapat dilihat seluruh mahasiswa.
            </p>
          </div>
          <div className="duta-actions">
            <Link className="duta-ghost" href={DUTA_PATH}>
              Kembali memilih
            </Link>
            <button type="button" className="duta-pause" onClick={() => setPaused((value) => !value)}>
              {paused ? 'Putar gerak latar' : 'Jeda gerak latar'}
            </button>
          </div>
        </header>

        {failed ? (
          <p className="duta-empty">Statistik belum dapat dimuat. Muat ulang halaman beberapa saat lagi.</p>
        ) : !ringkasan ? (
          <p className="duta-empty">Memuat statistik...</p>
        ) : (
          <>
            <section className="duta-stage" aria-labelledby="partisipasi-judul">
              <DutaRing
                large
                bagian={suara}
                dasar={FSHI_MAHASISWA}
                label="Persentase mahasiswa FSHI yang sudah memilih"
              />
              <div className="duta-stat-copy">
                <p className="duta-kicker" id="partisipasi-judul">
                  Sudah memilih
                </p>
                <h2>
                  {formatJumlah(suara)} mahasiswa
                </h2>
                <p className="duta-note">
                  {formatPersen(suara, FSHI_MAHASISWA)}% dari {formatJumlah(FSHI_MAHASISWA)} mahasiswa
                  FSHI. Sisa {formatJumlah(Math.max(FSHI_MAHASISWA - suara, 0))} mahasiswa belum memilih.
                </p>
              </div>
            </section>

            <div className="duta-ranks">
              {ringkasan.kandidat.map((kandidat) => {
                const id = `suara-${kandidat.id}`;
                const teks = `${formatJumlah(kandidat.suara)} suara, ${formatPersen(kandidat.suara, FSHI_MAHASISWA)} persen dari ${formatJumlah(FSHI_MAHASISWA)} mahasiswa`;
                return (
                  <article key={kandidat.id} className="duta-rank">
                    {kandidat.foto ? (
                      <img src={kandidat.foto} alt="" />
                    ) : (
                      <div className="duta-rank-fallback">{initials(kandidat.nama)}</div>
                    )}
                    <div>
                      <div className="duta-rank-head">
                        <label htmlFor={id}>{kandidat.nama}</label>
                        <span>{formatPersen(kandidat.suara, FSHI_MAHASISWA)}%</span>
                      </div>
                      <progress
                        id={id}
                        className="duta-bar"
                        max={FSHI_MAHASISWA}
                        value={kandidat.suara}
                        aria-valuetext={teks}
                      />
                      <p>
                        {formatJumlah(kandidat.suara)} suara
                        {suara > 0 ? ` · ${formatPersen(kandidat.suara, suara)}% dari suara masuk` : ''}
                      </p>
                    </div>
                  </article>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
