'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function HoUsersPage() {
  return (
    <DataTablePage
      title="HO / Division Users"
      breadcrumb={['User Management', 'HO Users']}
      apiUrl="/api/users/ho"
      searchPlaceholder="Search name, username, emp code..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'emp_name', label: 'Name', render: (r) => <strong>{String(r.emp_name || '-')}</strong> },
        { key: 'user_name', label: 'Username' },
        { key: 'emp_code', label: 'Emp Code' },
        { key: 'division_id', label: 'Division #' },
        { key: 'team_tag', label: 'Team' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
