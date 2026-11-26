'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function ContentRepositoryPage() {
  return (
    <DataTablePage
      title="Published Content Repository"
      breadcrumb={['Content Repository', 'Published Content']}
      apiUrl="/api/content-repository/published"
      searchPlaceholder="Search title, content ID, PYC code..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'content_id', label: 'Content ID', render: (r) => <strong>{String(r.content_id)}</strong> },
        { key: 'content_title', label: 'Title' },
        { key: 'brandName', label: 'Brand' },
        { key: 'contentTypeName', label: 'Type' },
        { key: 'pyc_code', label: 'PYC Code' },
        { key: 'content_request_status', label: 'Status', render: (r) => <StatusBadge value={String(r.content_request_status)} /> },
      ]}
    />
  )
}
