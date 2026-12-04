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

function parseTimeToUtcDate(timeStr: string | null | undefined): Date | null {
  if (!timeStr) return null
  const clean = String(timeStr).trim()
  const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (match12) {
    let h = Number(match12[1])
    const m = Number(match12[2])
    const ampm = match12[3].toUpperCase()
    if (ampm === 'PM' && h < 12) h += 12
    if (ampm === 'AM' && h === 12) h = 0
    return new Date(`1970-01-01T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`)
  }
  const match24 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (match24) {
    return new Date(
      `1970-01-01T${String(Number(match24[1])).padStart(2, '0')}:${String(Number(match24[2])).padStart(2, '0')}:00.000Z`
    )
  }
  return null
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireApiAuth(['Admin', 'Division', 'Field'])
  if (error || !session) return error!

  const body = await req.json()
  const activeDivs = session.divisionIds && session.divisionIds.length > 0 ? session.divisionIds : []
  if (!body.division_id && activeDivs.length > 1) {
    return jsonErr('Webinar can be created for only one division at a time.', 422)
  }

  const divisionId = Number(body.division_id || session.divisionId || 0)
  const webinarTypeId = Number(body.webinar_type_id || 1)
  const topicId = body.topic_id && body.topic_id !== 'add_new' ? Number(body.topic_id) : null
  const meetingTypeId = body.meeting_type_id ? Number(body.meeting_type_id) : null
  const channelId = body.channel_id ? Number(body.channel_id) : null

  if (!divisionId) return jsonErr('Division is required', 422)

  const division = await prisma.divisions.findUnique({
    where: { id: divisionId },
    select: { id: true, division_code: true },
  })
  if (!division) return jsonErr('Division not found!', 404)

  if (body.webinar_date) {
    const dateStr = String(body.webinar_date).slice(0, 10)
    const restricted = await prisma.webinar_date_restrictions.findFirst({
      where: {
        deleted_at: null,
        restricted_date: new Date(`${dateStr}T00:00:00.000Z`),
      },
    })
    if (restricted) {
      return jsonErr(`Selected date (${dateStr}) is restricted${restricted.reason ? `: ${restricted.reason}` : '.'}`, 422)
    }
  }

  let generatedCode = body.webinar_id ? String(body.webinar_id) : ''
  if (!generatedCode) {
    const typeFlag = webinarTypeId === 1 ? 'P' : 'L'
    for (let i = 0; i < 10; i++) {
      const rand = Math.floor(1000000 + Math.random() * 9000000)
      const candidate = `${division.division_code}${rand}${typeFlag}`.slice(0, 15)
      const exists = await prisma.webinar_request.findFirst({ where: { webinar_id: candidate } })
      if (!exists) {
        generatedCode = candidate
        break
      }
    }
    if (!generatedCode) generatedCode = `${division.division_code}${Date.now().toString().slice(-7)}`.slice(0, 15)
  }

  const created = await prisma.webinar_request.create({
    data: {
      division_id: divisionId,
      webinar_type_id: webinarTypeId,
      meeting_type_id: meetingTypeId,
      topic_id: topicId,
      channel_id: channelId,
      webinar_id: generatedCode,
      webinar_date: body.webinar_date ? new Date(`${String(body.webinar_date).slice(0, 10)}T00:00:00.000Z`) : null,
      webinar_time: parseTimeToUtcDate(body.webinar_time),
      webinar_step_status: body.webinar_step_status || 'Draft',
      live_video_link: body.live_video_link || null,
      zoom_meet_link: body.zoom_meet_link || null,
      webinar_data: body.webinar_data || {},
      created_by: session.userId,
      created_at: new Date(),
    },
  })

  const wd = (body.webinar_data || {}) as Record<string, unknown>
  const brandIds = Array.isArray(wd.brand_id)
    ? wd.brand_id.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0)
    : []
  if (brandIds.length > 0) {
    await prisma.webinar_brand_tag.createMany({
      data: brandIds.map((brand_id) => ({
        webinar_id: created.id,
        brand_id,
        created_at: new Date(),
      })),
    })
  }

  return jsonOk({ item: created, message: 'Data saved successfully!' }, 201)
}
