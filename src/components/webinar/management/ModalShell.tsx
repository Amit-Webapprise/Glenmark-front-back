'use client'

import { useEffect, type ReactNode } from 'react'

interface ModalShellProps {
  id?: string
  title: string
  subtitle?: string
  onClose: () => void
  size?: 'md' | 'lg'
  children: ReactNode
}

export function ModalShell({
  id,
  title,
  subtitle,
  onClose,
  size = 'md',
  children,
}: ModalShellProps) {
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [onClose])

  return (
    <div
      id={id}
      className="modal fade show d-block"
      tabIndex={-1}
      style={{ backgroundColor: 'rgba(0,0,0,0.5)', zIndex: 1055 }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className={`modal-dialog modal-dialog-centered ${size === 'lg' ? 'modal-lg' : ''}`}>
        <div className="modal-content border-0 shadow">
          <div className="modal-header">
            <div>
              <h5 className="modal-title fw-semibold mb-0">{title}</h5>
              {subtitle && <small className="text-muted">{subtitle}</small>}
            </div>
            <button type="button" className="btn-close" aria-label="Close" onClick={onClose}>
              <i className="fa-solid fa-xmark" aria-hidden="true" />
            </button>
          </div>
          {children}
        </div>
      </div>
    </div>
  )
}
