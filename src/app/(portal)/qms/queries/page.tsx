'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

const qmsStatusMap: Record<number, string> = {
  0: 'Pending',
  1: 'Action Required',
  2: 'In Review',
  3: 'Hold',
  4: 'Closed',
  5: 'Reopened',
}

export default function QmsQueriesPage() {
  return (
    <DataTablePage
      title="QMS Query Management"
      breadcrumb={['QMS & Support', 'Manage Queries']}
      apiUrl="/api/qms/queries"
      searchPlaceholder="Search ticket ID or title..."
      statusTabs={[
        { label: 'All', value: 'all' },
        { label: 'Pending', value: '0' },
        { label: 'Action Required', value: '1' },
        { label: 'In Review', value: '2' },
        { label: 'Hold', value: '3' },
        { label: 'Closed', value: '4' },
        { label: 'Reopened', value: '5' },
      ]}
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'query_ticket_id', label: 'Ticket ID', render: (r) => <strong>{String(r.query_ticket_id)}</strong> },
        { key: 'qms_other_title', label: 'Title' },
        { key: 'division_id', label: 'Division #' },
        {
          key: 'qms_request_status',
          label: 'Status',
          render: (r) => <StatusBadge value={qmsStatusMap[Number(r.qms_request_status)] || 'Pending'} />,
        },
        {
          key: 'created_at',
          label: 'Created',
          render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleString() : '-'),
        },
      ]}
    />
  )
}
