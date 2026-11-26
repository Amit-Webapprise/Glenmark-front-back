'use client'

import { useEffect, useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function WebinarTopicsPage() {
  const [showAdd, setShowAdd] = useState(false)
  const [topicName, setTopicName] = useState('')
  const [brandId, setBrandId] = useState('')
  const [brands, setBrands] = useState<Array<{ id: number; brand_name: string }>>([])
  const [reload, setReload] = useState(0)

  useEffect(() => {
    fetch('/api/ecme/meta')
      .then((r) => r.json())
      .then((d) => {
        if (d.brands) {
          setBrands(d.brands)
          if (d.brands[0]) setBrandId(String(d.brands[0].id))
        }
      })
  }, [])

  const saveTopic = async (e: React.FormEvent) => {
    e.preventDefault()
    const res = await fetch('/api/ecme/topics', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ webinar_topic_name: topicName, brand_id: brandId }),
    })
    if (res.ok) {
      setTopicName('')
      setShowAdd(false)
      setReload((n) => n + 1)
    }
  }

  return (
    <div>
      {showAdd && (
        <div className="card mb-3 border-primary">
          <div className="card-body">
            <h6 className="fw-semibold mb-3">Add Webinar Topic</h6>
            <form onSubmit={saveTopic} className="row g-2 align-items-end">
              <div className="col-md-5">
                <label className="form-label small">Topic Name</label>
                <input
                  className="form-control form-control-sm"
                  value={topicName}
                  onChange={(e) => setTopicName(e.target.value)}
                  required
                />
              </div>
              <div className="col-md-4">
                <label className="form-label small">Brand</label>
                <select
                  className="form-select form-select-sm"
                  value={brandId}
                  onChange={(e) => setBrandId(e.target.value)}
                >
                  {brands.map((b) => (
                    <option key={b.id} value={b.id}>
                      {b.brand_name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="col-md-3 d-flex gap-2">
                <button type="submit" className="btn btn-primary btn-sm">
                  Save
                </button>
                <button
                  type="button"
                  className="btn btn-outline-secondary btn-sm"
                  onClick={() => setShowAdd(false)}
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <DataTablePage
        title="Webinar Topics"
        breadcrumb={['eCME', 'Webinar Topics']}
        apiUrl="/api/ecme/topics"
        reloadTrigger={reload}
        headerActions={
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowAdd(true)}>
            <i className="bi bi-plus-lg me-1"></i>Add Topic
          </button>
        }
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'webinar_topic_name', label: 'Topic Name' },
          { key: 'brand_id', label: 'Brand ID' },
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
