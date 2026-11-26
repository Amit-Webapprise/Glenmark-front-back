'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MetaViewsPage() {
  return (
    <DataTablePage
      title="FB Live Views & Import Logs"
      breadcrumb={['Meta Live', 'Views & Imports']}
      apiUrl="/api/metalive/views"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'id', label: 'Log ID' },
        { key: 'fb_request_id', label: 'FB Request ID' },
        { key: 'video_views', label: 'Views' },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={String(r.status ?? 'completed')} /> },
        {
          key: 'created_at',
          label: 'Created',
          render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleString() : '-'),
        },
      ]}
    />
  )
}
