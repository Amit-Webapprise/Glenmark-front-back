import { NextRequest } from 'next/server'
import { fb_video_requests_current_status } from '@prisma/client'
import prisma from '@/models/prisma'
import { requireApiAuth } from '@/http/middleware/authMiddleware'
import { jsonOk, jsonErr, parseQuery } from '@/config/api-utils'

function currentMonthBounds() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const lastDay = String(new Date(y, now.getMonth() + 1, 0).getDate()).padStart(2, '0')
  return {
    from: `${y}-${m}-01`,
    to: `${y}-${m}-${lastDay}`,
  }
}

export async function getDashboardData(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  try {
    const { divisionIds } = parseQuery(req, session)
    const { searchParams } = new URL(req.url)
    const dtFrom = searchParams.get('dtFrom')
    const dtTo = searchParams.get('dtTo')
    const brandIdsParam = searchParams.get('brandIds') || searchParams.get('brandId') || ''
    const brandIds = brandIdsParam
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0)
    const assignToParam = searchParams.get('assignTo') || ''
    const assignToIds = assignToParam
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0)

    const defaults = currentMonthBounds()
    const fromDateStr = dtFrom || defaults.from
    const toDateStr = dtTo || defaults.to
    const startDt = new Date(`${fromDateStr}T00:00:00`)
    const endDt = new Date(`${toDateStr}T23:59:59`)
    const tab = searchParams.get('tab') || 'all'

    // Active division scope
    let activeDivIds: number[] = []
    if (divisionIds.length > 0) {
      activeDivIds = divisionIds
    } else {
      const allDivs = await prisma.divisions.findMany({
        where: { deleted_at: null },
        select: { id: true },
      })
      activeDivIds = allDivs.map((d) => d.id)
    }
    const divSqlList = activeDivIds.length > 0 ? activeDivIds.join(',') : '0'
    const brandSqlList = brandIds.length > 0 ? brandIds.join(',') : ''

    const dateRangeCreated = { created_at: { gte: startDt, lte: endDt } }
    const divWhere = activeDivIds.length > 0 ? { division_id: { in: activeDivIds } } : {}
    const brandWhere = brandIds.length > 0 ? { brand_id: { in: brandIds } } : {}

    const liveStatuses: fb_video_requests_current_status[] = [
      'FBPostSHApprovalPending',
      'Completed',
      'FBBoostPending',
      'FBBoostSHApprovalPending',
      'ReportPending',
    ]
    const rejectedStatuses: fb_video_requests_current_status[] = [
      'HORequestRejected',
      'RequestSHRejected',
    ]

    // 1. Admin dashboard 4-card metrics (all-time active/inactive)
    let adminCounts = null
    if (session.role === 'Admin') {
      const [
        totalDivision,
        activeDivision,
        inactiveDivision,
        totalUsers,
        activeUsers,
        inactiveUsers,
        totalDoctors,
        activeDoctors,
        inactiveDoctors,
        totalUsersFields,
        activeUsersFields,
        inactiveUsersFields,
      ] = await Promise.all([
        prisma.divisions.count(),
        prisma.divisions.count({ where: { status: 1 } }),
        prisma.divisions.count({ where: { status: 0 } }),
        prisma.users.count({ where: { role: { not: 'Admin' } } }),
        prisma.users.count({ where: { role: { not: 'Admin' }, status: 1 } }),
        prisma.users.count({ where: { role: { not: 'Admin' }, status: 0 } }),
        prisma.doctors.count(),
        prisma.doctors.count({ where: { status: 1 } }),
        prisma.doctors.count({ where: { status: 0 } }),
        prisma.users.count({ where: { role: 'Field' } }),
        prisma.users.count({ where: { role: 'Field', status: 1 } }),
        prisma.users.count({ where: { role: 'Field', status: 0 } }),
      ])
      adminCounts = {
        totalDivision,
        activeDivision,
        inactiveDivision,
        totalUsers,
        activeUsers,
        inactiveUsers,
        totalDoctors,
        activeDoctors,
        inactiveDoctors,
        totalUsersFields,
        activeUsersFields,
        inactiveUsersFields,
      }
    }

    // 2. Support dashboard counts & work report tables
    let supportData = null
    if (session.role === 'Support') {
      const me = await prisma.users.findUnique({
        where: { id: session.userId },
        select: { id: true, emp_name: true, team_tag: true },
      })
      const teamTag = me?.team_tag || 'Webapprise'
      const teamCond = teamTag !== 'Both' ? { team_tag: teamTag } : {}

      const [
        totalSupportFbUploadedVideo,
        totalWebinarSupport,
        totalRejectedByHO,
        supportUsersList,
        pendingGrouped,
        completedGrouped,
      ] = await Promise.all([
        prisma.fb_video_requests.count({
          where: { ...teamCond, ...dateRangeCreated },
        }),
        prisma.webinar_request.count({
          where: {
            webinar_step_status: { notIn: ['Draft', 'Rejected'] },
            webinar_date: { gte: startDt, lte: endDt },
          },
        }),
        prisma.fb_video_requests.count({
          where: { ...teamCond, current_status: 'HORequestRejected', ...dateRangeCreated },
        }),
        prisma.users.findMany({
          where: {
            role: 'Support',
            status: 1,
            ...(teamTag !== 'Both'
              ? { OR: [{ team_tag: teamTag }, { team_tag: 'Both' }] }
              : {}),
          },
          select: { id: true, emp_name: true },
          orderBy: { emp_name: 'asc' },
        }),
        prisma.$queryRawUnsafe<
          Array<{ current_assign_id: number | null; current_status: string; cnt: bigint | number }>
        >(
          `SELECT current_assign_id, CAST(current_status AS CHAR) AS current_status, COUNT(*) AS cnt
           FROM fb_video_requests
           WHERE ${teamTag !== 'Both' ? `team_tag = '${teamTag}' AND` : ''}
             (current_status != 'EditorPending' OR (current_status = 'EditorPending' AND (document_status IS NULL OR document_status != 'rejected')))
           GROUP BY current_assign_id, current_status`
        ),
        prisma.$queryRawUnsafe<
          Array<{ user_id: number | null; cnt_video: bigint | number; cnt_post: bigint | number; cnt_boost: bigint | number; cnt_report: bigint | number }>
        >(
          `SELECT current_assign_id AS user_id,
             SUM(CASE WHEN current_status IN ('FBPostPending','FBPostSHApprovalPending','Completed','FBBoostPending','FBBoostSHApprovalPending','ReportPending') THEN 1 ELSE 0 END) AS cnt_video,
             SUM(CASE WHEN current_status IN ('Completed','FBBoostPending','FBBoostSHApprovalPending','ReportPending') THEN 1 ELSE 0 END) AS cnt_post,
             SUM(CASE WHEN current_status IN ('Completed','ReportPending') THEN 1 ELSE 0 END) AS cnt_boost,
             SUM(CASE WHEN current_status = 'Completed' THEN 1 ELSE 0 END) AS cnt_report
           FROM fb_video_requests
           WHERE created_at BETWEEN ? AND ?
             ${teamTag !== 'Both' ? `AND team_tag = '${teamTag}'` : ''}
           GROUP BY current_assign_id`,
          startDt,
          endDt
        ),
      ])

      const filteredUsers =
        assignToIds.length > 0
          ? supportUsersList.filter((u) => assignToIds.includes(u.id))
          : supportUsersList

      const rowMap = new Map<
        number,
        { userId: number; name: string; Video: number; Post: number; Boost: number; ReportPending: number; total: number }
      >()
      for (const u of filteredUsers) {
        rowMap.set(u.id, {
          userId: u.id,
          name: u.emp_name || 'Unknown',
          Video: 0,
          Post: 0,
          Boost: 0,
          ReportPending: 0,
          total: 0,
        })
      }

      const statusMap: Record<string, 'Video' | 'Post' | 'Boost' | 'ReportPending'> = {
        EditorPending: 'Video',
        FBPostPending: 'Post',
        FBBoostPending: 'Boost',
        ReportPending: 'ReportPending',
      }
      for (const g of pendingGrouped) {
        const uid = Number(g.current_assign_id || 0)
        const key = statusMap[g.current_status]
        const target = rowMap.get(uid)
        if (target && key) {
          target[key] += Number(g.cnt)
        }
      }
      const supportTable = Array.from(rowMap.values()).map((r) => ({
        ...r,
        total: r.Video + r.Post + r.Boost + r.ReportPending,
      }))

      const completedMap = new Map(completedGrouped.map((c) => [Number(c.user_id || 0), c]))
      const workAnalyticsTable = filteredUsers.map((u) => {
        const c = completedMap.get(u.id)
        const Video = Number(c?.cnt_video || 0)
        const Post = Number(c?.cnt_post || 0)
        const Boost = Number(c?.cnt_boost || 0)
        const ReportPending = Number(c?.cnt_report || 0)
        return {
          user_id: u.id,
          name: u.emp_name || 'Unknown',
          Video,
          Post,
          Boost,
          ReportPending,
          Total: Video + Post + Boost + ReportPending,
        }
      })

      supportData = {
        teamTag,
        totalSupportFbUploadedVideo,
        totalWebinarSupport,
        totalRejectedByHO,
        supportUsers: supportUsersList.map((u) => ({ id: u.id, name: u.emp_name || '' })),
        supportTable,
        workAnalyticsTable,
      }
    }

    // 3. Brands filter dropdown
    const allBrands = await prisma.brand_master.findMany({
      where: { deleted_at: null, status: 1 },
      select: { id: true, brand_name: true, division_id: true },
      orderBy: { brand_name: 'asc' },
    })
    const brands = allBrands
      .filter((b) => {
        if (activeDivIds.length === 0) return true
        if (Array.isArray(b.division_id)) {
          return b.division_id.some((d) => activeDivIds.includes(Number(d)))
        }
        if (typeof b.division_id === 'string') {
          try {
            const parsed = JSON.parse(b.division_id)
            if (Array.isArray(parsed)) return parsed.some((d) => activeDivIds.includes(Number(d)))
          } catch {
            // fallback
          }
        }
        return activeDivIds.includes(Number(b.division_id))
      })
      .map((b) => ({ id: b.id, brand_name: b.brand_name }))

    // 4. Overview & Marketing Activity metrics
    const brandFbClause = brandSqlList ? `AND brand_id IN (${brandSqlList})` : ''
    const brandWebinarJoin = brandSqlList
      ? `INNER JOIN webinar_brand_tag wbt ON wbt.webinar_id = wr.id AND wbt.brand_id IN (${brandSqlList})`
      : ''
    const brandMarketingClause = brandSqlList
      ? `AND (mas.target_brand_1 IN (${brandSqlList}) OR mas.target_brand_2 IN (${brandSqlList}))`
      : ''

    const [
      totalFbVideo,
      fbLiveCount,
      fbInProcessCount,
      webinarTotalRow,
      webinarCancelledRow,
      webinarScheduledRow,
      webinarCompletedRow,
      totalAttendeeRow,
      totalActivityRow,
      activityMediaBreakdown,
      whatsappEngagedRow,
      emailEngagedRow,
      wpStatusCounts,
      mailStatusCounts,
      marketingStatsRow,
      uniqueDoctorsEngagedRow,
      uniqueCoverageRow,
    ] = await Promise.all([
      prisma.fb_video_requests.count({
        where: {
          ...divWhere,
          ...brandWhere,
          current_status: { notIn: rejectedStatuses },
          ...dateRangeCreated,
        },
      }),
      prisma.fb_video_requests.count({
        where: {
          ...divWhere,
          ...brandWhere,
          current_status: { in: liveStatuses },
          ...dateRangeCreated,
        },
      }),
      prisma.fb_video_requests.count({
        where: {
          ...divWhere,
          ...brandWhere,
          current_status: { notIn: [...liveStatuses, ...rejectedStatuses] },
          ...dateRangeCreated,
        },
      }),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(DISTINCT wr.id) AS cnt
         FROM webinar_request wr
         ${brandWebinarJoin}
         WHERE (wr.webinar_step_status = 'Completed' OR wr.webinar_comment = 'Report Pending')
           AND wr.meeting_type_id != 4
           AND wr.division_id IN (${divSqlList})
           AND wr.webinar_date BETWEEN ? AND ?`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(DISTINCT wr.id) AS cnt
         FROM webinar_request wr
         ${brandWebinarJoin}
         WHERE wr.webinar_step_status = 'Cancelled'
           AND wr.meeting_type_id != 4
           AND wr.division_id IN (${divSqlList})
           AND wr.webinar_date BETWEEN ? AND ?`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(DISTINCT wr.id) AS cnt
         FROM webinar_request wr
         ${brandWebinarJoin}
         WHERE wr.webinar_step_status = 'Scheduled'
           AND wr.meeting_type_id != 4
           AND wr.division_id IN (${divSqlList})
           AND wr.webinar_date BETWEEN ? AND ?`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(DISTINCT wr.id) AS cnt
         FROM webinar_request wr
         ${brandWebinarJoin}
         WHERE wr.webinar_step_status = 'Completed'
           AND wr.meeting_type_id != 4
           AND wr.division_id IN (${divSqlList})
           AND wr.webinar_date BETWEEN ? AND ?`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(*) AS cnt
         FROM webinar_request_attendees wra
         INNER JOIN webinar_request wr ON wra.webinar_id = wr.id
         ${brandWebinarJoin}
         WHERE wra.is_attendee = 1
           AND wr.meeting_type_id != 4
           AND wr.division_id IN (${divSqlList})
           AND wr.webinar_date BETWEEN ? AND ?`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(*) AS cnt
         FROM activity_analytics aa
         INNER JOIN activity_media_fields amf ON aa.activity_media_field_id = amf.id
         INNER JOIN activity_media am ON amf.activity_media_id = am.id
         INNER JOIN activities a ON am.activity_id = a.id
         WHERE a.division_id IN (${divSqlList})
           AND aa.created_at BETWEEN ? AND ?`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ total_images: bigint | number | null; total_videos: bigint | number | null }>>(
        `SELECT
           SUM(CASE WHEN LOWER(mtm.media_type_name) = 'image' THEN 1 ELSE 0 END) AS total_images,
           SUM(CASE WHEN LOWER(mtm.media_type_name) = 'video' THEN 1 ELSE 0 END) AS total_videos
         FROM activity_analytics aa
         INNER JOIN activity_media_fields amf ON aa.activity_media_field_id = amf.id
         INNER JOIN activity_media am ON amf.activity_media_id = am.id
         INNER JOIN activities a ON am.activity_id = a.id
         INNER JOIN media_type_master mtm ON am.media_type = mtm.id
         WHERE a.division_id IN (${divSqlList})
           AND aa.created_at BETWEEN ? AND ?
           AND aa.media_file IS NOT NULL AND aa.media_file != ''`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(*) AS cnt
         FROM campaign_audiences_wp_data cad
         INNER JOIN wp_campaigns wc ON cad.wp_campaign_id = wc.id
         WHERE cad.response_status IN (5, 6)
           AND wc.division_id IN (${divSqlList})
           ${brandSqlList ? `AND wc.brand_id IN (${brandSqlList})` : ''}
           AND wc.created_at BETWEEN ? AND ?`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(*) AS cnt
         FROM campaign_audiences_email_data ced
         INNER JOIN email_campaigns ec ON ced.campaign_id = ec.id
         WHERE ec.division_id IN (${divSqlList})
           AND ec.created_at BETWEEN ? AND ?`,
        startDt,
        endDt
      ),
      prisma.wp_campaigns.groupBy({
        by: ['status'],
        where: { ...divWhere, ...brandWhere, ...dateRangeCreated },
        _count: true,
      }),
      prisma.email_campaigns.groupBy({
        by: ['status'],
        where: { ...divWhere, ...dateRangeCreated },
        _count: true,
      }),
      prisma.$queryRawUnsafe<Array<{ total_planned: bigint | number | null; total_executed: bigint | number | null }>>(
        `SELECT
           SUM(CASE WHEN maa.activity_status NOT IN ('Draft', 'Deleted') THEN 1 ELSE 0 END) AS total_planned,
           SUM(CASE WHEN maa.activity_status = 'Completed' THEN 1 ELSE 0 END) AS total_executed
         FROM marketing_activity_assign maa
         INNER JOIN marketing_activity_setup mas ON mas.id = maa.activity_setup_id
         WHERE maa.division_id IN (${divSqlList})
           AND maa.activity_date BETWEEN ? AND ?
           ${brandMarketingClause}`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(DISTINCT d.sbu_code) AS cnt
         FROM marketing_activity_assign maa
         INNER JOIN marketing_activity_setup mas ON mas.id = maa.activity_setup_id
         INNER JOIN marketing_activity_assign_allocation maaa ON maaa.activity_assign_id = maa.id
         INNER JOIN marketing_activity_assign_doctors maad ON maad.activity_assign_allocation_id = maaa.id
         INNER JOIN doctors d ON d.id = maad.doctor_id
         WHERE maa.division_id IN (${divSqlList})
           AND maa.activity_status = 'Completed'
           AND maaa.deleted_at IS NULL
           AND maad.deleted_at IS NULL
           AND COALESCE(maa.activity_execution_date, maa.activity_date) BETWEEN ? AND ?
           ${brandMarketingClause}`,
        startDt,
        endDt
      ),
      prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
        `SELECT COUNT(DISTINCT sbu) AS cnt FROM (
           SELECT d.sbu_code AS sbu FROM fb_video_requests fvr
             INNER JOIN doctors d ON d.id = fvr.doctor_id
             WHERE fvr.division_id IN (${divSqlList}) ${brandFbClause ? `AND fvr.brand_id IN (${brandSqlList})` : ''} AND fvr.created_at BETWEEN ? AND ?
           UNION
           SELECT d.sbu_code AS sbu FROM webinar_request wr
             INNER JOIN webinar_request_attendees wra ON wra.webinar_id = wr.id
             INNER JOIN doctors d ON d.id = wra.doctor_reference_id
             ${brandWebinarJoin}
             WHERE wr.meeting_type_id != 4 AND wra.is_attendee = 1 AND wr.division_id IN (${divSqlList}) AND wr.webinar_date BETWEEN ? AND ?
           UNION
           SELECT d.sbu_code AS sbu FROM activity_analytics aa
             INNER JOIN doctors d ON d.id = aa.doctor_id
             WHERE d.division_id IN (${divSqlList}) AND aa.created_at BETWEEN ? AND ?
           UNION
           SELECT d.sbu_code AS sbu FROM campaign_audiences_wp_data cad
             INNER JOIN doctors d ON d.id = cad.doctor_id
             INNER JOIN wp_campaigns wc ON cad.wp_campaign_id = wc.id
             WHERE d.division_id IN (${divSqlList}) AND cad.response_status = 6 ${brandSqlList ? `AND wc.brand_id IN (${brandSqlList})` : ''} AND cad.created_at BETWEEN ? AND ?
           UNION
           SELECT d.sbu_code AS sbu FROM campaign_audiences_email_data ced
             INNER JOIN doctors d ON d.id = ced.doctor_id
             WHERE d.division_id IN (${divSqlList}) AND ced.created_at BETWEEN ? AND ?
         ) AS merged`,
        startDt, endDt,
        startDt, endDt,
        startDt, endDt,
        startDt, endDt,
        startDt, endDt
      ),
    ])

    const totalWebinar = Number(webinarTotalRow[0]?.cnt || 0)
    const cancelledCount = Number(webinarCancelledRow[0]?.cnt || 0)
    const scheduledCount = Number(webinarScheduledRow[0]?.cnt || 0)
    const completedCount = Number(webinarCompletedRow[0]?.cnt || 0)
    const totalAteendee = Number(totalAttendeeRow[0]?.cnt || 0)
    const totalActivity = Number(totalActivityRow[0]?.cnt || 0)
    const totalImages = Number(activityMediaBreakdown[0]?.total_images || 0)
    const totalVideos = Number(activityMediaBreakdown[0]?.total_videos || 0)
    const WhatsappEngagedAudience = Number(whatsappEngagedRow[0]?.cnt || 0)
    const EmailEngagedAudience = Number(emailEngagedRow[0]?.cnt || 0)
    const totalDigitalCoverage = totalFbVideo + totalAteendee + WhatsappEngagedAudience + EmailEngagedAudience
    const uniqueDigitalCoverage = Number(uniqueCoverageRow[0]?.cnt || 0)

    const wpMap: Record<string, number> = {}
    for (const g of wpStatusCounts) wpMap[String(g.status || '')] = g._count
    const mailMap: Record<string, number> = {}
    for (const g of mailStatusCounts) mailMap[String(g.status || '')] = g._count

    const totalActivitiesPlanned = Number(marketingStatsRow[0]?.total_planned || 0)
    const totalExecuted = Number(marketingStatsRow[0]?.total_executed || 0)
    const executionPercentage =
      totalActivitiesPlanned > 0 ? Number(((totalExecuted / totalActivitiesPlanned) * 100).toFixed(2)) : 0
    const uniqueDoctorsEngaged = Number(uniqueDoctorsEngagedRow[0]?.cnt || 0)

    // 5. Tab-specific data (loaded lazily when requested or on tab=all)
    let metaLiveTab = null
    if (tab === 'all' || tab === 'meta') {
      const [rejectedVideos, monthlyFbRaw, clusterDivRows, stateFbRows] = await Promise.all([
        prisma.fb_video_requests.count({
          where: { ...divWhere, ...brandWhere, current_status: { in: rejectedStatuses }, ...dateRangeCreated },
        }),
        prisma.$queryRawUnsafe<Array<{ month: number; submitted: bigint | number; live: bigint | number; rejected: bigint | number }>>(
          `SELECT MONTH(created_at) AS month,
             SUM(CASE WHEN current_status NOT IN ('FBPostSHApprovalPending','Completed','FBBoostPending','FBBoostSHApprovalPending','ReportPending','HORequestRejected','RequestSHRejected') THEN 1 ELSE 0 END) AS submitted,
             SUM(CASE WHEN current_status IN ('FBPostSHApprovalPending','Completed','FBBoostPending','FBBoostSHApprovalPending','ReportPending') THEN 1 ELSE 0 END) AS live,
             SUM(CASE WHEN current_status IN ('HORequestRejected','RequestSHRejected') THEN 1 ELSE 0 END) AS rejected
           FROM fb_video_requests
           WHERE division_id IN (${divSqlList}) ${brandFbClause} AND created_at BETWEEN ? AND ?
           GROUP BY MONTH(created_at) ORDER BY MONTH(created_at)`,
          startDt,
          endDt
        ),
        prisma.$queryRawUnsafe<
          Array<{ cluster_id: number; cluster_name: string; division_name: string; video_count: bigint | number; video_views: bigint | number }>
        >(
          `SELECT c.id AS cluster_id, c.cluster_name, d.division_name,
             COUNT(DISTINCT fvr.id) AS video_count,
             COALESCE(SUM(fvr.video_views), 0) + COALESCE(SUM(fvr.ig_video_views), 0) AS video_views
           FROM clusters c
           INNER JOIN divisions d ON d.cluster_id = c.id
           INNER JOIN fb_video_requests fvr ON fvr.division_id = d.id AND fvr.created_at BETWEEN ? AND ?
           WHERE d.id IN (${divSqlList})
           GROUP BY c.id, c.cluster_name, d.id, d.division_name
           ORDER BY c.cluster_name, d.division_name`,
          startDt,
          endDt
        ),
        prisma.$queryRawUnsafe<Array<{ state: string; total_doctors: bigint | number }>>(
          `SELECT s.state_name AS state, COUNT(DISTINCT d.id) AS total_doctors
           FROM fb_video_requests fvr
           INNER JOIN doctors d ON d.id = fvr.doctor_id
           INNER JOIN states s ON s.id = d.state_id
           WHERE fvr.division_id IN (${divSqlList})
             AND fvr.created_at BETWEEN ? AND ?
             AND fvr.deleted_at IS NULL
           GROUP BY s.state_name
           ORDER BY s.state_name`,
          startDt,
          endDt
        ),
      ])

      const submitted = Array(12).fill(0)
      const live = Array(12).fill(0)
      const rejected = Array(12).fill(0)
      for (const r of monthlyFbRaw) {
        const idx = Number(r.month) - 1
        if (idx >= 0 && idx < 12) {
          submitted[idx] = Number(r.submitted)
          live[idx] = Number(r.live)
          rejected[idx] = Number(r.rejected)
        }
      }

      const clusterMap = new Map<
        number,
        { cluster_name: string; total_videos: number; total_views: number; divisions: Array<{ division_name: string; video_count: number; video_views: number }> }
      >()
      for (const r of clusterDivRows) {
        if (!clusterMap.has(r.cluster_id)) {
          clusterMap.set(r.cluster_id, { cluster_name: r.cluster_name, total_videos: 0, total_views: 0, divisions: [] })
        }
        const entry = clusterMap.get(r.cluster_id)!
        const vc = Number(r.video_count)
        const vv = Number(r.video_views)
        entry.total_videos += vc
        entry.total_views += vv
        entry.divisions.push({ division_name: r.division_name, video_count: vc, video_views: vv })
      }

      metaLiveTab = {
        submittedVideos: totalFbVideo,
        liveVideos: fbLiveCount,
        rejectedVideos,
        monthlyChart: { submitted, live, rejected },
        clusterDivisionTable: Array.from(clusterMap.values()),
        stateWiseDoctors: stateFbRows.map((s) => ({ state: s.state, total_doctors: Number(s.total_doctors) })),
      }
    }

    let webinarTab = null
    if (tab === 'all' || tab === 'webinar') {
      const [divWiseTotal, totalParticipants, totalRatings, monthlyWebRaw, clusterWebRows, stateWebRows] =
        await Promise.all([
          prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
            `SELECT COUNT(DISTINCT wr.id) AS cnt FROM webinar_request wr ${brandWebinarJoin}
             WHERE wr.webinar_step_status != 'Draft' AND wr.meeting_type_id != 4 AND wr.division_id IN (${divSqlList}) AND wr.webinar_date BETWEEN ? AND ?`,
            startDt, endDt
          ),
          prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
            `SELECT COUNT(DISTINCT wra.id) AS cnt FROM webinar_request_attendees wra INNER JOIN webinar_request wr ON wra.webinar_id = wr.id ${brandWebinarJoin}
             WHERE wr.meeting_type_id != 4 AND wr.division_id IN (${divSqlList}) AND wr.webinar_date BETWEEN ? AND ?`,
            startDt, endDt
          ),
          prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
            `SELECT COUNT(DISTINCT r.id) AS cnt FROM webinar_ratings r INNER JOIN webinar_request wr ON r.webinar_id = wr.id ${brandWebinarJoin}
             WHERE wr.meeting_type_id != 4 AND wr.division_id IN (${divSqlList}) AND wr.webinar_date BETWEEN ? AND ?`,
            startDt, endDt
          ),
          prisma.$queryRawUnsafe<
            Array<{ month: number; created: bigint | number; scheduled: bigint | number; completed: bigint | number; cancelled: bigint | number }>
          >(
            `SELECT MONTH(wr.webinar_date) AS month,
               COUNT(DISTINCT wr.id) AS created,
               COUNT(DISTINCT CASE WHEN wr.webinar_step_status = 'Scheduled' THEN wr.id END) AS scheduled,
               COUNT(DISTINCT CASE WHEN wr.webinar_step_status = 'Completed' THEN wr.id END) AS completed,
               COUNT(DISTINCT CASE WHEN wr.webinar_step_status = 'Cancelled' THEN wr.id END) AS cancelled
             FROM webinar_request wr ${brandWebinarJoin}
             WHERE wr.division_id IN (${divSqlList}) AND wr.webinar_date BETWEEN ? AND ?
               AND wr.webinar_step_status != 'Draft' AND wr.meeting_type_id != 4
             GROUP BY MONTH(wr.webinar_date) ORDER BY MONTH(wr.webinar_date)`,
            startDt, endDt
          ),
          prisma.$queryRawUnsafe<
            Array<{ cluster_id: number; cluster_name: string; division_name: string; total_webinars: bigint | number; total_attendees: bigint | number }>
          >(
            `SELECT c.id AS cluster_id, c.cluster_name, d.division_name,
               COUNT(DISTINCT wr.id) AS total_webinars,
               COUNT(DISTINCT wra.id) AS total_attendees
             FROM clusters c
             INNER JOIN divisions d ON d.cluster_id = c.id
             INNER JOIN webinar_request wr ON wr.division_id = d.id AND wr.webinar_date BETWEEN ? AND ?
             INNER JOIN webinar_request_attendees wra ON wra.webinar_id = wr.id
             ${brandWebinarJoin}
             WHERE d.id IN (${divSqlList}) AND wr.webinar_step_status != 'Draft'
             GROUP BY c.id, c.cluster_name, d.id, d.division_name
             ORDER BY c.cluster_name, d.division_name`,
            startDt, endDt
          ),
          prisma.$queryRawUnsafe<Array<{ state: string; total_doctors: bigint | number }>>(
            `SELECT s.state_name AS state, COUNT(DISTINCT wra.id) AS total_doctors
             FROM webinar_request wr
             INNER JOIN webinar_request_attendees wra ON wra.webinar_id = wr.id
             LEFT JOIN doctors d ON d.id = wra.doctor_reference_id
             INNER JOIN states s ON s.id = d.state_id
             ${brandWebinarJoin}
             WHERE wr.division_id IN (${divSqlList}) AND wr.webinar_date BETWEEN ? AND ?
               AND wra.is_attendee = 1 AND wr.meeting_type_id != 4
             GROUP BY s.state_name
             ORDER BY s.state_name`,
            startDt, endDt
          ),
        ])

      const created = Array(12).fill(0)
      const scheduled = Array(12).fill(0)
      const completed = Array(12).fill(0)
      const cancelled = Array(12).fill(0)
      for (const r of monthlyWebRaw) {
        const idx = Number(r.month) - 1
        if (idx >= 0 && idx < 12) {
          created[idx] = Number(r.created)
          scheduled[idx] = Number(r.scheduled)
          completed[idx] = Number(r.completed)
          cancelled[idx] = Number(r.cancelled)
        }
      }

      const wClusterMap = new Map<
        number,
        { cluster_name: string; total_webinars: number; total_attendees: number; divisions: Array<{ division_name: string; webinars: number; attendees: number }> }
      >()
      for (const r of clusterWebRows) {
        if (!wClusterMap.has(r.cluster_id)) {
          wClusterMap.set(r.cluster_id, { cluster_name: r.cluster_name, total_webinars: 0, total_attendees: 0, divisions: [] })
        }
        const entry = wClusterMap.get(r.cluster_id)!
        const tw = Number(r.total_webinars)
        const ta = Number(r.total_attendees)
        entry.total_webinars += tw
        entry.total_attendees += ta
        entry.divisions.push({ division_name: r.division_name, webinars: tw, attendees: ta })
      }

      webinarTab = {
        totalWebinars: Number(divWiseTotal[0]?.cnt || 0),
        totalParticipants: Number(totalParticipants[0]?.cnt || 0),
        totalAttendance: totalAteendee,
        totalRatings: Number(totalRatings[0]?.cnt || 0),
        monthlyChart: { created, scheduled, completed, cancelled },
        clusterDivisionData: Array.from(wClusterMap.values()),
        stateWiseDoctors: stateWebRows.map((s) => ({ state: s.state, total_doctors: Number(s.total_doctors) })),
      }
    }

    let posterTab = null
    if (tab === 'all' || tab === 'poster') {
      const [activeActivity, mediaRows] = await Promise.all([
        prisma.activities.count({
          where: { ...divWhere, status: 1, ...dateRangeCreated },
        }),
        prisma.$queryRawUnsafe<Array<{ total: bigint | number; img: bigint | number | null; vid: bigint | number | null }>>(
          `SELECT
             COUNT(*) AS total,
             SUM(CASE WHEN LOWER(aa.media_file) LIKE '%.png' OR LOWER(aa.media_file) LIKE '%.jpg' OR LOWER(aa.media_file) LIKE '%.jpeg' THEN 1 ELSE 0 END) AS img,
             SUM(CASE WHEN LOWER(aa.media_file) LIKE '%.mp4' OR LOWER(aa.media_file) LIKE '%.mov' OR LOWER(aa.media_file) LIKE '%.avi' OR LOWER(aa.media_file) LIKE '%.mkv' THEN 1 ELSE 0 END) AS vid
           FROM activity_analytics aa
           INNER JOIN activity_media am ON am.id = aa.activity_media_field_id
           INNER JOIN activities a ON a.id = am.activity_id
           WHERE a.division_id IN (${divSqlList}) AND aa.created_at BETWEEN ? AND ?`,
          startDt, endDt
        ),
      ])
      posterTab = {
        activeActivity,
        totalGeneratedMedia: Number(mediaRows[0]?.total || 0),
        totalImage: Number(mediaRows[0]?.img || 0),
        totalVideo: Number(mediaRows[0]?.vid || 0),
      }
    }

    let wpTab = null
    if (tab === 'all' || tab === 'whatsapp') {
      const [totalCampaign, totalEngageAudience, wpMonthly] = await Promise.all([
        prisma.wp_campaigns.count({ where: { ...divWhere, ...brandWhere, ...dateRangeCreated } }),
        prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
          `SELECT COUNT(*) AS cnt FROM campaign_audiences_wp_data cad INNER JOIN wp_campaigns wc ON wc.id = cad.wp_campaign_id
           WHERE wc.division_id IN (${divSqlList}) ${brandSqlList ? `AND wc.brand_id IN (${brandSqlList})` : ''} AND wc.created_at BETWEEN ? AND ?`,
          startDt, endDt
        ),
        prisma.$queryRawUnsafe<Array<{ month: number; sent: bigint | number; delivered: bigint | number; read_cnt: bigint | number; clicked: bigint | number }>>(
          `SELECT MONTH(COALESCE(cad.sent_at, wc.created_at)) AS month,
             SUM(CASE WHEN cad.sent_at IS NOT NULL THEN 1 ELSE 0 END) AS sent,
             SUM(CASE WHEN cad.delivered_at IS NOT NULL THEN 1 ELSE 0 END) AS delivered,
             SUM(CASE WHEN cad.read_at IS NOT NULL THEN 1 ELSE 0 END) AS read_cnt,
             SUM(CASE WHEN cad.event_type = 'clicked' THEN 1 ELSE 0 END) AS clicked
           FROM campaign_audiences_wp_data cad
           INNER JOIN wp_campaigns wc ON wc.id = cad.wp_campaign_id
           WHERE wc.division_id IN (${divSqlList}) ${brandSqlList ? `AND wc.brand_id IN (${brandSqlList})` : ''} AND wc.created_at BETWEEN ? AND ?
           GROUP BY MONTH(COALESCE(cad.sent_at, wc.created_at))`,
          startDt, endDt
        ),
      ])

      const Sent = Array(12).fill(0)
      const Delivered = Array(12).fill(0)
      const Read = Array(12).fill(0)
      const Clicked = Array(12).fill(0)
      for (const r of wpMonthly) {
        const idx = Number(r.month) - 1
        if (idx >= 0 && idx < 12) {
          Sent[idx] = Number(r.sent)
          Delivered[idx] = Number(r.delivered)
          Read[idx] = Number(r.read_cnt)
          Clicked[idx] = Number(r.clicked)
        }
      }

      wpTab = {
        totalCampaign,
        totalEngageAudience: Number(totalEngageAudience[0]?.cnt || 0),
        eventData: { Sent, Delivered, Read, Clicked },
      }
    }

    let mailTab = null
    if (tab === 'all' || tab === 'mail') {
      const [totalTemplate, totalEmailCamp, totalEmailEngageAudience, emailMonthly] = await Promise.all([
        prisma.templates.count({
          where: { ...divWhere, template_type: 'email', ...dateRangeCreated },
        }),
        prisma.email_campaigns.count({ where: { ...divWhere, ...dateRangeCreated } }),
        prisma.$queryRawUnsafe<Array<{ cnt: bigint | number }>>(
          `SELECT COUNT(*) AS cnt FROM campaign_audiences_email_data ca INNER JOIN email_campaigns ec ON ca.campaign_id = ec.id
           WHERE ec.division_id IN (${divSqlList}) AND ec.created_at BETWEEN ? AND ?`,
          startDt, endDt
        ),
        prisma.$queryRawUnsafe<Array<{ month: number; cnt: bigint | number }>>(
          `SELECT MONTH(ec.created_at) AS month, COUNT(*) AS cnt
           FROM email_campaigns ec
           WHERE ec.division_id IN (${divSqlList}) AND ec.created_at BETWEEN ? AND ?
           GROUP BY MONTH(ec.created_at)`,
          startDt, endDt
        ),
      ])

      const monthly = Array(12).fill(0)
      for (const r of emailMonthly) {
        const idx = Number(r.month) - 1
        if (idx >= 0 && idx < 12) monthly[idx] = Number(r.cnt)
      }

      mailTab = {
        totalTemplate,
        totalEmailCamp,
        totalEmailEngageAudience: Number(totalEmailEngageAudience[0]?.cnt || 0),
        monthly,
      }
    }

    return jsonOk({
      role: session.role,
      dateRange: { dtFrom: fromDateStr, dtTo: toDateStr },
      brands,
      adminCounts,
      supportData,
      overview: {
        totalDigitalCoverage,
        uniqueDigitalCoverage,
        totalFbVideo,
        fbLiveCount,
        fbInProcessCount,
        totalWebinar,
        totalAteendee,
        totalActivity,
        WhatsappEngagedAudience,
        EmailEngagedAudience,
        totalActivitiesPlanned,
        executionPercentage,
        uniqueDoctorsEngaged,
        activity: {
          total_images: totalImages,
          total_videos: totalVideos,
          total_media: totalImages + totalVideos,
        },
        webinar_status_counts: {
          Cancelled: cancelledCount,
          Scheduled: scheduledCount,
          Completed: completedCount,
        },
        wp_campaign_status_counts: {
          Completed: wpMap['completed'] || 0,
          Inprocess: wpMap['in_process'] || 0,
          Pending: wpMap['pending'] || 0,
          Draft: wpMap['draft'] || 0,
        },
        mail_campaign_status_counts: {
          Completed: mailMap['completed'] || 0,
          Inprocess: mailMap['in_process'] || 0,
          Pending: mailMap['pending'] || 0,
          Draft: mailMap['draft'] || 0,
        },
      },
      metaLiveTab,
      webinarTab,
      posterTab,
      wpTab,
      mailTab,
    })
  } catch (err) {
    return jsonErr(err instanceof Error ? err.message : 'Failed to load dashboard', 500)
  }
}
