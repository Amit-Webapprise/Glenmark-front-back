'use client'

import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { UploadField } from '@/components/webinar/management/UploadField'
import { useModalJQueryValidator } from '@/hooks/useModalJQueryValidator'
import { postWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { WebinarManagementItem } from '@/types/webinar'

export function UpdateDesignModal({
  webinar,
  onClose,
  onSuccess,
}: {
  webinar: WebinarManagementItem
  onClose: () => void
  onSuccess: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [designDescription, setDesignDescription] = useState(webinar.designDescription || '')
  const [brandingFile, setBrandingFile] = useState<File | null>(null)
  const [primeDesignFile, setPrimeDesignFile] = useState<File | null>(null)
  const [regDesktopFile, setRegDesktopFile] = useState<File | null>(null)
  const [regMobileFile, setRegMobileFile] = useState<File | null>(null)
  const [pdfInviteFile, setPdfInviteFile] = useState<File | null>(null)
  const [submitting, setSubmitting] = useState(false)

  const isPrime = webinar.webinar_type_id === 1

  const { validateNow } = useModalJQueryValidator(
    formRef,
    {
      branding_image: { extension: 'jpg|jpeg|png|webp' },
      prime_webinar_design: { extension: 'jpg|jpeg|png|pdf|webp' },
      registration_desktop: { extension: 'jpg|jpeg|png|webp' },
      registration_mobile: { extension: 'jpg|jpeg|png|webp' },
      pdf_invite_file: { extension: 'pdf|jpg|jpeg|png' },
    },
    {
      branding_image: { extension: 'Only JPG, PNG, or WEBP images allowed.' },
      prime_webinar_design: { extension: 'Allowed formats: JPG, PNG, WEBP, PDF.' },
      registration_desktop: { extension: 'Only JPG, PNG, or WEBP images allowed.' },
      registration_mobile: { extension: 'Only JPG, PNG, or WEBP images allowed.' },
      pdf_invite_file: { extension: 'Allowed formats: PDF, JPG, PNG.' },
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
      fd.append('design_description', designDescription.trim())
      if (brandingFile) fd.append('branding_image', brandingFile)
      if (primeDesignFile) fd.append('prime_webinar_design', primeDesignFile)
      if (regDesktopFile) fd.append('registration_desktop', regDesktopFile)
      if (regMobileFile) fd.append('registration_mobile', regMobileFile)
      if (pdfInviteFile) fd.append('pdf_invite_file', pdfInviteFile)

      const res = await postWebinarManagementAction('update-design', fd, true)
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Design upload failed')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell title="Update Webinar Design" size="lg" onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="mb-3 p-2 rounded bg-light border d-flex justify-content-between align-items-center flex-wrap gap-2">
            <div>
              <div className="small text-muted">Topic</div>
              <div className="fw-semibold">{webinar.topicName}</div>
            </div>
            <div>
              <div className="small text-muted">Type</div>
              <span className="rs_badge rs_badge_isp">{webinar.webinarTypeName}</span>
            </div>
          </div>

          <div className="row g-3">
            {isPrime ? (
              <>
                <div className="col-md-6">
                  <UploadField
                    label="Branding Banner Image"
                    name="branding_image"
                    accept=".jpg,.jpeg,.png,.webp"
                    placeholder="Upload Branding Image"
                    file={brandingFile}
                    previewSrc={
                      webinar.brandingImage
                        ? `/storage/webinar_final_design/${webinar.brandingImage}`
                        : undefined
                    }
                    onChange={setBrandingFile}
                  />
                </div>
                <div className="col-md-6">
                  <UploadField
                    label="Prime Webinar Design Invite"
                    name="prime_webinar_design"
                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                    placeholder="Upload Prime Design"
                    file={primeDesignFile}
                    previewSrc={
                      webinar.primeWebinarDesign
                        ? `/storage/webinar_final_design/${webinar.primeWebinarDesign}`
                        : undefined
                    }
                    onChange={setPrimeDesignFile}
                  />
                </div>
                <div className="col-md-6">
                  <UploadField
                    label="Registration Page (Desktop)"
                    name="registration_desktop"
                    accept=".jpg,.jpeg,.png,.webp"
                    placeholder="Upload Desktop Banner"
                    file={regDesktopFile}
                    previewSrc={
                      webinar.registrationDesktop
                        ? `/storage/webinar_final_design/${webinar.registrationDesktop}`
                        : undefined
                    }
                    onChange={setRegDesktopFile}
                  />
                </div>
                <div className="col-md-6">
                  <UploadField
                    label="Registration Page (Mobile)"
                    name="registration_mobile"
                    accept=".jpg,.jpeg,.png,.webp"
                    placeholder="Upload Mobile Banner"
                    file={regMobileFile}
                    previewSrc={
                      webinar.registrationMobile
                        ? `/storage/webinar_final_design/${webinar.registrationMobile}`
                        : undefined
                    }
                    onChange={setRegMobileFile}
                  />
                </div>
              </>
            ) : (
              <div className="col-12">
                <UploadField
                  label="Lite Invite File (PDF / Image)"
                  name="pdf_invite_file"
                  accept=".pdf,.jpg,.jpeg,.png"
                  placeholder="Upload Invite File"
                  file={pdfInviteFile}
                  previewSrc="/assets/images/pdfsvg.svg"
                  onChange={setPdfInviteFile}
                />
              </div>
            )}

            <div className="col-12">
              <label htmlFor="design_description" className="form-label">
                Design Notes / Description
              </label>
              <textarea
                id="design_description"
                name="design_description"
                className="form-control"
                rows={3}
                placeholder="Enter design remarks or customization instructions..."
                value={designDescription}
                onChange={(e) => setDesignDescription(e.target.value)}
              />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Uploading...' : 'Save Design & Move to Under Process'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
