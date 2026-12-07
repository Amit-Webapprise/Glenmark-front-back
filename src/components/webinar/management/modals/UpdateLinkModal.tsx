'use client'

import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { useModalJQueryValidator } from '@/hooks/useModalJQueryValidator'
import { postWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { WebinarManagementItem } from '@/types/webinar'

export function UpdateLinkModal({
  webinar,
  onClose,
  onSuccess,
}: {
  webinar: WebinarManagementItem
  onClose: () => void
  onSuccess: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [upcomingVideo, setUpcomingVideo] = useState(webinar.upcoming_video || '')
  const [zoomOwnerName, setZoomOwnerName] = useState(webinar.zoom_owner_name || '')
  const [zoomMeetLink, setZoomMeetLink] = useState(webinar.zoom_meet_link || '')
  const [speakerLink, setSpeakerLink] = useState(webinar.speaker_link || '')
  const [submitting, setSubmitting] = useState(false)

  const { validateNow } = useModalJQueryValidator(
    formRef,
    {
      upcoming_video: { required: true, notOnlySpaces: true },
      zoom_owner_name: { required: true, notOnlySpaces: true },
      zoom_meet_link: { required: true, url: true },
      speaker_link: { url: true },
    },
    {
      upcoming_video: { required: 'Please enter YouTube Upcoming Link / Video ID.' },
      zoom_owner_name: { required: 'Please enter Zoom Account Owner Name.' },
      zoom_meet_link: {
        required: 'Please enter Zoom Meeting Link.',
        url: 'Please enter a valid URL.',
      },
      speaker_link: { url: 'Please enter a valid Speaker Link URL.' },
    },
    webinar.id
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(await validateNow())) return
    setSubmitting(true)
    try {
      const res = await postWebinarManagementAction('update-link', {
        id: webinar.id,
        upcoming_video: upcomingVideo.trim(),
        zoom_owner_name: zoomOwnerName.trim(),
        zoom_meet_link: zoomMeetLink.trim(),
        speaker_link: speakerLink.trim(),
      })
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update webinar link')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell title="Update Webinar Link" size="lg" onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="row g-3 mb-3 p-2 rounded bg-light border">
            <div className="col-md-6">
              <div className="small text-muted">Webinar Topic</div>
              <div className="fw-semibold">{webinar.topicName}</div>
            </div>
            <div className="col-md-6">
              <div className="small text-muted">Scheduled Date & Time</div>
              <div className="fw-semibold">
                {webinar.dateParts.dmyDate} ({webinar.dateParts.timeLabel})
              </div>
            </div>
            <div className="col-md-4">
              <div className="small text-muted">Compliance Code</div>
              <div className="fw-medium">{webinar.complianceCode}</div>
            </div>
            <div className="col-md-8">
              <div className="small text-muted">Brand</div>
              <div className="fw-medium">{webinar.brandNames.join(', ') || '-'}</div>
            </div>
          </div>

          <div className="row g-3">
            <div className="col-md-6">
              <label htmlFor="upcoming_video" className="form-label">
                Upcoming Video Link <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                id="upcoming_video"
                name="upcoming_video"
                className="form-control"
                placeholder="Enter YouTube upcoming link"
                value={upcomingVideo}
                onChange={(e) => setUpcomingVideo(e.target.value)}
              />
            </div>
            <div className="col-md-6">
              <label htmlFor="zoom_owner_name" className="form-label">
                Zoom Owner Name <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                id="zoom_owner_name"
                name="zoom_owner_name"
                className="form-control"
                placeholder="Enter Zoom account owner name"
                value={zoomOwnerName}
                onChange={(e) => setZoomOwnerName(e.target.value)}
              />
            </div>
            <div className="col-md-6">
              <label htmlFor="zoom_meet_link" className="form-label">
                Zoom Meet Link <span className="text-danger">*</span>
              </label>
              <input
                type="url"
                id="zoom_meet_link"
                name="zoom_meet_link"
                className="form-control"
                placeholder="https://zoom.us/j/..."
                value={zoomMeetLink}
                onChange={(e) => setZoomMeetLink(e.target.value)}
              />
            </div>
            <div className="col-md-6">
              <label htmlFor="speaker_link" className="form-label">
                Speaker Link (Optional)
              </label>
              <input
                type="url"
                id="speaker_link"
                name="speaker_link"
                className="form-control"
                placeholder="Auto-generated if left blank"
                value={speakerLink}
                onChange={(e) => setSpeakerLink(e.target.value)}
              />
            </div>
          </div>
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Saving...' : 'Submit'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
