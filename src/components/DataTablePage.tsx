'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { useAuth } from '@/components/AuthContext'
import GlenmarkLoader from '@/components/GlenmarkLoader'

export interface ColumnDef<T> {
  key: string
  label: string
  render?: (row: T, index: number) => React.ReactNode
}

export interface FilterTab {
  label: string
  value: string
}

interface DataTablePageProps<T> {
  title: string
  breadcrumb: string[]
  apiUrl: string
  columns: ColumnDef<T>[]
  statusTabs?: FilterTab[]
  searchPlaceholder?: string
  headerActions?: React.ReactNode
  dataKey?: string
  emptyMessage?: string
  reloadTrigger?: number
}

export function StatusBadge({ value }: { value: string | number | null | undefined }) {
  const str = String(value ?? '-')
  const lower = str.toLowerCase()
  let cls = 'bg-secondary'
  if (['live', 'published', 'completed', 'approved', 'active', '1', 'success', 'sent'].includes(lower)) {
    cls = 'badge-completed'
  } else if (['pending', 'draft', 'scheduled', 'schedule', '0', 'created', 'in_progress'].includes(lower)) {
    cls = 'badge-pending'
  } else if (lower.includes('reject') || lower.includes('fail') || lower.includes('cancel') || lower === 'inactive') {
    cls = 'badge-failed'
  } else if (lower.includes('process') || lower.includes('review') || lower.includes('planning') || lower.includes('execution')) {
    cls = 'badge-inprocess'
  }
  return <span className={`badge ${cls}`}>{str}</span>
}

export default function DataTablePage<T extends Record<string, unknown>>({
  title,
  breadcrumb,
  apiUrl,
  columns,
  statusTabs,
  searchPlaceholder = 'Search...',
  headerActions,
  dataKey = 'items',
  emptyMessage = 'No records found',
  reloadTrigger = 0,
}: DataTablePageProps<T>) {
  const { user } = useAuth()
  const [rows, setRows] = useState<T[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState(statusTabs?.[0]?.value || 'all')
  const [page, setPage] = useState(1)
  const [totalPages, setTotalPages] = useState(1)
  const [total, setTotal] = useState(0)

  const fetchRows = useCallback(async () => {
    setLoading(true)
    try {
      const sep = apiUrl.includes('?') ? '&' : '?'
      const url = `${apiUrl}${sep}page=${page}&limit=15&search=${encodeURIComponent(search)}&status=${encodeURIComponent(status)}&divisionId=${user?.divisionId ?? 0}`
      const res = await fetch(url, { cache: 'no-store' })
      const data = await res.json()
      const list = (data[dataKey] || data.items || []) as T[]
      setRows(Array.isArray(list) ? list : [])
      if (data.pagination) {
        setTotalPages(Math.max(1, data.pagination.totalPages || 1))
        setTotal(data.pagination.total || list.length)
      } else {
        setTotalPages(1)
        setTotal(list.length)
      }
    } catch {
      setRows([])
    } finally {
      setLoading(false)
    }
  }, [apiUrl, dataKey, page, search, status, user?.divisionId])

  useEffect(() => {
    fetchRows()
  }, [fetchRows, reloadTrigger])

  return (
    <div>
      <div className="page-header d-flex align-items-center justify-content-between flex-wrap gap-2">
        <div>
          <h4>{title}</h4>
          <nav aria-label="breadcrumb">
            <ol className="breadcrumb mb-0">
              {breadcrumb.map((b, i) => (
                <li
                  key={b}
                  className={`breadcrumb-item ${i === breadcrumb.length - 1 ? 'active' : ''}`}
                >
                  {b}
                </li>
              ))}
            </ol>
          </nav>
        </div>
        {headerActions && <div className="d-flex gap-2">{headerActions}</div>}
      </div>

      {statusTabs && statusTabs.length > 0 && (
        <div className="d-flex flex-wrap gap-2 mb-3">
          {statusTabs.map((tab) => (
            <button
              key={tab.value}
              type="button"
              className={`btn btn-sm ${status === tab.value ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => {
                setStatus(tab.value)
                setPage(1)
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>
      )}

      <div className="table-card">
        <div className="table-header">
          <h6 className="mb-0 fw-semibold">
            {title} <span className="badge bg-light text-dark border ms-1">{total}</span>
          </h6>
          <div className="d-flex gap-2 align-items-center">
            <input
              type="search"
              className="form-control form-control-sm"
              placeholder={searchPlaceholder}
              style={{ width: 240 }}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              onClick={fetchRows}
              title="Refresh"
            >
              <i className="bi bi-arrow-clockwise"></i>
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead>
              <tr>
                {columns.map((col) => (
                  <th key={col.key}>{col.label}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={columns.length} className="text-center py-4 text-muted">
                    <GlenmarkLoader size="sm" label="Loading..." className="py-1" />
                  </td>
                </tr>
              ) : rows.length === 0 ? (
                <tr>
                  <td colSpan={columns.length} className="text-center py-4 text-muted">
                    {emptyMessage}
                  </td>
                </tr>
              ) : (
                rows.map((row, idx) => (
                  <tr key={String(row.id ?? idx)}>
                    {columns.map((col) => (
                      <td key={col.key} style={{ fontSize: 13 }}>
                        {col.render ? col.render(row, (page - 1) * 15 + idx) : String(row[col.key] ?? '-')}
                      </td>
                    ))}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="d-flex align-items-center justify-content-between px-3 py-2 border-top bg-light">
            <small className="text-muted">
              Page {page} of {totalPages} ({total} records)
            </small>
            <div className="btn-group btn-group-sm">
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Previous
              </button>
              <button
                type="button"
                className="btn btn-outline-secondary"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
