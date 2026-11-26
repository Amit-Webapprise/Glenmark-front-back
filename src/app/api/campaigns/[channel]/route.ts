import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ channel: string }> }
) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { channel } = await params
  const { page, limit, skip, search, status, divisionId } = parseQuery(req, session)

  switch (channel) {
    case 'whatsapp-campaigns': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (status && status !== 'all') where.status = status
      if (search) where.campaign_name = { contains: search }

      const [items, total] = await Promise.all([
        prisma.wp_campaigns.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.wp_campaigns.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'whatsapp-templates': {
      const where: Record<string, unknown> = { template_type: 'wp' }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.campaign_template_name = { contains: search }

      const [items, total] = await Promise.all([
        prisma.templates.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.templates.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'whatsapp-engagement': {
      const [items, total] = await Promise.all([
        prisma.campaign_audiences_wp_data.findMany({
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.campaign_audiences_wp_data.count(),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'email-campaigns': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (divisionId > 0) where.division_id = divisionId
      if (status && status !== 'all') where.status = status
      if (search) where.campaign_name = { contains: search }

      const [items, total] = await Promise.all([
        prisma.email_campaigns.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.email_campaigns.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'email-templates': {
      const where: Record<string, unknown> = { template_type: 'mail' }
      if (divisionId > 0) where.division_id = divisionId
      if (search) where.campaign_template_name = { contains: search }

      const [items, total] = await Promise.all([
        prisma.templates.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.templates.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'email-logs': {
      const where: Record<string, unknown> = {}
      if (divisionId > 0) where.division_id = divisionId
      if (search) {
        where.OR = [{ to_email: { contains: search } }, { subject: { contains: search } }]
      }
      const [items, total] = await Promise.all([
        prisma.fb_mail_log.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.fb_mail_log.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    default:
      return jsonErr(`Unknown campaign channel: ${channel}`, 404)
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ channel: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division'])
  if (error || !session) return error!

  const { channel } = await params
  const body = await req.json()

  if (channel === 'whatsapp-campaigns') {
    if (!body.campaign_name) return jsonErr('campaign_name is required')
    const uid = `WP-${Date.now().toString().slice(-8)}`
    const item = await prisma.wp_campaigns.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        created_by: session.userId,
        campaign_name: String(body.campaign_name).trim(),
        campaign_uid: uid,
        status: 'draft',
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'WhatsApp campaign draft created' }, 201)
  }

  if (channel === 'email-campaigns') {
    if (!body.campaign_name) return jsonErr('campaign_name is required')
    const uid = `MAIL-${Date.now().toString().slice(-8)}`
    const item = await prisma.email_campaigns.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        campaign_name: String(body.campaign_name).trim(),
        campaign_uid: uid,
        source_email: body.source_email || null,
        created_by: session.userId,
        status: 'draft',
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Email campaign draft created' }, 201)
  }

  return jsonErr(`POST not supported for ${channel}`, 405)
}
