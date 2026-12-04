'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

export interface SelectOption {
  value: string
  label: string
}

export default function MultiSelectField({
  options,
  selected,
  onChange,
  placeholder,
  showSelectAll = true,
  disabled = false,
}: {
  options: SelectOption[]
  selected: string[]
  onChange: (next: string[]) => void
  placeholder: string
  showSelectAll?: boolean
  disabled?: boolean
}) {
  const [open, setOpen] = useState(false)
  const [search, setSearch] = useState('')
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onDocClick = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', onDocClick)
    return () => document.removeEventListener('mousedown', onDocClick)
  }, [open])

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase()
    if (!q) return options
    return options.filter((o) => o.label.toLowerCase().includes(q))
  }, [options, search])

  const allSelected = options.length > 0 && selected.length === options.length

  const toggleAll = () => {
    if (allSelected) {
      onChange([])
    } else {
      onChange(options.map((o) => o.value))
    }
  }

  const toggleOne = (val: string) => {
    if (selected.includes(val)) {
      onChange(selected.filter((x) => x !== val))
    } else {
      onChange([...selected, val])
    }
  }

  const displayLabel = useMemo(() => {
    if (selected.length === 0) return placeholder
    if (selected.length === 1) {
      return options.find((o) => o.value === selected[0])?.label || '1 Selected'
    }
    if (selected.length === options.length && options.length > 0) {
      return 'All Selected'
    }
    return `${selected.length} Selected`
  }, [options, placeholder, selected])

  return (
    <div ref={ref} className="position-relative w-100">
      <button
        type="button"
        disabled={disabled}
        className="form-select text-start bg-white d-flex align-items-center"
        style={{ height: 35, borderColor: '#c2c2c2', borderRadius: 4, fontSize: 13 }}
        onClick={() => setOpen((o) => !o)}
      >
        <span className={`text-truncate ${selected.length === 0 ? 'text-muted' : 'text-dark'}`}>
          {displayLabel}
        </span>
      </button>

      {open && (
        <div
          className="position-absolute bg-white border rounded shadow-sm p-2 w-100"
          style={{ top: 'calc(100% + 4px)', left: 0, zIndex: 1055, minWidth: 220 }}
        >
          <input
            type="text"
            className="form-control form-control-sm mb-2"
            placeholder="Search..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <div style={{ maxHeight: 190, overflowY: 'auto' }}>
            {showSelectAll && options.length > 0 && (
              <label
                className="d-flex align-items-center gap-2 py-1 px-1 mb-1 border-bottom"
                style={{ fontSize: 12.5, cursor: 'pointer' }}
              >
                <input type="checkbox" checked={allSelected} onChange={toggleAll} />
                <span className="fw-semibold">[Select all]</span>
              </label>
            )}
            {filtered.map((opt) => (
              <label
                key={opt.value}
                className="d-flex align-items-center gap-2 py-1 px-1"
                style={{ fontSize: 12.5, cursor: 'pointer' }}
              >
                <input
                  type="checkbox"
                  checked={selected.includes(opt.value)}
                  onChange={() => toggleOne(opt.value)}
                />
                <span className="text-truncate">{opt.label}</span>
              </label>
            ))}
            {filtered.length === 0 && (
              <div className="text-muted small text-center py-2">No options found</div>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
