'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MyTasksPage() {
  return (
    <DataTablePage
      title="My Marketing Tasks"
      breadcrumb={['Marketing Activity', 'My Tasks']}
      apiUrl="/api/marketing/my-tasks"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'activity_unique_id', label: 'Activity Code' },
        { key: 'activity_remarks', label: 'Remarks' },
        {
          key: 'activity_date',
          label: 'Date',
          render: (r) => (r.activity_date ? new Date(String(r.activity_date)).toLocaleDateString() : '-'),
        },
        {
          key: 'activity_status',
          label: 'Status',
          render: (r) => <StatusBadge value={String(r.activity_status || 'Draft')} />,
        },
      ]}
    />
  )
}
