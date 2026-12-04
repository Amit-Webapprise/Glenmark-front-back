import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { hashPassword, requireApiAuth } from '@/lib/auth'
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

  if (section === 'manage') {
    if (body.id && body.content_request_status) {
      const item = await prisma.content_request.update({
        where: { id: Number(body.id) },
        data: {
          content_request_status: body.content_request_status,
          ...(body.content_request_status === 'Published' ? { published_date: new Date() } : {}),
          updated_at: new Date(),
        },
      })
      return jsonOk({ item, message: 'Content status updated' })
    }

    if (!body.content_title || !body.brand_id || !body.content_type_id) {
      return jsonErr('content_title, brand_id, and content_type_id are required')
    }
    const item = await prisma.content_request.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        brand_id: Number(body.brand_id),
        content_type_id: Number(body.content_type_id),
        content_title: String(body.content_title).trim(),
        content_id: body.content_id || `CNT-${Date.now().toString().slice(-8)}`,
        content_file_draft: String(body.content_file_draft || 'draft.pdf'),
        pyc_code: body.pyc_code || null,
        created_by: session.userId,
        content_request_status: 'MedicalApprovalPending',
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Content request submitted' }, 201)
  }

  if (section === 'vendors') {
    if (!body.company_name || !body.user_name || !body.name || !body.email) {
      return jsonErr('company_name, user_name, name, and email are required')
    }
    const password = await hashPassword(String(body.password || 'Vendor@123'))
    const item = await prisma.vendors.create({
      data: {
        company_name: String(body.company_name).trim(),
        user_name: String(body.user_name).trim(),
        name: String(body.name).trim(),
        email: String(body.email).trim(),
        password,
        status: 1,
        created_at: new Date(),
      },
      select: { id: true, company_name: true, user_name: true, name: true, email: true, status: true },
    })
    return jsonOk({ item, message: 'Vendor created' }, 201)
  }

  return jsonErr(`Unsupported action for ${section}`, 400)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division', 'Vendor'])
  if (error) return error
  const { section } = await params
  const body = await req.json()
  const id = Number(body.id)
  if (!id) return jsonErr('id is required')

  if (section === 'manage') {
    const item = await prisma.content_request.update({
      where: { id },
      data: {
        ...(body.content_request_status !== undefined && {
          content_request_status: body.content_request_status,
        }),
        ...(body.content_file_final !== undefined && { content_file_final: body.content_file_final }),
        ...(body.pyc_code !== undefined && { pyc_code: body.pyc_code }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Content request updated' })
  }

  if (section === 'vendors') {
    const item = await prisma.vendors.update({
      where: { id },
      data: {
        ...(body.status !== undefined && { status: Number(body.status) }),
        ...(body.name !== undefined && { name: String(body.name) }),
        ...(body.company_name !== undefined && { company_name: String(body.company_name) }),
        updated_at: new Date(),
      },
      select: { id: true, company_name: true, user_name: true, name: true, email: true, status: true },
    })
    return jsonOk({ item, message: 'Vendor updated' })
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

  if (section === 'manage' || section === 'published') {
    await prisma.content_request.update({ where: { id }, data: { deleted_at: new Date() } })
  } else if (section === 'vendors') {
    await prisma.vendors.update({ where: { id }, data: { deleted_at: new Date() } })
  } else {
    return jsonErr(`DELETE not supported for ${section}`, 405)
  }
  return jsonOk({ message: 'Record deleted' })
}
