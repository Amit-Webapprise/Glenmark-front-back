import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ resource: string }> }
) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { resource } = await params
  const { page, limit, skip, search } = parseQuery(req, session)

  switch (resource) {
    case 'brands': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) where.brand_name = { contains: search }
      const [items, total] = await Promise.all([
        prisma.brand_master.findMany({ where, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.brand_master.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'divisions': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) {
        where.OR = [{ division_name: { contains: search } }, { division_code: { contains: search } }]
      }
      const [items, total] = await Promise.all([
        prisma.divisions.findMany({ where, orderBy: { division_name: 'asc' }, skip, take: limit }),
        prisma.divisions.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'clusters': {
      const items = await prisma.clusters.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } })
      return jsonOk({ items })
    }
    case 'designations': {
      const items = await prisma.designations.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } })
      return jsonOk({ items })
    }
    case 'territory-override': {
      const [items, total] = await Promise.all([
        prisma.territory_override_mappings.findMany({
          where: { deleted_at: null },
          orderBy: { id: 'desc' },
          skip,
          take: limit,
        }),
        prisma.territory_override_mappings.count({ where: { deleted_at: null } }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'states': {
      const where: Record<string, unknown> = {}
      if (search) where.state_name = { contains: search }
      const [items, total] = await Promise.all([
        prisma.states.findMany({ where, orderBy: { state_name: 'asc' }, skip, take: limit }),
        prisma.states.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'cities': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) where.city_name = { contains: search }
      const [items, total] = await Promise.all([
        prisma.city_master.findMany({ where, orderBy: { city_name: 'asc' }, skip, take: limit }),
        prisma.city_master.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'specialities': {
      const where: Record<string, unknown> = { deleted_at: null }
      if (search) where.speciality_name = { contains: search }
      const [items, total] = await Promise.all([
        prisma.speciality_master.findMany({ where, orderBy: { speciality_name: 'asc' }, skip, take: limit }),
        prisma.speciality_master.count({ where }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'mci-webinar': {
      const [items, total] = await Promise.all([
        prisma.mci_webinar_masters.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' }, skip, take: limit }),
        prisma.mci_webinar_masters.count({ where: { deleted_at: null } }),
      ])
      return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
    }
    case 'webinar-date-restriction': {
      const items = await prisma.webinar_date_restrictions.findMany({
        where: { deleted_at: null },
        orderBy: { restricted_date: 'desc' },
      })
      return jsonOk({ items })
    }
    case 'youtube-channels': {
      const items = await prisma.youtube_channels.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } })
      return jsonOk({ items })
    }
    case 'hashtags': {
      const items = await prisma.hashtags.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } })
      return jsonOk({ items })
    }
    case 'page-master': {
      const items = await prisma.page_master.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } })
      return jsonOk({ items })
    }
    case 'fb-accounts': {
      const [masterAccounts, tokenAccounts] = await Promise.all([
        prisma.master_fb_accounts.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' } }),
        prisma.facebook_account_token_master.findMany({ orderBy: { id: 'desc' }, take: 50 }),
      ])
      return jsonOk({ masterAccounts, tokenAccounts })
    }
    case 'fireai-settings': {
      const items = await prisma.fireai_settings.findMany({ orderBy: { id: 'desc' } })
      return jsonOk({ items })
    }
    case 'logs': {
      const [loginLogs, consentLogs, adsLogs, stuckLogs] = await Promise.all([
        prisma.portal_login_logs.findMany({ orderBy: { id: 'desc' }, take: 25 }),
        prisma.consent_audit_logs.findMany({ orderBy: { id: 'desc' }, take: 25 }),
        prisma.facebook_ads_disable_log.findMany({ orderBy: { id: 'desc' }, take: 25 }),
        prisma.stuck_job_notification_logs.findMany({ orderBy: { id: 'desc' }, take: 25 }),
      ])
      return jsonOk({ loginLogs, consentLogs, adsLogs, stuckLogs })
    }
    default:
      return jsonErr(`Unknown master resource: ${resource}`, 404)
  }
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ resource: string }> }
) {
  const { error, session } = await requireApiAuth(['Admin', 'Division'])
  if (error || !session) return error!

  const { resource } = await params
  const body = await req.json()

  if (resource === 'brands') {
    if (!body.brand_name) return jsonErr('brand_name is required')
    const item = await prisma.brand_master.create({
      data: {
        brand_name: String(body.brand_name).trim(),
        division_id: body.division_ids || [String(session.divisionId || 1)],
        is_lrp_brand: Number(body.is_lrp_brand || 0),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Brand created' }, 201)
  }

  if (resource === 'hashtags') {
    if (!body.hashtag) return jsonErr('hashtag is required')
    const item = await prisma.hashtags.create({
      data: {
        hashtag: String(body.hashtag).trim(),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Hashtag created' }, 201)
  }

  if (resource === 'youtube-channels') {
    if (!body.channel_name) return jsonErr('channel_name is required')
    const item = await prisma.youtube_channels.create({
      data: {
        channel_name: String(body.channel_name).trim(),
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'YouTube channel added' }, 201)
  }

  if (resource === 'specialities') {
    if (!body.speciality_name) return jsonErr('speciality_name is required')
    const item = await prisma.speciality_master.create({
      data: {
        speciality_name: String(body.speciality_name).trim(),
        speciality_code: body.speciality_code || null,
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Speciality created' }, 201)
  }

  return jsonErr(`POST not implemented for master resource: ${resource}`, 400)
}
