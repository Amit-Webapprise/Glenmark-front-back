'use client'

import Link from 'next/link'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function WebinarsPage() {
  return (
    <DataTablePage
      title="Webinar Management"
      breadcrumb={['eCME', 'Webinars']}
      apiUrl="/api/webinars"
      searchPlaceholder="Search webinar ID..."
      statusTabs={[
        { label: 'All', value: 'all' },
        { label: 'Draft', value: 'Draft' },
        { label: 'Approval Pending', value: 'ApprovalPending' },
        { label: 'Under Process', value: 'UnderProcess' },
        { label: 'Under Design', value: 'UnderDesign' },
        { label: 'Scheduled', value: 'Scheduled' },
        { label: 'Live', value: 'Live' },
        { label: 'Completed', value: 'Completed' },
        { label: 'Cancelled', value: 'Cancelled' },
      ]}
      headerActions={
        <>
          <a href="/api/reports?download=webinars" className="btn btn-sm btn-outline-secondary">
            <i className="bi bi-download me-1"></i>Export
          </a>
          <Link href="/ecme/create" className="btn btn-sm btn-primary">
            <i className="bi bi-plus-lg me-1"></i>Create Webinar
          </Link>
        </>
      }
      columns={[
        { key: 'sr', label: '#', render: (_r, idx) => idx + 1 },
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
        { key: 'typeName', label: 'Type' },
        {
          key: 'webinar_date',
          label: 'Date',
          render: (r) =>
            r.webinar_date ? new Date(String(r.webinar_date)).toLocaleDateString() : '-',
        },
        { key: 'speakerCount', label: 'Speakers' },
        { key: 'attendeeCount', label: 'Attendees' },
        {
          key: 'webinar_step_status',
          label: 'Status',
          render: (r) => <StatusBadge value={String(r.webinar_step_status || 'Draft')} />,
        },
        {
          key: 'actions',
          label: 'Actions',
          render: (r) => (
            <Link href={`/ecme/webinars/${r.id}`} className="btn btn-xs btn-outline-primary btn-sm py-0 px-2">
              <i className="bi bi-eye me-1"></i>Details
            </Link>
          ),
        },
      ]}
    />
  )
}
