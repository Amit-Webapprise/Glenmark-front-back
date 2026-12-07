'use client'

import { useEffect, useState } from 'react'
import toast from 'react-hot-toast'
import GlenmarkLoader from '@/components/GlenmarkLoader'
import { OffcanvasShell } from '@/components/webinar/management/OffcanvasShell'
import { getWebinarManagementAction } from '@/services/webinar/webinar-client'
import type { CampaignDetailsData, WebinarManagementItem } from '@/types/webinar'

export function CampaignTrackerDrawer({
  campaignId,
  webinar,
  onClose,
}: {
  campaignId: number
  webinar: WebinarManagementItem
  onClose: () => void
}) {
  const [loading, setLoading] = useState(true)
  const [campaign, setCampaign] = useState<CampaignDetailsData | null>(null)

  useEffect(() => {
    let active = true
    setLoading(true)
    getWebinarManagementAction<{ campaign: CampaignDetailsData }>('campaign-details', {
      campaignId,
    })
      .then((res) => {
        if (active) setCampaign(res.campaign || null)
      })
      .catch((err) => {
        if (active) {
          toast.error(err instanceof Error ? err.message : 'Failed to load WhatsApp campaign')
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })
    return () => {
      active = false
    }
  }, [campaignId])

  const metrics = campaign
    ? [
        { label: 'Audience', value: campaign.audienceCount, cls: '' },
        { label: 'Sent', value: campaign.sentCount, cls: 'text-primary' },
        { label: 'Delivered', value: campaign.deliveredCount, cls: 'text-success' },
        { label: 'Read', value: campaign.readCount, cls: 'text-info' },
        { label: 'Replied', value: campaign.repliedCount, cls: 'text-success' },
        { label: 'Failed', value: campaign.failedCount, cls: 'text-danger' },
      ]
    : []

  return (
    <OffcanvasShell
      title={
        <>
          <i className="fa-brands fa-whatsapp text-success me-2" />
          WhatsApp Campaign Tracker
        </>
      }
      subtitle={`Webinar #${webinar.webinar_id}`}
      width={460}
      onClose={onClose}
    >
      {loading ? (
        <GlenmarkLoader size="md" label="Loading campaign analytics..." />
      ) : campaign ? (
        <div className="d-flex flex-column gap-3">
          <div className="p-3 bg-light rounded border">
            <div className="fw-semibold text-dark">{campaign.name}</div>
            <div className="small text-muted mt-1">
              Scheduled: {campaign.scheduledAt} · Status: <strong>{campaign.status}</strong>
            </div>
            <div className="small text-muted">Source: {campaign.sourcePhone}</div>
          </div>

          <div className="row g-2 text-center">
            {metrics.map((m) => (
              <div key={m.label} className="col-4">
                <div className="p-2 border rounded">
                  <div className={`fw-bold fs-5 ${m.cls}`}>{m.value}</div>
                  <div className="small text-muted">{m.label}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="p-3 border rounded" style={{ background: '#e5ddd5' }}>
            <div className="small fw-semibold mb-1 text-dark">
              Template: {campaign.templateName}
            </div>
            <div
              className="p-2 bg-white rounded shadow-sm small"
              style={{ whiteSpace: 'pre-wrap' }}
            >
              {campaign.templateText}
            </div>
          </div>
        </div>
      ) : (
        <div className="text-center text-muted py-4">Campaign details unavailable.</div>
      )}
    </OffcanvasShell>
  )
}
