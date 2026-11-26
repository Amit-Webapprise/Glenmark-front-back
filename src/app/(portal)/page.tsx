'use client'

import { useEffect, useState } from 'react'
import Link from 'next/link'
import { useAuth } from '@/components/AuthContext'
import { StatusBadge } from '@/components/DataTablePage'

interface DashboardData {
  stats: {
    totalWebinars: number
    liveWebinars: number
    scheduledWebinars: number
    totalDoctors: number
    totalMarketingAssign: number
    pendingMarketing: number
    totalWpCampaigns: number
    runningWpCampaigns: number
    totalEmailCampaigns: number
    totalFbVideos: number
    liveFbVideos: number
    totalPosterActivities: number
    totalDivisions: number
    activeUsers: number
    openQueries: number
  }
  recentWebinars: Array<{
    id: number
    webinar_id: string | null
    topicName: string
    divisionName: string
    webinar_date: string | null
    webinar_step_status: string | null
  }>
  recentImports: Array<{
    id: number
    file_name: string
    import_type: string
    status: string
    insert_count: number
    update_count: number
    error_count: number
    total_count: number
    created_at: string | null
  }>
}

export default function DashboardPage() {
  const { user } = useAuth()
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/dashboard?divisionId=${user?.divisionId ?? 0}`, { cache: 'no-store' })
      .then((r) => r.json())
      .then((res) => {
        if (res.status === 1) setData(res)
      })
      .finally(() => setLoading(false))
  }, [user?.divisionId])

  const s = data?.stats

  const statCards = [
    {
      icon: 'bi-camera-video-fill',
      iconBg: '#eff6ff',
      iconColor: '#2563eb',
      label: 'Total Webinars (eCME)',
      value: s?.totalWebinars ?? 0,
      sub: `${s?.liveWebinars ?? 0} Live • ${s?.scheduledWebinars ?? 0} Scheduled`,
      href: '/ecme/webinars',
    },
    {
      icon: 'bi-people-fill',
      iconBg: '#f0fdf4',
      iconColor: '#16a34a',
      label: 'Registered Doctors',
      value: s?.totalDoctors ?? 0,
      sub: `${s?.activeUsers ?? 0} Active Portal Users`,
      href: '/doctor/list',
    },
    {
      icon: 'bi-megaphone-fill',
      iconBg: '#fef9c3',
      iconColor: '#d97706',
      label: 'Marketing Activities',
      value: s?.totalMarketingAssign ?? 0,
      sub: `${s?.pendingMarketing ?? 0} In Planning`,
      href: '/marketing/activities',
    },
    {
      icon: 'bi-whatsapp',
      iconBg: '#f0fdf4',
      iconColor: '#15803d',
      label: 'WhatsApp Campaigns',
      value: s?.totalWpCampaigns ?? 0,
      sub: `${s?.runningWpCampaigns ?? 0} Running / Scheduled`,
      href: '/whatsapp/campaigns',
    },
  ]

  return (
    <div>
      <div className="page-header d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div>
          <h4>Dashboard</h4>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb mb-0">
              <li className="breadcrumb-item active">Home</li>
            </ol>
          </nav>
        </div>
        <div className="d-flex gap-2">
          <Link href="/ecme/create" className="btn btn-sm btn-outline-primary">
            <i className="bi bi-plus-lg me-1"></i>New Webinar
          </Link>
          <a href="/api/reports?download=webinars" className="btn btn-sm btn-primary">
            <i className="bi bi-download me-1"></i>Export Webinars
          </a>
        </div>
      </div>

      <div className="row g-3 mb-4">
        {statCards.map((c) => (
          <div key={c.label} className="col-xl-3 col-sm-6">
            <Link href={c.href} className="text-decoration-none">
              <div className="stat-card h-100">
                <div className="d-flex align-items-start justify-content-between">
                  <div>
                    <p className="stat-label mb-1">{c.label}</p>
                    <h3 className="stat-value">
                      {loading ? '...' : c.value.toLocaleString()}
                    </h3>
                    <small className="text-muted">{c.sub}</small>
                  </div>
                  <div className="stat-icon" style={{ background: c.iconBg, color: c.iconColor }}>
                    <i className={`bi ${c.icon}`}></i>
                  </div>
                </div>
              </div>
            </Link>
          </div>
        ))}
      </div>

      <div className="row g-3 mb-4">
        <div className="col-xl-8">
          <div className="table-card h-100">
            <div className="table-header">
              <h6 className="mb-0 fw-semibold">Recent Webinars</h6>
              <Link href="/ecme/webinars" className="btn btn-sm btn-outline-primary">
                View All
              </Link>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Topic</th>
                    <th>Division</th>
                    <th>Date</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {(data?.recentWebinars || []).map((w) => (
                    <tr key={w.id}>
                      <td style={{ fontSize: 13 }}>
                        <Link href={`/ecme/webinars/${w.id}`} className="fw-semibold text-decoration-none">
                          {w.webinar_id || `#${w.id}`}
                        </Link>
                      </td>
                      <td style={{ fontSize: 13 }}>{w.topicName}</td>
                      <td style={{ fontSize: 13 }}>{w.divisionName}</td>
                      <td style={{ fontSize: 13 }}>
                        {w.webinar_date ? new Date(w.webinar_date).toLocaleDateString() : '-'}
                      </td>
                      <td>
                        <StatusBadge value={w.webinar_step_status || 'Draft'} />
                      </td>
                    </tr>
                  ))}
                  {!loading && (data?.recentWebinars || []).length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center text-muted py-4">
                        No webinars found for this division
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-xl-4">
          <div className="stat-card h-100">
            <h6 className="fw-semibold mb-3">Module Overview</h6>
            {[
              { label: 'Meta Live Video Requests', val: s?.totalFbVideos ?? 0, sub: `${s?.liveFbVideos ?? 0} Live`, href: '/metalive/fblive', color: '#2563eb' },
              { label: 'Email Campaigns', val: s?.totalEmailCampaigns ?? 0, sub: 'SES Broadcasts', href: '/mail/campaigns', color: '#7c3aed' },
              { label: 'Poster Activities', val: s?.totalPosterActivities ?? 0, sub: 'Field & Division', href: '/poster/list', color: '#16a34a' },
              { label: 'Open QMS Tickets', val: s?.openQueries ?? 0, sub: 'Pending Action', href: '/qms/queries', color: '#d97706' },
              { label: 'Active Divisions', val: s?.totalDivisions ?? 0, sub: 'Master Directory', href: '/masters/territory', color: '#0891b2' },
            ].map((item) => (
              <Link
                key={item.label}
                href={item.href}
                className="d-flex align-items-center justify-content-between py-2 border-bottom text-decoration-none text-dark"
              >
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500 }}>{item.label}</div>
                  <small className="text-muted" style={{ fontSize: 11 }}>{item.sub}</small>
                </div>
                <span className="badge rounded-pill" style={{ background: item.color, fontSize: 12 }}>
                  {item.val.toLocaleString()}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h6 className="mb-0 fw-semibold">Recent Bulk Import Logs</h6>
          <Link href="/doctor/imports" className="btn btn-sm btn-outline-secondary">
            All Imports
          </Link>
        </div>
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                <th>ID</th>
                <th>File Name</th>
                <th>Type</th>
                <th>Inserted</th>
                <th>Updated</th>
                <th>Errors</th>
                <th>Total</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {(data?.recentImports || []).map((imp) => (
                <tr key={imp.id}>
                  <td style={{ fontSize: 13 }}>#{imp.id}</td>
                  <td style={{ fontSize: 13 }}>{imp.file_name}</td>
                  <td style={{ fontSize: 13 }}>{imp.import_type}</td>
                  <td className="text-primary fw-semibold" style={{ fontSize: 13 }}>{imp.insert_count}</td>
                  <td className="text-info fw-semibold" style={{ fontSize: 13 }}>{imp.update_count}</td>
                  <td className="text-danger fw-semibold" style={{ fontSize: 13 }}>{imp.error_count}</td>
                  <td style={{ fontSize: 13 }}>{imp.total_count}</td>
                  <td><StatusBadge value={imp.status} /></td>
                </tr>
              ))}
              {!loading && (data?.recentImports || []).length === 0 && (
                <tr>
                  <td colSpan={8} className="text-center text-muted py-4">
                    No import logs found
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
