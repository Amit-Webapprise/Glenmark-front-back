'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MailLogsPage() {
  return (
    <DataTablePage
      title="Email Dispatch Logs"
      breadcrumb={['Mail', 'Mail Logs']}
      apiUrl="/api/campaigns/email-logs"
      searchPlaceholder="Search recipient or subject..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'to_email', label: 'To Email' },
        { key: 'subject', label: 'Subject' },
        { key: 'event_type', label: 'Event Type' },
        { key: 'send_status', label: 'Status', render: (r) => <StatusBadge value={r.send_status === 'Y' ? 'Sent' : 'Failed'} /> },
        {
          key: 'sent_time',
          label: 'Sent Time',
          render: (r) => (r.sent_time ? new Date(String(r.sent_time)).toLocaleString() : '-'),
        },
      ]}
    />
  )
}
