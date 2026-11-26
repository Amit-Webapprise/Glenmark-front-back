'use client'

import { useEffect, useState } from 'react'
import { StatusBadge } from '@/components/DataTablePage'

export default function SystemLogsPage() {
  const [data, setData] = useState<{
    loginLogs: Array<Record<string, unknown>>
    consentLogs: Array<Record<string, unknown>>
    adsLogs: Array<Record<string, unknown>>
    stuckLogs: Array<Record<string, unknown>>
  }>({ loginLogs: [], consentLogs: [], adsLogs: [], stuckLogs: [] })
  const [tab, setTab] = useState<'login' | 'consent' | 'ads' | 'stuck'>('login')

  useEffect(() => {
    fetch('/api/masters/logs')
      .then((r) => r.json())
      .then((d) => {
        if (d.status === 1) setData(d)
      })
  }, [])

  return (
    <div>
      <div className="page-header">
        <h4>System, Consent &amp; Security Logs</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">Masters &amp; Admin</li>
            <li className="breadcrumb-item active">System Logs</li>
          </ol>
        </nav>
      </div>

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'login' ? 'active' : ''}`} onClick={() => setTab('login')}>
            Login Logs ({data.loginLogs.length})
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'consent' ? 'active' : ''}`} onClick={() => setTab('consent')}>
            Consent Audit ({data.consentLogs.length})
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'ads' ? 'active' : ''}`} onClick={() => setTab('ads')}>
            Ads Disable Logs ({data.adsLogs.length})
          </button>
        </li>
        <li className="nav-item">
          <button type="button" className={`nav-link ${tab === 'stuck' ? 'active' : ''}`} onClick={() => setTab('stuck')}>
            Stuck Jobs ({data.stuckLogs.length})
          </button>
        </li>
      </ul>

      <div className="table-card">
        <div className="table-responsive">
          {tab === 'login' && (
            <table className="table table-hover mb-0">
              <thead><tr><th>User</th><th>Role</th><th>IP</th><th>Event</th><th>Status</th><th>Time</th></tr></thead>
              <tbody>
                {data.loginLogs.map((l) => (
                  <tr key={String(l.id)}>
                    <td>{String(l.username || l.name || '-')}</td>
                    <td>{String(l.user_type || l.guard)}</td>
                    <td>{String(l.ip_address || '-')}</td>
                    <td>{String(l.event)}</td>
                    <td><StatusBadge value={String(l.status)} /></td>
                    <td>{l.login_at ? new Date(String(l.login_at)).toLocaleString() : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'consent' && (
            <table className="table table-hover mb-0">
              <thead><tr><th>Type</th><th>Ref ID</th><th>IP</th><th>Browser</th><th>Platform</th><th>Time</th></tr></thead>
              <tbody>
                {data.consentLogs.map((c) => (
                  <tr key={String(c.id)}>
                    <td>{String(c.consent_type)}</td>
                    <td>#{String(c.reference_id)}</td>
                    <td>{String(c.ip || '-')}</td>
                    <td>{String(c.browser || '-')}</td>
                    <td>{String(c.platform || '-')}</td>
                    <td>{c.created_at ? new Date(String(c.created_at)).toLocaleString() : '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'ads' && (
            <table className="table table-hover mb-0">
              <thead><tr><th>Account</th><th>Ad Name</th><th>Campaign</th><th>Spend</th><th>Status</th></tr></thead>
              <tbody>
                {data.adsLogs.map((a) => (
                  <tr key={String(a.id)}>
                    <td>{String(a.account_name)}</td>
                    <td>{String(a.ad_name)}</td>
                    <td>{String(a.campaign_name || '-')}</td>
                    <td>{String(a.total_spend)}</td>
                    <td><StatusBadge value={String(a.status)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {tab === 'stuck' && (
            <table className="table table-hover mb-0">
              <thead><tr><th>Module</th><th>Job</th><th>Duration</th><th>Status</th></tr></thead>
              <tbody>
                {data.stuckLogs.map((s) => (
                  <tr key={String(s.id)}>
                    <td>{String(s.module)}</td>
                    <td>{String(s.job_name)}</td>
                    <td>{String(s.stuck_duration)}</td>
                    <td><StatusBadge value={String(s.status_label)} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  )
}
