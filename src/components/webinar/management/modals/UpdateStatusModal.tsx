'use client'

import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { UploadField } from '@/components/webinar/management/UploadField'
import { useModalJQueryValidator } from '@/hooks/useModalJQueryValidator'
import { postWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { WebinarManagementItem } from '@/types/webinar'

export function UpdateStatusModal({
  webinar,
  onClose,
  onSuccess,
}: {
  webinar: WebinarManagementItem
  onClose: () => void
  onSuccess: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [status, setStatus] = useState<'Completed' | 'Cancelled' | 'NoShow'>('Completed')
  const [firstProof, setFirstProof] = useState<File | null>(null)
  const [secondProof, setSecondProof] = useState<File | null>(null)
  const [comment, setComment] = useState(webinar.finalReportComment || '')
  const [submitting, setSubmitting] = useState(false)

  const { validateNow } = useModalJQueryValidator(
    formRef,
    {
      webinar_step_status: { required: true },
      first_proof_image: { extension: 'jpg|jpeg|png|webp|pdf' },
      second_proof_image: { extension: 'jpg|jpeg|png|webp|pdf' },
      final_report_comment: { required: () => status === 'Cancelled' || status === 'NoShow' },
    },
    {
      first_proof_image: { extension: 'Allowed formats: JPG, PNG, WEBP, PDF.' },
      second_proof_image: { extension: 'Allowed formats: JPG, PNG, WEBP, PDF.' },
      final_report_comment: { required: 'Please enter remarks for Cancelled / No Show.' },
    },
    `${webinar.id}-${status}`
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(await validateNow())) return
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('id', String(webinar.id))
      fd.append('webinar_step_status', status)
      fd.append('final_report_comment', comment.trim())
      if (firstProof) fd.append('first_proof_image', firstProof)
      if (secondProof) fd.append('second_proof_image', secondProof)

      const res = await postWebinarManagementAction('update-status', fd, true)
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Status update failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell title="Update Webinar Status" onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="mb-3">
            <label htmlFor="update_status_select" className="form-label">
              Status <span className="text-danger">*</span>
            </label>
            <select
              id="update_status_select"
              name="webinar_step_status"
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'Completed' | 'Cancelled' | 'NoShow')}
            >
              <option value="Completed">Completed (Report Pending)</option>
              <option value="Cancelled">Cancelled</option>
              <option value="NoShow">No Show</option>
            </select>
          </div>

          <div className="mb-3">
            <UploadField
              label="First Proof Screenshot (Optional)"
              name="first_proof_image"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              placeholder="Upload Proof Image 1"
              file={firstProof}
              onChange={setFirstProof}
            />
          </div>

          <div className="mb-3">
            <UploadField
              label="Second Proof Screenshot (Optional)"
              name="second_proof_image"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              placeholder="Upload Proof Image 2"
              file={secondProof}
              onChange={setSecondProof}
            />
          </div>

          <div className="mb-2">
            <label htmlFor="final_report_comment" className="form-label">
              Comment {status !== 'Completed' && <span className="text-danger">*</span>}
            </label>
            <textarea
              id="final_report_comment"
              name="final_report_comment"
              className="form-control"
              rows={3}
              placeholder="Enter remarks..."
              value={comment}
              onChange={(e) => setComment(e.target.value)}
            />
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Update Status'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
