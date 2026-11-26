'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MarketingLibraryPage() {
  return (
    <DataTablePage
      title="Marketing Activity Library"
      breadcrumb={['Marketing Activity', 'Library']}
      apiUrl="/api/marketing/library"
      searchPlaceholder="Search activity setup name..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'activity_name', label: 'Activity Name', render: (r) => <strong>{String(r.activity_name)}</strong> },
        { key: 'sub_category_id', label: 'Sub-Category #' },
        {
          key: 'target_budget',
          label: 'Target Budget',
          render: (r) => `₹${Number(r.target_budget || 0).toLocaleString()}`,
        },
        {
          key: 'activity_start_date',
          label: 'Start Date',
          render: (r) => (r.activity_start_date ? new Date(String(r.activity_start_date)).toLocaleDateString() : '-'),
        },
        {
          key: 'activity_end_date',
          label: 'End Date',
          render: (r) => (r.activity_end_date ? new Date(String(r.activity_end_date)).toLocaleDateString() : '-'),
        },
        {
          key: 'status',
          label: 'Status',
          render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} />,
        },
      ]}
    />
  )
}
