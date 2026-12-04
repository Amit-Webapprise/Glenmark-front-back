'use client'

import { useEffect, useMemo, useRef, useState } from 'react'

function toDdmmyyyy(ymd: string): string {
  if (!ymd) return ''
  const [y, m, d] = ymd.split('-')
  if (!y || !m || !d) return ''
  return `${d}/${m}/${y}`
}

function toDisplayTime12(hhmm: string): string {
  if (!hhmm) return ''
  const [hStr, mStr] = hhmm.split(':')
  const h = Number(hStr)
  const m = Number(mStr)
  if (Number.isNaN(h) || Number.isNaN(m)) return ''
  const ampm = h >= 12 ? 'PM' : 'AM'
  const dispH = h % 12 || 12
  return `${String(dispH).padStart(2, '0')}:${String(m).padStart(2, '0')} ${ampm}`
}

export function WebinarDateInput({
  id,
  name,
  value,
  onChange,
  restrictedDates = [],
}: {
  id?: string
  name?: string
  value: string
  onChange: (ymd: string) => void
  restrictedDates?: string[]
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  const today = useMemo(() => {
    const d = new Date()
    d.setHours(0, 0, 0, 0)
    return d
  }, [])

  const initialView = useMemo(() => {
    if (value) {
      const d = new Date(`${value}T00:00:00`)
      if (!Number.isNaN(d.getTime())) return new Date(d.getFullYear(), d.getMonth(), 1)
    }
    return new Date(today.getFullYear(), today.getMonth(), 1)
  }, [value, today])

  const [viewMonth, setViewMonth] = useState<Date>(initialView)

  useEffect(() => {
    if (value) {
      const d = new Date(`${value}T00:00:00`)
      if (!Number.isNaN(d.getTime())) setViewMonth(new Date(d.getFullYear(), d.getMonth(), 1))
    }
  }, [value])

  useEffect(() => {
    if (!open) return
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [open])

  const restrictedSet = useMemo(() => new Set(restrictedDates), [restrictedDates])

  const days = useMemo(() => {
    const year = viewMonth.getFullYear()
    const month = viewMonth.getMonth()
    const firstDay = new Date(year, month, 1).getDay()
    const daysInMonth = new Date(year, month + 1, 0).getDate()
    const cells: Array<{ day: number | null; ymd: string; disabled: boolean }> = []

    for (let i = 0; i < firstDay; i++) {
      cells.push({ day: null, ymd: '', disabled: true })
    }
    for (let d = 1; d <= daysInMonth; d++) {
      const ymd = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
      const cellDate = new Date(year, month, d)
      const isPast = cellDate < today
      const isRestricted = restrictedSet.has(ymd)
      cells.push({ day: d, ymd, disabled: isPast || isRestricted })
    }
    return cells
  }, [viewMonth, today, restrictedSet])

  return (
    <div ref={ref} className="date_rs_view">
      <input
        type="text"
        id={id}
        name={name}
        readOnly
        className="form-control bg-white"
        style={{ cursor: 'pointer', paddingRight: 36 }}
        placeholder="Enter date"
        value={toDdmmyyyy(value)}
        onClick={() => setOpen((o) => !o)}
      />
      <i className="fa-regular fa-calendar-days"></i>

      {open && (
        <div
          className="position-absolute bg-white border rounded shadow-sm p-2"
          style={{ top: 'calc(100% + 4px)', left: 0, width: 270, zIndex: 1060 }}
        >
          <div className="d-flex justify-content-between align-items-center mb-2 px-1">
            <button
              type="button"
              className="btn btn-sm btn-light px-2 py-0"
              onClick={() =>
                setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() - 1, 1))
              }
            >
              <i className="fa-solid fa-angle-left" style={{ position: 'static', color: '#333' }}></i>
            </button>
            <span className="fw-semibold" style={{ fontSize: 13 }}>
              {viewMonth.toLocaleDateString('en-US', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              className="btn btn-sm btn-light px-2 py-0"
              onClick={() =>
                setViewMonth(new Date(viewMonth.getFullYear(), viewMonth.getMonth() + 1, 1))
              }
            >
              <i className="fa-solid fa-angle-right" style={{ position: 'static', color: '#333' }}></i>
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(7, 1fr)',
              gap: 2,
              textAlign: 'center',
              fontSize: 11.5,
            }}
          >
            {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((w) => (
              <div key={w} className="fw-bold text-muted py-1">
                {w}
              </div>
            ))}
            {days.map((c, idx) =>
              c.day === null ? (
                <div key={`e-${idx}`} />
              ) : (
                <button
                  key={c.ymd}
                  type="button"
                  disabled={c.disabled}
                  onClick={() => {
                    onChange(c.ymd)
                    setOpen(false)
                  }}
                  className="btn btn-sm p-1 border-0"
                  style={{
                    fontSize: 12,
                    borderRadius: 4,
                    backgroundColor:
                      value === c.ymd ? '#ed1c24' : c.disabled ? '#f8f9fa' : 'transparent',
                    color: value === c.ymd ? '#ffffff' : c.disabled ? '#adb5bd' : '#212529',
                    textDecoration: restrictedSet.has(c.ymd) ? 'line-through' : 'none',
                  }}
                >
                  {c.day}
                </button>
              )
            )}
          </div>
        </div>
      )}
    </div>
  )
}

const TIME_SLOTS: Array<{ value24: string; label12: string }> = (() => {
  const list: Array<{ value24: string; label12: string }> = []
  for (let h = 9; h <= 20; h++) {
    for (const m of [0, 15, 30, 45]) {
      const value24 = `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`
      list.push({ value24, label12: toDisplayTime12(value24) })
    }
  }
  return list
})()

export function WebinarTimeInput({
  id,
  name,
  value,
  onChange,
}: {
  id?: string
  name?: string
  value: string
  onChange: (hhmm: string) => void
}) {
  const [open, setOpen] = useState(false)
  const ref = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const onOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('mousedown', onOutside)
    return () => document.removeEventListener('mousedown', onOutside)
  }, [open])

  return (
    <div ref={ref} className="rs_timer">
      <input
        type="text"
        id={id}
        name={name}
        readOnly
        className="form-control bg-white"
        style={{ cursor: 'pointer', paddingRight: 36 }}
        placeholder="Enter time"
        value={toDisplayTime12(value)}
        onClick={() => setOpen((o) => !o)}
      />
      <i className="fa-solid fa-clock"></i>

      {open && (
        <div
          className="position-absolute bg-white border rounded shadow-sm py-1 w-100"
          style={{ top: 'calc(100% + 4px)', left: 0, maxHeight: 210, overflowY: 'auto', zIndex: 1060 }}
        >
          {TIME_SLOTS.map((slot) => (
            <button
              key={slot.value24}
              type="button"
              className="dropdown-item py-1 px-3"
              style={{
                fontSize: 13,
                backgroundColor: value === slot.value24 ? '#ed1c24' : undefined,
                color: value === slot.value24 ? '#ffffff' : undefined,
              }}
              onClick={() => {
                onChange(slot.value24)
                setOpen(false)
              }}
            >
              {slot.label12}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
