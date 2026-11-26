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
        prisma.fb_video_requests.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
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
        prisma.import_views_logs.findMany({
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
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

  if (section === 'videos' && body.id && body.current_status) {
    const item = await prisma.fb_video_requests.update({
      where: { id: Number(body.id) },
      data: {
        current_status: body.current_status,
        fb_link: body.fb_link !== undefined ? body.fb_link : undefined,
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Video request status updated' })
  }

  return jsonErr(`Unsupported action for ${section}`, 400)
}
