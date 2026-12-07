'use client'

import type { ReactNode } from 'react'

interface OffcanvasShellProps {
  title: ReactNode
  subtitle?: string
  width?: number
  onClose: () => void
  children: ReactNode
}

export function OffcanvasShell({
  title,
  subtitle,
  width,
  onClose,
  children,
}: OffcanvasShellProps) {
  return (
    <>
      <div
        className="offcanvas-backdrop fade show"
        style={{ zIndex: 1040 }}
        onClick={onClose}
      />
      <div
        className="offcanvas offcanvas-end show"
        tabIndex={-1}
        style={{ visibility: 'visible', zIndex: 1050, ...(width ? { width } : {}) }}
      >
        <div className="offcanvas-header border-bottom">
          <div>
            <h5 className="offcanvas-title fw-semibold mb-0">{title}</h5>
            {subtitle && <small className="text-muted">{subtitle}</small>}
          </div>
          <button type="button" className="btn-close" aria-label="Close" onClick={onClose} />
        </div>
        <div className="offcanvas-body">{children}</div>
      </div>
    </>
  )
}
