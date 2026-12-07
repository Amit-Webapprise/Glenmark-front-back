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

function formatCalendarShortDate(dateParts: WebinarManagementItem['dateParts']): string {
  const [mon = '', yr = ''] = dateParts.monthYear.split(',').map((s) => s.trim())
  const shortYr = yr.slice(-2)
  return `${dateParts.day} ${mon} ${shortYr}`.trim()
}

function formatColonTime(timeLabel: string): string {
  return timeLabel.replace(' AM', ':AM').replace(' PM', ':PM')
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

  const shortCalDate = formatCalendarShortDate(row.dateParts)
  const isReportPending = step === 'Completed' && row.webinar_comment === 'Report_Pending'

  const showSupportStepper =
    ((isSupport || isAdmin) &&
      ['UnderDesign', 'UnderProcess', 'Scheduled', 'Live'].includes(step)) ||
    ((isSupport || isAdmin) && isReportPending)

  const stepperItems: Array<{
    key: string
    active: boolean
    title: string
    icon: React.ReactNode
    onClick: () => void
  }> = []

  if (showSupportStepper) {
    if (step === 'UnderDesign' || step === 'UnderProcess') {
      stepperItems.push({
        key: 'link',
        active: step === 'UnderProcess' || step === 'UnderDesign',
        title: 'Update Webinar Link',
        icon: <i className="fa-solid fa-users-gear" style={{ color: '#34a2ca' }} />,
        onClick: () => onOpenModal({ type: 'update-link', webinar: row }),
      })
    }
    if (['UnderDesign', 'UnderProcess', 'Scheduled'].includes(step)) {
      stepperItems.push({
        key: 'live',
        active: step === 'Scheduled',
        title: 'Go Live Webinar',
        icon: <i className="fa-solid fa-circle fa-beat" style={{ color: 'red' }} />,
        onClick: () => onOpenModal({ type: 'go-live', webinar: row }),
      })
    }
    if (['UnderDesign', 'UnderProcess', 'Scheduled', 'Live'].includes(step)) {
      stepperItems.push({
        key: 'status',
        active: step === 'Live',
        title: 'Update Webinar Status',
        icon: <i className="fa-regular fa-circle-check" style={{ color: 'green' }} />,
        onClick: () => onOpenModal({ type: 'update-status', webinar: row }),
      })
    }
    if (['UnderDesign', 'UnderProcess', 'Scheduled', 'Live'].includes(step) || isReportPending) {
      stepperItems.push({
        key: 'report',
        active: isReportPending,
        title: 'Upload Report',
        icon: <i className="fa-regular fa-file-lines" style={{ color: '#3663f4' }} />,
        onClick: () => onOpenModal({ type: 'upload-report', webinar: row }),
      })
    }
  }

  return (
    <tr className={isOdd ? 'odd' : 'even'}>
      {/* 1. Sr No */}
      <td className="text-center">{srNo}</td>

      {/* 2. Schedule */}
      <td>
        <div className="rs_avti_date">
          <div className="left_rs text-center px-1">
            <b style={{ fontSize: 13, lineHeight: 1.2 }}>{shortCalDate}</b>
            <span style={{ fontSize: 11, fontWeight: 600, marginTop: 2 }}>
              {row.dateParts.timeLabel}
            </span>
          </div>
        </div>
      </td>

      {/* 3. Webinar Details */}
      <td>
        <div className="d-flex flex-column gap-1">
          <div className="d-flex align-items-center gap-1 flex-wrap">
            <Link
              href={`/ecme/webinars/${row.id}`}
              className="fw-semibold text-dark text-decoration-none"
              style={{ fontSize: 14, lineHeight: 1.3 }}
            >
              {row.topicName}
            </Link>
            {isPrime && (
              <span title="Prime Webinar" className="ms-1">
                <svg width="17" height="17" viewBox="0 0 24 24" fill="#f59e0b">
                  <path d="M5 16L3 5l5.5 5L12 4l3.5 6L21 5l-2 11H5zm14 3c0 .6-.4 1-1 1H6c-.6 0-1-.4-1-1v-1h14v1z" />
                </svg>
              </span>
            )}
          </div>

          <div className="d-flex align-items-center gap-2 flex-wrap">
            <span
              className="text-muted small font-monospace"
              style={{ fontWeight: 'bold', fontSize: 13 }}
            >
              #{row.webinar_id}
            </span>
            {row.ratingsCount > 0 && (
              <Link
                href="/ecme/ratings"
                className="text-decoration-none d-inline-flex align-items-center gap-1"
              >
                {[1, 2, 3, 4, 5].map((starIdx) => (
                  <span key={starIdx} className="text-warning1" style={{ fontSize: 13 }}>
                    <i
                      className={
                        starIdx <= Math.round(row.ratingsAvgRate)
                          ? 'fa-solid fa-star'
                          : 'fa-regular fa-star'
                      }
                    />
                  </span>
                ))}
                <span className="fw-semibold small text-dark ms-1">
                  {row.ratingsAvgRate.toFixed(1)}/5
                </span>
                <span className="text-muted small">({row.ratingsCount})</span>
              </Link>
            )}
          </div>

          {row.brandNames.length > 0 && (
            <div className="d-flex align-items-center flex-wrap gap-1 mt-1 mb-1">
              <i className="fa-solid fa-tags text-danger small me-1" title="Brand" />
              {row.brandNames.slice(0, 2).map((bName, bi) => (
                <span
                  key={bi}
                  className={
                    bi === 0
                      ? 'badge rounded-pill bg-danger-subtle text-danger border border-danger-subtle text-uppercase'
                      : 'badge rounded-pill bg-light text-secondarys border text-uppercase'
                  }
                  style={{ fontSize: 10, padding: '3px 8px' }}
                >
                  {bName}
                </span>
              ))}
              {row.brandNames.length > 2 && (
                <button
                  type="button"
                  className="rs_more m-0"
                  onClick={() => onOpenModal({ type: 'brands', webinar: row })}
                >
                  +{String(row.brandNames.length - 2).padStart(2, '0')}
                </button>
              )}
            </div>
          )}

          {row.specialityNames.length > 0 && (
            <div className="d-flex align-items-center flex-wrap gap-1 mb-1">
              <i className="fa-solid fa-stethoscope text-speciality small me-1" title="Specialty" />
              {row.specialityNames.slice(0, 2).map((sName, si) => (
                <span
                  key={si}
                  className="badge rounded-pill bg-speciality-subtle text-speciality border border-speciality-subtle text-uppercase"
                  style={{ fontSize: 10, padding: '3px 8px' }}
                >
                  {sName}
                </span>
              ))}
              {row.specialityNames.length > 2 && (
                <button
                  type="button"
                  className="rs_more m-0"
                  onClick={() => onOpenModal({ type: 'specialities', webinar: row })}
                >
                  +{String(row.specialityNames.length - 2).padStart(2, '0')}
                </button>
              )}
            </div>
          )}

          <div className="d-flex flex-column gap-1 mt-1" style={{ fontSize: 12 }}>
            <span className="text-muted">
              <i className="fa-solid fa-user me-1" />
              <button
                type="button"
                className="border-0 bg-transparent p-0 text-dark text-decoration-none open-fso-details"
                style={{ fontSize: 12, fontWeight: 700, cursor: 'pointer' }}
                onClick={() =>
                  onOpenModal({
                    type: 'fso',
                    userId: row.creatorId,
                    title: `Creator Details - ${row.creatorName}`,
                  })
                }
              >
                {row.creatorName}
              </button>
            </span>
            <span className="text-muted">
              <i className="fa-solid fa-building me-1" />
              {row.divisionName}
            </span>
          </div>
        </div>
      </td>

      {/* 4. Status */}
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

      {/* 5. Speaker */}
      <td>
        {row.speakers.length === 0 ? (
          <span className="text-muted">-</span>
        ) : (
          <div className="d-flex align-items-center flex-wrap">
            {row.speakers.map((sp) => (
              <span
                key={sp.id}
                style={{
                  background: '#f3f3f3',
                  border: '1px solid #cdcdcd',
                  borderRadius: 15,
                  padding: '2px 10px',
                  margin: '0 3px 3px 0',
                  display: 'inline-flex',
                  alignItems: 'center',
                  fontSize: 12,
                  color: '#000',
                  maxWidth: '100%',
                  whiteSpace: 'normal',
                  wordBreak: 'break-word',
                }}
              >
                <span>{`${sp.alias} ${sp.name}`.trim() || 'Doctor'}</span>
                {sp.concent_status === 1 ? (
                  <i
                    className="fa-solid fa-circle-check ms-1 flex-shrink-0"
                    style={{ color: '#00a336' }}
                    title="Consent Accepted"
                  />
                ) : sp.concent_status === 2 ? (
                  <i
                    className="fa-solid fa-circle-xmark ms-1 flex-shrink-0"
                    style={{ color: '#dc2626' }}
                    title="Consent Declined"
                  />
                ) : (
                  <i
                    className="fa-solid fa-clock ms-1 flex-shrink-0"
                    style={{ color: '#f49b06' }}
                    title="Consent Pending"
                  />
                )}
              </span>
            ))}
          </div>
        )}
      </td>

      {/* 6. Quick Analytics (Division / Admin only) */}
      {showQuickAnalyticsCol && (
        <td>
          <div style={{ minWidth: 165 }}>
            <div className="d-flex justify-content-between align-items-center small mb-1">
              <span className="text-muted">Registrations</span>
              <strong className="text-dark">{row.registrationsCount}</strong>
            </div>
            <div className="progress mb-1" style={{ height: 6, background: '#e5e7eb' }}>
              <div className="progress-bar bg-success" style={{ width: `${attPct}%` }} />
            </div>
            <div className="d-flex justify-content-between align-items-center small">
              <span className="text-muted">Attendee</span>
              <span className="text-dark">
                ({attPct}%) <strong>{row.attendeesCount}</strong>
              </span>
            </div>
            <hr className="my-2" />
            <div className="d-flex justify-content-between align-items-center small mb-1">
              <span>
                <i className="fa-regular fa-chart-bar me-1" style={{ color: '#27AE60' }} /> Polls
              </span>
              <strong>{row.pollCount > 0 ? row.pollCount : 'None'}</strong>
            </div>
            <div className="d-flex justify-content-between align-items-center small">
              <span>
                <i className="fa-regular fa-file-lines me-1 text-secondary3" /> Surveys
              </span>
              <strong>{row.surveyCount > 0 ? row.surveyCount : 'None'}</strong>
            </div>
          </div>
        </td>
      )}

      {/* 7. Links */}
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
              <i className="fa-solid fa-users" /> Attendee
            </button>
          )}
          {showModeratorLink && row.moderatorLink && (
            <button
              type="button"
              className="btn-pill moderator"
              onClick={() => copyLinkWithToast(row.moderatorLink!, 'Moderator link')}
              title="Copy Moderator Link"
            >
              <i className="fa-solid fa-user-shield" /> Moderator
            </button>
          )}
          {showSpeakerLink && row.speaker_link && (
            <button
              type="button"
              className="btn-pill speaker"
              onClick={() => copyLinkWithToast(row.speaker_link!, 'Speaker link')}
              title="Copy Speaker Link"
            >
              <i className="fa-solid fa-microphone" /> Speaker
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

      {/* 8. Attach File (Division / Admin only) */}
      {showAttachFileCol && (
        <td className="text-center">
          {canAttachContent ? (
            <button
              type="button"
              className="rs_btn text-dark"
              onClick={() => onOpenModal({ type: 'content', webinar: row })}
              title="Attach Webinar Content"
            >
              <i className="fa-solid fa-circle-plus fs-6" />
              {row.webinarContentCount > 0 && (
                <span className="badge bg-danger ms-1">{row.webinarContentCount}</span>
              )}
            </button>
          ) : (
            <span className="text-muted">-</span>
          )}
        </td>
      )}

      {/* 9. Actions (Single Horizontal Row - Dynamic by Role & Status) */}
      <td>
        <div className="d-flex align-items-center flex-nowrap gap-1">
          <div className="d-flex align-items-center flex-nowrap">
            {(isAdmin || isSupport || hasPermission('webinar_request_tracker')) && (
              <button
                type="button"
                className="rs_btn text-dark"
                title="Activity Tracker"
                onClick={() => onOpenModal({ type: 'timeline', webinar: row })}
              >
                <i className="fa-solid fa-sitemap fs-6" />
              </button>
            )}

            {!isSupport &&
              MODIFIABLE_WEBINAR_STEPS.has(step) &&
              (hasPermission('webinar_override_access') || hasPermission('webinar_edit')) && (
                <button
                  type="button"
                  className="rs_btn text-dark"
                  title="Edit Webinar"
                  onClick={() => onOpenModal({ type: 'edit-override', webinar: row })}
                >
                  <i className="fa-solid fa-edit fs-6" />
                </button>
              )}

            <Link href={`/ecme/webinars/${row.id}`} className="rs_btn text-dark" title="View">
              <i className="fa-solid fa-eye fs-6" />
            </Link>

            {step === 'ApprovalPending' &&
              (isAdmin || hasPermission('webinar_approve_reject')) && (
                <>
                  <button
                    type="button"
                    className="rs_btn text-success"
                    title="Approve Webinar"
                    onClick={() => onOpenModal({ type: 'approve', webinar: row })}
                  >
                    <i className="fa-solid fa-circle-check fs-6" />
                  </button>
                  <button
                    type="button"
                    className="rs_btn text-danger"
                    title="Reject Webinar"
                    onClick={() => onOpenModal({ type: 'reject', webinar: row })}
                  >
                    <i className="fa-solid fa-circle-xmark fs-6" />
                  </button>
                </>
              )}

            {step === 'UnderDesign' && (isSupport || isAdmin) && (
              <button
                type="button"
                className="rs_btn rs_design_btn"
                title="Update Design"
                onClick={() => onOpenModal({ type: 'update-design', webinar: row })}
              >
                <img src="/assets/images/06.png" alt="Update Design" />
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
                  className="rs_btn text-success"
                  title="Download Report"
                >
                  <i className="fa-solid fa-file-zipper fs-6" />
                </a>
              )}

            {!isSupport &&
              MODIFIABLE_WEBINAR_STEPS.has(step) &&
              hasPermission('webinar_cancel') && (
                <button
                  type="button"
                  className="rs_btn text-danger"
                  title="Cancel"
                  onClick={() => onOpenModal({ type: 'cancel', webinar: row })}
                >
                  <i className="fa-solid fa-ban fs-6" style={{ color: '#e65353' }} />
                </button>
              )}

            {row.campaignId && (isAdmin || hasPermission('webinar_wp_campaign_tracker')) && (
              <button
                type="button"
                className="rs_btn text-success"
                title="WhatsApp Campaign Analytics"
                onClick={() =>
                  onOpenModal({ type: 'campaign', campaignId: row.campaignId!, webinar: row })
                }
              >
                <i className="fa-brands fa-whatsapp fs-6" />
              </button>
            )}
          </div>

          {stepperItems.length > 0 && (
            <div className="d-flex align-items-center flex-nowrap">
              <div
                className={`rs_rs_status_bar d-flex ${
                  stepperItems.length === 1 ? 'one_item_rs' : ''
                }`}
              >
                {stepperItems.map((item) => (
                  <span key={item.key} className={item.active ? 'active' : undefined}>
                    <button type="button" title={item.title} onClick={item.onClick}>
                      {item.icon}
                    </button>
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>
      </td>

      {/* 10. Created Date */}
      <td>
        <p className="mb-0" style={{ fontSize: 12 }}>
          <span className="d-flex align-items-center text-dark">
            <i className="fa fa-calendar-alt me-2" />
            {row.createdDateLabel}
          </span>
          {row.createdTimeLabel && (
            <span className="d-flex align-items-center time_span mt-1">
              <i className="fa fa-clock me-2" />
              {formatColonTime(row.createdTimeLabel)}
            </span>
          )}
        </p>
      </td>

      {/* 11. Approval Date */}
      <td>
        {row.approvalDateLabel === '-' ? (
          <span>-</span>
        ) : (
          <p className="mb-0" style={{ fontSize: 12 }}>
            <span className="d-flex align-items-center text-dark">
              <i className="fa fa-calendar-alt me-2" />
              {row.approvalDateLabel}
            </span>
            {row.approvalTimeLabel && (
              <span className="d-flex align-items-center time_span mt-1">
                <i className="fa fa-clock me-2" />
                {formatColonTime(row.approvalTimeLabel)}
              </span>
            )}
          </p>
        )}
      </td>
    </tr>
  )
}
