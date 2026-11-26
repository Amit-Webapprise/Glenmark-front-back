'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function GeographyMastersPage() {
  const [tab, setTab] = useState<'states' | 'cities'>('states')

  return (
    <div>
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'states' ? 'active' : ''}`} onClick={() => setTab('states')}>
            States
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'cities' ? 'active' : ''}`} onClick={() => setTab('cities')}>
            Cities
          </button>
        </li>
      </ul>

      {tab === 'states' ? (
        <DataTablePage
          title="State Master"
          breadcrumb={['Masters & Admin', 'States']}
          apiUrl="/api/masters/states"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'state_name', label: 'State Name' },
            { key: 'alias', label: 'Alias' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      ) : (
        <DataTablePage
          title="City Master"
          breadcrumb={['Masters & Admin', 'Cities']}
          apiUrl="/api/masters/cities"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'city_name', label: 'City Name' },
            { key: 'state_id', label: 'State #' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}
    </div>
  )
}
