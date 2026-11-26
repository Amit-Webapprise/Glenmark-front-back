'use client'

import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function ReportsPage() {
  return (
    <div>
      <div className="row g-3 mb-4">
        {[
          { label: 'Webinars Report (.xlsx)', href: '/api/reports?download=webinars', icon: 'bi-camera-video' },
          { label: 'Doctors Report (.xlsx)', href: '/api/reports?download=doctors', icon: 'bi-person-plus' },
          { label: 'Marketing Report (.xlsx)', href: '/api/reports?download=marketing', icon: 'bi-megaphone' },
          { label: 'FB Live Report (.xlsx)', href: '/api/reports?download=fb_live', icon: 'bi-broadcast' },
        ].map((card) => (
          <div key={card.label} className="col-sm-6 col-xl-3">
            <a href={card.href} className="text-decoration-none">
              <div className="stat-card d-flex align-items-center justify-content-between h-100">
                <div>
                  <div className="fw-semibold small text-dark">{card.label}</div>
                  <small className="text-primary">Click to export XLSX</small>
                </div>
                <i className={`bi ${card.icon} fs-4 text-primary`}></i>
              </div>
            </a>
          </div>
        ))}
      </div>

      <DataTablePage
        title="Queued & Generated Export Reports"
        breadcrumb={['Reports', 'Download Report']}
        apiUrl="/api/reports"
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'report_type', label: 'Report Type' },
          { key: 'file_name', label: 'File Name' },
          { key: 'download_status', label: 'Status', render: (r) => <StatusBadge value={String(r.download_status)} /> },
          {
            key: 'created_at',
            label: 'Requested At',
            render: (r) => (r.created_at ? new Date(String(r.created_at)).toLocaleString() : '-'),
          },
        ]}
      />
    </div>
  )
}
