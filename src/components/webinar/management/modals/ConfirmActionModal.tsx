'use client'

import { useState } from 'react'
import toast from 'react-hot-toast'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { postWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { WebinarManagementItem } from '@/types/webinar'

interface ConfirmActionModalProps {
  webinar: WebinarManagementItem
  action: 'approve' | 'cancel'
  title: string
  promptText: string
  confirmLabel: string
  confirmBtnClass: string
  onClose: () => void
  onSuccess: () => void
}

export function ConfirmActionModal({
  webinar,
  action,
  title,
  promptText,
  confirmLabel,
  confirmBtnClass,
  onClose,
  onSuccess,
}: ConfirmActionModalProps) {
  const [submitting, setSubmitting] = useState(false)

  const handleConfirm = async () => {
    setSubmitting(true)
    try {
      const res = await postWebinarManagementAction(action, { id: webinar.id })
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Action failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell title={title} onClose={onClose}>
      <div className="modal-body">
        <p className="mb-2">
          {promptText} <strong>#{webinar.webinar_id}</strong>?
        </p>
        <div className="small text-muted">
          {webinar.topicName} · {webinar.dateParts.dmyDate} at {webinar.dateParts.timeLabel} (
          {webinar.webinarTypeName})
        </div>
      </div>
      <div className="modal-footer">
        <button
          type="button"
          className="btn btn-outline-secondary"
          onClick={onClose}
          disabled={submitting}
        >
          Close
        </button>
        <button
          type="button"
          className={`btn ${confirmBtnClass}`}
          onClick={handleConfirm}
          disabled={submitting}
        >
          {submitting ? 'Processing...' : confirmLabel}
        </button>
      </div>
    </ModalShell>
  )
}
