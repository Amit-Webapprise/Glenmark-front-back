'use client'

import { useRef, useState } from 'react'
import toast from 'react-hot-toast'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { useModalJQueryValidator } from '@/hooks/useModalJQueryValidator'
import { postWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { SelectOptionItem, WebinarManagementItem } from '@/types/webinar'

export function GoLiveModal({
  webinar,
  channels,
  onClose,
  onSuccess,
}: {
  webinar: WebinarManagementItem
  channels: SelectOptionItem[]
  onClose: () => void
  onSuccess: () => void
}) {
  const formRef = useRef<HTMLFormElement>(null)
  const [status, setStatus] = useState<'Live' | 'Cancelled' | 'NoShow'>('Live')
  const [channelId, setChannelId] = useState(webinar.channel_id ? String(webinar.channel_id) : '')
  const [liveVideoLink, setLiveVideoLink] = useState(webinar.live_video_link || '')
  const [submitting, setSubmitting] = useState(false)

  const { validateNow } = useModalJQueryValidator(
    formRef,
    {
      webinar_step_status: { required: true },
      channel_id: { required: () => status === 'Live' },
      live_video_link: { required: () => status === 'Live', url: true },
    },
    {
      channel_id: { required: 'Please select a Channel.' },
      live_video_link: {
        required: 'Please enter the Live Video Link.',
        url: 'Please enter a valid URL.',
      },
    },
    `${webinar.id}-${status}`
  )

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!(await validateNow())) return
    setSubmitting(true)
    try {
      const res = await postWebinarManagementAction('go-live', {
        id: webinar.id,
        webinar_step_status: status,
        channel_id: status === 'Live' ? Number(channelId) : null,
        live_video_link: status === 'Live' ? liveVideoLink.trim() : null,
      })
      toast.success(res.message)
      onSuccess()
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to go live')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <ModalShell title="Go Live" onClose={onClose}>
      <form ref={formRef} onSubmit={handleSubmit} noValidate>
        <div className="modal-body">
          <div className="mb-3">
            <label htmlFor="go_live_status" className="form-label">
              Status <span className="text-danger">*</span>
            </label>
            <select
              id="go_live_status"
              name="webinar_step_status"
              className="form-select"
              value={status}
              onChange={(e) => setStatus(e.target.value as 'Live' | 'Cancelled' | 'NoShow')}
            >
              <option value="Live">Live</option>
              <option value="Cancelled">Cancelled</option>
              <option value="NoShow">No Show</option>
            </select>
          </div>

          {status === 'Live' && (
            <>
              <div className="mb-3">
                <label htmlFor="channel_id" className="form-label">
                  YouTube Channel <span className="text-danger">*</span>
                </label>
                <select
                  id="channel_id"
                  name="channel_id"
                  className="form-select"
                  value={channelId}
                  onChange={(e) => setChannelId(e.target.value)}
                >
                  <option value="">Select Channel</option>
                  {channels.map((ch) => (
                    <option key={ch.id} value={String(ch.id)}>
                      {ch.name}
                    </option>
                  ))}
                </select>
              </div>
              <div className="mb-3">
                <label htmlFor="live_video_link" className="form-label">
                  Live Video Link <span className="text-danger">*</span>
                </label>
                <input
                  type="url"
                  id="live_video_link"
                  name="live_video_link"
                  className="form-control"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={liveVideoLink}
                  onChange={(e) => setLiveVideoLink(e.target.value)}
                />
              </div>
            </>
          )}
        </div>
        <div className="modal-footer">
          <button type="button" className="btn btn-outline-secondary" onClick={onClose}>
            Close
          </button>
          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting ? 'Updating...' : 'Submit'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
