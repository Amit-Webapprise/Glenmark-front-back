import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { jsonErr, jsonOk } from '@/lib/api-utils'

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params

  if (id.startsWith('speaker-')) {
    const speakerId = Number(id.replace('speaker-', ''))
    if (!speakerId) return jsonErr('Invalid speaker consent reference', 400)
    const speaker = await prisma.webinar_request_speaker.findFirst({
      where: { id: speakerId, deleted_at: null },
    })
    if (!speaker) return jsonErr('Speaker consent request not found', 404)
    const webinar = await prisma.webinar_request.findUnique({ where: { id: speaker.webinar_id } })
    const sd = (speaker.speaker_data || {}) as Record<string, unknown>
    return jsonOk({
      type: 'webinar_speaker',
      referenceId: speaker.id,
      name: String(sd.name || sd.doctor_name || 'Speaker'),
      subtitle: webinar?.webinar_id ? `Webinar: ${webinar.webinar_id}` : `Webinar #${speaker.webinar_id}`,
      alreadyConsented: speaker.concent_status === 1,
      consentedAt: speaker.concent_time,
    })
  }

  const fbReq = await prisma.fb_video_requests.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { fb_request_id: id },
        ...(!Number.isNaN(Number(id)) ? [{ id: Number(id) }] : []),
      ],
    },
  })
  if (!fbReq) return jsonErr('Consent request not found', 404)
  const details = (fbReq.doctor_details || {}) as Record<string, unknown>
  return jsonOk({
    type: 'fb_live',
    referenceId: fbReq.id,
    name: String(details.doctor_name || details.name || 'Doctor'),
    subtitle: fbReq.fb_request_id || `Request #${fbReq.id}`,
    alreadyConsented: fbReq.doctor_concent_status === 1,
  })
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params
  const ip = req.headers.get('x-forwarded-for') || '127.0.0.1'
  const ua = req.headers.get('user-agent') || 'Browser'

  if (id.startsWith('speaker-')) {
    const speakerId = Number(id.replace('speaker-', ''))
    const speaker = await prisma.webinar_request_speaker.findFirst({
      where: { id: speakerId, deleted_at: null },
    })
    if (!speaker) return jsonErr('Speaker consent request not found', 404)

    await prisma.webinar_request_speaker.update({
      where: { id: speaker.id },
      data: { concent_status: 1, concent_time: new Date(), updated_at: new Date() },
    })
    await prisma.consent_audit_logs
      .create({
        data: {
          consent_type: 'webinar',
          reference_id: speaker.id,
          ip,
          url: req.url,
          user_agent: ua,
          created_at: new Date(),
        },
      })
      .catch(() => {})

    return jsonOk({ message: 'Speaker digital consent recorded successfully.' })
  }

  const fbReq = await prisma.fb_video_requests.findFirst({
    where: {
      deleted_at: null,
      OR: [
        { fb_request_id: id },
        ...(!Number.isNaN(Number(id)) ? [{ id: Number(id) }] : []),
      ],
    },
  })
  if (!fbReq) return jsonErr('Consent request not found', 404)

  await prisma.fb_video_requests.update({
    where: { id: fbReq.id },
    data: { doctor_concent_status: 1, updated_at: new Date() },
  })
  await prisma.consent_audit_logs
    .create({
      data: {
        consent_type: 'fb_video',
        reference_id: fbReq.id,
        ip,
        url: req.url,
        user_agent: ua,
        created_at: new Date(),
      },
    })
    .catch(() => {})

  return jsonOk({ message: 'Doctor digital consent recorded successfully.' })
}
