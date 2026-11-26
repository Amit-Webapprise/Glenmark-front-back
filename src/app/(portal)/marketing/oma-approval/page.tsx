'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function OmaApprovalPage() {
  return (
    <DataTablePage
      title="OMA Approval Logs"
      breadcrumb={['Marketing Activity', 'OMA Approval']}
      apiUrl="/api/marketing/oma-approval"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'import_id', label: 'Import #' },
        { key: 'division_name', label: 'Division' },
        { key: 'position_code', label: 'Position Code' },
        { key: 'comments', label: 'Comments' },
        {
          key: 'status',
          label: 'Status',
          render: (r) => <StatusBadge value={r.status === 1 ? 'Completed' : 'Pending'} />,
        },
      ]}
    />
  )
}
