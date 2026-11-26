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
    case 'published':
    case 'manage': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (section === 'published') where.content_request_status = 'Published'
      else if (status && status !== 'all') where.content_request_status = status
      if (search) {
        where.OR = [
          { content_title: { contains: search } },
          { content_id: { contains: search } },
          { pyc_code: { contains: search } },
        ]
      }
      const [items, total, brands, types] = await Promise.all([
        prisma.content_request.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.content_request.count({ where }),
        prisma.brand_master.findMany({ where: { deleted_at: null }, select: { id: true, brand_name: true } }),
        prisma.content_type_master.findMany({ where: { deleted_at: null }, select: { id: true, content_type_name: true } }),
      ])
      const brandMap = new Map(brands.map((b) => [b.id, b.brand_name]))
      const typeMap = new Map(types.map((t) => [t.id, t.content_type_name]))

      return jsonOk({
        items: items.map((c) => ({
          ...c,
          brandName: brandMap.get(c.brand_id) || '-',
          contentTypeName: typeMap.get(c.content_type_id) || '-',
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    }
    case 'vendors': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) {
        where.OR = [{ name: { contains: search } }, { company_name: { contains: search } }]
      }
      const [items, total] = await Promise.all([
        prisma.vendors.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
          select: {
            id: true,
            company_name: true,
            user_name: true,
            name: true,
            email: true,
            status: true,
            created_at: true,
          },
        }),
        prisma.vendors.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    default:
      return jsonErr(`Unknown content-repository section: ${section}`, 404)
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division', 'Vendor'])
  if (error || !session) return error!

  const { section } = await params
  const body = await req.json()

  if (section === 'manage' && body.id && body.content_request_status) {
    const item = await prisma.content_request.update({
      where: { id: Number(body.id) },
      data: {
        content_request_status: body.content_request_status,
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Content status updated' })
  }

  return jsonErr(`Unsupported action for ${section}`, 400)
}
