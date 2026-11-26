import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { jsonErr, jsonOk } from '@/lib/api-utils'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ webinarId: string }> }
) {
  const { webinarId } = await params
  const webinar = await prisma.webinar_request.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { webinar_id: webinarId },
        ...(!Number.isNaN(Number(webinarId)) ? [{ id: Number(webinarId) }] : []),
      ],
    },
  })

  if (!webinar) return jsonErr('Webinar not found', 404)

  const [topic, speakers, activePolls, states] = await Promise.all([
    webinar.topic_id ? prisma.webinar_topic.findUnique({ where: { id: webinar.topic_id } }) : null,
    prisma.webinar_request_speaker.findMany({
      where: { webinar_id: webinar.id, deleted_at: null },
      select: { id: true, speaker_data: true },
    }),
    prisma.webinar_request_poll.findMany({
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
    states,
  })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ webinarId: string }> }
) {
  const { webinarId } = await params
  const body = await req.json()
  const webinar = await prisma.webinar_request.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { webinar_id: webinarId },
        ...(!Number.isNaN(Number(webinarId)) ? [{ id: Number(webinarId) }] : []),
      ],
    },
  })

  if (!webinar) return jsonErr('Webinar not found', 404)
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
