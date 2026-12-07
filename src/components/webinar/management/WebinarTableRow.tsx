'use client'

import Link from 'next/link'
import toast from 'react-hot-toast'
import {
  ATTENDEE_LINK_STEPS,
  MODERATOR_LINK_STEPS,
  MODIFIABLE_WEBINAR_STEPS,
} from '@/constants/webinar-management'
import { WebinarStatusBadge } from '@/components/webinar/management/WebinarStatusBadge'
import type { WebinarManagementItem, WebinarModalState } from '@/types/webinar'

interface WebinarTableRowProps {
  row: WebinarManagementItem
  srNo: number
  isOdd: boolean
  isAdmin: boolean
  isSupport: boolean
  isDivision: boolean
  hasPermission: (name: string) => boolean
  showQuickAnalyticsCol: boolean
  showAttachFileCol: boolean
  origin: string
  onOpenModal: (state: WebinarModalState) => void
}

function copyLinkWithToast(text: string, label: string) {
  if (!text) return
  if (typeof navigator !== 'undefined' && navigator.clipboard) {
    navigator.clipboard
      .writeText(text)
      .then(() => toast.success(`${label} copied to clipboard`))
      .catch(() => toast.error('Unable to copy link'))
  }
}

export function WebinarTableRow({
  row,
  srNo,
  isOdd,
  isAdmin,
  isSupport,
  isDivision,
  hasPermission,
  showQuickAnalyticsCol,
  showAttachFileCol,
  origin,
  onOpenModal,
}: WebinarTableRowProps) {
  const step = row.webinar_step_status
  const isPrime = row.webinar_type_id === 1
  const attPct =
    row.registrationsCount > 0
      ? Math.min(100, Math.round((row.attendeesCount / row.registrationsCount) * 100))
      : 0

  const showAttendeeLink = ATTENDEE_LINK_STEPS.has(step)
  const showModeratorLink =
    Boolean(row.moderatorLink) &&
    MODERATOR_LINK_STEPS.has(step) &&
    (isAdmin ||
      isSupport ||
      hasPermission('webinar_moderator_link_view') ||
      hasPermission('support_webinar_moderator_link_view'))
  const showSpeakerLink =
    Boolean(row.speaker_link) && (step === 'Scheduled' || step === 'Live')

  const inviteFileUrl = row.liteWebinarPdf
    ? `/storage/lite_webinar_pdf/${row.liteWebinarPdf}`
    : row.primeWebinarDesign
      ? `/storage/webinar_final_design/${row.primeWebinarDesign}`
      : row.registrationDesktop
        ? `/storage/webinar_final_design/${row.registrationDesktop}`
        : null

  const canAttachContent =
    (isDivision || isAdmin) &&
    (MODIFIABLE_WEBINAR_STEPS.has(step) || step === 'Live') &&
    hasPermission('webinar_content_add_update')

  return (
    <tr className={isOdd ? 'odd' : 'even'}>
      <td className="text-center">{srNo}</td>

      <td>
        <div className="rs_avti_date flex-nowrap">
          <div className="left_rs flex-shrink-0">
            <span className="small fw-semibold" style={{ fontSize: 11 }}>
              {row.dateParts.monthYear}
            </span>
            <strong style={{ fontSize: 20, lineHeight: 1.1 }}>{row.dateParts.day}</strong>
          </div>
          <div className="right_rs">
            <p className="mb-1 text-dark" style={{ fontSize: 13 }}>
              <i className="fa-regular fa-clock me-1 text-danger" />
              {row.dateParts.timeLabel}
            </p>
            <small className="text-muted">{row.meetingTypeName}</small>
          </div>
        </div>
      </td>

      <td>
        <div className="d-flex flex-column gap-1">
          <div className="d-flex align-items-start gap-1 flex-wrap">
            {isPrime && (
              <span title="Prime Webinar" className="me-1">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="#f59e0b">
                  <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
                </svg>
              </span>
            )}
            <Link
              href={`/ecme/webinars/${row.id}`}
              className="fw-semibold text-dark text-decoration-none"
              style={{ maxWidth: 270 }}
            >
              {row.topicName}
            </Link>
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span className="badge bg-light text-dark border">#{row.webinar_id}</span>
            <span className="rs_badge rs_badge_isp">{row.webinarTypeName}</span>
            {row.ratingsCount > 0 && (
              <Link
                href="/ecme/ratings"
                className="text-decoration-none small text-warning fw-semibold"
              >
                <i className="fa-solid fa-star me-1" />
                {row.ratingsAvgRate} ({row.ratingsCount})
              </Link>
            )}
          </div>

          {row.brandNames.length > 0 && (
            <div className="d-flex align-items-center flex-wrap gap-1 mt-1">
              {row.brandNames.slice(0, 2).map((bName, bi) => (
                <span key={bi} className="grey_label">
                  {bName}
                </span>
              ))}
              {row.brandNames.length > 2 && (
                <button
                  type="button"
                  className="rs_more"
                  onClick={() => onOpenModal({ type: 'brands', webinar: row })}
                >
                  +{row.brandNames.length - 2}
                </button>
              )}
            </div>
          )}

          {row.specialityNames.length > 0 && (
            <div className="d-flex align-items-center flex-wrap gap-1">
              {row.specialityNames.slice(0, 2).map((sName, si) => (
                <span
                  key={si}
                  className="rs_badge text-speciality bg-speciality-subtle border-speciality-subtle"
                >
                  {sName}
                </span>
              ))}
              {row.specialityNames.length > 2 && (
                <button
                  type="button"
                  className="rs_more"
                  onClick={() => onOpenModal({ type: 'specialities', webinar: row })}
                >
                  +{row.specialityNames.length - 2}
                </button>
              )}
            </div>
          )}

          <div className="d-flex align-items-center flex-wrap gap-2 small mt-1">
            <button
              type="button"
              className="btn btn-link p-0 text-primary text-decoration-none fw-medium small"
              onClick={() =>
                onOpenModal({
                  type: 'fso',
                  userId: row.creatorId,
                  title: `Creator Details - ${row.creatorName}`,
                })
              }
            >
              <i className="fa-regular fa-user me-1" />
              {row.creatorName}
            </button>
            <span className="text-muted">· {row.divisionName}</span>
          </div>
        </div>
      </td>

      <td>
        <div className="d-flex flex-column gap-1">
          <WebinarStatusBadge
            stepStatus={step}
            comment={row.webinar_comment}
            rejectRemarks={row.rejectRemarks}
          />
          {row.rejectRemarks && step === 'Rejected' && (
            <small className="text-danger" style={{ maxWidth: 150, fontSize: 11 }}>
              {row.rejectRemarks}
            </small>
          )}
          {row.editRemarks && (
            <small className="text-muted" style={{ maxWidth: 150, fontSize: 11 }}>
              Note: {row.editRemarks}
            </small>
          )}
        </div>
      </td>

      <td>
        {row.speakers.length === 0 ? (
          <span className="text-muted">-</span>
        ) : (
          <div className="d-flex flex-column gap-1">
            {row.speakers.map((sp) => (
              <span
                key={sp.id}
                className="grey_label d-inline-flex align-items-center justify-content-between gap-2"
                style={{ maxWidth: 210, whiteSpace: 'normal' }}
              >
                <span>{`${sp.alias} ${sp.name}`.trim() || 'Doctor'}</span>
                {sp.concent_status === 1 ? (
                  <i className="fa-solid fa-circle-check text-success" title="Consent Accepted" />
                ) : sp.concent_status === 2 ? (
                  <i className="fa-solid fa-circle-xmark text-danger" title="Consent Declined" />
                ) : (
                  <i className="fa-regular fa-clock text-warning" title="Consent Pending" />
                )}
              </span>
            ))}
          </div>
        )}
      </td>

      {showQuickAnalyticsCol && (
        <td>
          <div className="d-flex flex-column gap-1">
            <div className="d-flex justify-content-between small">
              <span>
                Reg: <b>{row.registrationsCount}</b>
              </span>
              <span>
                Att: <b>{row.attendeesCount}</b>
              </span>
            </div>
            <div
              className="progress"
              style={{ height: 6, background: '#e5e7eb' }}
              title={`${attPct}% Attendance`}
            >
              <div className="progress-bar bg-success" style={{ width: `${attPct}%` }} />
            </div>
            <div className="d-flex gap-2 mt-1">
              <Link
                href={`/ecme/webinars/${row.id}`}
                className="badge bg-light text-dark border text-decoration-none"
              >
                Polls: {row.pollCount}
              </Link>
              <Link
                href={`/ecme/webinars/${row.id}`}
                className="badge bg-light text-dark border text-decoration-none"
              >
                Surveys: {row.surveyCount}
              </Link>
            </div>
          </div>
        </td>
      )}

      <td>
        <div className="new_br_red_btn">
          {showAttendeeLink && (
            <button
              type="button"
              className="btn-pill attendee"
              onClick={() =>
                copyLinkWithToast(`${origin}/webinar/attendee/${row.webinar_id}`, 'Attendee link')
              }
              title="Copy Attendee Registration Link"
            >
              <i className="fa-regular fa-copy" /> Attendee
            </button>
          )}
          {showModeratorLink && row.moderatorLink && (
            <button
              type="button"
              className="btn-pill moderator"
              onClick={() => copyLinkWithToast(row.moderatorLink!, 'Moderator link')}
              title="Copy Moderator Link"
            >
              <i className="fa-regular fa-copy" /> Moderator
            </button>
          )}
          {showSpeakerLink && row.speaker_link && (
            <button
              type="button"
              className="btn-pill speaker"
              onClick={() => copyLinkWithToast(row.speaker_link!, 'Speaker link')}
              title="Copy Speaker Link"
            >
              <i className="fa-regular fa-copy" /> Speaker
            </button>
          )}
          {inviteFileUrl && (
            <a
              href={inviteFileUrl}
              target="_blank"
              rel="noreferrer"
              download
              className="btn-pill files"
              title="Download Invite / Creative"
            >
              <i className="fa-solid fa-download" /> Invitee
            </a>
          )}
          {!showAttendeeLink && !showModeratorLink && !showSpeakerLink && !inviteFileUrl && (
            <span className="text-muted">-</span>
          )}
        </div>
      </td>

      {showAttachFileCol && (
        <td className="text-center">
          {canAttachContent ? (
            <button
              type="button"
              className="btn btn-sm btn-outline-primary position-relative"
              onClick={() => onOpenModal({ type: 'content', webinar: row })}
              title="Attach Webinar Content"
            >
              <i className="fa-solid fa-paperclip" />
              {row.webinarContentCount > 0 && (
                <span className="badge bg-danger ms-1">{row.webinarContentCount}</span>
              )}
            </button>
          ) : (
            <span className="text-muted">-</span>
          )}
        </td>
      )}

      <td>
        <div className="d-flex flex-wrap gap-1">
          {(isAdmin || hasPermission('webinar_request_tracker')) && (
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              title="Activity Timeline"
              onClick={() => onOpenModal({ type: 'timeline', webinar: row })}
            >
              <i className="fa-solid fa-clock-rotate-left" />
            </button>
          )}

          <Link
            href={`/ecme/webinars/${row.id}`}
            className="btn btn-sm btn-outline-primary"
            title="View Webinar Details"
          >
            <i className="fa-solid fa-eye" />
          </Link>

          {step === 'ApprovalPending' && hasPermission('webinar_approve_reject') && (
            <>
              <button
                type="button"
                className="btn btn-sm btn-success"
                title="Approve Webinar"
                onClick={() => onOpenModal({ type: 'approve', webinar: row })}
              >
                <i className="fa-solid fa-check" />
              </button>
              <button
                type="button"
                className="btn btn-sm btn-danger"
                title="Reject Webinar"
                onClick={() => onOpenModal({ type: 'reject', webinar: row })}
              >
                <i className="fa-solid fa-xmark" />
              </button>
            </>
          )}

          {step === 'UnderDesign' && (isSupport || isAdmin) && (
            <button
              type="button"
              className="btn btn-sm btn-outline-dark"
              title="Update Design"
              onClick={() => onOpenModal({ type: 'update-design', webinar: row })}
            >
              <img src="/assets/images/06.png" alt="" style={{ width: 14, height: 14 }} />
            </button>
          )}

          {step === 'UnderProcess' && (isSupport || isAdmin) && (
            <button
              type="button"
              className="btn btn-sm btn-outline-info"
              title="Update Zoom Link & Schedule"
              onClick={() => onOpenModal({ type: 'update-link', webinar: row })}
            >
              <i className="fa-solid fa-link" />
            </button>
          )}

          {step === 'Scheduled' && (isSupport || isAdmin) && (
            <button
              type="button"
              className="btn btn-sm btn-danger"
              title="Go Live"
              onClick={() => onOpenModal({ type: 'go-live', webinar: row })}
            >
              <i className="fa-solid fa-video" />
            </button>
          )}

          {step === 'Live' && (isSupport || isAdmin) && (
            <button
              type="button"
              className="btn btn-sm btn-warning"
              title="Update Live Status"
              onClick={() => onOpenModal({ type: 'update-status', webinar: row })}
            >
              <i className="fa-solid fa-sliders" />
            </button>
          )}

          {step === 'Completed' && (isSupport || isAdmin) && (
            <button
              type="button"
              className="btn btn-sm btn-outline-success"
              title="Upload Report"
              onClick={() => onOpenModal({ type: 'upload-report', webinar: row })}
            >
              <i className="fa-solid fa-file-arrow-up" />
            </button>
          )}

          {step === 'Completed' &&
            row.reportUrl &&
            (isAdmin || hasPermission('webinar_report_download') || isDivision) && (
              <a
                href={row.reportUrl}
                target="_blank"
                rel="noreferrer"
                download
                className="btn btn-sm btn-success"
                title="Download Report"
              >
                <i className="fa-solid fa-file-zipper" />
              </a>
            )}

          {MODIFIABLE_WEBINAR_STEPS.has(step) &&
            (hasPermission('webinar_override_access') || hasPermission('webinar_edit')) && (
              <button
                type="button"
                className="btn btn-sm btn-outline-warning"
                title="Edit Override Schedule"
                onClick={() => onOpenModal({ type: 'edit-override', webinar: row })}
              >
                <i className="fa-solid fa-pen-to-square" />
              </button>
            )}

          {MODIFIABLE_WEBINAR_STEPS.has(step) &&
            (isSupport || hasPermission('webinar_cancel')) && (
              <button
                type="button"
                className="btn btn-sm btn-outline-danger"
                title="Cancel Webinar"
                onClick={() => onOpenModal({ type: 'cancel', webinar: row })}
              >
                <i className="fa-solid fa-ban" />
              </button>
            )}

          {row.campaignId && (isAdmin || hasPermission('webinar_wp_campaign_tracker')) && (
            <button
              type="button"
              className="btn btn-sm btn-outline-success"
              title="WhatsApp Campaign Analytics"
              onClick={() =>
                onOpenModal({ type: 'campaign', campaignId: row.campaignId!, webinar: row })
              }
            >
              <i className="fa-brands fa-whatsapp" />
            </button>
          )}
        </div>
      </td>

      <td>
        <div>{row.createdDateLabel}</div>
        {row.createdTimeLabel && <span className="time_span">{row.createdTimeLabel}</span>}
      </td>

      <td>
        <div>{row.approvalDateLabel}</div>
        {row.approvalTimeLabel && <span className="time_span">{row.approvalTimeLabel}</span>}
      </td>
    </tr>
  )
}
