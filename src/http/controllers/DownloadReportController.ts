import { NextRequest, NextResponse } from 'next/server'
import { export_data_report_type } from '@prisma/client'
import prisma from '@/models/prisma'
import { requireApiAuth } from '@/http/middleware/authMiddleware'
import { jsonErr, jsonOk, parseQuery } from '@/config/api-utils'
import {
  REPORT_CATALOG,
  generateReportBuffer,
  processPendingReportExportsJob,
} from '@/exports/report-registry'
import { resolveStorageDownloadUrl } from '@/services/s3'

export async function downloadReport(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const { searchParams } = new URL(req.url)
  const action = searchParams.get('action')
  const download = searchParams.get('download')

  if (action === 'catalog') {
    return jsonOk({ catalog: REPORT_CATALOG })
  }

  if (action === 'download-url') {
    const id = Number(searchParams.get('id'))
    if (!id) return jsonErr('Report id is required', 400)

    const exp = await prisma.export_data.findFirst({
      where: { id, deleted_at: null },
    })
    if (!exp || !exp.file_name) {
      return jsonErr('Report file not found.', 404)
    }
    if (session.role !== 'Admin' && Number(exp.user_id) !== session.userId) {
      return jsonErr('Forbidden', 403)
    }
    if (exp.expiry_date && new Date(exp.expiry_date) < new Date()) {
      return jsonErr('This exported report has expired.', 410)
    }

    const resolved = await resolveStorageDownloadUrl(exp.file_name)
    if (!resolved.found || !resolved.url) {
      return jsonErr('Report file missing from S3 and local storage.', 404)
    }
    return jsonOk({ url: resolved.url, storage: resolved.storage, fileName: exp.file_name })
  }

  if (download) {
    try {
      const divParam = searchParams.get('divisionId')
      const divisionId = divParam ? Number(divParam) : session.divisionId
      const { buffer, contentType, fileName } = await generateReportBuffer(download, {
        divisionIds: divisionId > 0 ? [divisionId] : [],
        dtFrom: searchParams.get('dtFrom'),
        dtTo: searchParams.get('dtTo'),
        status: searchParams.get('status'),
        search: searchParams.get('search'),
      })

      return new NextResponse(new Uint8Array(buffer), {
        status: 200,
        headers: {
          'Content-Type': contentType,
          'Content-Disposition': `attachment; filename="${fileName}"`,
        },
      })
    } catch (err) {
      return jsonErr(err instanceof Error ? err.message : 'Failed to generate report', 400)
    }
  }

  const { page, limit, skip, search } = parseQuery(req, session)
  try {
    const params: unknown[] = []
    const conditions: string[] = ['deleted_at IS NULL']
    if (session.role !== 'Admin') {
      conditions.push('user_id = ?')
      params.push(session.userId)
    }
    if (search) {
      conditions.push('file_name LIKE ?')
      params.push(`%${search}%`)
    }
    const whereSql = conditions.join(' AND ')

    const [rawItems, countRows] = await Promise.all([
      prisma.$queryRawUnsafe<
        Array<{
          id: bigint | number
          user_id: bigint | number
          report_id: bigint | number
          division_id: unknown
          report_type: string
          filters_json: unknown
          download_status: string
          file_name: string | null
          expiry_date: Date | null
          created_at: Date | null
          updated_at: Date | null
        }>
      >(
        `SELECT id, user_id, report_id, division_id,
                CAST(report_type AS CHAR) AS report_type,
                filters_json,
                CAST(download_status AS CHAR) AS download_status,
                file_name, expiry_date, created_at, updated_at
         FROM export_data
         WHERE ${whereSql}
         ORDER BY id DESC
         LIMIT ? OFFSET ?`,
        ...params,
        limit,
        skip
      ),
      prisma.$queryRawUnsafe<Array<{ total: bigint | number }>>(
        `SELECT COUNT(*) AS total FROM export_data WHERE ${whereSql}`,
        ...params
      ),
    ])

    const total = Number(countRows[0]?.total ?? 0)
    const userIds = Array.from(new Set(rawItems.map((i) => Number(i.user_id)).filter((n) => n > 0)))
    const users =
      userIds.length > 0
        ? await prisma.users.findMany({
            where: { id: { in: userIds } },
            select: { id: true, emp_name: true },
          })
        : []
    const userMap = new Map(users.map((u) => [u.id, u.emp_name]))

    const items = rawItems.map((i) => ({
      ...i,
      division_id:
        typeof i.division_id === 'string'
          ? (() => {
              try {
                return JSON.parse(i.division_id)
              } catch {
                return i.division_id
              }
            })()
          : i.division_id,
      filters_json:
        typeof i.filters_json === 'string'
          ? (() => {
              try {
                return JSON.parse(i.filters_json)
              } catch {
                return i.filters_json
              }
            })()
          : i.filters_json,
      requestedBy: userMap.get(Number(i.user_id)) || `User #${i.user_id}`,
    }))

    return jsonOk({
      catalog: REPORT_CATALOG,
      items,
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    })
  } catch (err) {
    return jsonErr(err instanceof Error ? err.message : 'Failed to load reports', 500)
  }
}

export async function queueReport(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const body = await req.json().catch(() => ({}))

  if (body.action === 'process-pending') {
    const result = await processPendingReportExportsJob(10)
    return jsonOk({ message: 'Processed pending exports', result })
  }

  const reportType = String(body.reportType || '').trim()
  if (!reportType) return jsonErr('reportType is required')

  const matched = REPORT_CATALOG.find((r) => r.key === reportType)
  const enumVal = matched?.enumKey as export_data_report_type | undefined

  const reportId = BigInt(Date.now())
  const ext = matched?.format || 'xlsx'
  const fileName = `${reportType.replace(/-/g, '_')}_${reportId}.${ext}`
  const divisionId = Number(body.divisionId ?? session.divisionId ?? 0)

  const created = await prisma.export_data.create({
    data: {
      user_id: BigInt(session.userId),
      report_id: reportId,
      division_id: divisionId > 0 ? [divisionId] : [],
      ...(enumVal ? { report_type: enumVal } : {}),
      filters_json: {
        report_key: reportType,
        dt_from: body.dtFrom || null,
        dt_to: body.dtTo || null,
        status: body.status || null,
        search: body.search || null,
      },
      download_status: 'pending',
      file_name: fileName,
      created_at: new Date(),
    },
  })

  if (body.processNow !== false) {
    // Generate immediately in-process if not mapped to enum or for instant readiness
    await processPendingReportExportsJob(5)
  }

  return jsonOk({ item: created, message: 'Report export queued and processed.' }, 201)
}
