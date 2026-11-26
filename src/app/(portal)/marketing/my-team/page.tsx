'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MyTeamTasksPage() {
  return (
    <DataTablePage
      title="My Team Tasks & Approvals"
      breadcrumb={['Marketing Activity', 'My Team Tasks']}
      apiUrl="/api/marketing/activities"
      statusTabs={[
        { label: 'All', value: 'all' },
        { label: 'Pre-Review Pending', value: 'PreReviewPending' },
        { label: 'Post-Review Pending', value: 'PostReviewPending' },
        { label: 'Completed', value: 'Completed' },
      ]}
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'activity_unique_id', label: 'Code' },
        { key: 'activityName', label: 'Activity' },
        { key: 'created_by_position_code', label: 'Position Code' },
        { key: 'current_step', label: 'Step' },
        {
          key: 'activity_status',
          label: 'Status',
          render: (r) => <StatusBadge value={String(r.activity_status || 'Draft')} />,
        },
      ]}
    />
  )
}
