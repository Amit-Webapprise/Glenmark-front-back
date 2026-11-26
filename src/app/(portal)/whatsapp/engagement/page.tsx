'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function WhatsappEngagementPage() {
  return (
    <DataTablePage
      title="WhatsApp Clicks & Replies"
      breadcrumb={['WhatsApp', 'Engagement']}
      apiUrl="/api/campaigns/whatsapp-engagement"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'campaign_id', label: 'Campaign #' },
        { key: 'wp_no', label: 'WhatsApp Number' },
        { key: 'response_status', label: 'Response Status', render: (r) => <StatusBadge value={String(r.response_status ?? '-')} /> },
        { key: 'send_attempts', label: 'Attempts' },
        {
          key: 'created_at',
          label: 'Created',
          render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleString() : '-'),
        },
      ]}
    />
  )
}
