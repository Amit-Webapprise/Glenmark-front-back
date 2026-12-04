'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'
import { useAuth } from '@/components/AuthContext'

const QUICK_EXPORTS = [
  { key: 'webinars', label: 'Webinars Report (.xlsx)', icon: 'bi-camera-video' },
  { key: 'participants-master', label: 'Participants Report (.xlsx)', icon: 'bi-people' },
  { key: 'manage-doctor-export', label: 'Doctors Master (.xlsx)', icon: 'bi-person-plus' },
  { key: 'marketing-activity', label: 'Marketing Report (.xlsx)', icon: 'bi-megaphone' },
  { key: 'marketing-activity-analytics-pdf', label: 'Marketing Analytics (.pdf)', icon: 'bi-file-earmark-pdf' },
  { key: 'fb-live-all-video', label: 'Meta Live Videos (.xlsx)', icon: 'bi-broadcast' },
  { key: 'wp-campaigns', label: 'WhatsApp Campaigns (.xlsx)', icon: 'bi-whatsapp' },
  { key: 'email-campaigns', label: 'Email Campaigns (.xlsx)', icon: 'bi-envelope' },
]

export default function ReportsPage() {
  const { user } = useAuth()
  const [selectedType, setSelectedType] = useState('participants-master')
  const [dtFrom, setDtFrom] = useState('')
  const [dtTo, setDtTo] = useState('')
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState('')
  const [reload, setReload] = useState(0)

  const queueExport = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
    setNotice('')
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reportType: selectedType,
          divisionId: user?.divisionId || 0,
          dtFrom: dtFrom || null,
          dtTo: dtTo || null,
          processNow: true,
        }),
      })
      const data = await res.json()
      setNotice(data.message || 'Export queued.')
      setReload((n) => n + 1)
    } finally {
      setBusy(false)
    }
  }

  const processPending = async () => {
    setBusy(true)
    try {
      const res = await fetch('/api/reports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'process-pending' }),
      })
      const data = await res.json()
      setNotice(data.message || 'Pending exports processed.')
      setReload((n) => n + 1)
    } finally {
      setBusy(false)
    }
  }

  const downloadQueued = async (id: number) => {
    const res = await fetch(`/api/reports?action=download-url&id=${id}`)
    const data = await res.json()
    if (res.ok && data.status === 1 && data.url) {
      window.open(data.url, '_blank', 'noopener,noreferrer')
    } else {
      alert(data.message || 'File not available')
    }
  }

  return (
    <div>
      <div className="row g-3 mb-4">
        {QUICK_EXPORTS.map((card) => (
          <div key={card.key} className="col-sm-6 col-xl-3">
            <a
              href={`/api/reports?download=${card.key}&divisionId=${user?.divisionId ?? 0}`}
              className="text-decoration-none"
            >
              <div className="stat-card d-flex align-items-center justify-content-between h-100">
                <div>
                  <div className="fw-semibold small text-dark">{card.label}</div>
                  <small className="text-primary">Instant download</small>
                </div>
                <i className={`bi ${card.icon} fs-4 text-primary`}></i>
              </div>
            </a>
          </div>
        ))}
      </div>

      <div className="stat-card mb-4">
        <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-3">
          <h6 className="fw-semibold mb-0">Generate &amp; Queue Custom Report</h6>
          <button
            type="button"
            className="btn btn-sm btn-outline-primary"
            disabled={busy}
            onClick={processPending}
          >
            <i className="bi bi-play-circle me-1"></i>Process Pending Queue
          </button>
        </div>
        {notice && <div className="alert alert-info py-2 small">{notice}</div>}
        <form onSubmit={queueExport} className="row g-2 align-items-end">
          <div className="col-md-4">
            <label className="form-label small fw-medium">Report Type</label>
            <select
              className="form-select form-select-sm"
              value={selectedType}
              onChange={(e) => setSelectedType(e.target.value)}
            >
              <option value="participants-master">Participants Report</option>
              <option value="attendee-master">Unique Attendees Report</option>
              <option value="webinars">Webinars Master Report</option>
              <option value="webinar-speakers">Webinar Speakers Report</option>
              <option value="survey-management-list">Survey Management Report</option>
              <option value="poll-management-list">Poll Management Report</option>
              <option value="marketing-activity">Marketing Activity Report</option>
              <option value="marketing-activity-library-list">OMA Library Master</option>
              <option value="activity-tracker-export">FSO Tracker Report</option>
              <option value="marketing-activity-analytics-pdf">Marketing Analytics PDF</option>
              <option value="fb-live-all-video">Meta Live All Videos</option>
              <option value="fb-live-division-master">Meta Live Division Report</option>
              <option value="fb-live-support-master">Meta Live Support Report</option>
              <option value="report-closed-video">Closed Video Report</option>
              <option value="rejection-reversal-video">Rejection Reversal Report</option>
              <option value="manage-doctor-export">Doctors Master Report</option>
              <option value="registered-fso">Registered FSO Report</option>
              <option value="wp-campaigns">WhatsApp Campaigns</option>
              <option value="clicks-and-replied">WhatsApp Clicks &amp; Replies</option>
              <option value="email-campaigns">Email Campaigns</option>
              <option value="manage-query">QMS Queries</option>
              <option value="division-repository">Content Repository</option>
            </select>
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-medium">From Date</label>
            <input
              type="date"
              className="form-control form-control-sm"
              value={dtFrom}
              onChange={(e) => setDtFrom(e.target.value)}
            />
          </div>
          <div className="col-md-3">
            <label className="form-label small fw-medium">To Date</label>
            <input
              type="date"
              className="form-control form-control-sm"
              value={dtTo}
              onChange={(e) => setDtTo(e.target.value)}
            />
          </div>
          <div className="col-md-2">
            <button type="submit" className="btn btn-primary btn-sm w-100" disabled={busy}>
              {busy ? 'Generating...' : 'Generate'}
            </button>
          </div>
        </form>
      </div>

      <DataTablePage
        title="Queued & Generated Export Reports"
        breadcrumb={['Reports', 'Download Report']}
        apiUrl="/api/reports"
        reloadTrigger={reload}
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'report_type', label: 'Report Type' },
          { key: 'file_name', label: 'File Name' },
          { key: 'requestedBy', label: 'Requested By' },
          { key: 'download_status', label: 'Status', render: (r) => <StatusBadge value={String(r.download_status)} /> },
          {
            key: 'created_at',
            label: 'Requested At',
            render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleString() : '-'),
          },
          {
            key: 'actions',
            label: 'Download',
            render: (r) =>
              r.download_status === 'completed' && r.file_name ? (
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary py-0 px-2"
                  onClick={() => downloadQueued(Number(r.id))}
                >
                  <i className="bi bi-download me-1"></i>Download
                </button>
              ) : (
                <span className="text-muted small">-</span>
              ),
          },
        ]}
      />
    </div>
  )
}
