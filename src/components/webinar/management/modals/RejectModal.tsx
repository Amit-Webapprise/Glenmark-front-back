'use client'

import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { useModalJQueryValidator } from '@/hooks/useModalJQueryValidator'
import { postWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { WebinarManagementItem } from '@/types/webinar'

export function RejectModal({
  webinar,
  onClose,
  onSuccess,
}: {
  webinar: WebinarManagementItem
  onClose: () => void
  onSuccess: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [remarks, setRemarks] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const { validateNow } = useModalJQueryValidator(
    formRef,
    {
      reject_remarks: { required: true, notOnlySpaces: true, minlength: 3 },
    },
    {
      reject_remarks: {
        required: 'Please enter rejection remarks.',
        notOnlySpaces: 'Remarks cannot contain only spaces.',
        minlength: 'Please enter at least 3 characters.',
      },
    },
    webinar.id
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(await validateNow())) return
    setSubmitting(true)
    try {
      const res = await postWebinarManagementAction('reject', {
        id: webinar.id,
        reject_remarks: remarks.trim(),
      })
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Reject failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell title="Reject Webinar" onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="mb-3">
            <label htmlFor="reject_remarks" className="form-label">
              Reject Remarks <span className="text-danger">*</span>
            </label>
            <textarea
              id="reject_remarks"
              name="reject_remarks"
              className="form-control"
              rows={4}
              placeholder="Enter reason for rejection..."
              value={remarks}
              onChange={(e) => setRemarks(e.target.value)}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="btn btn-danger" disabled={submitting}>
            {submitting ? 'Rejecting...' : 'Reject Webinar'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
