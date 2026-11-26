'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function FbLivePage() {
  return (
    <DataTablePage
      title="FB Live Video Requests"
      breadcrumb={['Meta Live', 'FB Live Videos']}
      apiUrl="/api/metalive/videos"
      searchPlaceholder="Search FB request ID..."
      statusTabs={[
        { label: 'All', value: 'all' },
        { label: 'SH Approval Pending', value: 'RequestSHApprovalPending' },
        { label: 'HO Approval Pending', value: 'HOApprovalPending' },
        { label: 'FB Post Pending', value: 'FBPostPending' },
        { label: 'Boosting Pending', value: 'FBBoostPending' },
        { label: 'Completed', value: 'Completed' },
        { label: 'HO Rejected', value: 'HORequestRejected' },
      ]}
      headerActions={
        <a href="/api/reports?download=fb_live" className="btn btn-sm btn-outline-secondary">
          <i className="bi bi-download me-1"></i>Export
        </a>
      }
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'fb_request_id', label: 'Request ID', render: (r) => <strong>{String(r.fb_request_id || `#${r.id}`)}</strong> },
        { key: 'divisionName', label: 'Division' },
        { key: 'topicName', label: 'Topic' },
        { key: 'brandName', label: 'Brand' },
        { key: 'video_views', label: 'FB Views', render: (r) => Number(r.video_views || 0).toLocaleString() },
        { key: 'ig_video_views', label: 'IG Views', render: (r) => Number(r.ig_video_views || 0).toLocaleString() },
        {
          key: 'current_status',
          label: 'Status',
          render: (r) => <StatusBadge value={String(r.current_status || 'Pending')} />,
        },
      ]}
    />
  )
}
