'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function ParticipantsPage() {
  return (
    <DataTablePage
      title="Participant Management"
      breadcrumb={['eCME', 'Participant Management']}
      apiUrl="/api/ecme/participants"
      searchPlaceholder="Search name, email, mobile..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'webinar_id', label: 'Webinar #' },
        { key: 'attendee_name', label: 'Participant Name' },
        { key: 'email', label: 'Email' },
        { key: 'mobile_no', label: 'Mobile' },
        {
          key: 'is_doctor',
          label: 'Type',
          render: (r) => (r.is_doctor === 1 ? 'Doctor' : 'Employee / Guest'),
        },
        {
          key: 'is_attendee',
          label: 'Attended',
          render: (r) => <StatusBadge value={r.is_attendee === 1 ? 'Completed' : 'Pending'} />,
        },
      ]}
    />
  )
}
