'use client'

import { useEffect, useState } from 'react'
import { StatusBadge } from '@/components/DataTablePage'

export default function InsightsFireAiPage() {
  const [settings, setSettings] = useState<Array<Record<string, unknown>>>([])

  useEffect(() => {
    fetch('/api/masters/fireai-settings')
      .then((r) => r.json())
      .then((d) => setSettings(d.items || []))
  }, [])

  return (
    <div>
      <div className="page-header">
        <h4>Insights &amp; FireAI Analytics</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">Analytics</li>
            <li className="breadcrumb-item active">FireAI Insights</li>
          </ol>
        </nav>
      </div>

      <div className="row g-3 mb-3">
        {settings.map((s) => (
          <div key={String(s.id)} className="col-md-6">
            <div className="stat-card">
              <div className="d-flex justify-content-between align-items-start mb-2">
                <div>
                  <h6 className="fw-semibold mb-1">{String(s.name)}</h6>
                  <small className="text-muted">Role: {String(s.role_name)}</small>
                </div>
                <StatusBadge value={s.status === 1 ? 'Active' : 'Inactive'} />
              </div>
              <div className="small text-muted">
                <div>Base URL: {String(s.base_url || '-')}</div>
                <div>Embed URL: {String(s.embed_url || '-')}</div>
              </div>
            </div>
          </div>
        ))}
        {settings.length === 0 && (
          <div className="col-12">
            <div className="stat-card text-muted small">No FireAI configurations found in `fireai_settings`.</div>
          </div>
        )}
      </div>
    </div>
  )
}
