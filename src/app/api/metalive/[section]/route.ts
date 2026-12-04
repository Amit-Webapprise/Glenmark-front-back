import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'
import { fetchFacebookVideoViews, postReelToInstagram, postVideoToFacebook } from '@/lib/services/facebook'
import { sendFbLiveConsentWhatsapp } from '@/lib/services/aisensy'
import { dispatchTransactionalEmail } from '@/lib/services/email'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { section } = await params
  const { page, limit, skip, search, status, divisionId } = parseQuery(req, session)

  switch (section) {
    case 'videos':
    case 'support':
    case 'reversals': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0 && session.role !== 'Support') where.division_id = divisionId
      if (status && status !== 'all') where.current_status = status
      if (section === 'reversals') {
        where.current_status = { in: ['HORequestRejected', 'RequestSHRejected', 'RequestSupportRejected'] }
      }
      if (search) {
        where.OR = [{ fb_request_id: { contains: search } }]
      }

      const [items, total, divisions, topics, brands] = await Promise.all([
        prisma.fb_video_requests.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.fb_video_requests.count({ where }),
        prisma.divisions.findMany({ where: { deleted_at: null }, select: { id: true, division_name: true } }),
        prisma.fb_topics.findMany({ where: { deleted_at: null }, select: { id: true, topic_name: true } }),
        prisma.brand_master.findMany({ where: { deleted_at: null }, select: { id: true, brand_name: true } }),
      ])
      const divMap = new Map(divisions.map((d) => [d.id, d.division_name]))
      const topMap = new Map(topics.map((t) => [t.id, t.topic_name]))
      const brMap = new Map(brands.map((b) => [b.id, b.brand_name]))

      return jsonOk({
        items: items.map((v) => ({
          ...v,
          divisionName: divMap.get(v.division_id) || `Division #${v.division_id}`,
          topicName: v.topic_id ? topMap.get(v.topic_id) || 'FB Live Topic' : 'FB Live Topic',
          brandName: v.brand_id ? brMap.get(v.brand_id) || '-' : '-',
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    }
    case 'topics': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.topic_name = { contains: search }
      const [items, total] = await Promise.all([
        prisma.fb_topics.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.fb_topics.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'views': {
      const [items, total] = await Promise.all([
        prisma.import_views_logs.findMany({ orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.import_views_logs.count(),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    default:
      return jsonErr(`Unknown metalive section: ${section}`, 404)
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division', 'Field', 'Support'])
  if (error || !session) return error!

  const { section } = await params
  const body = await req.json()

  if (section === 'topics') {
    if (!body.topic_name) return jsonErr('topic_name is required')
    const item = await prisma.fb_topics.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        brand_id: body.brand_id ? Number(body.brand_id) : null,
        topic_name: String(body.topic_name).trim(),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'FB Live topic created' }, 201)
  }

  if (section === 'views') {
    if (!body.video_url || body.views === undefined) {
      return jsonErr('video_url and views are required')
    }
    const item = await prisma.import_views_logs.create({
      data: {
        import_id: Number(body.import_id || 0),
        video_url: String(body.video_url).trim(),
        views: Number(body.views),
        status: 'pending',
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Views import entry queued' }, 201)
  }

  if (section === 'videos') {
    // Support action triggers: publish-fb, publish-ig, sync-views, send-consent
    if (body.id && body.action === 'publish-fb') {
      const reqRow = await prisma.fb_video_requests.findUnique({ where: { id: Number(body.id) } })
      if (!reqRow || !reqRow.page_id || !reqRow.document_name) {
        return jsonErr('Video request missing page_id or document_name')
      }
      const res = await postVideoToFacebook({
        pageMasterId: reqRow.page_id,
        videoUrl: reqRow.document_name,
        description: String(body.description || 'Glenmark Live Educational Video'),
        title: body.title ? String(body.title) : undefined,
        videoRequestId: reqRow.id,
        fbRequestCode: reqRow.fb_request_id || undefined,
      })
      if (res.success) {
        await prisma.fb_video_requests.update({
          where: { id: reqRow.id },
          data: {
            fb_media_id: res.postId || reqRow.fb_media_id,
            fb_link: res.permalinkUrl || reqRow.fb_link,
            fb_post_status: 2,
            current_status: 'FBPostSHApprovalPending',
            updated_at: new Date(),
          },
        })
      }
      return res.success ? jsonOk({ message: 'Published to Facebook', ...res }) : jsonErr(res.error || 'Publish failed', 502)
    }

    if (body.id && body.action === 'publish-ig') {
      const reqRow = await prisma.fb_video_requests.findUnique({ where: { id: Number(body.id) } })
      if (!reqRow || !reqRow.page_id || !reqRow.document_name) {
        return jsonErr('Video request missing page_id or document_name')
      }
      const res = await postReelToInstagram({
        pageMasterId: reqRow.page_id,
        videoUrl: reqRow.document_name,
        caption: String(body.caption || 'Glenmark Live'),
        videoRequestId: reqRow.id,
        fbRequestCode: reqRow.fb_request_id || undefined,
      })
      if (res.success) {
        await prisma.fb_video_requests.update({
          where: { id: reqRow.id },
          data: { ig_media_id: res.mediaId || reqRow.ig_media_id, ig_post_status: 2, updated_at: new Date() },
        })
      }
      return res.success ? jsonOk({ message: 'Published to Instagram', ...res }) : jsonErr(res.error || 'Publish failed', 502)
    }

    if (body.id && body.action === 'sync-views') {
      const reqRow = await prisma.fb_video_requests.findUnique({ where: { id: Number(body.id) } })
      if (!reqRow || !reqRow.fb_media_id) return jsonErr('Video request has no fb_media_id')
      const views = await fetchFacebookVideoViews(reqRow.fb_media_id)
      if (views === null) return jsonErr('Unable to fetch views from Facebook Graph API', 502)
      await prisma.fb_video_requests.update({
        where: { id: reqRow.id },
        data: { video_views: views, last_sync_at: new Date(), updated_at: new Date() },
      })
      return jsonOk({ views, message: 'Video views synced' })
    }

    if (body.id && body.action === 'send-consent') {
      const reqRow = await prisma.fb_video_requests.findUnique({ where: { id: Number(body.id) } })
      if (!reqRow) return jsonErr('Video request not found', 404)
      const details = (reqRow.doctor_details || {}) as Record<string, unknown>
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || 'http://localhost:3000').replace(/\/+$/, '')
      const consentUrl = `${baseUrl}/consent/${reqRow.fb_request_id || reqRow.id}`
      const doctorName = String(details.doctor_name || details.name || 'Doctor')
      if (details.email) {
        await dispatchTransactionalEmail({
          to: String(details.email),
          toName: doctorName,
          subject: `Meta Live Digital Consent - ${reqRow.fb_request_id || reqRow.id}`,
          htmlBody: `<p>Dear Dr. ${doctorName},</p><p>Submit consent: <a href="${consentUrl}">${consentUrl}</a></p>`,
        })
      }
      if (details.mobile_no) {
        await sendFbLiveConsentWhatsapp(String(details.mobile_no), doctorName, consentUrl)
      }
      return jsonOk({ message: 'Doctor consent notification dispatched' })
    }

    if (body.id && body.current_status) {
      const item = await prisma.fb_video_requests.update({
        where: { id: Number(body.id) },
        data: {
          current_status: body.current_status,
          fb_link: body.fb_link !== undefined ? body.fb_link : undefined,
          rejection_comments: body.rejection_comments !== undefined ? body.rejection_comments : undefined,
          updated_at: new Date(),
        },
      })
      return jsonOk({ item, message: 'Video request status updated' })
    }

    const reqCode = `FB-${Date.now().toString().slice(-8)}`
    const item = await prisma.fb_video_requests.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        request_by: session.userId,
        doctor_id: body.doctor_id ? Number(body.doctor_id) : 0,
        topic_id: body.topic_id ? Number(body.topic_id) : null,
        brand_id: body.brand_id ? Number(body.brand_id) : null,
        page_id: body.page_id ? Number(body.page_id) : null,
        language_id: Number(body.language_id || 1),
        fb_request_id: reqCode,
        doctor_details: body.doctor_details || {},
        current_status: 'RequestSHApprovalPending',
        team_tag: session.teamTag === 'Webapprise' ? 'Webapprise' : 'Virinchi',
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'FB Live video request created' }, 201)
  }

  return jsonErr(`Unsupported action for ${section}`, 400)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division', 'Support'])
  if (error) return error
  const { section } = await params
  const body = await req.json()
  const id = Number(body.id)
  if (!id) return jsonErr('id is required')

  if (section === 'topics') {
    const item = await prisma.fb_topics.update({
      where: { id },
      data: {
        ...(body.topic_name !== undefined && { topic_name: String(body.topic_name) }),
        ...(body.status !== undefined && { status: Number(body.status) }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Topic updated' })
  }

  if (section === 'videos' || section === 'reversals' || section === 'support') {
    const item = await prisma.fb_video_requests.update({
      where: { id },
      data: {
        ...(body.current_status !== undefined && { current_status: body.current_status }),
        ...(body.fb_link !== undefined && { fb_link: body.fb_link }),
        ...(body.instagram_link !== undefined && { instagram_link: body.instagram_link }),
        ...(body.comment !== undefined && { comment: body.comment }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Video request updated' })
  }

  return jsonErr(`PATCH not supported for ${section}`, 405)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division'])
  if (error) return error
  const { section } = await params
  const id = Number(new URL(req.url).searchParams.get('id'))
  if (!id) return jsonErr('id query parameter is required')

  if (section === 'topics') {
    await prisma.fb_topics.update({ where: { id }, data: { deleted_at: new Date() } })
    return jsonOk({ message: 'Topic deleted' })
  }
  if (section === 'videos') {
    await prisma.fb_video_requests.update({ where: { id }, data: { deleted_at: new Date() } })
    return jsonOk({ message: 'Video request deleted' })
  }
  return jsonErr(`DELETE not supported for ${section}`, 405)
}
