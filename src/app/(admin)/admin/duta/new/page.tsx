"use client";

import PageBreadcrumb from '@/components/common/PageBreadCrumb';
import DutaForm from '@/components/admin/DutaForm';

export default function NewDutaPage() {
  return (
    <div>
      <PageBreadcrumb pageTitle="Tambah Duta" />
      <DutaForm mode="create" />
    </div>
  );
}
