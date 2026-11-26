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
      if (search) {
        where.OR = [
          { doctor_name: { contains: search } },
          { uid: { contains: search } },
          { speciality: { contains: search } },
          { mobile_no: { contains: search } },
        ]
      }
      const [items, total] = await Promise.all([
        prisma.doctors.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.doctors.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'imports': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.file_name = { contains: search }

      const [items, total] = await Promise.all([
        prisma.renamedimport.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.renamedimport.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'landing-pages': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) {
        where.OR = [
          { doctor_name: { contains: search } },
          { uid: { contains: search } },
          { clinic_name: { contains: search } },
        ]
      }
      const [items, total] = await Promise.all([
        prisma.doctor_landing_page_uid.findMany({
          where,
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.doctor_landing_page_uid.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'registered-fso': {
      const where: Record<string, unknown> = { deleted_at: null, role: 'Field' }
      if (divisionId > 0) where.division_id = divisionId
      if (search) {
        where.OR = [
          { emp_name: { contains: search } },
          { emp_code: { contains: search } },
          { position_code: { contains: search } },
          { user_name: { contains: search } },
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
            emp_name: true,
            emp_code: true,
            user_name: true,
            position_code: true,
            short_designation: true,
            state: true,
            zone: true,
            headquarter: true,
            mobile_no: true,
            status: true,
          },
        }),
        prisma.users.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    default:
      return jsonErr(`Unknown doctors section: ${section}`, 404)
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
    if (!body.doctor_name || !body.sbu_code) {
      return jsonErr('doctor_name and sbu_code are required')
    }
    const item = await prisma.doctors.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        doctor_name: String(body.doctor_name).trim(),
        sbu_code: String(body.sbu_code).trim(),
        uid: body.uid || `DOC-${Date.now().toString().slice(-8)}`,
        speciality: body.speciality || null,
        qualification: body.qualification || null,
        city: body.city || null,
        state: body.state || null,
        email: body.email || null,
        mobile_no: body.mobile_no || null,
        position_code: body.position_code || session.positionCode,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Doctor added successfully' }, 201)
  }

  return jsonErr(`POST not supported for ${section}`, 405)
}
