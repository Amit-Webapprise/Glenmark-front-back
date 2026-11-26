'use client'

import { useEffect, useState } from 'react'
import { StatusBadge } from '@/components/DataTablePage'

export default function QmsCategoriesPage() {
  const [types, setTypes] = useState<Array<Record<string, unknown>>>([])
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([])
  const [subCategories, setSubCategories] = useState<Array<Record<string, unknown>>>([])

  useEffect(() => {
    fetch('/api/qms/categories')
      .then((r) => r.json())
      .then((d) => {
        setTypes(d.types || [])
        setCategories(d.categories || [])
        setSubCategories(d.subCategories || [])
      })
  }, [])

  return (
    <div>
      <div className="page-header">
        <h4>QMS Categories &amp; Sub-Categories</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">QMS &amp; Support</li>
            <li className="breadcrumb-item active">Categories</li>
          </ol>
        </nav>
      </div>

      <div className="row g-3 mb-4">
        <div className="col-md-4">
          <div className="stat-card">
            <p className="stat-label mb-1">QMS Types</p>
            <h3 className="stat-value">{types.length}</h3>
          </div>
        </div>
        <div className="col-md-4">
          <div className="stat-card">
            <p className="stat-label mb-1">Categories</p>
            <h3 className="stat-value">{categories.length}</h3>
          </div>
        </div>
        <div className="col-md-4">
          <div className="stat-card">
            <p className="stat-label mb-1">Sub-Categories</p>
            <h3 className="stat-value">{subCategories.length}</h3>
          </div>
        </div>
      </div>

      <div className="table-card">
        <div className="table-header">
          <h6 className="mb-0 fw-semibold">Categories</h6>
        </div>
        <div className="table-responsive">
          <table className="table table-hover mb-0">
            <thead>
              <tr>
                <th>ID</th>
                <th>Type #</th>
                <th>Category Name</th>
                <th>Order</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {categories.map((c) => (
                <tr key={String(c.id)}>
                  <td>#{String(c.id)}</td>
                  <td>{String(c.qms_type_id)}</td>
                  <td>{String(c.category_name)}</td>
                  <td>{String(c.display_order)}</td>
                  <td><StatusBadge value={c.status === 1 ? 'Active' : 'Inactive'} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}
