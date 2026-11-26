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
    case 'list': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.activity_name = { contains: search }

      const [items, total, mediaRows] = await Promise.all([
        prisma.activities.findMany({
          where,
          orderBy: [{ priority: 'asc' }, { id: 'desc' }],
          skip,
          take: limit,
        }),
        prisma.activities.count({ where }),
        prisma.activity_media.groupBy({
          by: ['activity_id'],
          where: { deleted_at: null },
          _count: { _all: true },
        }),
      ])
      const mediaCountMap = new Map(mediaRows.map((m) => [m.activity_id, m._count._all]))
      return jsonOk({
        items: items.map((a) => ({ ...a, mediaCount: mediaCountMap.get(a.id) || 0 })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    }
    case 'analytics': {
      const [items, total] = await Promise.all([
        prisma.activity_analytics.findMany({
          where: { deleted_at: null },
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.activity_analytics.count({ where: { deleted_at: null } }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'fso-templates': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.fso_template_name = { contains: search }

      const [items, total] = await Promise.all([
        prisma.fso_template.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.fso_template.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    default:
      return jsonErr(`Unknown posters section: ${section}`, 404)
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

  if (section === 'list') {
    if (!body.activity_name) return jsonErr('activity_name is required')
    const item = await prisma.activities.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        activity_name: String(body.activity_name).trim(),
        tag_name: body.tag_name || null,
        priority: Number(body.priority || 1),
        created_by: session.userId,
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Poster activity created' }, 201)
  }

  if (section === 'fso-templates') {
    if (!body.fso_template_name || !body.message) {
      return jsonErr('fso_template_name and message are required')
    }
    const item = await prisma.fso_template.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        media_type: Number(body.media_type || 0),
        fso_template_name: String(body.fso_template_name).trim(),
        message: String(body.message),
        created_by: session.userId,
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'FSO template created' }, 201)
  }

  return jsonErr(`Unsupported action for ${section}`, 400)
}
