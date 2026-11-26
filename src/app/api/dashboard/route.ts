import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonOk, parseQuery } from '@/lib/api-utils'

export async function GET(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { divisionId } = parseQuery(req, session)
  const useDivFilter = divisionId > 0 && session.role !== 'Support'
  const divWhere = useDivFilter ? { division_id: divisionId } : {}

  const [
    totalWebinars,
    liveWebinars,
    scheduledWebinars,
    totalDoctors,
    totalMarketingAssign,
    pendingMarketing,
    totalWpCampaigns,
    runningWpCampaigns,
    totalEmailCampaigns,
    totalFbVideos,
    liveFbVideos,
    totalPosterActivities,
    totalDivisions,
    activeUsers,
    recentWebinars,
    recentImports,
    recentQueries,
  ] = await Promise.all([
    prisma.webinar_request.count({ where: { deleted_at: null, ...divWhere } }),
    prisma.webinar_request.count({
      where: { deleted_at: null, webinar_step_status: 'Live', ...divWhere },
    }),
    prisma.webinar_request.count({
      where: { deleted_at: null, webinar_step_status: 'Scheduled', ...divWhere },
    }),
    prisma.doctors.count({ where: { deleted_at: null, ...divWhere } }),
    prisma.marketing_activity_assign.count({ where: { deleted_at: null, ...divWhere } }),
    prisma.marketing_activity_assign.count({
      where: {
        deleted_at: null,
        activity_status: { in: ['PreAllocationPending', 'PreReviewPending', 'PreHOApprovalPending'] },
        ...divWhere,
      },
    }),
    prisma.wp_campaigns.count({ where: { deleted_at: null, ...divWhere } }),
    prisma.wp_campaigns.count({
      where: { deleted_at: null, status: { in: ['in_process', 'scheduled'] }, ...divWhere },
    }),
    prisma.email_campaigns.count({ where: { deleted_at: null, ...divWhere } }),
    prisma.fb_video_requests.count({ where: { deleted_at: null, ...divWhere } }),
    prisma.fb_video_requests.count({
      where: {
        deleted_at: null,
        current_status: {
          in: [
            'FBPostSHApprovalPending',
            'Completed',
            'FBBoostPending',
            'FBBoostSHApprovalPending',
            'ReportPending',
          ],
        },
        ...divWhere,
      },
    }),
    prisma.activities.count({ where: { deleted_at: null, ...divWhere } }),
    prisma.divisions.count({ where: { deleted_at: null, status: 1 } }),
    prisma.users.count({ where: { deleted_at: null, status: 1 } }),
    prisma.webinar_request.findMany({
      where: { deleted_at: null, ...divWhere },
      orderBy: { id: 'desc' },
      take: 6,
      select: {
        id: true,
        webinar_id: true,
        division_id: true,
        topic_id: true,
        webinar_date: true,
        webinar_step_status: true,
        created_at: true,
      },
    }),
    prisma.renamedimport.findMany({
      where: { deleted_at: null, ...(useDivFilter ? { division_id: divisionId } : {}) },
      orderBy: { id: 'desc' },
      take: 5,
      select: {
        id: true,
        file_name: true,
        import_type: true,
        status: true,
        insert_count: true,
        update_count: true,
        error_count: true,
        total_count: true,
        created_at: true,
      },
    }),
    prisma.qms_other_query_request.count({
      where: { deleted_at: null, qms_request_status: 0, ...divWhere },
    }),
  ])

  const topicIds = recentWebinars.map((w) => w.topic_id).filter((id): id is number => Boolean(id))
  const topics =
    topicIds.length > 0
      ? await prisma.webinar_topic.findMany({
          where: { id: { in: topicIds } },
          select: { id: true, webinar_topic_name: true },
        })
      : []
  const topicMap = new Map(topics.map((t) => [t.id, t.webinar_topic_name]))

  const divisions = await prisma.divisions.findMany({
    where: { deleted_at: null },
    select: { id: true, division_name: true },
  })
  const divMap = new Map(divisions.map((d) => [d.id, d.division_name]))

  return jsonOk({
    stats: {
      totalWebinars,
      liveWebinars,
      scheduledWebinars,
      totalDoctors,
      totalMarketingAssign,
      pendingMarketing,
      totalWpCampaigns,
      runningWpCampaigns,
      totalEmailCampaigns,
      totalFbVideos,
      liveFbVideos,
      totalPosterActivities,
      totalDivisions,
      activeUsers,
      openQueries: recentQueries,
    },
    recentWebinars: recentWebinars.map((w) => ({
      ...w,
      topicName: w.topic_id ? topicMap.get(w.topic_id) || 'CME Webinar' : 'CME Webinar',
      divisionName: divMap.get(w.division_id) || `Division #${w.division_id}`,
    })),
    recentImports,
  })
}
