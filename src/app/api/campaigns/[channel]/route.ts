import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'
import { dispatchTransactionalEmail, syncSesTemplate } from '@/lib/services/email'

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
        prisma.campaign_audiences_wp_data.findMany({ orderBy: { id: 'desc' }, skip, take: limit }),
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
      const where: Record<string, unknown> = { template_type: 'email' }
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
    if (body.action === 'run' && body.id) {
      const item = await prisma.wp_campaigns.update({
        where: { id: Number(body.id) },
        data: {
          status: body.scheduled_at ? 'scheduled' : 'pending',
          scheduled_at: body.scheduled_at ? new Date(body.scheduled_at) : null,
          updated_at: new Date(),
        },
      })
      return jsonOk({ item, message: 'WhatsApp campaign queued to run' })
    }

    if (body.action === 'add-audience' && body.id && Array.isArray(body.recipients)) {
      const rows = (body.recipients as Array<Record<string, unknown>>).map((r) => ({
        wp_campaign_id: Number(body.id),
        doctor_id: r.doctor_id ? Number(r.doctor_id) : null,
        wp_no: String(r.mobile || r.wp_no || ''),
        dynamic_template_data: (r.params || r) as object,
        send_status: 'pending',
        message_status: 'pending',
        created_at: new Date(),
      }))
      await prisma.campaign_audiences_wp_data.createMany({ data: rows })
      return jsonOk({ added: rows.length, message: 'Audience added' }, 201)
    }

    if (!body.campaign_name) return jsonErr('campaign_name is required')
    const uid = `WP-${Date.now().toString().slice(-8)}`
    const item = await prisma.wp_campaigns.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        template_id: body.template_id ? Number(body.template_id) : null,
        created_by: session.userId,
        campaign_name: String(body.campaign_name).trim(),
        campaign_uid: uid,
        status: body.scheduled_at ? 'scheduled' : 'draft',
        scheduled_at: body.scheduled_at ? new Date(body.scheduled_at) : null,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'WhatsApp campaign created' }, 201)
  }

  if (channel === 'whatsapp-templates' || channel === 'email-templates') {
    if (!body.campaign_template_name) return jsonErr('campaign_template_name is required')
    const isMail = channel === 'email-templates'
    const uid = `${isMail ? 'MAIL' : 'WP'}_TPL_${Date.now()}`
    const item = await prisma.templates.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        template_type: isMail ? 'email' : 'wp',
        campaign_template_name: String(body.campaign_template_name).trim(),
        template_uid: uid,
        subject_line: body.subject_line || null,
        content_text: body.content_text || null,
        template_status: 'draft',
        status: 'draft',
        created_at: new Date(),
      },
    })

    if (isMail && body.syncSes) {
      const sesSync = await syncSesTemplate({
        action: 'create',
        templateId: item.id,
        templateUid: uid,
        subjectLine: String(body.subject_line || body.campaign_template_name),
        htmlPart: String(body.content_text || '<p>Glenmark Live</p>'),
        userId: session.userId,
        userName: session.empName,
        userRole: session.role,
      })
      await prisma.templates.update({
        where: { id: item.id },
        data: {
          template_status: sesSync.success ? 'reviewed' : 'failed',
          status: sesSync.success ? 'active' : 'draft',
        },
      })
    }

    return jsonOk({ item, message: `${isMail ? 'Email' : 'WhatsApp'} template created` }, 201)
  }

  if (channel === 'email-campaigns') {
    if (body.action === 'send-test' && body.test_email) {
      const res = await dispatchTransactionalEmail({
        to: String(body.test_email),
        subject: String(body.subject || 'Glenmark Live Test Email'),
        htmlBody: String(body.html || '<p>Glenmark Live campaign test email.</p>'),
      })
      return res.success
        ? jsonOk({ message: `Test email dispatched to ${body.test_email}` })
        : jsonErr(res.error || 'Failed to dispatch test email', 502)
    }

    if (body.action === 'run' && body.id) {
      const item = await prisma.email_campaigns.update({
        where: { id: Number(body.id) },
        data: { status: 'pending', updated_at: new Date() },
      })
      return jsonOk({ item, message: 'Email campaign queued' })
    }

    if (!body.campaign_name) return jsonErr('campaign_name is required')
    const uid = `MAIL-${Date.now().toString().slice(-8)}`
    const item = await prisma.email_campaigns.create({
      data: {
        division_id: Number(body.division_id || session.divisionId || 1),
        template_id: body.template_id ? Number(body.template_id) : null,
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

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ channel: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division'])
  if (error) return error
  const { channel } = await params
  const body = await req.json()
  const id = Number(body.id)
  if (!id) return jsonErr('id is required')

  if (channel === 'whatsapp-campaigns') {
    const item = await prisma.wp_campaigns.update({
      where: { id },
      data: {
        ...(body.status !== undefined && { status: body.status }),
        ...(body.scheduled_at !== undefined && {
          scheduled_at: body.scheduled_at ? new Date(body.scheduled_at) : null,
        }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'WhatsApp campaign updated' })
  }

  if (channel === 'email-campaigns') {
    const item = await prisma.email_campaigns.update({
      where: { id },
      data: {
        ...(body.status !== undefined && { status: body.status }),
        updated_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Email campaign updated' })
  }

  return jsonErr(`PATCH not supported for ${channel}`, 405)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ channel: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division'])
  if (error) return error
  const { channel } = await params
  const id = Number(new URL(req.url).searchParams.get('id'))
  if (!id) return jsonErr('id query parameter is required')

  if (channel === 'whatsapp-campaigns') {
    await prisma.wp_campaigns.update({ where: { id }, data: { deleted_at: new Date() } })
  } else if (channel === 'email-campaigns') {
    await prisma.email_campaigns.update({ where: { id }, data: { deleted_at: new Date() } })
  } else if (channel === 'whatsapp-templates' || channel === 'email-templates') {
    await prisma.templates.update({ where: { id }, data: { status: 'deleted', updated_at: new Date() } })
  } else {
    return jsonErr(`DELETE not supported for ${channel}`, 405)
  }
  return jsonOk({ message: 'Record deleted' })
}
