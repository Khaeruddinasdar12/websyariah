"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';
import DutaForm from '@/components/admin/DutaForm';
import { supabase } from '@/lib/supabase';
import { getSupabaseErrorMessage } from '@/lib/fetchKategoriPegawai';
import type { Duta } from '@/types/duta';
import { useToast } from '@/context/ToastContext';

export default function EditDutaPage() {
  const params = useParams();
  const router = useRouter();
  const { showError } = useToast();
  const [row, setRow] = useState<Duta | null>(null);
  const [loading, setLoading] = useState(true);
  const dutaId = Array.isArray(params.id) ? params.id[0] : params.id;

  useEffect(() => {
    if (!dutaId) return;
    const load = async () => {
      try {
        const { data, error } = await supabase.from('duta').select('*').eq('id', dutaId).single();
        if (error) throw error;
        setRow(data as Duta);
      } catch (error: unknown) {
        showError('Gagal memuat', getSupabaseErrorMessage(error, 'Gagal memuat duta'));
        router.push('/admin/duta');
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [dutaId, router, showError]);

  if (loading) {
    return (
      <div>
        <PageBreadcrumb pageTitle="Edit Duta" />
        <div className="text-center py-10">Memuat data...</div>
      </div>
    );
  }

  if (!row) return null;

  return (
    <div>
      <PageBreadcrumb pageTitle="Edit Duta" />
      <DutaForm mode="edit" initial={row} />
    </div>
  );
}
