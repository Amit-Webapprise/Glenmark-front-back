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
        prisma.facebook_account_token_master.findMany({ where: { deleted_at: null }, orderBy: { id: 'desc' }, take: 50 }),
      ])
      return jsonOk({ masterAccounts, tokenAccounts })
    }
    case '2fa-emails': {
      const items = await prisma.master_two_factor_emails.findMany({
        where: { deleted_at: null },
        orderBy: { id: 'desc' },
      })
      return jsonOk({ items })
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

  if (resource === 'divisions') {
    if (!body.division_name || !body.division_code) {
      return jsonErr('division_name and division_code are required')
    }
    const item = await prisma.divisions.create({
      data: {
        cluster_id: Number(body.cluster_id || 1),
        division_name: String(body.division_name).trim(),
        division_code: String(body.division_code).trim(),
        abbreviation: body.abbreviation || null,
        team_tag: body.team_tag === 'Webapprise' ? 'Webapprise' : 'Virinchi',
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Division created' }, 201)
  }

  if (resource === 'clusters') {
    if (!body.cluster_name) return jsonErr('cluster_name is required')
    const item = await prisma.clusters.create({
      data: { cluster_name: String(body.cluster_name).trim(), status: 1, created_at: new Date() },
    })
    return jsonOk({ item, message: 'Cluster created' }, 201)
  }

  if (resource === 'designations') {
    if (!body.designation_name) return jsonErr('designation_name is required')
    const item = await prisma.designations.create({
      data: { designation_name: String(body.designation_name).trim(), status: 1, created_at: new Date() },
    })
    return jsonOk({ item, message: 'Designation created' }, 201)
  }

  if (resource === 'states') {
    if (!body.state_name) return jsonErr('state_name is required')
    const item = await prisma.states.create({
      data: { state_name: String(body.state_name).trim(), alias: body.alias || null, status: 1, created_at: new Date() },
    })
    return jsonOk({ item, message: 'State created' }, 201)
  }

  if (resource === 'cities') {
    if (!body.city_name || !body.state_id) return jsonErr('city_name and state_id are required')
    const item = await prisma.city_master.create({
      data: { state_id: BigInt(body.state_id), city_name: String(body.city_name).trim(), status: 1, created_at: new Date() },
    })
    return jsonOk({ item, message: 'City created' }, 201)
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

  if (resource === 'mci-webinar') {
    if (!body.webinar_id) return jsonErr('webinar_id is required')
    const item = await prisma.mci_webinar_masters.create({
      data: { webinar_id: String(body.webinar_id), status: 1, created_at: new Date() },
    })
    return jsonOk({ item, message: 'MCI webinar master created' }, 201)
  }

  if (resource === 'webinar-date-restriction') {
    if (!body.restricted_date) return jsonErr('restricted_date is required')
    const item = await prisma.webinar_date_restrictions.create({
      data: {
        restricted_date: new Date(body.restricted_date),
        reason: body.reason || null,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Date restriction added' }, 201)
  }

  if (resource === 'youtube-channels') {
    if (!body.channel_name) return jsonErr('channel_name is required')
    const item = await prisma.youtube_channels.create({
      data: { channel_name: String(body.channel_name).trim(), status: 1, created_at: new Date() },
    })
    return jsonOk({ item, message: 'YouTube channel added' }, 201)
  }

  if (resource === 'hashtags') {
    if (!body.hashtag) return jsonErr('hashtag is required')
    const item = await prisma.hashtags.create({
      data: {
        hashtag: String(body.hashtag).trim(),
        other_team_name: body.other_team_name || null,
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Hashtag created' }, 201)
  }

  if (resource === 'page-master') {
    if (!body.page_name || !body.facebook_page_id) {
      return jsonErr('page_name and facebook_page_id are required')
    }
    const item = await prisma.page_master.create({
      data: {
        page_name: String(body.page_name).trim(),
        facebook_page_id: String(body.facebook_page_id).trim(),
        instagram_business_id: body.instagram_business_id || null,
        page_url: body.page_url || null,
        caption: body.caption || null,
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'Page master created' }, 201)
  }

  if (resource === '2fa-emails') {
    if (!body.email) return jsonErr('email is required')
    const item = await prisma.master_two_factor_emails.create({
      data: { email: String(body.email).trim(), status: 1, created_at: new Date() },
    })
    return jsonOk({ item, message: '2FA email added' }, 201)
  }

  if (resource === 'fireai-settings') {
    if (!body.name) return jsonErr('name is required')
    const item = await prisma.fireai_settings.create({
      data: {
        name: String(body.name).trim(),
        base_url: body.base_url || null,
        embed_url: body.embed_url || null,
        role_name: body.role_name || 'Store Analyst',
        status: 1,
        created_at: new Date(),
      },
    })
    return jsonOk({ item, message: 'FireAI setting saved' }, 201)
  }

  return jsonErr(`POST not implemented for master resource: ${resource}`, 400)
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ resource: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division'])
  if (error) return error
  const { resource } = await params
  const body = await req.json()
  if (!body.id) return jsonErr('id is required')

  const statusVal = body.status !== undefined ? Number(body.status) : undefined
  const now = new Date()

  if (resource === 'brands') {
    const item = await prisma.brand_master.update({
      where: { id: Number(body.id) },
      data: { ...(statusVal !== undefined && { status: statusVal }), updated_at: now },
    })
    return jsonOk({ item, message: 'Brand updated' })
  }
  if (resource === 'divisions') {
    const item = await prisma.divisions.update({
      where: { id: Number(body.id) },
      data: { ...(statusVal !== undefined && { status: statusVal }), updated_at: now },
    })
    return jsonOk({ item, message: 'Division updated' })
  }
  if (resource === 'specialities') {
    const item = await prisma.speciality_master.update({
      where: { id: Number(body.id) },
      data: { ...(statusVal !== undefined && { status: statusVal }), updated_at: now },
    })
    return jsonOk({ item, message: 'Speciality updated' })
  }
  if (resource === 'page-master') {
    const item = await prisma.page_master.update({
      where: { id: Number(body.id) },
      data: { ...(statusVal !== undefined && { status: statusVal }), updated_at: now },
    })
    return jsonOk({ item, message: 'Page updated' })
  }
  if (resource === '2fa-emails') {
    const item = await prisma.master_two_factor_emails.update({
      where: { id: BigInt(body.id) },
      data: { ...(statusVal !== undefined && { status: statusVal }), updated_at: now },
    })
    return jsonOk({ item, message: '2FA email updated' })
  }

  return jsonErr(`PATCH not implemented for ${resource}`, 405)
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ resource: string }> }
) {
  const { error } = await requireApiAuth(['Admin', 'Division'])
  if (error) return error
  const { resource } = await params
  const id = new URL(req.url).searchParams.get('id')
  if (!id) return jsonErr('id query parameter is required')
  const now = new Date()

  if (resource === 'brands') {
    await prisma.brand_master.update({ where: { id: Number(id) }, data: { deleted_at: now } })
  } else if (resource === 'clusters') {
    await prisma.clusters.update({ where: { id: Number(id) }, data: { deleted_at: now } })
  } else if (resource === 'designations') {
    await prisma.designations.update({ where: { id: Number(id) }, data: { deleted_at: now } })
  } else if (resource === 'specialities') {
    await prisma.speciality_master.update({ where: { id: Number(id) }, data: { deleted_at: now } })
  } else if (resource === 'youtube-channels') {
    await prisma.youtube_channels.update({ where: { id: Number(id) }, data: { deleted_at: now } })
  } else if (resource === 'hashtags') {
    await prisma.hashtags.update({ where: { id: Number(id) }, data: { deleted_at: now } })
  } else if (resource === 'page-master') {
    await prisma.page_master.update({ where: { id: Number(id) }, data: { deleted_at: now } })
  } else if (resource === 'webinar-date-restriction') {
    await prisma.webinar_date_restrictions.update({ where: { id: Number(id) }, data: { deleted_at: now } })
  } else if (resource === '2fa-emails') {
    await prisma.master_two_factor_emails.update({ where: { id: BigInt(id) }, data: { deleted_at: now } })
  } else {
    return jsonErr(`DELETE not implemented for ${resource}`, 405)
  }

  return jsonOk({ message: 'Record deleted' })
}
