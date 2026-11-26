'use client'

import DataTablePage from '@/components/DataTablePage'

export default function CreatePosterAnalyticsPage() {
  return (
    <DataTablePage
      title="Field Poster Generation & Analytics"
      breadcrumb={['Manage Poster Activity', 'Field Analytics']}
      apiUrl="/api/posters/analytics"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'activity_media_field_id', label: 'Media Field #' },
        { key: 'doctor_id', label: 'Doctor #' },
        { key: 'media_generation_status', label: 'Generation Status' },
        { key: 'is_downloaded', label: 'Downloaded', render: (r) => (r.is_downloaded === 1 ? 'Yes' : 'No') },
        { key: 'is_shared', label: 'Shared', render: (r) => (r.is_shared === 1 ? 'Yes' : 'No') },
        {
          key: 'created_at',
          label: 'Created',
          render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleString() : '-'),
        },
      ]}
    />
  )
}
