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
    case 'queries': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (session.role === 'Field') where.user_id = session.userId
      if (status && status !== 'all' && !Number.isNaN(Number(status))) {
        where.qms_request_status = Number(status)
      }
      if (search) {
        where.OR = [
          { query_ticket_id: { contains: search } },
          { qms_other_title: { contains: search } },
        ]
      }
      const [items, total] = await Promise.all([
        prisma.qms_other_query_request.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.qms_other_query_request.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'categories': {
      const [types, categories, subCategories, assets] = await Promise.all([
        prisma.qms_types_master.findMany({ where: { deleted_at: null }, orderBy: { display_order: 'asc' } }),
        prisma.qms_category.findMany({ where: { deleted_at: null }, orderBy: { display_order: 'asc' } }),
        prisma.qms_sub_category.findMany({ where: { deleted_at: null }, orderBy: { display_order: 'asc' } }),
        prisma.qms_assets.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' }, take: 50 }),
      ])
      return jsonOk({ types, categories, subCategories, assets })
    }
    case 'chat': {
      const types = await prisma.qms_types_master.findMany({
        where: { deleted_at: null, status: 1 },
        orderBy: { display_order: 'asc' },
      })
      const categories = await prisma.qms_category.findMany({
        where: { deleted_at: null, status: 1 },
        orderBy: { display_order: 'asc' },
      })
      const subCategories = await prisma.qms_sub_category.findMany({
        where: { deleted_at: null, status: 1 },
        orderBy: { display_order: 'asc' },
      })
      const myQueries = await prisma.qms_other_query_request.findMany({
        where: { deleted_at: null, user_id: session.userId },
        orderBy: { id: 'desc' },
        take: 15,
      })
      return jsonOk({ types, categories, subCategories, myQueries })
    }
    default:
      return jsonErr(`Unknown QMS section: ${section}`, 404)
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { section } = await params
  const body = await req.json()

  if (section === 'queries' && body.id && body.qms_request_status !== undefined) {
    const item = await prisma.qms_other_query_request.update({
      where: { id: BigInt(body.id) },
      data: {
        qms_request_status: Number(body.qms_request_status),
        resolved_comment: body.resolved_comment || undefined,
        resolved_by: session.userId,
        resolved_at: Number(body.qms_request_status) === 4 ? new Date() : undefined,
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Query status updated' })
  }

  if (section === 'chat' || section === 'queries') {
    if (!body.qms_other_title || !body.qms_category_id) {
      return jsonErr('Title and category are required')
    }
    const ticketId = `QMS-${Date.now().toString().slice(-8)}`
    const timeline = await prisma.qms_user_query_timeline.create({
      data: {
        qms_session_id: `sess-${Date.now()}-${session.userId}`,
        user_id: session.userId,
        qms_type_id: body.qms_type_id ? Number(body.qms_type_id) : null,
        qms_category_id: Number(body.qms_category_id),
        qms_sub_category_id: body.qms_sub_category_id ? Number(body.qms_sub_category_id) : null,
        created_at: new Date(),
      },
    })
    const item = await prisma.qms_other_query_request.create({
      data: {
        user_id: session.userId,
        qms_user_query_timeline_id: timeline.id,
        division_id: Number(body.division_id || session.divisionId || 1),
        qms_type_id: body.qms_type_id ? Number(body.qms_type_id) : null,
        qms_category_id: Number(body.qms_category_id),
        qms_sub_category_id: body.qms_sub_category_id ? Number(body.qms_sub_category_id) : null,
        qms_other_query_request_type: Number(body.qms_other_query_request_type || 1),
        query_ticket_id: ticketId,
        qms_other_title: String(body.qms_other_title).trim(),
        qms_other_description: body.qms_other_description || null,
        qms_request_status: 0,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Query submitted' }, 201)
  }

  if (section === 'categories') {
    if (!body.category_name || !body.qms_type_id) {
      return jsonErr('category_name and qms_type_id are required')
    }
    const item = await prisma.qms_category.create({
      data: {
        qms_type_id: Number(body.qms_type_id),
        category_name: String(body.category_name).trim(),
        display_order: Number(body.display_order || 1),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'QMS category created' }, 201)
  }

  return jsonErr(`Unsupported action for ${section}`, 400)
}
