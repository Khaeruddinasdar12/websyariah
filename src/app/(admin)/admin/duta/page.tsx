"use client";

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import PageBreadcrumb from '@/components/common/PageBreadCrumb';
import ComponentCard from '@/components/common/ComponentCard';
import { supabase } from '@/lib/supabase';
import AdminTableActions from '@/components/admin/AdminTableActions';
import { getSupabaseErrorMessage } from '@/lib/fetchKategoriPegawai';
import type { Duta } from '@/types/duta';
import { useToast } from '@/context/ToastContext';
import { useConfirm } from '@/hooks/useConfirm';
import ConfirmDialog from '@/components/ui/confirm-dialog/ConfirmDialog';
import './admin-duta.css';

type Pemilih = {
  nim: string;
  nama: string;
  prodi: string;
  dutaId: string;
};

function PemilihTable({ duta, voters }: { duta: Duta | null; voters: Pemilih[] }) {
  const list = voters.filter((item) => item.dutaId === duta?.id);
  if (!duta) return null;
  if (list.length === 0) {
    return <p>Belum ada mahasiswa yang memilih duta ini.</p>;
  }

  return (
    <div className="voter-table-wrap" tabIndex={0} role="region" aria-labelledby="pemilih-caption">
      <table>
        <caption id="pemilih-caption">Daftar pemilih {duta.nama}</caption>
        <thead>
          <tr>
            <th scope="col">Nama</th>
            <th scope="col">NIM</th>
            <th scope="col">Program studi</th>
          </tr>
        </thead>
        <tbody>
          {list.map((item) => (
            <tr key={item.nim}>
              <th scope="row">{item.nama || 'Nama tidak ada di data'}</th>
              <td>{item.nim}</td>
              <td>{item.prodi || '-'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

export default function DutaAdminPage() {
  const router = useRouter();
  const { showError, showSuccess } = useToast();
  const { confirm, isOpen, options, isLoading, handleConfirm, handleCancel } = useConfirm();
  const resetRef = useRef<HTMLDialogElement>(null);
  const votersRef = useRef<HTMLDialogElement>(null);
  const [rows, setRows] = useState<Duta[]>([]);
  const [votes, setVotes] = useState<Record<string, number>>({});
  const [voters, setVoters] = useState<Pemilih[]>([]);
  const [voterDuta, setVoterDuta] = useState<Duta | null>(null);
  const [loading, setLoading] = useState(true);
  const [savingOrder, setSavingOrder] = useState(false);
  const [resetting, setResetting] = useState(false);

  const fetchRows = async () => {
    try {
      const [{ data, error }, suara] = await Promise.all([
        supabase
          .from('duta')
          .select('id, nama, nim, prodi, semester, foto, aktif, urut, created_at')
          .order('urut', { ascending: true, nullsFirst: false })
          .order('created_at', { ascending: true }),
        supabase.from('duta_suara').select('duta_id'),
      ]);
      if (error) throw error;
      setRows((data || []) as Duta[]);
      const counts: Record<string, number> = {};
      (suara.data || []).forEach((row) => {
        const id = String(row.duta_id);
        counts[id] = (counts[id] || 0) + 1;
      });
      setVotes(counts);
      const pemilihResponse = await fetch('/api/admin/duta/pemilih');
      if (pemilihResponse.ok) {
        const payload = await pemilihResponse.json();
        setVoters(payload.pemilih || []);
      }
    } catch (error: unknown) {
      showError('Gagal memuat', getSupabaseErrorMessage(error, 'Gagal memuat duta'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRows();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const moveRow = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= rows.length || savingOrder) return;
    const next = [...rows];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    setRows(next);
    setSavingOrder(true);
    try {
      const results = await Promise.all(
        next.map((row, position) => supabase.from('duta').update({ urut: position + 1 }).eq('id', row.id))
      );
      const failed = results.find((result) => result.error);
      if (failed?.error) throw failed.error;
      setRows(next.map((row, position) => ({ ...row, urut: position + 1 })));
    } catch (error: unknown) {
      showError('Gagal menyimpan urutan', getSupabaseErrorMessage(error, 'Gagal mengubah urutan'));
      fetchRows();
    } finally {
      setSavingOrder(false);
    }
  };

  const openVoters = (item: Duta) => {
    setVoterDuta(item);
  };

  useEffect(() => {
    if (!voterDuta) return;
    const dialog = votersRef.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, [voterDuta]);

  const resetVotes = async () => {
    const dialog = resetRef.current;
    if (!dialog) return;
    const value = dialog.returnValue;
    dialog.returnValue = '';
    if (value !== 'reset' || resetting) return;
    setResetting(true);
    try {
      const response = await fetch('/api/admin/duta/reset', { method: 'POST' });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || 'Gagal mereset suara');
      showSuccess('Berhasil', 'Semua suara dikembalikan ke 0');
      fetchRows();
    } catch (error: unknown) {
      showError('Gagal mereset', error instanceof Error ? error.message : 'Gagal mereset suara');
    } finally {
      setResetting(false);
    }
  };

  const handleDelete = async (item: Duta) => {
    const confirmed = await confirm({
      title: 'Hapus Duta',
      message: `Hapus ${item.nama}? Duta yang sudah dipilih mahasiswa tidak dapat dihapus.`,
      confirmText: 'Ya, Hapus',
      cancelText: 'Batal',
      type: 'danger',
    });
    if (!confirmed) return;
    try {
      const { error } = await supabase.from('duta').delete().eq('id', item.id);
      if (error) throw error;
      showSuccess('Berhasil', 'Duta dihapus');
      fetchRows();
    } catch (error: unknown) {
      showError('Gagal menghapus', getSupabaseErrorMessage(error, 'Duta yang sudah menerima suara tidak dapat dihapus'));
    }
  };

  if (loading) {
    return (
      <div>
        <PageBreadcrumb pageTitle="Duta" />
        <div className="text-center py-10">Memuat data...</div>
      </div>
    );
  }

  const totalVotes = Object.values(votes).reduce((sum, count) => sum + count, 0);

  return (
    <div>
      <PageBreadcrumb pageTitle="Duta" />
      <ComponentCard title="Daftar Duta">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link href="/admin/duta/new" className="inline-block px-4 py-2 text-white bg-brand-500 rounded-lg hover:bg-brand-600">
            Tambah Duta
          </Link>
          <div className="flex items-center gap-3">
            <p className="text-sm text-gray-500">{totalVotes} suara masuk</p>
            <button
              type="button"
              className="rounded-lg border border-red-300 px-4 py-2 text-sm text-red-700 disabled:opacity-50"
              onClick={() => resetRef.current?.showModal()}
              disabled={resetting}
            >
              Reset suara
            </button>
          </div>
        </div>
        <p className="mb-4 text-sm text-gray-500 dark:text-gray-400">
          Lengkapi NIM, program studi, dan semester. Hanya duta yang ditandai tampil yang muncul di halaman pemilihan.
        </p>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="text-xs uppercase bg-gray-50 dark:bg-gray-800">
              <tr>
                <th className="px-4 py-3">Urutan</th>
                <th className="px-4 py-3">Nama</th>
                <th className="px-4 py-3">Prodi</th>
                <th className="px-4 py-3">Semester</th>
                <th className="px-4 py-3">Suara</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {rows.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-gray-500">
                    Belum ada duta
                  </td>
                </tr>
              ) : (
                rows.map((item, index) => (
                  <tr key={item.id} className="border-b dark:border-gray-700">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <span className="w-5 text-gray-500">{index + 1}</span>
                        <button
                          type="button"
                          disabled={index === 0 || savingOrder}
                          onClick={() => moveRow(index, -1)}
                          className="rounded border border-gray-300 px-2 py-1 text-xs disabled:opacity-40"
                        >
                          Naik
                        </button>
                        <button
                          type="button"
                          disabled={index === rows.length - 1 || savingOrder}
                          onClick={() => moveRow(index, 1)}
                          className="rounded border border-gray-300 px-2 py-1 text-xs disabled:opacity-40"
                        >
                          Turun
                        </button>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {item.foto ? <img src={item.foto} alt="" className="h-12 w-9 rounded object-cover" /> : null}
                        <div>
                          <div>{item.nama}</div>
                          <div className="text-xs text-gray-500">{item.nim || 'NIM belum diisi'}</div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{item.prodi || '-'}</td>
                    <td className="px-4 py-3">{item.semester || '-'}</td>
                    <td className="px-4 py-3">{votes[item.id] || 0}</td>
                    <td className="px-4 py-3">{item.aktif ? 'Tampil' : 'Disembunyikan'}</td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          className="rounded border border-gray-300 px-2 py-1 text-xs"
                          onClick={() => openVoters(item)}
                        >
                          Lihat pemilih
                        </button>
                        <AdminTableActions
                          onEdit={() => router.push(`/admin/duta/${item.id}/edit`)}
                          onDelete={() => handleDelete(item)}
                        />
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </ComponentCard>
      <dialog ref={resetRef} className="admin-duta-dialog" aria-labelledby="reset-suara-title" onClose={resetVotes}>
        <h1 id="reset-suara-title">Reset semua suara?</h1>
        <p>Semua pilihan mahasiswa dihapus dan jumlah suara setiap duta kembali ke 0.</p>
        <form method="dialog" className="admin-duta-actions">
          <button type="submit" value="cancel" autoFocus className="rounded-lg border border-gray-300 px-4 py-2 text-sm">
            Batal
          </button>
          <button type="submit" value="reset" className="rounded-lg bg-red-600 px-4 py-2 text-sm text-white">
            Ya, reset
          </button>
        </form>
      </dialog>

      <dialog
        ref={votersRef}
        className="admin-duta-dialog"
        aria-labelledby="pemilih-duta-title"
        closedby="any"
        onClose={() => setVoterDuta(null)}
      >
        <h1 id="pemilih-duta-title">Pemilih {voterDuta?.nama}</h1>
        <PemilihTable duta={voterDuta} voters={voters} />
        <form method="dialog" className="admin-duta-actions">
          <button type="submit" className="rounded-lg border border-gray-300 px-4 py-2 text-sm" autoFocus>
            Tutup
          </button>
        </form>
      </dialog>

      {options && (
        <ConfirmDialog
          isOpen={isOpen}
          onClose={handleCancel}
          onConfirm={handleConfirm}
          title={options.title}
          message={options.message}
          confirmText={options.confirmText}
          cancelText={options.cancelText}
          type={options.type}
          isLoading={isLoading}
        />
      )}
    </div>
  );
}
