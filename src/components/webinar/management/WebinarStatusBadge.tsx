'use client'

import { WEBINAR_STATUS_BADGE_CONFIG } from '@/constants/webinar-management'

interface WebinarStatusBadgeProps {
  stepStatus: string
  comment: string | null
  rejectRemarks?: string | null
}

export function WebinarStatusBadge({
  stepStatus,
  comment,
  rejectRemarks,
}: WebinarStatusBadgeProps) {
  const key =
    stepStatus === 'Completed' && comment === 'Report_Pending'
      ? 'ReportPending'
      : stepStatus

  const badge = WEBINAR_STATUS_BADGE_CONFIG[key]
  if (!badge) {
    return <span className="grey_label">{stepStatus}</span>
  }

  return (
    <span
      className={badge.className}
      style={{
        ...(badge.color ? { color: badge.color } : {}),
        ...(badge.background ? { background: badge.background } : {}),
      }}
      title={key === 'Rejected' && rejectRemarks ? rejectRemarks : undefined}
    >
      {badge.iconClass && <i className={badge.iconClass} />} {badge.label}
    </span>
  )
}
