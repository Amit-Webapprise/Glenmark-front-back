'use client'

import { useEffect, useRef, useState } from 'react'

function fmtYmd(d: Date): string {
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

function formatReadable(ymd: string): string {
  if (!ymd) return ''
  const d = new Date(`${ymd}T00:00:00`)
  if (Number.isNaN(d.getTime())) return ymd
  return d.toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric' })
}

export default function DateRangePickerField({
  dtFrom,
  dtTo,
  onChange,
}: {
  dtFrom: string
  dtTo: string
  onChange: (from: string, to: string) => void
}) {
  const [open, setOpen] = useState(false)
  const [customOpen, setCustomOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  const applyPreset = (preset: string) => {
    const now = new Date()
    let start = new Date(now)
    let end = new Date(now)

    if (preset === 'Today') {
      // start & end are today
    } else if (preset === 'Yesterday') {
      start.setDate(start.getDate() - 1)
      end.setDate(end.getDate() - 1)
    } else if (preset === 'Last 7 Days') {
      start.setDate(start.getDate() - 6)
    } else if (preset === 'Last 30 Days') {
      start.setDate(start.getDate() - 29)
    } else if (preset === 'This Month') {
      start = new Date(now.getFullYear(), now.getMonth(), 1)
      end = new Date(now.getFullYear(), now.getMonth() + 1, 0)
    } else if (preset === 'Last Month') {
      start = new Date(now.getFullYear(), now.getMonth() - 1, 1)
      end = new Date(now.getFullYear(), now.getMonth(), 0)
    }
    onChange(fmtYmd(start), fmtYmd(end))
    setCustomOpen(false)
    setOpen(false)
  }

  return (
    <div ref={ref} className="position-relative">
      <div
        className="daterange"
        style={{ minWidth: 250 }}
        onClick={() => setOpen((o) => !o)}
      >
        <i className="fa fa-calendar"></i>
        <span>
          {formatReadable(dtFrom)} - {formatReadable(dtTo)}
        </span>
        <i className="fa fa-caret-down"></i>
      </div>

      {open && (
        <div
          className="position-absolute bg-white border rounded shadow-sm p-2"
          style={{ top: 'calc(100% + 4px)', right: 0, width: 255, zIndex: 1060 }}
        >
          <div className="d-flex flex-column gap-1">
            {['Today', 'Yesterday', 'Last 7 Days', 'Last 30 Days', 'This Month', 'Last Month'].map(
              (preset) => (
                <button
                  key={preset}
                  type="button"
                  className="btn btn-sm text-start border-0"
                  style={{ fontSize: 12.5, padding: '5px 10px' }}
                  onClick={() => applyPreset(preset)}
                >
                  {preset}
                </button>
              )
            )}
            <button
              type="button"
              className="btn btn-sm text-start border-0 fw-semibold"
              style={{ fontSize: 12.5, padding: '5px 10px', color: '#ed1c24' }}
              onClick={() => setCustomOpen((c) => !c)}
            >
              Custom Range
            </button>
          </div>

          {customOpen && (
            <div className="border-top mt-2 pt-2 d-flex flex-column gap-2">
              <div>
                <label className="form-label mb-0" style={{ fontSize: 11 }}>
                  From
                </label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  value={dtFrom}
                  onChange={(e) => onChange(e.target.value, dtTo)}
                />
              </div>
              <div>
                <label className="form-label mb-0" style={{ fontSize: 11 }}>
                  To
                </label>
                <input
                  type="date"
                  className="form-control form-control-sm"
                  value={dtTo}
                  onChange={(e) => onChange(dtFrom, e.target.value)}
                />
              </div>
              <button
                type="button"
                className="btn btn-primary btn-sm"
                onClick={() => setOpen(false)}
              >
                Done
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
