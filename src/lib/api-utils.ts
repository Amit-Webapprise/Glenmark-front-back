import { NextRequest, NextResponse } from 'next/server'
import { serializeData } from '@/lib/serialize'
import type { SessionPayload } from '@/lib/auth'

export interface PaginationQuery {
  page: number
  limit: number
  skip: number
  search: string
  status: string
  divisionId: number
}

export function parseQuery(req: NextRequest, session: SessionPayload): PaginationQuery {
  const { searchParams } = new URL(req.url)
  const page = Math.max(1, Number(searchParams.get('page') || 1))
  const limit = Math.min(100, Math.max(1, Number(searchParams.get('limit') || 15)))
  const search = (searchParams.get('search') || '').trim()
  const status = (searchParams.get('status') || 'all').trim()
  const divParam = searchParams.get('divisionId')
  const divisionId =
    divParam !== null && !Number.isNaN(Number(divParam))
      ? Number(divParam)
      : session.divisionId || 0

  return {
    page,
    limit,
    skip: (page - 1) * limit,
    search,
    status,
    divisionId,
  }
}

export function jsonOk<T>(data: T, statusCode = 200) {
  return NextResponse.json(serializeData({ status: 1, ...data }), { status: statusCode })
}

export function jsonErr(message: string, statusCode = 400) {
  return NextResponse.json({ status: 0, message }, { status: statusCode })
}
