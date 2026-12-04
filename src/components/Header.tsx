'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import Link from 'next/link'
import toast from 'react-hot-toast'
import { useAuth, type DivisionOption } from '@/components/AuthContext'

function DivisionMultiSelect({
  divisions,
  selectedIds,
  isAdmin,
  onApply,
}: {
  divisions: DivisionOption[]
  selectedIds: number[]
  isAdmin: boolean
  onApply: (ids: number[]) => Promise<void>
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const [draftIds, setDraftIds] = useState<number[]>(selectedIds)
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    setDraftIds(selectedIds)
  }, [selectedIds])

  useEffect(() => {
    if (!open) return
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [open])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return divisions
    return divisions.filter(
      (d) =>
        d.division_name.toLowerCase().includes(q) ||
        (d.cluster_name || '').toLowerCase().includes(q)
    )
  }, [divisions, search])

  const grouped = useMemo(() => {
    const map = new Map<string, DivisionOption[]>()
    for (const d of filtered) {
      const key = d.cluster_name || 'Divisions'
      const list = map.get(key) || []
      list.push(d)
      map.set(key, list)
    }
    return Array.from(map.entries())
  }, [filtered])

  const allSelected = divisions.length > 0 && draftIds.length === divisions.length

  const toggleAll = () => {
    if (allSelected) {
      setDraftIds(isAdmin ? [] : divisions[0] ? [divisions[0].id] : [])
    } else {
      setDraftIds(divisions.map((d) => d.id))
    }
  }

  const toggleOne = (id: number) => {
    setDraftIds((prev) => {
      if (prev.includes(id)) {
        const next = prev.filter((x) => x !== id)
        if (!isAdmin && next.length === 0) {
          toast.error('Please select at least one division!')
          return prev
        }
        return next
      }
      return [...prev, id]
    })
  }

  const handleApply = async () => {
    setOpen(false)
    await onApply(draftIds)
    toast.success('Division updated successfully!')
  }

  let buttonLabel = 'Select Division'
  if (selectedIds.length === 0) {
    buttonLabel = isAdmin ? 'All Divisions' : 'Select Division'
  } else if (selectedIds.length === 1) {
    const match = divisions.find((d) => d.id === selectedIds[0])
    buttonLabel = match?.division_name || '1 Division'
  } else if (selectedIds.length === divisions.length) {
    buttonLabel = 'All Divisions Selected'
  } else {
    buttonLabel = `${selectedIds.length} Divisions Selected`
  }

  return (
    <div ref={containerRef} className="position-relative" style={{ minWidth: 220, width: 220 }}>
      <button
        type="button"
        className="form-select form-select-sm text-start bg-white"
        style={{
          width: '100%',
          fontSize: 13,
          backgroundColor: '#ffffff',
          borderColor: '#c2c2c2',
          height: 36,
        }}
        onClick={() => setOpen((o) => !o)}
      >
        <span className="d-inline-block text-truncate" style={{ maxWidth: 180 }}>
          {buttonLabel}
        </span>
      </button>

      {open && (
        <div
          className="position-absolute bg-white border rounded shadow-sm p-2"
          style={{ top: 'calc(100% + 4px)', right: 0, width: 260, zIndex: 1060 }}
        >
          <input
            type="text"
            className="form-control form-control-sm mb-2"
            placeholder="Search division..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ maxHeight: 240, overflowY: 'auto' }}>
            <label
              className="d-flex align-items-center gap-2 py-1 px-1 mb-1 border-bottom"
              style={{ fontSize: 12.5, cursor: 'pointer' }}
            >
              <input type="checkbox" checked={allSelected} onChange={toggleAll} />
              <span className="fw-semibold">[Select all]</span>
            </label>
            {grouped.map(([clusterName, items]) => (
              <div key={clusterName} className="mb-1">
                <div
                  className="px-1 py-1 text-uppercase text-muted fw-bold"
                  style={{ fontSize: 10.5, letterSpacing: 0.4 }}
                >
                  {clusterName}
                </div>
                {items.map((div) => (
                  <label
                    key={div.id}
                    className="d-flex align-items-center gap-2 py-1 px-2"
                    style={{ fontSize: 12.5, cursor: 'pointer' }}
                  >
                    <input
                      type="checkbox"
                      checked={draftIds.includes(div.id)}
                      onChange={() => toggleOne(div.id)}
                    />
                    <span className="text-truncate">{div.division_name}</span>
                  </label>
                ))}
              </div>
            ))}
            {filtered.length === 0 && (
              <div className="text-muted small text-center py-2">No divisions found</div>
            )}
          </div>
          <div className="d-flex justify-content-between align-items-center pt-2 mt-1 border-top">
            <button
              type="button"
              className="btn btn-link btn-sm p-0 text-decoration-none"
              style={{ fontSize: 12 }}
              onClick={() => setDraftIds(isAdmin ? [] : divisions[0] ? [divisions[0].id] : [])}
            >
              Reset
            </button>
            <button
              type="button"
              className="btn btn-dark btn-sm px-3 py-1"
              style={{ fontSize: 12 }}
              onClick={handleApply}
            >
              Apply
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

export default function Header({ onToggle }: { onToggle: () => void }) {
  const { user, divisions, switchDivision, logout } = useAuth()

  const initials = (user?.empName || 'GL')
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() || '')
    .join('')

  const selectedDivisionIds =
    user?.divisionIds && user.divisionIds.length > 0
      ? user.divisionIds
      : user?.divisionId
        ? [user.divisionId]
        : []

  return (
    <header className="top-header">
      <button
        type="button"
        className="toggle-btn d-block d-xl-none"
        onClick={onToggle}
        title="Toggle Sidebar"
      >
        <i className="fa-solid fa-bars"></i>
      </button>

      <div className="header-right">
        {divisions.length > 0 && (
          <DivisionMultiSelect
            divisions={divisions}
            selectedIds={selectedDivisionIds}
            isAdmin={user?.role === 'Admin'}
            onApply={(ids) => switchDivision(ids)}
          />
        )}

        <div className="dropdown ms-2">
          <button
            type="button"
            className="user-avatar border-0"
            data-bs-toggle="dropdown"
            aria-expanded="false"
            title={user?.empName || 'Account'}
          >
            <span>{initials || 'GL'}</span>
          </button>
          <div
            className="dropdown-menu dropdown-menu-end shadow-sm py-3"
            style={{ minWidth: 220 }}
          >
            <div className="message-body">
              <span
                className="w-100 text-center d-block text-dark text-wrap px-3"
                style={{ wordBreak: 'break-word', fontSize: 13 }}
              >
                <i className="fa-regular fa-user me-1"></i>
                {user?.empName || 'Glenmark User'}
                {user?.role ? ` (${user.role})` : ''}
              </span>
              <Link
                href="/profile"
                className="btn btn-outline-primary mx-3 mt-2 d-block"
                style={{ fontSize: 13 }}
              >
                Change Password
              </Link>
              <button
                type="button"
                className="btn btn-outline-primary mx-3 mt-2 d-block"
                style={{ fontSize: 13, width: 'calc(100% - 2rem)' }}
                onClick={logout}
              >
                Logout
              </button>
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
