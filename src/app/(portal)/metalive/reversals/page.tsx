'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function RejectionReversalPage() {
  return (
    <DataTablePage
      title="Rejection Reversal Videos"
      breadcrumb={['Meta Live', 'Rejection Reversal']}
      apiUrl="/api/metalive/reversals"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'fb_request_id', label: 'Request ID' },
        { key: 'divisionName', label: 'Division' },
        { key: 'topicName', label: 'Topic' },
        {
          key: 'current_status',
          label: 'Rejection Status',
          render: (r) => <StatusBadge value={String(r.current_status || 'Rejected')} />,
        },
      ]}
    />
  )
}
