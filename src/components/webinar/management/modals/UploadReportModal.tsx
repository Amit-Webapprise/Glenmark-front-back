'use client'

import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { UploadField } from '@/components/webinar/management/UploadField'
import { useModalJQueryValidator } from '@/hooks/useModalJQueryValidator'
import { postWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { WebinarManagementItem } from '@/types/webinar'

export function UploadReportModal({
  webinar,
  onClose,
  onSuccess,
}: {
  webinar: WebinarManagementItem
  onClose: () => void
  onSuccess: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [reportZip, setReportZip] = useState<File | null>(null)
  const [firstProof, setFirstProof] = useState<File | null>(null)
  const [secondProof, setSecondProof] = useState<File | null>(null)
  const [comment, setComment] = useState(webinar.finalReportComment || '')
  const [submitting, setSubmitting] = useState(false)

  const { validateNow } = useModalJQueryValidator(
    formRef,
    {
      report_image: { required: () => !webinar.reportImage, extension: 'zip|pdf' },
      first_proof_image: { extension: 'jpg|jpeg|png|webp|pdf' },
      second_proof_image: { extension: 'jpg|jpeg|png|webp|pdf' },
    },
    {
      report_image: {
        required: 'Please select a Report (.zip) file.',
        extension: 'Only ZIP or PDF report files allowed.',
      },
    },
    webinar.id
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(await validateNow())) return
    setSubmitting(true)
    try {
      const fd = new FormData()
      fd.append('id', String(webinar.id))
      fd.append('final_report_comment', comment.trim())
      if (reportZip) fd.append('report_image', reportZip)
      if (firstProof) fd.append('first_proof_image', firstProof)
      if (secondProof) fd.append('second_proof_image', secondProof)

      const res = await postWebinarManagementAction('upload-report', fd, true)
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Report upload failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell title="Upload Webinar Report" onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="mb-3">
            <UploadField
              label="Report Archive (.zip)"
              name="report_image"
              accept=".zip,.pdf"
              placeholder={
                webinar.reportImage ? `Current: ${webinar.reportImage}` : 'Select ZIP Report'
              }
              file={reportZip}
              previewSrc="/assets/images/export.png"
              required={!webinar.reportImage}
              onChange={setReportZip}
            />
          </div>

          <div className="mb-3">
            <UploadField
              label="First Proof Image (Optional)"
              name="first_proof_image"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              placeholder={
                webinar.firstProofImage
                  ? `Current: ${webinar.firstProofImage}`
                  : 'Upload Proof Image 1'
              }
              file={firstProof}
              onChange={setFirstProof}
            />
          </div>

          <div className="mb-3">
            <UploadField
              label="Second Proof Image (Optional)"
              name="second_proof_image"
              accept=".jpg,.jpeg,.png,.webp,.pdf"
              placeholder={
                webinar.secondProofImage
                  ? `Current: ${webinar.secondProofImage}`
                  : 'Upload Proof Image 2'
              }
              file={secondProof}
              onChange={setSecondProof}
            />
          </div>

          <div className="mb-2">
            <label htmlFor="report_final_comment" className="form-label">
              Report Remarks
            </label>
            <textarea
              id="report_final_comment"
              name="final_report_comment"
              className="form-control"
              rows={3}
              placeholder="Optional report notes..."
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
            {submitting ? 'Uploading...' : 'Upload Report'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
