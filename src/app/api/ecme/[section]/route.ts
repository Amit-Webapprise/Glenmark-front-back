import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { section } = await params
  const { page, limit, skip, search, divisionId } = parseQuery(req, session)

  switch (section) {
    case 'meta': {
      const [divisions, brands, types, meetingTypes, channels, topics] = await Promise.all([
        prisma.divisions.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { division_name: 'asc' } }),
        prisma.brand_master.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { brand_name: 'asc' } }),
        prisma.webinar_type_master.findMany({ where: { deleted_at: null, status: 1 } }),
        prisma.webinar_meeting_type.findMany({ where: { deleted_at: null, status: 1 } }),
        prisma.youtube_channels.findMany({ where: { deleted_at: null, status: 1 } }),
        prisma.webinar_topic.findMany({ where: { deleted_at: null, status: 1 }, orderBy: { webinar_topic_name: 'asc' } }),
      ])
      return jsonOk({ divisions, brands, types, meetingTypes, channels, topics })
    }
    case 'speakers': {
      const [items, total] = await Promise.all([
        prisma.webinar_request_speaker.findMany({
          where: { deleted_at: null },
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.webinar_request_speaker.count({ where: { deleted_at: null } }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'participants': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.doctor_division_id = divisionId
      if (search) {
        where.OR = [
          { attendee_name: { contains: search } },
          { email: { contains: search } },
          { mobile_no: { contains: search } },
        ]
      }
      const [items, total] = await Promise.all([
        prisma.webinar_request_attendees.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.webinar_request_attendees.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'surveys': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.survey_title = { contains: search }
      const [items, total, masterSurveys] = await Promise.all([
        prisma.webinar_request_survey.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.webinar_request_survey.count({ where }),
        prisma.webinar_survey_master.findMany({
          where: { deleted_at: null },
          orderBy: { id: 'desc' },
          take: 50,
        }),
      ])
      return jsonOk({
        items,
        masterSurveys,
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    }
    case 'polls': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) where.poll_question = { contains: search }
      const [items, total] = await Promise.all([
        prisma.webinar_request_poll.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.webinar_request_poll.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'ratings': {
      const [items, total] = await Promise.all([
        prisma.webinar_ratings.findMany({
          where: { deleted_at: null },
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.webinar_ratings.count({ where: { deleted_at: null } }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'topics': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) where.webinar_topic_name = { contains: search }
      const [items, total] = await Promise.all([
        prisma.webinar_topic.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.webinar_topic.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    default:
      return jsonErr(`Unknown eCME section: ${section}`, 404)
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division', 'Field'])
  if (error || !session) return error!

  const { section } = await params
  const body = await req.json()

  if (section === 'topics') {
    if (!body.webinar_topic_name || !body.brand_id) {
      return jsonErr('Topic name and brand_id are required')
    }
    const item = await prisma.webinar_topic.create({
      data: {
        brand_id: Number(body.brand_id),
        webinar_topic_name: String(body.webinar_topic_name).trim(),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Webinar topic added' }, 201)
  }

  if (section === 'polls') {
    if (!body.webinar_id || !body.poll_question) {
      return jsonErr('webinar_id and poll_question are required')
    }
    const item = await prisma.webinar_request_poll.create({
      data: {
        webinar_id: Number(body.webinar_id),
        poll_title: body.poll_title || null,
        poll_question: String(body.poll_question),
        answer_type: body.answer_type === 'multiple' ? 'multiple' : 'single',
        poll_data: body.poll_data || [],
        status: Number(body.status ?? 1),
        created_by: session.userId,
        creator_by_type: session.role,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Poll created' }, 201)
  }

  if (section === 'surveys') {
    if (!body.webinar_id || !body.survey_title) {
      return jsonErr('webinar_id and survey_title are required')
    }
    const item = await prisma.webinar_request_survey.create({
      data: {
        webinar_id: Number(body.webinar_id),
        division_id: Number(body.division_id || session.divisionId || 1),
        survey_title: String(body.survey_title),
        survey_questions: body.survey_questions || [],
        status: 1,
        created_by: session.userId,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Survey created' }, 201)
  }

  return jsonErr(`POST not supported for section: ${section}`, 405)
}
