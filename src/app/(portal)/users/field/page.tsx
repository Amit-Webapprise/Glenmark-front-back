'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function FieldUsersPage() {
  return (
    <DataTablePage
      title="Field Users"
      breadcrumb={['User Management', 'Field Users']}
      apiUrl="/api/users/field"
      searchPlaceholder="Search name, position code, emp code..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'emp_name', label: 'Name', render: (r) => <strong>{String(r.emp_name || '-')}</strong> },
        { key: 'emp_code', label: 'Emp Code' },
        { key: 'position_code', label: 'Position Code' },
        { key: 'short_designation', label: 'Designation' },
        { key: 'state', label: 'State' },
        { key: 'zone', label: 'Zone' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
