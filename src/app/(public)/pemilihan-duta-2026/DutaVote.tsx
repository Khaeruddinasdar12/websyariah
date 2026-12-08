"use client";

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { supabase } from '@/lib/supabase';
import { usePageTitle } from '@/hooks/usePageTitle';
import type { Duta } from '@/types/duta';
import DutaRing from '@/components/public/DutaRing';
import {
  DUTA_STATS_PATH,
  FSHI_MAHASISWA,
  fetchRingkasanDuta,
  formatJumlah,
  formatPersen,
  type DutaRingkasan,
} from '@/lib/dutaElection';
import {
  DUTA_DEADLINE_LABEL,
  isValidBirthInput,
  isValidNim,
  isVotingOpen,
  normalizeBirthInput,
} from '@/lib/dutaEligibility';
import '@/app/duta.css';

type Notice =
  | { kind: 'saved' | 'already'; duta: string; pemilih: string }
  | { kind: 'absent' };

function initials(nama: string) {
  return nama
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0])
    .join('')
    .toUpperCase();
}

export default function DutaVote() {
  usePageTitle('Duta FSHI 2026');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const thanksRef = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Duta[]>([]);
  const [ringkasan, setRingkasan] = useState<DutaRingkasan | null>(null);
  const [loading, setLoading] = useState(true);
  const [paused, setPaused] = useState(false);
  const [selected, setSelected] = useState<Duta | null>(null);
  const [nim, setNim] = useState('');
  const [lahir, setLahir] = useState('');
  const [error, setError] = useState('');
  const [errorField, setErrorField] = useState<'nim' | 'lahir' | ''>('');
  const [closed] = useState(() => !isVotingOpen());
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  useEffect(() => {
    const load = async () => {
      const [{ data, error: fetchError }, summary] = await Promise.all([
        supabase
          .from('duta')
          .select('id, nama, nim, prodi, semester, foto, urut, aktif')
          .eq('aktif', true)
          .order('urut', { ascending: true, nullsFirst: false })
          .order('nama', { ascending: true }),
        fetchRingkasanDuta(),
      ]);

      if (!fetchError) setRows((data || []) as Duta[]);
      setRingkasan(summary);
      setLoading(false);
    };
    load();
  }, []);

  const openChoice = (duta: Duta) => {
    if (closed) return;
    setSelected(duta);
    setNim('');
    setLahir('');
    setError('');
    setErrorField('');
    dialogRef.current?.showModal();
  };

  const closeChoice = () => {
    dialogRef.current?.close();
    setSelected(null);
  };

  useEffect(() => {
    if (!notice) return;
    const thanks = thanksRef.current;
    if (thanks && !thanks.open) thanks.showModal();
  }, [notice]);

  const submitVote = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!selected || submitting) return;
    setSubmitting(true);
    setError('');
    setErrorField('');

    if (!isValidNim(nim.replace(/\s+/g, ''))) {
      setErrorField('nim');
      setError('Masukkan NIM yang benar, 5 sampai 20 karakter.');
      setSubmitting(false);
      return;
    }
    if (!isValidBirthInput(normalizeBirthInput(lahir))) {
      setErrorField('lahir');
      setError('Tanggal lahir harus 8 digit, format ddmmyyyy. Contoh 17082005.');
      setSubmitting(false);
      return;
    }

    try {
      const response = await fetch('/api/duta/pilih', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ nim, tanggalLahir: lahir, dutaId: selected.id }),
      });
      const data = await response.json();
      if (!response.ok || !data.ok) {
        if (data.code === 'already_voted') {
          setNotice({
            kind: 'already',
            duta: data.nama || selected.nama,
            pemilih: data.pemilih || '',
          });
          closeChoice();
          return;
        }
        if (data.code === 'not_found' || data.code === 'ineligible_prodi') {
          setNotice({ kind: 'absent' });
          closeChoice();
          return;
        }
        setErrorField(data.code === 'invalid_birth' || data.code === 'birth_mismatch' ? 'lahir' : 'nim');
        setError(data.message || 'Pilihan tidak dapat disimpan.');
        return;
      }
      setNotice({
        kind: 'saved',
        duta: data.nama || selected.nama,
        pemilih: data.pemilih || '',
      });
      setRingkasan(await fetchRingkasanDuta());
      closeChoice();
    } catch {
      setError('Koneksi gagal. Periksa jaringan Anda, lalu coba lagi.');
    } finally {
      setSubmitting(false);
    }
  };

  const suara = ringkasan?.total ?? 0;

  return (
    <div className={`duta-page ${paused ? 'is-paused' : ''}`}>
      <div className="duta-ambient" aria-hidden="true" />
      <div className="duta-wrap">
        <header className="duta-hero">
          <div>
            <p className="duta-kicker">Pemilihan Duta 2026</p>
            <h1>Duta Fakultas Syariah dan Hukum Islam.</h1>
            <p className="duta-lead">
              Mahasiswa aktif Hukum Ekonomi Syariah, Hukum Keluarga Islam, dan Hukum Tata Negara
              memilih satu duta untuk tahun 2026. Pemilihan diperpanjang sampai {DUTA_DEADLINE_LABEL}.
              Pilihan dikunci setelah tersimpan.
            </p>
          </div>
          <div className="duta-actions">
            <Link className="duta-ghost" href={DUTA_STATS_PATH}>
              Lihat statistik
            </Link>
            <button type="button" className="duta-pause" onClick={() => setPaused((value) => !value)}>
              {paused ? 'Putar gerak latar' : 'Jeda gerak latar'}
            </button>
          </div>
        </header>

        {ringkasan ? (
          <Link className="duta-turnout" href={DUTA_STATS_PATH}>
            <DutaRing bagian={suara} dasar={FSHI_MAHASISWA} label="Partisipasi mahasiswa FSHI" />
            <div>
              <p>Partisipasi</p>
              <strong>{formatPersen(suara, FSHI_MAHASISWA)}%</strong>
              <span>
                {formatJumlah(suara)} dari {formatJumlah(FSHI_MAHASISWA)} mahasiswa FSHI sudah memilih
              </span>
            </div>
          </Link>
        ) : null}

        {closed ? (
          <div className="duta-banner" role="status">
            <strong>Pemilihan ditutup</strong>
            <p>Batas pengisian adalah {DUTA_DEADLINE_LABEL}.</p>
          </div>
        ) : (
          <div className="duta-banner" role="status">
            <strong>Perpanjangan pemilihan</strong>
            <p>
              Pemilihan diperpanjang sampai {DUTA_DEADLINE_LABEL}. Sampai waktu itu, mahasiswa yang
              belum memilih masih dapat menyimpan satu pilihan.
            </p>
          </div>
        )}

        {notice && notice.kind !== 'absent' ? (
          <div className="duta-banner" role="status">
            <strong>Terima kasih{notice.pemilih ? `, ${notice.pemilih}` : ''}.</strong>
            <p>
              {notice.kind === 'already'
                ? `Anda telah memilih ${notice.duta}. Hak pilih hanya dapat digunakan satu kali.`
                : `Suara Anda bagi ${notice.duta} telah tercatat.`}
            </p>
          </div>
        ) : null}

        {loading ? (
          <p className="duta-empty">Memuat para duta...</p>
        ) : rows.length === 0 ? (
          <p className="duta-empty">Daftar duta belum tersedia.</p>
        ) : (
          <div className="duta-grid">
            {rows.map((duta, index) => {
              const chosen = notice?.kind !== 'absent' && notice?.duta === duta.nama;
              return (
                <article key={duta.id} className={`duta-card ${chosen ? 'is-chosen' : ''}`}>
                  <div className="duta-photo">
                    <span className="duta-index">{String(index + 1).padStart(2, '0')}</span>
                    {duta.foto ? (
                      <img src={duta.foto} alt="" className="duta-photo-img" />
                    ) : (
                      <div className="duta-fallback">{initials(duta.nama)}</div>
                    )}
                    <div className="duta-caption">
                      <h2>{duta.nama}</h2>
                    </div>
                  </div>
                  <div className="duta-body">
                    {duta.prodi ? <p className="duta-meta">{duta.prodi}</p> : null}
                    {duta.semester ? <p className="duta-meta">Semester {duta.semester}</p> : null}
                    {duta.nim ? <p className="duta-nim">NIM {duta.nim}</p> : null}
                    <button type="button" className="duta-pick" onClick={() => openChoice(duta)} disabled={closed}>
                      <span>{chosen ? 'Pilihan Anda' : 'Pilih duta ini'}</span>
                      <span className="duta-pick-arrow" aria-hidden="true">
                        →
                      </span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      <dialog ref={dialogRef} className="duta-dialog" onClose={() => setSelected(null)}>
        <div className="duta-dialog-body">
          <p className="duta-kicker">Pemilihan Duta 2026</p>
          <h2>{selected?.nama}</h2>
          <p>Masukkan NIM dan tanggal lahir. Sistem mencocokkannya dengan data mahasiswa sebelum menyimpan.</p>
          <form className="duta-form" onSubmit={submitVote} noValidate>
            <div className="duta-field">
              <label htmlFor="duta-nim">NIM</label>
              <input
                id="duta-nim"
                name="nim"
                inputMode="numeric"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="next"
                value={nim}
                aria-invalid={errorField === 'nim' ? 'true' : 'false'}
                aria-describedby={errorField === 'nim' ? 'duta-form-error' : undefined}
                onChange={(event) => {
                  setNim(event.target.value);
                  if (errorField === 'nim') setErrorField('');
                }}
                disabled={submitting}
                required
              />
            </div>
            <div className="duta-field">
              <label htmlFor="duta-lahir">Tanggal lahir, 8 digit ddmmyyyy</label>
              <p id="duta-lahir-hint" className="duta-hint">
                Contoh 17082005 untuk 17 Agustus 2005.
              </p>
              <input
                id="duta-lahir"
                name="tanggal-lahir"
                inputMode="numeric"
                autoComplete="off"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                enterKeyHint="done"
                maxLength={8}
                pattern="\d{8}"
                value={lahir}
                aria-invalid={errorField === 'lahir' ? 'true' : 'false'}
                aria-describedby={errorField === 'lahir' ? 'duta-lahir-hint duta-form-error' : 'duta-lahir-hint'}
                onChange={(event) => {
                  setLahir(event.target.value.replace(/\D/g, '').slice(0, 8));
                  if (errorField === 'lahir') setErrorField('');
                }}
                disabled={submitting}
                required
              />
            </div>
            <p id="duta-form-error" className="duta-error" role="alert">
              {error}
            </p>
            <div className="duta-dialog-actions">
              <button type="button" className="duta-close" onClick={closeChoice} disabled={submitting}>
                Batal
              </button>
              <button type="submit" className="duta-submit" disabled={submitting}>
                {submitting ? 'Memeriksa...' : 'Simpan pilihan'}
              </button>
            </div>
          </form>
        </div>
      </dialog>

      <dialog
        ref={thanksRef}
        className="duta-dialog"
        aria-labelledby="duta-thanks-title"
        closedby="any"
      >
        <div className="duta-dialog-body">
          <p className="duta-kicker">
            {notice?.kind === 'absent' ? 'Data mahasiswa' : 'Pemilihan Duta 2026'}
          </p>
          <h1 id="duta-thanks-title">
            {notice?.kind === 'saved' || notice?.kind === 'already'
              ? `Terima kasih${notice.pemilih ? `, ${notice.pemilih}` : ''}.`
              : 'NIM tidak terdaftar.'}
          </h1>
          <p>
            {notice?.kind === 'saved'
              ? `Suara Anda bagi ${notice.duta} telah tercatat. Semoga pilihan ini membawa kebaikan bagi Fakultas Syariah dan Hukum Islam.`
              : notice?.kind === 'already'
                ? `Anda telah menggunakan hak pilih bagi ${notice.duta}. Setiap mahasiswa hanya memilih satu kali, dan pilihan itu tidak dapat diubah.`
                : 'Mohon maaf, NIM ini tidak terdapat dalam daftar mahasiswa Fakultas Syariah dan Hukum Islam. Hak pilih hanya dimiliki mahasiswa Hukum Ekonomi Syariah, Hukum Keluarga Islam, dan Hukum Tata Negara.'}
          </p>
          <form method="dialog" className="duta-dialog-actions">
            <button type="submit" className="duta-submit" autoFocus>
              {notice?.kind === 'absent' ? 'Baik' : 'Tutup'}
            </button>
          </form>
        </div>
      </dialog>
    </div>
  );
}
