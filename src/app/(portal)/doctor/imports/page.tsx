'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function DoctorImportsPage() {
  return (
    <DataTablePage
      title="Doctor & Brand Import Logs"
      breadcrumb={['Manage Doctor', 'Imports & Logs']}
      apiUrl="/api/doctors/imports"
      searchPlaceholder="Search import file name..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'file_name', label: 'File Name' },
        { key: 'import_type', label: 'Type' },
        { key: 'insert_count', label: 'Inserted', render: (r) => <span className="text-primary fw-semibold">{String(r.insert_count)}</span> },
        { key: 'update_count', label: 'Updated', render: (r) => <span className="text-info fw-semibold">{String(r.update_count)}</span> },
        { key: 'error_count', label: 'Errors', render: (r) => <span className="text-danger fw-semibold">{String(r.error_count)}</span> },
        { key: 'total_count', label: 'Total' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={String(r.status)} /> },
        {
          key: 'created_at',
          label: 'Date',
          render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleString() : '-'),
        },
      ]}
    />
  )
}
