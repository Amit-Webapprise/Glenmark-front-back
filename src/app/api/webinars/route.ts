import { NextRequest } from 'next/server'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonErr, jsonOk, parseQuery } from '@/lib/api-utils'

function extractBrandIds(webinarData: unknown): number[] {
  const wd =
    webinarData && typeof webinarData === 'object' && !Array.isArray(webinarData)
      ? (webinarData as Record<string, unknown>)
      : {}
  const rawIds = wd.brand_id
  const ids: number[] = []
  if (Array.isArray(rawIds)) {
    for (const item of rawIds) {
      if (typeof item === 'number' && Number.isFinite(item) && item > 0) {
        ids.push(item)
      } else {
        for (const part of String(item).split(',')) {
          const n = Number(part.trim())
          if (Number.isFinite(n) && n > 0) ids.push(n)
        }
      }
    }
  } else if (typeof rawIds === 'string' || typeof rawIds === 'number') {
    for (const part of String(rawIds).split(',')) {
      const n = Number(part.trim())
      if (Number.isFinite(n) && n > 0) ids.push(n)
    }
  }
  return Array.from(new Set(ids))
}

function formatDateBadge(d: Date | string | null | undefined): string {
  if (!d) return '-'
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return '-'
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
  const day = String(dt.getUTCDate()).padStart(2, '0')
  const mon = months[dt.getUTCMonth()] || ''
  const year = dt.getUTCFullYear()
  return `${day} ${mon} ${year}`
}

function formatUtcTimeLabel(d: Date | string | null | undefined): string {
  if (!d) return '-'
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return '-'
  const h24 = dt.getUTCHours()
  const mins = String(dt.getUTCMinutes()).padStart(2, '0')
  const ampm = h24 >= 12 ? 'PM' : 'AM'
  const h12 = String(h24 % 12 || 12).padStart(2, '0')
  return `${h12}:${mins} ${ampm}`
}

function formatCreatedParts(d: Date | string | null | undefined): { date: string; time: string } {
  if (!d) return { date: '', time: '' }
  const dt = new Date(d)
  if (Number.isNaN(dt.getTime())) return { date: '', time: '' }
  const day = String(dt.getDate()).padStart(2, '0')
  const month = String(dt.getMonth() + 1).padStart(2, '0')
  const year = dt.getFullYear()
  const h24 = dt.getHours()
  const mins = String(dt.getMinutes()).padStart(2, '0')
  const ampm = h24 >= 12 ? 'PM' : 'AM'
  const h12 = String(h24 % 12 || 12).padStart(2, '0')
  return {
    date: `${day}/${month}/${year}`,
    time: `${h12}:${mins} ${ampm}`,
  }
}

export async function GET(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { page, limit, skip, search, status, divisionIds } = parseQuery(req, session)
  const { searchParams } = new URL(req.url)
  const sortBy = (searchParams.get('sortBy') || '').trim()
  const sortDir = (searchParams.get('sortDir') || 'desc').toLowerCase() === 'asc' ? 'asc' : 'desc'

  const where: Record<string, unknown> = { deleted_at: null }
  if (session.role === 'Field') {
    where.created_by = session.userId
  } else if (divisionIds.length > 0) {
    where.division_id = divisionIds.length === 1 ? divisionIds[0] : { in: divisionIds }
  }
  if (status && status !== 'all') where.webinar_step_status = status

  const needsFullScan = Boolean(search) || Boolean(sortBy)

  const [rows, divisions, topics, types, brands] = await Promise.all([
    prisma.webinar_request.findMany({
      where,
      orderBy: { id: 'desc' },
      ...(needsFullScan ? {} : { skip, take: limit }),
    }),
    prisma.divisions.findMany({
      where: { deleted_at: null },
      select: { id: true, division_name: true },
    }),
    prisma.webinar_topic.findMany({
      where: { deleted_at: null },
      select: { id: true, webinar_topic_name: true },
    }),
    prisma.webinar_type_master.findMany({
      where: { deleted_at: null },
      select: { id: true, type_name: true },
    }),
    prisma.brand_master.findMany({
      where: { deleted_at: null },
      select: { id: true, brand_name: true },
    }),
  ])

  const divMap = new Map(divisions.map((d) => [d.id, d.division_name]))
  const topicMap = new Map(topics.map((t) => [t.id, t.webinar_topic_name]))
  const typeMap = new Map(types.map((t) => [t.id, t.type_name]))
  const brandMap = new Map(brands.map((b) => [b.id, b.brand_name || '']))

  const allRowIds = rows.map((r) => r.id)
  const brandTagRows =
    allRowIds.length > 0
      ? await prisma.webinar_brand_tag.findMany({
          where: { webinar_id: { in: allRowIds }, deleted_at: null },
          select: { webinar_id: true, brand_id: true },
        })
      : []
  const tagBrandMap = new Map<number, number[]>()
  for (const bt of brandTagRows) {
    const arr = tagBrandMap.get(bt.webinar_id) || []
    arr.push(bt.brand_id)
    tagBrandMap.set(bt.webinar_id, arr)
  }

  let enriched = rows.map((r) => {
    const wd =
      r.webinar_data && typeof r.webinar_data === 'object' && !Array.isArray(r.webinar_data)
        ? (r.webinar_data as Record<string, unknown>)
        : {}
    const fromJsonBrandIds = extractBrandIds(r.webinar_data)
    const fallbackBrandIds = tagBrandMap.get(r.id) || []
    const effectiveBrandIds = fromJsonBrandIds.length > 0 ? fromJsonBrandIds : fallbackBrandIds
    let brandNames = effectiveBrandIds
      .map((bid) => brandMap.get(bid))
      .filter((name): name is string => Boolean(name && name.trim()))
    if (brandNames.length === 0 && r.webinar_id && /^\d+$/.test(r.webinar_id)) {
      const legacy = brandMap.get(Number(r.webinar_id))
      if (legacy) brandNames = [legacy]
    }

    const customTopic = typeof wd.new_topic_name === 'string' ? wd.new_topic_name.trim() : ''
    const resolvedTopic = r.topic_id
      ? topicMap.get(r.topic_id) || customTopic || '-'
      : customTopic || '-'

    const webinarTypeLabel = r.webinar_type_id === 2 ? 'Lite' : 'Prime'
    const divisionName = divMap.get(r.division_id) || `Division #${r.division_id}`
    const webinarDateLabel = formatDateBadge(r.webinar_date)
    const webinarTimeLabel = formatUtcTimeLabel(r.webinar_time)
    const createdParts = formatCreatedParts(r.created_at)

    return {
      ...r,
      divisionName,
      topicName: resolvedTopic,
      typeName: typeMap.get(r.webinar_type_id) || webinarTypeLabel,
      webinarTypeLabel,
      brandNames,
      webinarDateLabel,
      webinarTimeLabel,
      createdDateLabel: createdParts.date,
      createdTimeLabel: createdParts.time,
    }
  })

  if (search) {
    const q = search.toLowerCase()
    enriched = enriched.filter((item) => {
      const haystack = [
        item.webinar_id || '',
        item.webinarTypeLabel,
        item.divisionName,
        item.brandNames.join(' '),
        item.topicName,
        item.webinarDateLabel,
        item.webinarTimeLabel,
        `${item.createdDateLabel} ${item.createdTimeLabel}`,
      ]
        .join(' ')
        .toLowerCase()
      return haystack.includes(q)
    })
  }

  if (sortBy) {
    enriched.sort((a, b) => {
      let va: string | number = ''
      let vb: string | number = ''
      switch (sortBy) {
        case 'webinar_type':
          va = a.webinarTypeLabel
          vb = b.webinarTypeLabel
          break
        case 'division_name':
          va = a.divisionName
          vb = b.divisionName
          break
        case 'brand_name':
          va = a.brandNames.join(', ')
          vb = b.brandNames.join(', ')
          break
        case 'webinar_topic_name':
          va = a.topicName
          vb = b.topicName
          break
        case 'webinar_date':
          va = a.webinar_date ? new Date(a.webinar_date).getTime() : 0
          vb = b.webinar_date ? new Date(b.webinar_date).getTime() : 0
          break
        case 'webinar_time':
          va = a.webinar_time ? new Date(a.webinar_time).getTime() : 0
          vb = b.webinar_time ? new Date(b.webinar_time).getTime() : 0
          break
        case 'created_at':
          va = a.created_at ? new Date(a.created_at).getTime() : 0
          vb = b.created_at ? new Date(b.created_at).getTime() : 0
          break
        default:
          va = a.id
          vb = b.id
      }
      if (va < vb) return sortDir === 'asc' ? -1 : 1
      if (va > vb) return sortDir === 'asc' ? 1 : -1
      return 0
    })
  }

  const total = needsFullScan
    ? enriched.length
    : await prisma.webinar_request.count({ where })
  const pagedRows = needsFullScan ? enriched.slice(skip, skip + limit) : enriched

  const webinarIds = pagedRows.map((r) => r.id)
  const [speakerCounts, attendeeCounts] = await Promise.all([
    webinarIds.length > 0
      ? prisma.webinar_request_speaker.groupBy({
          by: ['webinar_id'],
          where: { webinar_id: { in: webinarIds }, deleted_at: null },
          _count: { _all: true },
        })
      : [],
    webinarIds.length > 0
      ? prisma.webinar_request_attendees.groupBy({
          by: ['webinar_id'],
          where: { webinar_id: { in: webinarIds }, deleted_at: null },
          _count: { _all: true },
        })
      : [],
  ])

  const spkMap = new Map(speakerCounts.map((s) => [s.webinar_id, s._count._all]))
  const attMap = new Map(attendeeCounts.map((a) => [a.webinar_id, a._count._all]))

  return jsonOk({
    items: pagedRows.map((r) => ({
      ...r,
      speakerCount: spkMap.get(r.id) || 0,
      attendeeCount: attMap.get(r.id) || 0,
    })),
    pagination: { page, limit, total, totalPages: Math.max(1, Math.ceil(total / limit)) },
  })
}

function parseTimeToUtcDate(timeStr: string | null | undefined): Date | null {
  if (!timeStr) return null
  const clean = String(timeStr).trim()
  const match12 = clean.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i)
  if (match12) {
    let h = Number(match12[1])
    const m = Number(match12[2])
    const ampm = match12[3].toUpperCase()
    if (ampm === 'PM' && h < 12) h += 12
    if (ampm === 'AM' && h === 12) h = 0
    return new Date(`1970-01-01T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00.000Z`)
  }
  const match24 = clean.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/)
  if (match24) {
    return new Date(
      `1970-01-01T${String(Number(match24[1])).padStart(2, '0')}:${String(Number(match24[2])).padStart(2, '0')}:00.000Z`
    )
  }
  return null
}

export async function POST(req: NextRequest) {
  const { error, session } = await requireApiAuth(['Admin', 'Division', 'Field'])
  if (error || !session) return error!

  const body = await req.json()
  const activeDivs = session.divisionIds && session.divisionIds.length > 0 ? session.divisionIds : []
  if (!body.division_id && activeDivs.length > 1) {
    return jsonErr('Webinar can be created for only one division at a time.', 422)
  }

  const divisionId = Number(body.division_id || session.divisionId || 0)
  const webinarTypeId = Number(body.webinar_type_id || 1)
  const topicId = body.topic_id && body.topic_id !== 'add_new' ? Number(body.topic_id) : null
  const meetingTypeId = body.meeting_type_id ? Number(body.meeting_type_id) : null
  const channelId = body.channel_id ? Number(body.channel_id) : null

  if (!divisionId) return jsonErr('Division is required', 422)

  const division = await prisma.divisions.findUnique({
    where: { id: divisionId },
    select: { id: true, division_code: true },
  })
  if (!division) return jsonErr('Division not found!', 404)

  if (body.webinar_date) {
    const dateStr = String(body.webinar_date).slice(0, 10)
    const restricted = await prisma.webinar_date_restrictions.findFirst({
      where: {
        deleted_at: null,
        restricted_date: new Date(`${dateStr}T00:00:00.000Z`),
      },
    })
    if (restricted) {
      return jsonErr(`Selected date (${dateStr}) is restricted${restricted.reason ? `: ${restricted.reason}` : '.'}`, 422)
    }
  }

  let generatedCode = body.webinar_id ? String(body.webinar_id) : ''
  if (!generatedCode) {
    const typeFlag = webinarTypeId === 1 ? 'P' : 'L'
    for (let i = 0; i < 10; i++) {
      const rand = Math.floor(1000000 + Math.random() * 9000000)
      const candidate = `${division.division_code}${rand}${typeFlag}`.slice(0, 15)
      const exists = await prisma.webinar_request.findFirst({ where: { webinar_id: candidate } })
      if (!exists) {
        generatedCode = candidate
        break
      }
    }
    if (!generatedCode) generatedCode = `${division.division_code}${Date.now().toString().slice(-7)}`.slice(0, 15)
  }

  const created = await prisma.webinar_request.create({
    data: {
      division_id: divisionId,
      webinar_type_id: webinarTypeId,
      meeting_type_id: meetingTypeId,
      topic_id: topicId,
      channel_id: channelId,
      webinar_id: generatedCode,
      webinar_date: body.webinar_date ? new Date(`${String(body.webinar_date).slice(0, 10)}T00:00:00.000Z`) : null,
      webinar_time: parseTimeToUtcDate(body.webinar_time),
      webinar_step_status: body.webinar_step_status || 'Draft',
      live_video_link: body.live_video_link || null,
      zoom_meet_link: body.zoom_meet_link || null,
      webinar_data: body.webinar_data || {},
      created_by: session.userId,
      created_at: new Date(),
    },
  })

  const wd = (body.webinar_data || {}) as Record<string, unknown>
  const brandIds = Array.isArray(wd.brand_id)
    ? wd.brand_id.map((x) => Number(x)).filter((n) => Number.isFinite(n) && n > 0)
    : []
  if (brandIds.length > 0) {
    await prisma.webinar_brand_tag.createMany({
      data: brandIds.map((brand_id) => ({
        webinar_id: created.id,
        brand_id,
        created_at: new Date(),
      })),
    })
  }

  return jsonOk({ item: created, message: 'Data saved successfully!' }, 201)
}
