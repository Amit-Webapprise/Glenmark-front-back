import type { NextRequest } from 'next/server'
import type { webinar_request, webinar_request_timeline_type } from '@prisma/client'
import { TIMELINE_PRESENTATION_MAP } from '@/constants/webinar-management'
import { jsonErr, jsonOk } from '@/lib/api-utils'
import prisma from '@/lib/prisma'
import {
  type AuthSession,
  createWebinarTimelineEntry,
  formatLocalDateTime,
  formatUtcDateParts,
  hasUserPermission,
  parseJsonObject,
  savePublicStorageUpload,
} from '@/services/webinar/webinar-helpers.service'

export interface PostActionContext {
  req: NextRequest
  session: AuthSession
  webinar: webinar_request
  wd: Record<string, unknown>
  fields: Record<string, unknown>
  files: Record<string, File>
}

export type GetActionHandler = (req: NextRequest, session: AuthSession) => Promise<Response>
export type PostActionHandler = (ctx: PostActionContext) => Promise<Response>

async function canPerformSupportAction(
  session: AuthSession,
  permissionName: string
): Promise<boolean> {
  return (
    session.role === 'Support' ||
    session.role === 'Admin' ||
    (await hasUserPermission(session, permissionName))
  )
}

async function getFsoDetails(req: NextRequest): Promise<Response> {
  const userId = Number(req.nextUrl.searchParams.get('userId'))
  if (!userId) return jsonErr('Missing userId')

  const u = await prisma.users.findUnique({
    where: { id: userId },
    select: {
      emp_name: true,
      emp_code: true,
      email: true,
      mobile_no: true,
      division_id: true,
      territory_code: true,
      zone: true,
    },
  })
  if (!u) return jsonErr('User not found', 404)

  const div = u.division_id
    ? await prisma.divisions.findUnique({
        where: { id: u.division_id },
        select: { division_name: true },
      })
    : null

  return jsonOk({
    name: u.emp_name || '-',
    employee_id: u.emp_code || '-',
    email: u.email || '-',
    mobile: u.mobile_no || '-',
    division: div?.division_name || '-',
    territory_code: u.territory_code || '-',
    zone: u.zone || '-',
  })
}

async function getTimeline(req: NextRequest): Promise<Response> {
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!id) return jsonErr('Missing webinar id')

  const [webinar, logs] = await Promise.all([
    prisma.webinar_request.findUnique({
      where: { id },
      select: { id: true, webinar_id: true, created_at: true, created_by: true },
    }),
    prisma.webinar_request_timeline.findMany({
      where: { webinar_id: id },
      orderBy: { created_at: 'desc' },
    }),
  ])
  if (!webinar) return jsonErr('Webinar not found', 404)

  const creator = await prisma.users.findUnique({
    where: { id: webinar.created_by },
    select: { emp_name: true, role: true },
  })

  const timeline = logs.map((log) => {
    const pres = TIMELINE_PRESENTATION_MAP[log.type] || {
      heading: String(log.type),
      statusColor: 'primary',
      icon: 'fa-solid fa-circle-info',
    }
    const heading =
      log.type === 'Completed' && log.remarks?.toLowerCase().includes('report')
        ? 'Webinar Report Uploaded'
        : pres.heading
    const fmt = formatLocalDateTime(log.created_at)
    return {
      id: log.id,
      type: log.type,
      heading,
      statusColor: pres.statusColor,
      icon: pres.icon,
      remarks: log.remarks,
      userName: log.user_name || 'System',
      userRole: log.user_role || '',
      timeLabel: fmt.fullLabel,
    }
  })

  if (!timeline.some((t) => t.type === 'Initiated')) {
    const initFmt = formatLocalDateTime(webinar.created_at)
    timeline.push({
      id: 0,
      type: 'Initiated',
      heading: 'Webinar Created',
      statusColor: 'primary',
      icon: 'fa-solid fa-play',
      remarks: `Webinar ${webinar.webinar_id || webinar.id} submitted`,
      userName: creator?.emp_name || 'User',
      userRole: creator?.role || '',
      timeLabel: initFmt.fullLabel,
    })
  }

  return jsonOk({ timeline })
}

async function getContentList(req: NextRequest): Promise<Response> {
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!id) return jsonErr('Missing webinar id')

  const webinar = await prisma.webinar_request.findUnique({
    where: { id },
    select: { id: true, division_id: true, webinar_data: true },
  })
  if (!webinar) return jsonErr('Webinar not found', 404)

  const wd = parseJsonObject(webinar.webinar_data)
  const wdBrands = Array.isArray(wd.brand_id) ? wd.brand_id.map(Number) : []
  const tagBrands = await prisma.webinar_brand_tag.findMany({
    where: { webinar_id: id, deleted_at: null },
    select: { brand_id: true },
  })
  const brandIds = Array.from(new Set([...tagBrands.map((b) => b.brand_id), ...wdBrands]))

  const [contentItems, attachedRows, brands, contentTypes] = await Promise.all([
    prisma.content_request.findMany({
      where: {
        deleted_at: null,
        status: 1,
        content_request_status: 'Published',
        division_id: webinar.division_id,
        ...(brandIds.length > 0 ? { brand_id: { in: brandIds } } : {}),
      },
      orderBy: { published_date: 'desc' },
    }),
    prisma.webinar_content_request.findMany({
      where: { webinar_id: id, deleted_at: null, content_request_id: { not: null } },
      select: { content_request_id: true },
    }),
    prisma.brand_master.findMany({
      where: { deleted_at: null },
      select: { id: true, brand_name: true },
    }),
    prisma.content_type_master.findMany({
      where: { deleted_at: null },
      select: { id: true, content_type_name: true },
    }),
  ])

  const attachedSet = new Set(
    attachedRows.map((r) => r.content_request_id).filter((x): x is number => x !== null)
  )
  const brandMap = new Map(brands.map((b) => [b.id, b.brand_name || '-']))
  const typeMap = new Map(contentTypes.map((t) => [t.id, t.content_type_name]))

  const items = contentItems.map((c) => {
    const file = c.content_file_final || c.content_file_draft
    const fileUrl = file.startsWith('http') ? file : `/storage/content_request/${file}`
    const pubFmt = c.published_date ? formatLocalDateTime(c.published_date) : null
    return {
      id: c.id,
      content_title: c.content_title,
      content_id: c.content_id,
      pyc_code: c.pyc_code || '-',
      brandName: brandMap.get(c.brand_id) || '-',
      contentTypeName: typeMap.get(c.content_type_id) || 'Document',
      content_type_id: c.content_type_id,
      publishedDate: pubFmt?.dateLabel || '-',
      fileUrl,
      checked: attachedSet.has(c.id),
    }
  })

  return jsonOk({ items })
}

async function getManualUploads(req: NextRequest): Promise<Response> {
  const id = Number(req.nextUrl.searchParams.get('id'))
  if (!id) return jsonErr('Missing webinar id')

  const uploads = await prisma.webinar_content_request.findMany({
    where: { webinar_id: id, deleted_at: null, content_request_id: null },
    orderBy: { id: 'desc' },
  })

  const items = uploads.map((u) => {
    const fmt = formatLocalDateTime(u.webinar_content_add_date || u.created_at)
    const file = u.webinar_content_file || ''
    return {
      id: Number(u.id),
      title: u.webinar_content_title || '-',
      pyc_code: u.pyc_code || '-',
      fileName: file,
      fileUrl: file.startsWith('http') ? file : `/storage/webinar_contents/${file}`,
      addedAt: fmt.fullLabel,
    }
  })

  return jsonOk({ items })
}

async function getCampaignDetails(req: NextRequest): Promise<Response> {
  const campaignId = Number(req.nextUrl.searchParams.get('campaignId'))
  if (!campaignId) return jsonErr('Missing campaignId')

  const campaign = await prisma.wp_campaigns.findUnique({ where: { id: campaignId } })
  if (!campaign) return jsonErr('Campaign not found', 404)

  const [template, audienceStats, repliedCount, clickedCount] = await Promise.all([
    campaign.template_id
      ? prisma.templates.findUnique({
          where: { id: campaign.template_id },
          select: { campaign_template_name: true, content_text: true },
        })
      : null,
    prisma.campaign_audiences_wp_data.groupBy({
      by: ['message_status'],
      where: { wp_campaign_id: campaign.id },
      _count: true,
    }),
    prisma.campaign_audiences_wp_data.count({
      where: { wp_campaign_id: campaign.id, last_reply_text: { not: null } },
    }),
    prisma.campaign_audiences_wp_data.count({
      where: { wp_campaign_id: campaign.id, clicked_button: { not: null } },
    }),
  ])

  const statusCounts: Record<string, number> = {}
  for (const row of audienceStats) {
    statusCounts[row.message_status] = row._count
  }

  const schFmt = formatLocalDateTime(campaign.scheduled_at)

  return jsonOk({
    campaign: {
      id: campaign.id,
      name: campaign.campaign_name,
      status: campaign.status,
      scheduledAt: schFmt.fullLabel,
      sourcePhone: campaign.source_phone || '-',
      audienceCount: campaign.audience_count,
      sentCount: campaign.sent_count || statusCounts.sent || 0,
      deliveredCount: campaign.delivered_count || statusCounts.delivered || 0,
      readCount: statusCounts.read || 0,
      failedCount: campaign.error_count || statusCounts.failed || 0,
      repliedCount,
      clickedCount,
      templateName: template?.campaign_template_name || '-',
      templateText: template?.content_text || 'No preview available.',
    },
  })
}

export const GET_ACTION_HANDLERS: Record<string, GetActionHandler> = {
  'fso-details': (req) => getFsoDetails(req),
  timeline: (req) => getTimeline(req),
  'content-list': (req) => getContentList(req),
  'manual-uploads': (req) => getManualUploads(req),
  'campaign-details': (req) => getCampaignDetails(req),
}

export const POST_ACTION_HANDLERS: Record<string, PostActionHandler> = {
  async cancel({ webinar, session }) {
    if (!(await hasUserPermission(session, 'webinar_cancel')) && session.role !== 'Support') {
      return jsonErr('Permission denied', 403)
    }
    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: { webinar_step_status: 'Cancelled', webinar_comment: 'Cancelled', updated_at: new Date() },
    })
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'Cancelled',
      remarks: 'Webinar cancelled',
      session,
    })
    return jsonOk({ message: 'Webinar cancelled successfully.' })
  },

  async approve({ webinar, wd, fields, session }) {
    if (!(await hasUserPermission(session, 'webinar_approve_reject'))) {
      return jsonErr('Permission denied', 403)
    }

    const parts = formatUtcDateParts(
      webinar.webinar_date || new Date(),
      webinar.webinar_time || '00:00:00'
    )
    const scheduledMs = new Date(`${parts.isoDate}T${parts.time24}:00+05:30`).getTime()
    const hoursDiff = (scheduledMs - Date.now()) / (1000 * 60 * 60)
    const requiredHours = webinar.webinar_type_id === 1 ? 8 : 24
    const forceApprove = fields.force === true || fields.force === '1'

    if (!forceApprove && session.role !== 'Admin' && hoursDiff < requiredHours) {
      return jsonErr(
        `Minimum ${requiredHours} hours advance notice is required to approve this webinar.`
      )
    }

    const nextStatus = webinar.webinar_type_id === 1 ? 'UnderDesign' : 'UnderProcess'
    const nextData: Record<string, unknown> = {
      ...wd,
      approved_by: session.userId,
      approved_at: new Date().toISOString(),
    }

    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: {
        webinar_step_status: nextStatus,
        webinar_data: nextData as object,
        updated_at: new Date(),
      },
    })
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'Approved',
      remarks: `Webinar approved -> ${nextStatus}`,
      session,
    })
    return jsonOk({ message: `Webinar approved and moved to ${nextStatus}.` })
  },

  async reject({ webinar, wd, fields, session }) {
    if (!(await hasUserPermission(session, 'webinar_approve_reject'))) {
      return jsonErr('Permission denied', 403)
    }
    const remarks = String(fields.reject_remarks || fields.remarks || '').trim()
    if (!remarks) return jsonErr('Rejection remarks are required')

    const nextData: Record<string, unknown> = { ...wd, reject_remarks: remarks }
    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: {
        webinar_step_status: 'Rejected',
        webinar_data: nextData as object,
        updated_at: new Date(),
      },
    })
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'Rejected',
      remarks,
      session,
    })
    return jsonOk({ message: 'Webinar rejected.' })
  },

  async 'update-link'({ req, webinar, wd, fields, session }) {
    if (!(await canPerformSupportAction(session, 'support_webinar_under_proccess_add'))) {
      return jsonErr('Permission denied', 403)
    }
    const upcomingVideo = String(fields.upcoming_video || '').trim()
    const zoomOwnerName = String(fields.zoom_owner_name || '').trim()
    const zoomMeetLink = String(fields.zoom_meet_link || '').trim()

    if (!upcomingVideo || !zoomOwnerName || !zoomMeetLink) {
      return jsonErr('Zoom link, Zoom owner name, and upcoming video URL are required')
    }

    const speakerLinkInput = String(fields.speaker_link || '').trim()
    const speakerLink =
      speakerLinkInput ||
      webinar.speaker_link ||
      `${req.nextUrl.origin}/webinar/attendee/${webinar.webinar_id || webinar.id}?role=speaker`

    const nextData: Record<string, unknown> = {
      ...wd,
      upcoming_video: upcomingVideo,
      zoom_owner_name: zoomOwnerName,
      moderator_link: String(wd.moderator_link || zoomMeetLink),
    }

    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: {
        zoom_meet_link: zoomMeetLink,
        speaker_link: speakerLink,
        webinar_step_status: 'Scheduled',
        webinar_data: nextData as object,
        updated_at: new Date(),
      },
    })
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'Scheduled',
      remarks: `Zoom Owner: ${zoomOwnerName}`,
      session,
    })
    return jsonOk({ message: 'Webinar Zoom link updated and marked Scheduled.' })
  },

  async 'go-live'({ webinar, fields, session }) {
    if (!(await canPerformSupportAction(session, 'support_webinar_live_add'))) {
      return jsonErr('Permission denied', 403)
    }
    const nextStatus = String(fields.webinar_step_status || 'Live')
    const channelId = fields.channel_id ? Number(fields.channel_id) : null
    const liveVideoLink = String(fields.live_video_link || '').trim()

    if (nextStatus === 'Live' && (!channelId || !liveVideoLink)) {
      return jsonErr('Channel and Live Video Link are required to go live')
    }

    const commentUpdate =
      nextStatus === 'Cancelled'
        ? 'Cancelled'
        : nextStatus === 'NoShow'
          ? 'No_Show'
          : webinar.webinar_comment

    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: {
        webinar_step_status: nextStatus as 'Live' | 'Cancelled' | 'NoShow',
        webinar_comment: commentUpdate,
        channel_id: nextStatus === 'Live' ? channelId : webinar.channel_id,
        live_video_link: nextStatus === 'Live' ? liveVideoLink : webinar.live_video_link,
        updated_at: new Date(),
      },
    })

    const timelineType: webinar_request_timeline_type =
      nextStatus === 'Cancelled' ? 'Cancelled' : nextStatus === 'NoShow' ? 'NoShow' : 'Live'
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: timelineType,
      remarks: nextStatus === 'Live' ? `Live stream: ${liveVideoLink}` : `Marked ${nextStatus}`,
      session,
    })
    return jsonOk({ message: `Webinar updated to ${nextStatus}.` })
  },

  async 'update-status'({ webinar, wd, fields, files, session }) {
    if (!(await canPerformSupportAction(session, 'support_webinar_live_add'))) {
      return jsonErr('Permission denied', 403)
    }
    const nextStatus = String(fields.webinar_step_status || '')
    if (!['Completed', 'Cancelled', 'NoShow'].includes(nextStatus)) {
      return jsonErr('Invalid status selection')
    }

    const finalComment = String(fields.final_report_comment || '').trim() || null
    const nextData: Record<string, unknown> = { ...wd }
    if (files.first_proof_image) {
      nextData.first_proof_image = await savePublicStorageUpload(
        'reports',
        files.first_proof_image,
        `proof1_${webinar.id}`
      )
    }
    if (files.second_proof_image) {
      nextData.second_proof_image = await savePublicStorageUpload(
        'reports',
        files.second_proof_image,
        `proof2_${webinar.id}`
      )
    }

    const webinarComment =
      nextStatus === 'Completed'
        ? wd.report_image
          ? 'Report_Added'
          : 'Report_Pending'
        : nextStatus === 'Cancelled'
          ? 'Cancelled'
          : 'No_Show'

    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: {
        webinar_step_status: nextStatus as 'Completed' | 'Cancelled' | 'NoShow',
        webinar_comment: webinarComment,
        final_report_comment: finalComment ?? webinar.final_report_comment,
        webinar_data: nextData as object,
        updated_at: new Date(),
      },
    })

    const timelineType: webinar_request_timeline_type =
      nextStatus === 'Completed'
        ? 'Completed'
        : nextStatus === 'Cancelled'
          ? 'Cancelled'
          : 'NoShow'
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: timelineType,
      remarks: finalComment || `Status updated to ${nextStatus}`,
      session,
    })
    return jsonOk({ message: `Webinar status updated to ${nextStatus}.` })
  },

  async 'upload-report'({ webinar, wd, fields, files, session }) {
    if (!(await canPerformSupportAction(session, 'support_webinar_completed_add_report'))) {
      return jsonErr('Permission denied', 403)
    }
    const nextData: Record<string, unknown> = { ...wd }
    const finalComment = String(fields.final_report_comment || '').trim() || null

    if (files.report_image) {
      nextData.report_image = await savePublicStorageUpload(
        'reports',
        files.report_image,
        `report_${webinar.id}`
      )
    } else if (!wd.report_image) {
      return jsonErr('Please upload a report ZIP file')
    }

    if (files.first_proof_image) {
      nextData.first_proof_image = await savePublicStorageUpload(
        'reports',
        files.first_proof_image,
        `proof1_${webinar.id}`
      )
    }
    if (files.second_proof_image) {
      nextData.second_proof_image = await savePublicStorageUpload(
        'reports',
        files.second_proof_image,
        `proof2_${webinar.id}`
      )
    }

    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: {
        webinar_step_status: 'Completed',
        webinar_comment: 'Report_Added',
        final_report_comment: finalComment ?? webinar.final_report_comment,
        webinar_data: nextData as object,
        updated_at: new Date(),
      },
    })
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'Completed',
      remarks: 'Webinar report uploaded',
      session,
    })
    return jsonOk({ message: 'Webinar report uploaded successfully.' })
  },

  async 'update-design'({ webinar, wd, fields, files, session }) {
    if (!(await canPerformSupportAction(session, 'support_webinar_under_design_add'))) {
      return jsonErr('Permission denied', 403)
    }
    const nextData: Record<string, unknown> = { ...wd }
    const desc = String(fields.design_description || '').trim()
    if (desc) nextData.design_description = desc

    const designFileKeys = [
      'branding_image',
      'prime_webinar_design',
      'registration_desktop',
      'registration_mobile',
    ] as const
    for (const key of designFileKeys) {
      if (files[key]) {
        nextData[key] = await savePublicStorageUpload(
          'webinar_final_design',
          files[key],
          `${key}_${webinar.id}`
        )
      }
    }

    if (files.pdf_invite_file) {
      const savedPdf = await savePublicStorageUpload(
        'lite_webinar_pdf',
        files.pdf_invite_file,
        `invite_${webinar.id}`
      )
      nextData.lite_webinar_pdf = savedPdf
      nextData.pdf_invite_file = savedPdf
    }

    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: {
        webinar_step_status: 'UnderProcess',
        webinar_data: nextData as object,
        updated_at: new Date(),
      },
    })
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'DesignAdded',
      remarks: desc || 'Webinar design updated and moved to Under Process',
      session,
    })
    return jsonOk({ message: 'Webinar design uploaded successfully.' })
  },

  async 'edit-override'({ webinar, wd, fields, session }) {
    if (
      !(await hasUserPermission(session, 'webinar_override_access')) &&
      !(await hasUserPermission(session, 'webinar_edit'))
    ) {
      return jsonErr('Permission denied', 403)
    }

    const webinarDateStr = String(fields.webinar_date || '').trim()
    const webinarTimeStr = String(fields.webinar_time || '').trim()
    const remarks = String(fields.webinar_edit_remarks || '').trim()
    const approvalAction = String(fields.approval_status || '').trim()

    if (!webinarDateStr || !webinarTimeStr || !remarks) {
      return jsonErr('Webinar date, time, and edit remarks are required')
    }

    const parsedDate = new Date(`${webinarDateStr}T00:00:00.000Z`)
    if (Number.isNaN(parsedDate.getTime())) return jsonErr('Invalid date format')

    const restricted = await prisma.webinar_date_restrictions.findFirst({
      where: { restricted_date: parsedDate, deleted_at: null },
    })
    if (restricted) {
      return jsonErr(`Selected date is restricted: ${restricted.reason || 'Unavailable date'}`)
    }

    const normalizedTime = webinarTimeStr.length === 5 ? `${webinarTimeStr}:00` : webinarTimeStr
    const parsedTime = new Date(`1970-01-01T${normalizedTime}Z`)
    if (Number.isNaN(parsedTime.getTime())) return jsonErr('Invalid time format')

    const nextData: Record<string, unknown> = { ...wd, webinar_edit_remarks: remarks }
    let nextStepStatus = webinar.webinar_step_status
    if (approvalAction === 'approve') {
      nextStepStatus = webinar.webinar_type_id === 1 ? 'UnderDesign' : 'UnderProcess'
      nextData.approved_by = session.userId
      nextData.approved_at = new Date().toISOString()
    }

    await prisma.webinar_request.update({
      where: { id: webinar.id },
      data: {
        webinar_date: parsedDate,
        webinar_time: parsedTime,
        webinar_step_status: nextStepStatus,
        webinar_data: nextData as object,
        updated_at: new Date(),
      },
    })
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'WebinarDetailsUpdate',
      remarks,
      session,
    })
    return jsonOk({ message: 'Webinar schedule overridden successfully.' })
  },

  async 'content-save'({ webinar, fields, session }) {
    const rawIds = fields.contentIds
    const selectedIds: number[] = Array.isArray(rawIds)
      ? rawIds.map(Number).filter((n) => Number.isFinite(n) && n > 0)
      : []

    const existing = await prisma.webinar_content_request.findMany({
      where: { webinar_id: webinar.id, deleted_at: null, content_request_id: { not: null } },
    })
    const existingByContentId = new Map(existing.map((e) => [e.content_request_id!, e.id]))

    const toSoftDelete = existing
      .filter((e) => e.content_request_id && !selectedIds.includes(e.content_request_id))
      .map((e) => e.id)

    if (toSoftDelete.length > 0) {
      await prisma.webinar_content_request.updateMany({
        where: { id: { in: toSoftDelete } },
        data: { deleted_at: new Date(), updated_at: new Date() },
      })
    }

    const toInsertIds = selectedIds.filter((cid) => !existingByContentId.has(cid))
    if (toInsertIds.length > 0) {
      const contentDocs = await prisma.content_request.findMany({
        where: { id: { in: toInsertIds } },
      })
      for (const c of contentDocs) {
        await prisma.webinar_content_request.create({
          data: {
            webinar_id: webinar.id,
            content_request_id: c.id,
            pyc_code: c.pyc_code,
            webinar_content_title: c.content_title,
            webinar_content_file: c.content_file_final || c.content_file_draft,
            webinar_content_add_date: new Date(),
            create_by: session.userId,
            status: 1,
          },
        })
      }
    }

    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'ContentAdd',
      remarks: `Updated attached repository content (${selectedIds.length} items)`,
      session,
    })
    return jsonOk({ message: 'Webinar content attachments saved.' })
  },

  async 'manual-upload'({ webinar, fields, files, session }) {
    const title = String(fields.webinar_content_title || '').trim()
    const pycCode = String(fields.pyc_code || '').trim() || null
    const uploadedFile = files.webinar_content_file

    if (!title || !uploadedFile) {
      return jsonErr('Content title and file are required')
    }

    const savedFile = await savePublicStorageUpload(
      'webinar_contents',
      uploadedFile,
      `content_${webinar.id}`
    )

    await prisma.webinar_content_request.create({
      data: {
        webinar_id: webinar.id,
        content_request_id: null,
        pyc_code: pycCode,
        webinar_content_title: title,
        webinar_content_file: savedFile,
        webinar_content_add_date: new Date(),
        create_by: session.userId,
        status: 1,
      },
    })
    await createWebinarTimelineEntry({
      webinarId: webinar.id,
      type: 'ContentAdd',
      remarks: `Manual content uploaded: ${title}`,
      session,
    })
    return jsonOk({ message: 'Content file uploaded and attached to webinar.' })
  },
}
