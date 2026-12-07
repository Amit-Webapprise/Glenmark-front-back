import { NextRequest, NextResponse } from 'next/server'
import { VALID_WEBINAR_TABS } from '@/constants/webinar-management'
import { jsonErr, jsonOk } from '@/lib/api-utils'
import { requireApiAuth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import {
  GET_ACTION_HANDLERS,
  POST_ACTION_HANDLERS,
} from '@/services/webinar/webinar-action.service'
import { buildWebinarExportWorkbook } from '@/services/webinar/webinar-export.service'
import {
  extractCsvNumberList,
  parseJsonObject,
  parseRequestBody,
} from '@/services/webinar/webinar-helpers.service'
import { queryManagementWebinars } from '@/services/webinar/webinar-query.service'
import type { WebinarTabKey } from '@/types/webinar'

function parseListQueryParams(req: NextRequest) {
  const sp = req.nextUrl.searchParams
  const rawTab = (sp.get('tab') || 'all') as WebinarTabKey
  const tab: WebinarTabKey = VALID_WEBINAR_TABS.has(rawTab) ? rawTab : 'all'

  const divisionIdsParam = sp.getAll('divisionIds')
  const divisionIds = divisionIdsParam.length > 0 ? extractCsvNumberList(divisionIdsParam) : undefined
  const brandIds = extractCsvNumberList(sp.getAll('brandIds'))

  const sortDirParam = sp.get('sortDir')
  const sortDir: 'asc' | 'desc' | null =
    sortDirParam === 'asc' || sortDirParam === 'desc' ? sortDirParam : null

  return {
    tab,
    search: sp.get('search') || '',
    page: Math.max(1, Number(sp.get('page')) || 1),
    limit: Math.min(100, Math.max(1, Number(sp.get('limit')) || 10)),
    divisionIds,
    divisionFilter: sp.get('divisionFilter'),
    brandIds,
    dtFrom: sp.get('dtFrom'),
    dtTo: sp.get('dtTo'),
    selectStatus: sp.get('selectStatus'),
    sortBy: sp.get('sortBy'),
    sortDir,
    includeMeta: sp.get('includeMeta') === '1',
  }
}

export class WebinarManagementController {
  static async index(req: NextRequest): Promise<Response> {
    const { session, error } = await requireApiAuth()
    if (error) return error
    if (!session) return jsonErr('Unauthorized', 401)

    const result = await queryManagementWebinars(session, parseListQueryParams(req))
    return jsonOk(result)
  }

  static async handleGetAction(req: NextRequest, action: string): Promise<Response> {
    const { session, error } = await requireApiAuth()
    if (error) return error
    if (!session) return jsonErr('Unauthorized', 401)

    if (action === 'export') {
      const variant = req.nextUrl.searchParams.get('type') === 'support' ? 'support' : 'default'
      const { items } = await queryManagementWebinars(session, {
        ...parseListQueryParams(req),
        allRows: true,
        includeMeta: false,
      })
      const { buffer, fileName } = buildWebinarExportWorkbook(
        items,
        variant,
        req.nextUrl.origin
      )
      return new NextResponse(Buffer.from(buffer), {
        status: 200,
        headers: {
          'Content-Type':
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
          'Content-Disposition': `attachment; filename="${fileName}"`,
        },
      })
    }

    const handler = GET_ACTION_HANDLERS[action]
    if (!handler) {
      return jsonErr(`Unsupported action: ${action}`, 404)
    }
    return handler(req, session)
  }

  static async handlePostAction(req: NextRequest, action: string): Promise<Response> {
    const { session, error } = await requireApiAuth()
    if (error) return error
    if (!session) return jsonErr('Unauthorized', 401)

    const handler = POST_ACTION_HANDLERS[action]
    if (!handler) {
      return jsonErr(`Unsupported action: ${action}`, 404)
    }

    const { fields, files } = await parseRequestBody(req)
    const id = Number(fields.id || fields.webinar_id || fields.webinarId)
    if (!id) return jsonErr('Webinar ID is required')

    const webinar = await prisma.webinar_request.findUnique({ where: { id } })
    if (!webinar || webinar.deleted_at) {
      return jsonErr('Webinar not found', 404)
    }

    return handler({
      req,
      session,
      webinar,
      wd: parseJsonObject(webinar.webinar_data),
      fields,
      files,
    })
  }
}
