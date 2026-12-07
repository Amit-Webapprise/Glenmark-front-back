import type { Prisma } from '@prisma/client'
import prisma from '@/lib/prisma'
import { resolveStorageDownloadUrl } from '@/services/s3'
import {
  type AuthSession,
  formatLocalDateTime,
  formatUtcDateParts,
  getSessionDivisionIds,
  getWebinarDisplayStatus,
  parseJsonObject,
  resolveFieldHierarchyIds,
} from '@/services/webinar/webinar-helpers.service'
import type {
  WebinarManagementItem,
  WebinarManagementResponse,
  WebinarSpeakerSummary,
  WebinarTabCounts,
  WebinarTabKey,
} from '@/types/webinar'

export interface ManagementQueryParams {
  tab?: WebinarTabKey
  search?: string
  page?: number
  limit?: number
  divisionIds?: number[]
  divisionFilter?: string | null
  brandIds?: number[]
  dtFrom?: string | null
  dtTo?: string | null
  selectStatus?: string | null
  sortBy?: string | null
  sortDir?: 'asc' | 'desc' | null
  allRows?: boolean
  includeMeta?: boolean
}

function getDateSortWeight(isoDate: string, todayIso: string): number {
  if (!isoDate) return 3
  if (isoDate === todayIso) return 0
  if (isoDate > todayIso) return 1
  return 2
}

function extractBrandIdsFromJson(wd: Record<string, unknown>): number[] {
  if (Array.isArray(wd.brand_id)) return wd.brand_id.map(Number)
  return wd.brand_id ? [Number(wd.brand_id)] : []
}

function parseBrandDivisions(rawDivId: unknown): number[] {
  if (Array.isArray(rawDivId)) return rawDivId.map(Number)
  if (typeof rawDivId === 'string') {
    try {
      const parsed = JSON.parse(rawDivId)
      return Array.isArray(parsed) ? parsed.map(Number) : []
    } catch {
      return []
    }
  }
  return []
}

export async function queryManagementWebinars(
  session: AuthSession,
  params: ManagementQueryParams
): Promise<WebinarManagementResponse> {
  const tab: WebinarTabKey = params.tab || 'all'
  const page = Math.max(1, params.page || 1)
  const limit = Math.min(100, Math.max(1, params.limit || 10))
  const search = (params.search || '').trim().toLowerCase()

  const where: Prisma.webinar_requestWhereInput = {
    deleted_at: null,
    webinar_step_status: { not: 'Draft' },
  }

  if (session.role === 'Division') {
    const scopeDivs =
      params.divisionIds && params.divisionIds.length > 0
        ? params.divisionIds
        : getSessionDivisionIds(session)
    where.division_id = { in: scopeDivs }
  } else if (session.role === 'Field') {
    const hierarchyIds = await resolveFieldHierarchyIds(session)
    where.created_by = { in: hierarchyIds }
  }

  if (
    (session.role === 'Support' || session.role === 'Admin') &&
    params.divisionFilter &&
    Number(params.divisionFilter) > 0
  ) {
    where.division_id = Number(params.divisionFilter)
  }

  if (params.dtFrom && params.dtTo) {
    const fromDate = new Date(`${params.dtFrom}T00:00:00.000Z`)
    const toDate = new Date(`${params.dtTo}T23:59:59.999Z`)
    if (!Number.isNaN(fromDate.getTime()) && !Number.isNaN(toDate.getTime())) {
      where.webinar_date = { gte: fromDate, lte: toDate }
    }
  }

  const [
    baseRows,
    divisionsList,
    clustersList,
    brandsList,
    specialitiesList,
    topicsList,
    webinarTypesList,
    meetingTypesList,
    channelsList,
  ] = await Promise.all([
    prisma.webinar_request.findMany({
      where,
      orderBy: [{ webinar_date: 'desc' }, { webinar_time: 'asc' }, { id: 'desc' }],
    }),
    prisma.divisions.findMany({
      where: { deleted_at: null, status: 1 },
      orderBy: { division_name: 'asc' },
      select: { id: true, division_name: true, cluster_id: true },
    }),
    prisma.clusters.findMany({
      where: { deleted_at: null },
      select: { id: true, cluster_name: true },
    }),
    prisma.brand_master.findMany({
      where: { deleted_at: null, status: 1 },
      orderBy: { brand_name: 'asc' },
      select: { id: true, brand_name: true, division_id: true },
    }),
    prisma.speciality_master.findMany({
      where: { deleted_at: null },
      select: { id: true, speciality_name: true },
    }),
    prisma.webinar_topic.findMany({
      where: { deleted_at: null },
      select: { id: true, webinar_topic_name: true },
    }),
    prisma.webinar_type_master.findMany({
      where: { deleted_at: null },
      select: { id: true, type_name: true },
    }),
    prisma.webinar_meeting_type.findMany({
      where: { deleted_at: null },
      select: { id: true, meeting_type_name: true },
    }),
    params.includeMeta
      ? prisma.youtube_channels.findMany({
          where: { deleted_at: null, status: 1 },
          orderBy: { channel_name: 'asc' },
          select: { id: true, channel_name: true },
        })
      : Promise.resolve([]),
  ])

  const divisionMap = new Map(divisionsList.map((d) => [d.id, d]))
  const clusterMap = new Map(clustersList.map((c) => [c.id, c.cluster_name]))
  const brandMap = new Map(brandsList.map((b) => [b.id, b.brand_name || '-']))
  const specialityMap = new Map(specialitiesList.map((s) => [Number(s.id), s.speciality_name]))
  const topicMap = new Map(topicsList.map((t) => [t.id, t.webinar_topic_name]))
  const webinarTypeMap = new Map(webinarTypesList.map((w) => [w.id, w.type_name]))
  const meetingTypeMap = new Map(meetingTypesList.map((m) => [m.id, m.meeting_type_name]))

  const allRowIds = baseRows.map((r) => r.id)
  const userIdsSet = new Set<number>()
  for (const r of baseRows) {
    userIdsSet.add(r.created_by)
    const wd = parseJsonObject(r.webinar_data)
    if (wd.approved_by) userIdsSet.add(Number(wd.approved_by))
  }

  const [brandTags, allSpeakers, allUsers] =
    allRowIds.length > 0
      ? await Promise.all([
          prisma.webinar_brand_tag.findMany({
            where: { webinar_id: { in: allRowIds }, deleted_at: null },
            select: { webinar_id: true, brand_id: true },
          }),
          prisma.webinar_request_speaker.findMany({
            where: { webinar_id: { in: allRowIds }, deleted_at: null },
            select: {
              id: true,
              webinar_id: true,
              doctor_id: true,
              speaker_data: true,
              concent_status: true,
            },
          }),
          prisma.users.findMany({
            where: { id: { in: Array.from(userIdsSet) } },
            select: { id: true, emp_name: true, emp_code: true, headquarter: true, state: true },
          }),
        ])
      : [[], [], []]

  const userMap = new Map(allUsers.map((u) => [u.id, u]))

  const doctorIds = Array.from(
    new Set(allSpeakers.map((s) => s.doctor_id).filter((id): id is number => Boolean(id)))
  )
  const doctorsList =
    doctorIds.length > 0
      ? await prisma.doctors.findMany({
          where: { id: { in: doctorIds } },
          select: { id: true, uid: true, sbu_code: true, doctor_name: true, speciality: true },
        })
      : []
  const doctorMap = new Map(doctorsList.map((d) => [d.id, d]))

  const brandTagMap = new Map<number, number[]>()
  for (const bt of brandTags) {
    const arr = brandTagMap.get(bt.webinar_id) || []
    if (!arr.includes(bt.brand_id)) arr.push(bt.brand_id)
    brandTagMap.set(bt.webinar_id, arr)
  }

  const speakerByWebinarMap = new Map<number, WebinarSpeakerSummary[]>()
  for (const sp of allSpeakers) {
    const sd = parseJsonObject(sp.speaker_data)
    const doc = sp.doctor_id ? doctorMap.get(sp.doctor_id) : undefined
    const entry: WebinarSpeakerSummary = {
      id: sp.id,
      doctor_id: sp.doctor_id,
      name: String(sd.name || doc?.doctor_name || '').trim(),
      alias: String(sd.alias || '').trim(),
      specialty: String(sd.specialty || doc?.speciality || ''),
      uid: String(doc?.uid || sd.uid || '-'),
      sbu_code: String(doc?.sbu_code || sd.sbu_code || '-'),
      concent_status: sp.concent_status,
    }
    const list = speakerByWebinarMap.get(sp.webinar_id) || []
    list.push(entry)
    speakerByWebinarMap.set(sp.webinar_id, list)
  }

  const requestedBrandIds = (params.brandIds || []).filter((id) => Number.isFinite(id) && id > 0)
  const brandFilteredRows =
    requestedBrandIds.length === 0
      ? baseRows
      : baseRows.filter((row) => {
          const combined = new Set([
            ...(brandTagMap.get(row.id) || []),
            ...extractBrandIdsFromJson(parseJsonObject(row.webinar_data)),
          ])
          return requestedBrandIds.some((bid) => combined.has(bid))
        })

  const counts: WebinarTabCounts = {
    all: brandFilteredRows.length,
    pending_for_approval: 0,
    under_design: 0,
    under_process: 0,
    schedule: 0,
    live: 0,
    report_pending: 0,
    completed: 0,
    noshow: 0,
    cancelled: 0,
  }

  const isSupportLike = session.role === 'Support' || session.role === 'Admin'
  for (const r of brandFilteredRows) {
    const step = r.webinar_step_status || ''
    const comment = r.webinar_comment || null
    if (step === 'ApprovalPending') counts.pending_for_approval++
    if (step === 'UnderDesign') {
      counts.under_design++
      if (!isSupportLike) counts.under_process++
    }
    if (step === 'UnderProcess') counts.under_process++
    if (step === 'Scheduled') counts.schedule++
    if (step === 'Live') counts.live++
    if (step === 'Completed' && comment === 'Report_Pending') counts.report_pending++
    if (step === 'Completed') counts.completed++
    if (step === 'NoShow') counts.noshow++
    if (step === 'Cancelled') counts.cancelled++
  }

  const statusFilteredRows = brandFilteredRows.filter((r) => {
    const step = r.webinar_step_status || ''
    const comment = r.webinar_comment || null

    if (params.selectStatus && params.selectStatus !== 'all') {
      if (params.selectStatus === 'ReportPending') {
        return step === 'Completed' && comment === 'Report_Pending'
      }
      if (params.selectStatus === 'Completed') return step === 'Completed'
      return step === params.selectStatus
    }

    switch (tab) {
      case 'pending_for_approval':
        return step === 'ApprovalPending'
      case 'under_design':
        return step === 'UnderDesign'
      case 'under_process':
        return isSupportLike
          ? step === 'UnderProcess'
          : step === 'UnderProcess' || step === 'UnderDesign'
      case 'schedule':
        return step === 'Scheduled'
      case 'live':
        return step === 'Live'
      case 'report_pending':
        return step === 'Completed' && comment === 'Report_Pending'
      case 'completed':
        return step === 'Completed'
      case 'noshow':
        return step === 'NoShow'
      case 'cancelled':
        return step === 'Cancelled'
      default:
        return true
    }
  })

  const searchedRows = search
    ? statusFilteredRows.filter((r) => {
        const wd = parseJsonObject(r.webinar_data)
        const divName = (divisionMap.get(r.division_id)?.division_name || '').toLowerCase()
        const topicName = (
          (r.topic_id ? topicMap.get(r.topic_id) : '') || String(wd.new_topic_name || '')
        ).toLowerCase()
        const statusDisplay = getWebinarDisplayStatus(
          r.webinar_step_status || '',
          r.webinar_comment
        ).toLowerCase()
        const creator = (userMap.get(r.created_by)?.emp_name || '').toLowerCase()
        const speakerHit = (speakerByWebinarMap.get(r.id) || []).some(
          (sp) =>
            sp.name.toLowerCase().includes(search) ||
            `${sp.alias} ${sp.name}`.trim().toLowerCase().includes(search)
        )

        return (
          (r.webinar_id || '').toLowerCase().includes(search) ||
          divName.includes(search) ||
          topicName.includes(search) ||
          statusDisplay.includes(search) ||
          (r.webinar_step_status || '').toLowerCase().includes(search) ||
          creator.includes(search) ||
          speakerHit
        )
      })
    : statusFilteredRows

  const todayUtc = new Date()
  const todayIso = `${todayUtc.getUTCFullYear()}-${String(todayUtc.getUTCMonth() + 1).padStart(2, '0')}-${String(todayUtc.getUTCDate()).padStart(2, '0')}`
  const sortBy = params.sortBy || ''
  const sortDir = params.sortDir === 'asc' ? 1 : -1

  const sortedRows = [...searchedRows].sort((a, b) => {
    const aParts = formatUtcDateParts(a.webinar_date || a.created_at, a.webinar_time || '00:00:00')
    const bParts = formatUtcDateParts(b.webinar_date || b.created_at, b.webinar_time || '00:00:00')

    if (sortBy === 'webinar_date') {
      const cmp =
        aParts.isoDate.localeCompare(bParts.isoDate) || aParts.time24.localeCompare(bParts.time24)
      return cmp * sortDir
    }
    if (sortBy === 'created_at') {
      const wdA = parseJsonObject(a.webinar_data)
      const wdB = parseJsonObject(b.webinar_data)
      const cA = wdA.submitted_at
        ? new Date(String(wdA.submitted_at)).getTime()
        : a.created_at.getTime()
      const cB = wdB.submitted_at
        ? new Date(String(wdB.submitted_at)).getTime()
        : b.created_at.getTime()
      return (cA - cB) * sortDir
    }
    if (sortBy === 'approval_date') {
      const wdA = parseJsonObject(a.webinar_data)
      const wdB = parseJsonObject(b.webinar_data)
      const apA = wdA.approved_at ? new Date(String(wdA.approved_at)).getTime() : 0
      const apB = wdB.approved_at ? new Date(String(wdB.approved_at)).getTime() : 0
      return (apA - apB) * sortDir
    }
    if (sortBy === 'status') {
      const sA = getWebinarDisplayStatus(a.webinar_step_status || '', a.webinar_comment)
      const sB = getWebinarDisplayStatus(b.webinar_step_status || '', b.webinar_comment)
      return sA.localeCompare(sB) * sortDir
    }
    if (sortBy === 'topic') {
      const wdA = parseJsonObject(a.webinar_data)
      const wdB = parseJsonObject(b.webinar_data)
      const tA = (a.topic_id ? topicMap.get(a.topic_id) : '') || String(wdA.new_topic_name || '')
      const tB = (b.topic_id ? topicMap.get(b.topic_id) : '') || String(wdB.new_topic_name || '')
      return tA.localeCompare(tB) * sortDir
    }

    const wA = getDateSortWeight(aParts.isoDate, todayIso)
    const wB = getDateSortWeight(bParts.isoDate, todayIso)
    if (wA !== wB) return wA - wB
    if (wA === 1) {
      return aParts.isoDate.localeCompare(bParts.isoDate) || aParts.time24.localeCompare(bParts.time24)
    }
    return bParts.isoDate.localeCompare(aParts.isoDate) || aParts.time24.localeCompare(bParts.time24)
  })

  const total = sortedRows.length
  const totalPages = Math.max(1, Math.ceil(total / limit))
  const targetRows = params.allRows
    ? sortedRows
    : sortedRows.slice((page - 1) * limit, page * limit)

  const targetIds = targetRows.map((r) => r.id)
  const [regCounts, attCounts, pollCounts, surveyCounts, ratingStats, contentCounts, campaignRows] =
    targetIds.length > 0
      ? await Promise.all([
          prisma.webinar_request_attendees.groupBy({
            by: ['webinar_id'],
            where: { webinar_id: { in: targetIds }, deleted_at: null },
            _count: true,
          }),
          prisma.webinar_request_attendees.groupBy({
            by: ['webinar_id'],
            where: { webinar_id: { in: targetIds }, deleted_at: null, is_attendee: 1 },
            _count: true,
          }),
          prisma.webinar_request_poll.groupBy({
            by: ['webinar_id'],
            where: { webinar_id: { in: targetIds }, deleted_at: null },
            _count: true,
          }),
          prisma.webinar_request_survey.groupBy({
            by: ['webinar_id'],
            where: { webinar_id: { in: targetIds }, deleted_at: null },
            _count: true,
          }),
          prisma.webinar_ratings.groupBy({
            by: ['webinar_id'],
            where: { webinar_id: { in: targetIds }, deleted_at: null },
            _count: true,
            _avg: { rate: true },
          }),
          prisma.webinar_content_request.groupBy({
            by: ['webinar_id'],
            where: { webinar_id: { in: targetIds }, deleted_at: null },
            _count: true,
          }),
          prisma.wp_campaigns.findMany({
            where: { webinar_id: { in: targetIds }, deleted_at: null },
            orderBy: { id: 'desc' },
            select: { id: true, webinar_id: true },
          }),
        ])
      : [[], [], [], [], [], [], []]

  const regMap = new Map(regCounts.map((c) => [c.webinar_id, c._count]))
  const attMap = new Map(attCounts.map((c) => [c.webinar_id, c._count]))
  const pollMap = new Map(pollCounts.map((c) => [c.webinar_id, c._count]))
  const surveyMap = new Map(surveyCounts.map((c) => [c.webinar_id, c._count]))
  const ratingMap = new Map(
    ratingStats.map((r) => [r.webinar_id, { count: r._count, avg: Number(r._avg.rate || 0) }])
  )
  const contentMap = new Map(contentCounts.map((c) => [c.webinar_id, c._count]))
  const campaignMap = new Map<number, number>()
  for (const camp of campaignRows) {
    if (camp.webinar_id && !campaignMap.has(camp.webinar_id)) {
      campaignMap.set(camp.webinar_id, camp.id)
    }
  }

  const cutoffDate = new Date('2026-02-09T00:00:00.000Z').getTime()

  const items: WebinarManagementItem[] = await Promise.all(
    targetRows.map(async (r) => {
      const wd = parseJsonObject(r.webinar_data)
      const divObj = divisionMap.get(r.division_id)
      const brandNames = Array.from(
        new Set([...(brandTagMap.get(r.id) || []), ...extractBrandIdsFromJson(wd)])
      )
        .map((bid) => brandMap.get(bid))
        .filter((n): n is string => Boolean(n))

      const wdSpecs = Array.isArray(wd.speciality_id)
        ? wd.speciality_id.map(Number)
        : wd.speciality_id
          ? [Number(wd.speciality_id)]
          : []
      const specialityNames = wdSpecs
        .map((sid) => specialityMap.get(sid))
        .filter((n): n is string => Boolean(n))

      const creator = userMap.get(r.created_by)
      const approvedByUser = wd.approved_by ? userMap.get(Number(wd.approved_by)) : undefined

      const dateParts = formatUtcDateParts(r.webinar_date || r.created_at, r.webinar_time || '00:00:00')
      const createdSource = wd.submitted_at ? String(wd.submitted_at) : r.created_at
      const createdFmt = formatLocalDateTime(createdSource)
      const createdDateObj = new Date(createdSource)
      const createdMonthName = Number.isNaN(createdDateObj.getTime())
        ? '-'
        : createdDateObj.toLocaleString('en-US', { month: 'long' })
      const approvalFmt = wd.approved_at
        ? formatLocalDateTime(String(wd.approved_at))
        : { dateLabel: '-', timeLabel: '', fullLabel: '-' }

      const reportImage = wd.report_image ? String(wd.report_image) : null
      let reportUrl: string | null = null
      if (reportImage) {
        const wDateMs = r.webinar_date ? r.webinar_date.getTime() : r.created_at.getTime()
        if (wDateMs < cutoffDate) {
          const resolved = await resolveStorageDownloadUrl(`bk/reports/${reportImage}`)
          reportUrl = resolved.url ?? null
        } else {
          reportUrl = `/storage/reports/${reportImage}`
        }
      }

      const ratingEntry = ratingMap.get(r.id)
      const zones = Array.isArray(wd.zone_id)
        ? wd.zone_id.map(String).join(', ')
        : wd.zone_id
          ? String(wd.zone_id)
          : '-'
      const territories = Array.isArray(wd.territory_id)
        ? wd.territory_id.map(String).join(', ')
        : wd.territory_id
          ? String(wd.territory_id)
          : '-'

      return {
        id: r.id,
        webinar_id: r.webinar_id || String(r.id),
        division_id: r.division_id,
        divisionName: divObj?.division_name || '-',
        clusterName: divObj?.cluster_id ? clusterMap.get(divObj.cluster_id) || '-' : '-',
        webinar_type_id: r.webinar_type_id,
        webinarTypeName: webinarTypeMap.get(r.webinar_type_id) || '-',
        meeting_type_id: r.meeting_type_id,
        meetingTypeName: r.meeting_type_id ? meetingTypeMap.get(r.meeting_type_id) || '-' : '-',
        topic_id: r.topic_id,
        topicName:
          (r.topic_id ? topicMap.get(r.topic_id) : undefined) ||
          (wd.new_topic_name ? String(wd.new_topic_name) : '-'),
        topicDescription: String(wd.description || wd.topic_description || ''),
        complianceCode: String(wd.compliance_code || '-'),
        zoneNames: zones || '-',
        territoryNames: territories || '-',
        webinar_date: r.webinar_date ? r.webinar_date.toISOString() : null,
        webinar_time: r.webinar_time ? r.webinar_time.toISOString() : null,
        dateParts,
        webinar_step_status: r.webinar_step_status || 'ApprovalPending',
        webinar_comment: r.webinar_comment || null,
        statusDisplay: getWebinarDisplayStatus(r.webinar_step_status || '', r.webinar_comment),
        brandNames,
        specialityNames,
        creatorId: r.created_by,
        creatorName: creator?.emp_name || '-',
        creatorEmpCode: creator?.emp_code || '-',
        creatorHq: creator?.headquarter || '-',
        creatorState: creator?.state || '-',
        speakers: speakerByWebinarMap.get(r.id) || [],
        registrationsCount: regMap.get(r.id) || 0,
        attendeesCount: attMap.get(r.id) || 0,
        pollCount: pollMap.get(r.id) || 0,
        surveyCount: surveyMap.get(r.id) || 0,
        ratingsCount: ratingEntry?.count || 0,
        ratingsAvgRate: ratingEntry ? Number(ratingEntry.avg.toFixed(1)) : 0,
        campaignId: campaignMap.get(r.id) ?? null,
        webinarContentCount: contentMap.get(r.id) || 0,
        zoom_meet_link: r.zoom_meet_link,
        zoom_owner_name: wd.zoom_owner_name ? String(wd.zoom_owner_name) : null,
        upcoming_video: wd.upcoming_video ? String(wd.upcoming_video) : null,
        live_video_link: r.live_video_link,
        speaker_link: r.speaker_link,
        moderatorLink: wd.moderator_link ? String(wd.moderator_link) : r.zoom_meet_link,
        channel_id: r.channel_id,
        liteWebinarPdf: wd.lite_webinar_pdf ? String(wd.lite_webinar_pdf) : null,
        primeWebinarDesign: wd.prime_webinar_design ? String(wd.prime_webinar_design) : null,
        brandingImage: wd.branding_image ? String(wd.branding_image) : null,
        registrationDesktop: wd.registration_desktop ? String(wd.registration_desktop) : null,
        registrationMobile: wd.registration_mobile ? String(wd.registration_mobile) : null,
        pdfInviteFile: wd.pdf_invite_file ? String(wd.pdf_invite_file) : null,
        referenceTemplateImage: wd.refferance_template_image
          ? String(wd.refferance_template_image)
          : null,
        designDescription: wd.design_description ? String(wd.design_description) : null,
        hasReport: Boolean(reportImage) || r.webinar_comment === 'Report_Added',
        reportImage,
        reportUrl,
        firstProofImage: wd.first_proof_image ? String(wd.first_proof_image) : null,
        secondProofImage: wd.second_proof_image ? String(wd.second_proof_image) : null,
        finalReportComment: r.final_report_comment || null,
        rejectRemarks: wd.reject_remarks ? String(wd.reject_remarks) : null,
        editRemarks: wd.webinar_edit_remarks ? String(wd.webinar_edit_remarks) : null,
        createdDateLabel: createdFmt.dateLabel,
        createdTimeLabel: createdFmt.timeLabel,
        createdMonthName,
        approvalDateLabel: approvalFmt.dateLabel,
        approvalTimeLabel: approvalFmt.timeLabel,
        approvedByName: approvedByUser?.emp_name || '-',
      }
    })
  )

  const scopedBrands =
    session.role === 'Division'
      ? brandsList.filter((b) => {
          const divs = parseBrandDivisions(b.division_id)
          const myDivs = getSessionDivisionIds(session)
          return divs.length === 0 || divs.some((d) => myDivs.includes(d))
        })
      : brandsList

  return {
    items,
    counts,
    pagination: { page, limit, total, totalPages },
    ...(params.includeMeta
      ? {
          meta: {
            divisions: divisionsList.map((d) => ({ id: d.id, name: d.division_name })),
            brands: scopedBrands.map((b) => ({ id: b.id, name: b.brand_name || '-' })),
            channels: channelsList.map((c) => ({ id: c.id, name: c.channel_name })),
          },
        }
      : {}),
  }
}
