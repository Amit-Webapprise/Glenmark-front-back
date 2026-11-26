'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function WhatsappTemplatesPage() {
  return (
    <DataTablePage
      title="WhatsApp Templates"
      breadcrumb={['WhatsApp', 'Templates']}
      apiUrl="/api/campaigns/whatsapp-templates"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'campaign_template_name', label: 'Template Name', render: (r) => <strong>{String(r.campaign_template_name || '-')}</strong> },
        { key: 'template_uid', label: 'Template UID' },
        { key: 'content_text', label: 'Content Preview', render: (r) => String(r.content_text || '').slice(0, 80) },
        { key: 'template_status', label: 'Approval', render: (r) => <StatusBadge value={String(r.template_status || 'draft')} /> },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
