'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function TerritoryDivisionsPage() {
  const [tab, setTab] = useState<'divisions' | 'clusters' | 'overrides'>('divisions')

  return (
    <div>
      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'divisions' ? 'active' : ''}`} onClick={() => setTab('divisions')}>
            Divisions
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'clusters' ? 'active' : ''}`} onClick={() => setTab('clusters')}>
            Clusters
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'overrides' ? 'active' : ''}`} onClick={() => setTab('overrides')}>
            Territory Overrides
          </button>
        </li>
      </ul>

      {tab === 'divisions' && (
        <DataTablePage
          title="Divisions Master"
          breadcrumb={['Masters & Admin', 'Divisions']}
          apiUrl="/api/masters/divisions"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'division_name', label: 'Division Name', render: (r) => <strong>{String(r.division_name)}</strong> },
            { key: 'division_code', label: 'Code' },
            { key: 'abbreviation', label: 'Abbreviation' },
            { key: 'team_tag', label: 'Team' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}

      {tab === 'clusters' && (
        <DataTablePage
          title="Clusters Master"
          breadcrumb={['Masters & Admin', 'Clusters']}
          apiUrl="/api/masters/clusters"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'cluster_name', label: 'Cluster Name' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}

      {tab === 'overrides' && (
        <DataTablePage
          title="Territory Override Mapping"
          breadcrumb={['Masters & Admin', 'Territory Overrides']}
          apiUrl="/api/masters/territory-override"
          columns={[
            { key: 'sr', label: '#', render: (_r, i) => i + 1 },
            { key: 'division_id', label: 'Division #' },
            { key: 'source_territory', label: 'Source Territory' },
            { key: 'override_territory', label: 'Override Territory' },
            { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status ? 'Active' : 'Inactive'} /> },
          ]}
        />
      )}
    </div>
  )
}
