import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { hashPassword, requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division'])
  if (error || !session) return error!

  const { section } = await params
  const { page, limit, skip, search, divisionId } = parseQuery(req, session)

  const roleMap: Record<string, 'Division' | 'Field' | 'Support'> = {
    ho: 'Division',
    field: 'Field',
    staff: 'Support',
  }

  if (section in roleMap) {
    const where: Record<string, unknown> = { deleted_at: null, role: roleMap[section] }
    if (divisionId > 0 && section !== 'staff') where.division_id = divisionId
    if (search) {
      where.OR = [
        { emp_name: { contains: search } },
        { user_name: { contains: search } },
        { emp_code: { contains: search } },
        { position_code: { contains: search } },
      ]
    }
    const [items, total] = await Promise.all([
      prisma.users.findMany({
        where,
        orderBy: { id: 'desc' },
        skip,
        take: limit,
        select: {
          id: true,
          division_id: true,
          user_name: true,
          emp_name: true,
          emp_code: true,
          position_code: true,
          email: true,
          mobile_no: true,
          short_designation: true,
          state: true,
          zone: true,
          role: true,
          team_tag: true,
          status: true,
          created_at: true,
        },
      }),
      prisma.users.count({ where }),
    ])
    return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
  }

  if (section === 'pmt-mm') {
    const where: Record<string, unknown> = { deleted_at: null }
    if (search) {
      where.OR = [{ name: { contains: search } }, { email: { contains: search } }]
    }
    const [items, total] = await Promise.all([
      prisma.pmt_mm_users.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
      prisma.pmt_mm_users.count({ where }),
    ])
    return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
  }

  if (section === 'roles') {
    const [roles, permissions] = await Promise.all([
      prisma.roles.findMany({ orderBy: { id: 'asc' } }),
      prisma.permissions.findMany({ orderBy: { order: 'asc' } }),
    ])
    return jsonOk({ roles, permissions })
  }

  return jsonErr(`Unknown users section: ${section}`, 404)
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division'])
  if (error || !session) return error!

  const { section } = await params
  const body = await req.json()

  if (section === 'ho' || section === 'field' || section === 'staff') {
    if (!body.user_name || !body.emp_name) {
      return jsonErr('user_name and emp_name are required')
    }
    const role = section === 'ho' ? 'Division' : section === 'field' ? 'Field' : 'Support'
    const password = await hashPassword(String(body.password || body.emp_code || 'Glenmark@123'))
    const item = await prisma.users.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 0),
        user_name: String(body.user_name).trim(),
        email: body.email || String(body.user_name).trim(),
        emp_name: String(body.emp_name).trim(),
        emp_code: body.emp_code || null,
        position_code: body.position_code || null,
        mobile_no: body.mobile_no || null,
        short_designation: body.short_designation || null,
        role,
        password,
        status: 1,
        created_at: new Date(),
      },
      select: { id: true, user_name: true, emp_name: true, role: true, status: true },
    })
    return jsonOk({ item, message: `${role} user created` }, 201)
  }

  if (section === 'roles') {
    if (!body.name) return jsonErr('Role name is required')
    const item = await prisma.roles.create({
      data: {
        name: String(body.name).trim(),
        guard_name: 'web',
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Role created' }, 201)
  }

  return jsonErr(`POST not supported for ${section}`, 405)
}
