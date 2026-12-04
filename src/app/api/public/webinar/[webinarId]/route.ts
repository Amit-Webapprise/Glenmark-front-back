import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { jsonErr, jsonOk } from '@/lib/api-utils'

async function findWebinar(webinarId: string) {
  return prisma.webinar_request.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { webinar_id: webinarId },
        ...(!Number.isNaN(Number(webinarId)) ? [{ id: Number(webinarId) }] : []),
      ],
    },
  })
}

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ webinarId: string }> }
) {
  const { webinarId } = await params
  const webinar = await findWebinar(webinarId)
  if (!webinar) return jsonErr('Webinar not found', 404)

  const [topic, speakers, activePolls, surveys, states] = await Promise.all([
    webinar.topic_id ? prisma.webinar_topic.findUnique({ where: { id: webinar.topic_id } }) : null,
    prisma.webinar_request_speaker.findMany({
      where: { webinar_id: webinar.id, deleted_at: null },
      select: { id: true, speaker_data: true },
    }),
    prisma.webinar_request_poll.findMany({
      where: { webinar_id: webinar.id, deleted_at: null, status: 1 },
    }),
    prisma.webinar_request_survey.findMany({
      where: { webinar_id: webinar.id, deleted_at: null, status: 1 },
    }),
    prisma.states.findMany({ where: { status: 1 }, orderBy: { state_name: 'asc' }, take: 50 }),
  ])

  return jsonOk({
    webinar: {
      id: webinar.id,
      webinar_id: webinar.webinar_id,
      webinar_date: webinar.webinar_date,
      webinar_step_status: webinar.webinar_step_status,
      live_video_link: webinar.live_video_link,
      topicName: topic?.webinar_topic_name || 'CME Webinar',
    },
    speakers,
    activePolls,
    surveys,
    states,
  })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ webinarId: string }> }
) {
  const { webinarId } = await params
  const body = await req.json()
  const webinar = await findWebinar(webinarId)
  if (!webinar) return jsonErr('Webinar not found', 404)

  const action = String(body.action || 'register')

  if (action === 'submit-query') {
    if (!body.query) return jsonErr('Question text is required')
    const item = await prisma.webinar_request_queries.create({
      data: {
        webinar_id: webinar.id,
        attendee_id: Number(body.attendee_id || 0),
        query: String(body.query).trim(),
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Question submitted' }, 201)
  }

  if (action === 'submit-rating') {
    const rate = Number(body.rate)
    if (!rate || rate < 1 || rate > 5) return jsonErr('Rating must be between 1 and 5')
    const item = await prisma.webinar_ratings.create({
      data: {
        webinar_id: webinar.id,
        webinar_speaker_id: body.webinar_speaker_id ? Number(body.webinar_speaker_id) : null,
        attendee_id: Number(body.attendee_id || 0),
        rate,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Rating recorded' }, 201)
  }

  if (action === 'vote-poll') {
    if (!body.poll_id || body.selected_option === undefined) {
      return jsonErr('poll_id and selected_option are required')
    }
    const item = await prisma.webinar_request_poll_response.create({
      data: {
        request_poll_id: Number(body.poll_id),
        attendee_id: Number(body.attendee_id || 0),
        answer_data: body.selected_option as object,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Vote recorded' }, 201)
  }

  if (!body.attendee_name || !body.email || !body.mobile_no) {
    return jsonErr('Name, email, and mobile number are required')
  }

  const attendee = await prisma.webinar_request_attendees.create({
    data: {
      webinar_id: webinar.id,
      attendee_name: String(body.attendee_name).trim(),
      email: String(body.email).trim(),
      mobile_no: String(body.mobile_no).trim(),
      state_id: BigInt(body.state_id || 1),
      city_id: BigInt(body.city_id || 1),
      speciality_id: BigInt(body.speciality_id || 1),
      is_doctor: 1,
      is_attendee: 1,
      created_at: new Date(),
    },
  })

  return jsonOk({ attendee, message: 'Registered for webinar successfully' }, 201)
}
