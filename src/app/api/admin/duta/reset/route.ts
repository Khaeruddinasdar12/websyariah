import { NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ ok: false, message: 'Masuk sebagai admin terlebih dahulu.' }, { status: 401 });
  }

  const { error } = await supabase.rpc('reset_suara_duta');
  if (error) {
    return NextResponse.json(
      { ok: false, message: 'Suara belum bisa direset. Coba lagi beberapa saat.' },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true });
}
