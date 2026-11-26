'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function MailTemplatesPage() {
  return (
    <DataTablePage
      title="Mail Templates"
      breadcrumb={['Mail', 'Templates']}
      apiUrl="/api/campaigns/email-templates"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'campaign_template_name', label: 'Template Name', render: (r) => <strong>{String(r.campaign_template_name || '-')}</strong> },
        { key: 'template_uid', label: 'UID' },
        { key: 'template_status', label: 'Template Status', render: (r) => <StatusBadge value={String(r.template_status || 'draft')} /> },
        { key: 'status', label: 'Active', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
