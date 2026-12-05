"use client";

import React, { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import ComponentCard from '@/components/common/ComponentCard';
import Input from '@/components/form/input/InputField';
import Label from '@/components/form/Label';
import { supabase } from '@/lib/supabase';
import { getSupabaseErrorMessage } from '@/lib/fetchKategoriPegawai';
import type { Duta } from '@/types/duta';
import { useToast } from '@/context/ToastContext';

type DutaFormProps = {
  mode: 'create' | 'edit';
  initial?: Duta;
};

function blankToNull(value: string) {
  const trimmed = value.trim();
  return trimmed ? trimmed : null;
}

export default function DutaForm({ mode, initial }: DutaFormProps) {
  const router = useRouter();
  const { showError, showSuccess } = useToast();
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [nama, setNama] = useState(initial?.nama || '');
  const [nim, setNim] = useState(initial?.nim || '');
  const [prodi, setProdi] = useState(initial?.prodi || '');
  const [semester, setSemester] = useState(initial?.semester || '');
  const [foto, setFoto] = useState(initial?.foto || '');
  const [urut, setUrut] = useState(initial?.urut != null ? String(initial.urut) : '');
  const [aktif, setAktif] = useState(initial?.aktif ?? true);

  const uploadFoto = async (file: File) => {
    setUploading(true);
    try {
      const ext = file.name.split('.').pop()?.toLowerCase() || 'jpg';
      const path = `duta/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from('images').upload(path, file, {
        cacheControl: '3600',
        upsert: false,
      });
      if (error) throw error;
      const { data } = supabase.storage.from('images').getPublicUrl(path);
      setFoto(data.publicUrl);
      showSuccess('Foto tersimpan', 'Foto sudah diunggah. Klik Simpan untuk menyimpan data.');
    } catch (error: unknown) {
      showError('Gagal mengunggah', getSupabaseErrorMessage(error, 'Foto tidak terunggah'));
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!nama.trim()) {
      showError('Form tidak lengkap', 'Nama wajib diisi');
      return;
    }
    if (urut.trim() && (!Number.isInteger(Number(urut)) || Number(urut) < 1)) {
      showError('Form tidak lengkap', 'Urutan harus berupa angka mulai dari 1');
      return;
    }

    setSaving(true);
    try {
      let nextUrut = urut.trim() ? Number(urut) : null;
      if (nextUrut == null && mode === 'create') {
        const { data } = await supabase
          .from('duta')
          .select('urut')
          .order('urut', { ascending: false, nullsFirst: false })
          .limit(1);
        const highest = data?.[0]?.urut;
        nextUrut = (typeof highest === 'number' ? highest : 0) + 1;
      }

      const payload = {
        nama: nama.trim(),
        nim: blankToNull(nim),
        prodi: blankToNull(prodi),
        semester: blankToNull(semester),
        foto: blankToNull(foto),
        urut: nextUrut,
        aktif,
        updated_at: new Date().toISOString(),
      };

      const query =
        mode === 'edit' && initial
          ? supabase.from('duta').update(payload).eq('id', initial.id)
          : supabase.from('duta').insert([payload]);
      const { error } = await query;
      if (error) throw error;
      showSuccess('Berhasil', mode === 'edit' ? 'Data duta diperbarui' : 'Duta ditambahkan');
      router.push('/admin/duta');
    } catch (error: unknown) {
      showError('Gagal menyimpan', getSupabaseErrorMessage(error, 'Gagal menyimpan duta'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <ComponentCard title={mode === 'edit' ? 'Edit Duta' : 'Form Duta'}>
      <form onSubmit={handleSubmit} className="space-y-6">
        <div>
          <Label>
            Nama <span className="text-error-500">*</span>
          </Label>
          <Input type="text" value={nama} onChange={(e) => setNama(e.target.value)} required disabled={saving} />
        </div>
        <div className="grid gap-6 md:grid-cols-2">
          <div>
            <Label>NIM</Label>
            <Input type="text" value={nim} onChange={(e) => setNim(e.target.value)} disabled={saving} />
          </div>
          <div>
            <Label>Semester</Label>
            <Input type="text" value={semester} onChange={(e) => setSemester(e.target.value)} disabled={saving} />
          </div>
        </div>
        <div>
          <Label>Program studi</Label>
          <Input
            type="text"
            value={prodi}
            onChange={(e) => setProdi(e.target.value)}
            placeholder="Hukum Tata Negara"
            disabled={saving}
          />
        </div>
        <div>
          <Label>Urutan tampil</Label>
          <Input type="number" min="1" step={1} value={urut} onChange={(e) => setUrut(e.target.value)} disabled={saving} />
        </div>
        <div>
          <Label>Foto</Label>
          {foto ? (
            <img src={foto} alt="" className="mb-3 h-40 w-32 rounded-lg object-cover" />
          ) : null}
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            disabled={saving || uploading}
            onChange={(event) => {
              const file = event.target.files?.[0];
              if (file) uploadFoto(file);
            }}
          />
        </div>
        <label className="flex items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
          <input type="checkbox" checked={aktif} onChange={(e) => setAktif(e.target.checked)} disabled={saving} />
          Tampilkan di halaman pemilihan
        </label>
        <div className="flex gap-4">
          <button
            type="submit"
            disabled={saving || uploading}
            className="px-6 py-2 bg-brand-500 text-white rounded-lg hover:bg-brand-600 disabled:opacity-50"
          >
            {saving ? 'Menyimpan...' : 'Simpan'}
          </button>
          <Link href="/admin/duta" className="px-6 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600">
            Batal
          </Link>
        </div>
      </form>
    </ComponentCard>
  );
}
