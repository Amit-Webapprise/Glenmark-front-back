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

  const [speakers, attendees, polls, surveys, ratings, queries, timeline, topic, division, templateData, brandTags] =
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
      prisma.webinar_template_data.findFirst({
        where: { webinar_id: webinarId, deleted_at: null },
      }),
      prisma.webinar_brand_tag.findMany({
        where: { webinar_id: webinarId, deleted_at: null },
      }),
    ])

  const wd =
    webinar.webinar_data && typeof webinar.webinar_data === 'object' && !Array.isArray(webinar.webinar_data)
      ? (webinar.webinar_data as Record<string, unknown>)
      : {}

  return jsonOk({
    webinar: {
      ...webinar,
      topicName: topic?.webinar_topic_name || (wd.new_topic_name ? String(wd.new_topic_name) : 'CME Webinar'),
      divisionName: division?.division_name || `Division #${webinar.division_id}`,
    },
    speakers,
    attendees,
    polls,
    surveys,
    ratings,
    queries,
    timeline,
    templateData,
    brandTags,
  })
}

function parsePatchTime(timeStr: string | null | undefined): Date | null {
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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division', 'Field', 'Support'])
  if (error) return error

  const { id } = await params
  const webinarId = Number(id)
  if (!webinarId) return jsonErr('Invalid webinar ID', 400)

  const existing = await prisma.webinar_request.findFirst({
    where: { id: webinarId, deleted_at: null },
  })
  if (!existing) return jsonErr('Webinar not found', 404)

  const body = await req.json()
  const existingWd =
    existing.webinar_data && typeof existing.webinar_data === 'object' && !Array.isArray(existing.webinar_data)
      ? (existing.webinar_data as Record<string, unknown>)
      : {}
  const mergedWd =
    body.webinar_data !== undefined
      ? { ...existingWd, ...(body.webinar_data as Record<string, unknown>) }
      : body.compliance_code !== undefined
        ? { ...existingWd, compliance_code: body.compliance_code }
        : existingWd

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

  const updated = await prisma.webinar_request.update({
    where: { id: webinarId },
    data: {
      ...(body.webinar_step_status !== undefined && {
        webinar_step_status: body.webinar_step_status,
      }),
      ...(body.webinar_type_id !== undefined && { webinar_type_id: Number(body.webinar_type_id) }),
      ...(body.meeting_type_id !== undefined && {
        meeting_type_id: body.meeting_type_id ? Number(body.meeting_type_id) : null,
      }),
      ...(body.topic_id !== undefined && {
        topic_id: body.topic_id && body.topic_id !== 'add_new' ? Number(body.topic_id) : null,
      }),
      ...(body.webinar_comment !== undefined && { webinar_comment: body.webinar_comment }),
      ...(body.live_video_link !== undefined && { live_video_link: body.live_video_link }),
      ...(body.zoom_meet_link !== undefined && { zoom_meet_link: body.zoom_meet_link }),
      ...(body.channel_id !== undefined && { channel_id: Number(body.channel_id) }),
      ...(body.webinar_date !== undefined && {
        webinar_date: body.webinar_date
          ? new Date(`${String(body.webinar_date).slice(0, 10)}T00:00:00.000Z`)
          : null,
      }),
      ...(body.webinar_time !== undefined && {
        webinar_time: parsePatchTime(body.webinar_time),
      }),
      ...((body.webinar_data !== undefined || body.compliance_code !== undefined) && {
        webinar_data: mergedWd as object,
      }),
      updated_at: new Date(),
    },
  })

  if (body.webinar_data && Array.isArray(body.webinar_data.brand_id)) {
    const brandIds = body.webinar_data.brand_id
      .map((x: unknown) => Number(x))
      .filter((n: number) => Number.isFinite(n) && n > 0)
    await prisma.webinar_brand_tag.deleteMany({ where: { webinar_id: webinarId } })
    if (brandIds.length > 0) {
      await prisma.webinar_brand_tag.createMany({
        data: brandIds.map((brand_id: number) => ({
          webinar_id: webinarId,
          brand_id,
          created_at: new Date(),
        })),
      })
    }
  }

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
