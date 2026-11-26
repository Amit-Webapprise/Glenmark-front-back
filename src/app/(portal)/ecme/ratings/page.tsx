'use client'

import DataTablePage from '@/components/DataTablePage'

export default function RatingsPage() {
  return (
    <DataTablePage
      title="Webinar & Speaker Ratings"
      breadcrumb={['eCME', 'Ratings']}
      apiUrl="/api/ecme/ratings"
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'webinar_id', label: 'Webinar #' },
        { key: 'webinar_speaker_id', label: 'Speaker #' },
        { key: 'attendee_id', label: 'Attendee #' },
        {
          key: 'rate',
          label: 'Rating',
          render: (r) => (
            <span className="fw-semibold text-warning">
              <i className="bi bi-star-fill me-1"></i>
              {String(r.rate)} / 5
            </span>
          ),
        },
        {
          key: 'created_at',
          label: 'Submitted',
          render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleString() : '-'),
        },
      ]}
    />
  )
}
