import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk } from '@/lib/api-utils'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireApiAuth()
  if (error) return error

  const { id } = await params
  const webinarId = Number(id)
  if (!webinarId) return jsonErr('Invalid webinar ID', 400)

  const webinar = await prisma.webinar_request.findFirst({
    where: { id: webinarId, deleted_at: null },
  })
  if (!webinar) return jsonErr('Webinar not found', 404)

  const [speakers, attendees, polls, surveys, ratings, queries, timeline, topic, division] =
    await Promise.all([
      prisma.webinar_request_speaker.findMany({
        where: { webinar_id: webinarId, deleted_at: null },
        orderBy: { id: 'asc' },
      }),
      prisma.webinar_request_attendees.findMany({
        where: { webinar_id: webinarId, deleted_at: null },
        orderBy: { id: 'desc' },
        take: 100,
      }),
      prisma.webinar_request_poll.findMany({
        where: { webinar_id: webinarId, deleted_at: null },
        orderBy: { id: 'desc' },
      }),
      prisma.webinar_request_survey.findMany({
        where: { webinar_id: webinarId, deleted_at: null },
        orderBy: { id: 'desc' },
      }),
      prisma.webinar_ratings.findMany({
        where: { webinar_id: webinarId, deleted_at: null },
        orderBy: { id: 'desc' },
      }),
      prisma.webinar_request_queries.findMany({
        where: { webinar_id: webinarId },
        orderBy: { id: 'desc' },
      }),
      prisma.webinar_request_timeline.findMany({
        where: { webinar_id: webinarId },
        orderBy: { id: 'desc' },
        take: 50,
      }),
      webinar.topic_id
        ? prisma.webinar_topic.findUnique({ where: { id: webinar.topic_id } })
        : null,
      prisma.divisions.findUnique({ where: { id: webinar.division_id } }),
    ])

  return jsonOk({
    webinar: {
      ...webinar,
      topicName: topic?.webinar_topic_name || 'CME Webinar',
      divisionName: division?.division_name || `Division #${webinar.division_id}`,
    },
    speakers,
    attendees,
    polls,
    surveys,
    ratings,
    queries,
    timeline,
  })
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division', 'Field', 'Support'])
  if (error) return error

  const { id } = await params
  const webinarId = Number(id)
  if (!webinarId) return jsonErr('Invalid webinar ID', 400)

  const body = await req.json()
  const updated = await prisma.webinar_request.update({
    where: { id: webinarId },
    data: {
      ...(body.webinar_step_status !== undefined && {
        webinar_step_status: body.webinar_step_status,
      }),
      ...(body.webinar_comment !== undefined && { webinar_comment: body.webinar_comment }),
      ...(body.live_video_link !== undefined && { live_video_link: body.live_video_link }),
      ...(body.zoom_meet_link !== undefined && { zoom_meet_link: body.zoom_meet_link }),
      ...(body.channel_id !== undefined && { channel_id: Number(body.channel_id) }),
      ...(body.webinar_date !== undefined && {
        webinar_date: body.webinar_date ? new Date(body.webinar_date) : null,
      }),
      updated_at: new Date(),
    },
  })

  return jsonOk({ item: updated, message: 'Webinar updated' })
}

export async function DELETE(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division'])
  if (error) return error

  const { id } = await params
  const webinarId = Number(id)
  await prisma.webinar_request.update({
    where: { id: webinarId },
    data: { deleted_at: new Date() },
  })
  return jsonOk({ message: 'Webinar deleted' })
}
