'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function RegisteredFsoPage() {
  return (
    <DataTablePage
      title="Registered FSO / Field Force"
      breadcrumb={['Manage Doctor', 'Registered FSO']}
      apiUrl="/api/doctors/registered-fso"
      searchPlaceholder="Search name, emp code, position code..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'emp_name', label: 'Name', render: (r) => <strong>{String(r.emp_name || '-')}</strong> },
        { key: 'emp_code', label: 'Emp Code' },
        { key: 'position_code', label: 'Position Code' },
        { key: 'short_designation', label: 'Designation' },
        { key: 'headquarter', label: 'HQ' },
        { key: 'state', label: 'State' },
        { key: 'zone', label: 'Zone' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
