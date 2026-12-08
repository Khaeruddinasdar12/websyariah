import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import {
  isAllowedProdi,
  isValidBirthInput,
  isValidNim,
  DUTA_DEADLINE_LABEL,
  isVotingOpen,
  normalizeBirthInput,
  normalizeNim,
} from '@/lib/dutaEligibility';
import { findPemilih } from '@/lib/pemilihDuta';

function anonClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return null;
  return createClient(url, key, { auth: { persistSession: false } });
}

async function chosenName(supabase: NonNullable<ReturnType<typeof anonClient>>, dutaId: string) {
  const { data } = await supabase.from('duta').select('nama').eq('id', dutaId).maybeSingle();
  return data?.nama || '';
}

export async function POST(request: Request) {
  const supabase = anonClient();
  const voteKey = process.env.DUTA_VOTE_KEY;

  if (!supabase || !voteKey) {
    return NextResponse.json(
      { ok: false, code: 'unavailable', message: 'Layanan pemilihan belum siap. Coba lagi nanti.' },
      { status: 503 }
    );
  }

  if (!isVotingOpen()) {
    return NextResponse.json(
      {
        ok: false,
        code: 'closed',
        message: `Pemilihan ditutup pada ${DUTA_DEADLINE_LABEL}.`,
      },
      { status: 403 }
    );
  }

  let body: { nim?: string; dutaId?: string; tanggalLahir?: string };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { ok: false, code: 'invalid_nim', message: 'NIM tidak valid.' },
      { status: 400 }
    );
  }

  const nim = normalizeNim(body.nim || '');
  const tanggalLahir = normalizeBirthInput(body.tanggalLahir || '');
  const dutaId = (body.dutaId || '').trim();

  if (!isValidNim(nim)) {
    return NextResponse.json(
      { ok: false, code: 'invalid_nim', message: 'Masukkan NIM yang benar, 5 sampai 20 karakter.' },
      { status: 400 }
    );
  }

  if (!isValidBirthInput(tanggalLahir)) {
    return NextResponse.json(
      {
        ok: false,
        code: 'invalid_birth',
        message: 'Tanggal lahir harus 8 digit, format ddmmyyyy. Contoh 17082005.',
      },
      { status: 400 }
    );
  }

  if (!/^[0-9a-f-]{36}$/i.test(dutaId)) {
    return NextResponse.json(
      { ok: false, code: 'missing', message: 'Duta yang dipilih tidak ditemukan.' },
      { status: 400 }
    );
  }

  const mahasiswa = findPemilih(nim);
  const pemilih = mahasiswa?.nama || '';
  if (!mahasiswa) {
    return NextResponse.json(
      {
        ok: false,
        code: 'not_found',
        message:
          'Mohon maaf, NIM ini tidak terdapat dalam daftar mahasiswa Fakultas Syariah dan Hukum Islam.',
      },
      { status: 403 }
    );
  }

  if (!isAllowedProdi(mahasiswa.prodi)) {
    return NextResponse.json(
      {
        ok: false,
        code: 'ineligible_prodi',
        message:
          'Mohon maaf, NIM ini tidak terdapat dalam daftar mahasiswa Fakultas Syariah dan Hukum Islam. Hak pilih hanya dimiliki mahasiswa Hukum Ekonomi Syariah, Hukum Keluarga Islam, dan Hukum Tata Negara.',
      },
      { status: 403 }
    );
  }

  if (mahasiswa.lahir !== tanggalLahir) {
    return NextResponse.json(
      {
        ok: false,
        code: 'birth_mismatch',
        message: 'Tanggal lahir tidak sesuai dengan data mahasiswa.',
      },
      { status: 403 }
    );
  }

  const { data, error } = await supabase.rpc('catat_suara_duta', {
    p_nim: nim,
    p_duta: dutaId,
    p_kunci: voteKey,
  });

  if (error) {
    return NextResponse.json(
      { ok: false, code: 'unavailable', message: 'Pilihan belum tersimpan. Coba lagi.' },
      { status: 500 }
    );
  }

  const result = (data ?? {}) as { status?: string; duta_id?: string };
  if (result.status === 'already' && result.duta_id) {
    const nama = await chosenName(supabase, result.duta_id);
    return NextResponse.json(
      {
        ok: false,
        code: 'already_voted',
        nama,
        pemilih,
        message: pemilih
          ? `Terima kasih, ${pemilih}. Anda telah menggunakan hak pilih bagi ${nama || 'duta'}. Setiap mahasiswa hanya memilih satu kali.`
          : `Terima kasih. Anda telah menggunakan hak pilih bagi ${nama || 'duta'}. Setiap mahasiswa hanya memilih satu kali.`,
      },
      { status: 409 }
    );
  }

  if (result.status !== 'ok') {
    return NextResponse.json(
      { ok: false, code: 'missing', message: 'Duta yang dipilih tidak tersedia.' },
      { status: 404 }
    );
  }

  const nama = await chosenName(supabase, dutaId);
  return NextResponse.json({ ok: true, nama, pemilih });
}
