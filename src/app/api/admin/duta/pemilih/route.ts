import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';
import { findPemilih } from '@/lib/pemilihDuta';

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ ok: false, message: 'Masuk sebagai admin terlebih dahulu.' }, { status: 401 });
  }

  const { data, error } = await supabase
    .from('duta_suara')
    .select('nim, duta_id, created_at')
    .order('created_at', { ascending: true });

  if (error) {
    return NextResponse.json({ ok: false, message: 'Daftar pemilih gagal dimuat.' }, { status: 500 });
  }

  const pemilih = (data || []).map((row) => {
    const lokal = findPemilih(String(row.nim));
    return {
      nim: String(row.nim),
      nama: lokal?.nama || '',
      prodi: lokal?.prodi || '',
      dutaId: String(row.duta_id),
      waktu: row.created_at,
    };
  });

  return NextResponse.json({ ok: true, pemilih });
}
