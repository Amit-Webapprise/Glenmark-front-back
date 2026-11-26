'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function PmtMmUsersPage() {
  return (
    <DataTablePage
      title="PMT / MM Users"
      breadcrumb={['User Management', 'PMT / MM Users']}
      apiUrl="/api/users/pmt-mm"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'name', label: 'Name' },
        { key: 'email', label: 'Email' },
        { key: 'division_id', label: 'Division #' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
