'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function VendorsPage() {
  return (
    <DataTablePage
      title="Content Repository Vendors"
      breadcrumb={['Content Repository', 'Vendors']}
      apiUrl="/api/content-repository/vendors"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'company_name', label: 'Company', render: (r) => <strong>{String(r.company_name)}</strong> },
        { key: 'name', label: 'Contact Name' },
        { key: 'user_name', label: 'Username' },
        { key: 'email', label: 'Email' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
