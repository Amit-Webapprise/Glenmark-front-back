import { NextRequest, NextResponse } from 'next/server'
import { DIVISION_COOKIE_NAME, requireApiAuth } from '@/lib/auth'

export async function POST(req: NextRequest) {
  const { error } = await requireApiAuth()
  if (error) return error

  const body = await req.json()
  const divisionId = Number(body.divisionId)
  if (!divisionId || Number.isNaN(divisionId)) {
    return NextResponse.json({ status: 0, message: 'Invalid divisionId' }, { status: 400 })
  }

  const res = NextResponse.json({ status: 1, divisionId })
  res.cookies.set(DIVISION_COOKIE_NAME, String(divisionId), {
    httpOnly: true,
    sameSite: 'lax',
    path: '/',
    maxAge: 60 * 60 * 24,
  })
  return res
}
