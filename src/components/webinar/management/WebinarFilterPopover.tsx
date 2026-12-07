'use client'

import { useEffect, useRef, useState } from 'react'
import DateRangePickerField from '@/components/DateRangePickerField'
import Select2Field from '@/components/Select2Field'
import MultiSelectField from '@/components/webinar/MultiSelectField'
import type { WebinarMetaOptions } from '@/types/webinar'

interface WebinarFilterPopoverProps {
  meta: WebinarMetaOptions
  isSupport: boolean
  isDivision: boolean
  isAdmin: boolean
  draftDivisionFilter: string
  setDraftDivisionFilter: (v: string) => void
  draftBrandIds: string[]
  setDraftBrandIds: (v: string[]) => void
  draftDtFrom: string
  draftDtTo: string
  onDateChange: (from: string, to: string) => void
  activeFilterCount: number
  onApply: () => void
  onReset: () => void
}

export function WebinarFilterPopover({
  meta,
  isSupport,
  isDivision,
  isAdmin,
  draftDivisionFilter,
  setDraftDivisionFilter,
  draftBrandIds,
  setDraftBrandIds,
  draftDtFrom,
  draftDtTo,
  onDateChange,
  activeFilterCount,
  onApply,
  onReset,
}: WebinarFilterPopoverProps) {
  const [open, setOpen] = useState(false)
  const wrapRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!open) return
    const handleOutside = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('mousedown', handleOutside)
    return () => document.removeEventListener('mousedown', handleOutside)
  }, [open])

  return (
    <div className="filter_click" ref={wrapRef}>
      <button
        type="button"
        className={`btn btn-outline-primary open_filter ${open ? 'show' : ''}`}
        onClick={(e) => {
          if (open) e.currentTarget.blur()
          setOpen((prev) => !prev)
        }}
        title="Filter"
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          width="13.919"
          height="13.549"
          className="me-1"
          viewBox="0 0 16.919 13.549"
        >
          <g transform="translate(0 -50.984)">
            <path d="M.529,53.714H9.137a2.2,2.2,0,0,0,4.274,0H16.39a.529.529,0,1,0,0-1.057H13.411a2.2,2.2,0,0,0-4.274,0H.529a.529.529,0,1,0,0,1.057Zm10.746-1.673a1.144,1.144,0,1,1-1.144,1.144A1.146,1.146,0,0,1,11.274,52.041ZM.529,58.287H3.507a2.2,2.2,0,0,0,4.274,0H16.39a.529.529,0,0,0,0-1.057H7.781a2.2,2.2,0,0,0-4.274,0H.529a.529.529,0,0,0,0,1.057Zm5.116-1.673A1.144,1.144,0,1,1,4.5,57.759,1.146,1.146,0,0,1,5.644,56.614ZM16.39,61.8H13.411a2.2,2.2,0,0,0-4.274,0H.529a.529.529,0,1,0,0,1.057H9.137a2.2,2.2,0,0,0,4.274,0H16.39a.529.529,0,1,0,0-1.057Zm-5.116,1.673a1.144,1.144,0,1,1,1.144-1.144A1.146,1.146,0,0,1,11.274,63.476Z" />
          </g>
        </svg>
        Filter
        <span className="fixed_view_filter">{activeFilterCount}</span>
      </button>

      {open && (
        <div className="filter_view" style={{ display: 'block' }}>
          <div className="filter_box">
            <div className="flter_br">
              <div className="row align-items-center">
                <div className="col-auto me-auto">
                  <p className="m-0">Filters applied:</p>
                </div>
                <div className="col-auto">
                  <button
                    type="button"
                    className="close_fliter border-0"
                    onClick={() => setOpen(false)}
                  >
                    {activeFilterCount} <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              </div>
            </div>

            <div className="row p-3">
              {(isSupport || isAdmin) && (
                <div className="col-12 mb-3">
                  <label className="form-label">Division</label>
                  <Select2Field
                    compact
                    placeholder="Select Division"
                    value={draftDivisionFilter}
                    onChange={setDraftDivisionFilter}
                    options={[
                      { value: '', label: 'All Divisions' },
                      ...meta.divisions.map((d) => ({
                        value: String(d.id),
                        label: d.name,
                      })),
                    ]}
                  />
                </div>
              )}

              {(isSupport || isDivision || isAdmin) && (
                <div className="col-12 mb-3">
                  <label className="form-label">Select Brand</label>
                  <MultiSelectField
                    placeholder="Select Brand"
                    options={meta.brands.map((b) => ({
                      value: String(b.id),
                      label: b.name,
                    }))}
                    selected={draftBrandIds}
                    onChange={setDraftBrandIds}
                  />
                </div>
              )}

              <div className="col-12 mb-3">
                <label className="form-label">Date</label>
                <DateRangePickerField
                  dtFrom={draftDtFrom}
                  dtTo={draftDtTo}
                  onChange={onDateChange}
                />
              </div>

              <div className="col-12 text-end d-flex justify-content-end gap-2">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => {
                    onReset()
                    setOpen(false)
                  }}
                >
                  Reset
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={() => {
                    onApply()
                    setOpen(false)
                  }}
                >
                  Apply
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
