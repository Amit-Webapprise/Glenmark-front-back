'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { useAuth } from '@/components/AuthContext'

interface MetaOption {
  id: number
  [key: string]: unknown
}

export default function CreateWebinarPage() {
  const { user } = useAuth()
  const router = useRouter()
  const [meta, setMeta] = useState<{
    divisions: MetaOption[]
    types: MetaOption[]
    meetingTypes: MetaOption[]
    channels: MetaOption[]
    topics: MetaOption[]
  }>({ divisions: [], types: [], meetingTypes: [], channels: [], topics: [] })

  const [form, setForm] = useState({
    division_id: '',
    webinar_type_id: '',
    meeting_type_id: '',
    topic_id: '',
    channel_id: '',
    webinar_date: '',
    live_video_link: '',
    zoom_meet_link: '',
    webinar_step_status: 'Draft',
  })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch('/api/ecme/meta')
      .then((r) => r.json())
      .then((d) => {
        if (d.status === 1) {
          setMeta(d)
          setForm((prev) => ({
            ...prev,
            division_id: String(user?.divisionId || d.divisions?.[0]?.id || ''),
            webinar_type_id: String(d.types?.[0]?.id || '1'),
            meeting_type_id: String(d.meetingTypes?.[0]?.id || ''),
          }))
        }
      })
  }, [user?.divisionId])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      const res = await fetch('/api/webinars', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      })
      const data = await res.json()
      if (!res.ok || data.status !== 1) {
        setError(data.message || 'Failed to create webinar')
        return
      }
      router.push(`/ecme/webinars/${data.item.id}`)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div>
      <div className="page-header">
        <h4>Create Webinar</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">eCME</li>
            <li className="breadcrumb-item active">Create Webinar</li>
          </ol>
        </nav>
      </div>

      <div className="stat-card" style={{ maxWidth: 780 }}>
        {error && <div className="alert alert-danger py-2 small">{error}</div>}
        <form onSubmit={submit}>
          <div className="row g-3">
            <div className="col-md-6">
              <label className="form-label small fw-medium">Division</label>
              <select
                className="form-select form-select-sm"
                value={form.division_id}
                onChange={(e) => setForm({ ...form, division_id: e.target.value })}
                required
              >
                <option value="">Select Division</option>
                {meta.divisions.map((d) => (
                  <option key={d.id} value={d.id}>
                    {String(d.division_name)}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">Webinar Type</label>
              <select
                className="form-select form-select-sm"
                value={form.webinar_type_id}
                onChange={(e) => setForm({ ...form, webinar_type_id: e.target.value })}
                required
              >
                {meta.types.map((t) => (
                  <option key={t.id} value={t.id}>
                    {String(t.type_name)}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">Topic</label>
              <select
                className="form-select form-select-sm"
                value={form.topic_id}
                onChange={(e) => setForm({ ...form, topic_id: e.target.value })}
              >
                <option value="">Select Topic</option>
                {meta.topics.map((t) => (
                  <option key={t.id} value={t.id}>
                    {String(t.webinar_topic_name)}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">Webinar Date</label>
              <input
                type="date"
                className="form-control form-control-sm"
                value={form.webinar_date}
                onChange={(e) => setForm({ ...form, webinar_date: e.target.value })}
              />
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">YouTube Channel</label>
              <select
                className="form-select form-select-sm"
                value={form.channel_id}
                onChange={(e) => setForm({ ...form, channel_id: e.target.value })}
              >
                <option value="">Select Channel</option>
                {meta.channels.map((c) => (
                  <option key={c.id} value={c.id}>
                    {String(c.channel_name)}
                  </option>
                ))}
              </select>
            </div>
            <div className="col-md-6">
              <label className="form-label small fw-medium">Initial Status</label>
              <select
                className="form-select form-select-sm"
                value={form.webinar_step_status}
                onChange={(e) => setForm({ ...form, webinar_step_status: e.target.value })}
              >
                <option value="Draft">Draft</option>
                <option value="ApprovalPending">ApprovalPending</option>
                <option value="Scheduled">Scheduled</option>
              </select>
            </div>
            <div className="col-12">
              <label className="form-label small fw-medium">Zoom / Meet Link</label>
              <input
                type="url"
                className="form-control form-control-sm"
                placeholder="https://..."
                value={form.zoom_meet_link}
                onChange={(e) => setForm({ ...form, zoom_meet_link: e.target.value })}
              />
            </div>
            <div className="col-12">
              <label className="form-label small fw-medium">Live Video Link</label>
              <input
                type="url"
                className="form-control form-control-sm"
                placeholder="https://..."
                value={form.live_video_link}
                onChange={(e) => setForm({ ...form, live_video_link: e.target.value })}
              />
            </div>
          </div>
          <div className="mt-4 d-flex gap-2">
            <button type="submit" className="btn btn-primary btn-sm" disabled={saving}>
              {saving ? 'Saving...' : 'Create Webinar'}
            </button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => router.back()}>
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
