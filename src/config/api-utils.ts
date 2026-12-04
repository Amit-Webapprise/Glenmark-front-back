import { NextRequest, NextResponse } from 'next/server'
import { serializeData } from '@/models/serialize'
import type { SessionPayload } from '@/config/auth'

export interface PaginationQuery {
  page: number
  limit: number
  skip: number
  search: string
  status: string
  divisionId: number
  divisionIds: number[]
}

export function parseQuery(req: NextRequest, session: SessionPayload): PaginationQuery {
  const { searchParams } = new URL(req.url)
  const page = Math.max(1, Number(searchParams.get('page') || 1))
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 15)))
  const search = (searchParams.get('search') || '').trim()
  const status = (searchParams.get('status') || 'all').trim()
  const divParam = searchParams.get('divisionId')
  const divsParam = searchParams.get('divisionIds')

  let divisionIds: number[] = []
  if (divsParam) {
    divisionIds = divsParam
      .split(',')
      .map((s) => Number(s.trim()))
      .filter((n) => Number.isFinite(n) && n > 0)
  } else if (divParam !== null && !Number.isNaN(Number(divParam))) {
    const n = Number(divParam)
    divisionIds = n > 0 ? [n] : []
  } else if (session.divisionIds && session.divisionIds.length > 0) {
    divisionIds = session.divisionIds
  } else if (session.divisionId > 0) {
    divisionIds = [session.divisionId]
  }

  const divisionId = divisionIds[0] ?? 0

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    search,
    status,
    divisionId,
    divisionIds,
  }
}

export function jsonOk<T>(data: T, statusCode = 200) {
  return NextResponse.json(serializeData({ status: 1, ...data }), { status: statusCode })
}

export function jsonErr(message: string, statusCode = 400) {
  return NextResponse.json({ status: 0, message }, { status: statusCode })
}
