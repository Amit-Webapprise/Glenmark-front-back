'use client'

import { useEffect, useState } from 'react'
import { StatusBadge } from '@/components/DataTablePage'

export default function MarketingConfigPage() {
  const [categories, setCategories] = useState<Array<Record<string, unknown>>>([])
  const [subCategories, setSubCategories] = useState<Array<Record<string, unknown>>>([])
  const [configs, setConfigs] = useState<Array<Record<string, unknown>>>([])
  const [tab, setTab] = useState<'categories' | 'sub' | 'configs'>('categories')
  const [newCategory, setNewCategory] = useState('')

  const load = async () => {
    const [cRes, cfgRes] = await Promise.all([
      fetch('/api/marketing/categories'),
      fetch('/api/marketing/configurations'),
    ])
    const cData = await cRes.json()
    const cfgData = await cfgRes.json()
    setCategories(cData.categories || [])
    setSubCategories(cData.subCategories || [])
    setConfigs(cfgData.items || [])
  }

  useEffect(() => {
    load()
  }, [])

  const addCategory = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newCategory.trim()) return
    await fetch('/api/marketing/categories', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ category_name: newCategory }),
    })
    setNewCategory('')
    load()
  }

  return (
    <div>
      <div className="page-header">
        <h4>Marketing Categories &amp; Configurations</h4>
        <nav aria-label="breadcrumb">
          <ol className="breadcrumb mb-0">
            <li className="breadcrumb-item">Marketing Activity</li>
            <li className="breadcrumb-item active">Configurations</li>
          </ol>
        </nav>
      </div>

      <ul className="nav nav-tabs mb-3">
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'categories' ? 'active' : ''}`}
            onClick={() => setTab('categories')}
          >
            Categories ({categories.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'sub' ? 'active' : ''}`}
            onClick={() => setTab('sub')}
          >
            Sub-Categories ({subCategories.length})
          </button>
        </li>
        <li className="nav-item">
          <button
            type="button"
            className={`nav-link ${tab === 'configs' ? 'active' : ''}`}
            onClick={() => setTab('configs')}
          >
            Window Configurations ({configs.length})
          </button>
        </li>
      </ul>

      {tab === 'categories' && (
        <div>
          <form onSubmit={addCategory} className="d-flex gap-2 mb-3" style={{ maxWidth: 420 }}>
            <input
              className="form-control form-control-sm"
              placeholder="New category name..."
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
            />
            <button type="submit" className="btn btn-primary btn-sm">
              Add
            </button>
          </form>
          <div className="table-card">
            <div className="table-responsive">
              <table className="table table-hover mb-0">
                <thead>
                  <tr>
                    <th>ID</th>
                    <th>Category Name</th>
                    <th>Single Doctor</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((c) => (
                    <tr key={String(c.id)}>
                      <td>#{String(c.id)}</td>
                      <td>{String(c.category_name)}</td>
                      <td>{c.is_single_doctor_allocation === 1 ? 'Yes' : 'No'}</td>
                      <td><StatusBadge value={c.status === 1 ? 'Active' : 'Inactive'} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'sub' && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Sub-Category</th>
                  <th>Prefix</th>
                  <th>Impact</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {subCategories.map((sc) => (
                  <tr key={String(sc.id)}>
                    <td>#{String(sc.id)}</td>
                    <td>{String(sc.sub_category_name)}</td>
                    <td>{String(sc.prefix || '-')}</td>
                    <td>{String(sc.impact || '-')}</td>
                    <td><StatusBadge value={sc.status === 1 ? 'Active' : 'Inactive'} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'configs' && (
        <div className="table-card">
          <div className="table-responsive">
            <table className="table table-hover mb-0">
              <thead>
                <tr>
                  <th>Year</th>
                  <th>Month #</th>
                  <th>Planning Start</th>
                  <th>Planning End</th>
                  <th>Execution End</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {configs.map((cf) => (
                  <tr key={String(cf.id)}>
                    <td>{String(cf.year)}</td>
                    <td>{String(cf.month_id)}</td>
                    <td>{cf.planning_start_date_time ? new Date(String(cf.planning_start_date_time)).toLocaleString() : '-'}</td>
                    <td>{cf.planning_end_date_time ? new Date(String(cf.planning_end_date_time)).toLocaleString() : '-'}</td>
                    <td>{cf.execution_date_time ? new Date(String(cf.execution_date_time)).toLocaleString() : '-'}</td>
                    <td><StatusBadge value={cf.status === 1 ? 'Active' : 'Inactive'} /></td>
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
