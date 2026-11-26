'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function SpecialitiesMciPage() {
  const [tab, setTab] = useState<'specialities' | 'mci' | 'dates'>('specialities')

  return (
    <div>
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'specialities' ? 'active' : ''}`} onClick={() => setTab('specialities')}>
            Specialities
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'mci' ? 'active' : ''}`} onClick={() => setTab('mci')}>
            MCI Webinars
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'dates' ? 'active' : ''}`} onClick={() => setTab('dates')}>
            Date Restrictions
          </button>
        </li>
      </ul>

      {tab === 'specialities' && (
        <DataTablePage
          title="Speciality Master"
          breadcrumb={['Masters & Admin', 'Specialities']}
          apiUrl="/api/masters/specialities"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'speciality_name', label: 'Speciality Name' },
            { key: 'speciality_code', label: 'Code' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}

      {tab === 'mci' && (
        <DataTablePage
          title="MCI Webinar Master"
          breadcrumb={['Masters & Admin', 'MCI Webinars']}
          apiUrl="/api/masters/mci-webinar"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'webinar_id', label: 'Webinar ID' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}

      {tab === 'dates' && (
        <DataTablePage
          title="Webinar Date Restrictions"
          breadcrumb={['Masters & Admin', 'Date Restrictions']}
          apiUrl="/api/masters/webinar-date-restriction"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            {
              key: 'restricted_date',
              label: 'Restricted Date',
              render: (r) => (r.restricted_date ? new Date(String(r.restricted_date)).toLocaleDateString() : '-'),
            },
            { key: 'reason', label: 'Reason' },
          ]}
        />
      )}
    </div>
  )
}
