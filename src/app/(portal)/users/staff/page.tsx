'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function StaffUsersPage() {
  return (
    <DataTablePage
      title="Staff / Support Users"
      breadcrumb={['User Management', 'Staff Users']}
      apiUrl="/api/users/staff"
      searchPlaceholder="Search staff name or username..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'emp_name', label: 'Name', render: (r) => <strong>{String(r.emp_name || '-')}</strong> },
        { key: 'user_name', label: 'Username' },
        { key: 'email', label: 'Email' },
        { key: 'team_tag', label: 'Team' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
