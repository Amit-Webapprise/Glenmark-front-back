'use client'

import { ModalShell } from '@/components/webinar/management/ModalShell'

export function PillsListModal({
  title,
  items,
  variant,
  onClose,
}: {
  title: string
  items: string[]
  variant: 'brand' | 'speciality'
  onClose: () => void
}) {
  return (
    <ModalShell title={title} onClose={onClose}>
      <div className="modal-body d-flex flex-wrap gap-2">
        {items.map((item, i) =>
          variant === 'brand' ? (
            <span key={i} className="grey_label">
              {item}
            </span>
          ) : (
            <span
              key={i}
              className="rs_badge text-speciality bg-speciality-subtle border-speciality-subtle px-2 py-1 fs-6"
            >
              {item}
            </span>
          )
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
          Close
        </button>
      </div>
    </ModalShell>
  )
}
