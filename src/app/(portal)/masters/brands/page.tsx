'use client'

import { useState } from 'react'
import DataTablePage, { StatusBadge } from '@/components/DataTablePage'

export default function BrandsMasterPage() {
  const [brandName, setBrandName] = useState('')
  const [reload, setReload] = useState(0)

  const addBrand = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!brandName.trim()) return
    await fetch('/api/masters/brands', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ brand_name: brandName }),
    })
    setBrandName('')
    setReload((n) => n + 1)
  }

  return (
    <div>
      <form onSubmit={addBrand} className="d-flex gap-2 mb-3" style={{ maxWidth: 420 }}>
        <input
          className="form-control form-control-sm"
          placeholder="New brand name..."
          value={brandName}
          onChange={(e) => setBrandName(e.target.value)}
        />
        <button type="submit" className="btn btn-primary btn-sm">Add Brand</button>
      </form>
      <DataTablePage
        title="Brand Management"
        breadcrumb={['Masters & Admin', 'Brands']}
        apiUrl="/api/masters/brands"
        reloadTrigger={reload}
        columns={[
          { key: 'sr', label: '#', render: (_r, i) => i + 1 },
          { key: 'brand_name', label: 'Brand Name', render: (r) => <strong>{String(r.brand_name || '-')}</strong> },
          { key: 'is_lrp_brand', label: 'LRP Brand', render: (r) => (r.is_lrp_brand === 1 ? 'Yes' : 'No') },
          { key: 'status', label: 'Status', render: (r) => <StatusBadge value={r.status === 1 ? 'Active' : 'Inactive'} /> },
        ]}
      />
    </div>
  )
}
