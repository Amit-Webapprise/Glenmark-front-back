'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function PosterListPage() {
  const [name, setName] = useState('')
  const [reload, setReload] = useState(0)

  const addPoster = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!name.trim()) return
    await fetch('/api/posters/list', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ activity_name: name }),
    })
    setName('')
    setReload((n) => n + 1)
  }

  return (
    <div>
      <form onSubmit={addPoster} className="d-flex gap-2 mb-3" style={{ maxWidth: 440 }}>
        <input
          className="form-control form-control-sm"
          placeholder="New poster activity name..."
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm">
          Add Activity
        </button>
      </form>
      <DataTablePage
        title="Poster Activities & Media"
        breadcrumb={['Manage Poster Activity', 'Posters']}
        apiUrl="/api/posters/list"
        reloadTrigger={reload}
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'activity_name', label: 'Activity Name', render: (r) => <strong>{String(r.activity_name)}</strong> },
          { key: 'tag_name', label: 'Tag' },
          { key: 'priority', label: 'Priority' },
          { key: 'mediaCount', label: 'Media Items' },
          {
            key: 'status',
            label: 'Status',
            render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} />,
          },
        ]}
      />
    </div>
  )
}
