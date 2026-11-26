import { NextRequest, NextResponse } from 'next/server'
import * as XLSX from 'xlsx'
import prisma from '@/lib/prisma'
import { requireApiAuth } from '@/lib/auth'
import { jsonOk, parseQuery } from '@/lib/api-utils'
import { serializeData } from '@/lib/serialize'

export async function GET(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { searchParams } = new URL(req.url)
  const download = searchParams.get('download')

  if (download) {
    let rows: Record<string, unknown>[] = []
    if (download === 'webinars') {
      const data = await prisma.webinar_request.findMany({
        where: { deleted_at: null },
        orderBy: { id: 'desc' },
        take: 500,
      })
      rows = serializeData(data) as unknown as Record<string, unknown>[]
    } else if (download === 'doctors') {
      const data = await prisma.doctors.findMany({
        where: { deleted_at: null },
        orderBy: { id: 'desc' },
        take: 500,
      })
      rows = serializeData(data) as unknown as Record<string, unknown>[]
    } else if (download === 'marketing') {
      const data = await prisma.marketing_activity_assign.findMany({
        where: { deleted_at: null },
        orderBy: { id: 'desc' },
        take: 500,
      })
      rows = serializeData(data) as unknown as Record<string, unknown>[]
    } else if (download === 'fb_live') {
      const data = await prisma.fb_video_requests.findMany({
        where: { deleted_at: null },
        orderBy: { id: 'desc' },
        take: 500,
      })
      rows = serializeData(data) as unknown as Record<string, unknown>[]
    }

    const ws = XLSX.utils.json_to_sheet(rows)
    const wb = XLSX.utils.book_new()
    XLSX.utils.book_append_sheet(wb, ws, 'Report')
    const buf = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' })

    return new NextResponse(buf, {
      status: 200,
      headers: {
        'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'Content-Disposition': `attachment; filename="glenmark-${download}-report.xlsx"`,
      },
    })
  }

  const { page, limit, skip } = parseQuery(req, session)
  const [items, total] = await Promise.all([
    prisma.export_data.findMany({
      where: { deleted_at: null },
      orderBy: { id: 'desc' },
      skip,
      take: limit,
    }),
    prisma.export_data.count({ where: { deleted_at: null } }),
  ])

  return jsonOk({ items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } })
}
