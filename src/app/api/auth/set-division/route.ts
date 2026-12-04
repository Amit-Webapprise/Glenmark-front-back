import { NextRequest, NextResponse } from 'next/server'
import { DIVISION_COOKIE_NAME, requireApiAuth } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const { error, session } = await requireApiAuth()
  if (error || !session) return error!

  const body = await req.json()
  let divisionIds: number[] = []

  if (Array.isArray(body.divisionIds)) {
    divisionIds = body.divisionIds
      .map((v: unknown) => Number(v))
      .filter((n: number) => Number.isFinite(n) && n > 0)
  } else if (body.divisionId !== undefined) {
    const single = Number(body.divisionId)
    if (Number.isFinite(single) && single > 0) {
      divisionIds = [single]
    }
  }

  if (divisionIds.length === 0 && session.role !== 'Admin') {
    return NextResponse.json({ status: 0, message: 'Select at least one division' }, { status: 400 })
  }

  const cookieValue = divisionIds.length > 0 ? divisionIds.join(',') : '0'
  const res = NextResponse.json({ status: 1, divisionIds, divisionId: divisionIds[0] ?? 0 })
  res.cookies.set(DIVISION_COOKIE_NAME, cookieValue, {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24,
  })
  return res
}
