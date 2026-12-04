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
    const where: Record<string, unknown> = {}
    if (divisionId > 0) where.division_id = divisionId
    if (search) {
      where.OR = [{ email: { contains: search } }, { mobile_no: { contains: search } }]
    }
    const [items, total] = await Promise.all([
      prisma.pmt_mm_users.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
      prisma.pmt_mm_users.count({ where }),
    ])
    return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
  }

  if (section === 'roles') {
    const [roles, permissions, roleHasPermissions] = await Promise.all([
      prisma.roles.findMany({ orderBy: { id: 'asc' } }),
      prisma.permissions.findMany({ orderBy: { order: 'asc' } }),
      prisma.role_has_permissions.findMany(),
    ])
    return jsonOk({ roles, permissions, roleHasPermissions })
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

  if (section === 'pmt-mm') {
    if (!body.user_id || !body.email) return jsonErr('user_id and email are required')
    const item = await prisma.pmt_mm_users.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        user_id: Number(body.user_id),
        email: String(body.email).trim(),
        mobile_no: body.mobile_no ? String(body.mobile_no).trim() : null,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'PMT/MM user added' }, 201)
  }

  if (section === 'roles') {
    if (body.action === 'sync-permissions' && body.role_id && Array.isArray(body.permission_ids)) {
      const roleId = BigInt(body.role_id)
      const permIds = (body.permission_ids as Array<number | string>).map((p) => BigInt(p))
      await prisma.$transaction([
        prisma.role_has_permissions.deleteMany({ where: { role_id: roleId } }),
        ...(permIds.length > 0
          ? [
              prisma.role_has_permissions.createMany({
                data: permIds.map((pid) => ({ role_id: roleId, permission_id: pid })),
              }),
            ]
          : []),
      ])
      return jsonOk({ message: 'Role permissions synced' })
    }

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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division'])
  if (error) return error
  const { section } = await params
  const body = await req.json()
  if (!body.id) return jsonErr('id is required')

  if (section === 'ho' || section === 'field' || section === 'staff') {
    const updateData: Record<string, unknown> = { updated_at: new Date() }
    if (body.status !== undefined) updateData.status = Number(body.status)
    if (body.emp_name !== undefined) updateData.emp_name = String(body.emp_name)
    if (body.email !== undefined) updateData.email = String(body.email)
    if (body.mobile_no !== undefined) updateData.mobile_no = String(body.mobile_no)
    if (body.password) updateData.password = await hashPassword(String(body.password))

    const item = await prisma.users.update({
      where: { id: Number(body.id) },
      data: updateData,
      select: { id: true, user_name: true, emp_name: true, role: true, status: true },
    })
    return jsonOk({ item, message: 'User updated' })
  }

  return jsonErr(`PATCH not supported for ${section}`, 405)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error } = await requireApiAuth(['Admin'])
  if (error) return error
  const { section } = await params
  const id = new URL(req.url).searchParams.get('id')
  if (!id) return jsonErr('id query parameter is required')

  if (section === 'ho' || section === 'field' || section === 'staff') {
    await prisma.users.update({ where: { id: Number(id) }, data: { deleted_at: new Date(), status: 0 } })
  } else if (section === 'pmt-mm') {
    await prisma.pmt_mm_users.delete({ where: { id: Number(id) } })
  } else {
    return jsonErr(`DELETE not supported for ${section}`, 405)
  }
  return jsonOk({ message: 'Record deleted' })
}
