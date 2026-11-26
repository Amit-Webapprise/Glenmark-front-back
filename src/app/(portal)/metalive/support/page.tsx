'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MetaSupportQueuePage() {
  return (
    <DataTablePage
      title="Meta Live Support Queue"
      breadcrumb={['Meta Live', 'Support Queue']}
      apiUrl="/api/metalive/support"
      statusTabs={[
        { label: 'All', value: 'all' },
        { label: 'Video Request Pending', value: 'SupportVideoRequestPending' },
        { label: 'FB Post Pending', value: 'FBPostPending' },
        { label: 'Boosting Pending', value: 'FBBoostPending' },
        { label: 'Report Pending', value: 'ReportPending' },
        { label: 'Completed', value: 'Completed' },
      ]}
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'fb_request_id', label: 'Request ID' },
        { key: 'divisionName', label: 'Division' },
        { key: 'topicName', label: 'Topic' },
        { key: 'fb_link', label: 'FB Link', render: (r) => (r.fb_link ? <a href={String(r.fb_link)} target="_blank" rel="noreferrer">View Post</a> : '-') },
        {
          key: 'current_status',
          label: 'Stage',
          render: (r) => <StatusBadge value={String(r.current_status || '-')} />,
        },
      ]}
    />
  )
}
