'use client'

import Link from 'next/link'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function DraftWebinarsPage() {
  return (
    <DataTablePage
      title="Draft Webinars"
      breadcrumb={['eCME', 'Draft Webinars']}
      apiUrl="/api/webinars?status=Draft"
      searchPlaceholder="Search draft webinar ID..."
      headerActions={
        <Link href="/ecme/create" className="btn btn-sm btn-primary">
          <i className="bi bi-plus-lg me-1"></i>New Draft
        </Link>
      }
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        {
          key: 'webinar_id',
          label: 'Webinar ID',
          render: (r) => (
            <Link href={`/ecme/webinars/${r.id}`} className="fw-semibold text-decoration-none">
              {String(r.webinar_id || `#${r.id}`)}
            </Link>
          ),
        },
        { key: 'topicName', label: 'Topic' },
        { key: 'divisionName', label: 'Division' },
        {
          key: 'webinar_date',
          label: 'Date',
          render: (r) => (r.webinar_date ? new Date(String(r.webinar_date)).toLocaleDateString() : '-'),
        },
        {
          key: 'webinar_step_status',
          label: 'Status',
          render: (r) => <StatusBadge value={String(r.webinar_step_status || 'Draft')} />,
        },
      ]}
    />
  )
}
