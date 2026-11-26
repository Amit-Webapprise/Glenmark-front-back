'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function ManageContentRepositoryPage() {
  return (
    <DataTablePage
      title="Manage Content Repository"
      breadcrumb={['Content Repository', 'Review & Approvals']}
      apiUrl="/api/content-repository/manage"
      statusTabs={[
        { label: 'All', value: 'all' },
        { label: 'Medical Approval Pending', value: 'MedicalApprovalPending' },
        { label: 'Returned by Medical', value: 'ReturnedByMedicalTeam' },
        { label: 'Final Review Pending', value: 'MedicalFinalReviewPending' },
        { label: 'Published', value: 'Published' },
      ]}
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'content_id', label: 'Content ID', render: (r) => <strong>{String(r.content_id)}</strong> },
        { key: 'content_title', label: 'Title' },
        { key: 'brandName', label: 'Brand' },
        { key: 'contentTypeName', label: 'Type' },
        { key: 'content_request_status', label: 'Stage', render: (r) => <StatusBadge value={String(r.content_request_status)} /> },
      ]}
    />
  )
}
