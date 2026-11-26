'use client'

import { useEffect, useState } from 'react'
import { useParams } from 'next/navigation'

export default function AttendeeWebinarPage() {
  const { webinarId } = useParams<{ webinarId: string }>()
  const [info, setInfo] = useState<{
    webinar: Record<string, unknown>
    states: Array<{ id: number; state_name: string }>
  } | null>(null)
  const [form, setForm] = useState({ attendee_name: '', email: '', mobile_no: '', state_id: '1' })
  const [registered, setRegistered] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    fetch(`/api/public/webinar/${webinarId}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.status === 1) setInfo(d)
      })
  }, [webinarId])

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    const res = await fetch(`/api/public/webinar/${webinarId}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    const d = await res.json()
    if (!res.ok || d.status !== 1) {
      setError(d.message || 'Registration failed')
      return
    }
    setRegistered(true)
  }

  return (
    <div className="min-vh-100 bg-light py-5 px-3">
      <div className="container" style={{ maxWidth: 560 }}>
        <div className="card shadow-sm border-0">
          <div className="card-body p-4">
            <div className="text-center mb-3">
              <img src="/logo.png" alt="Glenmark" style={{ maxWidth: 140 }} />
            </div>
            <h5 className="text-center fw-semibold mb-1">
              {String(info?.webinar?.topicName || 'CME Webinar Registration')}
            </h5>
            <p className="text-center text-muted small mb-4">
              Webinar ID: {String(info?.webinar?.webinar_id || webinarId)}
            </p>

            {registered ? (
              <div className="alert alert-success text-center">
                Registration successful!
                {info?.webinar?.live_video_link ? (
                  <div className="mt-2">
                    <a
                      href={String(info.webinar.live_video_link)}
                      target="_blank"
                      rel="noreferrer"
                      className="btn btn-primary btn-sm"
                    >
                      Join Live Session
                    </a>
                  </div>
                ) : null}
              </div>
            ) : (
              <form onSubmit={submit}>
                {error && <div className="alert alert-danger py-2 small">{error}</div>}
                <div className="mb-3">
                  <label className="form-label small fw-medium">Doctor / Attendee Name *</label>
                  <input
                    className="form-control form-control-sm"
                    value={form.attendee_name}
                    onChange={(e) => setForm({ ...form, attendee_name: e.target.value })}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-medium">Email *</label>
                  <input
                    type="email"
                    className="form-control form-control-sm"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-medium">Mobile Number *</label>
                  <input
                    className="form-control form-control-sm"
                    value={form.mobile_no}
                    onChange={(e) => setForm({ ...form, mobile_no: e.target.value })}
                    required
                  />
                </div>
                <div className="mb-3">
                  <label className="form-label small fw-medium">State</label>
                  <select
                    className="form-select form-select-sm"
                    value={form.state_id}
                    onChange={(e) => setForm({ ...form, state_id: e.target.value })}
                  >
                    {(info?.states || []).map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.state_name}
                      </option>
                    ))}
                  </select>
                </div>
                <button type="submit" className="btn btn-primary w-100">
                  Register &amp; Join
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}
