'use client'

import { useEffect, useState } from 'react'
import { StatusBadge } from '@/components/DataTablePage'

export default function QmsChatPage() {
  const [types, setTypes] = useState<Array<{ id: number; type_name: string }>>([])
  const [categories, setCategories] = useState<Array<{ id: number; qms_type_id: number; category_name: string }>>([])
  const [myQueries, setMyQueries] = useState<Array<Record<string, unknown>>>([])
  const [typeId, setTypeId] = useState('')
  const [categoryId, setCategoryId] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [notice, setNotice] = useState('')

  const load = () => {
    fetch('/api/qms/chat')
      .then((r) => r.json())
      .then((d) => {
        setTypes(d.types || [])
        setCategories(d.categories || [])
        setMyQueries(d.myQueries || [])
      })
  }

  useEffect(() => {
    load()
  }, [])

  const submitQuery = async (e: React.FormEvent) => {
    e.preventDefault()
    setNotice('')
    const res = await fetch('/api/qms/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        qms_type_id: typeId || undefined,
        qms_category_id: categoryId,
        qms_other_title: title,
        qms_other_description: description,
      }),
    })
    const d = await res.json()
    if (res.ok && d.status === 1) {
      setTitle('')
      setDescription('')
      setNotice(`Ticket ${d.item.query_ticket_id} submitted successfully.`)
      load()
    }
  }

  const filteredCats = typeId
    ? categories.filter((c) => String(c.qms_type_id) === typeId)
    : categories

  return (
    <div>
      <div className="page-header">
        <h4>QMS Support Chatboard</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">QMS &amp; Support</li>
            <li className="breadcrumb-item active">Chatboard</li>
          </ol>
        </nav>
      </div>

      <div className="row g-3">
        <div className="col-md-5">
          <div className="stat-card">
            <h6 className="fw-semibold mb-3">Raise a Support Query</h6>
            {notice && <div className="alert alert-success py-2 small">{notice}</div>}
            <form onSubmit={submitQuery}>
              <div className="mb-2">
                <label className="form-label small">QMS Type</label>
                <select className="form-select form-select-sm" value={typeId} onChange={(e) => setTypeId(e.target.value)}>
                  <option value="">All Types</option>
                  {types.map((t) => (
                    <option key={t.id} value={t.id}>{t.type_name}</option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label small">Category *</label>
                <select className="form-select form-select-sm" value={categoryId} onChange={(e) => setCategoryId(e.target.value)} required>
                  <option value="">Select Category</option>
                  {filteredCats.map((c) => (
                    <option key={c.id} value={c.id}>{c.category_name}</option>
                  ))}
                </select>
              </div>
              <div className="mb-2">
                <label className="form-label small">Title *</label>
                <input className="form-control form-control-sm" value={title} onChange={(e) => setTitle(e.target.value)} required />
              </div>
              <div className="mb-3">
                <label className="form-label small">Description</label>
                <textarea className="form-control form-control-sm" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} />
              </div>
              <button type="submit" className="btn btn-primary btn-sm">Submit Query</button>
            </form>
          </div>
        </div>

        <div className="col-md-7">
          <div className="table-card">
            <div className="table-header">
              <h6 className="mb-0 fw-semibold">My Recent Tickets</h6>
            </div>
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead>
                  <tr>
                    <th>Ticket</th>
                    <th>Title</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {myQueries.map((q) => (
                    <tr key={String(q.id)}>
                      <td><strong>{String(q.query_ticket_id)}</strong></td>
                      <td>{String(q.qms_other_title)}</td>
                      <td><StatusBadge value={q.qms_request_status === 4 ? 'Closed' : 'Pending'} /></td>
                    </tr>
                  ))}
                  {myQueries.length === 0 && (
                    <tr><td colSpan={3} className="text-center text-muted py-4">No tickets raised yet</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
