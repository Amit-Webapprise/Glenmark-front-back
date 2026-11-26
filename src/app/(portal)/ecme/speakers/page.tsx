'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function SpeakersPage() {
  return (
    <DataTablePage
      title="Speaker Management"
      breadcrumb={['eCME', 'Speaker Management']}
      apiUrl="/api/ecme/speakers"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'webinar_id', label: 'Webinar ID' },
        {
          key: 'speaker_data',
          label: 'Speaker Details',
          render: (r) => {
            const sd = (r.speaker_data || {}) as Record<string, unknown>
            return String(sd.speaker_name || sd.name || JSON.stringify(sd))
          },
        },
        {
          key: 'concent_status',
          label: 'Consent Status',
          render: (r) => <StatusBadge value={r.concent_status === 1 ? 'Approved' : 'Pending'} />,
        },
        {
          key: 'consent_mail_send_status',
          label: 'Mail Sent',
          render: (r) => (r.consent_mail_send_status === 1 ? 'Yes' : 'No'),
        },
        {
          key: 'consent_whatsapp_send_status',
          label: 'WhatsApp Sent',
          render: (r) => (r.consent_whatsapp_send_status === 1 ? 'Yes' : 'No'),
        },
      ]}
    />
  )
}
