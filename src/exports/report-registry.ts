import * as XLSX from 'xlsx'
import PDFDocument from 'pdfkit'
import prisma from '@/models/prisma'
import { serializeData } from '@/models/serialize'
import { uploadStorageFile } from '@/services/s3'

export interface ExportFilter {
  divisionIds?: number[]
  dtFrom?: string | null
  dtTo?: string | null
  status?: string | null
  search?: string | null
  teamTag?: string | null
  brandId?: number | null
  webinarId?: number | null
  surveyId?: number | null
  campaignId?: number | null
}

export interface ReportDefinition {
  key: string
  label: string
  category: string
  format: 'xlsx' | 'pdf'
  enumKey?: string
}

export const REPORT_CATALOG: ReportDefinition[] = [
  { key: 'webinars', label: 'Webinars Master Report', category: 'eCME', format: 'xlsx' },
  { key: 'draft-webinars', label: 'Draft Webinars Report', category: 'eCME', format: 'xlsx' },
  { key: 'participants-master', label: 'Participants Report', category: 'eCME', format: 'xlsx', enumKey: 'participants_master' },
  { key: 'attendee-master', label: 'Unique Attendees Report', category: 'eCME', format: 'xlsx', enumKey: 'attendee_master' },
  { key: 'webinar-speakers', label: 'Webinar Speakers Report', category: 'eCME', format: 'xlsx' },
  { key: 'webinar-ratings', label: 'Webinar Ratings Report', category: 'eCME', format: 'xlsx' },
  { key: 'webinar-qna', label: 'Webinar Q&A Report', category: 'eCME', format: 'xlsx' },
  { key: 'survey-management-list', label: 'Survey Management Report', category: 'eCME', format: 'xlsx', enumKey: 'survey_management_list' },
  { key: 'poll-management-list', label: 'Poll Management Report', category: 'eCME', format: 'xlsx', enumKey: 'poll_management_list' },

  { key: 'marketing-activity', label: 'Marketing Activity Report', category: 'Marketing', format: 'xlsx', enumKey: 'marketing_activity' },
  { key: 'marketing-activity-library-list', label: 'OMA Activity Library Report', category: 'Marketing', format: 'xlsx', enumKey: 'marketing_activity_library_list' },
  { key: 'activity-tracker-export', label: 'FSO Activity Tracker Report', category: 'Marketing', format: 'xlsx', enumKey: 'activity_tracker_export' },
  { key: 'marketing-activity-analytics-pdf', label: 'Marketing Analytics PDF', category: 'Marketing', format: 'pdf', enumKey: 'marketing_activity_analytics_pdf' },

  { key: 'fb-live-all-video', label: 'Meta Live All Videos Report', category: 'Meta Live', format: 'xlsx', enumKey: 'fb_live_all_video' },
  { key: 'fb-live-division-master', label: 'Meta Live Division Report', category: 'Meta Live', format: 'xlsx', enumKey: 'fb_live_division_master' },
  { key: 'fb-live-support-master', label: 'Meta Live Support Report', category: 'Meta Live', format: 'xlsx', enumKey: 'fb_live_support_master' },
  { key: 'report-closed-video', label: 'Meta Live Closed Video Report', category: 'Meta Live', format: 'xlsx', enumKey: 'report_closed_video' },
  { key: 'rejection-reversal-video', label: 'Rejection Reversal Video Report', category: 'Meta Live', format: 'xlsx', enumKey: 'rejection_reversal_video' },
  { key: 'fb-topics', label: 'FB Live Topics Report', category: 'Meta Live', format: 'xlsx' },
  { key: 'facebook-ads-disabled-logs', label: 'FB Ads Disable Logs Report', category: 'Meta Live', format: 'xlsx' },

  { key: 'manage-doctor-export', label: 'Doctors Master Report', category: 'Doctors & Field', format: 'xlsx', enumKey: 'manage_doctor_export' },
  { key: 'registered-fso', label: 'Registered FSO Report', category: 'Doctors & Field', format: 'xlsx' },
  { key: 'field-users', label: 'Field Users Report', category: 'Doctors & Field', format: 'xlsx' },
  { key: 'doctor-logs', label: 'Doctor Import Logs Report', category: 'Doctors & Field', format: 'xlsx' },

  { key: 'wp-campaigns', label: 'WhatsApp Campaigns Report', category: 'Campaigns', format: 'xlsx' },
  { key: 'clicks-and-replied', label: 'WhatsApp Clicks & Replies', category: 'Campaigns', format: 'xlsx' },
  { key: 'email-campaigns', label: 'Email Campaigns Report', category: 'Campaigns', format: 'xlsx' },

  { key: 'manage-query', label: 'QMS Queries Report', category: 'QMS & Content', format: 'xlsx', enumKey: 'manage_query' },
  { key: 'division-repository', label: 'Content Repository Report', category: 'QMS & Content', format: 'xlsx' },
  { key: 'brands', label: 'Brands Master Report', category: 'Masters & Logs', format: 'xlsx' },
  { key: 'login-logout-logs', label: 'Portal Login / Logout Logs', category: 'Masters & Logs', format: 'xlsx' },
]

function dateRangeWhere(dtFrom?: string | null, dtTo?: string | null) {
  if (!dtFrom && !dtTo) return undefined
  const cond: Record<string, Date> = {}
  if (dtFrom) cond.gte = new Date(`${dtFrom}T00:00:00.000Z`)
  if (dtTo) cond.lte = new Date(`${dtTo}T23:59:59.999Z`)
  return cond
}

function divFilterWhere(divisionIds?: number[], field = 'division_id') {
  const valid = (divisionIds || []).filter((d) => Number(d) > 0)
  return valid.length > 0 ? { [field]: { in: valid } } : {}
}

async function getDivisionNameMap() {
  const divs = await prisma.divisions.findMany({
    where: { deleted_at: null },
    select: { id: true, division_name: true },
  })
  return new Map(divs.map((d) => [d.id, d.division_name]))
}

async function buildRowsForReport(reportType: string, filters: ExportFilter): Promise<{
  sheetName: string
  rows: Record<string, unknown>[]
}> {
  const normalized = reportType.replace(/_/g, '-')
  const createdRange = dateRangeWhere(filters.dtFrom, filters.dtTo)
  const divMap = await getDivisionNameMap()

  switch (normalized) {
    case 'webinars':
    case 'draft-webinars': {
      const where: Record<string, unknown> = {
        deleted_at: null,
        ...divFilterWhere(filters.divisionIds),
        ...(normalized === 'draft-webinars' ? { webinar_step_status: 'Draft' } : {}),
        ...(createdRange ? { created_at: createdRange } : {}),
      }
      const [rows, topics] = await Promise.all([
        prisma.webinar_request.findMany({ where, orderBy: { id: 'desc' }, take: 15000 }),
        prisma.webinar_topic.findMany({ select: { id: true, webinar_topic_name: true } }),
      ])
      const topicMap = new Map(topics.map((t) => [t.id, t.webinar_topic_name]))
      return {
        sheetName: 'Webinars',
        rows: rows.map((w) => ({
          ID: w.id,
          'Webinar Code': w.webinar_id || '',
          Division: divMap.get(w.division_id) || w.division_id,
          Topic: w.topic_id ? topicMap.get(w.topic_id) || '' : '',
          'Webinar Date': w.webinar_date ? new Date(w.webinar_date).toISOString().slice(0, 10) : '',
          Status: w.webinar_step_status || 'Draft',
          'Live Link': w.live_video_link || '',
          'Zoom Link': w.zoom_meet_link || '',
          'Created At': w.created_at ? new Date(w.created_at).toISOString() : '',
        })),
      }
    }

    case 'participants-master':
    case 'attendee-master': {
      const where: Record<string, unknown> = {
        deleted_at: null,
        ...divFilterWhere(filters.divisionIds, 'doctor_division_id'),
        ...(filters.webinarId ? { webinar_id: filters.webinarId } : {}),
        ...(createdRange ? { created_at: createdRange } : {}),
      }
      const rows = await prisma.webinar_request_attendees.findMany({
        where,
        orderBy: { id: 'desc' },
        take: 25000,
      })
      const finalRows =
        normalized === 'attendee-master'
          ? Array.from(new Map(rows.map((r) => [`${r.email}|${r.mobile_no}`, r])).values())
          : rows

      return {
        sheetName: normalized === 'attendee-master' ? 'Unique Attendees' : 'Participants',
        rows: finalRows.map((a) => ({
          ID: a.id,
          'Webinar ID': a.webinar_id,
          Name: a.attendee_name,
          Email: a.email,
          Mobile: a.mobile_no,
          Division: a.doctor_division_id ? divMap.get(a.doctor_division_id) || a.doctor_division_id : '',
          'SBU Code': a.sbu_code || '',
          Attended: a.is_attendee === 1 ? 'Yes' : 'No',
          Verified: a.is_verified === 1 ? 'Yes' : 'No',
          'MCI Name': a.mci_name || '',
          'MCI Reg No': a.mci_registration_number || '',
          'Created At': a.created_at ? new Date(a.created_at).toISOString() : '',
        })),
      }
    }

    case 'webinar-speakers': {
      const rows = await prisma.webinar_request_speaker.findMany({
        where: {
          deleted_at: null,
          ...(filters.webinarId ? { webinar_id: filters.webinarId } : {}),
          ...(createdRange ? { created_at: createdRange } : {}),
        },
        orderBy: { id: 'desc' },
        take: 15000,
      })
      return {
        sheetName: 'Speakers',
        rows: rows.map((s) => {
          const sd = (s.speaker_data || {}) as Record<string, unknown>
          return {
            ID: s.id,
            'Webinar ID': s.webinar_id,
            'Doctor ID': s.doctor_id ?? '',
            Name: sd.name || sd.doctor_name || '',
            Email: sd.email || '',
            Mobile: sd.mobile_no || sd.mobile || '',
            'Consent Status': s.concent_status === 1 ? 'Approved' : 'Pending',
            'Mail Sent': s.consent_mail_send_status === 1 ? 'Yes' : 'No',
            'WhatsApp Sent': s.consent_whatsapp_send_status === 1 ? 'Yes' : 'No',
            'Created At': s.created_at ? new Date(s.created_at).toISOString() : '',
          }
        }),
      }
    }

    case 'webinar-ratings': {
      const rows = await prisma.webinar_ratings.findMany({
        where: {
          deleted_at: null,
          ...(filters.webinarId ? { webinar_id: filters.webinarId } : {}),
          ...(createdRange ? { created_at: createdRange } : {}),
        },
        orderBy: { id: 'desc' },
        take: 15000,
      })
      return { sheetName: 'Ratings', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'webinar-qna': {
      const rows = await prisma.webinar_request_queries.findMany({
        where: {
          ...(filters.webinarId ? { webinar_id: filters.webinarId } : {}),
          ...(createdRange ? { created_at: createdRange } : {}),
        },
        orderBy: { id: 'desc' },
        take: 15000,
      })
      return { sheetName: 'Webinar Q&A', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'survey-management-list': {
      const rows = await prisma.webinar_request_survey.findMany({
        where: {
          deleted_at: null,
          ...divFilterWhere(filters.divisionIds),
          ...(createdRange ? { created_at: createdRange } : {}),
        },
        orderBy: { id: 'desc' },
        take: 10000,
      })
      return { sheetName: 'Surveys', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'poll-management-list': {
      const rows = await prisma.webinar_request_poll.findMany({
        where: {
          deleted_at: null,
          ...(filters.webinarId ? { webinar_id: filters.webinarId } : {}),
          ...(createdRange ? { created_at: createdRange } : {}),
        },
        orderBy: { id: 'desc' },
        take: 10000,
      })
      return { sheetName: 'Polls', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'marketing':
    case 'marketing-activity':
    case 'activity-tracker-export': {
      const where: Record<string, unknown> = {
        deleted_at: null,
        ...divFilterWhere(filters.divisionIds),
        ...(filters.status && filters.status !== 'all' ? { activity_status: filters.status } : {}),
        ...(createdRange ? { created_at: createdRange } : {}),
      }
      const [rows, setups] = await Promise.all([
        prisma.marketing_activity_assign.findMany({ where, orderBy: { id: 'desc' }, take: 20000 }),
        prisma.marketing_activity_setup.findMany({
          where: { deleted_at: null },
          select: { id: true, activity_name: true, target_budget: true },
        }),
      ])
      const setupMap = new Map(setups.map((s) => [s.id, s]))
      return {
        sheetName: 'Marketing Activities',
        rows: rows.map((r) => ({
          ID: r.id,
          'Unique ID': r.activity_unique_id,
          Activity: setupMap.get(r.activity_setup_id)?.activity_name || '',
          Division: divMap.get(r.division_id) || r.division_id,
          'Target Budget': setupMap.get(r.activity_setup_id)?.target_budget || 0,
          'Activity Date': r.activity_date ? new Date(r.activity_date).toISOString().slice(0, 10) : '',
          'Execution Date': r.activity_execution_date
            ? new Date(r.activity_execution_date).toISOString().slice(0, 10)
            : '',
          Status: r.activity_status || '',
          'Initiated By': r.user_type || '',
          'Position Code': r.created_by_position_code || '',
          Remarks: r.activity_remarks || '',
          'Created At': r.created_at ? new Date(r.created_at).toISOString() : '',
        })),
      }
    }

    case 'marketing-activity-library-list': {
      const rows = await prisma.marketing_activity_setup.findMany({
        where: { deleted_at: null, ...divFilterWhere(filters.divisionIds) },
        orderBy: { id: 'desc' },
        take: 10000,
      })
      return { sheetName: 'Activity Library', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'fb-live':
    case 'fb-live-all-video':
    case 'fb-live-division-master':
    case 'fb-live-support-master':
    case 'report-closed-video':
    case 'rejection-reversal-video': {
      const where: Record<string, unknown> = {
        deleted_at: null,
        ...divFilterWhere(filters.divisionIds),
        ...(createdRange ? { created_at: createdRange } : {}),
      }
      if (normalized === 'report-closed-video') where.current_status = 'Completed'
      if (normalized === 'rejection-reversal-video') {
        where.current_status = { in: ['HORequestRejected', 'RequestSHRejected', 'RequestSupportRejected'] }
      }
      if (filters.brandId) where.brand_id = filters.brandId

      const [rows, topics, brands] = await Promise.all([
        prisma.fb_video_requests.findMany({ where, orderBy: { id: 'desc' }, take: 20000 }),
        prisma.fb_topics.findMany({ select: { id: true, topic_name: true } }),
        prisma.brand_master.findMany({ select: { id: true, brand_name: true } }),
      ])
      const topicMap = new Map(topics.map((t) => [t.id, t.topic_name]))
      const brandMap = new Map(brands.map((b) => [b.id, b.brand_name]))
      return {
        sheetName: 'Meta Live Videos',
        rows: rows.map((v) => ({
          ID: v.id,
          'Request ID': v.fb_request_id || '',
          Division: divMap.get(v.division_id) || v.division_id,
          Topic: v.topic_id ? topicMap.get(v.topic_id) || '' : '',
          Brand: v.brand_id ? brandMap.get(v.brand_id) || '' : '',
          Status: v.current_status || '',
          'FB Link': v.fb_link || '',
          'IG Link': v.instagram_link || '',
          'FB Views': v.video_views ?? 0,
          'IG Views': v.ig_video_views ?? 0,
          'Doctor Consent': v.doctor_concent_status ?? '',
          'Team Tag': v.team_tag || '',
          'Created At': v.created_at ? new Date(v.created_at).toISOString() : '',
        })),
      }
    }

    case 'fb-topics': {
      const rows = await prisma.fb_topics.findMany({
        where: { deleted_at: null, ...divFilterWhere(filters.divisionIds) },
        orderBy: { id: 'desc' },
      })
      return { sheetName: 'FB Topics', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'facebook-ads-disabled-logs': {
      const rows = await prisma.facebook_ads_disable_log.findMany({
        orderBy: { id: 'desc' },
        take: 15000,
      })
      return { sheetName: 'FB Ads Disable Logs', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'doctors':
    case 'manage-doctor-export': {
      const where: Record<string, unknown> = {
        deleted_at: null,
        ...divFilterWhere(filters.divisionIds),
      }
      if (filters.search) {
        where.OR = [
          { doctor_name: { contains: filters.search } },
          { uid: { contains: filters.search } },
          { speciality: { contains: filters.search } },
        ]
      }
      const rows = await prisma.doctors.findMany({ where, orderBy: { id: 'desc' }, take: 25000 })
      return {
        sheetName: 'Doctors',
        rows: rows.map((d) => ({
          ID: d.id,
          UID: d.uid,
          'Doctor Name': d.doctor_name,
          'SBU Code': d.sbu_code,
          Division: divMap.get(d.division_id) || d.division_id,
          Speciality: d.speciality || '',
          Qualification: d.qualification || '',
          City: d.city || '',
          State: d.state || '',
          Email: d.email || '',
          Mobile: d.mobile_no || '',
          'Position Code': d.position_code || '',
          Status: d.status === 1 ? 'Active' : 'Inactive',
        })),
      }
    }

    case 'registered-fso':
    case 'field-users': {
      const rows = await prisma.users.findMany({
        where: { deleted_at: null, role: 'Field', ...divFilterWhere(filters.divisionIds) },
        orderBy: { id: 'desc' },
        take: 25000,
        select: {
          id: true,
          division_id: true,
          emp_name: true,
          emp_code: true,
          user_name: true,
          position_code: true,
          short_designation: true,
          email: true,
          mobile_no: true,
          state: true,
          zone: true,
          headquarter: true,
          status: true,
          created_at: true,
        },
      })
      return { sheetName: 'Field Users', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'doctor-logs': {
      const rows = await prisma.import_doctor_logs.findMany({ orderBy: { id: 'desc' }, take: 15000 })
      return { sheetName: 'Doctor Import Logs', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'wp-campaigns': {
      const rows = await prisma.wp_campaigns.findMany({
        where: { deleted_at: null, ...divFilterWhere(filters.divisionIds) },
        orderBy: { id: 'desc' },
        take: 15000,
      })
      return { sheetName: 'WhatsApp Campaigns', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'clicks-and-replied': {
      const rows = await prisma.campaign_audiences_wp_data.findMany({
        where: filters.campaignId ? { wp_campaign_id: filters.campaignId } : undefined,
        orderBy: { id: 'desc' },
        take: 25000,
      })
      return { sheetName: 'Clicks & Replies', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'email-campaigns': {
      const rows = await prisma.email_campaigns.findMany({
        where: { deleted_at: null, ...divFilterWhere(filters.divisionIds) },
        orderBy: { id: 'desc' },
        take: 15000,
      })
      return { sheetName: 'Email Campaigns', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'manage-query': {
      const rows = await prisma.qms_other_query_request.findMany({
        where: { deleted_at: null, ...divFilterWhere(filters.divisionIds) },
        orderBy: { id: 'desc' },
        take: 15000,
      })
      return { sheetName: 'QMS Queries', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'division-repository': {
      const rows = await prisma.content_request.findMany({
        where: { deleted_at: null, ...divFilterWhere(filters.divisionIds) },
        orderBy: { id: 'desc' },
        take: 15000,
      })
      return { sheetName: 'Content Repository', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'brands': {
      const rows = await prisma.brand_master.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } })
      return { sheetName: 'Brands', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    case 'login-logout-logs': {
      const rows = await prisma.portal_login_logs.findMany({ orderBy: { id: 'desc' }, take: 15000 })
      return { sheetName: 'Login Logs', rows: serializeData(rows) as unknown as Record<string, unknown>[] }
    }

    default: {
      // Fallback for any other support/fb-live variants
      if (normalized.includes('fb-live') || normalized.includes('video')) {
        return buildRowsForReport('fb-live-all-video', filters)
      }
      if (normalized.includes('query')) {
        return buildRowsForReport('manage-query', filters)
      }
      throw new Error(`Unsupported report type: ${reportType}`)
    }
  }
}

export async function generateMarketingAnalyticsPdfBuffer(filters: ExportFilter): Promise<Buffer> {
  const divWhere = divFilterWhere(filters.divisionIds)
  const [byStatus, expenseAgg, totalActivities] = await Promise.all([
    prisma.marketing_activity_assign.groupBy({
      by: ['activity_status'],
      where: { deleted_at: null, ...divWhere },
      _count: { _all: true },
    }),
    prisma.marketing_activity_assign_expenses.aggregate({
      _count: { _all: true },
      _sum: { expense_amount: true },
    }),
    prisma.marketing_activity_assign.count({ where: { deleted_at: null, ...divWhere } }),
  ])

  return new Promise<Buffer>((resolve, reject) => {
    const doc = new PDFDocument({ margin: 40, size: 'A4' })
    const chunks: Buffer[] = []
    doc.on('data', (c: Buffer) => chunks.push(c))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    doc.rect(0, 0, doc.page.width, 65).fill('#ed1c24')
    doc.fillColor('#ffffff').fontSize(18).text('Glenmark Live — Marketing Activity Analytics', 40, 22)

    doc.moveDown(2)
    doc.fillColor('#2a3547').fontSize(11).text(`Generated: ${new Date().toISOString()}`, 40, 85)
    doc.text(`Total Assigned Activities: ${totalActivities}`, 40, 105)
    doc.text(`Total Expense Entries: ${expenseAgg._count._all}`, 40, 122)
    doc.text(
      `Total Expense Amount: INR ${Number(expenseAgg._sum.expense_amount || 0).toLocaleString()}`,
      40,
      139
    )

    doc.moveDown(1.5)
    doc.fontSize(13).fillColor('#ed1c24').text('Breakdown by Activity Status', 40, 175)
    let y = 200
    for (const row of byStatus) {
      doc.fontSize(11).fillColor('#333333').text(`${row.activity_status || 'Unspecified'}: ${row._count._all}`, 50, y)
      y += 20
      if (y > 760) {
        doc.addPage()
        y = 50
      }
    }

    doc.end()
  })
}

export async function generateReportBuffer(
  reportType: string,
  filters: ExportFilter = {}
): Promise<{ buffer: Buffer; contentType: string; extension: 'xlsx' | 'pdf'; fileName: string }> {
  const normalized = reportType.replace(/_/g, '-')
  if (normalized === 'marketing-activity-analytics-pdf') {
    const buffer = await generateMarketingAnalyticsPdfBuffer(filters)
    return {
      buffer,
      contentType: 'application/pdf',
      extension: 'pdf',
      fileName: `OMA_Analytics_Report_${Date.now()}.pdf`,
    }
  }

  const { sheetName, rows } = await buildRowsForReport(normalized, filters)
  const ws = XLSX.utils.json_to_sheet(rows.length > 0 ? rows : [{ Info: 'No matching records found' }])
  const wb = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(wb, ws, sheetName.slice(0, 31))
  const buffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' }) as Buffer

  return {
    buffer,
    contentType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    extension: 'xlsx',
    fileName: `glenmark-${normalized}-${Date.now()}.xlsx`,
  }
}

export async function processPendingReportExportsJob(limit = Number(process.env.EXPORT_REPORT_LIMIT || 3)) {
  const pending = await prisma.export_data.findMany({
    where: { download_status: 'pending', deleted_at: null },
    orderBy: { id: 'asc' },
    take: limit,
  })

  const processed: Array<{ id: number; status: string; fileName?: string; error?: string }> = []

  for (const exp of pending) {
    const locked = await prisma.export_data.updateMany({
      where: { id: exp.id, download_status: 'pending' },
      data: { download_status: 'in_queue', updated_at: new Date() },
    })
    if (locked.count === 0) continue

    await prisma.export_data.update({
      where: { id: exp.id },
      data: { download_status: 'in_process', updated_at: new Date() },
    })

    try {
      const reportType = (exp.report_type || 'webinars').replace(/_/g, '-')
      const rawFilters = (exp.filters_json || {}) as Record<string, unknown>
      const rawDivs = Array.isArray(exp.division_id)
        ? exp.division_id.map((d) => Number(d)).filter((n) => !Number.isNaN(n))
        : []

      const { buffer, contentType, extension } = await generateReportBuffer(reportType, {
        divisionIds: rawDivs,
        dtFrom: (rawFilters.dt_from as string) || null,
        dtTo: (rawFilters.dt_to as string) || null,
        status: (rawFilters.status as string) || null,
        search: (rawFilters.search as string) || null,
        brandId: rawFilters.brand_id ? Number(rawFilters.brand_id) : null,
      })

      const fileName = exp.file_name || `${reportType.replace(/-/g, '_')}_${exp.report_id}.${extension}`
      await uploadStorageFile(`download_report/${fileName}`, buffer, contentType)

      const expiry = new Date()
      expiry.setMonth(expiry.getMonth() + 3)

      await prisma.export_data.update({
        where: { id: exp.id },
        data: {
          file_name: fileName,
          download_status: 'completed',
          expiry_date: expiry,
          updated_at: new Date(),
        },
      })
      processed.push({ id: exp.id, status: 'completed', fileName })
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Export failed'
      await prisma.export_data.update({
        where: { id: exp.id },
        data: { download_status: 'failed', updated_at: new Date() },
      })
      processed.push({ id: exp.id, status: 'failed', error: msg })
    }
  }

  return { picked: pending.length, processed }
}
