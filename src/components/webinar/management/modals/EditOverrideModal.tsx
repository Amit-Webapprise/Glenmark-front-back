'use client'

import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { useModalJQueryValidator } from '@/hooks/useModalJQueryValidator'
import { postWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { WebinarManagementItem } from '@/types/webinar'

export function EditOverrideModal({
  webinar,
  canApprove,
  onClose,
  onSuccess,
}: {
  webinar: WebinarManagementItem
  canApprove: boolean
  onClose: () => void
  onSuccess: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [webinarDate, setWebinarDate] = useState(webinar.dateParts.isoDate)
  const [webinarTime, setWebinarTime] = useState(webinar.dateParts.time24)
  const [approvalStatus, setApprovalStatus] = useState('')
  const [remarks, setRemarks] = useState(webinar.editRemarks || '')
  const [submitting, setSubmitting] = useState(false)

  const { validateNow } = useModalJQueryValidator(
    formRef,
    {
      webinar_date: { required: true },
      webinar_time: { required: true },
      webinar_edit_remarks: { required: true, notOnlySpaces: true, minlength: 3 },
    },
    {
      webinar_date: { required: 'Please select Webinar Date.' },
      webinar_time: { required: 'Please select Webinar Time.' },
      webinar_edit_remarks: {
        required: 'Please enter override edit remarks.',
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
      const res = await postWebinarManagementAction('edit-override', {
        id: webinar.id,
        webinar_date: webinarDate,
        webinar_time: webinarTime,
        approval_status: approvalStatus,
        webinar_edit_remarks: remarks.trim(),
      })
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Override failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell title="Edit Webinar (Override Access)" onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="mb-3 p-2 bg-light rounded border">
            <div className="small text-muted">Webinar #{webinar.webinar_id}</div>
            <div className="fw-semibold">{webinar.topicName}</div>
          </div>

          <div className="row g-3">
            <div className="col-md-6">
              <label htmlFor="override_webinar_date" className="form-label">
                Webinar Date <span className="text-danger">*</span>
              </label>
              <input
                type="date"
                id="override_webinar_date"
                name="webinar_date"
                className="form-control"
                value={webinarDate}
                onChange={(e) => setWebinarDate(e.target.value)}
              />
            </div>
            <div className="col-md-6">
              <label htmlFor="override_webinar_time" className="form-label">
                Webinar Time <span className="text-danger">*</span>
              </label>
              <input
                type="time"
                id="override_webinar_time"
                name="webinar_time"
                className="form-control"
                value={webinarTime}
                onChange={(e) => setWebinarTime(e.target.value)}
              />
            </div>
            {canApprove && webinar.webinar_step_status === 'ApprovalPending' && (
              <div className="col-12">
                <label htmlFor="override_approval_status" className="form-label">
                  Approval Action (Optional)
                </label>
                <select
                  id="override_approval_status"
                  name="approval_status"
                  className="form-select"
                  value={approvalStatus}
                  onChange={(e) => setApprovalStatus(e.target.value)}
                >
                  <option value="">Keep Approval Pending</option>
                  <option value="approve">Approve Now</option>
                </select>
              </div>
            )}
            <div className="col-12">
              <label htmlFor="webinar_edit_remarks" className="form-label">
                Edit Remarks <span className="text-danger">*</span>
              </label>
              <textarea
                id="webinar_edit_remarks"
                name="webinar_edit_remarks"
                className="form-control"
                rows={3}
                placeholder="Reason for overriding webinar schedule..."
                value={remarks}
                onChange={(e) => setRemarks(e.target.value)}
              />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
