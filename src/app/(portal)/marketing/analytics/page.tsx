'use client'

import { useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthContext'

export default function MarketingAnalyticsPage() {
  const { user } = useAuth()
  const [byStatus, setByStatus] = useState<Array<{ activity_status: string | null; _count: { _all: number } }>>([])
  const [totalExpenses, setTotalExpenses] = useState(0)

  useEffect(() => {
    fetch(`/api/marketing/analytics?divisionId=${user?.divisionId ?? 0}`)
      .then((r) => r.json())
      .then((d) => {
        if (d.status === 1) {
          setByStatus(d.byStatus || [])
          setTotalExpenses(d.totalExpenses || 0)
        }
      })
  }, [user?.divisionId])

  return (
    <div>
      <div className="page-header">
        <h4>Marketing Activity Analytics</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">Marketing Activity</li>
            <li className="breadcrumb-item active">Analytics</li>
          </ol>
        </nav>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="stat-card">
            <p className="stat-label mb-1">Total Expense Line Items</p>
            <h3 className="stat-value">{totalExpenses.toLocaleString()}</h3>
          </div>
        </div>
        {byStatus.map((row) => (
          <div key={String(row.activity_status)} className="col-md-4">
            <div className="stat-card">
              <p className="stat-label mb-1">{row.activity_status || 'Unspecified'}</p>
              <h3 className="stat-value">{row._count._all.toLocaleString()}</h3>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}
