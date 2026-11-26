'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MarketingActivitiesPage() {
  return (
    <DataTablePage
      title="Marketing Activities"
      breadcrumb={['Marketing Activity', 'All Activities']}
      apiUrl="/api/marketing/activities"
      searchPlaceholder="Search activity unique ID or remarks..."
      statusTabs={[
        { label: 'All', value: 'all' },
        { label: 'Draft', value: 'Draft' },
        { label: 'Pre-Allocation', value: 'PreAllocationPending' },
        { label: 'Pre-HO Approval', value: 'PreHOApprovalPending' },
        { label: 'Post-Allocation', value: 'PostAllocationPending' },
        { label: 'Completed', value: 'Completed' },
      ]}
      headerActions={
        <a href="/api/reports?download=marketing" className="btn btn-sm btn-outline-secondary">
          <i className="bi bi-download me-1"></i>Export
        </a>
      }
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'activity_unique_id', label: 'Unique ID', render: (r) => <strong>{String(r.activity_unique_id)}</strong> },
        { key: 'activityName', label: 'Activity' },
        { key: 'divisionName', label: 'Division' },
        { key: 'user_type', label: 'Initiated By' },
        {
          key: 'targetBudget',
          label: 'Budget',
          render: (r) => `₹${Number(r.targetBudget || 0).toLocaleString()}`,
        },
        {
          key: 'activity_date',
          label: 'Activity Date',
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
