'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import GlenmarkLoader from '@/components/GlenmarkLoader'
import { ModalShell } from '@/components/webinar/management/ModalShell'
import { getWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { TimelineEntryData, WebinarManagementItem } from '@/types/webinar'

export function WebinarTimelineModal({
  webinar,
  onClose,
}: {
  webinar: WebinarManagementItem
  onClose: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [items, setItems] = useState<TimelineEntryData[]>([])
  const [showAll, setShowAll] = useState(false)

  useEffect(() => {
    let active = true
    setLoading(true)
    getWebinarManagementAction<{ timeline: TimelineEntryData[] }>('timeline', { id: webinar.id })
      .then((res) => {
        if (active) setItems(res.timeline || [])
      })
      .catch((err) => {
        if (active) toast.error(err instanceof Error ? err.message : 'Failed to load timeline')
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [webinar.id])

  const visibleItems = showAll ? items : items.slice(0, 4)

  return (
    <ModalShell
      title={`Activity Timeline - #${webinar.webinar_id}`}
      subtitle={webinar.topicName}
      size="lg"
      onClose={onClose}
    >
      <div className="modal-body" style={{ maxHeight: '70vh', overflowY: 'auto' }}>
        {loading ? (
          <GlenmarkLoader size="md" label="Loading activity timeline..." />
        ) : items.length === 0 ? (
          <div className="text-center text-muted py-4">No activity recorded yet.</div>
        ) : (
          <>
            <div className="react-timeline">
              {visibleItems.map((entry, idx) => (
                <div
                  key={`${entry.id}-${idx}`}
                  className={`react-timeline-item react-status-${entry.statusColor}`}
                >
                  <div className="react-timeline-icon">
                    <i className={entry.icon} style={{ fontSize: 9 }} />
                  </div>
                  <div className="react-timeline-content">
                    <div className="react-timeline-header">
                      <h6 className="react-timeline-title">{entry.heading}</h6>
                      <span className="react-timeline-time">{entry.timeLabel}</span>
                    </div>
                    {entry.remarks && <div className="react-timeline-body">{entry.remarks}</div>}
                    <div className="react-timeline-meta">
                      <span className="react-timeline-badge">
                        <i className="fa-regular fa-user me-1" />
                        {entry.userName}
                      </span>
                      {entry.userRole && (
                        <span className="react-timeline-badge">{entry.userRole}</span>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            {items.length > 4 && (
              <div className="text-center mt-3">
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm"
                  onClick={() => setShowAll((prev) => !prev)}
                >
                  {showAll ? 'Show Less' : `Load More (${items.length - 4} more)`}
                </button>
              </div>
            )}
          </>
        )}
      </div>
      <div className="modal-footer">
        <button type="button" className="btn btn-outline-secondary btn-sm" onClick={onClose}>
          Close
        </button>
      </div>
    </ModalShell>
  )
}
