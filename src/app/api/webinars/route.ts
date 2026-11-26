import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'

export async function GET(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { page, limit, skip, search, status, divisionId } = parseQuery(req, session)
  const where: Record<string, unknown> = { deleted_at: null }
  if (divisionId > 0) where.division_id = divisionId
  if (status && status !== 'all') where.webinar_step_status = status
  if (search) {
    where.OR = [{ webinar_id: { contains: search } }]
  }

  const [rows, total, divisions, topics, types] = await Promise.all([
    prisma.webinar_request.findMany({
      where,
      orderBy: { id: 'desc' },
      skip,
      take: limit,
    }),
    prisma.webinar_request.count({ where }),
    prisma.divisions.findMany({
      where: { deleted_at: null },
      select: { id: true, division_name: true },
    }),
    prisma.webinar_topic.findMany({
      where: { deleted_at: null },
      select: { id: true, webinar_topic_name: true },
    }),
    prisma.webinar_type_master.findMany({
      where: { deleted_at: null },
      select: { id: true, type_name: true },
    }),
  ])

  const webinarIds = rows.map((r) => r.id)
  const [speakerCounts, attendeeCounts] = await Promise.all([
    webinarIds.length > 0
      ? prisma.webinar_request_speaker.groupBy({
          by: ['webinar_id'],
          where: { webinar_id: { in: webinarIds }, deleted_at: null },
          _count: { _all: true },
        })
      : [],
    webinarIds.length > 0
      ? prisma.webinar_request_attendees.groupBy({
          by: ['webinar_id'],
          where: { webinar_id: { in: webinarIds }, deleted_at: null },
          _count: { _all: true },
        })
      : [],
  ])

  const divMap = new Map(divisions.map((d) => [d.id, d.division_name]))
  const topicMap = new Map(topics.map((t) => [t.id, t.webinar_topic_name]))
  const typeMap = new Map(types.map((t) => [t.id, t.type_name]))
  const spkMap = new Map(speakerCounts.map((s) => [s.webinar_id, s._count._all]))
  const attMap = new Map(attendeeCounts.map((a) => [a.webinar_id, a._count._all]))

  return jsonOk({
    items: rows.map((r) => ({
      ...r,
      divisionName: divMap.get(r.division_id) || `Division #${r.division_id}`,
      topicName: r.topic_id ? topicMap.get(r.topic_id) || 'Untitled Topic' : 'Untitled Topic',
      typeName: typeMap.get(r.webinar_type_id) || 'Webinar',
      speakerCount: spkMap.get(r.id) || 0,
      attendeeCount: attMap.get(r.id) || 0,
    })),
    pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
  })
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireApiAuth(['Admin', 'Division', 'Field'])
  if (error || !session) return error!

  const body = await req.json()
  const divisionId = Number(body.division_id || session.divisionId || 1)
  const webinarTypeId = Number(body.webinar_type_id || 1)
  const topicId = body.topic_id ? Number(body.topic_id) : null
  const meetingTypeId = body.meeting_type_id ? Number(body.meeting_type_id) : null
  const channelId = body.channel_id ? Number(body.channel_id) : null

  if (!divisionId) return jsonErr('Division is required')

  const code = `WEB-${Date.now().toString().slice(-8)}`
  const created = await prisma.webinar_request.create({
    data: {
      division_id: divisionId,
      webinar_type_id: webinarTypeId,
      meeting_type_id: meetingTypeId,
      topic_id: topicId,
      channel_id: channelId,
      webinar_id: body.webinar_id || code,
      webinar_date: body.webinar_date ? new Date(body.webinar_date) : null,
      webinar_step_status: body.webinar_step_status || 'Draft',
      live_video_link: body.live_video_link || null,
      zoom_meet_link: body.zoom_meet_link || null,
      webinar_data: body.webinar_data || {},
      created_by: session.userId,
      created_at: new Date(),
    },
  })

  return jsonOk({ item: created, message: 'Webinar created successfully' }, 201)
}
