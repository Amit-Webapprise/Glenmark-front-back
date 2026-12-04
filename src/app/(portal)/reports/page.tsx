'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'
import { useAuth } from '@/components/AuthContext'
import Select2Field from '@/components/Select2Field'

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
  const [reload, setReload] = useState(0)

  const queueExport = async (e: React.FormEvent) => {
    e.preventDefault()
    setBusy(true)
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
      if (res.ok && data.status !== 0) {
        toast.success(data.message || 'Export queued.')
      } else {
        toast.error(data.message || 'Failed to queue export.')
      }
      setReload((n) => n + 1)
    } catch {
      toast.error('Failed to queue export.')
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
      if (res.ok && data.status !== 0) {
        toast.success(data.message || 'Pending exports processed.')
      } else {
        toast.error(data.message || 'Failed to process pending exports.')
      }
      setReload((n) => n + 1)
    } catch {
      toast.error('Failed to process pending exports.')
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
      toast.error(data.message || 'File not available')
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
        <form onSubmit={queueExport} className="row g-2 align-items-end">
          <div className="col-md-4">
            <label className="form-label small fw-medium">Report Type</label>
            <Select2Field
              compact
              value={selectedType}
              onChange={setSelectedType}
              options={[
                { value: 'participants-master', label: 'Participants Report' },
                { value: 'attendee-master', label: 'Unique Attendees Report' },
                { value: 'webinars', label: 'Webinars Master Report' },
                { value: 'webinar-speakers', label: 'Webinar Speakers Report' },
                { value: 'survey-management-list', label: 'Survey Management Report' },
                { value: 'poll-management-list', label: 'Poll Management Report' },
                { value: 'marketing-activity', label: 'Marketing Activity Report' },
                { value: 'marketing-activity-library-list', label: 'OMA Library Master' },
                { value: 'activity-tracker-export', label: 'FSO Tracker Report' },
                { value: 'marketing-activity-analytics-pdf', label: 'Marketing Analytics PDF' },
                { value: 'fb-live-all-video', label: 'Meta Live All Videos' },
                { value: 'fb-live-division-master', label: 'Meta Live Division Report' },
                { value: 'fb-live-support-master', label: 'Meta Live Support Report' },
                { value: 'report-closed-video', label: 'Closed Video Report' },
                { value: 'rejection-reversal-video', label: 'Rejection Reversal Report' },
                { value: 'manage-doctor-export', label: 'Doctors Master Report' },
                { value: 'registered-fso', label: 'Registered FSO Report' },
                { value: 'wp-campaigns', label: 'WhatsApp Campaigns' },
                { value: 'clicks-and-replied', label: 'WhatsApp Clicks & Replies' },
                { value: 'email-campaigns', label: 'Email Campaigns' },
                { value: 'manage-query', label: 'QMS Queries' },
                { value: 'division-repository', label: 'Content Repository' },
              ]}
            />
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
