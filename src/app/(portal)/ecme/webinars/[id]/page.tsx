'use client'

import { useCallback, useEffect, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useParams } from 'next/navigation'
import { StatusBadge } from '@/components/DataTablePage'
import GlenmarkLoader from '@/components/GlenmarkLoader'
import Select2Field from '@/components/Select2Field'

interface WebinarDetailResponse {
  webinar: Record<string, unknown>
  speakers: Array<Record<string, unknown>>
  attendees: Array<Record<string, unknown>>
  polls: Array<Record<string, unknown>>
  surveys: Array<Record<string, unknown>>
  ratings: Array<Record<string, unknown>>
  queries: Array<Record<string, unknown>>
  timeline: Array<Record<string, unknown>>
}

export default function WebinarDetailPage() {
  const { id } = useParams<{ id: string }>()
  const [data, setData] = useState<WebinarDetailResponse | null>(null)
  const [tab, setTab] = useState('overview')
  const [loading, setLoading] = useState(true)
  const [statusUpdating, setStatusUpdating] = useState(false)

  const load = useCallback(async () => {
    setLoading(true)
    try {
      const res = await fetch(`/api/webinars/${id}`, { cache: 'no-store' })
      const json = await res.json()
      if (json.status === 1) setData(json)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    load()
  }, [load])

  const updateStatus = async (nextStatus: string) => {
    setStatusUpdating(true)
    try {
      const res = await fetch(`/api/webinars/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ webinar_step_status: nextStatus }),
      })
      const json = await res.json().catch(() => ({}))
      if (res.ok && json.status === 1) {
        toast.success(`Status updated to ${nextStatus}`)
        await load()
      } else {
        toast.error(json.message || 'Failed to update status')
      }
    } catch {
      toast.error('Failed to update status')
    } finally {
      setStatusUpdating(false)
    }
  }

  if (loading) {
    return (
      <div className="p-5">
        <GlenmarkLoader size="md" label="Loading webinar details..." />
      </div>
    )
  }

  if (!data?.webinar) {
    return (
      <div className="alert alert-warning">
        Webinar not found. <Link href="/ecme/webinars">Back to Webinars</Link>
      </div>
    )
  }

  const w = data.webinar

  return (
    <div>
      <div className="page-header d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div>
          <h4>
            {String(w.topicName || 'Webinar')} ({String(w.webinar_id || `#${w.id}`)})
          </h4>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb mb-0">
              <li className="breadcrumb-item">eCME</li>
              <li className="breadcrumb-item">
                <Link href="/ecme/webinars">Webinars</Link>
              </li>
              <li className="breadcrumb-item active">Details</li>
            </ol>
          </nav>
        </div>
        <div className="d-flex gap-2 align-items-center">
          <StatusBadge value={String(w.webinar_step_status || 'Draft')} />
          <div style={{ minWidth: 165 }}>
            <Select2Field
              compact
              disabled={statusUpdating}
              value={String(w.webinar_step_status || 'Draft')}
              onChange={(val) => {
                if (val) updateStatus(val)
              }}
              options={[
                'Draft',
                'ApprovalPending',
                'UnderProcess',
                'UnderDesign',
                'Scheduled',
                'Live',
                'Completed',
                'Cancelled',
              ].map((s) => ({ value: s, label: s }))}
            />
          </div>
        </div>
      </div>

      <ul className="nav nav-tabs mb-3">
        {[
          { key: 'overview', label: 'Overview' },
          { key: 'speakers', label: `Speakers (${data.speakers.length})` },
          { key: 'attendees', label: `Participants (${data.attendees.length})` },
          { key: 'polls', label: `Polls (${data.polls.length})` },
          { key: 'surveys', label: `Surveys (${data.surveys.length})` },
          { key: 'qna', label: `Q&A (${data.queries.length})` },
          { key: 'ratings', label: `Ratings (${data.ratings.length})` },
        ].map((t) => (
          <li key={t.key} className="nav-item">
            <button
              type="button"
              className={`nav-link ${tab === t.key ? 'active' : ''}`}
              onClick={() => setTab(t.key)}
            >
              {t.label}
            </button>
          </li>
        ))}
      </ul>

      {tab === 'overview' && (
        <div className="row g-3">
          <div className="col-md-6">
            <div className="stat-card h-100">
              <h6 className="fw-semibold mb-3">Webinar Summary</h6>
              <dl className="row small mb-0">
                <dt className="col-sm-4 text-muted">Webinar ID</dt>
                <dd className="col-sm-8">{String(w.webinar_id || '-')}</dd>
                <dt className="col-sm-4 text-muted">Division</dt>
                <dd className="col-sm-8">{String(w.divisionName || '-')}</dd>
                <dt className="col-sm-4 text-muted">Topic</dt>
                <dd className="col-sm-8">{String(w.topicName || '-')}</dd>
                <dt className="col-sm-4 text-muted">Date</dt>
                <dd className="col-sm-8">
                  {w.webinar_date ? new Date(String(w.webinar_date)).toLocaleDateString() : '-'}
                </dd>
                <dt className="col-sm-4 text-muted">Live Link</dt>
                <dd className="col-sm-8 text-break">{String(w.live_video_link || '-')}</dd>
                <dt className="col-sm-4 text-muted">Zoom Link</dt>
                <dd className="col-sm-8 text-break">{String(w.zoom_meet_link || '-')}</dd>
              </dl>
            </div>
          </div>
          <div className="col-md-6">
            <div className="stat-card h-100">
              <h6 className="fw-semibold mb-3">Timeline ({data.timeline.length})</h6>
              <div style={{ maxHeight: 280, overflowY: 'auto' }}>
                {data.timeline.map((item, idx) => (
                  <div key={String(item.id ?? idx)} className="border-bottom py-2 small">
                    <div className="fw-medium">{String(item.action || item.status || 'Update')}</div>
                    <div className="text-muted" style={{ fontSize: 11 }}>
                      {item.created_at ? new Date(String(item.created_at)).toLocaleString() : '-'}
                    </div>
                  </div>
                ))}
                {data.timeline.length === 0 && (
                  <p className="text-muted small mb-0">No timeline entries recorded.</p>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {tab === 'speakers' && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Speaker Data</th>
                  <th>Consent</th>
                  <th>Mail Sent</th>
                  <th>WhatsApp Sent</th>
                </tr>
              </thead>
              <tbody>
                {data.speakers.map((s) => (
                  <tr key={String(s.id)}>
                    <td>#{String(s.id)}</td>
                    <td style={{ fontSize: 12 }}>{JSON.stringify(s.speaker_data)}</td>
                    <td><StatusBadge value={s.concent_status === 1 ? 'Approved' : 'Pending'} /></td>
                    <td>{s.consent_mail_send_status === 1 ? 'Yes' : 'No'}</td>
                    <td>{s.consent_whatsapp_send_status === 1 ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'attendees' && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Email</th>
                  <th>Mobile</th>
                  <th>Attended</th>
                  <th>Verified</th>
                </tr>
              </thead>
              <tbody>
                {data.attendees.map((a) => (
                  <tr key={String(a.id)}>
                    <td>{String(a.attendee_name)}</td>
                    <td>{String(a.email)}</td>
                    <td>{String(a.mobile_no)}</td>
                    <td>{a.is_attendee === 1 ? 'Yes' : 'No'}</td>
                    <td>{a.is_verified === 1 ? 'Yes' : 'No'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'polls' && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>Title</th>
                  <th>Question</th>
                  <th>Type</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.polls.map((p) => (
                  <tr key={String(p.id)}>
                    <td>{String(p.poll_title || '-')}</td>
                    <td>{String(p.poll_question)}</td>
                    <td>{String(p.answer_type)}</td>
                    <td><StatusBadge value={p.status === 1 ? 'Active' : 'Inactive'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'surveys' && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Survey Title</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {data.surveys.map((sv) => (
                  <tr key={String(sv.id)}>
                    <td>#{String(sv.id)}</td>
                    <td>{String(sv.survey_title)}</td>
                    <td><StatusBadge value={sv.status === 1 ? 'Active' : 'Inactive'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'qna' && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Question</th>
                  <th>Created At</th>
                </tr>
              </thead>
              <tbody>
                {data.queries.map((q) => (
                  <tr key={String(q.id)}>
                    <td>#{String(q.id)}</td>
                    <td>{String(q.query || q.question || JSON.stringify(q))}</td>
                    <td>{q.created_at ? new Date(String(q.created_at)).toLocaleString() : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'ratings' && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Attendee ID</th>
                  <th>Rating</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {data.ratings.map((rt) => (
                  <tr key={String(rt.id)}>
                    <td>#{String(rt.id)}</td>
                    <td>#{String(rt.attendee_id)}</td>
                    <td>{String(rt.rate)} / 5</td>
                    <td>{rt.created_at ? new Date(String(rt.created_at)).toLocaleString() : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  )
}
