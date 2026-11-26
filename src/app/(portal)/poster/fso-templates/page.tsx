'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function FsoTemplatesPage() {
  return (
    <DataTablePage
      title="FSO WhatsApp / Media Templates"
      breadcrumb={['Manage Poster Activity', 'FSO Templates']}
      apiUrl="/api/posters/fso-templates"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'fso_template_name', label: 'Template Name', render: (r) => <strong>{String(r.fso_template_name || '-')}</strong> },
        { key: 'message', label: 'Message Preview', render: (r) => String(r.message || '').slice(0, 80) },
        {
          key: 'status',
          label: 'Status',
          render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} />,
        },
      ]}
    />
  )
}
