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
    case 'activities': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (status && status !== 'all') where.activity_status = status
      if (search) {
        where.OR = [
          { activity_unique_id: { contains: search } },
          { activity_remarks: { contains: search } },
        ]
      }
      const [items, total, setups, divisions] = await Promise.all([
        prisma.marketing_activity_assign.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.marketing_activity_assign.count({ where }),
        prisma.marketing_activity_setup.findMany({
          where: { deleted_at: null },
          select: { id: true, activity_name: true, target_budget: true },
        }),
        prisma.divisions.findMany({
          where: { deleted_at: null },
          select: { id: true, division_name: true },
        }),
      ])
      const setupMap = new Map(setups.map((s) => [s.id, s]))
      const divMap = new Map(divisions.map((d) => [d.id, d.division_name]))

      return jsonOk({
        items: items.map((a) => ({
          ...a,
          activityName: setupMap.get(a.activity_setup_id)?.activity_name || a.activity_unique_id,
          targetBudget: setupMap.get(a.activity_setup_id)?.target_budget || 0,
          divisionName: divMap.get(a.division_id) || `Division #${a.division_id}`,
        })),
        pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
      })
    }
    case 'my-tasks': {
      const where: Record<string, unknown> = { deleted_at: null, created_by: session.userId }
      if (divisionId > 0) where.division_id = divisionId
      const [items, total] = await Promise.all([
        prisma.marketing_activity_assign.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.marketing_activity_assign.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'library': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.activity_name = { contains: search }
      const [items, total] = await Promise.all([
        prisma.marketing_activity_setup.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.marketing_activity_setup.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'categories': {
      const [categories, subCategories] = await Promise.all([
        prisma.marketing_activity_categories.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } }),
        prisma.marketing_activity_sub_categories.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } }),
      ])
      return jsonOk({ categories, subCategories })
    }
    case 'configurations': {
      const items = await prisma.marketing_activity_configurations.findMany({
        where: { deleted_at: null },
        orderBy: [{ year: 'desc' }, { month_id: 'desc' }],
        take: 50,
      })
      return jsonOk({ items })
    }
    case 'oma-approval': {
      const [items, total] = await Promise.all([
        prisma.import_oma_approval_log.findMany({ orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.import_oma_approval_log.count(),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'analytics': {
      const whereDiv = divisionId > 0 ? { division_id: divisionId } : {}
      const [byStatus, expenseAgg] = await Promise.all([
        prisma.marketing_activity_assign.groupBy({
          by: ['activity_status'],
          where: { deleted_at: null, ...whereDiv },
          _count: { _all: true },
        }),
        prisma.marketing_activity_assign_expenses.aggregate({
          _count: { _all: true },
          _sum: { expense_amount: true },
        }),
      ])
      return jsonOk({
        byStatus,
        totalExpenses: expenseAgg._count._all,
        totalExpenseAmount: Number(expenseAgg._sum.expense_amount || 0),
      })
    }
    default:
      return jsonErr(`Unknown marketing section: ${section}`, 404)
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

  if (section === 'categories') {
    if (!body.category_name) return jsonErr('category_name is required')
    const item = await prisma.marketing_activity_categories.create({
      data: {
        category_name: String(body.category_name).trim(),
        is_single_doctor_allocation: Number(body.is_single_doctor_allocation || 0),
        modual_type: Number(body.modual_type || 0),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Category created' }, 201)
  }

  if (section === 'sub-categories') {
    if (!body.sub_category_name || !body.category_id) {
      return jsonErr('sub_category_name and category_id are required')
    }
    const impact = body.impact === 'High' || body.impact === 'Low' ? body.impact : 'Medium'
    const item = await prisma.marketing_activity_sub_categories.create({
      data: {
        category_id: Number(body.category_id),
        sub_category_name: String(body.sub_category_name).trim(),
        impact,
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Sub-category created' }, 201)
  }

  if (section === 'configurations') {
    if (!body.month_id || !body.year) return jsonErr('month_id and year are required')
    const item = await prisma.marketing_activity_configurations.create({
      data: {
        month_id: Number(body.month_id),
        year: Number(body.year),
        planning_start_date_time: new Date(body.planning_start_date_time || Date.now()),
        planning_end_date_time: new Date(body.planning_end_date_time || Date.now()),
        execution_date_time: new Date(body.execution_date_time || Date.now()),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Configuration created' }, 201)
  }

  if (section === 'library') {
    if (!body.activity_name || !body.sub_category_id) {
      return jsonErr('activity_name and sub_category_id are required')
    }
    const item = await prisma.marketing_activity_setup.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        sub_category_id: Number(body.sub_category_id),
        activity_name: String(body.activity_name).trim(),
        activity_start_date: new Date(body.activity_start_date || Date.now()),
        activity_end_date: new Date(body.activity_end_date || Date.now()),
        target_budget: Number(body.target_budget || 0),
        is_p1_restrict: Boolean(body.is_p1_restrict),
        is_p1_p2_restrict: Number(body.is_p1_p2_restrict || 0),
        created_by: session.userId,
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Marketing activity setup created' }, 201)
  }

  if (section === 'activities') {
    if (body.action === 'add-expense' && body.activity_assign_id) {
      const exp = await prisma.marketing_activity_assign_expenses.create({
        data: {
          activity_assign_id: Number(body.activity_assign_id),
          expense_amount: Number(body.expense_amount || 0),
          remarks: body.remarks || null,
          created_by: session.userId,
          created_at: new Date(),
        },
      })
      return jsonOk({ item: exp, message: 'Expense recorded' }, 201)
    }

    if (!body.activity_setup_id) return jsonErr('activity_setup_id is required')
    const item = await prisma.marketing_activity_assign.create({
      data: {
        activity_setup_id: Number(body.activity_setup_id),
        division_id: Number(body.division_id || session.divisionId || 1),
        activity_unique_id: `MKT-${Date.now().toString().slice(-8)}`,
        activity_date: new Date(body.activity_date || Date.now()),
        activity_remarks: body.activity_remarks || null,
        activity_status: 'Draft',
        created_by: session.userId,
        created_by_position_code: session.positionCode,
        user_type: session.role === 'Field' ? 'Field' : 'Division',
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Marketing activity initiated' }, 201)
  }

  return jsonErr(`POST not supported for section: ${section}`, 405)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ section: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division', 'Field'])
  if (error || !session) return error!

  const { section } = await params
  const body = await req.json()
  const id = Number(body.id)
  if (!id) return jsonErr('id is required')

  if (section === 'activities') {
    const item = await prisma.marketing_activity_assign.update({
      where: { id },
      data: {
        ...(body.activity_status !== undefined && { activity_status: body.activity_status }),
        ...(body.activity_remarks !== undefined && { activity_remarks: body.activity_remarks }),
        ...(body.vRejectionReason !== undefined && { vRejectionReason: body.vRejectionReason }),
        updated_at: new Date(),
      },
    })
    await prisma.marketing_activity_assign_timeline
      .create({
        data: {
          activity_assign_id: item.id,
          user_id: session.userId,
          user_name: session.empName,
          user_role: session.role,
          remarks: body.activity_remarks || `Status -> ${body.activity_status || 'updated'}`,
          created_at: new Date(),
        },
      })
      .catch(() => {})
    return jsonOk({ item, message: 'Marketing activity updated' })
  }

  if (section === 'categories') {
    const item = await prisma.marketing_activity_categories.update({
      where: { id },
      data: {
        ...(body.category_name !== undefined && { category_name: String(body.category_name) }),
        ...(body.status !== undefined && { status: Number(body.status) }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Category updated' })
  }

  if (section === 'library') {
    const item = await prisma.marketing_activity_setup.update({
      where: { id },
      data: {
        ...(body.status !== undefined && { status: Number(body.status) }),
        ...(body.target_budget !== undefined && { target_budget: Number(body.target_budget) }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Activity setup updated' })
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

  const now = new Date()
  if (section === 'activities') {
    await prisma.marketing_activity_assign.update({ where: { id }, data: { deleted_at: now } })
  } else if (section === 'categories') {
    await prisma.marketing_activity_categories.update({ where: { id }, data: { deleted_at: now } })
  } else if (section === 'library') {
    await prisma.marketing_activity_setup.update({ where: { id }, data: { deleted_at: now } })
  } else {
    return jsonErr(`DELETE not supported for ${section}`, 405)
  }
  return jsonOk({ message: 'Record deleted' })
}
