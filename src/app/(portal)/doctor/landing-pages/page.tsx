'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function DoctorLandingPagesPage() {
  return (
    <DataTablePage
      title="Doctor Landing Pages"
      breadcrumb={['Manage Doctor', 'Doctor Landing Pages']}
      apiUrl="/api/doctors/landing-pages"
      searchPlaceholder="Search doctor name, clinic, UID..."
      columns={[
        { key: 'sr', label: '#', render: (_r, i) => i + 1 },
        { key: 'uid', label: 'UID', render: (r) => <strong>{String(r.uid)}</strong> },
        { key: 'doctor_name', label: 'Doctor Name' },
        { key: 'qualification', label: 'Qualification' },
        { key: 'speciality', label: 'Speciality' },
        { key: 'clinic_name', label: 'Clinic' },
        { key: 'qr_generate_status', label: 'QR Ready', render: (r) => <StatusBadge value={r.qr_generate_status === 1 ? 'Completed' : 'Pending'} /> },
        { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
      ]}
    />
  )
}
